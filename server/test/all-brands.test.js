// "All Brands" mode: list endpoints span brands, item writes run under the item's brand, creates are refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.LB_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-allbrands-test-'));
const { db, migrate, insert, now } = await import('../lib/db.js');
migrate();
const { createRouter } = await import('../lib/http.js');
const { applyBrandScope, PICK_BRAND } = await import('../lib/brand-scope.js');
const router = createRouter();
for (const f of ['chat.js', 'products.js', 'pages.js']) (await import(`../routes/${f}`)).default(router);

const A = 'b_a', B = 'b_b';
insert('brands', { id: A, name: 'Alpha', colors: [], rules: [], created_at: now() });
insert('brands', { id: B, name: 'Beta', colors: [], rules: [], created_at: now() });
insert('products', { id: 'p_a', brand_id: A, name: 'Alpha One', status: 'ready', created_at: now() });
insert('products', { id: 'p_b', brand_id: B, name: 'Beta One', status: 'ready', created_at: now() });
insert('chats', { id: 'c_a', brand_id: A, title: 'Alpha chat', created_at: now(), updated_at: now() });
insert('chats', { id: 'c_b', brand_id: B, title: 'Beta chat', created_at: now(), updated_at: now() });
insert('chats', { id: 'c_x', brand_id: null, title: 'Incognito', created_at: now(), updated_at: now() });

async function call(method, url, brand, body = {}) {
  const u = new URL(url, 'http://x');
  const m = router.match(method, u.pathname);
  assert.ok(m, `no route ${method} ${u.pathname}`);
  try {
    const ctx = applyBrandScope({ params: m.params, query: Object.fromEntries(u.searchParams), brandId: brand, json: async () => body }, method, u.pathname, m);
    return { status: 200, body: await m.handler(ctx), ctx };
  } catch (e) { return { status: e.status || 500, body: { error: e.message } }; }
}

test('lists show every brand in All Brands mode and one brand otherwise', async () => {
  const ids = (r) => r.body.map((x) => x.id).sort();
  assert.deepEqual(ids(await call('GET', '/api/chats', 'all')), ['c_a', 'c_b']); // incognito stays hidden
  assert.deepEqual(ids(await call('GET', '/api/chats', A)), ['c_a']);
  assert.deepEqual(ids(await call('GET', '/api/products', 'all')), ['p_a', 'p_b']);
  assert.deepEqual(ids(await call('GET', '/api/products', B)), ['p_b']);
  const items = (await call('GET', '/api/products', 'all')).body;
  assert.ok(items.every((p) => p.brand_id), 'items carry their brand');
});

test('creating under All Brands is refused with a clear message', async () => {
  for (const [m, u] of [['POST', '/api/chats'], ['POST', '/api/products'], ['POST', '/api/projects'], ['POST', '/api/pages/generate']]) {
    const r = await call(m, u, 'all', { name: 'x', url: 'https://example.com' });
    assert.equal(r.status, 400, `${m} ${u}`);
    assert.equal(r.body.error, PICK_BRAND);
  }
  assert.equal(db.prepare("SELECT COUNT(*) n FROM chats WHERE brand_id='all'").get().n, 0);
});

test('a write on an existing item runs under that item\'s brand', async () => {
  const r = await call('PATCH', '/api/chats/c_b', 'all', { pinned: 1 });
  assert.equal(r.status, 200);
  assert.equal(r.ctx.brandId, B);
  assert.equal(db.prepare('SELECT pinned FROM chats WHERE id=?').get('c_b').pinned, 1);
});
