// Build: landing pages and funnels (generate, clone, edit, versions), publishing at /p/:slug with a
// tiny tracking script, page analytics, templates.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { db, id, now, insert, update, rows } from '../lib/db.js';
import { HttpError, sandboxHeaders } from '../lib/http.js';
import { bus } from '../lib/bus.js';
import { getAsset, absPath } from '../lib/storage.js';
import { templateList, funnelList, getTemplate, KINDS, CATEGORIES } from '../lib/pages-templates.js';
import { createBuild, editPage, getPage, pageSummary, funnelOf, saveVersion, uniqueSlug, cleanHtml, stopBuild, isBusy } from '../lib/pages-generator.js';

const EVENT_TYPES = new Set(['view', 'click', 'checkout', 'signup']);
const SLUG_RX = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

const must = (p) => { if (!p) throw new HttpError(404, 'Page not found'); return p; };
const origin = (req) => `http://${req.headers.host || '127.0.0.1:48174'}`;

// Generated and published pages run in an opaque origin: their scripts work, but cannot read or call /api
// with the app's origin, cookies or storage.
const sandboxed = sandboxHeaders('allow-scripts allow-forms allow-popups');
export const PAGE_CSP = sandboxed['Content-Security-Policy'];
// A page that is not building any more gets a status it can be edited from.
const settledStatus = (p) => (p.status === 'failed' || (p.status === 'building' && !isBusy(p.id)) ? 'draft' : p.status);

function sendHtml(res, html, extra = {}) {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ...extra });
  res.end(html);
}

/** Tracking script injected into published pages. Views on load, clicks, checkout links, form sign-ups. */
function trackingScript(slug) {
  return `<script>(function(){try{var S=${JSON.stringify(slug)},K='lb_vid',v=null;try{v=localStorage.getItem(K);if(!v){v=Math.random().toString(36).slice(2)+Date.now().toString(36);localStorage.setItem(K,v)}}catch(_){v=null}
function send(t,d){var b=JSON.stringify({type:t,visitor:v,data:d||{}}),u='/api/p/'+encodeURIComponent(S)+'/event';if(navigator.sendBeacon&&navigator.sendBeacon(u,new Blob([b],{type:'text/plain'})))return;fetch(u,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:b,keepalive:true}).catch(function(){})}
send('view',{ref:document.referrer||null,w:window.innerWidth});
var CO=/\\/(cart|checkout)(\\/|$|\\?)|\\/products\\//i;
document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a,button');if(!a)return;var h=a.getAttribute('href')||'';var txt=(a.innerText||a.getAttribute('aria-label')||'').trim().slice(0,80);
var co=a.hasAttribute('data-lb-checkout')||(/^https?:/i.test(h)&&CO.test(h));send(co?'checkout':'click',{href:h,text:txt})},true);
document.addEventListener('submit',function(e){var f=e.target;var em=f&&f.querySelector&&f.querySelector('input[type=email]');if(em&&em.value)send('signup',{form:f.id||f.getAttribute('name')||null})},true);
}catch(_){}})();</script>`;
}
const inject = (html, snippet) => (/<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${snippet}\n</body>`) : html + snippet);

/** Self-contained export: product images inlined as data URLs, funnel links made absolute. */
function exportHtml(html, base) {
  return html
    .replace(/(["'(])\/media\/([^"')\s]+)/g, (m, q, rel) => {
      try {
        const file = absPath(decodeURIComponent(rel));
        const ext = rel.split('.').pop().toLowerCase();
        const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' }[ext] || 'application/octet-stream';
        return `${q}data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
      } catch { return `${q}${base}/media/${rel}`; }
    })
    .replace(/href=(["'])\/p\//g, `href=$1${base}/p/`);
}

/** When a funnel step's link changes, point the other steps' links at the new one. */
function renameSlugRefs(p, oldSlug, newSlug) {
  if (!p.funnel_id || !oldSlug || oldSlug === newSlug) return;
  for (const sib of db.prepare('SELECT id, html FROM pages WHERE funnel_id=? AND id!=?').all(p.funnel_id, p.id)) {
    if (!sib.html?.includes(`/p/${oldSlug}`)) continue;
    const html = sib.html.split(`/p/${oldSlug}"`).join(`/p/${newSlug}"`).split(`/p/${oldSlug}'`).join(`/p/${newSlug}'`);
    update('pages', sib.id, { html, updated_at: now() });
    saveVersion(sib.id, html, `Link to the next step changed to /p/${newSlug}`);
  }
}

function listPages(brandId, allBrands = false) {
  const list = allBrands ? db.prepare('SELECT * FROM pages ORDER BY updated_at DESC').all() : db.prepare('SELECT * FROM pages WHERE brand_id=? ORDER BY updated_at DESC').all(brandId);
  return rows(list, ['spec', 'progress']).map((p) => {
    const s = pageSummary(p);
    delete s.spec;
    const ev = db.prepare("SELECT COUNT(DISTINCT visitor) v FROM page_events WHERE page_id=? AND type='view'").get(p.id);
    return { ...s, visitors: ev?.v || 0, funnel_name: p.funnel_id ? db.prepare('SELECT name FROM funnels WHERE id=?').get(p.funnel_id)?.name : null };
  });
}

function fullPage(pid) {
  const p = must(getPage(pid));
  const versions = db.prepare('SELECT COUNT(*) n FROM page_versions WHERE page_id=?').get(pid).n;
  return { ...pageSummary(p), html: p.html, spec: p.spec, funnel: funnelOf(p.funnel_id), versions, busy: isBusy(pid) || !!p.progress?.busy };
}

/** Analytics over the brand's pages. */
function analytics(brandId, { days = 7, page_id } = {}) {
  const d = Math.max(1, Math.min(365, Number(days) || 7));
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (d - 1));
  const since = start.toISOString();
  const pages = db.prepare('SELECT id, title, slug, status, kind, published_at FROM pages WHERE brand_id=? ORDER BY updated_at DESC').all(brandId);
  const scope = page_id ? pages.filter((p) => p.id === page_id) : pages;
  const ids = scope.map((p) => p.id);
  const events = ids.length ? db.prepare(`SELECT page_id, type, visitor, at FROM page_events WHERE at>=? AND page_id IN (${ids.map(() => '?').join(',')})`).all(since, ...ids) : [];
  const agg = () => ({ visitors: new Set(), clickers: new Set(), checkout: new Set(), signups: new Set(), views: 0, clicks: 0 });
  const total = agg();
  const per = new Map(ids.map((i) => [i, agg()]));
  const dayKey = (iso) => { const t = new Date(iso); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
  const series = new Map();
  for (let i = 0; i < d; i++) { const t = new Date(start); t.setDate(t.getDate() + i); series.set(dayKey(t.toISOString()), { day: dayKey(t.toISOString()), visitors: new Set(), views: 0, clicks: 0, checkouts: 0 }); }
  for (const e of events) {
    const v = e.visitor || `anon-${e.at}`;
    for (const a of [total, per.get(e.page_id)]) {
      if (!a) continue;
      if (e.type === 'view') { a.visitors.add(v); a.views++; }
      if (e.type === 'click' || e.type === 'checkout') { a.clickers.add(v); a.clicks++; }
      if (e.type === 'checkout') a.checkout.add(v);
      if (e.type === 'signup') a.signups.add(v);
    }
    const s = series.get(dayKey(e.at));
    if (s) { if (e.type === 'view') { s.visitors.add(v); s.views++; } if (e.type === 'click' || e.type === 'checkout') s.clicks++; if (e.type === 'checkout') s.checkouts++; }
  }
  const out = (a) => {
    const visitors = a.visitors.size;
    return { visitors, views: a.views, clicks: a.clicks, clickers: a.clickers.size, ctr: visitors ? a.clickers.size / visitors : null, checkout: a.checkout.size, checkout_rate: visitors ? a.checkout.size / visitors : 0, signups: a.signups.size };
  };
  return {
    days: d, since, page_id: page_id || null,
    totals: out(total),
    series: [...series.values()].map((s) => ({ day: s.day, visitors: s.visitors.size, views: s.views, clicks: s.clicks, checkouts: s.checkouts })),
    pages: scope.map((p) => ({ ...p, ...out(per.get(p.id)) })),
    published: pages.filter((p) => p.status === 'published').length,
    all_pages: pages.map((p) => ({ id: p.id, title: p.title, status: p.status })),
  };
}

export default (r) => {
  // Templates (static routes first so they win over /:id).
  r.get('/api/pages/templates', () => ({ kinds: KINDS, categories: CATEGORIES, pages: templateList(), funnels: funnelList() }));
  r.get('/api/pages/templates/:id/preview', ({ res, params }) => {
    const t = getTemplate(params.id);
    if (!t) throw new HttpError(404, 'Template not found');
    sendHtml(res, t.html, { 'Cache-Control': 'public, max-age=300', ...sandboxed });
  });
  r.get('/api/pages/analytics', ({ brandId, query }) => analytics(brandId, query));

  r.get('/api/pages', ({ brandId, allBrands }) => listPages(brandId, allBrands));
  r.post('/api/pages/generate', async ({ brandId, json }) => {
    const b = await json();
    if (!brandId) throw new HttpError(400, 'Pick a brand first');
    try {
      const { pages, funnel, done } = await createBuild(brandId, b);
      done.catch(() => {});
      return { pages, funnel };
    } catch (e) { throw new HttpError(e.status || 500, e.message); }
  });

  r.get('/api/pages/:id', ({ params }) => fullPage(params.id));
  r.get('/api/pages/:id/html', ({ res, params }) => {
    const p = must(getPage(params.id));
    sendHtml(res, p.html || '<!DOCTYPE html><html><body style="font-family:system-ui;color:#999;display:flex;align-items:center;justify-content:center;height:100vh">Building…</body></html>', sandboxed);
  });
  r.patch('/api/pages/:id', async ({ params, json }) => {
    const p = must(getPage(params.id));
    const b = await json();
    const patch = { updated_at: now() };
    if (typeof b.title === 'string' && b.title.trim()) patch.title = b.title.trim().slice(0, 200);
    if (typeof b.slug === 'string' && b.slug !== p.slug) {
      const s = b.slug.trim().toLowerCase();
      if (!SLUG_RX.test(s)) throw new HttpError(400, 'Use lowercase letters, numbers and dashes for the link');
      if (db.prepare('SELECT 1 FROM pages WHERE slug=? AND id!=?').get(s, p.id)) throw new HttpError(409, 'That link is taken');
      patch.slug = s;
    }
    if (typeof b.html === 'string' && b.html !== p.html) {
      patch.html = cleanHtml(b.html);
      patch.error = null;
      patch.status = settledStatus(p);
      saveVersion(p.id, patch.html, b.note || 'Edited by hand');
    }
    update('pages', p.id, patch);
    if (patch.slug) renameSlugRefs(p, p.slug, patch.slug);
    bus.emit('page', pageSummary(getPage(p.id)));
    return fullPage(p.id);
  });
  r.delete('/api/pages/:id', ({ params }) => {
    const p = must(getPage(params.id));
    stopBuild(p.id);
    db.prepare('DELETE FROM page_versions WHERE page_id=?').run(p.id);
    db.prepare('DELETE FROM page_events WHERE page_id=?').run(p.id);
    db.prepare('DELETE FROM pages WHERE id=?').run(p.id);
    if (p.funnel_id && !db.prepare('SELECT 1 FROM pages WHERE funnel_id=?').get(p.funnel_id)) db.prepare('DELETE FROM funnels WHERE id=?').run(p.funnel_id);
    bus.emit('page', { id: p.id, deleted: true, brand_id: p.brand_id });
    return { ok: true };
  });
  r.post('/api/pages/:id/stop', ({ params }) => { stopBuild(params.id); return { ok: true }; });
  r.post('/api/pages/:id/duplicate', ({ params }) => {
    const p = must(getPage(params.id));
    const copy = { ...p, id: id('pg_'), title: `${p.title} (copy)`, slug: uniqueSlug(p.slug.replace(/-[a-z0-9]{4}$/, '')), status: p.html ? 'draft' : 'failed', funnel_id: null, step: null, published_at: null, progress: { steps: [], busy: null }, created_at: now(), updated_at: now() };
    insert('pages', copy);
    if (copy.html) saveVersion(copy.id, copy.html, `Duplicated from ${p.title}`);
    bus.emit('page', pageSummary(getPage(copy.id)));
    return pageSummary(getPage(copy.id));
  });
  r.get('/api/pages/:id/export', ({ req, res, params }) => {
    const p = must(getPage(params.id));
    if (!p.html) throw new HttpError(400, 'Nothing to export yet');
    const html = exportHtml(p.html, origin(req));
    sendHtml(res, html, { 'Content-Disposition': `attachment; filename="${p.slug || 'page'}.html"` });
  });

  // Edit + versions.
  r.post('/api/pages/:id/edit', async ({ params, json, brandId }) => {
    const b = await json();
    if (!String(b.instruction || '').trim()) throw new HttpError(400, 'Say what to change');
    try {
      const { page, version } = await editPage(params.id, { instruction: b.instruction, selection: b.selection, brandId });
      return { ...fullPage(page.id), version: { id: version.id, note: version.note, created_at: version.created_at } };
    } catch (e) { throw new HttpError(e.status || 500, e.message); }
  });
  r.get('/api/pages/:id/versions', ({ params }) => db.prepare('SELECT id, note, created_at, length(html) size FROM page_versions WHERE page_id=? ORDER BY created_at DESC').all(params.id));
  r.get('/api/pages/:id/versions/:versionId', ({ res, params }) => {
    const v = db.prepare('SELECT html FROM page_versions WHERE id=? AND page_id=?').get(params.versionId, params.id);
    if (!v) throw new HttpError(404, 'Version not found');
    sendHtml(res, v.html, sandboxed);
  });
  r.post('/api/pages/:id/restore/:versionId', ({ params }) => {
    const p = must(getPage(params.id));
    const v = db.prepare('SELECT * FROM page_versions WHERE id=? AND page_id=?').get(params.versionId, p.id);
    if (!v) throw new HttpError(404, 'Version not found');
    update('pages', p.id, { html: v.html, status: settledStatus(p), error: null, updated_at: now() });
    saveVersion(p.id, v.html, `Restored version from ${new Date(v.created_at).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })}`);
    bus.emit('page', pageSummary(getPage(p.id)));
    return fullPage(p.id);
  });

  // Publishing.
  r.post('/api/pages/:id/publish', async ({ req, params, json }) => {
    const p = must(getPage(params.id));
    if (!p.html) throw new HttpError(400, 'Build the page before publishing');
    const b = await json();
    const s = String(b.slug || p.slug || '').trim().toLowerCase();
    if (!SLUG_RX.test(s)) throw new HttpError(400, 'Use lowercase letters, numbers and dashes for the link');
    if (db.prepare('SELECT 1 FROM pages WHERE slug=? AND id!=?').get(s, p.id)) throw new HttpError(409, 'That link is taken');
    if (isBusy(p.id)) throw new HttpError(409, 'This page is still being worked on');
    update('pages', p.id, { slug: s, status: 'published', error: null, published_at: p.published_at || now(), updated_at: now() });
    renameSlugRefs(p, p.slug, s);
    bus.emit('page', pageSummary(getPage(p.id)));
    return { ...fullPage(p.id), public_url: `${origin(req)}/p/${s}` };
  });
  r.post('/api/pages/:id/unpublish', ({ params }) => {
    const p = must(getPage(params.id));
    update('pages', p.id, { status: 'draft', updated_at: now() });
    bus.emit('page', pageSummary(getPage(p.id)));
    return fullPage(p.id);
  });

  // Public pages + tracking.
  r.get('/p/:slug', ({ res, params, query }) => {
    const p = db.prepare('SELECT id, html, status, slug FROM pages WHERE slug=?').get(params.slug);
    if (!p || !p.html) throw new HttpError(404, 'Page not found');
    if (p.status !== 'published') {
      if (query.preview !== '1') throw new HttpError(404, 'This page is not published');
      return sendHtml(res, p.html, { 'X-Robots-Tag': 'noindex', ...sandboxed });
    }
    sendHtml(res, inject(p.html, trackingScript(p.slug)), sandboxed);
  });
  r.post('/api/p/:slug/event', async ({ req, params, json, res }) => {
    const p = db.prepare('SELECT id, status FROM pages WHERE slug=?').get(params.slug);
    if (!p || p.status !== 'published') throw new HttpError(404, 'Page not found');
    const b = await json();
    if (!EVENT_TYPES.has(b.type)) throw new HttpError(400, 'Unknown event type');
    const data = b.data && typeof b.data === 'object' ? JSON.stringify(b.data).slice(0, 2000) : null;
    // Sandboxed pages have no storage, so the script may send no visitor id: fall back to a daily hash of IP + browser.
    const visitor = String(b.visitor || '').slice(0, 64) || crypto.createHash('sha256').update(`${req.socket?.remoteAddress}|${req.headers['user-agent']}|${now().slice(0, 10)}`).digest('hex').slice(0, 16);
    insert('page_events', { id: id('pe_'), page_id: p.id, type: b.type, data, visitor, at: now() });
    res.writeHead(204); res.end();
  });

  // Asset helper for the editor: product images the page can use.
  r.get('/api/pages/:id/images', ({ params }) => {
    const p = must(getPage(params.id));
    if (!p.product_id) return [];
    return db.prepare("SELECT id FROM assets WHERE product_id=? AND role='product' ORDER BY created_at").all(p.product_id).map((a) => getAsset(a.id));
  });
};
