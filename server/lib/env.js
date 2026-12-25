// Loads settings from the process environment, then .env.local in the project root.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// LB_ENV_FILE points at another file (tests use a temp one); it is read from the process environment only.
export const ENV_FILE = process.env.LB_ENV_FILE ? path.resolve(ROOT, process.env.LB_ENV_FILE) : path.join(ROOT, '.env.local');
const LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/;

/** One value from a dotenv line: quotes removed; unquoted values lose a trailing ` # comment`. */
export function parseValue(raw) {
  const v = String(raw ?? '').trim();
  const q = v[0];
  if (q === '"' || q === "'") {
    const end = v.indexOf(q, 1);
    if (end > 0) return v.slice(1, end);
  }
  return v.replace(/(^|\s+)#.*$/, '').trim();
}

export function parseEnv(text) {
  const out = {};
  for (const line of String(text || '').split(/\r?\n/)) {
    if (/^\s*#/.test(line)) continue;
    const m = line.match(LINE);
    if (m) out[m[1]] = parseValue(m[2]);
  }
  return out;
}

function parse(file) {
  try { return parseEnv(fs.readFileSync(file, 'utf8')); } catch { return {}; }
}

// The file holds API keys: only this user may read it, even when it was copied from .env.example.
try { fs.chmodSync(ENV_FILE, 0o600); } catch { /* no file yet */ }
let local = parse(ENV_FILE);
// What the shell set before start. A value saved from Settings replaces the shell's for this process;
// removing the saved value brings the shell's back.
const shellEnv = { ...process.env };

export function env(name, def = '') {
  return process.env[name] || local[name] || def;
}

/** Re-reads the env file, so values saved while running apply without a restart. */
export function reloadEnv() { local = parse(ENV_FILE); }

/**
 * Sets (string) or removes (null) variables in the env file, keeping every other line as it was.
 * The file is written with mode 0600 (it holds API keys). Values are never logged or returned.
 */
export function writeEnvValues(updates) {
  let text = '';
  try { text = fs.readFileSync(ENV_FILE, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const lines = text ? text.replace(/\r?\n$/, '').split(/\r?\n/) : [];
  const fmt = (v) => (/^[A-Za-z0-9._\-:/+=@]+$/.test(v) ? v : JSON.stringify(v));
  for (const [name, value] of Object.entries(updates)) {
    if (!/^[A-Z][A-Z0-9_]*$/.test(name)) throw new Error(`Bad variable name ${name}`);
    let placed = false;
    for (let i = lines.length - 1; i >= 0; i--) {
      const m = !/^\s*#/.test(lines[i]) && lines[i].match(LINE);
      if (!m || m[1] !== name) continue;
      // Keep the first definition's position; drop duplicates so the file has one answer.
      const isFirst = !lines.slice(0, i).some((l) => !/^\s*#/.test(l) && l.match(LINE)?.[1] === name);
      if (isFirst && value != null) { lines[i] = `${name}=${fmt(value)}`; placed = true; } else lines.splice(i, 1);
    }
    if (!placed && value != null) lines.push(`${name}=${fmt(value)}`);
  }
  const tmp = `${ENV_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, lines.length ? lines.join('\n') + '\n' : '', { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, ENV_FILE);
  reloadEnv();
  for (const [name, value] of Object.entries(updates)) {
    if (value != null) { if (name in process.env) process.env[name] = value; }
    else if (shellEnv[name] !== undefined) process.env[name] = shellEnv[name];
    else delete process.env[name];
  }
}

/** Where a variable's current value comes from: 'environment' (shell), 'file' (.env.local) or null. */
export function envSource(name) {
  if (local[name]) return process.env[name] && process.env[name] !== local[name] ? 'environment' : 'file';
  if (process.env[name]) return 'environment';
  return null;
}

export const config = {
  port: Number(env('PORT', '48174')),
  dataDir: path.resolve(ROOT, env('LB_DATA_DIR', 'data')),
  openrouterKey: () => env('OPENROUTER_API_KEY'),
  kieKey: () => env('KIE_API_KEY'),
  revanaKey: () => env('REVANA_API_KEY'),
  // Which service makes images, video and voice: auto (Revana if its key is set, else KIE), kie or revana.
  mediaProvider: () => env('LB_MEDIA_PROVIDER', 'auto'),
  chatModel: () => env('LB_CHAT_MODEL', 'anthropic/claude-sonnet-5.5'),
  fastModel: () => env('LB_FAST_MODEL', 'google/gemini-3.8-flash'),
  visionModel: () => env('LB_VISION_MODEL', 'google/gemini-3.8-flash'),
  // Which model service runs chat, planning and copy: auto (first one ready: Claude Code, Codex, OpenRouter),
  // claude (the user's own Claude Code login), codex (the user's own Codex / ChatGPT login) or openrouter (API key).
  aiProvider: () => env('LB_AI_PROVIDER', 'auto'),
  claudeBin: () => env('LB_CLAUDE_BIN'),
  codexBin: () => env('LB_CODEX_BIN'),
  // Opus writes clearly better ads than Sonnet from the same guide. Sonnet steps in when Opus is busy or not on the plan.
  claudeModel: () => env('LB_CLAUDE_MODEL', 'opus'),
  claudeFastModel: () => env('LB_CLAUDE_FAST_MODEL', 'haiku'),
  codexModel: () => env('LB_CODEX_MODEL'),
  // Hard ceiling on provider spend per day in USD (estimated). Jobs that would exceed it are refused.
  // A value that is not a number ("$20") falls back to the default instead of switching the ceiling off.
  dailyBudgetUsd: () => { const n = Number(env('LB_DAILY_BUDGET_USD', '10')); return Number.isFinite(n) && n >= 0 ? n : 10; },
};
