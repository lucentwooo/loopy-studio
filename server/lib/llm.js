// Chat, planning and copy: through the user's own Claude Code or Codex (see llm-cli.js) or an OpenRouter key.
// Streaming, tool calls, JSON mode, vision. Records usage to the ledger (Claude Code and Codex cost nothing here).
import { config } from './env.js';
import { record, assertBudget } from './usage.js';
import { HttpError } from './http.js';
import { cliChat, cliStatus, CLI_PROVIDERS } from './llm-cli.js';

const URL_ = 'https://openrouter.ai/api/v1/chat/completions';

export const AI_PROVIDERS = ['claude', 'codex', 'openrouter'];
const NAMES = { claude: 'Claude Code', codex: 'Codex (ChatGPT)', openrouter: 'OpenRouter' };

/** Which services can answer right now: { claude, codex, openrouter } booleans. */
export async function aiAvailability() {
  const st = await cliStatus();
  return { claude: st.claude.signedIn, codex: st.codex.signedIn, openrouter: !!config.openrouterKey() };
}

/** The service chat() will use, or null. LB_AI_PROVIDER picks one; auto takes the first ready of Claude Code, Codex, OpenRouter. */
export async function aiProvider() {
  const pref = config.aiProvider();
  const ok = await aiAvailability();
  if (AI_PROVIDERS.includes(pref)) return ok[pref] ? pref : null;
  return AI_PROVIDERS.find((p) => ok[p]) || null;
}

/**
 * Throws a 400 when no AI service is ready. Call before creating rows that need a model to finish.
 * Returns the provider id.
 */
export async function requireAi() {
  const p = await aiProvider();
  if (p) return p;
  const pref = config.aiProvider();
  if (pref === 'openrouter') throw new HttpError(400, 'No OpenRouter key yet. Add it in Settings > General, or put OPENROUTER_API_KEY=... in .env.local (get a key at openrouter.ai/keys).');
  if (CLI_PROVIDERS[pref]) throw new HttpError(400, `${NAMES[pref]} is not ready. ${CLI_PROVIDERS[pref].signIn} Or pick another AI service in Settings > General.`);
  throw new HttpError(400, 'No AI service yet. Sign in to Claude Code or Codex (ChatGPT) on this computer, or add an OpenRouter key in Settings > General.');
}

/**
 * chat({ model, messages, tools, onDelta, signal, json, temperature, maxTokens, meta })
 * Returns { content, toolCalls: [{id,name,arguments}], usage, model }.
 */
export async function chat({ model, messages, tools, onDelta, signal, json = false, temperature, maxTokens, meta = {}, plugins, reasoning } = {}) {
  const provider = await requireAi();
  if (provider !== 'openrouter') {
    const fast = !!model && model === config.fastModel();
    const web = (plugins || []).some((p) => p?.id === 'web');
    const res = await cliChat(provider, { messages, tools, onDelta, signal, json, fast, web });
    if (res.usage) record({ provider: provider === 'claude' ? 'claude-code' : 'codex', model: res.model, kind: 'llm', units: (res.usage.prompt_tokens || 0) + (res.usage.completion_tokens || 0), unit: 'tokens', cost_usd: 0, run_id: meta.runId, brand_id: meta.brandId });
    return res;
  }
  const key = config.openrouterKey();
  assertBudget(0); // once today's spend reaches the cap, model calls stop too
  const body = {
    model: model || config.chatModel(),
    messages,
    stream: true,
    usage: { include: true },
  };
  if (tools?.length) body.tools = tools;
  if (json) body.response_format = { type: 'json_object' };
  if (temperature !== undefined) body.temperature = temperature;
  if (maxTokens) body.max_tokens = maxTokens;
  if (plugins) body.plugins = plugins;
  if (reasoning) body.reasoning = reasoning;

  let r;
  for (let attempt = 0; attempt < 3; attempt++) {
    r = await fetch(URL_, {
      method: 'POST', signal,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'X-Title': 'Loopy Studio', 'HTTP-Referer': 'http://localhost' },
      body: JSON.stringify(body),
    });
    if (r.ok) break;
    if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 1500 * (attempt + 1))); continue; }
    break;
  }
  if (!r.ok) {
    const detail = (await r.text()).slice(0, 400);
    if (r.status === 401 || r.status === 403) throw new HttpError(400, 'OpenRouter rejected your API key. Update it in Settings > General (or OPENROUTER_API_KEY in .env.local).');
    if (r.status === 402) throw new HttpError(402, 'Your OpenRouter account is out of credits. Top up at openrouter.ai/settings/credits.');
    throw new Error(`LLM ${r.status}: ${detail}`);
  }

  let content = '';
  const calls = {};
  let usage = null;
  let usedModel = body.model;
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') continue;
      let ev;
      try { ev = JSON.parse(data); } catch { continue; }
      if (ev.error) throw new Error(`LLM error: ${ev.error.message || JSON.stringify(ev.error)}`);
      if (ev.model) usedModel = ev.model;
      if (ev.usage) usage = ev.usage;
      const d = ev.choices?.[0]?.delta;
      if (!d) continue;
      if (d.content) { content += d.content; onDelta?.(d.content); }
      for (const tc of d.tool_calls || []) {
        const k = tc.index ?? 0;
        calls[k] ||= { id: '', name: '', arguments: '' };
        if (tc.id) calls[k].id = tc.id;
        if (tc.function?.name) calls[k].name += tc.function.name;
        if (tc.function?.arguments) calls[k].arguments += tc.function.arguments;
      }
    }
  }
  if (usage) {
    record({ provider: 'openrouter', model: usedModel, kind: 'llm', units: (usage.prompt_tokens || 0) + (usage.completion_tokens || 0), unit: 'tokens', cost_usd: Number(usage.cost || 0), run_id: meta.runId, brand_id: meta.brandId });
  }
  const toolCalls = Object.values(calls).map((c) => ({ ...c, id: c.id || `call_${Math.random().toString(36).slice(2, 10)}` }));
  return { content, toolCalls, usage, model: usedModel };
}

/** One-shot text completion. */
export async function complete(prompt, { system, model, ...rest } = {}) {
  const messages = [];
  if (system) messages.push({ role: 'system', content: system });
  messages.push({ role: 'user', content: prompt });
  return (await chat({ model: model || config.fastModel(), messages, ...rest })).content;
}

/** JSON completion: parses the first JSON object/array in the reply. */
export async function completeJson(prompt, { system, model, images = [], ...rest } = {}) {
  const messages = [];
  messages.push({ role: 'system', content: (system ? system + '\n\n' : '') + 'Reply with valid JSON only. No markdown fences.' });
  if (images.length) {
    messages.push({ role: 'user', content: [{ type: 'text', text: prompt }, ...images.map((u) => ({ type: 'image_url', image_url: { url: u } }))] });
  } else messages.push({ role: 'user', content: prompt });
  const { content } = await chat({ model: model || config.fastModel(), messages, json: !images.length, ...rest });
  return parseJsonLoose(content);
}

export function parseJsonLoose(text) {
  const t = String(text || '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try { return JSON.parse(t); } catch { /* fall through */ }
  const start = t.search(/[[{]/);
  if (start < 0) throw new Error('No JSON in model reply');
  const open = t[start], close = open === '{' ? '}' : ']';
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < t.length; i++) {
    const c = t[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === open) depth++;
    else if (c === close && --depth === 0) return JSON.parse(t.slice(start, i + 1));
  }
  throw new Error('Unterminated JSON in model reply');
}

/** Describe images with a vision model. */
export async function vision(prompt, imageUrls, opts = {}) {
  const { content } = await chat({
    model: opts.model || config.visionModel(),
    messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, ...imageUrls.map((u) => ({ type: 'image_url', image_url: { url: u } }))] }],
    meta: opts.meta,
  });
  return content;
}
