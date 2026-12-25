// Extra product endpoints: shared flag, "Improve this image" (packshot job), review import (paste/CSV),
// review themes (what customers repeat / complain about), insights cache.
import { db, id as newId, now, insert, update, row } from '../lib/db.js';
import { HttpError } from '../lib/http.js';
import { bus } from '../lib/bus.js';
import { safeFetch, readText, readJsonBody } from '../lib/net.js';
import { completeJson } from '../lib/llm.js';
import { getAsset, updateAsset } from '../lib/storage.js';
import { submitJob, listJobs } from '../lib/jobs.js';
import { getProduct } from '../agent/context.js';
import { importProduct } from './products.js';
import { getConnectorConfig } from './connectors.js';

export const MIN_REVIEWS_FOR_THEMES = 8;
const insightsOf = (pid) => row(db.prepare('SELECT review_insights FROM products WHERE id=?').get(pid), ['review_insights'])?.review_insights || {};
const mustProduct = (pid) => { const p = getProduct(pid); if (!p) throw new HttpError(404, 'Product not found'); return p; };

// Finished "improve" jobs become product images (works across restarts because the worker re-emits on finish).
bus.on('job', (job) => {
  const pid = job?.input?.meta?.improve_product_id;
  if (!pid || job.status !== 'succeeded') return;
  for (const aid of job.output?.asset_ids || []) {
    const a = getAsset(aid);
    if (a && a.role !== 'product') updateAsset(aid, { role: 'product', product_id: pid });
  }
  bus.emit('notify', { type: 'product', id: pid, message: 'Improved image added to the product' });
});

const RATIOS = [['1:1', 1], ['4:5', 0.8], ['3:4', 0.75], ['2:3', 0.667], ['9:16', 0.5625], ['5:4', 1.25], ['4:3', 1.333], ['3:2', 1.5], ['16:9', 1.778]];
const nearestRatio = (w, h) => (w && h ? RATIOS.reduce((best, r) => (Math.abs(r[1] - w / h) < Math.abs(best[1] - w / h) ? r : best))[0] : '1:1');

export const IMPROVE_PROMPT = (name) => `Clean studio packshot of the product in the reference image${name ? ` (${name})` : ''}. Keep the product exactly identical: same shape, label, colours, lettering, logo and proportions; never redraw, re-letter or change the packaging. Place it centred on a seamless white to light grey background with soft, even studio lighting and a gentle natural shadow under it. Sharp focus, true colours, no props, no extra text, no hands.`;

// --- review parsing ---
function parseCsv(text) {
  const out = [];
  let rowv = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { rowv.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; rowv.push(cell); out.push(rowv); rowv = []; cell = ''; }
    else cell += c;
  }
  if (cell || rowv.length) { rowv.push(cell); out.push(rowv); }
  return out.filter((r) => r.some((x) => x.trim()));
}
export function parseReviews({ text, csv, source }) {
  const list = [];
  if (csv) {
    const rs = parseCsv(String(csv));
    if (!rs.length) return list;
    const head = rs[0].map((h) => h.trim().toLowerCase());
    const ti = head.findIndex((h) => /^(text|review|review text|body|content|comment|review_body)$/.test(h));
    const ri = head.findIndex((h) => /^(rating|stars|score|star rating)$/.test(h));
    const si = head.findIndex((h) => /^(source|platform|id)$/.test(h));
    if (ti < 0) throw new HttpError(400, 'The CSV needs a "text" (or "review") column');
    for (const r of rs.slice(1)) {
      const t = (r[ti] || '').trim();
      if (!t) continue;
      const n = ri >= 0 ? Number(String(r[ri]).replace(/[^\d.]/g, '')) : NaN;
      list.push({ text: t, rating: n >= 1 && n <= 5 ? Math.round(n) : null, source: (si >= 0 && r[si]?.trim()) || source || 'csv' });
    }
    return list;
  }
  for (const raw of String(text || '').split(/\r?\n/)) {
    const l = raw.trim();
    if (!l) continue;
    // Optional rating prefix: "5 | text", "4★ text", "3 stars - text".
    const m = l.match(/^([1-5])\s*(?:★|stars?)?\s*[|\-:,\t]\s*(.+)$/i) || l.match(/^([1-5])\s*★\s*(.+)$/);
    list.push(m ? { text: m[2].trim(), rating: Number(m[1]), source: source || 'manual' } : { text: l, rating: null, source: source || 'manual' });
  }
  return list;
}

const norm = (s) => String(s || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();

/** LLM themes with verified verbatim quotes. kind: repeat (all reviews) | complain (3 stars or lower). */
export async function reviewThemes(pid, kind) {
  const p = mustProduct(pid);
  const all = (p.reviews || []).filter((r) => r?.text);
  const pool = kind === 'complain' ? all.filter((r) => r.rating && r.rating <= 3) : all;
  let result;
  if (kind === 'repeat' && all.length < MIN_REVIEWS_FOR_THEMES) {
    result = { themes: [], n: all.length, message: `Themes show up once ${MIN_REVIEWS_FOR_THEMES} customers have written reviews.` };
  } else if (kind === 'complain' && !pool.length) {
    result = { themes: [], n: 0, message: 'No reviews at 3 stars or lower yet.' };
  } else {
    const sample = pool.slice(0, 300);
    const out = await completeJson(`${kind === 'complain' ? 'These are the low-star (3 stars or lower) customer reviews of a product. Find what customers complain about.' : 'These are customer reviews of a product. Find what customers say again and again.'}

Return JSON: {"themes": [{"theme": short plain label (2-5 words), "summary": one plain sentence in the customers' words, "review_ids": [numbers of the reviews that say it], "quote": a short phrase copied EXACTLY, character for character, from one of those reviews}]}
Up to ${kind === 'complain' ? 5 : 6} themes, biggest first. Only themes at least ${kind === 'complain' ? 1 : 2} reviews share. Never invent or reword quotes. No em or en dashes.

Product: ${p.name}
Reviews:
${sample.map((r, i) => `[${i + 1}]${r.rating ? ` (${r.rating}★)` : ''} ${r.text.replace(/\s+/g, ' ').slice(0, 600)}`).join('\n')}`, { maxTokens: 8000 });
    const themes = (out.themes || []).map((t) => {
      const ids = [...new Set((t.review_ids || []).map(Number).filter((n) => n >= 1 && n <= sample.length))];
      const q = norm(t.quote);
      const src = q ? ids.map((n) => sample[n - 1]).find((r) => norm(r.text).includes(q)) || sample.find((r) => norm(r.text).includes(q)) : null;
      return { theme: t.theme, summary: t.summary, count: ids.length, quote: src ? t.quote : null, quote_source: src?.source || null };
    }).filter((t) => t.theme && t.count > 0).sort((a, b) => b.count - a.count);
    result = { themes, n: sample.length };
  }
  const ins = insightsOf(pid);
  ins[kind] = { ...result, at: now() };
  update('products', pid, { review_insights: ins });
  return ins[kind];
}

// ---- Discovered products: the store's catalog (Shopify /products.json) minus what is already imported.
const discoverCache = new Map(); // origin -> { at, items }
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';
export const handleFromUrl = (u) => { try { return (new URL(u).pathname.match(/\/products\/([^/?#]+)/) || [])[1] || null; } catch { return null; } };

/** Store origins for a brand: its website, then the origins of products already imported from links. */
export function storeOrigins(brandId) {
  const out = new Set();
  const b = brandId ? db.prepare('SELECT website FROM brands WHERE id=?').get(brandId) : null;
  const add = (u) => { try { if (u) out.add(new URL(/^https?:\/\//.test(u) ? u : `https://${u}`).origin); } catch { /* skip */ } };
  add(b?.website);
  for (const p of db.prepare('SELECT url FROM products WHERE brand_id=? AND url IS NOT NULL').all(brandId || '')) add(p.url);
  return [...out];
}

export function dismissedHandles(brandId) {
  try { return JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').get(`discover_dismissed:${brandId}`)?.value || '[]'); } catch { return []; }
}

/** The store's public catalogue (Shopify /products.json), cached for 10 minutes. { items, limited }. */
export async function fetchCatalog(origin) {
  const hit = discoverCache.get(origin);
  if (hit && Date.now() - hit.at < 10 * 60e3) return { items: hit.items, limited: false };
  const items = [];
  for (let page = 1; page <= 4; page++) {
    const res = await safeFetch(`${origin}/products.json?limit=250&page=${page}`, { headers: { 'User-Agent': UA, Accept: 'application/json' }, timeoutMs: 15000 }).catch(() => null);
    // Rate limited: report it and do not cache the empty result.
    if (res?.status === 429 && !items.length) return { items, limited: true };
    if (!res?.ok) break;
    const j = await readText(res, 30 * 1024 * 1024).then(JSON.parse).catch(() => null);
    const list = j?.products || [];
    for (const p of list) {
      const img = p.images?.[0]?.src || null;
      items.push({ handle: p.handle, title: p.title, url: `${origin}/products/${p.handle}`, image: img, price: p.variants?.[0]?.price || null, type: p.product_type || null });
    }
    if (list.length < 250) break;
  }
  discoverCache.set(origin, { at: Date.now(), items });
  return { items, limited: false };
}

/**
 * Adds an 'importing' product row for each link the brand does not have yet (matched by URL and product handle).
 * Returns the new product ids; the caller runs importProduct on each. names: optional { url: title }; limit: most rows to add.
 */
export function createImportRows(brandId, urls, names = {}, limit = Infinity) {
  const existing = db.prepare('SELECT url FROM products WHERE brand_id=? AND url IS NOT NULL').all(brandId).map((p) => p.url);
  const have = new Set(existing.map(handleFromUrl).filter(Boolean));
  const haveUrl = new Set(existing);
  const created = [];
  for (const url of urls) {
    if (created.length >= limit) break;
    const h = handleFromUrl(url);
    if ((h && have.has(h)) || haveUrl.has(url)) continue;
    const name = (names && names[url]) || (h ? h.replace(/-/g, ' ') : 'New product');
    const p = { id: newId('p_'), brand_id: brandId, name, handle: name.replace(/[^A-Za-z0-9]+/g, '').slice(0, 30) || 'product', url, facts: [], benefits: [], variants: [], reviews: [], status: 'importing', created_at: now(), updated_at: now() };
    insert('products', p);
    created.push(p.id);
    haveUrl.add(url);
    if (h) have.add(h);
  }
  return created;
}

// Imports run a few at a time so "Import All" does not fire dozens of page reads at once.
const importQueue = [];
let importing = 0;
function pumpImports() {
  while (importing < 3 && importQueue.length) {
    const pid = importQueue.shift();
    importing++;
    importProduct(pid).finally(() => { importing--; pumpImports(); });
  }
}

// ---- Sales from Shopify (only when the Shopify connector is connected). Cached for 5 minutes.
const salesCache = new Map();
async function shopifyOrders(cfg, days) {
  const key = `${cfg.domain}:${days}`;
  const hit = salesCache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60e3) return hit.orders;
  const since = new Date(Date.now() - days * 864e5).toISOString();
  let url = `https://${cfg.domain}/admin/api/2024-10/orders.json?status=any&limit=250&created_at_min=${encodeURIComponent(since)}&fields=id,created_at,currency,total_price,financial_status,line_items,refunds`;
  const orders = [];
  for (let page = 0; url && page < 20; page++) {
    const res = await safeFetch(url, { headers: { 'X-Shopify-Access-Token': cfg.token, Accept: 'application/json' }, timeoutMs: 20000 });
    if (!res.ok) throw new HttpError(502, `Shopify returned ${res.status} for orders (the app needs read_orders)`);
    orders.push(...((await readJsonBody(res)).orders || []));
    const next = /<([^>]+)>;\s*rel="next"/.exec(res.headers.get('link') || '');
    url = next && new URL(next[1]).hostname === cfg.domain ? next[1] : null; // the token only ever goes to the store
  }
  salesCache.set(key, { at: Date.now(), orders });
  return orders;
}
const lineMatches = (li, name) => { const a = String(li.title || '').toLowerCase(); const b = String(name || '').toLowerCase(); return !!a && !!b && (a === b || a.includes(b) || b.includes(a)); };

export default (r) => {
  // Revenue, orders and refunds for the store or one product. { connected:false } when Shopify is not connected.
  r.get('/api/products/sales', async ({ query, brandId }) => {
    const cfg = getConnectorConfig('shopify');
    if (!cfg?.token || !cfg?.domain) return { connected: false };
    const days = Math.min(Math.max(Number(query.days) || 30, 1), 365);
    const orders = await shopifyOrders(cfg, days);
    const currency = orders[0]?.currency || cfg.account?.currency || null;
    const refundOf = (o, match) => (o.refunds || []).reduce((t, rf) => t + (rf.refund_line_items || []).filter((x) => !match || match(x.line_item || {})).reduce((u, x) => u + Number(x.subtotal || 0), 0), 0);
    if (query.product_id) {
      const p = getProduct(query.product_id);
      if (!p) throw new HttpError(404, 'Product not found');
      const m = (li) => lineMatches(li, p.name);
      let revenue = 0, count = 0, refunds = 0;
      for (const o of orders) {
        const lis = (o.line_items || []).filter(m);
        if (!lis.length) continue;
        count++;
        revenue += lis.reduce((t, li) => t + Number(li.price || 0) * Number(li.quantity || 0), 0);
        refunds += refundOf(o, m);
      }
      return { connected: true, days, currency, revenue, orders: count, refunds };
    }
    const revenue = orders.reduce((t, o) => t + Number(o.total_price || 0), 0);
    const refunds = orders.reduce((t, o) => t + refundOf(o), 0);
    const byTitle = new Map();
    for (const o of orders) for (const li of o.line_items || []) {
      const k = li.title || 'Untitled';
      const cur = byTitle.get(k) || { title: k, revenue: 0, units: 0 };
      cur.revenue += Number(li.price || 0) * Number(li.quantity || 0); cur.units += Number(li.quantity || 0);
      byTitle.set(k, cur);
    }
    const products = brandId ? db.prepare('SELECT id, name FROM products WHERE brand_id=?').all(brandId) : [];
    const top = [...byTitle.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5).map((t) => ({ ...t, product_id: products.find((p) => lineMatches({ title: t.title }, p.name))?.id || null }));
    return { connected: true, days, currency, revenue, orders: orders.length, refunds, top };
  });

  r.get('/api/products/discover', async ({ brandId }) => {
    if (!brandId) return { origin: null, items: [], reason: 'Pick a brand first.' };
    const origins = storeOrigins(brandId);
    if (!origins.length) return { origin: null, items: [], reason: 'Add your store website in Settings → Brands, or add one product from a link, to see the rest of your catalog.' };
    const have = new Set(db.prepare('SELECT url FROM products WHERE brand_id=? AND url IS NOT NULL').all(brandId).map((p) => handleFromUrl(p.url)).filter(Boolean));
    const dismissed = new Set(dismissedHandles(brandId));
    let limited = false;
    for (const origin of origins) {
      const res = await fetchCatalog(origin);
      limited ||= res.limited;
      if (res.items.length) return { origin, items: res.items.filter((i) => !have.has(i.handle) && !dismissed.has(i.handle)), total: res.items.length };
    }
    return { origin: origins[0], items: [], reason: limited ? 'Your store is rate limiting catalog requests. Try again in a minute.' : 'No public product catalog found on your store (only Shopify stores expose one).' };
  });

  r.post('/api/products/discover/dismiss', async ({ json, brandId }) => {
    const b = await json();
    const key = `discover_dismissed:${brandId}`;
    const cur = dismissedHandles(brandId);
    const next = [...new Set([...cur, ...(b.handles || []).map(String)])];
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(next));
    return { ok: true, dismissed: next.length };
  });

  // Import several product links at once (from Discovered products). Each is read and extracted like a single add.
  r.post('/api/products/import-many', async ({ json, brandId }) => {
    if (!brandId) throw new HttpError(400, 'Pick a brand first');
    const b = await json();
    const urls = [...new Set((b.urls || []).map(String).filter((u) => /^https?:\/\//.test(u)))].slice(0, 100);
    if (!urls.length) throw new HttpError(400, 'No product links to import');
    const created = createImportRows(brandId, urls, b.names);
    importQueue.push(...created);
    pumpImports();
    return { queued: created.length, ids: created };
  });

  r.get('/api/products/:id/insights', ({ params }) => {
    mustProduct(params.id);
    const pending = listJobs("kind='image' AND status IN ('queued','running') AND json_extract(input,'$.meta.improve_product_id')=?", params.id);
    const failed = listJobs("kind='image' AND status='failed' AND json_extract(input,'$.meta.improve_product_id')=? AND updated_at > ?", params.id, new Date(Date.now() - 3600e3).toISOString());
    return { review_insights: insightsOf(params.id), pending_improvements: pending, failed_improvements: failed };
  });

  r.patch('/api/products/:id/shared', async ({ params, json }) => {
    const b = await json();
    mustProduct(params.id);
    update('products', params.id, { shared: b.shared ? 1 : 0, updated_at: now() });
    return { ok: true, shared: !!b.shared };
  });

  // Improve this image: a studio packshot job; the result is added as a product image.
  r.post('/api/products/:id/improve-image', async ({ params, json, brandId }) => {
    const p = mustProduct(params.id);
    const b = await json();
    const a = getAsset(b.asset_id || p.hero_asset_id);
    if (!a || a.kind !== 'image') throw new HttpError(400, 'Pick an image first');
    const model = b.model || 'nano-banana-pro';
    const job = await submitJob({
      kind: 'image', model, brand_id: brandId || p.brand_id,
      idempotency_key: b.idempotency_key || null,
      input: {
        prompt: b.prompt || IMPROVE_PROMPT(p.name), aspect_ratio: nearestRatio(a.width, a.height), resolution: b.resolution || '2K',
        reference_ids: [a.id], product_id: p.id, parent_id: a.id, title: `${p.name} packshot`,
        meta: { improve_product_id: p.id, improved_from: a.id, source: 'improve-image' },
      },
    });
    return job;
  });

  // Reviews: paste (one per line, optional "5 | text") or CSV with text/rating columns.
  r.post('/api/products/:id/reviews/import', async ({ params, json }) => {
    const p = mustProduct(params.id);
    const b = await json();
    const incoming = parseReviews(b);
    if (!incoming.length) throw new HttpError(400, 'No reviews found. Put one review per line, or a CSV with a text column.');
    const existing = b.mode === 'replace' ? [] : (p.reviews || []);
    const seen = new Set(existing.map((x) => norm(x.text)));
    const added = incoming.filter((x) => { const k = norm(x.text); if (seen.has(k)) return false; seen.add(k); return true; });
    update('products', params.id, { reviews: [...existing, ...added], updated_at: now() });
    return { added: added.length, skipped: incoming.length - added.length, total: existing.length + added.length };
  });

  r.post('/api/products/:id/reviews/themes', async ({ params, json }) => {
    const b = await json();
    return reviewThemes(params.id, b.kind === 'complain' ? 'complain' : 'repeat');
  });
};
