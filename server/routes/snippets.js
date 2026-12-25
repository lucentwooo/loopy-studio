// Snippets: saved prompts, inserted in chat with "/". Scope "mine" or "team"; brand-scoped (NULL brand = everywhere).
import { db, id, now, insert, update } from '../lib/db.js';
import { HttpError } from '../lib/http.js';

const get = (sid) => db.prepare('SELECT * FROM snippets WHERE id=?').get(sid);

export default (r) => {
  r.get('/api/snippets', ({ brandId, allBrands, query }) => {
    const where = allBrands ? ['1=1'] : ['(brand_id=? OR brand_id IS NULL)'];
    const args = allBrands ? [] : [brandId || ''];
    if (query.scope === 'mine' || query.scope === 'team') { where.push('scope=?'); args.push(query.scope); }
    if (query.q) { where.push('(title LIKE ? OR body LIKE ?)'); args.push(`%${query.q}%`, `%${query.q}%`); }
    const order = query.sort === 'created' ? 'created_at DESC' : query.sort === 'title' ? 'title COLLATE NOCASE' : 'COALESCE(last_used_at, created_at) DESC';
    return db.prepare(`SELECT * FROM snippets WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 500`).all(...args);
  });
  // Starter snippets built from the brand's first product, minus ones already saved (matched by title).
  r.get('/api/snippets/ideas', ({ brandId }) => {
    const p = brandId ? db.prepare("SELECT name, handle FROM products WHERE brand_id=? AND status!='failed' ORDER BY created_at LIMIT 1").get(brandId) : null;
    const at = p ? `@${p.handle || p.name}` : '@Product';
    const have = new Set(db.prepare('SELECT title FROM snippets WHERE brand_id=? OR brand_id IS NULL').all(brandId || '').map((x) => x.title.toLowerCase()));
    return [
      { title: 'Hooks from reviews', body: `Write 10 scroll-stopping hooks for ${at} using only words and phrases customers use in its reviews. Group them by the pain or desire they hit.` },
      { title: 'Angle sprint', body: `Find 5 distinct ad angles for ${at}. For each: the buyer tension, the promise, a short headline and the proof we can show.` },
      { title: 'Static ad brief', body: `Brief 3 static ads for ${at}: concept name, headline, subhead, composition and the one fact each ad leans on. No claims that are not in the product facts.` },
      { title: 'UGC script', body: `Write a 30-second UGC script for ${at}: hook in the first 2 seconds, problem, product moment, proof, call to action. Mark each line with its shot.` },
      { title: 'Competitor teardown', body: `Research the top 3 competitors to ${at}. Compare their offer, price, main claim and the ads they run most. Where can we win?` },
      { title: 'Landing page critique', body: `Review our product page for ${at} on mobile like a CRO expert. List the 5 biggest conversion leaks and an A/B test for each.` },
    ].filter((x) => !have.has(x.title.toLowerCase()));
  });
  r.get('/api/snippets/:id', ({ params }) => get(params.id) || (() => { throw new HttpError(404, 'Snippet not found'); })());
  r.post('/api/snippets', async ({ json, brandId }) => {
    const b = await json();
    const body = String(b.body || '').trim();
    if (!body) throw new HttpError(400, 'body is required');
    const title = String(b.title || '').trim() || body.replace(/\s+/g, ' ').slice(0, 48);
    const s = { id: id('sn_'), brand_id: b.global ? null : brandId, title, body, scope: b.scope === 'team' ? 'team' : 'mine', created_at: now() };
    insert('snippets', s);
    return get(s.id);
  });
  r.patch('/api/snippets/:id', async ({ params, json }) => {
    if (!get(params.id)) throw new HttpError(404, 'Snippet not found');
    const b = await json();
    const f = {};
    if (typeof b.title === 'string') f.title = b.title.trim() || 'Untitled';
    if (typeof b.body === 'string') { if (!b.body.trim()) throw new HttpError(400, 'body is required'); f.body = b.body; }
    if (b.scope === 'mine' || b.scope === 'team') f.scope = b.scope;
    update('snippets', params.id, f);
    return get(params.id);
  });
  r.delete('/api/snippets/:id', ({ params }) => { db.prepare('DELETE FROM snippets WHERE id=?').run(params.id); return { ok: true }; });
  r.post('/api/snippets/:id/used', ({ params }) => { update('snippets', params.id, { last_used_at: now() }); return get(params.id) || { ok: true }; });
};
