// Songs and music beds (Suno on Revana). One job returns two takes; both are saved, the first is used.
import { registerProvider } from '../lib/jobs.js';
import { submit } from '../lib/revana.js';
import { pollMedia, requireMediaBackend, revanaCap, RV } from './_kieutil.js';

const MODELS = [
  { id: 'suno-v6.1', label: 'Suno 6.1', default: true, desc: 'Songs with vocals or instrumental beds, 10s to 6 min. Needs a Revana key.' },
];
const PRICE = 0.058;

/** Song request fields. Two modes: written words (style + lyrics; a prompt here would be sung) or words written for you (prompt only). */
export function songInput(i = {}) {
  let input;
  if (i.lyrics && !i.instrumental) {
    input = { style: String(i.style || i.prompt || 'upbeat pop').slice(0, 1000), lyrics: String(i.lyrics).slice(0, 5000) };
  } else if (i.instrumental) {
    input = { style: String(i.style || i.prompt || 'calm instrumental bed').slice(0, 1000), instrumental: true };
  } else {
    input = { prompt: String(i.prompt || i.style || 'Upbeat short ad song').slice(0, 3000) };
  }
  if (!input.prompt) {
    if (i.title) input.title = String(i.title).slice(0, 80);
    if (i.duration) input.duration = Math.max(10, Math.min(360, Math.round(Number(i.duration))));
    if (i.vocal_gender) input.vocal_gender = i.vocal_gender;
    if (i.negative_tags) input.negative_tags = String(i.negative_tags).slice(0, 200);
  }
  return input;
}

registerProvider('music', {
  name: 'music', kind: 'music', models: MODELS,
  estimate: () => PRICE,
  start: async (job) => {
    if (requireMediaBackend() !== 'revana') throw new Error('Songs need a Revana key. Add it in Settings > General.');
    const input = songInput(job.input);
    return { taskId: RV + await submit(job.model, input, { maxCostUsd: revanaCap(PRICE), idempotencyKey: `loopy-${job.id}` }) };
  },
  poll: (job) => pollMedia(job, { role: 'music' }),
});
