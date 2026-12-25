// Revana client (api.revana.si): one key for image, video and voice models. Used instead of KIE when the
// user picks Revana in Settings, or adds a Revana key and leaves the choice on auto.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './env.js';
import { HttpError } from './http.js';

const API = 'https://api.revana.si/v1';
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4' };

function key() {
  const k = config.revanaKey();
  if (!k) throw new HttpError(400, 'No Revana key yet. Add it in Settings > General, or put REVANA_API_KEY=... in .env.local (get a key at revana.si).');
  return k;
}

/** Turns a Revana error body into a message a person can act on. */
function message(status, err = {}) {
  const code = err.code || '';
  if (status === 401) return 'Revana rejected your API key. Update it in Settings > General (or REVANA_API_KEY in .env.local).';
  if (status === 402 || code === 'insufficient_credits') return 'Your Revana balance is too low for this job. Top up at revana.si.';
  if (code === 'card_required') return 'Revana needs a saved card on your account before it can use free credit. Add one in the Revana dashboard.';
  if (code === 'generation_not_enabled') return 'This Revana key can read prices but cannot generate yet. Check the key in your Revana dashboard.';
  if (code === 'max_cost_exceeded') return 'Revana priced this job above the cost limit Loopy Studio set for it, so nothing was made or charged.';
  return `Revana ${status}${code ? ` ${code}` : ''}: ${err.message || 'request failed'}`;
}

// Revana answers 429 and 503 with Retry-After; one short wait and retry is safe because submits carry an idempotency key.
async function call(method, p, body, { idempotencyKey } = {}) {
  const headers = { Authorization: `Bearer ${key()}`, Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  for (let attempt = 0; ; attempt++) {
    let r;
    try {
      r = await fetch(API + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch (e) {
      if (attempt < 1 && (method === 'GET' || idempotencyKey)) { await new Promise((res) => setTimeout(res, 800)); continue; }
      throw e;
    }
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    if ((r.status === 429 || r.status === 503) && attempt < 2 && (method === 'GET' || idempotencyKey)) {
      const wait = Math.min(10, Number(r.headers.get('retry-after')) || 2);
      await new Promise((res) => setTimeout(res, wait * 1000));
      continue;
    }
    const e = new Error(message(r.status, j.error));
    e.code = j.error?.code || r.status;
    e.status = r.status;
    throw e;
  }
}

/** Uploads a local file (or Buffer) and returns a link Revana models can read (kept 14 days). */
export async function uploadFile(fileOrBuf, filename = 'upload.png') {
  const buf = Buffer.isBuffer(fileOrBuf) ? fileOrBuf : fs.readFileSync(fileOrBuf);
  const name = Buffer.isBuffer(fileOrBuf) ? filename : path.basename(fileOrBuf);
  const contentType = MIME[path.extname(name).slice(1).toLowerCase()] || 'application/octet-stream';
  const up = await call('POST', '/uploads', { content_type: contentType, bytes: buf.length, filename: name });
  const r = await fetch(up.upload_url, { method: up.upload_method || 'PUT', headers: up.upload_headers || { 'Content-Type': contentType }, body: buf });
  if (!r.ok) throw new Error(`Revana upload failed: ${r.status}`);
  return up.url;
}

/**
 * Starts a generation and returns its id. `maxCostUsd` is sent as Revana's own hard cap: a job priced above it is
 * refused before anything is charged. `idempotencyKey` makes a retried submit return the same generation.
 */
export async function submit(model, input, { maxCostUsd, idempotencyKey, metadata } = {}) {
  const body = { model, input, ...(maxCostUsd ? { max_cost_usd: Math.min(100, +maxCostUsd.toFixed(2)) } : {}), ...(metadata ? { metadata } : {}) };
  const g = await call('POST', '/generations', body, { idempotencyKey });
  return g.id;
}

/** Returns { state: 'queued'|'running'|'succeeded'|'failed', count, cost, failMsg, raw }. */
export async function getGeneration(gid) {
  const g = await call('GET', `/generations/${encodeURIComponent(gid)}`);
  const err = g.error;
  const failMsg = err ? (err.code === 'content_policy' ? `The model refused this request${err.reason ? ` (${err.reason})` : ''}: ${err.message || ''}`.trim() : err.message || err.code) : null;
  return { state: g.status, count: g.output?.urls?.length || 0, cost: typeof g.cost_usd === 'number' ? g.cost_usd : null, failMsg, raw: g };
}

/** Downloads result file n (1-based) of a finished generation. Returns { buf, mime, filename }. */
export async function download(gid, n = 1) {
  const r = await fetch(`${API}/generations/${encodeURIComponent(gid)}/content${n > 1 ? `/${n}` : ''}`, { headers: { Authorization: `Bearer ${key()}` }, redirect: 'follow' });
  if (!r.ok) throw new Error(`Revana download failed: ${r.status}`);
  const mime = (r.headers.get('content-type') || '').split(';')[0] || 'application/octet-stream';
  let filename = '';
  try { filename = path.basename(new URL(r.url).pathname); } catch { /* keep empty */ }
  const ext = Object.entries(MIME).find(([, m]) => m === mime)?.[0];
  if (!path.extname(filename) && ext) filename = `${gid}-${n}.${ext}`;
  return { buf: Buffer.from(await r.arrayBuffer()), mime, filename: filename || `${gid}-${n}` };
}

/** { available_usd, held_usd, balance_usd, spent_usd } for the key's account. */
export async function balance() {
  return call('GET', '/balance');
}
