// Fetching web pages for import, research and cloning.
import { safeFetch, readText } from './net.js';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const PLAIN_UA = 'Loopy Studio/0.1 (+local)';

export async function fetchPage(url, { timeoutMs = 25000 } = {}) {
  // Some stores (Shopify) answer 429/403 to browser-looking bots but serve a plain client. Try both.
  let last;
  for (const ua of [UA, PLAIN_UA]) {
    const r = await safeFetch(url, { headers: { 'User-Agent': ua, Accept: 'text/html,application/xhtml+xml,*/*' }, timeoutMs });
    const html = await readText(r);
    if (r.ok) return { url: r.url || url, html };
    last = new Error(`${url} returned ${r.status}`);
    if (![403, 429, 503].includes(r.status)) throw last;
  }
  throw last;
}

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

// Pages come from strangers, so parsing must stay fast on hostile HTML: tags are matched with [^<>] (a match can
// never run past the next tag) and script/style blocks are cut by position instead of with a lazy regex.
function cutBlocks(html, tag) {
  const open = new RegExp(`<${tag}\\b`, 'gi'), close = new RegExp(`</${tag}\\b[^<>]*>`, 'gi');
  let out = '', at = 0;
  for (;;) {
    open.lastIndex = at;
    const a = open.exec(html);
    if (!a) return out + html.slice(at);
    out += `${html.slice(at, a.index)} `;
    close.lastIndex = a.index;
    if (!close.exec(html)) return out;
    at = close.lastIndex;
  }
}

/** The attributes of every <tag> on the page, in order. */
export function tagAttrs(html, tag) {
  const out = [];
  for (const m of String(html).matchAll(new RegExp(`<${tag}\\b([^<>]*)>`, 'gi'))) {
    const at = {};
    for (const x of m[1].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) at[x[1].toLowerCase()] ??= x[2] ?? x[3];
    out.push(at);
  }
  return out;
}

/** Readable text from HTML (scripts/styles removed, block tags become newlines). */
export function htmlToText(html, max = 60000) {
  let s = ['script', 'style', 'noscript', 'svg'].reduce(cutBlocks, String(html));
  s = s.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)[^<>]*>/gi, '\n').replace(/<li[^<>]*>/gi, '\n- ').replace(/<h([1-6])[^<>]*>/gi, (_, n) => '\n' + '#'.repeat(Number(n)) + ' ');
  s = decode(s.replace(/<[^<>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
  return s.slice(0, max);
}

export function meta(html) {
  const tags = tagAttrs(html, 'meta');
  const get = (key, ...names) => {
    for (const n of names) { const v = tags.find((t) => t[key]?.toLowerCase() === n && t.content)?.content; if (v) return decode(v).trim() || null; }
    return null;
  };
  return {
    title: decode(html.match(/<title[^<>]*>([^<]*)<\/title>/i)?.[1] || '').trim() || null,
    description: get('name', 'description') || get('property', 'og:description'),
    ogImage: get('property', 'og:image', 'og:image:secure_url'),
    siteName: get('property', 'og:site_name'),
  };
}

export function images(html, base) {
  const out = new Set();
  for (const at of tagAttrs(html, 'img')) {
    const src = at['data-src'] || at.src;
    if (!src) continue;
    try { const u = new URL(src.replace(/^\/\//, 'https://'), base).href; if (!/\.svg|data:|pixel|logo|icon|badge|sprite/i.test(u)) out.add(u.replace(/([?&])(width|w)=\d+/, '$1$2=1200')); } catch { /* bad url */ }
  }
  return [...out].slice(0, 40);
}

/** JSON-LD product data if the page has it (Shopify, WooCommerce). */
export function jsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^<>]+application\/ld\+json[^<>]*>/gi)) {
    const from = m.index + m[0].length;
    const to = html.indexOf('</', from);
    if (to < 0) break;
    try { const j = JSON.parse(html.slice(from, to).trim()); out.push(...(Array.isArray(j) ? j : j['@graph'] || [j])); } catch { /* invalid */ }
  }
  return out;
}

/** Shopify product JSON (`/products/<handle>.js`) when available. */
export async function shopifyProduct(url) {
  try {
    const u = new URL(url);
    const m = u.pathname.match(/\/products\/([^/?#]+)/);
    if (!m) return null;
    let r = await safeFetch(`${u.origin}/products/${m[1]}.js`, { headers: { 'User-Agent': UA }, timeoutMs: 20000 });
    if (!r.ok) r = await safeFetch(`${u.origin}/products/${m[1]}.js`, { headers: { 'User-Agent': PLAIN_UA }, timeoutMs: 20000 });
    if (!r.ok) return null;
    return JSON.parse(await readText(r));
  } catch { return null; }
}
