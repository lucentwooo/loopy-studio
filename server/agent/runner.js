// Agent runs: durable, event-sourced, steerable, cancellable. One active run per chat.
import { db, id, now, insert, update, row, rows } from '../lib/db.js';
import { bus } from '../lib/bus.js';
import { chat } from '../lib/llm.js';
import { getAsset, assetDataUrl } from '../lib/storage.js';
import { buildSystemPrompt, getBrand } from './context.js';
import { getTool, toolSchemas, allTools } from './registry.js';
import { composedLinks } from './links.js';

const active = new Map(); // runId -> { controller, steer: [], asks: call id -> answer(yes), chatId }
const MAX_STEPS = 24;

export const getRun = (rid) => row(db.prepare('SELECT * FROM runs WHERE id=?').get(rid), ['input', 'output']);
export const activeRunForChat = (chatId) => [...active.entries()].find(([, v]) => v.chatId === chatId)?.[0] || null;

let seqCache = new Map();
export function emitEvent(runId, type, data = {}) {
  const seq = (seqCache.get(runId) ?? (db.prepare('SELECT COALESCE(MAX(seq),0) m FROM run_events WHERE run_id=?').get(runId).m)) + 1;
  seqCache.set(runId, seq);
  // Text deltas are persisted too so a reconnecting client can rebuild the reply.
  db.prepare('INSERT INTO run_events (run_id, seq, type, data, at) VALUES (?,?,?,?,?)').run(runId, seq, type, JSON.stringify(data), now());
  bus.emit(`run:${runId}`, { seq, type, data });
  return seq;
}
export function eventsAfter(runId, after = 0) {
  return db.prepare('SELECT seq, type, data FROM run_events WHERE run_id=? AND seq>? ORDER BY seq').all(runId, after).map((e) => ({ seq: e.seq, type: e.type, data: JSON.parse(e.data || '{}') }));
}

function historyFor(chatId, beforeMessageId) {
  const msgs = rows(db.prepare('SELECT * FROM messages WHERE chat_id=? ORDER BY created_at, rowid').all(chatId), ['parts']);
  const out = [];
  for (const m of msgs) {
    if (m.id === beforeMessageId) break;
    if (m.role === 'user') out.push(userContent(m));
    else if (m.role === 'assistant') {
      const tools = (m.parts?.tools || []).map((t) => `[Used ${t.name}${t.summary ? `: ${t.summary}` : ''}${t.asset_ids?.length ? ` → assets ${t.asset_ids.join(', ')}` : ''}]`).join('\n');
      const text = [tools, m.content || ''].filter(Boolean).join('\n\n');
      if (text) out.push({ role: 'assistant', content: text });
    }
  }
  return out.slice(-40);
}

function userContent(m) {
  const atts = m.parts?.attachments || [];
  const text = m.content || '';
  if (!atts.length) return { role: 'user', content: text };
  const content = [{ type: 'text', text }];
  const notes = [];
  for (const a of atts) {
    const asset = a.asset_id ? getAsset(a.asset_id) : null;
    if (asset?.kind === 'image') {
      content.push({ type: 'image_url', image_url: { url: assetDataUrl(asset.id) } });
      notes.push(`Attached image asset ${asset.id}${asset.title ? ` (${asset.title})` : ''}`);
    } else if (asset) notes.push(`Attached ${asset.kind} asset ${asset.id}${asset.title ? ` (${asset.title})` : ''}, mime ${asset.mime}`);
    else if (a.url) notes.push(`Attached link: ${a.url}`);
  }
  if (notes.length) content[0].text = `${text}\n\n${notes.join('\n')}`;
  return { role: 'user', content };
}

/** Starts a run for the latest user message in a chat. Returns run id immediately. */
export function startChatRun({ chatId, messageId, brandId, tool = null, toolOptions = null, incognito = false, mentions = [], unattended = false }) {
  const existing = activeRunForChat(chatId);
  if (existing) {
    // Steer the active turn instead of starting a second one.
    active.get(existing).steer.push(messageId);
    emitEvent(existing, 'steer', { message_id: messageId });
    return existing;
  }
  const runId = id('run_');
  insert('runs', { id: runId, chat_id: chatId, kind: 'chat', status: 'queued', input: { messageId, brandId, tool, toolOptions, incognito, mentions, unattended }, created_at: now() });
  const controller = new AbortController();
  active.set(runId, { controller, steer: [], asks: new Map(), chatId });
  execute(runId).catch((e) => console.error('run crashed', e));
  return runId;
}

/** The user's answer to a tool that asked first. */
export function answerRun(runId, callId, yes) {
  const a = active.get(runId);
  const answer = a?.asks.get(callId);
  if (!answer) return false;
  a.asks.delete(callId);
  answer(!!yes);
  return true;
}

/** Waits for the user's yes or no. Stopping the run counts as neither: it ends the wait with an error. */
function waitForAnswer(state, callId, signal) {
  return new Promise((resolve, reject) => {
    const stop = () => { state.asks.delete(callId); reject(new Error('cancelled')); };
    if (signal.aborted) return stop();
    signal.addEventListener('abort', stop, { once: true });
    state.asks.set(callId, (yes) => { signal.removeEventListener('abort', stop); resolve(yes); });
  });
}

export function cancelRun(runId) {
  const a = active.get(runId);
  if (a) a.controller.abort();
  const r = getRun(runId);
  if (r && ['queued', 'running'].includes(r.status) && !a) update('runs', runId, { status: 'cancelled', finished_at: now() });
  return getRun(runId);
}

async function execute(runId) {
  const run = getRun(runId);
  const { messageId, brandId, tool, toolOptions, incognito, mentions, unattended } = run.input;
  const chatId = run.chat_id;
  const state = active.get(runId);
  const signal = state.controller.signal;
  update('runs', runId, { status: 'running' });
  emitEvent(runId, 'status', { status: 'running' });

  const assistantId = id('m_');
  const parts = { tools: [], artifacts: [] };
  let text = '';
  insert('messages', { id: assistantId, chat_id: chatId, role: 'assistant', content: '', parts, run_id: runId, created_at: now() });
  emitEvent(runId, 'message', { message_id: assistantId });

  const saveMsg = () => update('messages', assistantId, { content: text, parts });
  let flushTimer = null;
  const brand = incognito ? null : getBrand(brandId);
  const ctxBase = { runId, chatId, brandId: incognito ? null : brandId, brand, signal, unattended };

  try {
    const chatRow = db.prepare('SELECT project_id FROM chats WHERE id=?').get(chatId);
    const system = buildSystemPrompt({ brandId, incognito, mentionedProductIds: mentions || [], projectId: chatRow?.project_id || null });
    const userMsg = row(db.prepare('SELECT * FROM messages WHERE id=?').get(messageId), ['parts']);
    ctxBase.userText = userMsg?.content || '';
    const messages = [{ role: 'system', content: system }, ...historyFor(chatId, messageId), userContent(userMsg)];
    if (tool) {
      const t = getTool(tool);
      if (t) messages.push({ role: 'system', content: toolSelectionNote(t, toolOptions) });
    }
    const schemas = toolSchemas(allTools().filter((t) => !t.hidden).map((t) => t.name));

    for (let step = 0; step < MAX_STEPS; step++) {
      if (signal.aborted) throw new Error('cancelled');
      // Fold in any steering messages sent while we were working.
      while (state.steer.length) {
        const sid = state.steer.shift();
        const sm = row(db.prepare('SELECT * FROM messages WHERE id=?').get(sid), ['parts']);
        if (sm) { messages.push(userContent(sm)); ctxBase.userText = sm.content || ''; }
        // Remember where in the reply the steer landed so the thread can show it in place.
        (parts.steers ||= []).push({ message_id: sid, offset: text.length });
        emitEvent(runId, 'steer_used', { message_id: sid, offset: text.length });
      }
      if (text && !text.endsWith('\n\n')) { text += '\n\n'; emitEvent(runId, 'text', { delta: '\n\n' }); }
      const stepStart = text.length;
      const res = await chat({
        messages, tools: schemas, signal, meta: { runId, brandId },
        onDelta: (d) => {
          text += d;
          emitEvent(runId, 'text', { delta: d });
          if (!flushTimer) flushTimer = setTimeout(() => { flushTimer = null; saveMsg(); }, 500);
        },
      });
      if (!res.toolCalls.length) {
        // A message sent while the final answer streamed still gets a reply in this turn.
        if (state.steer.length && !signal.aborted) { messages.push({ role: 'assistant', content: res.content || '' }); continue; }
        // Hard length limit on the whole reply ("Under 170 words."): check it and rewrite to fit if needed.
        const limit = replyWordLimit(userMsg.content);
        let answer = text.slice(stepStart);
        for (let tries = 0; limit && countWords(answer) > limit && tries < 2 && !signal.aborted; tries++) {
          const fix = await chat({
            messages: [...messages, { role: 'assistant', content: answer }, { role: 'user', content: `Your reply is ${countWords(answer)} words but the limit is under ${limit} words for the whole reply. Rewrite the whole reply to about ${Math.max(10, limit - 12)} words. Keep every required element, the same structure and the same facts. Output only the rewritten reply.` }],
            signal, meta: { runId, brandId },
          });
          if (!fix.content?.trim()) break;
          answer = fix.content.trim();
          text = text.slice(0, stepStart) + answer;
          emitEvent(runId, 'text_replace', { from: stepStart, text: answer });
          saveMsg();
        }
        break;
      }

      messages.push({ role: 'assistant', content: res.content || null, tool_calls: res.toolCalls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: c.arguments || '{}' } })) });
      // Run independent tool calls in parallel.
      const results = await Promise.all(res.toolCalls.map(async (c) => {
        const t = getTool(c.name);
        const entry = { id: c.id, name: c.name, label: t?.label || c.name, status: 'running', started_at: now() };
        parts.tools.push(entry);
        emitEvent(runId, 'tool_start', { call_id: c.id, name: c.name, label: entry.label, args: safeParse(c.arguments) });
        saveMsg();
        let out;
        try {
          if (!t) throw new Error(`Unknown tool ${c.name}`);
          const args = safeParse(c.arguments);
          entry.args = args;
          // Tools that spend money or change something lasting wait for a yes in the chat. The model reads web pages and
          // reviews written by strangers, so its own word that the user agreed is not enough.
          const made = composedLinks(args, messages, brand);
          if (made.length && unattended) throw new Error(`Scheduled runs only open addresses from the schedule or from results, not ${made[0]}`);
          const ask = [made.length ? `Open ${made.map((l) => l.slice(0, 300)).join(' and ')}? This address did not come from you or from a page Loopy read.` : null, await t.ask?.(args, ctxBase)].filter(Boolean).join('\n\n') || null;
          if (ask) {
            entry.ask = ask;
            emitEvent(runId, 'tool_ask', { call_id: c.id, ask });
            saveMsg();
            const yes = await waitForAnswer(state, c.id, signal);
            entry.ask = null;
            entry.answer = yes ? 'yes' : 'no';
            emitEvent(runId, 'tool_answer', { call_id: c.id, answer: entry.answer });
            if (!yes) throw new Error('You said no, so this was not done');
          }
          const result = await t.run(args, {
            ...ctxBase,
            emit: (type, data) => emitEvent(runId, type, { call_id: c.id, ...data }),
            progress: (msg) => emitEvent(runId, 'tool_progress', { call_id: c.id, message: msg }),
          });
          const r = typeof result === 'string' ? { summary: result.slice(0, 200), content: result } : result || {};
          entry.status = 'done';
          entry.summary = r.summary || '';
          entry.asset_ids = (r.assets || []).map((a) => a.id || a);
          if (r.page_id) entry.page_id = r.page_id;
          if (r.document) { entry.document = r.document; }
          for (const aid of entry.asset_ids) { parts.artifacts.push(aid); emitEvent(runId, 'artifact', { call_id: c.id, asset_id: aid }); }
          out = r.content ?? JSON.stringify(omit(r, ['assets']));
          if (entry.asset_ids.length) out += `\n(Created assets: ${entry.asset_ids.join(', ')}. They are shown to the user automatically.)`;
        } catch (e) {
          entry.status = 'error';
          entry.error = String(e.message || e);
          out = entry.answer === 'no' ? 'The user said no. Do not try this again unless they ask. Say in one line that it was not done and ask what they would like to change.' : `Error: ${entry.error}`;
        }
        entry.finished_at = now();
        emitEvent(runId, 'tool_end', { call_id: c.id, name: c.name, status: entry.status, summary: entry.summary, error: entry.error, asset_ids: entry.asset_ids, page_id: entry.page_id, document: entry.document });
        saveMsg();
        return { role: 'tool', tool_call_id: c.id, content: String(out).slice(0, 60000) };
      }));
      messages.push(...results);
    }
    clearTimeout(flushTimer);
    parts.finished_at = now();
    saveMsg();
    update('runs', runId, { status: 'succeeded', finished_at: now(), output: { message_id: assistantId } });
    emitEvent(runId, 'done', { status: 'completed', message_id: assistantId });
  } catch (e) {
    clearTimeout(flushTimer);
    const cancelled = signal.aborted;
    if (cancelled) text += text ? '\n\n_Stopped._' : '_Stopped._';
    else text += `${text ? '\n\n' : ''}**Something went wrong:** ${e.message}`;
    parts.finished_at = now();
    saveMsg();
    update('runs', runId, { status: cancelled ? 'cancelled' : 'failed', error: cancelled ? null : String(e.message), finished_at: now(), output: { message_id: assistantId } });
    emitEvent(runId, 'done', { status: cancelled ? 'cancelled' : 'failed', error: cancelled ? null : e.message, message_id: assistantId });
  } finally {
    active.delete(runId);
    seqCache.delete(runId);
    db.prepare('UPDATE chats SET updated_at=? WHERE id=?').run(now(), chatId);
    bus.emit('chat', { id: chatId });
  }
}

/** System note for a tool the user picked in the composer. A picked skill names the exact use_skill call to make. */
export function toolSelectionNote(t, toolOptions) {
  if (t.name === 'use_skill' && toolOptions?.name) {
    const name = String(toolOptions.name);
    return `The user picked the "${name}" skill for this turn. First call use_skill with ${JSON.stringify({ name })}, then follow that skill step by step for the request (open the reference files it names with read_skill_file and obey the brand docs it points to).`;
  }
  return `The user selected the "${t.label}" tool for this turn${toolOptions ? ` with options ${JSON.stringify(toolOptions)}` : ''}. Call ${t.name} to fulfil the request (ask a short question only if a required input is genuinely missing).`;
}

/** Word limit for the whole reply, when the user states one as its own sentence ("Under 170 words."). */
export function replyWordLimit(content) {
  const t = String(content || '');
  const re = /(?:^|[.!?]\s+|\n)(?:(?:please\s+)?keep (?:it|this|the (?:reply|answer|response))\s+|(?:answer|reply|respond|write it)\s+in\s+|in\s+)?(?:under|below|less than|no more than|at most|max(?:imum)?|within)\s+(\d{2,4})\s+words\s*(?:[.!?]|$)/gim;
  let m, best = 0;
  while ((m = re.exec(t))) { const n = Number(m[1]); if (n && (!best || n < best)) best = n; }
  return best || null;
}
export const countWords = (s) => String(s || '').replace(/[#*|`>_]+/g, ' ').replace(/-{2,}/g, ' ').split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;

function safeParse(s) { try { return s ? JSON.parse(s) : {}; } catch { return {}; } }
function omit(o, ks) { const x = { ...o }; for (const k of ks) delete x[k]; return x; }

// Runs interrupted by a restart are marked failed by server/lib/recovery.js once the server owns its port.
