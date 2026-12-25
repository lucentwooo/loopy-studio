// Connectors: credentials for Meta and Shopify, stored locally in the connectors table and checked against each API
// before they are saved. Values are never logged and GET returns them masked.
import { db, now, row } from '../lib/db.js';
import { HttpError } from '../lib/http.js';
import { verifyMeta } from '../lib/meta.js';
import { safeFetch, readJsonBody } from '../lib/net.js';

const tokenField = (label = 'API token', placeholder = '') => ({ key: 'token', label, secret: true, placeholder });

// Connector catalog, in display order.
export const PROVIDERS = [
  { id: 'meta', name: 'Meta', category: 'Ads', top: true,
    description: 'Loopy studies your ads and their results to make better ones',
    help: 'Create a long-lived user or system-user access token with ads_read and ads_management in Meta Business Settings, then paste it with your ad account id.',
    fields: [tokenField('Access token', 'EAAB…'), { key: 'ad_account_id', label: 'Ad account id', placeholder: 'act_1234567890' }, { key: 'page_id', label: 'Facebook Page id (for launching ads)', placeholder: 'Optional', optional: true }, { key: 'instagram_actor_id', label: 'Instagram account id', placeholder: 'Optional', optional: true }] },
  { id: 'shopify', name: 'Shopify', category: 'Store',
    help: 'In Shopify admin: Settings → Apps → Develop apps → create an app with read_products and read_orders, install it, and copy the Admin API access token.',
    fields: [{ key: 'domain', label: 'Store domain', placeholder: 'your-store.myshopify.com' }, tokenField('Admin API access token', 'shpat_…')], description: 'Sync products, prices and orders.' },
];

const providerOf = (pid) => PROVIDERS.find((p) => p.id === pid);

const mask = (v) => (v ? `••••${String(v).slice(-4)}` : '');

/** Raw config for server-side use (tokens included). Never send this to the browser. */
export function getConnectorConfig(cid) {
  const c = row(db.prepare('SELECT * FROM connectors WHERE id=?').get(cid), ['config']);
  return c && c.status === 'connected' ? c.config || {} : null;
}

const rawConfig = (cid) => row(db.prepare('SELECT * FROM connectors WHERE id=?').get(cid), ['config'])?.config || {};

function present(p, c) {
  const cfg = c?.config || {};
  const fields = p.fields || [];
  const masked = {};
  for (const f of fields) if (cfg[f.key]) masked[f.key] = f.secret ? mask(cfg[f.key]) : cfg[f.key];
  return {
    id: p.id, name: p.name, category: p.category, description: p.description, help: p.help || null, top: !!p.top,
    fields, status: c?.status || 'disconnected', connected: c?.status === 'connected',
    values: masked, account: cfg.account || null, error: cfg.error || null, updated_at: c?.updated_at || null,
  };
}

export function listConnectors() {
  const stored = new Map(db.prepare('SELECT * FROM connectors').all().map((c) => [c.id, row(c, ['config'])]));
  return PROVIDERS.map((p) => present(p, stored.get(p.id)));
}

async function verifyShopify({ domain, token }) {
  const host = String(domain || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!/^[a-z0-9][a-z0-9-.]*\.[a-z]{2,}$/i.test(host)) throw new HttpError(400, 'Enter the store domain, like your-store.myshopify.com');
  const r = await safeFetch(`https://${host}/admin/api/2024-10/shop.json`, { headers: { 'X-Shopify-Access-Token': token, Accept: 'application/json' }, timeoutMs: 15000 }).catch((e) => { throw new HttpError(502, `Could not reach ${host}: ${e.message}`); });
  if (r.status === 401 || r.status === 403) throw new HttpError(400, 'Shopify rejected the token (check the Admin API access token and scopes)');
  if (!r.ok) throw new HttpError(400, `Shopify returned ${r.status}`);
  const j = await readJsonBody(r);
  return { domain: host, account: { name: j.shop?.name, domain: j.shop?.myshopify_domain || host, currency: j.shop?.currency } };
}

function save(cid, config) {
  db.prepare('INSERT INTO connectors (id, config, status, updated_at) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET config=excluded.config, status=excluded.status, updated_at=excluded.updated_at')
    .run(cid, JSON.stringify(config), 'connected', now());
}

export default (r) => {
  r.get('/api/connectors', () => listConnectors());

  r.get('/api/connectors/:id', ({ params }) => listConnectors().find((c) => c.id === params.id) || (() => { throw new HttpError(404, 'Unknown connector'); })());

  // Connect / update. Secret fields left as their masked value keep the stored secret.
  r.post('/api/connectors/:id', async ({ params, json }) => {
    const p = providerOf(params.id);
    if (!p) throw new HttpError(404, 'Unknown connector');
    const b = await json();
    const prev = rawConfig(p.id);
    const cfg = {};
    for (const f of p.fields) {
      let v = b[f.key];
      if (typeof v === 'string') v = v.trim();
      if (f.secret && (v === undefined || String(v).startsWith('••••'))) v = prev[f.key];
      if (!v && !f.optional) throw new HttpError(400, `${f.label} is required`);
      if (v) cfg[f.key] = v;
    }
    if (p.id === 'meta') {
      const res = await verifyMeta({ token: cfg.token, adAccountId: cfg.ad_account_id });
      Object.assign(cfg, { ad_account_id: res.adAccountId, account: res.account });
    } else {
      Object.assign(cfg, await verifyShopify(cfg));
    }
    cfg.verified_at = now();
    save(p.id, cfg);
    return present(p, row(db.prepare('SELECT * FROM connectors WHERE id=?').get(p.id), ['config']));
  });

  r.delete('/api/connectors/:id', ({ params }) => {
    db.prepare("UPDATE connectors SET status='disconnected', config=NULL, updated_at=? WHERE id=?").run(now(), params.id);
    return { ok: true };
  });
};
