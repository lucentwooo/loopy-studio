// Local API /api/v1: runs (start, status, SSE events, cancel), tools, jobs, assets, video models.
// Auth: "Authorization: Bearer lb_..." (Settings → Developers). Requests from this machine without a key are allowed,
// unless they come from a web page on another origin (blocks drive-by requests from websites open in a browser).
import { db } from '../lib/db.js';
import { HttpError, sse } from '../lib/http.js';
import { bus } from '../lib/bus.js';
import { config } from '../lib/env.js';
import { getAsset } from '../lib/storage.js';
import { submitJob, getJob, cancelJob, catalog } from '../lib/jobs.js';
import { getRun, eventsAfter, cancelRun } from '../agent/runner.js';
import { allTools, getTool } from '../agent/registry.js';
import { getBrand } from '../agent/context.js';
import { postUserMessage, createChat, titleChat } from './chat.js';
import { checkApiKey } from './settings.js';

const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const localOrigin = (o) => { try { return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(o).hostname); } catch { return false; } };

export function requireApiAuth(ctx) {
  const h = ctx.req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (m) {
    if (!checkApiKey(m[1].trim())) throw new HttpError(401, 'Invalid or revoked API key');
    return { via: 'key' };
  }
  const ip = ctx.req.socket.remoteAddress;
  const origin = ctx.req.headers.origin;
  if (LOCAL.has(ip) && localOrigin(`http://${ctx.req.headers.host}`) && (!origin || localOrigin(origin))) return { via: 'local' };
  throw new HttpError(401, 'Missing API key. Create one in Settings → Developers and send "Authorization: Bearer <key>".');
}

export const baseUrl = () => `http://127.0.0.1:${config.port}`;
const abs = (u) => (u && u.startsWith('/') ? baseUrl() + u : u);

/** Brand for an API call: explicit brand_id, else x-brand-id, else the first brand. */
export function resolveBrand(brandId, ctxBrand) {
  const bid = brandId || ctxBrand;
  if (bid) {
    if (!db.prepare('SELECT 1 FROM brands WHERE id=?').get(bid)) throw new HttpError(404, `Brand ${bid} not found`);
    return bid;
  }
  return db.prepare('SELECT id FROM brands ORDER BY created_at LIMIT 1').get()?.id || null;
}

const STATUS = { queued: 'queued', running: 'running', succeeded: 'completed', failed: 'failed', cancelled: 'cancelled' };

export function runView(runId) {
  const run = getRun(runId);
  if (!run) return null;
  const msgId = run.output?.message_id;
  const msg = msgId ? db.prepare('SELECT content, parts FROM messages WHERE id=?').get(msgId)
    : db.prepare("SELECT content, parts FROM messages WHERE run_id=? AND role='assistant' ORDER BY created_at DESC LIMIT 1").get(runId);
  let parts = {};
  try { parts = JSON.parse(msg?.parts || '{}'); } catch { /* none */ }
  const assets = (parts.artifacts || []).map((a) => getAsset(a)).filter(Boolean).map((a) => ({ id: a.id, kind: a.kind, title: a.title, url: abs(a.url) }));
  return {
    id: run.id, chat_id: run.chat_id, status: STATUS[run.status] || run.status, text: msg?.content || '', error: run.error || null,
    tools: (parts.tools || []).map((t) => ({ name: t.name, status: t.status, summary: t.summary || null, error: t.error || null, needs_yes: t.ask || null })),
    assets, created_at: run.created_at, finished_at: run.finished_at || null, chat_url: `${baseUrl()}/chat/${run.chat_id}`,
  };
}

/** Starts a chat run. */
export function startRun({ prompt, brand_id, tool = null, chat_id = null, ctxBrand = null }) {
  if (!String(prompt || '').trim()) throw new HttpError(400, 'prompt is required');
  if (tool && !getTool(tool)) throw new HttpError(400, `Unknown tool "${tool}"`);
  let chatId = chat_id;
  let brandId;
  if (chatId) {
    const c = db.prepare('SELECT * FROM chats WHERE id=?').get(chatId);
    if (!c) throw new HttpError(404, 'Chat not found');
    brandId = c.brand_id;
  } else {
    brandId = resolveBrand(brand_id, ctxBrand);
    // Same short title as chats started in the app, not the raw prompt.
    chatId = createChat({ brandId }).id;
    titleChat(chatId, String(prompt));
  }
  const { run_id } = postUserMessage({ chatId, brandId, content: String(prompt), tool });
  bus.emit('chat', { id: chatId });
  return { run_id, chat_id: chatId, status: 'running' };
}

/** Resolves when the run finishes or the timeout passes. */
export function waitForRun(runId, timeoutMs = 120000) {
  return new Promise((resolve) => {
    const done = () => !['queued', 'running'].includes(getRun(runId)?.status);
    if (done()) return resolve(runView(runId));
    const on = (e) => { if (e.type === 'done') finish(); };
    const timer = setTimeout(finish, timeoutMs);
    const poll = setInterval(() => { if (done()) finish(); }, 2000);
    function finish() { clearTimeout(timer); clearInterval(poll); bus.off(`run:${runId}`, on); setTimeout(() => resolve(runView(runId)), 50); }
    bus.on(`run:${runId}`, on);
  });
}

export function jobView(j) {
  if (!j) return null;
  const assets = (j.output?.asset_ids || []).map((a) => getAsset(a)).filter(Boolean).map((a) => ({ id: a.id, kind: a.kind, url: abs(a.url), width: a.width, height: a.height, duration: a.duration }));
  return { id: j.id, kind: j.kind, model: j.model, status: j.status, error: j.error || null, est_cost_usd: j.est_cost_usd, assets, created_at: j.created_at, updated_at: j.updated_at };
}

export function toolList() {
  return allTools().filter((t) => !t.hidden).map((t) => ({ name: t.name, label: t.label || t.name, description: t.description, parameters: t.parameters, picker: !!t.picker }));
}

export default (r) => {
  const guard = (fn) => async (ctx) => { requireApiAuth(ctx); return fn(ctx); };

  r.get('/api/v1', guard(() => ({ name: 'Loopy Studio local API', version: 1, docs: `${baseUrl()}/settings/developers`, mcp: `${baseUrl()}/api/mcp` })));
  r.get('/api/v1/brands', guard(() => db.prepare('SELECT id, name, website FROM brands ORDER BY created_at').all()));
  r.get('/api/v1/products', guard(({ query, brandId }) => {
    const bid = resolveBrand(query.brand_id, brandId);
    return db.prepare('SELECT id, name, handle, url, price, description FROM products WHERE brand_id=? ORDER BY created_at').all(bid);
  }));

  r.post('/api/v1/runs', guard(async ({ json, brandId }) => {
    const b = await json();
    return startRun({ prompt: b.prompt, brand_id: b.brand_id, tool: b.tool, chat_id: b.chat_id, ctxBrand: brandId });
  }));
  r.get('/api/v1/runs/:id', guard(async ({ params, query }) => {
    if (query.wait) { if (!getRun(params.id)) throw new HttpError(404, 'Run not found'); return waitForRun(params.id, Math.min(Number(query.wait) || 30, 300) * 1000); }
    return runView(params.id) || (() => { throw new HttpError(404, 'Run not found'); })();
  }));
  r.post('/api/v1/runs/:id/cancel', guard(({ params }) => { if (!getRun(params.id)) throw new HttpError(404, 'Run not found'); cancelRun(params.id); return runView(params.id); }));
  // SSE passthrough of the run's event log (replay from ?after= or Last-Event-ID).
  r.get('/api/v1/runs/:id/events', guard(({ req, res, params, query }) => {
    const run = getRun(params.id);
    if (!run) throw new HttpError(404, 'Run not found');
    const s = sse(req, res);
    let last = Number(query.after || req.headers['last-event-id'] || 0);
    for (const e of eventsAfter(params.id, last)) { s.send(e.type, e.data, e.seq); last = e.seq; }
    if (!['queued', 'running'].includes(getRun(params.id).status)) { s.send('end', runView(params.id)); return s.close(); }
    const on = (e) => {
      if (e.seq <= last) return;
      last = e.seq;
      s.send(e.type, e.data, e.seq);
      if (e.type === 'done') { cleanup(); setTimeout(() => { s.send('end', runView(params.id)); s.close(); }, 30); }
    };
    const cleanup = () => bus.off(`run:${params.id}`, on);
    bus.on(`run:${params.id}`, on);
    req.on('close', cleanup);
  }));

  r.get('/api/v1/tools', guard(() => toolList()));
  // Runs a single tool outside a chat (tools that need a chat context may refuse).
  r.post('/api/v1/tools/:name', guard(async ({ params, json, brandId }) => {
    const t = getTool(params.name);
    if (!t || t.hidden) throw new HttpError(404, `Unknown tool "${params.name}"`);
    const b = await json();
    const bid = resolveBrand(b.brand_id, brandId);
    const controller = new AbortController();
    const progress = [];
    const out = await t.run(b.args || b.arguments || {}, { runId: null, chatId: null, brandId: bid, brand: getBrand(bid), signal: controller.signal, emit: () => {}, progress: (m) => progress.push(m) });
    const res = typeof out === 'string' ? { summary: out.slice(0, 200), content: out } : out || {};
    return { ...res, assets: (res.assets || []).map((a) => getAsset(a.id || a)).filter(Boolean).map((a) => ({ id: a.id, kind: a.kind, url: abs(a.url) })), progress };
  }));

  r.post('/api/v1/jobs', guard(async ({ json, brandId }) => {
    const b = await json();
    if (!['image', 'video', 'tts'].includes(b.kind)) throw new HttpError(400, 'kind must be image, video or tts');
    const models = catalog(b.kind);
    const model = b.model || models.find((m) => m.default)?.id || models[0]?.id;
    const j = await submitJob({ kind: b.kind, model, input: b.input || { prompt: b.prompt }, brand_id: resolveBrand(b.brand_id, brandId), idempotency_key: b.idempotency_key || null });
    return jobView(j);
  }));
  r.get('/api/v1/jobs/:id', guard(({ params }) => jobView(getJob(params.id)) || (() => { throw new HttpError(404, 'Job not found'); })()));
  r.post('/api/v1/jobs/:id/cancel', guard(({ params }) => jobView(cancelJob(params.id)) || (() => { throw new HttpError(404, 'Job not found'); })()));
  r.get('/api/v1/assets/:id', guard(({ params }) => {
    const a = getAsset(params.id);
    if (!a) throw new HttpError(404, 'Asset not found');
    return { ...a, url: abs(a.url) };
  }));
  r.get('/api/v1/video/models', guard(() => catalog('video')));
  r.post('/api/v1/video/generations', guard(async ({ json, brandId }) => {
    const b = await json();
    const models = catalog('video');
    const model = b.model || models.find((m) => m.default)?.id || models[0]?.id;
    const { model: _m, brand_id, idempotency_key, ...input } = b;
    return jobView(await submitJob({ kind: 'video', model, input, brand_id: resolveBrand(brand_id, brandId), idempotency_key: idempotency_key || null }));
  }));
};
