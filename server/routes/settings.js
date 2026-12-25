// Settings pages: general (models, budgets), usage by month, API keys for /api/v1 + MCP, archive, memory scope.
import crypto from 'node:crypto';
import { db, id, now, insert, update, rows } from '../lib/db.js';
import { HttpError } from '../lib/http.js';
import { config, ENV_FILE, writeEnvValues, envSource } from '../lib/env.js';
import { withUrl } from '../lib/storage.js';
import { credits } from '../lib/kie.js';
import { balance as revanaBalance } from '../lib/revana.js';
import { mediaBackend } from '../providers/_kieutil.js';
import { spentToday } from '../lib/usage.js';
import { getSetting, setSetting } from './core.js';
import { aiAvailability, aiProvider } from '../lib/llm.js';
import { cliStatus } from '../lib/llm-cli.js';

// Model and budget overrides saved in Settings → General take effect through process.env, which env() reads first.
const ENV_KEYS = { chat_model: 'LB_CHAT_MODEL', fast_model: 'LB_FAST_MODEL', daily_budget_usd: 'LB_DAILY_BUDGET_USD', ai_provider: 'LB_AI_PROVIDER', media_provider: 'LB_MEDIA_PROVIDER' };
const original = Object.fromEntries(Object.values(ENV_KEYS).map((k) => [k, process.env[k]]));
function applyOverrides() {
  const g = getSetting('general', {}) || {};
  for (const [k, envName] of Object.entries(ENV_KEYS)) {
    if (g[k] !== undefined && g[k] !== null && g[k] !== '') process.env[envName] = String(g[k]);
    else if (original[envName] === undefined) delete process.env[envName];
    else process.env[envName] = original[envName];
  }
}
try { applyOverrides(); } catch { /* settings table not ready */ }

// Provider keys saved from Settings → General go to .env.local (mode 0600). Values are write-only: no endpoint returns them.
const PROVIDER_KEYS = { openrouter: 'OPENROUTER_API_KEY', kie: 'KIE_API_KEY', revana: 'REVANA_API_KEY' };
const KEY_NAME = { openrouter: 'an OpenRouter', kie: 'a KIE', revana: 'a Revana' };
/**
 * What the app can use: `ai` is true when any chat service (Claude Code, Codex or an OpenRouter key) is ready,
 * `media` when the chosen image/video/voice service (Revana or KIE) has its key.
 */
export async function keysPresent() {
  return { ai: !!(await aiProvider()), openrouter: !!config.openrouterKey(), kie: !!config.kieKey(), revana: !!config.revanaKey(), media: !!mediaBackend() };
}
/** Status of each chat service, for Settings. Booleans only: no account details. */
export async function aiStatus({ fresh = false } = {}) {
  const st = await cliStatus({ fresh });
  return {
    preference: config.aiProvider(), active: await aiProvider(),
    services: { claude: st.claude, codex: st.codex, openrouter: { installed: true, signedIn: !!config.openrouterKey() } },
  };
}
const keyStatus = () => Object.fromEntries(Object.entries(PROVIDER_KEYS).map(([k, name]) => [k, { present: !!envSource(name), source: envSource(name) }]));

export const monthlyBudget = () => Number(getSetting('monthly_budget_usd', 100)) || 100;

export const hashKey = (k) => crypto.createHash('sha256').update(k).digest('hex');
/** Returns the key row for a presented bearer key (not revoked) and stamps last use. */
export function checkApiKey(key) {
  if (!key) return null;
  const r = db.prepare('SELECT * FROM api_keys WHERE hash=? AND revoked_at IS NULL').get(hashKey(key));
  if (r) db.prepare('UPDATE api_keys SET last_used_at=? WHERE id=?').run(now(), r.id);
  return r || null;
}

function monthBounds(month) {
  const m = /^\d{4}-\d{2}$/.test(month || '') ? month : new Date().toISOString().slice(0, 7);
  const [y, mo] = m.split('-').map(Number);
  const start = new Date(y, mo - 1, 1);
  const end = new Date(y, mo, 1);
  return { month: m, start, end, days: Math.round((end - start) / 864e5) };
}

export default (r) => {
  r.get('/api/workspace/general', async () => {
    const g = getSetting('general', {}) || {};
    return {
      chat_model: config.chatModel(), fast_model: config.fastModel(), vision_model: config.visionModel(),
      daily_budget_usd: config.dailyBudgetUsd(), monthly_budget_usd: monthlyBudget(),
      overrides: g, keys: await keysPresent(), ai: await aiStatus(),
      media: { preference: config.mediaProvider(), active: mediaBackend() },
      env_file: ENV_FILE, data_dir: config.dataDir, port: config.port,
    };
  });
  r.put('/api/workspace/general', async ({ json }) => {
    const b = await json();
    const g = { ...(getSetting('general', {}) || {}) };
    for (const k of Object.keys(ENV_KEYS)) {
      if (!(k in b)) continue;
      const v = b[k] === null ? '' : String(b[k]).trim();
      if (k === 'daily_budget_usd' && v && !(Number(v) > 0)) throw new HttpError(400, 'Daily budget must be a positive number');
      if (k === 'ai_provider' && v && !['auto', 'claude', 'codex', 'openrouter'].includes(v)) throw new HttpError(400, 'ai_provider must be auto, claude, codex or openrouter');
      if (k === 'media_provider' && v && !['auto', 'kie', 'revana'].includes(v)) throw new HttpError(400, 'media_provider must be auto, kie or revana');
      if (v) g[k] = k === 'daily_budget_usd' ? Number(v) : v; else delete g[k];
    }
    setSetting('general', g);
    if ('monthly_budget_usd' in b) {
      const n = Number(b.monthly_budget_usd);
      if (!(n > 0)) throw new HttpError(400, 'Monthly budget must be a positive number');
      setSetting('monthly_budget_usd', n);
    }
    applyOverrides();
    return { ok: true };
  });

  r.get('/api/workspace/provider-keys', () => ({ keys: keyStatus() }));
  // Chat services on this computer. ?fresh=1 checks the programs again (after signing in).
  r.get('/api/workspace/ai', ({ query }) => aiStatus({ fresh: query.fresh === '1' }));
  // Body: { openrouter?, kie?, revana?: string | null }. A string saves the key, null or "" removes it,
  // a missing field leaves it alone. Applies at once (no restart). Answers with present/missing only.
  r.put('/api/workspace/provider-keys', async ({ json }) => {
    const b = await json();
    if (!b || typeof b !== 'object' || Array.isArray(b)) throw new HttpError(400, 'Send { openrouter, kie, revana }');
    const updates = {};
    for (const [field, name] of Object.entries(PROVIDER_KEYS)) {
      if (!(field in b)) continue;
      const v = b[field] == null ? '' : b[field];
      if (typeof v !== 'string') throw new HttpError(400, `${field} must be a string`);
      const key = v.trim();
      if (key && (key.length < 8 || key.length > 400 || !/^[\x21-\x7e]+$/.test(key) || /["'#`\\]/.test(key))) {
        throw new HttpError(400, `That does not look like ${KEY_NAME[field]} key. Paste the key on its own, with no spaces or quotes.`);
      }
      updates[name] = key || null;
    }
    if (!Object.keys(updates).length) throw new HttpError(400, 'Nothing to save: send openrouter, kie and/or revana');
    try { writeEnvValues(updates); } catch (e) { throw new HttpError(500, `Could not save to ${ENV_FILE}: ${e.code || 'write failed'}`); }
    return { ok: true, keys: keyStatus() };
  });

  r.get('/api/workspace/usage', async ({ query }) => {
    const { month, start, end, days } = monthBounds(query.month);
    const s = start.toISOString(), e = end.toISOString();
    const total = db.prepare('SELECT COALESCE(SUM(cost_usd),0) t FROM usage WHERE created_at>=? AND created_at<?').get(s, e).t;
    // Group by local calendar day.
    const raw = db.prepare('SELECT created_at, cost_usd, kind FROM usage WHERE created_at>=? AND created_at<?').all(s, e);
    const byDay = {};
    for (const u of raw) {
      const d = new Date(u.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      byDay[key] ||= { day: key, cost: 0, count: 0 };
      byDay[key].cost += u.cost_usd || 0;
      byDay[key].count++;
    }
    const byModel = db.prepare('SELECT provider, model, kind, COUNT(*) n, SUM(units) units, MAX(unit) unit, SUM(cost_usd) cost FROM usage WHERE created_at>=? AND created_at<? GROUP BY provider, model, kind ORDER BY cost DESC').all(s, e);
    const video = db.prepare("SELECT COALESCE(SUM(duration),0) secs, COUNT(*) n FROM assets WHERE kind='video' AND role='generated' AND created_at>=? AND created_at<?").get(s, e);
    let kie = null, revana = null;
    if (config.kieKey()) { try { kie = await credits(); } catch { /* offline or bad key */ } }
    if (config.revanaKey()) { try { revana = (await revanaBalance()).available_usd ?? null; } catch { /* offline or bad key */ } }
    const budget = monthlyBudget();
    return {
      month, days, total, monthly_budget_usd: budget, pct: budget ? Math.round((total / budget) * 1000) / 10 : 0,
      by_day: Object.values(byDay).sort((a, b) => a.day.localeCompare(b.day)), by_model: byModel,
      video_minutes: video.secs / 60, video_count: video.n, kie_credits: kie, revana_balance_usd: revana,
      today: spentToday(), daily_budget_usd: config.dailyBudgetUsd(),
    };
  });

  r.get('/api/workspace/api-keys', () => db.prepare('SELECT id, name, prefix, created_at, last_used_at, revoked_at FROM api_keys ORDER BY created_at DESC').all());
  r.post('/api/workspace/api-keys', async ({ json }) => {
    const b = await json();
    const key = `lb_${crypto.randomBytes(24).toString('base64url')}`;
    const k = { id: id('key_'), name: String(b.name || 'API key').slice(0, 80), prefix: key.slice(0, 9), hash: hashKey(key), created_at: now() };
    insert('api_keys', k);
    return { id: k.id, name: k.name, prefix: k.prefix, created_at: k.created_at, key }; // shown once
  });
  r.delete('/api/workspace/api-keys/:id', ({ params }) => { db.prepare('UPDATE api_keys SET revoked_at=? WHERE id=? AND revoked_at IS NULL').run(now(), params.id); return { ok: true }; });

  r.get('/api/workspace/archive', ({ brandId }) => rows(db.prepare("SELECT * FROM assets WHERE brand_id=? AND COALESCE(json_extract(meta,'$.archived'),0) NOT IN (0, 'false') ORDER BY created_at DESC LIMIT 500").all(brandId), ['meta']).map(withUrl));

  // Memory edit including scope (this brand vs all brands).
  r.patch('/api/workspace/memories/:id', async ({ params, json, brandId }) => {
    const b = await json();
    const m = db.prepare('SELECT * FROM memories WHERE id=?').get(params.id);
    if (!m) throw new HttpError(404, 'Memory not found');
    const fields = {};
    if ('text' in b) { if (!String(b.text).trim()) throw new HttpError(400, 'Memory text is empty'); fields.text = String(b.text).trim(); }
    if ('global' in b) fields.brand_id = b.global ? null : (m.brand_id || brandId);
    update('memories', params.id, fields);
    return db.prepare('SELECT * FROM memories WHERE id=?').get(params.id);
  });
};
