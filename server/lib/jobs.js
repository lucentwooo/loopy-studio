// Durable provider jobs. A job row is created, a provider starts it, the worker polls until done,
// results are saved as assets. Idempotency keys stop double charges on retries.
import { db, id, now, insert, update, row, rows } from './db.js';
import { bus } from './bus.js';
import { assertBudget, record } from './usage.js';
import { HttpError } from './http.js';

const providers = new Map(); // kind:model-family -> provider

/**
 * Provider shape:
 *  { kind, models: [{id,label,...}], estimate(input) -> usd,
 *    start(job) -> { taskId } | { assets } (sync), poll(job) -> null | { assets } | throws }
 */
export function registerProvider(name, provider) { providers.set(name, provider); }
export function providerFor(kind, model) {
  for (const p of providers.values()) if (p.kind === kind && p.models.some((m) => m.id === model)) return p;
  throw new HttpError(400, `No ${kind} provider for model "${model}"`);
}
export function catalog(kind) {
  const out = [];
  for (const p of providers.values()) if (!kind || p.kind === kind) out.push(...p.models.filter((m) => !m.hidden).map((m) => ({ ...m, kind: p.kind })));
  return out;
}

const JSON_COLS = ['input', 'output'];
export const getJob = (jid) => row(db.prepare('SELECT * FROM jobs WHERE id=?').get(jid), JSON_COLS);
export const listJobs = (where = '1=1', ...args) => rows(db.prepare(`SELECT * FROM jobs WHERE ${where} ORDER BY created_at DESC LIMIT 500`).all(...args), JSON_COLS);

function emit(job) { bus.emit('job', job); }

// Callbacks run after a job succeeds (e.g. a quality check on a rendered ad). They never fail the job.
const succeededHooks = [];
export function onJobSucceeded(fn) { succeededHooks.push(fn); }

/** Creates and starts a job. Returns the job row. */
export async function submitJob({ kind, model, input, brand_id = null, batch_id = null, idempotency_key = null }) {
  if (idempotency_key) {
    const existing = db.prepare('SELECT id FROM jobs WHERE idempotency_key=?').get(idempotency_key);
    if (existing) return getJob(existing.id);
  }
  const p = providerFor(kind, model);
  const est = Number(p.estimate?.(input, model) || 0);
  assertBudget(est);
  const job = { id: id('j_'), brand_id, kind, provider: p.name, model, status: 'queued', input, idempotency_key, est_cost_usd: est, batch_id, created_at: now(), updated_at: now() };
  insert('jobs', job);
  emit(getJob(job.id));
  startJob(job.id).catch(() => {});
  return getJob(job.id);
}

async function startJob(jid) {
  const job = getJob(jid);
  const p = providerFor(job.kind, job.model);
  try {
    update('jobs', jid, { status: 'running', updated_at: now() });
    emit(getJob(jid));
    const res = await p.start(job);
    if (getJob(jid).status === 'cancelled') return charge(getJob(jid)); // cancelled while the provider was accepting it
    if (res?.taskId) {
      update('jobs', jid, { provider_task_id: res.taskId, updated_at: now() });
      emit(getJob(jid));
      return;
    }
    await finish(jid, res || {});
  } catch (e) {
    fail(jid, e);
  }
}

async function finish(jid, { assets = [], output = {}, cost, provider }) {
  const job = getJob(jid);
  const p = providerFor(job.kind, job.model);
  const out = { ...output, asset_ids: assets.map((a) => a.id) };
  update('jobs', jid, { status: 'succeeded', output: out, updated_at: now() });
  record({ provider: provider || p.name, model: job.model, kind: job.kind, units: assets.length || 1, unit: 'output', cost_usd: cost ?? job.est_cost_usd ?? 0, job_id: jid, brand_id: job.brand_id });
  emit(getJob(jid));
  for (const fn of succeededHooks) Promise.resolve().then(() => fn(getJob(jid), assets)).catch((e) => console.warn('[jobs] after-success check failed:', e.message));
}

function fail(jid, e) {
  if (getJob(jid).status === 'cancelled') return;
  // Network errors ("fetch failed") hide the real reason in e.cause; keep it so failures are diagnosable.
  const cause = e?.cause ? ` (${e.cause.code || ''} ${e.cause.message || ''})`.replace(/\(\s+/, '(') : '';
  update('jobs', jid, { status: 'failed', error: (String(e?.message || e) + cause).slice(0, 1000), updated_at: now() });
  emit(getJob(jid));
}

/** Counts a job's estimate as spent: the provider has it and may still bill it, whatever happens here. */
function charge(job) {
  record({ provider: job.provider, model: job.model, kind: job.kind, units: 1, unit: 'output', cost_usd: job.est_cost_usd || 0, job_id: job.id, brand_id: job.brand_id });
}

export function cancelJob(jid) {
  const job = getJob(jid);
  if (!job || ['succeeded', 'failed', 'cancelled'].includes(job.status)) return job;
  update('jobs', jid, { status: 'cancelled', updated_at: now() });
  if (job.provider_task_id) charge(job);
  emit(getJob(jid));
  return getJob(jid);
}

export async function retryJob(jid) {
  const job = getJob(jid);
  if (!job) throw new HttpError(404, 'Job not found');
  // retry_of lets multi-step jobs (an ad cut) reuse the steps the first try already finished.
  return submitJob({ kind: job.kind, model: job.model, input: { ...job.input, retry_of: job.input?.retry_of || job.id }, brand_id: job.brand_id, batch_id: job.batch_id });
}

/** Waits for a job to finish (used by the chat agent's tools). */
export function waitForJob(jid, timeoutMs = 15 * 60 * 1000) {
  return new Promise((resolve) => {
    const check = () => {
      const j = getJob(jid);
      if (['succeeded', 'failed', 'cancelled'].includes(j.status)) { cleanup(); resolve(j); return true; }
      return false;
    };
    const onJob = (j) => { if (j.id === jid) check(); };
    const timer = setTimeout(() => { cleanup(); resolve(getJob(jid)); }, timeoutMs);
    const cleanup = () => { bus.off('job', onJob); clearTimeout(timer); };
    bus.on('job', onJob);
    check();
  });
}

let polling = false;
export function startWorker(intervalMs = 5000) {
  // Jobs left "running" without a task id after a restart cannot be resumed.
  db.prepare("UPDATE jobs SET status='failed', error='Interrupted by restart before the provider accepted it' WHERE status IN ('queued','running') AND provider_task_id IS NULL").run();
  setInterval(async () => {
    if (polling) return;
    polling = true;
    try {
      for (const job of listJobs("status='running' AND provider_task_id IS NOT NULL")) {
        try {
          const res = await providerFor(job.kind, job.model).poll(job);
          if (res && getJob(job.id).status === 'running') await finish(job.id, res);
        } catch (e) {
          fail(job.id, e);
        }
        // Give up after 40 minutes.
        if (Date.now() - Date.parse(job.created_at) > 40 * 60 * 1000 && getJob(job.id).status === 'running') { fail(job.id, new Error('Timed out waiting for the provider')); charge(job); }
      }
    } catch (e) { console.error('[jobs]', e.message); } finally { polling = false; }
  }, intervalMs);
}
