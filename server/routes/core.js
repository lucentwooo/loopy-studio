// Brands, settings, catalog, global event stream, usage, search.
import { db, id, now, insert, update, row, rows } from '../lib/db.js';
import { HttpError, sse } from '../lib/http.js';
import { bus } from '../lib/bus.js';
import { catalog } from '../lib/jobs.js';
import { summary, spentToday } from '../lib/usage.js';
import { config } from '../lib/env.js';
import { credits } from '../lib/kie.js';
import { mediaBackend } from '../providers/_kieutil.js';
import { aiProvider } from '../lib/llm.js';
import { pickerTools } from '../agent/registry.js';
import { deleteBrand } from '../lib/brand-delete.js';
import { startResearch, getResearch } from '../lib/brand-research.js';

const BRAND_JSON = ['colors', 'rules'];
export const getBrandRow = (bid) => row(db.prepare('SELECT * FROM brands WHERE id=?').get(bid), BRAND_JSON);

export function getSetting(key, def = null) {
  const r = db.prepare('SELECT value FROM settings WHERE key=?').get(key);
  if (!r) return def;
  try { return JSON.parse(r.value); } catch { return r.value; }
}
export function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(value));
}

export default (r) => {
  r.get('/api/health', async () => ({ ok: true, time: now(), keys: { ai: !!(await aiProvider()), openrouter: !!config.openrouterKey(), kie: !!config.kieKey(), revana: !!config.revanaKey(), media: !!mediaBackend() } }));

  r.get('/api/brands', () => rows(db.prepare('SELECT * FROM brands ORDER BY created_at').all(), BRAND_JSON));
  r.get('/api/brands/:id', ({ params }) => getBrandRow(params.id) || (() => { throw new HttpError(404, 'Brand not found'); })());
  r.post('/api/brands', async ({ json }) => {
    const b = await json();
    if (!b.name) throw new HttpError(400, 'name is required');
    const brand = { id: id('b_'), name: b.name, website: b.website || null, description: b.description || null, voice: b.voice || null, audience: b.audience || null, colors: b.colors || [], rules: b.rules || [], logo_url: b.logo_url || null, created_at: now() };
    insert('brands', brand);
    // Research runs in the background: site pages, up to 8 products, web searches. GET /api/brands/:id/research shows it.
    if (brand.website) startResearch(brand.id);
    return getBrandRow(brand.id);
  });
  r.patch('/api/brands/:id', async ({ params, json }) => {
    const b = await json();
    const allowed = ['name', 'website', 'description', 'voice', 'audience', 'colors', 'rules', 'logo_url', 'skills_dir'];
    const before = getBrandRow(params.id);
    update('brands', params.id, Object.fromEntries(Object.entries(b).filter(([k]) => allowed.includes(k))));
    // A website added to a brand that has never been researched starts research, as adding the brand would.
    if (before && b.website && b.website !== before.website && !getResearch(params.id)) startResearch(params.id);
    return getBrandRow(params.id);
  });
  r.delete('/api/brands/:id', ({ params }) => { deleteBrand(params.id); return { ok: true }; });

  r.get('/api/settings', () => Object.fromEntries(db.prepare('SELECT key, value FROM settings').all().map((s) => [s.key, (() => { try { return JSON.parse(s.value); } catch { return s.value; } })()])));
  r.put('/api/settings/:key', async ({ params, json }) => { const b = await json(); setSetting(params.key, b.value); return { ok: true }; });

  r.get('/api/catalog', () => ({ image: catalog('image'), video: catalog('video'), tts: catalog('tts'), tools: pickerTools(), chatModel: config.chatModel() }));

  // One SSE stream for all live updates (jobs, assets, chats). Clients filter by brand.
  r.get('/api/events', ({ req, res }) => {
    const s = sse(req, res);
    const on = (type) => (data) => s.send(type, data);
    const handlers = { job: on('job'), asset: on('asset'), chat: on('chat'), page: on('page'), notify: on('notify') };
    for (const [k, h] of Object.entries(handlers)) bus.on(k, h);
    req.on('close', () => { for (const [k, h] of Object.entries(handlers)) bus.off(k, h); });
  });

  r.get('/api/usage', async ({ query }) => {
    const days = Number(query.days || 31);
    let kie = null;
    if (config.kieKey()) { try { kie = await credits(); } catch { /* offline or bad key */ } }
    return { ...summary(days), spentToday: spentToday(), dailyBudgetUsd: config.dailyBudgetUsd(), kieCredits: kie };
  });

  // ⌘K search across chats, products, assets, pages, snippets.
  r.get('/api/search', ({ query, brandId, allBrands }) => {
    const q = `%${(query.q || '').trim()}%`;
    if (q === '%%') return { chats: [], products: [], assets: [], pages: [], snippets: [] };
    // All Brands searches every brand: `? = 1` short-circuits the brand filter.
    const b = brandId || '';
    const all = allBrands ? 1 : 0;
    return {
      chats: db.prepare('SELECT id, title, brand_id, updated_at FROM chats WHERE (brand_id=? OR brand_id IS NULL OR ?=1) AND (title LIKE ? OR id IN (SELECT chat_id FROM messages WHERE content LIKE ?)) ORDER BY updated_at DESC LIMIT 8').all(b, all, q, q),
      products: db.prepare('SELECT id, name, brand_id, hero_asset_id FROM products WHERE (brand_id=? OR ?=1) AND (name LIKE ? OR description LIKE ?) LIMIT 5').all(b, all, q, q),
      assets: db.prepare("SELECT id, kind, title, brand_id, path FROM assets WHERE (brand_id=? OR ?=1) AND role='generated' AND (title LIKE ? OR prompt LIKE ?) ORDER BY created_at DESC LIMIT 8").all(b, all, q, q).map((a) => ({ ...a, url: `/media/${a.path}` })),
      pages: db.prepare('SELECT id, title, brand_id, kind FROM pages WHERE (brand_id=? OR ?=1) AND title LIKE ? LIMIT 5').all(b, all, q),
      snippets: db.prepare('SELECT id, title, body FROM snippets WHERE (brand_id=? OR brand_id IS NULL OR ?=1) AND (title LIKE ? OR body LIKE ?) LIMIT 5').all(b, all, q, q),
    };
  });
};
