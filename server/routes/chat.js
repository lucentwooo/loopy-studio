// Chats, messages, agent runs (SSE with replay), tools list.
import { db, id, now, insert, update, row, rows } from '../lib/db.js';
import { HttpError, sse } from '../lib/http.js';
import { bus } from '../lib/bus.js';
import { startChatRun, cancelRun, answerRun, getRun, eventsAfter, activeRunForChat } from '../agent/runner.js';
import { complete } from '../lib/llm.js';
import { config } from '../lib/env.js';
import { getAsset } from '../lib/storage.js';

const getChat = (cid) => db.prepare('SELECT * FROM chats WHERE id=?').get(cid);
const nextCache = new Map(); // assistant message id -> suggested next user message
const msgs = (cid) => rows(db.prepare('SELECT * FROM messages WHERE chat_id=? ORDER BY created_at, rowid').all(cid), ['parts']);

/** Placeholder title from a first message until the short title arrives: no links, at most 60 characters, cut at a word. */
export function fallbackTitle(text) {
  const t = String(text || '').replace(/https?:\/\/[^\s)]+/g, ' ').replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
  if (t.length <= 60) return t || 'New chat';
  const cut = t.slice(0, 59);
  const at = cut.lastIndexOf(' ');
  return `${(at > 20 ? cut.slice(0, at) : cut).replace(/[\s,.;:!?-]+$/, '')}…`;
}

async function autoTitle(chatId, text) {
  try {
    const t = await complete(`Write a 2 to 5 word title in Title Case for a chat that starts with this message. Reply with the title only, no quotes.\n\n${text.slice(0, 1500)}`, { model: config.fastModel(), maxTokens: 600 });
    const title = t.replace(/["'*#]/g, '').trim().split('\n')[0].slice(0, 60);
    if (title) { update('chats', chatId, { title }); bus.emit('chat', { id: chatId, title }); }
  } catch { /* keep the fallback title */ }
}

/** Titles a chat from its first message: a placeholder now, a short generated title moments later. Used by the UI and the v1 API. */
export function titleChat(chatId, text) {
  update('chats', chatId, { title: fallbackTitle(text) });
  autoTitle(chatId, text);
}

/** Creates a user message and starts (or steers) a run. Exported for schedules and the v1 API. */
export function postUserMessage({ chatId, brandId, content, attachments = [], tool = null, toolOptions = null, mentions = [], incognito = false, unattended = false }) {
  const mid = id('m_');
  insert('messages', { id: mid, chat_id: chatId, role: 'user', content, parts: { attachments, tool, mentions, ...(toolOptions ? { tool_options: toolOptions } : {}) }, created_at: now() });
  db.prepare('UPDATE chats SET updated_at=? WHERE id=?').run(now(), chatId);
  const runId = startChatRun({ chatId, messageId: mid, brandId, tool, toolOptions, incognito, unattended, mentions: mentions.filter((m) => m.type === 'product').map((m) => m.id) });
  return { message_id: mid, run_id: runId };
}

export function createChat({ brandId, title = null, projectId = null, incognito = false }) {
  const c = { id: id('c_'), brand_id: incognito ? null : brandId, project_id: projectId, title, created_at: now(), updated_at: now() };
  insert('chats', c);
  return c;
}

export default (r) => {
  r.get('/api/chats', ({ brandId, allBrands, query }) => {
    // All Brands: every brand's chats (incognito chats have no brand and stay hidden).
    const where = query.project_id ? 'project_id=?' : allBrands ? 'brand_id IS NOT NULL' : 'brand_id=?';
    const args = query.project_id ? [query.project_id] : allBrands ? [] : [brandId];
    const list = db.prepare(`SELECT c.*, (SELECT status FROM runs WHERE chat_id=c.id ORDER BY created_at DESC LIMIT 1) run_status FROM chats c WHERE ${where} ORDER BY pinned DESC, updated_at DESC LIMIT ${Number(query.limit || 100)}`).all(...args);
    return list;
  });
  r.post('/api/chats', async ({ json, brandId }) => {
    const b = await json();
    // A normal chat runs as a brand (its rules, products, memory). Without one, only incognito chats make sense.
    if (!b.incognito && !(brandId && db.prepare('SELECT 1 FROM brands WHERE id=?').get(brandId))) throw new HttpError(400, 'Add a brand first, or start an incognito chat');
    const chat = createChat({ brandId, projectId: b.project_id || null, incognito: !!b.incognito });
    let started = null;
    if (b.content) {
      titleChat(chat.id, b.content);
      started = postUserMessage({ chatId: chat.id, brandId: b.incognito ? null : brandId, content: b.content, attachments: b.attachments || [], tool: b.tool || null, toolOptions: b.tool_options || null, mentions: b.mentions || [], incognito: !!b.incognito });
    }
    bus.emit('chat', { id: chat.id });
    return { chat: getChat(chat.id), ...started };
  });
  r.get('/api/chats/:id', ({ params }) => {
    const c = getChat(params.id);
    if (!c) throw new HttpError(404, 'Chat not found');
    const messages = msgs(params.id);
    // Every asset the thread references (uploads + tool outputs), keyed by id, for inline display and the Workspace panel.
    const ids = new Set();
    for (const m of messages) {
      for (const a of m.parts?.attachments || []) if (a.asset_id) ids.add(a.asset_id);
      for (const aid of m.parts?.artifacts || []) ids.add(aid);
    }
    const assets = {};
    for (const aid of ids) { const a = getAsset(aid); if (a) assets[aid] = a; }
    return { chat: c, messages, active_run: activeRunForChat(params.id), assets };
  });
  r.patch('/api/chats/:id', async ({ params, json }) => {
    const b = await json();
    const allowed = ['title', 'pinned', 'project_id'];
    update('chats', params.id, Object.fromEntries(Object.entries(b).filter(([k]) => allowed.includes(k))));
    bus.emit('chat', { id: params.id });
    return getChat(params.id);
  });
  r.delete('/api/chats/:id', ({ params }) => { const a = activeRunForChat(params.id); if (a) cancelRun(a); db.prepare('DELETE FROM chats WHERE id=?').run(params.id); bus.emit('chat', { id: params.id, deleted: true }); return { ok: true }; });

  r.post('/api/chats/:id/messages', async ({ params, json, brandId }) => {
    const c = getChat(params.id);
    if (!c) throw new HttpError(404, 'Chat not found');
    const b = await json();
    if (!b.content && !(b.attachments || []).length) throw new HttpError(400, 'content is required');
    return postUserMessage({ chatId: c.id, brandId: c.brand_id ?? null, content: b.content || '', attachments: b.attachments || [], tool: b.tool || null, toolOptions: b.tool_options || null, mentions: b.mentions || [], incognito: !c.brand_id });
  });

  // Edit-and-resend / retry: drop everything after a user message, optionally replace its text, run again.
  r.post('/api/chats/:id/messages/:mid/rerun', async ({ params, json }) => {
    const c = getChat(params.id);
    const m = db.prepare('SELECT rowid AS _rowid, * FROM messages WHERE id=? AND chat_id=?').get(params.mid, params.id);
    if (!c || !m) throw new HttpError(404, 'Message not found');
    if (activeRunForChat(c.id)) throw new HttpError(409, 'Stop the current reply first');
    const b = await json().catch(() => ({}));
    const parts = JSON.parse(m.parts || '{}');
    // Same-millisecond rows (the reply is often created in the same ms as the prompt) are ordered by rowid.
    db.prepare('DELETE FROM messages WHERE chat_id=? AND (created_at > ? OR (created_at = ? AND rowid >= ?) OR id=?)').run(c.id, m.created_at, m.created_at, m._rowid, m.id);
    return postUserMessage({ chatId: c.id, brandId: c.brand_id, content: b.content ?? m.content, attachments: parts.attachments || [], tool: parts.tool || null, toolOptions: parts.tool_options || null, mentions: parts.mentions || [], incognito: !c.brand_id });
  });

  // Tab autocomplete: one likely next message from the user, after the latest reply. Cached per reply.
  r.get('/api/chats/:id/next-suggestion', async ({ params }) => {
    const last = db.prepare('SELECT id, role, content FROM messages WHERE chat_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1').get(params.id);
    if (!last || last.role !== 'assistant' || !last.content || activeRunForChat(params.id)) return { suggestion: null };
    if (nextCache.has(last.id)) return { suggestion: nextCache.get(last.id) };
    const recent = msgs(params.id).slice(-4).map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${String(m.content || '').slice(0, 1500)}`).join('\n\n');
    let s = null;
    try {
      const t = await complete(`Here is the end of a chat between a marketer and their AI creative strategist.\n\n${recent}\n\nWrite the single most likely next message from the user: a short, specific follow-up request (at most 14 words, no quotes, no greeting). Reply with the message only.`, { model: config.fastModel(), maxTokens: 400 });
      s = t.replace(/^["'\s]+|["'\s]+$/g, '').split('\n')[0].slice(0, 140) || null;
    } catch { /* no suggestion */ }
    nextCache.set(last.id, s);
    if (nextCache.size > 500) nextCache.delete(nextCache.keys().next().value);
    return { suggestion: s };
  });

  r.patch('/api/messages/:id', async ({ params, json }) => {
    const b = await json();
    if ('rating' in b) update('messages', params.id, { rating: b.rating });
    return row(db.prepare('SELECT * FROM messages WHERE id=?').get(params.id), ['parts']);
  });

  r.get('/api/runs/:id', ({ params }) => getRun(params.id) || (() => { throw new HttpError(404, 'Run not found'); })());
  r.post('/api/runs/:id/cancel', ({ params }) => cancelRun(params.id));
  // Yes or no to a tool that asked first (see `ask` in agent/registry.js).
  r.post('/api/runs/:id/answer', async ({ params, json }) => {
    const b = await json();
    if (typeof b.yes !== 'boolean') throw new HttpError(400, 'Answer yes: true or false');
    if (!answerRun(params.id, b.call_id, b.yes)) throw new HttpError(409, 'That question is no longer open');
    return { ok: true };
  });
  // Live run events. Replays from ?after=seq (or Last-Event-ID), then streams until done.
  r.get('/api/runs/:id/events', ({ req, res, params, query }) => {
    const run = getRun(params.id);
    if (!run) throw new HttpError(404, 'Run not found');
    const s = sse(req, res);
    let last = Number(query.after || req.headers['last-event-id'] || 0);
    for (const e of eventsAfter(params.id, last)) { s.send(e.type, e.data, e.seq); last = e.seq; }
    const fresh = getRun(params.id);
    if (!['queued', 'running'].includes(fresh.status)) { s.send('end', { status: fresh.status }); return s.close(); }
    const on = (e) => {
      if (e.seq <= last) return;
      last = e.seq;
      s.send(e.type, e.data, e.seq);
      if (e.type === 'done') { s.send('end', { status: e.data.status }); cleanup(); s.close(); }
    };
    const cleanup = () => bus.off(`run:${params.id}`, on);
    bus.on(`run:${params.id}`, on);
    req.on('close', cleanup);
  });
};
