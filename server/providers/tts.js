// Voiceover via ElevenLabs, on KIE or Revana.
import { registerProvider } from '../lib/jobs.js';
import { createTask } from '../lib/kie.js';
import { submit } from '../lib/revana.js';
import { pollMedia, mediaBackend, requireMediaBackend, revanaCap, RV } from './_kieutil.js';

export const VOICES = [
  { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam', desc: 'Deep male, American' },
  { id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George', desc: 'Warm male, British' },
  { id: 'bIHbv24MWmeRgasZH58o', name: 'Will', desc: 'Friendly young male' },
  { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah', desc: 'Soft female, American' },
  { id: 'FGY2WhTYpPnrIDTdsKH5', name: 'Laura', desc: 'Upbeat female' },
  { id: 'Xb7hH8MSUJpSbSDYk0k2', name: 'Alice', desc: 'Clear female, British' },
  { id: 'eR40ATw9ArzDf9h3v7t7', name: 'Addison', desc: 'Relaxed, Australian' },
  { id: '1SM7GgM6IMuvQlz2BwM3', name: 'Mark', desc: 'Casual, relaxed male, American' },
  { id: 'nPczCjzI2devNBz1zQrb', name: 'Brian', desc: 'Deep, resonant male' },
  { id: 'Sq93GQT4X1lKDXsQcixO', name: 'Felix', desc: 'Warm male, British' },
  { id: '56AoDkrOh6qfVPDXZ7Pt', name: 'Cassidy', desc: 'Crisp, direct female' },
];
const MODELS = [
  { id: 'elevenlabs-multilingual-v2', label: 'ElevenLabs Multilingual v2', default: true, voices: VOICES },
  { id: 'elevenlabs-turbo-2.5', label: 'ElevenLabs Turbo 2.5', voices: VOICES },
];

registerProvider('kie-tts', {
  name: 'kie-tts', kind: 'tts', models: MODELS,
  estimate: (i) => mediaBackend() === 'revana'
    ? +(Math.max(1, Math.ceil((i.text || '').slice(0, 5000).length / 1000)) * 0.21).toFixed(3)
    : +(((i.text || '').length / 1000) * 0.05 + 0.005).toFixed(3),
  start: async (job) => {
    const i = job.input;
    if (requireMediaBackend() === 'revana') {
      const text = i.text.slice(0, 5000);
      const input = { text, voice: i.voice || VOICES[0].id, stability: i.stability ?? 0.5, similarity_boost: 0.75, style: i.style ?? 0, speed: Math.min(1.2, Math.max(0.7, i.speed ?? 1)) };
      const est = Math.max(1, Math.ceil(text.length / 1000)) * 0.21;
      return { taskId: RV + await submit(job.model, input, { maxCostUsd: revanaCap(est), idempotencyKey: `loopy-${job.id}` }) };
    }
    const model = job.model === 'elevenlabs-turbo-2.5' ? 'elevenlabs/text-to-speech-turbo-2-5' : 'elevenlabs/text-to-speech-multilingual-v2';
    return { taskId: await createTask(model, { text: i.text.slice(0, 5000), voice: i.voice || VOICES[0].id, stability: i.stability ?? 0.5, similarity_boost: 0.75, style: i.style ?? 0, speed: i.speed ?? 1 }) };
  },
  poll: (job) => pollMedia(job, { role: 'voice' }),
});
