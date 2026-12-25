// Version pipeline for videos. Each version is a child asset (parent_id = original, meta.version = type).
// Work runs as a local job (kind 'edit', model 'ffmpeg') so the UI tracks it like any other job.
import fs from 'node:fs';
import { db, rows } from './db.js';
import { registerProvider, submitJob, waitForJob } from './jobs.js';
import { getAsset, assetFile, saveAssetFromFile, withUrl, updateAsset } from './storage.js';
import { tmpDir, withSlot, removeSilence, upscale, trim, mute, cutSegments, mixVoiceover, probeVideo, packEndCard, realPackEnding } from './video-ffmpeg.js';
import { transcribeFile, alignToScript, scriptFromPrompt } from './video-whisper.js';
import { burnCaptions } from './video-captions.js';
import { HttpError } from './http.js';
import { getProduct } from '../agent/context.js';

export const VERSION_LABELS = {
  original: 'Original', no_silence: 'No Silence', upscale: 'Upscaled', captions: 'Captions', trim: 'Trimmed',
  combined: 'Combined', mute: 'No Sound', packshot: 'Real Pack End Card', ad_finish: 'Ad Finish', edit: 'Edited', 'no_silence+upscale': 'No Silence + Upscaled', voiceover: 'Voiceover',
};
export const TYPE_STEPS = {
  no_silence: ['no_silence'], upscale: ['upscale'], captions: ['captions'], trim: ['trim'], mute: ['mute'],
  combined: ['no_silence', 'captions', 'upscale'], packshot: ['packshot'], ad_finish: ['packshot', 'captions'], 'no_silence+upscale': ['no_silence', 'upscale'],
};

/** The original a version belongs to. */
export function rootOf(a) {
  let cur = a;
  for (let i = 0; i < 5 && cur?.parent_id && cur.meta?.version; i++) cur = getAsset(cur.parent_id) || cur;
  return cur;
}

export function versionsOf(rootId) {
  return rows(db.prepare("SELECT * FROM assets WHERE parent_id=? AND json_extract(meta,'$.version') IS NOT NULL ORDER BY created_at").all(rootId), ['meta']).map(withUrl);
}

/** The product photo a packshot step would use, or null. */
export function packAssetFor(src, o = {}) {
  const root = rootOf(src);
  const pid = o.product_id || root?.product_id || src?.product_id;
  const packId = o.pack_asset_id || (pid ? getProduct(pid)?.hero_asset_id : null);
  return packId && getAsset(packId) ? packId : null;
}
const NEEDS_PACK = 'This version needs a product photo: link the video to a product with a hero image, or pick a pack photo';

const STEP = {
  async no_silence(inp, out, o, info) { const r = await removeSilence(inp, out, { minSilence: o.min_silence || 0.35 }); info.removed_seconds = r.removed; },
  async upscale(inp, out, o, info) { const r = await upscale(inp, out); info.upscaled_width = r.width; },
  async trim(inp, out, o, info) { const r = await trim(inp, out, Number(o.start) || 0, o.end != null ? Number(o.end) : undefined); info.trim = r; },
  async mute(inp, out) { await mute(inp, out); },
  // AI video models garble small pack text. The last seconds cut to the real product photo (a cut-out PNG)
  // over a blurred, darkened copy of the closing shot, with a soft shadow and a slow push-in. Audio is untouched.
  async packshot(inp, out, o, info, job) {
    const packId = packAssetFor(getAsset(job.input.asset_id), o);
    if (!packId) throw new Error(NEEDS_PACK);
    // Prefer the real pack standing in the closing shot; fall back to an end card when it can't be tracked.
    const r = o.endcard_mode === 'card'
      ? { mode: 'end_card', ...(await packEndCard(inp, assetFile(packId), out, { seconds: o.endcard_seconds, scale: o.pack_scale })) }
      : await realPackEnding(inp, assetFile(packId), out);
    info.packshot = { asset_id: packId, ...r };
  },
  async segments(inp, out, o, info) {
    const segs = (o.segments || []).map((s) => ({ start: Number(s.start), end: Number(s.end) })).filter((s) => s.end > s.start).sort((a, b) => a.start - b.start);
    if (!segs.length) { fs.copyFileSync(inp, out); return; }
    const r = await cutSegments(inp, segs, out); info.segments = r.kept;
  },
  async captions(inp, out, o, info, job) {
    const tr = await transcribeFile(inp);
    const script = o.script || scriptFromPrompt(rootOf(getAsset(job.input.asset_id))?.prompt);
    if (script) { tr.words = alignToScript(tr.words, script); tr.text = tr.words.map((w) => w.text).join(' '); info.captions_from_script = true; }
    // Under a pack end card the captions sit lower so they never cover the pack.
    const r = await burnCaptions(inp, tr.words, out, { style: o.captions?.style || o.style || 'bold', position: o.captions?.position ?? (info.packshot?.asset_id ? 0.84 : undefined) });
    info.transcript = tr.text; info.caption_groups = r.groups.length;
  },
  async voiceover(inp, out, o, info, job) {
    const vo = o.voiceover || {};
    if (!vo.text?.trim()) { fs.copyFileSync(inp, out); return; }
    let voiceId = vo.asset_id;
    if (!voiceId) {
      const tts = await submitJob({ kind: 'tts', model: vo.model || 'elevenlabs-multilingual-v2', brand_id: job.brand_id, input: { text: vo.text.trim(), voice: vo.voice, title: 'Voiceover', meta: { for_asset: job.input.asset_id } }, idempotency_key: `vo:${job.id}` });
      const done = await waitForJob(tts.id, 10 * 60 * 1000);
      if (done.status !== 'succeeded') throw new Error(`Voiceover failed: ${done.error || done.status}`);
      voiceId = done.output.asset_ids[0];
    }
    const r = await mixVoiceover(inp, assetFile(voiceId), out, { bed: vo.bed ?? 0.3 });
    info.voiceover_asset_id = voiceId; info.duration = r.duration;
  },
};

async function runEdit(job) {
  const i = job.input;
  const src = getAsset(i.asset_id);
  if (!src) throw new Error('Source video not found');
  const root = rootOf(src);
  const steps = i.steps?.length ? i.steps : TYPE_STEPS[i.type] || [];
  if (!steps.length) throw new Error(`Unknown version type ${i.type}`);
  const t = tmpDir('ed');
  try {
    return await withSlot(async () => {
      let cur = assetFile(src.id);
      const info = {};
      for (const [n, step] of steps.entries()) {
        if (!STEP[step]) throw new Error(`Unknown edit step ${step}`);
        const out = t.file(`s${n}-${step}.mp4`);
        await STEP[step](cur, out, i.options || {}, info, job);
        cur = out;
      }
      const chain = [...(src.meta?.chain || []), ...steps];
      const own = VERSION_LABELS[i.type] || steps.map((s) => VERSION_LABELS[s] || s).join(' + ');
      const label = i.label || (src.meta?.version ? `${src.meta.label || VERSION_LABELS[src.meta.version]} + ${own}` : own);
      const asset = await saveAssetFromFile(cur, {
        brand_id: src.brand_id, product_id: src.product_id, project_id: src.project_id, role: root.role || 'generated',
        parent_id: root.id, job_id: job.id, prompt: root.prompt, title: `${root.title || 'Video'} (${label})`,
        meta: { version: i.type, label, chain, source_id: src.id, options: i.options || {}, ...info, model: root.meta?.model, aspect_ratio: root.meta?.aspect_ratio },
      });
      if (info.transcript && !root.meta?.transcript && !steps.some((s) => s !== 'captions')) updateAsset(root.id, { meta: { ...(root.meta || {}), transcript: { text: info.transcript } } });
      return { assets: [asset], output: { version: i.type, ...info }, cost: 0 };
    });
  } finally { t.cleanup(); }
}

registerProvider('local-video', {
  name: 'local-video', kind: 'edit',
  models: [{ id: 'ffmpeg', label: 'Local ffmpeg + whisper' }],
  estimate: () => 0,
  start: runEdit,
  poll: async () => null,
});

/** Queues a version render. Returns the existing version when the same chain already exists (unless force). */
export async function createVersion({ assetId, type, steps, options = {}, brandId, label, force = false }) {
  const src = getAsset(assetId);
  if (!src) throw new HttpError(404, 'Video not found');
  if (src.kind !== 'video') throw new HttpError(400, 'Not a video');
  const st = steps || TYPE_STEPS[type];
  if (!st) throw new HttpError(400, `Unknown version type ${type}`);
  if (st.includes('packshot') && !packAssetFor(src, options)) throw new HttpError(400, NEEDS_PACK);
  const root = rootOf(src);
  // Same chain with different caption settings (options.captions or the plain options.style) is a new version.
  const capKey = (o) => JSON.stringify([o?.captions || null, o?.style || null]);
  if (!force && !['trim', 'edit'].includes(type)) {
    const chainKey = [...(src.meta?.chain || []), ...st].join('>');
    const existing = versionsOf(root.id).find((v) => (v.meta?.chain || []).join('>') === chainKey && capKey(v.meta?.options) === capKey(options));
    if (existing) return { existing: true, asset: existing };
  }
  // Same request while one is already running → return that job.
  const running = db.prepare("SELECT id, json_extract(input,'$.options') options FROM jobs WHERE kind='edit' AND status IN ('queued','running') AND json_extract(input,'$.asset_id')=? AND json_extract(input,'$.type')=?").all(src.id, type)
    .find((j) => { try { return capKey(JSON.parse(j.options || '{}')) === capKey(options); } catch { return false; } });
  if (running && !['trim', 'edit'].includes(type)) return { job: { id: running.id }, existing: false };
  const job = await submitJob({ kind: 'edit', model: 'ffmpeg', brand_id: brandId || src.brand_id, input: { asset_id: src.id, root_id: root.id, type, steps: st, options, label } });
  return { job, existing: false };
}

/** Runs a version synchronously (agent tools, tests). Returns the new asset. */
export async function renderVersion(args) {
  const r = await createVersion(args);
  if (r.asset) return r.asset;
  const done = await waitForJob(r.job.id, 30 * 60 * 1000);
  if (done.status !== 'succeeded') throw new Error(done.error || `Edit ${done.status}`);
  return getAsset(done.output.asset_ids[0]);
}

export { probeVideo };
