// Runs chat, planning and copy through the AI app the user already has installed and signed in to:
// Claude Code (`claude`) or Codex (`codex`, signed in with ChatGPT). Loopy Studio starts the official program
// as published and reads its answer. It never asks for, reads, stores or forwards the user's login; signing in
// happens in that program, in the user's own terminal.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { config } from './env.js';
import { HttpError } from './http.js';
import { safeFetch, readBytes } from './net.js';

export const CLI_PROVIDERS = {
  claude: { name: 'Claude Code', bin: 'claude', signIn: 'Install Claude Code (claude.com/claude-code), run `claude` in a terminal and sign in with your Claude plan.' },
  codex: { name: 'Codex', bin: 'codex', signIn: 'Install Codex (npm i -g @openai/codex), run `codex login` in a terminal and choose Sign in with ChatGPT.' },
};

const HOME = os.homedir();
const EXTRA_DIRS = [
  path.join(HOME, '.local/bin'), path.join(HOME, '.claude/local'), path.join(HOME, '.npm-global/bin'),
  path.join(HOME, '.bun/bin'), path.join(HOME, '.volta/bin'), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin',
];

/** Absolute path of an executable on PATH or in the usual install folders, or null. */
export function findBin(name, override) {
  if (override) return fs.existsSync(override) ? override : null;
  const dirs = [...(process.env.PATH || '').split(path.delimiter), ...EXTRA_DIRS].filter(Boolean);
  const exts = process.platform === 'win32' ? ['.cmd', '.exe', ''] : [''];
  for (const d of dirs) for (const e of exts) {
    const p = path.join(d, name + e);
    try { fs.accessSync(p, fs.constants.X_OK); if (fs.statSync(p).isFile()) return p; } catch { /* next */ }
  }
  return null;
}

const binFor = (p) => findBin(CLI_PROVIDERS[p].bin, p === 'claude' ? config.claudeBin() : config.codexBin());

/** Environment for the child: the user's own, minus Loopy Studio's secrets, with node and the program's folder on PATH. */
function childEnv(bin) {
  const e = { ...process.env };
  for (const k of Object.keys(e)) if (/^(LB_|OPENROUTER_|KIE_|REVANA_|META_|SHOPIFY_)/.test(k)) delete e[k];
  e.PATH = [path.dirname(bin), path.dirname(process.execPath), e.PATH || ''].join(path.delimiter);
  e.NO_COLOR = '1';
  return e;
}

/** Runs a program and collects its output. Kills it on timeout or abort. */
function run(bin, args, { input, signal, timeoutMs = 600000, cwd, onLine } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd: cwd || os.tmpdir(), env: childEnv(bin), stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '', buf = '', done = false;
    const finish = (fn, v) => { if (done) return; done = true; clearTimeout(timer); signal?.removeEventListener?.('abort', onAbort); fn(v); };
    const kill = () => { try { child.kill('SIGTERM'); } catch { /* gone */ } setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* gone */ } }, 3000).unref(); };
    const onAbort = () => { kill(); finish(reject, Object.assign(new Error('Stopped'), { name: 'AbortError' })); };
    const timer = setTimeout(() => { kill(); finish(reject, new Error(`${path.basename(bin)} took too long to answer`)); }, timeoutMs);
    if (signal?.aborted) return onAbort();
    signal?.addEventListener?.('abort', onAbort, { once: true });
    child.stdout.on('data', (d) => {
      const s = d.toString();
      out += s;
      if (!onLine) return;
      buf += s;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); try { onLine(line); } catch { /* caller parses */ } }
    });
    child.stderr.on('data', (d) => { err += d.toString(); if (err.length > 20000) err = err.slice(-20000); });
    child.on('error', (e) => finish(reject, e));
    child.on('close', (code) => { if (buf && onLine) { try { onLine(buf); } catch { /* ignore */ } } finish(resolve, { code, out, err }); });
    child.stdin.on('error', () => { /* program exited before reading */ });
    child.stdin.end(input ?? '');
  });
}

// --- Sign-in status (booleans only: no account details leave the program) ---
let statusCache = null;
let statusAt = 0;
async function checkOne(p) {
  const bin = binFor(p);
  if (!bin) return { installed: false, signedIn: false };
  try {
    if (p === 'claude') {
      const r = await run(bin, ['auth', 'status'], { timeoutMs: 15000 });
      let loggedIn = false;
      try { loggedIn = !!JSON.parse(r.out).loggedIn; } catch { loggedIn = r.code === 0 && /logged in/i.test(r.out); }
      return { installed: true, signedIn: loggedIn };
    }
    const r = await run(bin, ['login', 'status'], { timeoutMs: 15000 });
    return { installed: true, signedIn: r.code === 0 && /logged in/i.test(r.out + r.err) && !/not logged in/i.test(r.out + r.err) };
  } catch { return { installed: true, signedIn: false }; }
}

/** { claude: {installed, signedIn}, codex: {installed, signedIn} }, cached for 30 seconds. */
export async function cliStatus({ fresh = false } = {}) {
  if (!fresh && statusCache && Date.now() - statusAt < 30000) return statusCache;
  const [claude, codex] = await Promise.all([checkOne('claude'), checkOne('codex')]);
  statusCache = { claude, codex };
  statusAt = Date.now();
  return statusCache;
}
export const cliStatusCached = () => statusCache;
export function resetCliStatus() { statusCache = null; statusAt = 0; }

// --- One prompt from a chat history ---
const textOf = (content) => (typeof content === 'string' ? content : Array.isArray(content) ? content.filter((p) => p.type === 'text').map((p) => p.text).join('\n') : content == null ? '' : String(content));
const imagesOf = (content) => (Array.isArray(content) ? content.filter((p) => p.type === 'image_url').map((p) => p.image_url?.url).filter(Boolean) : []);

export const TOOL_RULES = `You can call the tools listed below. To call tools, reply with only this JSON and nothing else:
{"tool_calls":[{"name":"<tool name>","arguments":{...}}]}
You may list several calls in one reply. After the calls you get their results, then you continue. When you are not calling a tool, reply to the user in plain text (never start that reply with {"tool_calls").`;

/**
 * Turns OpenAI-style messages (+ tools) into { system, prompt, images } for a program that takes one prompt.
 * Tool calls and tool results in the history are written out as text so the model sees the whole exchange.
 */
export function buildPrompt(messages, { tools, json, web } = {}) {
  const system = [];
  const turns = [];
  const images = [];
  for (const m of messages || []) {
    if (m.role === 'system') { const t = textOf(m.content); if (t) system.push(t); continue; }
    if (m.role === 'user') {
      turns.push(`[user]\n${textOf(m.content)}`);
      for (const u of imagesOf(m.content)) images.push(u);
    } else if (m.role === 'assistant') {
      const t = textOf(m.content);
      if (t) turns.push(`[assistant]\n${t}`);
      if (m.tool_calls?.length) turns.push(`[assistant called tools]\n${JSON.stringify({ tool_calls: m.tool_calls.map((c) => ({ id: c.id, name: c.function?.name, arguments: safeJson(c.function?.arguments) })) })}`);
    } else if (m.role === 'tool') {
      turns.push(`[tool result${m.tool_call_id ? ` for ${m.tool_call_id}` : ''}]\n${textOf(m.content)}`);
      for (const u of imagesOf(m.content)) images.push(u);
    }
  }
  if (tools?.length) {
    const list = tools.map((t) => t.function || t).map((f) => ({ name: f.name, description: f.description, parameters: f.parameters }));
    system.push(`${TOOL_RULES}\n\nTools:\n${JSON.stringify(list)}`);
  }
  if (json) system.push('Reply with valid JSON only. No markdown fences, no text before or after the JSON.');
  system.push(web
    ? 'You are the language model inside Loopy Studio. Use web search for anything that needs current or outside information. Do not read or write files and do not run commands.'
    : 'You are the language model inside Loopy Studio. Answer from the conversation only: do not use tools of your own, do not read or write files, and do not run commands.');
  const single = turns.length === 1 && turns[0].startsWith('[user]\n');
  const prompt = single ? turns[0].slice(7) : `Conversation so far:\n\n${turns.join('\n\n')}\n\nWrite the assistant's next reply.`;
  // Most recent images first, at most 8.
  return { system: system.join('\n\n'), prompt, images: images.slice(-8) };
}

function safeJson(s) { try { return typeof s === 'string' ? JSON.parse(s) : (s ?? {}); } catch { return s; } }

/** A reply that is a tool-call JSON becomes toolCalls; anything else is plain content. */
export function parseToolReply(text) {
  const t = String(text || '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  if (!t.startsWith('{') || !t.includes('"tool_calls"')) return { content: text, toolCalls: [] };
  let j;
  try { j = JSON.parse(t); } catch {
    const end = t.lastIndexOf('}');
    try { j = JSON.parse(t.slice(0, end + 1)); } catch { return { content: text, toolCalls: [] }; }
  }
  if (!Array.isArray(j?.tool_calls) || !j.tool_calls.length) return { content: text, toolCalls: [] };
  const toolCalls = j.tool_calls.filter((c) => c && c.name).map((c, i) => ({
    id: c.id || `call_${Date.now().toString(36)}${i}${Math.random().toString(36).slice(2, 6)}`,
    name: String(c.name),
    arguments: typeof c.arguments === 'string' ? c.arguments : JSON.stringify(c.arguments ?? {}),
  }));
  return { content: '', toolCalls };
}

// --- Images: data URLs, local /media paths and web links become files or base64 blocks ---
const MIME_EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };
async function loadImage(url) {
  try {
    if (url.startsWith('data:')) {
      const m = url.match(/^data:([^;,]+)(;base64)?,(.*)$/s);
      if (!m) return null;
      const buf = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]));
      return { mime: m[1], buf };
    }
    if (url.startsWith('/media/')) {
      const rel = decodeURIComponent(url.slice(7).split('?')[0]);
      const base = path.join(config.dataDir, 'media');
      const abs = path.resolve(base, rel);
      if (!abs.startsWith(base + path.sep)) return null;
      const ext = path.extname(abs).toLowerCase();
      const mime = Object.entries(MIME_EXT).find(([, e]) => e === ext || (ext === '.jpeg' && e === '.jpg'))?.[0];
      return mime ? { mime, buf: fs.readFileSync(abs) } : null;
    }
    if (/^https?:\/\//.test(url)) {
      const r = await safeFetch(url, { timeoutMs: 15000 });
      if (!r.ok) return null;
      const mime = (r.headers.get('content-type') || '').split(';')[0].trim();
      return { mime, buf: await readBytes(r, 10 * 1024 * 1024) };
    }
  } catch { /* skip images that cannot be read */ }
  return null;
}
async function loadImages(urls) {
  const out = [];
  for (const u of urls) { const im = await loadImage(u); if (im && MIME_EXT[im.mime]) out.push(im); }
  return out;
}

// --- At most a few programs at once ---
let active = 0;
const waiting = [];
async function slot() {
  if (active < 3) { active++; return; }
  await new Promise((r) => waiting.push(r));
  active++;
}
function release() { active--; waiting.shift()?.(); }

function friendlyError(provider, msg) {
  const p = CLI_PROVIDERS[provider];
  const s = String(msg || '').trim();
  if (/not (logged|signed) in|log ?in|authenticat|unauthori[sz]ed|401|invalid api key|oauth/i.test(s)) return new HttpError(400, `${p.name} is not signed in. ${p.signIn}`);
  if (/usage limit|rate limit|limit reached|429|quota/i.test(s)) return new HttpError(429, `Your ${p.name} plan hit its usage limit. Wait for it to reset, or switch the AI service in Settings > General.`);
  return new Error(`${p.name}: ${s.slice(0, 400) || 'no answer'}`);
}

/** Same shape as llm.chat(): { content, toolCalls, usage, model }. */
export async function cliChat(provider, { messages, tools, onDelta, signal, json, fast, web } = {}) {
  const bin = binFor(provider);
  if (!bin) throw new HttpError(400, `${CLI_PROVIDERS[provider].name} is not installed. ${CLI_PROVIDERS[provider].signIn}`);
  const { system, prompt, images } = buildPrompt(messages, { tools, json, web });
  const pics = await loadImages(images);
  // With tools, hold the start of the reply until it is clearly not a tool-call JSON, then stream the rest.
  let gate = '', open = !tools?.length;
  const delta = onDelta && ((d) => {
    if (open) return onDelta(d);
    gate += d;
    const head = gate.trimStart();
    if (head.length < 2) return;
    if (head.startsWith('{') || head.startsWith('`')) return;
    open = true; onDelta(gate);
  });
  await slot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loopy-ai-'));
  try {
    const res = provider === 'claude'
      ? await runClaude(bin, { system, prompt, pics, onDelta: delta, signal, fast, web, dir })
      : await runCodex(bin, { system, prompt, pics, onDelta: delta, signal, fast, web, dir });
    if (!tools?.length) return { ...res, toolCalls: [] };
    const parsed = parseToolReply(res.content);
    // A held-back reply that turned out to be plain text still reaches the screen.
    if (!parsed.toolCalls.length && !open && onDelta) onDelta(gate || res.content);
    return { ...res, ...parsed };
  } finally {
    release();
    fs.rm(dir, { recursive: true, force: true }, () => {});
  }
}

async function runClaude(bin, { system, prompt, pics, onDelta, signal, fast, web, dir }) {
  const model = fast ? config.claudeFastModel() : config.claudeModel();
  const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
    '--no-session-persistence', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands',
    '--system-prompt', system, '--model', model, '--tools', web ? 'WebSearch' : ''];
  if (web) args.push('--allowedTools', 'WebSearch');
  if (model === 'opus') args.push('--fallback-model', 'sonnet');
  const content = [{ type: 'text', text: prompt }, ...pics.map((p) => ({ type: 'image', source: { type: 'base64', media_type: p.mime, data: p.buf.toString('base64') } }))];
  const input = JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n';
  let result = null, streamed = '', usedModel = model, usage = null;
  const r = await run(bin, args, { input, signal, cwd: dir, onLine: (line) => {
    if (!line.trim()) return;
    const e = JSON.parse(line);
    if (e.type === 'system' && e.subtype === 'init' && e.model) usedModel = e.model;
    if (e.type === 'stream_event' && e.event?.type === 'content_block_delta' && e.event.delta?.type === 'text_delta') { streamed += e.event.delta.text; onDelta?.(e.event.delta.text); }
    if (e.type === 'result') { result = e; usage = e.usage || null; }
  } });
  if (!result) throw friendlyError('claude', r.err || r.out);
  if (result.is_error || result.subtype !== 'success') throw friendlyError('claude', result.result || result.subtype);
  const text = typeof result.result === 'string' ? result.result : streamed;
  return { content: text, usage: usage && { prompt_tokens: (usage.input_tokens || 0) + (usage.cache_read_input_tokens || 0) + (usage.cache_creation_input_tokens || 0), completion_tokens: usage.output_tokens || 0 }, model: usedModel };
}

async function runCodex(bin, { system, prompt, pics, onDelta, signal, fast, web, dir }) {
  const files = pics.map((p, i) => { const f = path.join(dir, `image-${i}${MIME_EXT[p.mime]}`); fs.writeFileSync(f, p.buf); return f; });
  // Read-only and no tools of its own: no shell, plugins, apps, browser or image generation. Web search only when asked, and from
  // the search index: "live" could open an address with your data packed into it.
  const off = ['shell_tool', 'apps', 'plugins', 'remote_plugin', 'browser_use', 'browser_use_external', 'computer_use', 'in_app_browser', 'hooks', 'image_generation', 'multi_agent'];
  const args = ['exec', '--json', '--ephemeral', '--skip-git-repo-check', '--ignore-user-config', '--ignore-rules',
    '-s', 'read-only', '-c', 'approval_policy=never', '-c', `web_search="${web ? 'cached' : 'disabled'}"`, ...off.flatMap((f) => ['--disable', f]), '-C', dir];
  if (fast) args.push('-c', 'model_reasoning_effort=low');
  if (config.codexModel()) args.push('-m', config.codexModel());
  for (const f of files) args.push('-i', f);
  args.push('-');
  const input = `<instructions>\n${system}\n</instructions>\n\n${prompt}`;
  let text = null, failure = null, usage = null;
  const r = await run(bin, args, { input, signal, cwd: dir, onLine: (line) => {
    if (!line.trim().startsWith('{')) return;
    const e = JSON.parse(line);
    if (e.type === 'item.completed' && e.item?.type === 'agent_message') text = e.item.text || '';
    if (e.type === 'turn.completed') usage = e.usage || null;
    if (e.type === 'turn.failed') failure = e.error?.message || 'failed';
    if (e.type === 'error' && e.message) failure = e.message;
  } });
  if (text == null) throw friendlyError('codex', failure || r.err || r.out);
  onDelta?.(text);
  return { content: text, usage: usage && { prompt_tokens: usage.input_tokens || 0, completion_tokens: (usage.output_tokens || 0) + (usage.reasoning_output_tokens || 0) }, model: config.codexModel() || 'codex default' };
}
