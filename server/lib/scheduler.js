// Recurring chat tasks. Every 30 s, due schedules start a chat run (new chat or one reused chat) and are logged in schedule_runs.
import { db, id, now, insert, update, row, rows } from './db.js';
import { bus } from './bus.js';
import { HttpError } from './http.js';
import { nextRun, parseCron, cronFromFrequency, describeCron, isValidTimeZone } from './cron.js';
import { postUserMessage, createChat } from '../routes/chat.js';

const JSON_COLS = ['tools', 'files', 'frequency'];
export const getSchedule = (sid) => row(db.prepare('SELECT * FROM schedules WHERE id=?').get(sid), JSON_COLS);

/** Adds display fields (where, when) to a schedule row. */
export function present(s) {
  if (!s) return s;
  return { ...s, enabled: !!s.enabled, where: s.destination, when: describeCron(s.cron), files: s.files || [] };
}

function computeNext(cron, tz, from = new Date()) {
  const d = nextRun(cron, tz || 'UTC', from);
  return d ? d.toISOString() : null;
}

/** Validates and normalises a create/update body into DB columns. `partial` allows missing fields. */
function normalise(b, existing = null) {
  const out = {};
  if ('name' in b || 'title' in b || !existing) {
    const title = String(b.name ?? b.title ?? '').trim();
    if (!title) throw new HttpError(400, 'Name is required');
    out.title = title.slice(0, 120);
  }
  if ('task' in b || 'prompt' in b || !existing) {
    const prompt = String(b.task ?? b.prompt ?? '').trim();
    if (!prompt) throw new HttpError(400, 'Task is required');
    out.prompt = prompt;
  }
  if ('frequency' in b || 'cron' in b || !existing) {
    const freq = b.frequency || (b.cron ? { freq: 'custom', cron: b.cron } : null);
    if (!freq) throw new HttpError(400, 'When is required');
    let cron;
    try { cron = cronFromFrequency(freq); parseCron(cron); } catch (e) { throw new HttpError(400, `Invalid schedule: ${e.message}`); }
    out.cron = cron;
    out.frequency = freq;
  }
  if ('timezone' in b || !existing) {
    const tz = b.timezone || 'UTC';
    if (!isValidTimeZone(tz)) throw new HttpError(400, `Unknown time zone "${tz}"`);
    out.timezone = tz;
  }
  if ('where' in b) {
    if (!['new_chat', 'one_chat'].includes(b.where)) throw new HttpError(400, 'where must be new_chat or one_chat');
    out.destination = b.where;
  }
  if ('chat_id' in b) out.chat_id = b.chat_id || null;
  if ('project_id' in b) out.project_id = b.project_id || null;
  if ('files' in b) out.files = (b.files || []).map((f) => (typeof f === 'string' ? f : f.asset_id || f.id)).filter(Boolean);
  if ('enabled' in b) out.enabled = b.enabled ? 1 : 0;
  if ('tools' in b) out.tools = b.tools || null;
  return out;
}

export function createSchedule(brandId, body) {
  const fields = normalise(body);
  const s = {
    id: id('sch_'), brand_id: brandId || null, enabled: 1, destination: 'new_chat', files: [], created_at: now(), updated_at: now(), ...fields,
  };
  s.next_run_at = s.enabled ? computeNext(s.cron, s.timezone) : null;
  insert('schedules', s);
  return present(getSchedule(s.id));
}

export function updateSchedule(sid, body) {
  const s = getSchedule(sid);
  if (!s) throw new HttpError(404, 'Schedule not found');
  const fields = normalise(body, s);
  const merged = { ...s, ...fields };
  fields.next_run_at = merged.enabled ? computeNext(merged.cron, merged.timezone) : null;
  fields.updated_at = now();
  update('schedules', sid, fields);
  return present(getSchedule(sid));
}

/** Builds @product mentions from "@Handle" / "@Name" text so scheduled runs get product context like a typed chat would. */
function mentionsFor(brandId, text) {
  if (!brandId) return [];
  const prods = db.prepare('SELECT id, name, handle FROM products WHERE brand_id=?').all(brandId);
  const lower = text.toLowerCase();
  return prods.filter((p) => [p.handle, p.name].filter(Boolean).some((h) => lower.includes(`@${String(h).toLowerCase()}`))).map((p) => ({ type: 'product', id: p.id, name: p.name }));
}

/** Starts one run of a schedule now. Returns the schedule_runs row. */
export function runSchedule(sid, { trigger = 'schedule' } = {}) {
  const s = getSchedule(sid);
  if (!s) throw new HttpError(404, 'Schedule not found');
  const srId = id('sr_');
  // Advance the clock first so a slow or failing run never fires twice for the same slot.
  const fields = { last_run_at: now() };
  if (trigger === 'schedule') fields.next_run_at = s.enabled ? computeNext(s.cron, s.timezone) : null;
  update('schedules', sid, fields);
  try {
    let chatId = null;
    if (s.destination === 'one_chat' && s.chat_id && db.prepare('SELECT 1 FROM chats WHERE id=?').get(s.chat_id)) chatId = s.chat_id;
    if (!chatId) {
      const c = createChat({ brandId: s.brand_id, title: s.title, projectId: s.project_id || null });
      chatId = c.id;
      if (s.destination === 'one_chat') update('schedules', sid, { chat_id: chatId });
    }
    const attachments = (s.files || []).filter((aid) => db.prepare('SELECT 1 FROM assets WHERE id=?').get(aid)).map((aid) => ({ asset_id: aid }));
    const { run_id } = postUserMessage({ chatId, brandId: s.brand_id, content: s.prompt, attachments, mentions: mentionsFor(s.brand_id, s.prompt), unattended: true });
    insert('schedule_runs', { id: srId, schedule_id: sid, chat_id: chatId, run_id, status: 'running', trigger, created_at: now() });
    const onEvent = (e) => {
      if (e.type !== 'done') return;
      bus.off(`run:${run_id}`, onEvent);
      update('schedule_runs', srId, { status: e.data.status === 'completed' ? 'succeeded' : e.data.status, error: e.data.error || null, finished_at: now() });
    };
    bus.on(`run:${run_id}`, onEvent);
    bus.emit('chat', { id: chatId });
    bus.emit('notify', { message: `Schedule “${s.title}” started a run`, level: 'info', type: 'schedule' });
  } catch (e) {
    insert('schedule_runs', { id: srId, schedule_id: sid, status: 'failed', trigger, error: String(e.message || e), created_at: now(), finished_at: now() });
  }
  return row(db.prepare('SELECT * FROM schedule_runs WHERE id=?').get(srId));
}

export function listRuns({ brandId, scheduleId, limit = 100 } = {}) {
  const where = [];
  const args = [];
  if (brandId) { where.push('s.brand_id=?'); args.push(brandId); }
  if (scheduleId) { where.push('sr.schedule_id=?'); args.push(scheduleId); }
  const rs = db.prepare(`SELECT sr.*, s.title schedule_title, c.title chat_title, r.status run_status, r.error run_error
    FROM schedule_runs sr JOIN schedules s ON s.id=sr.schedule_id LEFT JOIN chats c ON c.id=sr.chat_id LEFT JOIN runs r ON r.id=sr.run_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY sr.created_at DESC LIMIT ${Math.min(Number(limit) || 100, 500)}`).all(...args);
  // The runs table is the source of truth (e.g. a restart marks runs failed while our listener is gone).
  return rs.map((r) => {
    const status = r.run_status ? ({ succeeded: 'succeeded', failed: 'failed', cancelled: 'cancelled', queued: 'running', running: 'running' }[r.run_status] || r.status) : r.status;
    return { ...r, status, error: r.error || r.run_error || null, chat_deleted: !!r.chat_id && !r.chat_title && !db.prepare('SELECT 1 FROM chats WHERE id=?').get(r.chat_id) };
  });
}

let timer = null;
let ticking = false;
export function tick(at = new Date()) {
  if (ticking) return [];
  ticking = true;
  const started = [];
  try {
    const due = rows(db.prepare('SELECT * FROM schedules WHERE enabled=1 AND next_run_at IS NOT NULL AND next_run_at<=? ORDER BY next_run_at').all(at.toISOString()), JSON_COLS);
    for (const s of due) started.push(runSchedule(s.id, { trigger: 'schedule' }));
  } catch (e) {
    console.error('[scheduler]', e.message);
  } finally { ticking = false; }
  return started;
}

export function startScheduler(intervalMs = 30000) {
  if (timer) return;
  // Repair schedules with no next time (e.g. created before a restart, or enabled while the server was down).
  for (const s of db.prepare('SELECT id, cron, timezone FROM schedules WHERE enabled=1 AND next_run_at IS NULL').all()) {
    try { update('schedules', s.id, { next_run_at: computeNext(s.cron, s.timezone) }); } catch { /* bad cron stays idle */ }
  }
  // Slots missed while the server was off run once, then the schedule moves on.
  setTimeout(() => tick(), 3000);
  timer = setInterval(() => tick(), intervalMs);
  timer.unref?.();
}
