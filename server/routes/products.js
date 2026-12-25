// Products (with URL import), projects, memory.
import { db, id, now, insert, update, row, rows } from '../lib/db.js';
import { needBrand } from '../lib/brand-scope.js';
import { HttpError } from '../lib/http.js';
import { bus } from '../lib/bus.js';
import { completeJson, aiProvider } from '../lib/llm.js';
import { config } from '../lib/env.js';
import { downloadAsset, getAsset } from '../lib/storage.js';
import { fetchPage, htmlToText, meta, images, jsonLd, shopifyProduct } from '../lib/web.js';
import { getProduct } from '../agent/context.js';

const PJ = ['facts', 'benefits', 'variants', 'reviews'];
const withHero = (p) => p && ({ ...p, hero: p.hero_asset_id ? getAsset(p.hero_asset_id) : null });
const handleOf = (name) => name.replace(/[^A-Za-z0-9]+/g, '').slice(0, 30) || 'product';
const mustProduct = (pid) => getProduct(pid) || (() => { throw new HttpError(404, 'Product not found'); })();
/** A product link must be a full http(s) URL. Returns it trimmed, or throws 400. */
function productUrl(v) {
  const s = String(v || '').trim();
  try { const u = new URL(s); if (u.protocol === 'http:' || u.protocol === 'https:') return u.href; } catch { /* fall through */ }
  throw new HttpError(400, 'That product link does not look right. Paste the full address, starting with https://');
}

/** What the page states without a model: Shopify JSON, then JSON-LD Product, then meta tags. Exported for tests. */
export function pageProductData({ shop, ld = [], m = {} }) {
  const p = ld[0] || {};
  const offers = [].concat(p.offers || []).flatMap((o) => (o && o['@type'] === 'AggregateOffer' ? [].concat(o.offers || o) : [o])).filter(Boolean);
  const o = offers[0] || {};
  const ldPrice = o.price ?? o.lowPrice;
  const price = shop?.price != null ? (Number(shop.price) / 100).toFixed(2) : ldPrice != null ? `${o.priceCurrency ? `${o.priceCurrency} ` : ''}${ldPrice}` : null;
  const shopVariants = (shop?.variants || []).map((v) => v.title).filter((t) => t && t !== 'Default Title');
  const ldVariants = offers.map((x) => x.name).filter(Boolean);
  const desc = shop?.description ? htmlToText(shop.description, 2000) : p.description || m.description || null;
  return {
    name: shop?.title || p.name || m.title || null,
    description: desc ? String(desc).replace(/\s+/g, ' ').trim().slice(0, 600) : null,
    price,
    variants: [...new Set(shopVariants.length ? shopVariants : ldVariants)].slice(0, 30),
  };
}

/** Imports a product page: Shopify JSON + JSON-LD + page text → LLM structured extraction. Never invents reviews. */
export async function importProduct(pid) {
  const p = getProduct(pid);
  try {
    const { url, html } = await fetchPage(p.url);
    const m = meta(html);
    const shop = await shopifyProduct(url);
    const ld = jsonLd(html).filter((x) => /Product/i.test(x['@type']));
    const text = htmlToText(html, 40000);
    const basic = pageProductData({ shop, ld, m });
    // Without a model (no key, or the call failed) keep what the page states; benefits, facts and reviews wait.
    let note = null;
    let extracted = {};
    if (!(await aiProvider())) note = 'AI extraction skipped: sign in to Claude Code or Codex, or add an OpenRouter key in Settings > General, then Refresh to add benefits, facts and reviews.';
    else extracted = await completeJson(`Extract the product on this page as JSON for an ad team.

Return: {"name": string, "description": string (2-3 plain sentences), "price": string|null, "benefits": string[] (max 8, from the page), "variants": string[] (flavours/sizes/bundles), "facts": [{"label": string, "value": string, "source": "page"}] (ingredients, servings, guarantees, shipping, claims exactly as stated; max 15), "reviews": [{"text": string, "rating": number|null, "source": "page"}] (ONLY customer reviews quoted word for word on the page; empty if none; max 20), "audience": string|null, "brand_name": string|null}

Never invent anything not on the page.

URL: ${url}
Title: ${m.title}
Meta description: ${m.description}
${shop ? `Shopify data: ${JSON.stringify({ title: shop.title, price: shop.price / 100, variants: shop.variants?.map((v) => v.title), tags: shop.tags, description: htmlToText(shop.description || '', 4000) })}` : ''}
${ld.length ? `JSON-LD: ${JSON.stringify(ld).slice(0, 6000)}` : ''}

Page text:
${text}`, { maxTokens: 4000 }).catch((e) => { note = `AI extraction skipped: ${String(e.message || e).slice(0, 300)}`; return {}; });
    const heroUrl = shop?.featured_image ? new URL(shop.featured_image.replace(/^\/\//, 'https://'), url).href : m.ogImage || images(html, url)[0];
    let hero = null;
    if (heroUrl) {
      try { hero = await downloadAsset(heroUrl, { brand_id: p.brand_id, product_id: pid, role: 'product', title: `${extracted.name || basic.name || p.name} hero` }); } catch { /* skip */ }
    }
    // Extra product images (Shopify gallery).
    for (const img of (shop?.images || []).slice(1, 6)) {
      try { await downloadAsset(new URL(img.replace(/^\/\//, 'https://'), url).href, { brand_id: p.brand_id, product_id: pid, role: 'product', title: extracted.name || basic.name || p.name }); } catch { /* skip */ }
    }
    const name = extracted.name || basic.name || p.name;
    const keep = (a, b) => (Array.isArray(a) && a.length ? a : b);
    update('products', pid, {
      name, handle: handleOf(name), description: extracted.description || basic.description || p.description, price: extracted.price || basic.price || p.price,
      benefits: keep(extracted.benefits, p.benefits || []), variants: keep(extracted.variants, keep(basic.variants, p.variants || [])), facts: keep(extracted.facts, p.facts || []),
      reviews: keep((extracted.reviews || []).filter((r) => r.text && text.includes(r.text.slice(0, 40))), p.reviews || []), // keep only reviews found verbatim
      hero_asset_id: hero?.id || p.hero_asset_id, status: 'ready', error: note, updated_at: now(),
    });
  } catch (e) {
    update('products', pid, { status: 'failed', error: String(e.message).slice(0, 500), updated_at: now() });
  }
  bus.emit('notify', { type: 'product', id: pid });
}

export default (r) => {
  r.get('/api/products', ({ brandId, allBrands }) => rows(allBrands
    ? db.prepare('SELECT * FROM products ORDER BY (hero_asset_id IS NULL), created_at').all()
    : db.prepare('SELECT * FROM products WHERE brand_id=? ORDER BY (hero_asset_id IS NULL), created_at').all(brandId), PJ).map(withHero));
  r.get('/api/products/:id', ({ params }) => {
    const p = getProduct(params.id);
    if (!p) throw new HttpError(404, 'Product not found');
    const imgs = rows(db.prepare("SELECT * FROM assets WHERE product_id=? AND role='product' ORDER BY created_at").all(params.id), ['meta']).map((a) => ({ ...a, url: `/media/${a.path}` }));
    const made = rows(db.prepare("SELECT * FROM assets WHERE product_id=? AND role='generated' ORDER BY created_at DESC LIMIT 60").all(params.id), ['meta']).map((a) => ({ ...a, url: `/media/${a.path}` }));
    return { ...withHero(p), images: imgs, made };
  });
  r.post('/api/products', async ({ json, brandId }) => {
    const b = await json();
    needBrand(brandId);
    if (!b.url && !b.name) throw new HttpError(400, 'Paste a product link or give a name');
    if (b.url) b.url = productUrl(b.url);
    const p = { id: id('p_'), brand_id: brandId, name: b.name || new URL(b.url).pathname.split('/').filter(Boolean).pop()?.replace(/-/g, ' ') || 'New product', url: b.url || null, description: b.description || null, price: b.price || null, facts: b.facts || [], benefits: b.benefits || [], variants: b.variants || [], reviews: b.reviews || [], status: b.url ? 'importing' : 'ready', created_at: now(), updated_at: now() };
    p.handle = handleOf(p.name);
    insert('products', p);
    if (b.url) importProduct(p.id);
    return withHero(getProduct(p.id));
  });
  r.post('/api/products/:id/refresh', ({ params }) => {
    const p = mustProduct(params.id);
    if (!p.url) throw new HttpError(400, 'This product has no link to refresh from');
    update('products', p.id, { status: 'importing' });
    importProduct(p.id);
    return withHero(getProduct(p.id));
  });
  r.patch('/api/products/:id', async ({ params, json }) => {
    const p = mustProduct(params.id);
    const b = await json();
    const allowed = ['name', 'handle', 'url', 'description', 'price', 'facts', 'benefits', 'variants', 'reviews', 'hero_asset_id'];
    const f = Object.fromEntries(Object.entries(b).filter(([k]) => allowed.includes(k)));
    if ('url' in f && f.url) f.url = productUrl(f.url);
    if ('name' in f && !String(f.name || '').trim()) throw new HttpError(400, 'Give the product a name');
    if (f.hero_asset_id) {
      const a = getAsset(f.hero_asset_id);
      if (!a || a.product_id !== p.id) throw new HttpError(400, 'Pick one of this product\'s own images as the hero');
    }
    update('products', p.id, { ...f, updated_at: now() });
    return withHero(getProduct(p.id));
  });
  r.delete('/api/products/:id', ({ params }) => { db.prepare('DELETE FROM products WHERE id=?').run(params.id); return { ok: true }; });

  r.get('/api/projects', ({ brandId, allBrands }) => db.prepare(`SELECT p.*, (SELECT COUNT(*) FROM chats WHERE project_id=p.id) chats, (SELECT COUNT(*) FROM assets WHERE project_id=p.id) assets FROM projects p WHERE ${allBrands ? '1=1' : 'brand_id=?'} ORDER BY created_at DESC`).all(...(allBrands ? [] : [brandId])));
  r.get('/api/projects/:id', ({ params }) => {
    const p = db.prepare('SELECT * FROM projects WHERE id=?').get(params.id);
    if (!p) throw new HttpError(404, 'Project not found');
    return { ...p, chats: db.prepare('SELECT * FROM chats WHERE project_id=? ORDER BY updated_at DESC').all(params.id), assets: rows(db.prepare('SELECT * FROM assets WHERE project_id=? ORDER BY created_at DESC LIMIT 100').all(params.id), ['meta']).map((a) => ({ ...a, url: `/media/${a.path}` })) };
  });
  r.post('/api/projects', async ({ json, brandId }) => {
    const b = await json();
    const p = { id: id('pr_'), brand_id: brandId, name: b.name || 'New Project', product_id: b.product_id || null, created_at: now() };
    insert('projects', p);
    return p;
  });
  r.patch('/api/projects/:id', async ({ params, json }) => { const b = await json(); update('projects', params.id, { ...(b.name ? { name: b.name } : {}), ...('product_id' in b ? { product_id: b.product_id } : {}), ...('instructions' in b ? {} : {}) }); return db.prepare('SELECT * FROM projects WHERE id=?').get(params.id); });
  r.delete('/api/projects/:id', ({ params }) => { db.prepare('UPDATE chats SET project_id=NULL WHERE project_id=?').run(params.id); db.prepare('DELETE FROM projects WHERE id=?').run(params.id); return { ok: true }; });

  r.get('/api/memories', ({ brandId }) => db.prepare('SELECT * FROM memories WHERE brand_id=? OR brand_id IS NULL ORDER BY created_at DESC').all(brandId));
  const memoryText = (b) => {
    const t = typeof b?.text === 'string' ? b.text.trim() : '';
    if (!t) throw new HttpError(400, 'Write what Loopy should remember');
    return t.slice(0, 4000);
  };
  r.post('/api/memories', async ({ json, brandId }) => {
    const b = await json();
    const text = memoryText(b);
    if (!b.global && !brandId) throw new HttpError(400, 'Pick a brand first, or save it for every brand');
    const m = { id: id('mem_'), brand_id: b.global ? null : brandId, text, created_at: now() };
    insert('memories', m);
    return m;
  });
  r.patch('/api/memories/:id', async ({ params, json }) => {
    if (!db.prepare('SELECT 1 FROM memories WHERE id=?').get(params.id)) throw new HttpError(404, 'Memory not found');
    update('memories', params.id, { text: memoryText(await json()) });
    return db.prepare('SELECT * FROM memories WHERE id=?').get(params.id);
  });
  r.delete('/api/memories/:id', ({ params }) => { db.prepare('DELETE FROM memories WHERE id=?').run(params.id); return { ok: true }; });
};
