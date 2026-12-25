// /api/videos: quick video generation, gallery, versions (no silence, upscale, captions, trim), editor, zips.
import { COPY_CRAFT } from '../lib/copywriting.js';
import fs from 'node:fs';
import path from 'node:path';
import { db, rows } from '../lib/db.js';
import { needBrand } from '../lib/brand-scope.js';
import { HttpError, sendFile } from '../lib/http.js';
import { submitJob, listJobs, getJob, providerFor } from '../lib/jobs.js';
import { getAsset, assetFile, updateAsset, withUrl, MEDIA_DIR } from '../lib/storage.js';
import { completeJson } from '../lib/llm.js';
import { getProduct, getBrand, productBlock } from '../agent/context.js';
import { rewritePrompt, rawPrompt, autoDuration, clampDuration, videoModel } from '../lib/video-ai.js';
import { videoOptionLists, videoStyle, videoFormat, VIDEO_ASPECTS, VIDEO_LANGUAGES, VIDEO_SETTINGS } from '../lib/video-options.js';
import { createVersion, versionsOf, rootOf, VERSION_LABELS } from '../lib/video-versions.js';
import { transcribeFile, toSrt, captionGroups } from '../lib/video-whisper.js';
import { CAPTION_STYLES } from '../lib/video-captions.js';
import { frameStrip, run, tmpDir, clampSegments } from '../lib/video-ffmpeg.js';
import { config } from '../lib/env.js';
import { planAd, submitAd, quickAdEstimate, tidyPlan, remakeShots, reeditAd } from '../lib/video-ad.js';
import { dismissJob } from '../lib/images-ads.js';

const ASPECTS = [...VIDEO_ASPECTS, '4:5']; // 4:5 kept for older saved videos and the agent tool.
const RESOLUTIONS = ['480p', '720p', '1080p'];

function setting(key, def) {
  const r = db.prepare('SELECT value FROM settings WHERE key=?').get(key);
  if (!r) return def;
  try { return JSON.parse(r.value); } catch { return r.value; }
}

/**
 * Video minutes used this month (all brands) vs the `video_minutes_budget` setting (minutes, default 30).
 * Each minute of video counts by resolution: 480p counts 0.42, 720p counts 1 and 1080p counts 2.
 */
export function videoMinutes() {
  const d = new Date();
  const start = new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
  const used = db.prepare(`SELECT COALESCE(SUM(a.duration * CASE json_extract(j.input,'$.resolution') WHEN '480p' THEN 0.42 WHEN '1080p' THEN 2 ELSE 1 END),0) s
    FROM assets a JOIN jobs j ON j.id=a.job_id WHERE j.kind='video' AND a.kind='video' AND a.created_at>=?`).get(start).s;
  const budget = Number(setting('video_minutes_budget', 30)) || 30;
  const usedMin = used / 60;
  return { used_seconds: Math.round(used), used_min: +usedMin.toFixed(2), budget_min: budget, remaining_min: +Math.max(0, budget - usedMin).toFixed(1) };
}

const NOT_VERSION = "json_extract(meta,'$.version') IS NULL";
const NOT_ARCHIVED = "COALESCE(json_extract(meta,'$.archived'),0)=0";
const NOT_PART = "json_extract(input,'$.meta.part_of') IS NULL"; // steps of an ad cut (frames, clips) stay out of the lists

function listVideos({ brandId, view = 'videos', show = 'all', q }) {
  const where = ['kind=?', NOT_VERSION, NOT_ARCHIVED, "COALESCE(role,'') NOT IN ('frame')"];
  const args = ['video'];
  if (brandId) { where.push('brand_id=?'); args.push(brandId); }
  if (view === 'videos') where.push("role='generated'", "json_extract(meta,'$.director_project') IS NULL", "json_extract(meta,'$.part_of') IS NULL");
  if (show === 'saved') where.push('saved=1');
  if (show === 'mine') where.push("COALESCE(json_extract(meta,'$.source'),'') != 'agent'");
  if (q) { where.push('(title LIKE ? OR prompt LIKE ?)'); args.push(`%${q}%`, `%${q}%`); }
  const list = rows(db.prepare(`SELECT * FROM assets WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 500`).all(...args), ['meta']).map(withUrl);
  const counts = new Map(db.prepare(`SELECT parent_id, COUNT(*) n FROM assets WHERE parent_id IS NOT NULL AND ${NOT_ARCHIVED} AND json_extract(meta,'$.version') IS NOT NULL GROUP BY parent_id`).all().map((r) => [r.parent_id, r.n]));
  return list.map((a) => ({ ...a, versions: counts.get(a.id) || 0 }));
}

function nextNumber(brandId) {
  const r = db.prepare(`SELECT COUNT(*) n FROM jobs WHERE kind='video' AND brand_id IS ? AND json_extract(input,'$.meta.director_project') IS NULL AND ${NOT_PART}`).get(brandId);
  return (r?.n || 0) + 1;
}

function mustVideo(idv) {
  const a = getAsset(idv);
  if (!a) throw new HttpError(404, 'Video not found');
  if (a.kind !== 'video') throw new HttpError(400, 'That asset is not a video');
  return a;
}

const slug = (s) => String(s || 'video').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'video';
const baseName = (root) => (root.meta?.n ? `video-${root.meta.n}` : slug(root.title));
const versionName = (root, v) => `${baseName(root)}-${slug(v.meta?.label || VERSION_LABELS[v.meta?.version] || 'original')}.mp4`;

/** Generates the videos. Shared with the agent's create_video tool. */
export async function generateVideos(b, brandId) {
  const prompt = String(b.prompt || '').trim();
  if (!prompt) throw new HttpError(400, 'Add a prompt for the video');
  // Ad cut: a planned multi-shot ad with a voiceover or song and an end card on the real product photo.
  if (b.mode === 'ad') {
    // A plan the caller already has (from /api/videos/ad/plan, possibly edited) is cleaned and used as is.
    if (b.plan?.beats?.length && !b.plan_id) {
      const seconds = b.plan.beats.map((x) => Math.max(3, Math.min(8, Math.round(Number(x.seconds) || 4))));
      const plan = tidyPlan(b.plan, { seconds, song: b.plan.kind === 'song' });
      const job = await submitAd({ plan, prompt, product_id: b.product_id, aspect_ratio: b.aspect_ratio, resolution: b.resolution, brandId, n: nextNumber(brandId), source: b.source || 'videos' });
      return { jobs: [job], mode: 'ad', plan };
    }
    const planned = b.plan_id ? null : await planAd({ prompt, brandId, productId: b.product_id || null, duration: b.duration, aspect_ratio: b.aspect_ratio, resolution: b.resolution });
    const job = await submitAd({ plan_id: b.plan_id || planned.plan_id, prompt, product_id: b.product_id, aspect_ratio: b.aspect_ratio, resolution: b.resolution, brandId, n: nextNumber(brandId), source: b.source || 'videos' });
    return { jobs: [job], mode: 'ad', plan: job.input?.plan };
  }
  const m = videoModel(b.model || 'seedance-2');
  if (!m) throw new HttpError(400, 'No video models available');
  const count = Math.max(1, Math.min(4, Number(b.count) || 1));
  if (b.request_id) {
    const existing = db.prepare('SELECT id FROM jobs WHERE idempotency_key LIKE ?').all(`${b.request_id}:%`);
    if (existing.length) return { jobs: existing.map((e) => getJob(e.id)), duplicate: true };
  }
  const resolution = RESOLUTIONS.includes(b.resolution) ? b.resolution : '720p';
  const duration = b.auto ? autoDuration(prompt, m.id) : clampDuration(m.id, b.duration ?? 15);
  const product = b.product_id ? getProduct(b.product_id) : null;
  const refs = [...new Set([...(product?.hero_asset_id ? [product.hero_asset_id] : []), ...(b.reference_ids || [])])].slice(0, m.refs || 9);
  const aspectIn = ASPECTS.includes(b.aspect_ratio) ? b.aspect_ratio : '9:16';
  const aspect = aspectIn === 'Adaptive' ? adaptiveAspect(refs) : aspectIn;
  const style = videoStyle(b.style).label;
  const format = videoFormat(b.format).label;
  // Settings: promptmax (rewrite), voices (native sound), better_pacing, language. Old callers send sound/raw_prompt.
  const settings = { ...Object.fromEntries(VIDEO_SETTINGS.map((x) => [x.key, x.default])), ...(b.settings || {}) };
  if (b.raw_prompt) settings.promptmax = false;
  if (b.sound === false) settings.voices = false;
  const language = VIDEO_LANGUAGES.includes(b.language) ? b.language : 'English';
  const shots = !settings.promptmax
    ? Array.from({ length: count }, () => ({ title: prompt.slice(0, 40), prompt: b.raw_prompt ? prompt : rawPrompt({ prompt, style, format, hasReference: refs.length > 0 }) }))
    : await rewritePrompt({ prompt, style, format, duration, aspect_ratio: aspect, product, hasReference: refs.length > 0, count, sound: !!settings.voices, language, betterPacing: !!settings.better_pacing });
  const batch = `vb_${Date.now().toString(36)}`;
  const jobs = [];
  let n = nextNumber(brandId);
  for (let i = 0; i < count; i++) {
    jobs.push(await submitJob({
      kind: 'video', model: m.id, brand_id: brandId, batch_id: batch,
      idempotency_key: b.request_id ? `${b.request_id}:${i}` : null,
      input: {
        prompt: shots[i].prompt, duration, aspect_ratio: aspect, resolution, reference_ids: refs, sound: !!settings.voices,
        product_id: product?.id || null, project_id: b.project_id || null, title: shots[i].title || `Video ${n}`,
        meta: { n: n++, user_prompt: prompt, style, format, auto: !!b.auto, duration, resolution, aspect_choice: aspectIn, settings, language, source: b.source || 'videos', reference_ids: b.reference_ids || [] },
      },
    }));
  }
  return { jobs, duration, prompts: shots };
}

/** Estimated cost of a request before it runs. */
export function videoCost(b) {
  const m = videoModel(b.model || 'seedance-2');
  if (!m) throw new HttpError(400, 'No video models available');
  const count = Math.max(1, Math.min(4, Number(b.count) || 1));
  const duration = b.auto ? autoDuration(b.prompt || '', m.id) : clampDuration(m.id, b.duration ?? 15);
  const resolution = RESOLUTIONS.includes(b.resolution) ? b.resolution : '720p';
  return { usd: +(Number(providerFor('video', m.id).estimate({ duration, resolution }, m.id)) * count).toFixed(3), duration, count };
}

/** "Adaptive": the ratio nearest the first reference image, else vertical 9:16. */
function adaptiveAspect(refIds) {
  const a = refIds.map((x) => getAsset(x)).find((x) => x?.width && x?.height);
  if (!a) return '9:16';
  const r = a.width / a.height;
  const opts = VIDEO_ASPECTS.filter((x) => x !== 'Adaptive').map((x) => { const [w, h] = x.split(':').map(Number); return { x, d: Math.abs(Math.log(r / (w / h))) }; });
  return opts.sort((p, q) => p.d - q.d)[0].x;
}

export default (r) => {
  r.get('/api/videos/options', () => ({ ...videoOptionLists(), caption_styles: CAPTION_STYLES }));
  r.get('/api/videos/minutes', () => videoMinutes());

  r.get('/api/videos', ({ brandId, allBrands, query }) => {
    const view = query.view === 'library' ? 'library' : 'videos';
    // All Brands: every brand's videos; otherwise this brand's (or brand-less ones when no brand is set).
    const scope = allBrands ? 'brand_id IS NOT NULL' : 'brand_id IS ?';
    const sArgs = allBrands ? [] : [brandId];
    const pending = listJobs(`kind='video' AND status IN ('queued','running') AND ${scope} AND json_extract(input,'$.meta.director_project') IS NULL AND ${NOT_PART}`, ...sArgs);
    const failed = view === 'videos' ? listJobs(`kind='video' AND status='failed' AND ${scope} AND json_extract(input,'$.meta.director_project') IS NULL AND ${NOT_PART} AND COALESCE(json_extract(output,'$.dismissed'),0)=0 AND updated_at > ?`, ...sArgs, new Date(Date.now() - 86400e3).toISOString()) : [];
    return { pending: view === 'videos' ? pending : [], failed, assets: listVideos({ brandId, view, show: query.show, q: query.q }), minutes: videoMinutes() };
  });

  r.post('/api/videos/estimate', async ({ json }) => {
    const b = await json();
    if (b.mode === 'ad') return quickAdEstimate({ prompt: b.prompt, duration: b.duration, productId: b.product_id || null, resolution: b.resolution });
    const { usd, duration } = videoCost(b);
    return { usd, duration };
  });

  // Plans an ad cut (free) and quotes it. Generate with { mode: 'ad', plan_id } to make it.
  r.post('/api/videos/ad/plan', async ({ json, brandId }) => {
    const b = await json();
    return planAd({ prompt: b.prompt, brandId, productId: b.product_id || null, duration: b.duration, aspect_ratio: b.aspect_ratio, resolution: b.resolution });
  });

  // Hides a failed video from the gallery for good (the same as on Images).
  r.post('/api/videos/jobs/:id/dismiss', ({ params }) => dismissJob(params.id));
  // Remake some shots of an ad cut: returns the estimate unless confirm is true.
  // Re-edit an ad cut from its parts (reframe shots): no cost.
  r.post('/api/videos/jobs/:id/reedit', async ({ params, json }) => reeditAd(params.id, await json()));
  r.post('/api/videos/jobs/:id/remake', async ({ params, json }) => { const b = await json(); return remakeShots(params.id, b?.beats, { confirm: b?.confirm === true }); });

  r.post('/api/videos/generate', async ({ json, brandId }) => {
    const b = await json();
    return generateVideos(b, needBrand(brandId));
  });

  r.get('/api/videos/:id', ({ params }) => {
    const a = mustVideo(params.id);
    const root = rootOf(a);
    const pending = listJobs("kind='edit' AND status IN ('queued','running') AND json_extract(input,'$.root_id')=?", root.id);
    const failed = listJobs("kind='edit' AND status='failed' AND json_extract(input,'$.root_id')=? AND updated_at > ?", root.id, new Date(Date.now() - 3600e3).toISOString());
    return { ...root, versions: versionsOf(root.id), pending_edits: pending, failed_edits: failed.slice(0, 3) };
  });

  r.get('/api/videos/:id/versions', ({ params }) => versionsOf(rootOf(mustVideo(params.id)).id));

  r.post('/api/videos/:id/versions', async ({ params, json, brandId }) => {
    const b = await json();
    const a = mustVideo(params.id);
    const type = String(b.type || '');
    if (type === 'trim' && !(Number(b.options?.end) > Number(b.options?.start || 0))) throw new HttpError(400, 'Trim needs start and end seconds');
    return createVersion({ assetId: b.from || a.id, type, steps: b.steps, options: b.options || {}, brandId, force: !!b.force });
  });

  // Editor render: keep segments, optional voiceover (TTS job, ducked mix) and captions.
  r.post('/api/videos/:id/edit', async ({ params, json, brandId }) => {
    const b = await json();
    const a = mustVideo(params.id);
    const steps = [];
    const asked = (b.segments || []).filter((s) => Number(s.end) > Number(s.start));
    const segs = clampSegments(asked, a.duration);
    if (asked.length && !segs.length) throw new HttpError(400, 'Nothing left to keep: the kept parts are outside the video');
    const full = segs.length === 1 && segs[0].start <= 0.05 && (!a.duration || segs[0].end >= a.duration - 0.05);
    if (segs.length && !full) steps.push('segments');
    if (b.voiceover?.text?.trim()) steps.push('voiceover');
    if (b.captions?.enabled) steps.push('captions');
    if (!steps.length) throw new HttpError(400, 'Nothing to render: trim, add a voiceover or turn on captions');
    return createVersion({ assetId: a.id, type: 'edit', steps, options: { segments: segs, voiceover: b.voiceover || null, captions: b.captions || null }, brandId, label: 'Edited' });
  });

  r.post('/api/videos/:id/transcript', async ({ params }) => {
    const a = mustVideo(params.id);
    const tr = await transcribeFile(assetFile(a.id));
    const transcript = { text: tr.text, segments: tr.segments, sentences: tr.sentences, words: tr.words, at: new Date().toISOString() };
    updateAsset(a.id, { meta: { ...(a.meta || {}), transcript } });
    return transcript;
  });

  r.get('/api/videos/:id/srt', async ({ params, res }) => {
    const a = mustVideo(params.id);
    const words = a.meta?.transcript?.words || (await transcribeFile(assetFile(a.id))).words;
    const body = toSrt(captionGroups(words), { duration: a.duration });
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': `attachment; filename="${slug(a.title)}.srt"` });
    res.end(body);
  });

  // Timeline thumbnails: one JPEG strip with n frames, cached under media/cache.
  r.get('/api/videos/:id/frames', async ({ params, query }) => {
    const a = mustVideo(params.id);
    const n = Math.max(4, Math.min(40, Number(query.n) || 16));
    const rel = `cache/strips/${a.id}-${n}.jpg`;
    const file = path.join(MEDIA_DIR, rel);
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      await frameStrip(assetFile(a.id), file, { n, height: 96 });
    }
    return { url: `/media/${rel}`, n, duration: a.duration };
  });

  r.get('/api/videos/:id/download', ({ params, req, res }) => {
    const a = mustVideo(params.id);
    const root = rootOf(a);
    const name = a.id === root.id ? `${baseName(root)}.mp4` : versionName(root, a);
    sendFile(req, res, assetFile(a.id), { 'Content-Disposition': `attachment; filename="${name}"` });
  });

  // Zip of versions. set=original (uncaptioned versions), captions (captioned ones), everything.
  r.get('/api/videos/:id/zip', async ({ params, query, res }) => {
    const root = rootOf(mustVideo(params.id));
    const versions = versionsOf(root.id);
    const hasCaps = (v) => (v.meta?.chain || []).includes('captions');
    const set = query.set || 'everything';
    const pick = set === 'captions' ? versions.filter(hasCaps) : set === 'original' ? [root, ...versions.filter((v) => !hasCaps(v))] : [root, ...versions];
    if (!pick.length) throw new HttpError(404, 'No files in that set yet');
    const t = tmpDir('zip');
    try {
      const used = new Set();
      for (const v of pick) {
        let name = v.id === root.id ? `${baseName(root)}-original.mp4` : versionName(root, v);
        for (let k = 2; used.has(name); k++) name = name.replace(/(-\d+)?\.mp4$/, `-${k}.mp4`);
        used.add(name);
        fs.copyFileSync(assetFile(v.id), t.file(name));
      }
      const zip = t.file('out.zip');
      await run('zip', ['-j', '-q', zip, ...[...used].map((n) => t.file(n))]);
      const data = fs.readFileSync(zip);
      res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${baseName(root)}-${set}.zip"`, 'Content-Length': data.length });
      res.end(data);
    } finally { t.cleanup(); }
  });

  // Ad copy for "Preview as Ad" (cached on the asset).
  r.post('/api/videos/:id/copy', async ({ params, brandId, json }) => {
    const b = await json();
    const a = rootOf(mustVideo(params.id));
    if (a.meta?.copy && !b.regenerate) return a.meta.copy;
    const brand = getBrand(brandId || a.brand_id);
    const product = a.product_id ? getProduct(a.product_id) : null;
    const ask = () => completeJson(`Write Meta ad copy for this video ad.
Brand: ${brand?.name || 'the brand'}. ${brand?.voice ? `Voice: ${brand.voice}.` : ''}
${product ? productBlock(product, { full: true }) : ''}
Video idea: ${a.meta?.user_prompt || a.prompt || a.title}
${a.meta?.transcript?.text ? `What is said: ${a.meta.transcript.text.slice(0, 1500)}` : ''}
The copy sits above the video, so it carries the same idea without retelling it: 60 to 110 words, same beats, shorter.
Return {"primary_text": string (short paragraphs with a blank line between them), "headline": string (max 40 chars), "description": string (max 30 chars), "cta": "Shop Now"|"Learn More"|"Order Now"}`, { system: COPY_CRAFT, model: config.chatModel(), maxTokens: 3000 });
    const copy = await ask().catch(() => ask());
    updateAsset(a.id, { meta: { ...(a.meta || {}), copy } });
    return copy;
  });
};
