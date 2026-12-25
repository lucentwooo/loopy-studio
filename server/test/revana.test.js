// Revana as the image/video/voice service, against a fake api.revana.si: which service a job uses, what is sent
// (model ids, inputs, cost cap, idempotency key), result download, real cost recorded, and key handling.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-revana-test-'));
process.env.LB_ENV_FILE = path.join(TMP, '.env.local');
process.env.LB_DATA_DIR = path.join(TMP, 'data');
fs.writeFileSync(process.env.LB_ENV_FILE, '');
for (const k of ['KIE_API_KEY', 'REVANA_API_KEY', 'LB_MEDIA_PROVIDER', 'OPENROUTER_API_KEY']) delete process.env[k];

const { migrate, db } = await import('../lib/db.js');
migrate();
await import('../providers/image.js');
await import('../providers/video.js');
await import('../providers/tts.js');
const { submitJob, getJob, providerFor } = await import('../lib/jobs.js');
const { mediaBackend } = await import('../providers/_kieutil.js');
const { createRouter } = await import('../lib/http.js');
const router = createRouter();
(await import('../routes/settings.js')).default(router);

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da6364f8ffbf1e0005fe02fea7d69f2d0000000049454e44ae426082', 'hex');
const calls = [];
let genStatus = 'running';
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  calls.push({ url: u, method: opts.method || 'GET', headers: opts.headers || {}, body: opts.body && typeof opts.body === 'string' ? JSON.parse(opts.body) : opts.body });
  const json = (status, b) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
  if (u === 'https://api.revana.si/v1/generations' && opts.method === 'POST') {
    if (opts.headers.Authorization !== 'Bearer rv-test-key-123456') return json(401, { error: { code: 'unauthorized', message: 'bad key' } });
    return json(200, { id: 'gen_abc', status: 'queued' });
  }
  if (u === 'https://api.revana.si/v1/uploads') return json(200, { id: 'upl_1', upload_url: 'https://upload.example/put', upload_method: 'PUT', upload_headers: { 'content-type': 'image/png' }, url: 'https://api.revana.si/v1/uploads/f/upl_1/ref.png' });
  if (u === 'https://upload.example/put') return new Response('', { status: 200 });
  if (u === 'https://api.revana.si/v1/generations/gen_abc') {
    return json(200, genStatus === 'succeeded'
      ? { id: 'gen_abc', status: 'succeeded', cost_usd: 0.04, output: { urls: ['https://x/1.png', 'https://x/2.png'] } }
      : genStatus === 'failed' ? { id: 'gen_abc', status: 'failed', cost_usd: 0, error: { code: 'content_policy', reason: 'copyright', message: 'Brand logos are not allowed.' } }
        : { id: 'gen_abc', status: genStatus });
  }
  if (/\/v1\/generations\/gen_abc\/content(\/2)?$/.test(u)) return new Response(PNG, { status: 200, headers: { 'content-type': 'image/png' } });
  if (u === 'https://api.revana.si/v1/balance') return json(200, { available_usd: 12.5 });
  return realFetch(url, opts);
};
const waitFor = async (fn, ms = 3000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 20)); } throw new Error('timed out'); };

test('auto picks Revana when its key is set, KIE otherwise; a named service needs its own key', () => {
  assert.equal(mediaBackend(), null);
  process.env.KIE_API_KEY = 'kie-key-123456';
  assert.equal(mediaBackend(), 'kie');
  process.env.REVANA_API_KEY = 'rv-test-key-123456';
  assert.equal(mediaBackend(), 'revana');
  process.env.LB_MEDIA_PROVIDER = 'kie';
  assert.equal(mediaBackend(), 'kie');
  delete process.env.KIE_API_KEY;
  assert.equal(mediaBackend(), null);
  delete process.env.LB_MEDIA_PROVIDER;
  assert.equal(mediaBackend(), 'revana');
});

test('an image job is sent to Revana with mapped model, uploads, cost cap and idempotency key', async () => {
  const { saveAsset } = await import('../lib/storage.js');
  const ref = await saveAsset(PNG, { mime: 'image/png', filename: 'ref.png', role: 'upload' });
  calls.length = 0;
  const job = await submitJob({ kind: 'image', model: 'gpt-image-2.6', input: { prompt: 'a can on a bench', aspect_ratio: '4:5', resolution: '4K', reference_ids: [ref.id] } });
  assert.equal(job.est_cost_usd, 0.02);
  const j = await waitFor(() => { const x = getJob(job.id); return x.provider_task_id ? x : null; });
  assert.equal(j.provider_task_id, 'rv:gen_abc');
  const sub = calls.find((c) => c.url.endsWith('/v1/generations'));
  assert.equal(sub.body.model, 'gpt-image-2.6-flare');
  assert.deepEqual(sub.body.input, { prompt: 'a can on a bench', output_format: 'png', resolution: '2K', quality: 'high', image_urls: ['https://api.revana.si/v1/uploads/f/upl_1/ref.png'] });
  assert.ok(sub.body.max_cost_usd > 0 && sub.body.max_cost_usd <= 0.1, 'Revana gets a hard cost cap');
  assert.equal(sub.headers['Idempotency-Key'], `loopy-${job.id}`);
  assert.ok(calls.some((c) => c.url === 'https://upload.example/put'), 'reference uploaded to Revana');

  const p = providerFor('image', 'gpt-image-2.6');
  assert.equal(await p.poll(j), null, 'still running');
  genStatus = 'succeeded';
  const res = await p.poll(j);
  assert.equal(res.assets.length, 2);
  assert.equal(res.cost, 0.04);
  assert.equal(res.provider, 'revana');
  assert.ok(calls.some((c) => c.url.endsWith('/gen_abc/content/2') && c.headers.Authorization === 'Bearer rv-test-key-123456'));
  genStatus = 'failed';
  await assert.rejects(p.poll(j), /refused this request \(copyright\): Brand logos/);
  genStatus = 'running';
});

test('video and voice inputs match what each Revana model accepts', async () => {
  const sent = async (kind, model, input) => {
    calls.length = 0;
    const job = await submitJob({ kind, model, input });
    await waitFor(() => getJob(job.id).provider_task_id || getJob(job.id).status === 'failed');
    assert.equal(getJob(job.id).status, 'running', getJob(job.id).error || '');
    return { job, body: calls.find((c) => c.url.endsWith('/v1/generations')).body };
  };
  let r = await sent('video', 'seedance-2-fast', { prompt: 'p', duration: 30, resolution: '1080p', aspect_ratio: '9:16' });
  assert.deepEqual(r.body.input, { prompt: 'p', resolution: '720p', duration: 15, audio: true, aspect_ratio: '9:16' });
  assert.equal(r.body.model, 'seedance-2.0-fast');
  assert.equal(r.job.est_cost_usd, 1.65);
  r = await sent('video', 'veo-3.1-lite', { prompt: 'p', duration: 5, aspect_ratio: '1:1', image_urls: ['https://a/1.png', 'https://a/2.png'] });
  assert.deepEqual(r.body.input, { prompt: 'p', resolution: '720p', duration: 4, aspect_ratio: 'Auto', image_url: 'https://a/1.png', end_image_url: 'https://a/2.png' });
  r = await sent('video', 'grok-imagine', { prompt: 'p', duration: 10, sound: false });
  assert.equal(r.body.model, 'grok-imagine-video');
  assert.deepEqual(r.body.input, { prompt: 'p', resolution: '720p', duration: 10, audio: false, aspect_ratio: '9:16' });
  r = await sent('tts', 'elevenlabs-turbo-2.5', { text: 'Hello there', speed: 1.5 });
  assert.equal(r.body.model, 'elevenlabs-turbo-2.5');
  assert.equal(r.body.input.speed, 1.2);
  assert.equal(r.job.est_cost_usd, 0.21);
});

test('a rejected Revana key fails the job with a fix, and Settings saves the key write-only', async () => {
  process.env.REVANA_API_KEY = 'rv-wrong-key-999999';
  const job = await submitJob({ kind: 'image', model: 'nano-banana-2', input: { prompt: 'x' } });
  const j = await waitFor(() => (getJob(job.id).status === 'failed' ? getJob(job.id) : null));
  assert.match(j.error, /Revana rejected your API key/);
  delete process.env.REVANA_API_KEY;

  const m = router.match('PUT', '/api/workspace/provider-keys');
  const out = await m.handler({ params: {}, query: {}, json: async () => ({ revana: 'rv-test-key-123456' }) });
  assert.deepEqual(out.keys.revana, { present: true, source: 'file' });
  assert.match(fs.readFileSync(process.env.LB_ENV_FILE, 'utf8'), /^REVANA_API_KEY=rv-test-key-123456$/m);
  const g = await router.match('GET', '/api/workspace/general').handler({ params: {}, query: {} });
  assert.equal(g.keys.media, true);
  assert.deepEqual(g.media, { preference: 'auto', active: 'revana' });
  assert.ok(!JSON.stringify(g).includes('rv-test-key-123456'), 'key value never returned');
  await assert.rejects(router.match('PUT', '/api/workspace/general').handler({ params: {}, query: {}, json: async () => ({ media_provider: 'fal' }) }), /auto, kie or revana/);
  const u = await router.match('GET', '/api/workspace/usage').handler({ params: {}, query: {} });
  assert.equal(u.revana_balance_usd, 12.5);
  db.close?.();
});
