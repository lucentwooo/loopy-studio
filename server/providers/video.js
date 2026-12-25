// Video models: Seedance 2 (+fast, mini), Kling 3.0, Grok Imagine, Veo 3.1 lite. Each runs on KIE or Revana.
import { registerProvider } from '../lib/jobs.js';
import { createTask } from '../lib/kie.js';
import { submit } from '../lib/revana.js';
import { publicUrls, pollMedia, mediaBackend, requireMediaBackend, revanaCap, RV } from './_kieutil.js';

const MODELS = [
  { id: 'seedance-2', label: 'Seedance 2', default: true, min: 4, max: 15, refs: 9, desc: 'Best motion and product fidelity from references.' },
  { id: 'seedance-2-fast', label: 'Seedance 2 Fast', min: 4, max: 15, refs: 9, desc: 'Quicker Seedance tier.' },
  { id: 'seedance-2-mini', label: 'Seedance 2 Mini', min: 4, max: 15, refs: 9, desc: 'Cheapest Seedance tier.' },
  { id: 'kling-3.0', label: 'Kling 3.0', min: 3, max: 15, refs: 2, desc: 'First/last frame control, native sound.' },
  { id: 'grok-imagine', label: 'Grok Imagine', min: 6, max: 30, refs: 7, desc: 'Long takes up to 30s with audio.' },
  { id: 'grok-imagine-1.5', label: 'Grok Imagine 1.5', min: 1, max: 15, refs: 1, only: 'revana', desc: 'Animates one picture, 1 to 15s, low cost. Needs a Revana key.' },
  { id: 'veo-3.1-lite', label: 'Veo 3.1 Lite', min: 4, max: 8, refs: 3, desc: 'Google Veo, 4, 6 or 8 seconds.' },
  { id: 'muse-video-2', label: 'Muse Video 2', min: 4, max: 30, refs: 20, only: 'revana', desc: 'Meta. Speaks dialogue, up to 30s, 720p. Needs a Revana key.' },
];
const PER_SEC = { 'seedance-2': 0.12, 'seedance-2-fast': 0.08, 'seedance-2-mini': 0.05, 'kling-3.0': 0.1135, 'grok-imagine': 0.03, 'veo-3.1-lite': 0.05 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));

// Revana list prices per second (api.revana.si/v1/models), by resolution.
const RV_MODEL = { 'muse-video-2': 'muse-video-2.0',  'seedance-2': 'seedance-2.0', 'seedance-2-fast': 'seedance-2.0-fast', 'seedance-2-mini': 'seedance-2.0-mini', 'kling-3.0': 'kling-3.0', 'grok-imagine': 'grok-imagine-video', 'grok-imagine-1.5': 'grok-imagine-video-1.5-preview', 'veo-3.1-lite': 'veo-3.1-lite' };
const RV_PRICE = {
  'seedance-2': { '480p': 0.08, '720p': 0.15, '1080p': 0.4 },
  'seedance-2-fast': { '480p': 0.05, '720p': 0.11 },
  'seedance-2-mini': { '480p': 0.03, '720p': 0.05 },
  'kling-3.0': { '720p': 0.09, '720p+audio': 0.13, '1080p': 0.12, '1080p+audio': 0.17 },
  'grok-imagine': { '480p': 0.02, '720p': 0.03, '1080p': 0.05 },
  'grok-imagine-1.5': { '480p': 0.02, '720p': 0.03 },
  'veo-3.1-lite': { '720p': 0.05, '1080p': 0.06 },
  'muse-video-2': { '720p': 0.05 },
};
/** The resolution Revana will actually render for this model (falls back to 720p where the asked one is not offered). */
function rvResolution(model, res) {
  const r = res || '720p';
  return RV_PRICE[model][r] !== undefined ? r : '720p';
}
const veoDuration = (d) => [4, 6, 8].reduce((p, c) => (Math.abs(c - d) < Math.abs(p - d) ? c : p), 8);
function estimateRevana(input, model) {
  const m = MODELS.find((x) => x.id === model);
  let d = clamp(Number(input.duration) || 8, m.min, m.max);
  if (model === 'veo-3.1-lite') d = veoDuration(d);
  const res = rvResolution(model, input.resolution);
  const rate = model === 'kling-3.0' && input.sound !== false ? RV_PRICE[model][`${res}+audio`] : RV_PRICE[model][res];
  return +(rate * d).toFixed(3);
}

async function startRevana(job) {
  const i = job.input;
  const m = MODELS.find((x) => x.id === job.model);
  const refs = await publicUrls(i.reference_ids || i.image_urls || [], 'revana');
  const duration = clamp(Number(i.duration) || 8, m.min, m.max);
  const ar = i.aspect_ratio || '9:16';
  const resolution = rvResolution(job.model, i.resolution);
  const input = { prompt: i.prompt, resolution };
  if (job.model.startsWith('seedance')) {
    Object.assign(input, { duration, audio: i.sound !== false, aspect_ratio: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'].includes(ar) ? ar : '9:16' });
    if (refs.length) input.image_urls = refs.slice(0, 9);
  } else if (job.model === 'kling-3.0') {
    Object.assign(input, { duration, audio: i.sound !== false, aspect_ratio: ['16:9', '9:16', '1:1'].includes(ar) ? ar : '9:16' });
    if (refs[0]) input.image_url = refs[0];
    if (refs[1]) input.end_image_url = refs[1];
  } else if (job.model === 'grok-imagine') {
    Object.assign(input, { duration, audio: i.sound !== false, aspect_ratio: ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3'].includes(ar) ? ar : '9:16' });
    if (refs[0]) input.image_url = refs[0];
  } else if (job.model === 'grok-imagine-1.5') {
    Object.assign(input, { duration, audio: i.sound !== false, aspect_ratio: ['16:9', '9:16', '1:1', '3:2', '2:3'].includes(ar) ? ar : '9:16' });
    if (refs[0]) input.image_url = refs[0];
  } else if (job.model === 'muse-video-2') {
    Object.assign(input, { duration, audio: i.sound !== false, aspect_ratio: ['16:9', '9:16', '4:3', '3:4', '1:1', '21:9'].includes(ar) ? ar : '9:16' });
    if (refs.length) input.image_urls = refs.slice(0, 20);
  } else if (job.model === 'veo-3.1-lite') {
    Object.assign(input, { duration: veoDuration(duration), aspect_ratio: ar === '16:9' || ar === '9:16' ? ar : 'Auto' });
    if (refs.length > 2) input.image_urls = refs.slice(0, 3);
    else if (refs.length) { input.image_url = refs[0]; if (refs[1]) input.end_image_url = refs[1]; }
  } else throw new Error(`Unknown video model ${job.model}`);
  const est = estimateRevana(i, job.model);
  return { taskId: RV + await submit(RV_MODEL[job.model], input, { maxCostUsd: revanaCap(est), idempotencyKey: `loopy-${job.id}` }) };
}

function estimate(input, model) {
  if (mediaBackend() === 'revana' || MODELS.find((x) => x.id === model)?.only === 'revana') return estimateRevana(input, model);
  const m = MODELS.find((x) => x.id === model);
  const d = clamp(Number(input.duration) || 8, m.min, m.max);
  const resMul = input.resolution === '1080p' ? 1.4 : input.resolution === '480p' ? 0.6 : 1;
  return +(PER_SEC[model] * d * resMul).toFixed(3);
}

async function start(job) {
  const backend = requireMediaBackend();
  if (MODELS.find((x) => x.id === job.model)?.only === 'revana' && backend !== 'revana') throw new Error(`${MODELS.find((x) => x.id === job.model)?.label || job.model} runs on Revana only. Add a Revana key in Settings > General, or pick another model.`);
  if (backend === 'revana') return startRevana(job);
  const i = job.input;
  const m = MODELS.find((x) => x.id === job.model);
  const refs = await publicUrls(i.reference_ids || i.image_urls || []);
  const duration = clamp(Number(i.duration) || 8, m.min, m.max);
  const ar = i.aspect_ratio || '9:16';
  if (job.model.startsWith('seedance')) {
    const input = { prompt: i.prompt, duration, resolution: i.resolution || '720p', aspect_ratio: ar, generate_audio: i.sound !== false };
    if (refs.length) input.reference_image_urls = refs.slice(0, 9);
    return { taskId: await createTask(`bytedance/${job.model}`, input) };
  }
  if (job.model === 'kling-3.0') {
    const input = { prompt: i.prompt, mode: i.resolution === '1080p' ? 'pro' : 'std', sound: i.sound !== false, duration: String(duration), multi_shots: false, aspect_ratio: ['16:9', '9:16', '1:1'].includes(ar) ? ar : '9:16' };
    if (refs.length) input.image_urls = refs.slice(0, 2);
    return { taskId: await createTask('kling-3.0/video', input) };
  }
  if (job.model === 'grok-imagine') {
    const input = { prompt: i.prompt, duration: String(duration), resolution: i.resolution || '720p', aspect_ratio: ['2:3', '3:2', '1:1', '16:9', '9:16'].includes(ar) ? ar : '9:16', mode: 'normal' };
    if (refs.length) { input.image_urls = refs.slice(0, 7); return { taskId: await createTask('grok-imagine/image-to-video', input) }; }
    return { taskId: await createTask('grok-imagine/text-to-video', input) };
  }
  if (job.model === 'veo-3.1-lite') {
    const d = [4, 6, 8].reduce((p, c) => (Math.abs(c - duration) < Math.abs(p - duration) ? c : p), 8);
    const input = { model: 'veo3_lite', prompt: i.prompt, aspect_ratio: ar === '16:9' ? '16:9' : ar === '9:16' ? '9:16' : 'Auto', resolution: i.resolution === '1080p' ? '1080p' : '720p', duration: refs.length > 2 ? 8 : d,
      generation_type: refs.length ? (refs.length > 2 ? 'REFERENCE_2_VIDEO' : 'FIRST_AND_LAST_FRAMES_2_VIDEO') : 'TEXT_2_VIDEO' };
    if (refs.length) input.image_urls = refs.slice(0, 3);
    return { taskId: await createTask('veo-3-1', input) };
  }
  throw new Error(`Unknown video model ${job.model}`);
}

registerProvider('kie-video', { name: 'kie-video', kind: 'video', models: MODELS, estimate, start, poll: (job) => pollMedia(job) });
