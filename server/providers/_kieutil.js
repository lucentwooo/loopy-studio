// Shared helpers for the media providers (images, video, voice). Each job runs on KIE or Revana, whichever
// mediaBackend() picks when it starts; Revana task ids are stored as "rv:<generation id>" so polling
// keeps working if the setting changes while a job is running.
import * as kie from '../lib/kie.js';
import * as revana from '../lib/revana.js';
import { config } from '../lib/env.js';
import { HttpError } from '../lib/http.js';
import { assetFile, getAsset, downloadAsset, saveAsset } from '../lib/storage.js';
import { db } from '../lib/db.js';

export const RV = 'rv:';

/** 'revana' | 'kie' | null. Auto prefers Revana when its key is set. A named service is used only if its key is set. */
export function mediaBackend() {
  const pref = config.mediaProvider();
  const has = { revana: !!config.revanaKey(), kie: !!config.kieKey() };
  if (pref === 'revana' || pref === 'kie') return has[pref] ? pref : null;
  return has.revana ? 'revana' : has.kie ? 'kie' : null;
}
/** The backend to start a job on, or a 400 that says which key to add. */
export function requireMediaBackend() {
  const b = mediaBackend();
  if (b) return b;
  const pref = config.mediaProvider();
  if (pref === 'revana') throw new HttpError(400, 'Revana is chosen for images, video and voice, but there is no Revana key yet. Add it in Settings > General.');
  if (pref === 'kie') throw new HttpError(400, 'KIE is chosen for images, video and voice, but there is no KIE key yet. Add it in Settings > General.');
  throw new HttpError(400, 'No media key yet. Add a Revana or KIE key in Settings > General to make images, video and voice.');
}

/** Revana's own hard cap for one job: well above the estimate so normal price variation passes, never above $100. */
export const revanaCap = (est) => Math.min(100, Math.max(0.1, est * 2 + 0.05));

const cache = new Map(); // `${backend}:${asset id}` -> public URL

/** Turns asset ids or URLs into URLs the chosen backend can fetch. */
export async function publicUrls(list = [], backend = 'kie') {
  const out = [];
  const field = backend === 'revana' ? 'revana_url' : 'public_url';
  // Revana keeps uploads 14 days, KIE a few days; reuse within 2 days either way.
  for (const x of list.filter(Boolean)) {
    if (/^https?:\/\//.test(x)) { out.push(x); continue; }
    const ck = `${backend}:${x}`;
    if (cache.has(ck)) { out.push(cache.get(ck)); continue; }
    const a = getAsset(x);
    if (!a) throw new Error(`Reference asset ${x} not found`);
    const meta = a.meta || {};
    if (meta[field] && meta[`${field}_at`] && Date.now() - Date.parse(meta[`${field}_at`]) < 2 * 86400e3) { cache.set(ck, meta[field]); out.push(meta[field]); continue; }
    const url = await (backend === 'revana' ? revana.uploadFile(assetFile(x)) : kie.uploadFile(assetFile(x)));
    cache.set(ck, url);
    db.prepare('UPDATE assets SET meta=? WHERE id=?').run(JSON.stringify({ ...meta, [field]: url, [`${field}_at`]: new Date().toISOString() }), x);
    out.push(url);
  }
  return out;
}

const assetMeta = (job, assetFields) => ({
  brand_id: job.brand_id, job_id: job.id, role: 'generated',
  prompt: job.input.prompt || job.input.text || null,
  product_id: job.input.product_id || null, project_id: job.input.project_id || null,
  parent_id: job.input.parent_id || null, title: job.input.title || null,
  meta: { model: job.model, aspect_ratio: job.input.aspect_ratio, ...(job.input.meta || {}) },
  ...assetFields,
});

/** Polls a job's task on KIE or Revana; on success saves every result file as an asset. */
export async function pollMedia(job, assetFields = {}) {
  const tid = job.provider_task_id;
  if (tid.startsWith(RV)) {
    const gid = tid.slice(RV.length);
    const g = await revana.getGeneration(gid);
    if (g.state === 'failed') throw new Error(g.failMsg || 'Revana reported a failure');
    if (g.state !== 'succeeded') return null;
    if (!g.count) throw new Error('Revana finished without a result');
    const assets = [];
    for (let n = 1; n <= g.count; n++) {
      const f = await revana.download(gid, n);
      assets.push(await saveAsset(f.buf, { mime: f.mime, filename: f.filename, ...assetMeta(job, assetFields) }));
    }
    return { assets, output: { generation_id: gid }, cost: g.cost ?? undefined, provider: 'revana' };
  }
  const t = await kie.getTask(tid);
  if (t.state === 'fail') throw new Error(t.failMsg || 'Provider reported a failure');
  if (t.state !== 'success') return null;
  if (!t.urls.length) throw new Error('Provider finished without a result');
  const assets = [];
  for (const url of t.urls) assets.push(await downloadAsset(url, assetMeta(job, assetFields)));
  return { assets, output: { urls: t.urls } };
}
export const pollKie = pollMedia;
