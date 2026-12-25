// /api/director: Director kit, shot planning (with Remake/Clone references), rendering and assembly.
import { db } from '../lib/db.js';
import { needBrand } from '../lib/brand-scope.js';
import { HttpError } from '../lib/http.js';
import { submitJob, catalog } from '../lib/jobs.js';
import { getAsset, updateAsset } from '../lib/storage.js';
import { getBrand } from '../agent/context.js';
import { directorOptionLists } from '../lib/video-options.js';
import { videoSkillMap } from '../lib/skills.js';
import { KIT_KINDS, getProject, listProjects, saveProject, ingestReference, analyzeReference, renderProject, assembleProject, kitAssets, directorVoices, createPlans, estimatePlan } from '../lib/video-director.js';
import { getConnectorConfig } from './connectors.js';
import { videoMinutes } from './videos.js';
import { bus } from '../lib/bus.js';

// Renders interrupted by a restart resume from server/lib/recovery.js once the server owns its port.

export default (r) => {
  r.get('/api/director/options', ({ brandId }) => ({
    ...directorOptionLists(),
    // Only models that exist in our catalog.
    models: catalog('video'),
    kit_kinds: KIT_KINDS, voices: directorVoices(), minutes: videoMinutes(),
    meta_connected: !!getConnectorConfig('meta'), skills: videoSkillMap(brandId),
  }));

  // Kit
  r.get('/api/director/kit', ({ brandId, query }) => ({ kinds: KIT_KINDS, assets: kitAssets(brandId, query.kind || null), voices: directorVoices() }));
  r.post('/api/director/kit', async ({ json, brandId }) => {
    const b = await json();
    const kind = b.kind;
    if (!KIT_KINDS[kind]) throw new HttpError(400, `Kind must be one of ${Object.keys(KIT_KINDS).join(', ')}`);
    if (b.asset_id) {
      const a = getAsset(b.asset_id);
      if (!a) throw new HttpError(404, 'Asset not found');
      return updateAsset(a.id, { title: b.title || a.title, meta: { ...(a.meta || {}), kit_kind: kind, description: b.description || a.meta?.description || null } });
    }
    if (b.prompt && ['person', 'location', 'prop', 'broll'].includes(kind)) {
      const look = { person: 'Photoreal portrait of a real-looking person for a phone-shot ad, natural light, plain background, waist up, looking at camera.', location: 'Photoreal empty location plate for a phone-shot ad, natural light, no people, no text.', prop: 'Photoreal prop on a plain surface, natural light, no text.', broll: 'Photoreal b-roll still, natural light, no text.' }[kind];
      const job = await submitJob({ kind: 'image', model: 'nano-banana-2', brand_id: brandId, input: { prompt: `${look} ${b.prompt}`, aspect_ratio: kind === 'location' || kind === 'broll' ? '9:16' : '3:4', resolution: '1K', title: b.title || b.prompt.slice(0, 40), meta: { kit_kind: kind, description: b.prompt } } });
      return { job };
    }
    throw new HttpError(400, 'Give asset_id (to add an upload) or prompt (to generate a still)');
  });
  r.delete('/api/director/kit/:assetId', ({ params }) => {
    const a = getAsset(params.assetId);
    if (!a) throw new HttpError(404, 'Asset not found');
    const meta = { ...(a.meta || {}) }; delete meta.kit_kind;
    return updateAsset(a.id, { meta });
  });

  // Reference ingest + breakdown (Trace / Clone preview).
  r.post('/api/director/trace', async ({ json, brandId }) => {
    const b = await json();
    const asset = await ingestReference({ url: b.url, asset_id: b.asset_id, brandId });
    const meta = await analyzeReference(asset, { brand: getBrand(brandId), force: !!b.force });
    return { asset: getAsset(asset.id), analysis: meta.analysis, transcript: meta.transcript, frames: meta.frames, duration: meta.duration };
  });

  r.get('/api/director/projects', ({ brandId, allBrands, query }) => {
    let list = listProjects(brandId, allBrands);
    if (query.show === 'saved') list = list.filter((p) => p.saved || p.final?.saved);
    return { projects: list, minutes: videoMinutes() };
  });

  r.post('/api/director/plan', async ({ json, brandId }) => {
    const b = await json();
    return createPlans(b, needBrand(brandId), { wait: !!b.wait });
  });

  r.get('/api/director/:id', ({ params }) => {
    const p = getProject(params.id);
    if (!p) throw new HttpError(404, 'Project not found');
    const shots = (p.plan?.shots || []).map((s) => ({ ...s, asset: s.asset_id ? getAsset(s.asset_id) : null }));
    const hooks = (p.plan?.hooks || []).map((h) => ({ ...h, final: h.final_asset_id ? getAsset(h.final_asset_id) : null }));
    return { ...p, plan: p.plan ? { ...p.plan, shots, hooks, ...(p.plan.shots ? { estimate: estimatePlan(p.plan, p.input) } : {}) } : null, final: p.final_asset_id ? getAsset(p.final_asset_id) : null };
  });
  r.patch('/api/director/:id', async ({ params, json }) => {
    const b = await json();
    const p = getProject(params.id);
    if (!p) throw new HttpError(404, 'Project not found');
    const fields = {};
    if (b.title) fields.title = b.title;
    if ('saved' in b) fields.saved = b.saved ? 1 : 0;
    if (b.plan) {
      if (['rendering', 'assembling'].includes(p.status)) throw new HttpError(409, 'The video is rendering; wait for it to finish');
      // Editing a shot's prompt clears its rendered clip so it renders again.
      const old = p.plan?.shots || [];
      fields.plan = { ...p.plan, ...b.plan, shots: (b.plan.shots || old).map((s, i) => {
        const o = old.find((x) => x.n === s.n) || old[i];
        const changed = !o || o.prompt !== s.prompt || o.duration !== s.duration;
        const { asset, ...rest } = s;
        return changed ? { ...rest, n: i + 1, asset_id: null, job_id: null, status: 'planned' } : { ...rest, n: i + 1 };
      }) };
      fields.plan.estimate = estimatePlan(fields.plan, p.input);
    }
    return saveProject(params.id, fields);
  });
  r.delete('/api/director/:id', ({ params }) => {
    db.prepare('DELETE FROM director_projects WHERE id=?').run(params.id);
    bus.emit('notify', { type: 'director', id: params.id, deleted: true });
    return { ok: true };
  });

  r.post('/api/director/:id/render', async ({ params }) => {
    const p = getProject(params.id);
    if (!p) throw new HttpError(404, 'Project not found');
    if (!p.plan?.shots?.length) throw new HttpError(400, 'The plan has no shots yet');
    if (['rendering', 'assembling'].includes(p.status)) return p;
    renderProject(p.id);
    return { ...p, status: 'rendering' };
  });

  // Assemble from given clips (re-cut, or testing with local clips) without rendering shots.
  r.post('/api/director/:id/assemble', async ({ params, json }) => {
    const b = await json();
    const p = getProject(params.id);
    if (!p) throw new HttpError(404, 'Project not found');
    const clipIds = b.clip_ids?.length ? b.clip_ids : (p.plan?.shots || []).map((s) => s.asset_id).filter(Boolean);
    if (b.clip_ids?.length && p.plan?.shots) {
      p.plan.shots.forEach((s, i) => { if (b.clip_ids[i]) { s.asset_id = b.clip_ids[i]; s.status = 'done'; } });
      saveProject(p.id, { plan: p.plan });
    }
    const final = await assembleProject(p.id, { clipIds, voiceAssetId: b.voice_asset_id || null, captions: b.captions });
    return { project: getProject(p.id), final };
  });
};
