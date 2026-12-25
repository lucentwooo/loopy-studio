// Director: reference ingest (Remake/Clone), shot rendering, and final assembly.
import fs from 'node:fs';
import path from 'node:path';
import { db, id, now, insert, update, row, rows } from './db.js';
import { bus } from './bus.js';
import { submitJob, waitForJob, getJob, catalog, providerFor } from './jobs.js';
import { getAsset, assetFile, saveAsset, saveAssetFromFile, downloadAsset, updateAsset, withUrl } from './storage.js';
import { tmpDir, run, probeVideo, normalizeClip, concatClips, mixVoiceover, withSlot, realPackEnding } from './video-ffmpeg.js';
import { transcribeFile, alignToScript, scriptFromPrompt } from './video-whisper.js';
import { burnCaptions } from './video-captions.js';
import { analyzeVideo, videoModel } from './video-ai.js';
import { planVideo } from './video-plan.js';
import { directorFormat, directorStyles, directorEra, normalizeModifiers, directorVersion, minutesRate, DEFAULT_MODIFIERS, DEFAULT_VERSION, ASPECT_RATIOS } from './video-options.js';
import { getProduct, getBrand, brandProducts } from '../agent/context.js';
import { HttpError } from './http.js';
import { assertPublicUrl, safeFetch } from './net.js';

const PJ = ['input', 'plan'];
export const getProject = (pid) => row(db.prepare('SELECT * FROM director_projects WHERE id=?').get(pid), PJ);
export const listProjects = (brandId, allBrands = false) => rows((allBrands ? db.prepare('SELECT * FROM director_projects WHERE brand_id IS NOT NULL ORDER BY created_at DESC LIMIT 200').all() : db.prepare('SELECT * FROM director_projects WHERE brand_id IS ? ORDER BY created_at DESC LIMIT 200').all(brandId)), PJ)
  .map((p) => ({ ...p, final: p.final_asset_id ? getAsset(p.final_asset_id) : null }));

export function saveProject(pid, fields) {
  update('director_projects', pid, { ...fields, updated_at: now() });
  const p = getProject(pid);
  bus.emit('notify', { type: 'director', id: pid, status: p.status });
  return p;
}
export function createProject({ brandId, title, input, plan, status = 'planned' }) {
  const p = { id: id('dp_'), brand_id: brandId, title: title || 'Untitled video', input, plan, status, final_asset_id: null, error: null, created_at: now(), updated_at: now() };
  insert('director_projects', p);
  bus.emit('notify', { type: 'director', id: p.id, status });
  return getProject(p.id);
}

export const KIT_KINDS = { product: 'Products', person: 'People', location: 'Locations', prop: 'Props', voice: 'Voices', broll: 'B-Roll' };

/** Output size per aspect ratio (720p tier). */
export function sizeFor(aspect, resolution = '720p') {
  const base = resolution === '1080p' ? 1080 : resolution === '480p' ? 480 : 720;
  const map = { '9:16': [base, Math.round(base * 16 / 9)], '16:9': [Math.round(base * 16 / 9), base], '1:1': [base, base], '4:5': [base, Math.round(base * 5 / 4)], '4:3': [Math.round(base * 4 / 3), base], '3:4': [base, Math.round(base * 4 / 3)], '21:9': [Math.round(base * 21 / 9), base] };
  const [w, h] = map[aspect] || map['9:16'];
  return { width: w - (w % 2), height: h - (h % 2) };
}

const isDirectVideo = (u) => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(new URL(u).pathname);

/** Gets a reference video into the library from an asset id or a URL (direct file, else yt-dlp). */
export async function ingestReference({ url, asset_id, brandId }) {
  if (asset_id) { const a = getAsset(asset_id); if (!a || a.kind !== 'video') throw new HttpError(400, 'Reference must be a video'); return a; }
  if (!url) throw new HttpError(400, 'Give a video URL or upload a video');
  const u = await assertPublicUrl(url);
  if (isDirectVideo(url)) return downloadAsset(u.href, { brand_id: brandId, role: 'reference', title: path.basename(u.pathname), meta: { source_url: url } });
  // Try a HEAD to catch direct links without an extension.
  try {
    const h = await safeFetch(u.href, { method: 'HEAD', timeoutMs: 15000 });
    if ((h.headers.get('content-type') || '').startsWith('video/')) return downloadAsset(u.href, { brand_id: brandId, role: 'reference', title: 'Reference video', meta: { source_url: url } });
  } catch { /* fall through to yt-dlp */ }
  const t = tmpDir('dl');
  try {
    // Known video sites only: the generic reader follows redirects to any address, including private ones.
    await run('yt-dlp', ['--no-playlist', '--use-extractors', 'default,-generic', '-f', 'mp4/best[ext=mp4]/best', '--max-filesize', '150M', '-o', t.file('ref.%(ext)s'), u.href], { timeoutMs: 4 * 60 * 1000 });
    const f = fs.readdirSync(t.dir).find((x) => x.startsWith('ref.'));
    if (!f) throw new Error('no file');
    return await saveAssetFromFile(t.file(f), { brand_id: brandId, role: 'reference', title: 'Reference video', meta: { source_url: url } });
  } catch (e) {
    throw new HttpError(400, `Could not download that video (${String(e.message).slice(0, 160)}). Upload the file instead.`);
  } finally { t.cleanup(); }
}

/** Keyframes + transcript + vision for a reference; cached on the asset (meta.analysis). Keyframes are saved as frame assets. */
export async function analyzeReference(asset, { brand, force = false } = {}) {
  if (!force && asset.meta?.analysis) return asset.meta;
  const t = tmpDir('ref');
  try {
    const r = await analyzeVideo(assetFile(asset.id), { brand, keepFramesDir: t.dir });
    const frames = [];
    for (const f of r.frames) {
      const fa = await saveAsset(fs.readFileSync(f.file), { mime: 'image/jpeg', brand_id: asset.brand_id, role: 'frame', parent_id: asset.id, title: `Frame ${f.t}s`, meta: { t: f.t } });
      frames.push({ t: f.t, asset_id: fa.id, url: fa.url });
    }
    const meta = { ...(asset.meta || {}), analysis: r.analysis, transcript: { text: r.transcript.text, sentences: r.transcript.sentences }, frames, duration: r.duration };
    updateAsset(asset.id, { meta });
    return meta;
  } finally { t.cleanup(); }
}

// ---------- Planning ----------

export const directorVoices = () => catalog('tts').find((m) => m.default)?.voices || catalog('tts')[0]?.voices || [];

/** Kit assets (people, locations, props, products) for a brand, plus every product hero photo. */
export function kitAssets(brandId, kind) {
  const where = ["json_extract(meta,'$.kit_kind') IS NOT NULL", "COALESCE(json_extract(meta,'$.archived'),0)=0"];
  const args = [];
  if (brandId) { where.push('brand_id=?'); args.push(brandId); }
  if (kind) { where.push("json_extract(meta,'$.kit_kind')=?"); args.push(kind); }
  const list = rows(db.prepare(`SELECT * FROM assets WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 500`).all(...args), ['meta']).map(withUrl);
  if (!kind || kind === 'product') {
    const heroes = db.prepare('SELECT id, name, hero_asset_id FROM products WHERE brand_id IS ? AND hero_asset_id IS NOT NULL').all(brandId);
    for (const p of heroes) {
      if (list.some((a) => a.id === p.hero_asset_id)) continue;
      const a = getAsset(p.hero_asset_id);
      if (a) list.push({ ...a, title: p.name, meta: { ...(a.meta || {}), kit_kind: 'product', product_name: p.name, virtual: true } });
    }
  }
  return list;
}

export const DEFAULT_INPUT = () => ({ format: 'Auto', styles: ['Auto'], era: 'Auto', modifiers: DEFAULT_MODIFIERS(), aspect_ratio: 'Adaptive', resolution: '720p', model: 'seedance-2', version: DEFAULT_VERSION, quantity: 1 });

/** Cleans a Director request (new or old field shapes) into the stored input. */
export function normalizeInput(b = {}) {
  const d = DEFAULT_INPUT();
  const modifiers = normalizeModifiers(b.modifiers ?? d.modifiers, b.language);
  const model = catalog('video').some((m) => m.id === b.model) ? b.model : d.model;
  return {
    ...d, ...b,
    prompt: String(b.prompt || '').trim(),
    format: directorFormat(b.format).label,
    styles: directorStyles(b.styles ?? b.style),
    era: directorEra(b.era),
    modifiers, language: modifiers.language,
    aspect_ratio: ASPECT_RATIOS.includes(b.aspect_ratio) ? b.aspect_ratio : b.aspect_ratio === '4:5' ? '4:5' : d.aspect_ratio,
    resolution: ['480p', '720p', '1080p'].includes(b.resolution) ? b.resolution : d.resolution,
    model, version: directorVersion(b.version),
    references: Array.isArray(b.references) ? b.references : [],
    format_custom: b.format_custom ? String(b.format_custom).slice(0, 1500) : undefined,
    style_custom: b.style_custom ? String(b.style_custom).slice(0, 1500) : undefined,
  };
}

/** Plans one project: reference ingest (Remake/Clone), kit, then planVideo (skills or simple planner). */
export async function planProject(pid, brandId) {
  try {
    const p = getProject(pid);
    const inp = p.input;
    const step = (s) => saveProject(pid, { plan: { step: s } });
    let reference = null;
    let mode = null;
    const refSrc = inp.trace_url || inp.trace_asset_id ? { url: inp.trace_url, asset_id: inp.trace_asset_id, mode: 'trace' } : inp.clone_url || inp.clone_asset_id ? { url: inp.clone_url, asset_id: inp.clone_asset_id, mode: 'clone' } : null;
    if (refSrc) {
      step('Breaking down the reference video');
      const asset = await ingestReference({ url: refSrc.url, asset_id: refSrc.asset_id, brandId });
      const meta = await analyzeReference(asset, { brand: getBrand(brandId) });
      reference = { asset_id: asset.id, duration: meta.duration, transcript: meta.transcript, analysis: meta.analysis, frames: meta.frames };
      mode = refSrc.mode;
    }
    const product = inp.product_id ? getProduct(inp.product_id) : null;
    const kit = kitAssets(brandId).filter((a) => a.kind === 'image');
    const picked = (inp.references || []).map((x) => getAsset(x)).filter(Boolean);
    // Images attach to every shot; videos and audio only guide the plan (their transcript and title).
    const chosen = picked.filter((a) => a.kind === 'image').map((a) => ({ ...a, meta: { ...(a.meta || {}), kit_kind: a.meta?.kit_kind || 'reference' } }));
    const guides = picked.filter((a) => a.kind !== 'image').map((a) => `- ${a.kind} "${a.title || a.id}"${a.meta?.transcript?.text ? `: says "${String(a.meta.transcript.text).slice(0, 600)}"` : a.prompt ? `: ${String(a.prompt).slice(0, 300)}` : ''}`).join('\n');
    const plan = await planVideo({
      brandId, brand: getBrand(brandId), prompt: guides ? `${inp.prompt}\n\nThe user attached these for guidance:\n${guides}` : inp.prompt, product, products: brandProducts(brandId),
      kit: [...chosen, ...kit.filter((k) => !chosen.some((c) => c.id === k.id))].slice(0, 40), reference, mode,
      format: inp.format, styles: inp.styles ?? inp.style, era: inp.era, modifiers: inp.modifiers, language: inp.language, version: inp.version,
      format_custom: inp.format_custom, style_custom: inp.style_custom,
      aspect_ratio: !inp.aspect_ratio || inp.aspect_ratio === 'Adaptive' ? '9:16' : inp.aspect_ratio, model: inp.model, voices: directorVoices(), onStep: step,
    });
    // User-picked references go on every shot.
    if (chosen.length) for (const s of plan.shots) s.kit_refs = [...new Set([...chosen.map((c) => c.id), ...s.kit_refs])];
    if (reference) plan.reference = { asset_id: reference.asset_id, mode, hook: reference.analysis?.hook, frames: reference.frames };
    plan.estimate = estimatePlan(plan, inp);
    saveProject(pid, { plan, title: plan.title, status: 'planned' });
  } catch (e) {
    console.warn('[director] plan failed:', e);
    saveProject(pid, { status: 'failed', error: String(e.message || e).slice(0, 800) });
  }
}

/** Creates `quantity` projects and plans them (in the background unless wait). Shared by the route and the agent tool. */
export async function createPlans(b, brandId, { wait = false } = {}) {
  if (!String(b.prompt || '').trim() && !b.trace_url && !b.trace_asset_id && !b.clone_url && !b.clone_asset_id) throw new HttpError(400, 'Describe a video or add a Remake or Clone reference');
  const input = normalizeInput(b);
  const quantity = Math.max(1, Math.min(4, Number(b.quantity) || 1));
  const made = [];
  for (let i = 0; i < quantity; i++) {
    const p = createProject({ brandId, title: (input.prompt || 'Traced video').slice(0, 60), input: { ...input, quantity: 1, variant: i + 1 }, plan: null, status: 'planning' });
    made.push(p);
    if (wait) await planProject(p.id, brandId); else planProject(p.id, brandId);
  }
  return wait ? made.map((p) => getProject(p.id)) : made;
}

const SHEET_MODEL = 'nano-banana-pro';
const TTS_MODEL = 'elevenlabs-multilingual-v2';
const needsSheet = (x) => !x.asset_id && !x.kit_asset_id && (x.sheet_prompt || x.plate_prompt);
const hookVariants = (plan, inp) => (normalizeModifiers(inp?.modifiers).hooks.on ? (plan.hooks || []).filter((h) => h.shots?.length) : []);
const hookShotCount = (plan) => (Number.isInteger(plan.hook_shot_count) ? plan.hook_shot_count : 1);

/** Cost before render: clips not yet rendered, character sheets and plates, voiceover. */
export function estimatePlan(plan, inp = {}) {
  const model = inp.model || 'seedance-2';
  const res = inp.resolution || '720p';
  const out = { usd: 0, video_usd: 0, image_usd: 0, voice_usd: 0, clips: 0, seconds: 0, images: 0, video_minutes: 0 };
  if (!plan?.shots) return out;
  let vp = null, ip = null, tp = null;
  try { vp = providerFor('video', model); } catch { /* none */ }
  try { ip = providerFor('image', SHEET_MODEL); } catch { /* none */ }
  try { tp = providerFor('tts', TTS_MODEL); } catch { /* none */ }
  const add = (s) => { if (s.asset_id) return; out.video_usd += Number(vp?.estimate({ duration: s.duration, resolution: res }, model)) || 0; out.seconds += Number(s.duration) || 0; out.clips++; };
  plan.shots.forEach(add);
  for (const h of hookVariants(plan, inp)) h.shots.forEach(add);
  const sheets = [...(plan.storyboard?.characters || []), ...(plan.storyboard?.locations || [])].filter(needsSheet);
  out.images = sheets.length;
  out.image_usd = sheets.length * (Number(ip?.estimate({ resolution: '2K' }, SHEET_MODEL)) || 0);
  if (!plan.native_dialogue && plan.script?.length) out.voice_usd = (Number(tp?.estimate({ text: plan.script.map((l) => l.line).join(' ') }, TTS_MODEL)) || 0) * (1 + hookVariants(plan, inp).length);
  out.usd = +(out.video_usd + out.image_usd + out.voice_usd).toFixed(2);
  out.video_usd = +out.video_usd.toFixed(2); out.image_usd = +out.image_usd.toFixed(2); out.voice_usd = +out.voice_usd.toFixed(3);
  out.video_minutes = +((out.seconds / 60) * minutesRate(res)).toFixed(2);
  return out;
}

/** Character sheets and location plates (paid image jobs) before any clip, so every clip copies the same faces and places. */
async function renderSheets(pid, plan, brandId) {
  const items = [...(plan.storyboard?.characters || []).map((c) => ({ c, kind: 'person' })), ...(plan.storyboard?.locations || []).map((c) => ({ c, kind: 'location' }))].filter(({ c }) => needsSheet(c));
  if (!items.length) return;
  await Promise.all(items.map(async ({ c, kind }) => {
    const prompt = kind === 'person' ? `${c.sheet_prompt}${c.sheet_prompt.includes('sheet') ? '' : ' Character reference sheet: front face, profile and full body on a neutral grey background, plain base outfit.'} No text, no labels.` : `${c.plate_prompt} No people, no text.`;
    const job = await submitJob({ kind: 'image', model: SHEET_MODEL, brand_id: brandId, input: { prompt, aspect_ratio: kind === 'person' ? '16:9' : '9:16', resolution: '2K', title: `${plan.title} · ${c.name}`, meta: { director_project: pid, kit_kind: kind, description: c.name } }, idempotency_key: `dir:${pid}:sheet:${hashStr(c.name + prompt)}` });
    const j = await waitForJob(job.id, 15 * 60 * 1000);
    if (j.status === 'succeeded') c.asset_id = j.output.asset_ids[0];
    else throw new Error(`${kind === 'person' ? 'Character sheet' : 'Location plate'} for ${c.name} failed: ${j.error || j.status}`);
    saveProject(pid, { plan });
  }));
}

/** Reference images for one clip: kit refs, sheets of the people in it, its location plate, the product photo. */
function shotRefs(s, plan, productHero, model) {
  const sb = plan.storyboard || {};
  const sheet = (c) => c?.asset_id || c?.kit_asset_id;
  const refs = [
    ...(s.kit_refs || []),
    ...(s.characters || []).map((n) => sheet((sb.characters || []).find((c) => c.name === n))),
    ...(s.location ? [sheet((sb.locations || []).find((l) => l.name === s.location))] : []),
    ...(s.shows_product && productHero ? [productHero] : []),
  ].filter(Boolean);
  return [...new Set(refs)].slice(0, videoModel(model)?.refs || 9);
}

const running = new Set();

/** Renders sheets, every shot (paid video jobs), the voiceover and hook variants, then assembles. Safe to call again: jobs are idempotent. */
export async function renderProject(pid) {
  if (running.has(pid)) return;
  running.add(pid);
  try {
    let p = getProject(pid);
    const plan = p.plan;
    const inp = p.input || {};
    const model = inp.model || 'seedance-2';
    const product = inp.product_id ? db.prepare('SELECT hero_asset_id FROM products WHERE id=?').get(inp.product_id) : null;
    const legacy = Array.isArray(inp.modifiers) ? inp.modifiers : inp.modifiers?.legacy || [];
    const voText = (plan.script || []).map((l) => l.line).join(' ').trim();
    const useVo = !!voText && !plan.native_dialogue && !legacy.includes('Native dialogue');
    p = saveProject(pid, { status: 'rendering', error: null });

    await renderSheets(pid, plan, p.brand_id);

    const tts = async (text, key) => submitJob({ kind: 'tts', model: TTS_MODEL, brand_id: p.brand_id, input: { text, voice: plan.voice?.voice_id, title: `${p.title} voiceover`, meta: { director_project: pid } }, idempotency_key: `dir:${pid}:${key}:${hashStr(text + plan.voice?.voice_id)}` });
    let voJob = null;
    if (useVo) { voJob = await tts(voText, 'vo'); plan.voice = { ...(plan.voice || {}), job_id: voJob.id }; }
    const ar = inp.aspect_ratio && inp.aspect_ratio !== 'Adaptive' ? inp.aspect_ratio : '9:16';
    const variants = hookVariants(plan, inp);
    const submitShot = async (s, key, label) => {
      if (s.asset_id && getAsset(s.asset_id)) { s.status = 'done'; return; }
      const refs = shotRefs(s, plan, product?.hero_asset_id, model);
      const job = await submitJob({
        kind: 'video', model, brand_id: p.brand_id,
        input: { prompt: s.prompt, duration: s.duration, aspect_ratio: ar, resolution: inp.resolution || '720p', reference_ids: refs, sound: !useVo, product_id: inp.product_id || null, title: `${p.title} · ${label}`, meta: { director_project: pid, director_shot: key } },
        idempotency_key: `dir:${pid}:${key}:${hashStr(s.prompt + s.duration + refs.join(','))}`,
      });
      s.job_id = job.id; s.status = 'rendering';
      saveProject(pid, { plan });
    };
    for (const s of plan.shots) await submitShot(s, `shot:${s.n}`, `shot ${s.n}`);
    for (const h of variants) for (const s of h.shots) await submitShot(s, `hook:${h.n}:shot:${s.n}`, `hook ${h.n} shot ${s.n}`);
    const waitShot = async (s) => {
      if (!s.job_id || s.asset_id) return;
      const j = await waitForJob(s.job_id, 45 * 60 * 1000);
      if (j.status === 'succeeded') { s.asset_id = j.output.asset_ids[0]; s.status = 'done'; } else { s.status = 'failed'; s.error = j.error || j.status; }
      saveProject(pid, { plan });
    };
    await Promise.all([...plan.shots, ...variants.flatMap((h) => h.shots)].map(waitShot));
    let voiceAssetId = null;
    if (voJob) {
      const j = await waitForJob(voJob.id, 10 * 60 * 1000);
      if (j.status === 'succeeded') voiceAssetId = j.output.asset_ids[0];
      else throw new Error(`Voiceover failed: ${j.error || j.status}`);
    }
    const failed = plan.shots.filter((s) => s.status === 'failed');
    if (failed.length) throw new Error(`Shot ${failed.map((s) => s.n).join(', ')} failed: ${failed[0].error}`);
    await assembleProject(pid, { clipIds: plan.shots.map((s) => s.asset_id), voiceAssetId });

    // One extra ad per hook variant: its own opening clips + the same body.
    const body = plan.shots.slice(hookShotCount(plan));
    for (const h of variants) {
      try {
        if (h.shots.some((s) => s.status !== 'done')) throw new Error(h.shots.find((s) => s.error)?.error || 'a hook clip failed');
        let vo = null;
        if (useVo) {
          const text = [...(h.lines || []).map((l) => l.line), ...(plan.script || []).filter((l) => (l.shot || 0) > hookShotCount(plan)).map((l) => l.line)].join(' ').trim();
          const vj = await waitForJob((await tts(text, `vo:hook:${h.n}`)).id, 10 * 60 * 1000);
          if (vj.status !== 'succeeded') throw new Error(`voiceover failed: ${vj.error || vj.status}`);
          vo = vj.output.asset_ids[0];
        }
        const a = await assembleProject(pid, { clipIds: [...h.shots.map((s) => s.asset_id), ...body.map((s) => s.asset_id)], voiceAssetId: vo, variant: h.n });
        h.final_asset_id = a.id; h.error = null;
      } catch (e) { h.error = String(e.message || e).slice(0, 300); }
      saveProject(pid, { plan });
    }
  } catch (e) {
    saveProject(pid, { status: 'failed', error: String(e.message || e).slice(0, 800) });
    bus.emit('notify', { message: `Director: ${String(e.message || e).slice(0, 160)}`, level: 'error' });
  } finally { running.delete(pid); }
}

/** Joins clips (normalised to one size/fps), lays the voiceover on top (ducking clip audio), adds captions. */
export async function assembleProject(pid, { clipIds, voiceAssetId = null, captions, variant = null } = {}) {
  const p = getProject(pid);
  if (!p) throw new HttpError(404, 'Project not found');
  const clips = clipIds.map((c) => getAsset(c)).filter(Boolean);
  if (!clips.length) throw new HttpError(400, 'No clips to assemble');
  const inp = p.input || {};
  if (!variant) saveProject(pid, { status: 'assembling', error: null });
  const t = tmpDir('asm');
  try {
    return await withSlot(async () => {
      let size;
      if (!inp.aspect_ratio || inp.aspect_ratio === 'Adaptive') {
        const first = await probeVideo(assetFile(clips[0].id));
        const scale = Math.min(1, 1280 / Math.max(first.width, first.height));
        size = { width: Math.round(first.width * scale / 2) * 2, height: Math.round(first.height * scale / 2) * 2 };
      } else size = sizeFor(inp.aspect_ratio, inp.resolution);
      const norm = [];
      for (const [i, c] of clips.entries()) {
        const shot = p.plan?.shots?.[i];
        const info = await probeVideo(assetFile(c.id));
        const out = t.file(`n${i}.mp4`);
        await normalizeClip(assetFile(c.id), out, { ...size, fps: 30, duration: shot?.duration && info.duration > shot.duration + 0.5 ? shot.duration : undefined });
        norm.push(out);
      }
      let cur = t.file('concat.mp4');
      await concatClips(norm, cur);
      if (voiceAssetId) { const out = t.file('vo.mp4'); await mixVoiceover(cur, assetFile(voiceAssetId), out, { bed: 0.25 }); cur = out; }
      // Product ads close on the real pack photo (AI clips garble small label text). Off with plan.endcard === false.
      const packId = inp.product_id ? db.prepare('SELECT hero_asset_id FROM products WHERE id=?').get(inp.product_id)?.hero_asset_id : null;
      if (packId && getAsset(packId) && (p.plan?.endcard ?? inp.endcard ?? true)) { const out = t.file('endcard.mp4'); await realPackEnding(cur, assetFile(packId), out); cur = out; }
      let transcript = null;
      const wantCaps = captions ?? p.plan?.captions ?? true;
      let noCaps = '';
      // The clips are already paid for: when captions cannot be made here, the video is finished without them.
      if (wantCaps) try {
        const tr = await transcribeFile(cur);
        // Captions spell the script's words (brand names, slang) with the recognised timings.
        const script = clips.map((c) => scriptFromPrompt(c.prompt)).filter(Boolean).join(' ');
        if (script) { tr.words = alignToScript(tr.words, script); tr.text = tr.words.map((w) => w.text).join(' '); }
        transcript = tr.text;
        if (tr.words.length) { const out = t.file('caps.mp4'); await burnCaptions(cur, tr.words, out, { style: inp.caption_style || 'bold', position: packId ? 0.84 : undefined }); cur = out; }
      } catch (e) { noCaps = String(e.message || e).slice(0, 300); console.warn('[director] captions skipped:', noCaps); }
      const final = await saveAssetFromFile(cur, {
        brand_id: p.brand_id, product_id: inp.product_id || null, role: 'generated', title: variant ? `${p.title} · Hook ${variant}` : p.title, prompt: inp.prompt || p.plan?.summary || null,
        meta: { source: 'director', director_project: pid, model: inp.model, aspect_ratio: inp.aspect_ratio || 'Adaptive', resolution: inp.resolution, clips: clips.map((c) => c.id), voice_asset_id: voiceAssetId, transcript: transcript ? { text: transcript } : undefined, styles: inp.styles || (inp.style ? [inp.style] : undefined), format: inp.format, ...(variant ? { hook_variant: variant } : {}) },
      });
      if (variant) return final;
      saveProject(pid, { status: 'done', final_asset_id: final.id });
      bus.emit('notify', { message: noCaps ? `Video ready without captions: ${p.title}. ${noCaps}` : `Video ready: ${p.title}`, level: noCaps ? 'warn' : 'info', type: 'director', id: pid });
      return final;
    });
  } catch (e) {
    if (!variant) saveProject(pid, { status: 'failed', error: String(e.message || e).slice(0, 800) });
    throw e;
  } finally { t.cleanup(); }
}

function hashStr(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); }

/** After a restart, pick up renders that were in flight (their provider jobs keep polling). */
export function resumeRenders() {
  try {
    for (const p of rows(db.prepare("SELECT id FROM director_projects WHERE status IN ('rendering')").all())) setTimeout(() => renderProject(p.id), 3000);
    db.prepare("UPDATE director_projects SET status='failed', error='Interrupted by a restart during assembly' WHERE status IN ('assembling','planning')").run();
  } catch { /* table may not exist yet */ }
}

export { withUrl, getJob };
