// KIE.ai client: file upload, task creation and polling. Used for image (GPT Image 2.6, Nano Banana) and video (Seedance, Veo, Grok) jobs.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './env.js';
import { HttpError } from './http.js';

const API = 'https://api.kie.ai/api/v1';

function headers() {
  const k = config.kieKey();
  if (!k) throw new HttpError(400, 'No KIE key yet. Add it in Settings > General, or put KIE_API_KEY=... in .env.local (get a key at kie.ai/api-key).');
  return { Authorization: `Bearer ${k}`, 'Content-Type': 'application/json' };
}

// Connection-level failures (a stale keep-alive socket, a TLS reset) happen before KIE reads the request,
// so one retry on a fresh connection is safe. HTTP errors are never retried.
const RETRYABLE = /ECONNRESET|EPIPE|ETIMEDOUT|ECONNREFUSED|UND_ERR_SOCKET|UND_ERR_CLOSED|ERR_SSL|EAI_AGAIN/;
async function fetchRetry(url, opts) {
  try { return await fetch(url, opts); } catch (e) {
    if (!RETRYABLE.test(String(e?.cause?.code || e?.cause?.message || ''))) throw e;
    await new Promise((res) => setTimeout(res, 800));
    return fetch(url, { ...opts, headers: { ...opts.headers, Connection: 'close' } });
  }
}

async function call(url, body) {
  const r = await fetchRetry(url, { method: body ? 'POST' : 'GET', headers: headers(), body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j.code && j.code !== 200)) {
    const status = j.code || r.status;
    const msg = status === 401 || status === 403 ? 'KIE rejected your API key. Update it in Settings > General (or KIE_API_KEY in .env.local).'
      : status === 402 ? 'Your KIE account is out of credits. Top up at kie.ai.' : `KIE ${status}: ${j.msg || r.statusText}`;
    const e = new Error(msg);
    e.code = j.code || r.status;
    throw e;
  }
  return j.data;
}

/** Uploads a local file (or Buffer) and returns a public URL KIE models can read. */
export async function uploadFile(fileOrBuf, filename = 'upload.png') {
  const buf = Buffer.isBuffer(fileOrBuf) ? fileOrBuf : fs.readFileSync(fileOrBuf);
  const name = Buffer.isBuffer(fileOrBuf) ? filename : path.basename(fileOrBuf);
  const ext = path.extname(name).slice(1).toLowerCase();
  const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', mp3: 'audio/mpeg', wav: 'audio/wav' }[ext] || 'application/octet-stream';
  const r = await fetchRetry('https://kieai.redpandaai.co/api/file-base64-upload', {
    method: 'POST', headers: headers(),
    body: JSON.stringify({ base64Data: `data:${mime};base64,${buf.toString('base64')}`, uploadPath: 'loopy-studio', fileName: `${Date.now()}-${name}` }),
  });
  const j = await r.json().catch(() => ({}));
  const url = j?.data?.downloadUrl || j?.data?.fileUrl;
  if (!url) throw new Error(`KIE upload failed: ${j.msg || r.status}`);
  return url;
}

export async function createTask(model, input, callBackUrl) {
  const d = await call(`${API}/jobs/createTask`, { model, input, ...(callBackUrl ? { callBackUrl } : {}) });
  return d.taskId;
}

/** Returns { state: 'waiting'|'queuing'|'generating'|'success'|'fail', urls, failMsg, raw } */
export async function getTask(taskId) {
  const d = await call(`${API}/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`);
  let urls = [];
  if (d?.resultJson) { try { urls = JSON.parse(d.resultJson).resultUrls || []; } catch { /* ignore */ } }
  return { state: d?.state, urls, failMsg: d?.failMsg, raw: d };
}

export async function credits() {
  return call(`${API}/chat/credit`);
}

// Veo has its own endpoints on KIE.
export async function createVeo(input) {
  const d = await call(`${API}/veo/generate`, input);
  return d.taskId;
}
export async function getVeo(taskId) {
  const d = await call(`${API}/veo/record-info?taskId=${encodeURIComponent(taskId)}`);
  const flag = d?.successFlag;
  const urls = d?.response?.resultUrls || [];
  return { state: flag === 1 ? 'success' : flag === 2 || flag === 3 ? 'fail' : 'generating', urls, failMsg: d?.errorMessage, raw: d };
}
