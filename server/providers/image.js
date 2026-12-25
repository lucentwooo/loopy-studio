// Image models: GPT Image 2.6 (Flare/Sunburst), Nano Banana Pro, Nano Banana 2. Each runs on KIE or Revana.
import { registerProvider } from '../lib/jobs.js';
import { createTask } from '../lib/kie.js';
import { submit } from '../lib/revana.js';
import { publicUrls, pollMedia, mediaBackend, requireMediaBackend, revanaCap, RV } from './_kieutil.js';

const CREDIT = 0.005;
const MODELS = [
  { id: 'gpt-image-2.6', label: 'GPT Image 2.6', short: 'GPT2.6', default: true, refs: 16, desc: 'Best text and layout. Renders headlines cleanly.' },
  { id: 'gpt-image-2.6-sunburst', label: 'GPT Image 2.6 Sunburst', short: 'GPT2.6 S', refs: 16, desc: 'Faster, cheaper GPT Image tier.' },
  { id: 'nano-banana-pro', label: 'Nano Banana Pro', short: 'NB Pro', refs: 8, desc: 'Photoreal scenes, strong product fidelity.' },
  { id: 'nano-banana-2', label: 'Nano Banana 2', short: 'NB2', refs: 10, desc: 'Cheap, fast drafts.' },
];

// Revana list prices (api.revana.si/v1/models), per picture.
function estimateRevana(input, model) {
  const res = input.resolution || '2K';
  if (model === 'nano-banana-pro') return res === '4K' ? 0.08 : 0.04;
  if (model === 'nano-banana-2') return res === '4K' ? 0.04 : 0.03;
  return 0.02;
}

function estimate(input, model) {
  if (mediaBackend() === 'revana') return estimateRevana(input, model);
  const res = input.resolution || '2K';
  if (model === 'nano-banana-pro') return (res === '4K' ? 24 : 18) * CREDIT;
  if (model === 'nano-banana-2') return ({ '1K': 8, '2K': 12, '4K': 18 }[res] || 12) * CREDIT;
  if (model === 'gpt-image-2.6-sunburst') return 12 * CREDIT;
  return (res === '4K' ? 30 : 20) * CREDIT;
}

const GPT_AR = new Set(['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '5:4', '4:5', '16:9', '9:16', '2:1', '1:2', '21:9', '9:21']);

const RV_AR = {
  gpt: new Set(['1:1', '3:4', '4:3', '2:3', '3:2', '9:16', '16:9', '21:9', '5:2']),
  'nano-banana-pro': new Set(['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '5:4', '4:5', '21:9', 'auto']),
  'nano-banana-2': new Set(['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '5:4', '4:5', '21:9', '1:4', '4:1', '1:8', '8:1', 'auto']),
};
const GPT_QUALITY = new Set(['auto', 'low', 'medium', 'high', 'xhigh', 'max']);

async function startRevana(job) {
  const i = job.input;
  const refs = await publicUrls(i.reference_ids || i.image_urls || [], 'revana');
  const ar = i.aspect_ratio || '1:1';
  const resolution = i.resolution || '2K';
  const gpt = job.model.startsWith('gpt-image-2.6');
  const model = gpt ? (job.model.endsWith('sunburst') ? 'gpt-image-2.6-sunburst' : 'gpt-image-2.6-flare') : job.model;
  const input = { prompt: i.prompt, output_format: 'png' };
  if (gpt) {
    input.resolution = resolution === '1K' ? '1K' : '2K';
    input.quality = GPT_QUALITY.has(i.quality) ? i.quality : 'high';
    if (RV_AR.gpt.has(ar)) input.aspect_ratio = ar;
  } else {
    input.resolution = ['1K', '2K', '4K'].includes(resolution) ? resolution : '2K';
    if (RV_AR[job.model].has(ar)) input.aspect_ratio = ar;
  }
  if (refs.length) input.image_urls = refs.slice(0, gpt ? 16 : 14);
  const est = estimateRevana(i, job.model);
  return { taskId: RV + await submit(model, input, { maxCostUsd: revanaCap(est), idempotencyKey: `loopy-${job.id}` }) };
}

async function start(job) {
  if (requireMediaBackend() === 'revana') return startRevana(job);
  const i = job.input;
  const refs = await publicUrls(i.reference_ids || i.image_urls || []);
  const ar = i.aspect_ratio || '1:1';
  const resolution = i.resolution || '2K';
  if (job.model.startsWith('gpt-image-2.6')) {
    const tier = job.model.endsWith('sunburst') ? 'sunburst' : 'flare';
    const mode = refs.length ? 'image-to-image' : 'text-to-image';
    const input = { prompt: i.prompt, aspect_ratio: GPT_AR.has(ar) ? ar : 'auto', resolution, quality: i.quality || 'high', output_format: 'png' };
    if (refs.length) input.input_urls = refs.slice(0, 16);
    return { taskId: await createTask(`gpt-image-2-6/${tier}-${mode}`, input) };
  }
  const input = { prompt: i.prompt, aspect_ratio: ar === 'auto' ? 'auto' : ar, resolution, output_format: 'png' };
  if (refs.length) input.image_input = refs.slice(0, job.model === 'nano-banana-pro' ? 8 : 10);
  return { taskId: await createTask(job.model, input) };
}

const provider = { name: 'kie-image', kind: 'image', models: MODELS, estimate, start, poll: (job) => pollMedia(job) };
registerProvider('kie-image', provider);
