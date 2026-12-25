// "How Buyers Heard of You": a built-in post-purchase survey (public page to link or embed on the order
// confirmation page), answer storage, CSV import for exports from other survey tools, and a summary
// for the product page. Works without any connector.
import { db, id, now, insert } from '../lib/db.js';
import { HttpError, readBody } from '../lib/http.js';

export const CHANNELS = ['Facebook or Instagram', 'TikTok', 'YouTube', 'Google search', 'Friend or family', 'Podcast', 'Influencer or creator', 'Other'];
const MAX = 500;

const brandOf = (bid) => db.prepare('SELECT id, name FROM brands WHERE id=?').get(bid);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = (s, n = 200) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Maps a free-text answer from another survey tool onto our channels ("IG ad" → Facebook or Instagram). */
export function channelOf(raw) {
  const s = clean(raw).toLowerCase();
  if (!s) return null;
  const rules = [
    [/facebook|instagram|\bfb\b|\big\b|meta|reels?/, 'Facebook or Instagram'],
    [/tik ?tok/, 'TikTok'],
    [/you ?tube|\byt\b/, 'YouTube'],
    [/google|search|bing/, 'Google search'],
    [/friend|family|word of mouth|partner|wife|husband|mate|colleague|referr/, 'Friend or family'],
    [/podcast|spotify|radio/, 'Podcast'],
    [/influenc|creator|ambassador|athlete/, 'Influencer or creator'],
  ];
  for (const [rx, ch] of rules) if (rx.test(s)) return ch;
  return 'Other';
}

export function summary(brandId, productId) {
  const where = ['brand_id=?'], args = [brandId];
  if (productId) { where.push('(product_id=? OR product_id IS NULL)'); args.push(productId); }
  const rows = db.prepare(`SELECT answer, COUNT(*) n FROM survey_answers WHERE ${where.join(' AND ')} GROUP BY answer ORDER BY n DESC`).all(...args);
  const total = rows.reduce((a, r) => a + r.n, 0);
  const others = db.prepare(`SELECT other_text FROM survey_answers WHERE ${where.join(' AND ')} AND answer='Other' AND other_text IS NOT NULL ORDER BY created_at DESC LIMIT 20`).all(...args).map((r) => r.other_text);
  return { total, channels: rows.map((r) => ({ answer: r.answer, count: r.n, share: total ? r.n / total : 0 })), other_answers: others };
}

/** Minimal CSV parser (quotes, commas, newlines in quotes). */
export function parseCsv(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

function page(brand, productId, done) {
  const opts = CHANNELS.map((c, i) => `<label class="opt"><input type="radio" name="answer" value="${esc(c)}" ${i === 0 ? 'required' : ''}><span>${esc(c)}</span></label>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(brand.name)}: quick question</title>
<style>body{font:16px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:0;background:#f6f6f4;color:#141414}main{max-width:440px;margin:0 auto;padding:28px 20px}
h1{font-size:21px;margin:0 0 4px}p{margin:0 0 18px;color:#555}.opt{display:flex;gap:10px;align-items:center;background:#fff;border:1px solid #e2e2de;border-radius:12px;padding:12px 14px;margin:0 0 8px;cursor:pointer}
.opt:has(input:checked){border-color:#141414}input[type=text]{width:100%;box-sizing:border-box;font:inherit;padding:11px 12px;border:1px solid #e2e2de;border-radius:10px;margin:4px 0 14px}
button{width:100%;font:inherit;font-weight:600;padding:13px;border:0;border-radius:12px;background:#141414;color:#fff;cursor:pointer}.thanks{background:#fff;border-radius:14px;padding:22px;text-align:center}</style></head>
<body><main>${done ? `<div class="thanks"><h1>Thanks!</h1><p style="margin:0">That really helps.</p></div>` : `
<h1>How did you hear about ${esc(brand.name)}?</h1><p>One tap. It helps us know what's working.</p>
<form method="post">${opts}<input type="text" name="other_text" maxlength="200" placeholder="Other, or where exactly? (optional)">
<input type="hidden" name="product_id" value="${esc(productId || '')}"><input type="hidden" name="order_id" value=""><button>Send</button></form>
<script>var o=new URLSearchParams(location.search).get('order');if(o)document.querySelector('[name=order_id]').value=o;</script>`}</main></body></html>`;
}

function record(brandId, b, source = 'survey') {
  const answer = CHANNELS.includes(b.answer) ? b.answer : channelOf(b.answer);
  if (!answer) throw new HttpError(400, 'Pick an answer');
  const productId = b.product_id && db.prepare('SELECT 1 FROM products WHERE id=? AND brand_id=?').get(b.product_id, brandId) ? b.product_id : null;
  const orderId = clean(b.order_id, 80) || null;
  if (orderId && db.prepare('SELECT 1 FROM survey_answers WHERE brand_id=? AND order_id=?').get(brandId, orderId)) return { duplicate: true };
  const other = clean(b.other_text) || (answer === 'Other' && !CHANNELS.includes(b.answer) ? clean(b.answer) : '') || null;
  return insert('survey_answers', { id: id('sa_'), brand_id: brandId, product_id: productId, answer, other_text: other, order_id: orderId, source, created_at: b.created_at && !isNaN(Date.parse(b.created_at)) ? new Date(b.created_at).toISOString() : now() });
}

export default (r) => {
  // Public survey page (link it from the order confirmation page: /p/survey/<brand id>?order={{order number}}).
  r.get('/p/survey/:brandId', ({ res, params, query }) => {
    const brand = brandOf(params.brandId);
    if (!brand) throw new HttpError(404, 'Survey not found');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex' });
    res.end(page(brand, clean(query.product, 40), query.done === '1'));
  });
  r.post('/p/survey/:brandId', async ({ req, res, params }) => {
    const brand = brandOf(params.brandId);
    if (!brand) throw new HttpError(404, 'Survey not found');
    const raw = (await readBody(req, 16 * 1024)).toString('utf8');
    const b = Object.fromEntries(new URLSearchParams(raw));
    record(brand.id, b);
    res.writeHead(303, { Location: `/p/survey/${encodeURIComponent(brand.id)}?done=1` });
    res.end();
  });

  r.get('/api/survey', ({ brandId, query }) => {
    if (!brandId) throw new HttpError(400, 'Pick a brand first');
    return { ...summary(brandId, query.product_id || null), channels_offered: CHANNELS, link: `/p/survey/${encodeURIComponent(brandId)}` };
  });
  // Import an export from another survey tool. Finds the answer column by header ("how did you hear", "answer",
  // "response"), plus optional order and date columns.
  r.post('/api/survey/import', async ({ brandId, json }) => {
    if (!brandId) throw new HttpError(400, 'Pick a brand first');
    const b = await json();
    const rows = parseCsv(String(b.csv || ''));
    if (rows.length < 2) throw new HttpError(400, 'The CSV needs a header row and at least one answer');
    const head = rows[0].map((h) => h.trim().toLowerCase());
    const col = (rx) => head.findIndex((h) => rx.test(h));
    const ai = [col(/hear|channel|source|attribution/), col(/answer|response/)].find((i) => i >= 0);
    if (ai == null) throw new HttpError(400, 'No answer column found (looked for "hear", "channel", "source", "answer" or "response")');
    const oi = col(/order/), di = col(/date|created|time/), xi = col(/other|detail|comment/);
    let added = 0, skipped = 0;
    db.exec('BEGIN');
    try {
      for (const row of rows.slice(1, MAX * 20 + 1)) {
        const ans = row[ai];
        if (!clean(ans)) { skipped++; continue; }
        const r2 = record(brandId, { answer: ans, other_text: xi >= 0 && xi !== ai ? row[xi] : '', order_id: oi >= 0 ? row[oi] : '', created_at: di >= 0 ? row[di] : '', product_id: b.product_id }, 'import');
        if (r2.duplicate) skipped++; else added++;
      }
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return { added, skipped, ...summary(brandId, b.product_id || null) };
  });
};
