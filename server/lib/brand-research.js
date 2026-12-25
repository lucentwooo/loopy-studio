// Brand research: reads the brand's website, imports its catalogue, searches the web for customer language and
// competitors, then writes one research doc (table brand_research). Never invents: every item keeps a source we
// actually read, and customer quotes must appear word for word in that source's text, or they are dropped.
import { db, now, row, update } from './db.js';
import { bus } from './bus.js';
import { fetchPage, htmlToText, meta, jsonLd, tagAttrs } from './web.js';

// Lists in the doc: the fields each item keeps (the first one is required) and how many to keep.
const LISTS = {
  audience: { fields: ['who', 'evidence'], cap: 6 },
  pains: { fields: ['pain', 'evidence'], cap: 8 },
  desires: { fields: ['desire', 'evidence'], cap: 8 },
  objections: { fields: ['objection', 'answer'], cap: 8 },
  proof: { fields: ['claim'], cap: 10 },
  offers: { fields: ['offer'], cap: 10 },
  competitors: { fields: ['name', 'url', 'how_they_sell'], cap: 6 },
  customer_language: { fields: ['quote'], cap: 20 },
  insights: { fields: ['insight', 'why'], cap: 8 },
};
export const RESEARCH_LISTS = Object.keys(LISTS);
export const PRODUCT_SOURCE = 'product page';
const MAX_NEW_PRODUCTS = 8;

// ---------------------------------------------------------------- storage and status

const active = new Map(); // brandId -> AbortController of the run in progress

const readRow = (bid) => row(db.prepare('SELECT * FROM brand_research WHERE brand_id=?').get(bid), ['doc']);

function save(bid, fields) {
  const f = { ...fields, updated_at: now() };
  if (f.doc !== undefined && f.doc !== null && typeof f.doc !== 'string') f.doc = JSON.stringify(f.doc);
  const keys = Object.keys(f);
  try {
    db.prepare(`INSERT INTO brand_research (brand_id, ${keys.join(',')}) VALUES (?, ${keys.map(() => '?').join(',')})
      ON CONFLICT(brand_id) DO UPDATE SET ${keys.map((k) => `${k}=excluded.${k}`).join(',')}`).run(bid, ...keys.map((k) => f[k] ?? null));
  } catch { /* the brand was deleted while research ran */ }
}

function emit(bid, extra = {}) {
  const r = readRow(bid);
  bus.emit('notify', { type: 'brand_research', brand_id: bid, status: r?.status || null, progress: r?.progress || null, ...extra });
}

/** The stored research for a brand, or null. A run cut short by a restart shows as failed. */
export function getResearch(bid) {
  const r = readRow(bid);
  if (!r) return null;
  if ((r.status === 'queued' || r.status === 'running') && !active.has(bid)) {
    save(bid, { status: 'failed', progress: null, error: 'Research stopped when the app closed. Re-run it.' });
    return readRow(bid);
  }
  return r;
}

/** Starts (or restarts) research in the background. Returns the stored row right away. */
export function startResearch(bid) {
  active.get(bid)?.abort();
  const ctrl = new AbortController();
  active.set(bid, ctrl);
  save(bid, { status: 'queued', progress: 'Waiting to start', error: null, started_at: now() });
  emit(bid);
  runResearch(bid, { signal: ctrl.signal })
    .catch(() => { /* stored as failed */ })
    .finally(() => { if (active.get(bid) === ctrl) active.delete(bid); });
  return readRow(bid);
}

/** Runs research and stores the result. Keeps the previous doc until the new one is ready. */
export async function runResearch(bid, { signal, deps } = {}) {
  save(bid, { status: 'running', progress: 'Starting', error: null });
  emit(bid);
  try {
    const doc = await researchBrand(bid, {
      signal, deps,
      onProgress: (msg) => { if (signal?.aborted) return; save(bid, { progress: msg }); emit(bid); },
    });
    if (signal?.aborted) return null; // a newer run took over
    save(bid, { status: 'done', doc, progress: null, error: null });
    emit(bid, { message: 'Brand research is ready' });
    return doc;
  } catch (e) {
    if (signal?.aborted) return null;
    save(bid, { status: 'failed', progress: null, error: String(e?.message || e).slice(0, 500) });
    emit(bid, { message: `Brand research did not finish: ${String(e?.message || e).slice(0, 160)}`, level: 'error' });
    throw e;
  }
}

// ---------------------------------------------------------------- the research itself

async function defaultDeps() {
  const llm = await import('./llm.js');
  const research = await import('../agent/tools/research.js');
  const products = await import('../routes/products.js');
  const extra = await import('../routes/products-extra.js');
  return {
    fetchPage, aiProvider: llm.aiProvider, completeJson: llm.completeJson, webSearch: research.webSearch,
    importProduct: products.importProduct, fetchCatalog: extra.fetchCatalog, createImportRows: extra.createImportRows,
    dismissedHandles: extra.dismissedHandles, handleFromUrl: extra.handleFromUrl,
  };
}

const brandRow = (bid) => row(db.prepare('SELECT * FROM brands WHERE id=?').get(bid), ['colors', 'rules']);
const productRows = (bid) => db.prepare("SELECT * FROM products WHERE brand_id=? AND status!='failed' ORDER BY created_at").all(bid)
  .map((p) => row(p, ['facts', 'benefits', 'variants', 'reviews']));

/** The brand's website as a URL (accepts "example.com"), or null. */
export function siteUrl(website) {
  const s = String(website || '').trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return /\./.test(u.hostname) ? u : null;
  } catch { return null; }
}

/**
 * Builds the research doc for a brand. With a website: site pages, catalogue import, web searches, synthesis.
 * Without one: the brand's own product data only, and gaps say what is missing.
 * deps overrides the network and model calls (tests).
 */
export async function researchBrand(brandId, { signal, onProgress, deps } = {}) {
  const d = { ...(await defaultDeps()), ...deps };
  const brand = brandRow(brandId);
  if (!brand) throw new Error('Brand not found');
  const step = (msg) => { if (signal?.aborted) throw new Error('Research stopped'); onProgress?.(msg); };
  const site = siteUrl(brand.website);
  const sources = makeSources();
  const gaps = [];
  let info = { description: null, logo_url: null, colors: [], offers: [], homeHtml: '' };
  let catalogue = { found: 0, imported: 0 };

  if (site) {
    step('Reading your website');
    info = await readSite(site, d, sources, step, gaps);
    fillBrand(brand, info);
    step('Looking for your products');
    catalogue = await importCatalogue(brand, site, info.homeHtml, d, step, gaps);
  } else {
    gaps.push('No website on file, so nothing was read from the web. This research uses your product details only.');
  }

  const products = productRows(brandId);
  addProductSources(products, sources);
  if (!products.length) gaps.push('No products with details yet.');

  const base = {
    brand: { description: info.description, logo_url: info.logo_url, colors: info.colors },
    catalogue, mode: site ? 'website' : 'products', generated_at: now(),
  };
  if (!site && !products.length) {
    return { ...emptyDoc(), ...base, summary: '', gaps: [...gaps, 'Add a product (a link or a written description), or your website, then re-run research.'], sources: [] };
  }
  if (!(await d.aiProvider())) {
    throw new Error(`Research needs an AI service. Connect one in Settings, then re-run.${site ? ' Your site was read and products were imported.' : ''}`);
  }

  const searches = [];
  if (site) {
    step('Searching the web for customer language and competitors');
    searches.push(...await runSearches(brand, site, products, d, signal, sources, gaps));
  }

  step('Writing the research');
  const raw = await d.completeJson(synthesisPrompt({ brand, site, sources, searches, products }), { maxTokens: 8000, signal, meta: { brandId } });
  const doc = sanitizeDoc(raw, sources.index());
  // Offers the page states plainly, when the model found none.
  if (!doc.offers.length && info.offers.length) doc.offers = info.offers.slice(0, LISTS.offers.cap);
  doc.gaps = [...new Set([...gaps, ...doc.gaps])].slice(0, 12);
  // The brand's empty Audience field takes the first sourced audience lines (never overwrites the user's own).
  const fresh = brandRow(brandId);
  if (fresh && !String(fresh.audience || '').trim() && doc.audience.length) update('brands', brandId, { audience: doc.audience.slice(0, 2).map((a) => a.who).join('; ').slice(0, 400) });
  return { ...doc, ...base, sources: sources.list().map((s) => ({ url: s.url, kind: s.kind, title: s.title })) };
}

const emptyDoc = () => ({ summary: '', ...Object.fromEntries(RESEARCH_LISTS.map((k) => [k, []])), gaps: [] });

/** Fills the brand's empty description, logo and colours from its site. Never overwrites what the user set. */
function fillBrand(brand, info) {
  const f = {};
  if (!brand.description && info.description) f.description = info.description.slice(0, 600);
  if (!brand.logo_url && info.logo_url) f.logo_url = info.logo_url;
  if (!(brand.colors || []).length && info.colors.length) f.colors = info.colors;
  if (Object.keys(f).length) update('brands', brand.id, f);
}

// ---------------------------------------------------------------- sources

/** Key for matching a cited URL to one we read: host without www, path without trailing slash, no query or hash. */
export function urlKey(u) {
  const s = String(u || '').trim();
  if (s.toLowerCase() === PRODUCT_SOURCE) return PRODUCT_SOURCE;
  try {
    const x = new URL(s);
    if (x.protocol !== 'http:' && x.protocol !== 'https:') return null;
    return `${x.hostname.replace(/^www\./i, '')}${x.pathname.replace(/\/+$/, '')}`.toLowerCase();
  } catch { return null; }
}

function makeSources() {
  const map = new Map(); // key -> { url, kind, title, text }
  return {
    add(url, kind, title, text) {
      const k = urlKey(url);
      if (!k || !text) return;
      const cur = map.get(k);
      if (cur) { if (!cur.text.includes(text)) cur.text += `\n\n${text}`; } else map.set(k, { url: k === PRODUCT_SOURCE ? PRODUCT_SOURCE : url, kind, title: title || url, text });
    },
    get: (k) => map.get(k),
    list: () => [...map.values()],
    /** Map of key -> { url, text } for sanitizeDoc. */
    index: () => new Map([...map].map(([k, v]) => [k, { url: v.url, text: v.text }])),
  };
}

function productText(p) {
  const lines = [`Product: ${p.name}`];
  if (p.price) lines.push(`Price: ${p.price}`);
  if (p.description) lines.push(p.description);
  if (p.benefits?.length) lines.push(`Benefits: ${p.benefits.join('; ')}`);
  if (p.facts?.length) lines.push(...p.facts.map((f) => `${f.label}: ${f.value}`));
  if (p.reviews?.length) lines.push('Customer reviews:', ...p.reviews.slice(0, 40).map((r) => `- "${r.text}"${r.rating ? ` (${r.rating} stars)` : ''}`));
  return lines.join('\n');
}

function addProductSources(products, sources) {
  for (const p of products) {
    const t = productText(p);
    sources.add(PRODUCT_SOURCE, 'product', 'Product details', t);
    if (p.url) sources.add(p.url, 'product', p.name, t);
  }
}

// ---------------------------------------------------------------- the website

const PAGE_KINDS = [
  ['about', /about|our-story|story|who-we-are|mission/],
  ['faq', /faq|frequently-asked|help-center/],
  ['shipping', /shipping|delivery|returns?|refund/],
  ['reviews', /reviews|testimonials/],
  ['guarantee', /guarantee|warranty/],
];

/** Up to `max` useful same-site pages linked from the home page: about, FAQ, shipping/returns, reviews. */
export function internalPages(html, base, max = 4) {
  const origin = new URL(base).origin;
  const picked = new Map();
  for (const m of String(html).matchAll(/<a\b[^<>]*href=["']([^"'#]+)["']/gi)) {
    let u;
    try { u = new URL(m[1], base); } catch { continue; }
    if (u.origin !== origin) continue;
    const path = u.pathname.toLowerCase();
    if (/^\/(products|collections|cart|account|search)(\/|$)/.test(path)) continue;
    const kind = PAGE_KINDS.find(([k, rx]) => !picked.has(k) && rx.test(path));
    if (kind) picked.set(kind[0], u.origin + u.pathname);
  }
  return PAGE_KINDS.map(([k]) => picked.get(k)).filter(Boolean).filter((u, i, a) => a.indexOf(u) === i).slice(0, max);
}

/** Product page links on a page (for stores without a public catalogue). */
export function productLinks(html, base, max = 30) {
  const origin = new URL(base).origin;
  const out = new Set();
  for (const m of String(html).matchAll(/<a\b[^<>]*href=["']([^"'#?]+)/gi)) {
    let u;
    try { u = new URL(m[1], base); } catch { continue; }
    if (u.origin !== origin) continue;
    const pm = u.pathname.match(/^(?:\/collections\/[^/]+)?(\/(?:products?|shop)\/[^/]+)\/?$/i);
    if (pm) out.add(origin + pm[1]);
    if (out.size >= max) break;
  }
  return [...out];
}

/** The logo: JSON-LD Organization logo, then an <img> marked as a logo, then the touch icon. */
export function findLogo(html, base) {
  const abs = (u) => { try { return new URL(String(u).replace(/^\/\//, 'https://'), base).href; } catch { return null; } };
  for (const x of jsonLd(html)) {
    const l = x?.logo?.url || x?.logo;
    if (typeof l === 'string' && /Organization|Brand|Store/i.test(String(x['@type'] || ''))) return abs(l);
  }
  for (const m of String(html).matchAll(/<img\b[^<>]*>/gi)) {
    if (!/logo/i.test(m[0])) continue;
    const src = m[0].match(/\s(?:data-src|src)=["']([^"']+)["']/i)?.[1];
    if (src && !src.startsWith('data:')) return abs(src);
  }
  const icon = tagAttrs(html, 'link').find((t) => /^apple-touch-icon/i.test(t.rel || ''))?.href;
  return icon ? abs(icon) : null;
}

/** Theme colours when the page states them: theme-color meta and primary/accent/brand CSS variables. */
export function findColors(html) {
  const out = [];
  const add = (c) => {
    let h = c.toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(h)) h = `#${[...h.slice(1)].map((x) => x + x).join('')}`;
    if (/^#[0-9a-f]{6}$/.test(h) && !['#ffffff', '#000000'].includes(h) && !out.includes(h)) out.push(h);
  };
  const tc = tagAttrs(html, 'meta').find((t) => t.name?.toLowerCase() === 'theme-color')?.content?.match(/^#[0-9a-f]{3,6}$/i)?.[0];
  if (tc) add(tc);
  for (const m of String(html).matchAll(/--[\w-]{0,40}?(?:primary|accent|brand)[\w-]{0,40}\s{0,9}:\s{0,9}(#[0-9a-f]{6}|#[0-9a-f]{3})\b/gi)) add(m[1]);
  return out.slice(0, 4);
}

const OFFER_RX = /free (?:shipping|delivery|returns|gift)|ships? free|money[- ]back|guarantee|subscribe (?:&|and) save|subscri(?:be|ption)|bundle|buy \d+[^.]{0,25}(?:get|save)|\d+% off|save \d+%|risk[- ]free|\d+[- ]day (?:returns|trial)/i;

/** Offer lines stated on a page: free shipping thresholds, bundles, subscriptions, guarantees. */
export function findOffers(text, url) {
  const out = [];
  const seen = new Set();
  for (const line of String(text).split(/\n+/)) {
    const l = line.replace(/^[-#*\s]+/, '').trim();
    if (l.length < 8 || l.length > 200 || !OFFER_RX.test(l)) continue;
    const k = l.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ offer: l, source: url });
  }
  return out.slice(0, 8);
}

async function readSite(site, d, sources, step, gaps) {
  const info = { description: null, logo_url: null, colors: [], offers: [], homeHtml: '' };
  let home;
  try { home = await d.fetchPage(site.href); } catch (e) {
    gaps.push(`Could not read the home page (${String(e.message || e).slice(0, 120)}).`);
    return info;
  }
  const m = meta(home.html);
  const text = htmlToText(home.html, 20000);
  info.homeHtml = home.html;
  info.description = m.description || null;
  info.logo_url = findLogo(home.html, home.url);
  info.colors = findColors(home.html);
  info.offers = findOffers(text, home.url);
  if (text.length < 200) gaps.push('The home page has almost no readable text (it may load with JavaScript).');
  sources.add(home.url, 'page', m.title || 'Home page', [m.description, text].filter(Boolean).join('\n\n'));
  const pages = internalPages(home.html, home.url);
  if (!pages.some((u) => /shipping|delivery|returns?|refund/i.test(u))) gaps.push('No shipping or returns page linked from the home page.');
  for (const url of pages) {
    step(`Reading ${new URL(url).pathname}`);
    try {
      const p = await d.fetchPage(url, { timeoutMs: 15000 });
      const t = htmlToText(p.html, 15000);
      if (t.length < 100) continue;
      sources.add(p.url, 'page', meta(p.html).title || new URL(url).pathname, t);
      info.offers.push(...findOffers(t, p.url));
    } catch { /* skip a page that will not load */ }
  }
  return info;
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; await fn(items[k]); }
  }));
}

/** Imports up to 8 products the brand does not have yet, through the same path as adding a product link. */
async function importCatalogue(brand, site, homeHtml, d, step, gaps) {
  let items = [];
  try { items = (await d.fetchCatalog(site.origin))?.items || []; } catch { /* no public catalogue */ }
  if (!items.length && homeHtml) items = productLinks(homeHtml, site.href).map((url) => ({ url, title: null }));
  if (!items.length) {
    gaps.push('No product catalogue or product links found on the site. Add products from their links.');
    return { found: 0, imported: 0 };
  }
  const dismissed = new Set(d.dismissedHandles?.(brand.id) || []);
  const wanted = items.filter((i) => !dismissed.has(d.handleFromUrl?.(i.url)));
  const names = Object.fromEntries(wanted.filter((i) => i.title).map((i) => [i.url, i.title]));
  const ids = d.createImportRows(brand.id, wanted.map((i) => i.url), names, MAX_NEW_PRODUCTS);
  if (ids.length) {
    step(`Importing ${ids.length} product${ids.length === 1 ? '' : 's'}`);
    await pool(ids, 3, (pid) => d.importProduct(pid));
  }
  return { found: items.length, imported: ids.length };
}

// ---------------------------------------------------------------- web searches

const urlsIn = (text) => [...new Set((String(text).match(/https?:\/\/[^\s)\]>"'<]+/g) || []).map((u) => u.replace(/[.,;:]+$/, '')))];

/** What the brand sells, in a few words, for search queries. */
function categoryHint(brand, products) {
  const names = products.map((p) => p.name).filter(Boolean).slice(0, 3);
  if (names.length) return names.join(', ');
  return (brand.description || '').slice(0, 120) || 'its products';
}

/** The 3 searches: reviews of this brand, customer talk in its category, competitors. */
export function searchQueries(brand, site, products) {
  const host = site.hostname.replace(/^www\./, '');
  const what = categoryHint(brand, products);
  return [
    { kind: 'reviews', q: `Customer reviews of ${brand.name} (${host}): what buyers say about it on its own site, review sites and Reddit. Quote reviewers word for word with a link to each.` },
    { kind: 'customers', q: `Reddit and forum posts from people looking for products like ${what}: their frustrations, what they tried, what they want. Quote them word for word with links.` },
    { kind: 'competitors', q: `Competitor brands to ${brand.name} (${host}) selling products like ${what}: their names, websites, offers and how they sell.` },
  ];
}

async function runSearches(brand, site, products, d, signal, sources, gaps) {
  const host = site.hostname.replace(/^www\./, '');
  const instructions = `Only report results about the brand at ${host} or its category. Ignore other companies that share its name. Never invent quotes, people or links.`;
  const qs = searchQueries(brand, site, products);
  const results = await Promise.allSettled(qs.map((s) => d.webSearch(s.q, { instructions, signal, meta: { brandId: brand.id } })));
  const out = [];
  results.forEach((r, i) => {
    if (r.status !== 'fulfilled' || !r.value) { gaps.push(`The ${qs[i].kind} web search did not return results.`); return; }
    const text = String(r.value);
    const urls = urlsIn(text);
    for (const u of urls) sources.add(u, 'search', `Web search: ${qs[i].kind}`, text);
    out.push({ kind: qs[i].kind, text, urls });
  });
  return out;
}

// ---------------------------------------------------------------- synthesis

function synthesisPrompt({ brand, site, sources, searches, products }) {
  const pages = sources.list().filter((s) => s.kind === 'page');
  const productBlock = sources.get(PRODUCT_SOURCE)?.text || '';
  const blocks = [
    ...pages.map((s, i) => `### Source: ${s.url}\n${s.text.slice(0, i === 0 ? 7000 : 4500)}`),
    productBlock && `### Source: ${PRODUCT_SOURCE}\n${productBlock.slice(0, 9000)}`,
    ...products.filter((p) => p.url).slice(0, 12).map((p) => `### Source: ${p.url}\n(Product page for ${p.name}; its details are in the "${PRODUCT_SOURCE}" block.)`),
    ...searches.map((s) => `### Web search results (${s.kind}). Cite the link given next to each finding as its source.\n${s.text.slice(0, 7000)}`),
  ].filter(Boolean);
  return `Build a research doc about the brand "${brand.name}"${site ? ` (${site.hostname.replace(/^www\./, '')})` : ''} for an ad team.

Rules:
- Use ONLY the sources below. Never invent anything: no made-up customers, numbers, reviews, studies, competitors or offers.
- Every list item needs "source": the exact URL of the source it came from, copied from the sources below, or "${PRODUCT_SOURCE}" for the product details block. Items without a source are deleted.
- "quote" in customer_language is a customer's own words (reviews, posts, comments), copied character for character from a source. Not marketing copy. Quotes not found word for word are deleted.
- Objection answers use only facts stated in the sources (guarantees, shipping, ingredients, policies). If no fact answers it, set "answer" to null.
- Competitors: only brands named in the sources. "source" is where you saw them.
- In "gaps", list what you could not find or verify (no reviews, no shipping policy, no competitor data, and so on).
${site ? '' : '- This brand has no website on file. Work from the product details only, and never describe another company with the same name.\n'}- Plain words. No em dashes.

Return JSON:
{"summary": string (3-5 sentences on what the brand sells, to whom, and how),
 "audience": [{"who": string, "evidence": string, "source": string}] (max 6),
 "pains": [{"pain": string, "evidence": string, "source": string}] (max 8),
 "desires": [{"desire": string, "evidence": string, "source": string}] (max 8),
 "objections": [{"objection": string, "answer": string|null, "source": string}] (max 8),
 "proof": [{"claim": string, "source": string}] (max 10; reviews counts, ratings, press, guarantees, as stated),
 "offers": [{"offer": string, "source": string}] (max 10; free shipping thresholds, bundles, subscriptions, guarantees),
 "competitors": [{"name": string, "url": string|null, "how_they_sell": string, "source": string}] (max 6),
 "customer_language": [{"quote": string, "source": string}] (max 20),
 "insights": [{"insight": string, "why": string, "source": string}] (max 8; angles an ad could use),
 "gaps": [string]}

Sources:

${blocks.join('\n\n')}`;
}

// ---------------------------------------------------------------- sanitiser

/** Lower case, straight quotes, plain dashes, single spaces, no markdown marks: for verbatim checks. */
export function normText(s) {
  return String(s || '').toLowerCase()
    .replace(/[\u2018\u2019\u201b\u2032]/g, "'").replace(/[\u201c\u201d\u201e\u2033]/g, '"').replace(/[\u2013\u2014]/g, '-')
    .replace(/[*_`>]/g, '').replace(/\s+/g, ' ').trim();
}

/** True when the quote (or every part of it around an ellipsis) appears in the text. */
export function quoteInText(quote, text) {
  const t = normText(text);
  const parts = normText(quote).split(/\.\.\.|\u2026/).map((p) => p.trim().replace(/^["']|["']$/g, '').trim()).filter((p) => p.length > 1);
  return parts.length > 0 && parts.every((p) => t.includes(p));
}

const clean = (v, max = 400) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : null);
const unquote = (s) => s.replace(/^["'\u201c\u2018]+|["'\u201d\u2019]+$/g, '').trim();

/**
 * Keeps only items whose source is one we read (index: Map of urlKey -> { url, text }), with the required field set.
 * customer_language quotes must appear word for word in their source's text. Exported for tests.
 */
export function sanitizeDoc(raw, index) {
  const doc = { summary: clean(raw?.summary, 1500) || '', gaps: [] };
  for (const [list, { fields, cap }] of Object.entries(LISTS)) {
    const seen = new Set();
    const out = [];
    for (const it of Array.isArray(raw?.[list]) ? raw[list] : []) {
      if (!it || typeof it !== 'object') continue;
      const src = index.get(urlKey(it.source));
      if (!src) continue; // no source, or one we never read
      const item = Object.fromEntries(fields.map((f) => [f, clean(it[f])]));
      if (!item[fields[0]]) continue;
      if (list === 'customer_language') {
        item.quote = unquote(item.quote);
        if (item.quote.length < 8 || !quoteInText(item.quote, src.text)) continue;
      }
      if (list === 'competitors' && item.url && !/^https?:\/\//i.test(item.url)) item.url = null;
      const k = normText(item[fields[0]]);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ ...item, source: src.url });
      if (out.length >= cap) break;
    }
    doc[list] = out;
  }
  doc.gaps = (Array.isArray(raw?.gaps) ? raw.gaps : []).map((g) => clean(g, 300)).filter(Boolean).slice(0, 10);
  return doc;
}

// ---------------------------------------------------------------- feeding generation

const shortSource = (s) => {
  if (!s || s === PRODUCT_SOURCE) return PRODUCT_SOURCE;
  try { const u = new URL(s); return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`; } catch { return s; }
};

/** The stored doc for a brand (the last finished one, even while a re-run is going), or null. */
export function researchDoc(bid) {
  if (!bid) return null;
  const r = readRow(bid);
  return r?.doc && typeof r.doc === 'object' ? r.doc : null;
}

/**
 * A compact, sourced research block for prompts: audience, pains, objections, offers, top 8 customer quotes,
 * competitors. Empty string when there is no research. cap: most characters.
 */
export function researchBlock(bid, { cap = 3500 } = {}) {
  const d = researchDoc(bid);
  if (!d) return '';
  const sec = (title, items, fmt, n) => (items?.length ? [`${title}:`, ...items.slice(0, n).map((x) => `- ${fmt(x)} [${shortSource(x.source)}]`)] : []);
  const lines = [
    `## Brand research (${String(d.generated_at || '').slice(0, 10) || 'saved'}; every line names its source; use only these, never invent more)`,
    d.summary && `Summary: ${d.summary}`,
    ...sec('Audience', d.audience, (x) => `${x.who}${x.evidence ? ` (${x.evidence})` : ''}`, 4),
    ...sec('Pains', d.pains, (x) => x.pain, 5),
    ...sec('Objections', d.objections, (x) => `${x.objection}${x.answer ? ` Answer: ${x.answer}` : ' (no sourced answer)'}`, 5),
    ...sec('Offers', d.offers, (x) => x.offer, 5),
    ...sec('Customer quotes (word for word)', d.customer_language, (x) => `"${x.quote}"`, 8),
    ...sec('Competitors', d.competitors, (x) => `${x.name}${x.url ? ` (${x.url})` : ''}${x.how_they_sell ? `: ${x.how_they_sell}` : ''}`, 4),
    d.gaps?.length ? `Not verified: ${d.gaps.slice(0, 4).join(' ')}` : null,
  ].filter(Boolean);
  let out = '';
  for (const l of lines) {
    if (out.length + l.length + 1 > cap) break;
    out += (out ? '\n' : '') + l;
  }
  return out;
}

/** Customer quotes from the research, as proof items: [{ id: 'research#N', text, source }]. */
export function researchQuotes(bid) {
  return (researchDoc(bid)?.customer_language || []).map((q, i) => ({ id: `research#${i + 1}`, text: q.quote, source: q.source }));
}
