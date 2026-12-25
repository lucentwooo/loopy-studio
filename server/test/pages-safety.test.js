// Pages: sandboxed HTML responses, no stuck "building" pages (key checked first, restart recovery), and edits,
// restores and publishing that clear an old error.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-pages-safety-'));
process.env.LB_DATA_DIR = TMP;
process.env.LB_ENV_FILE = path.join(TMP, 'none.env');
delete process.env.OPENROUTER_API_KEY;

const { db, migrate, insert, now } = await import('../lib/db.js');
migrate();
const { createRouter } = await import('../lib/http.js');
const { templateList } = await import('../lib/pages-templates.js');
const { recoverAfterRestart } = await import('../lib/recovery.js');
const router = createRouter();
(await import('../routes/pages.js')).default(router);

function fakeRes() {
  const res = { status: 0, headers: {}, body: '', headersSent: false, writableEnded: false };
  res.writeHead = (s, h = {}) => { res.status = s; Object.assign(res.headers, h); res.headersSent = true; return res; };
  res.end = (b = '') => { res.body += b; res.writableEnded = true; };
  return res;
}
async function call(method, url, body = {}, brandId = 'b1') {
  const u = new URL(url, 'http://127.0.0.1');
  const m = router.match(method, u.pathname);
  assert.ok(m, `no route ${method} ${u.pathname}`);
  const res = fakeRes();
  try {
    const out = await m.handler({ req: { headers: { host: '127.0.0.1:48174' }, socket: {} }, res, params: m.params, query: Object.fromEntries(u.searchParams), brandId, json: async () => body });
    return { status: res.status || 200, body: out, res };
  } catch (e) { return { status: e.status || 500, body: { error: e.message }, res }; }
}

insert('brands', { id: 'b1', name: 'Acme', colors: [], rules: [], created_at: now() });
const page = (pid, fields) => insert('pages', { id: pid, brand_id: 'b1', kind: 'custom', title: pid, slug: pid, html: '<html><body><script>fetch("/api/brands")</script>Hi</body></html>', status: 'draft', progress: { steps: [], busy: null }, created_at: now(), updated_at: now(), ...fields });

test('published pages, previews and versions are served with a sandbox CSP', async () => {
  page('pub', { status: 'published' });
  page('drf', {});
  insert('page_versions', { id: 'v1', page_id: 'drf', html: '<p>v1</p>', note: 'n', created_at: now() });
  const csp = "sandbox allow-scripts allow-forms allow-popups; frame-ancestors 'self'";
  const tpl = templateList()[0];
  for (const url of ['/p/pub', '/p/drf?preview=1', '/api/pages/drf/html', '/api/pages/drf/versions/v1', ...(tpl ? [`/api/pages/templates/${tpl.id}/preview`] : [])]) {
    const r = await call('GET', url);
    assert.equal(r.res.headers['Content-Security-Policy'], csp, url);
  }
  // The tracking script works without storage (opaque origin) and sends a CORS-simple request.
  const html = (await call('GET', '/p/pub')).res.body;
  assert.match(html, /try\{v=localStorage/);
  assert.match(html, /type:'text\/plain'/);
  assert.ok(!html.includes("type:'application/json'"));
});

test('tracking events without a visitor id get a stable one from the request', async () => {
  const r = await call('POST', '/api/p/pub/event', { type: 'view' });
  assert.equal(r.res.status, 204);
  const ev = db.prepare("SELECT visitor FROM page_events WHERE page_id='pub'").all();
  assert.equal(ev.length, 1);
  assert.match(ev[0].visitor, /^[0-9a-f]{16}$/);
});

test('generate without an OpenRouter key is refused before any page row exists', async () => {
  const before = db.prepare('SELECT COUNT(*) n FROM pages').get().n;
  const r = await call('POST', '/api/pages/generate', { mode: 'scratch', prompt: 'A page for our shake' });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /OpenRouter key/);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM pages').get().n, before);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM funnels').get().n, 0);
});

test('restart recovery: building pages become draft (with HTML) or failed; runs fail', () => {
  page('stuck_html', { status: 'building', progress: { busy: 'building', steps: [{ key: 'plan', status: 'running' }] } });
  page('stuck_empty', { status: 'building', html: null });
  insert('runs', { id: 'r1', kind: 'chat', status: 'running', created_at: now() });
  recoverAfterRestart();
  const g = (pid) => db.prepare('SELECT status, error, progress FROM pages WHERE id=?').get(pid);
  assert.equal(g('stuck_html').status, 'draft');
  assert.equal(g('stuck_empty').status, 'failed');
  assert.match(g('stuck_empty').error, /restart/);
  const prog = JSON.parse(g('stuck_html').progress);
  assert.equal(prog.busy, null);
  assert.equal(prog.steps[0].status, 'error');
  assert.equal(db.prepare("SELECT status FROM runs WHERE id='r1'").get().status, 'failed');
});

test('hand edit, restore and publish clear the old error and leave a usable status', async () => {
  page('broken', { status: 'failed', error: 'Model timed out', html: null });
  const e = await call('PATCH', '/api/pages/broken', { html: '<html><body>Fixed by hand</body></html>' });
  assert.equal(e.status, 200);
  const st = () => ({ ...db.prepare("SELECT status, error FROM pages WHERE id='broken'").get() });
  let p = st();
  assert.deepEqual(p, { status: 'draft', error: null });

  db.prepare("UPDATE pages SET status='failed', error='Edit failed' WHERE id='broken'").run();
  const v = db.prepare("SELECT id FROM page_versions WHERE page_id='broken'").get();
  assert.equal((await call('POST', `/api/pages/broken/restore/${v.id}`)).status, 200);
  p = st();
  assert.deepEqual(p, { status: 'draft', error: null });

  db.prepare("UPDATE pages SET error='Old problem' WHERE id='broken'").run();
  const pub = await call('POST', '/api/pages/broken/publish', {});
  assert.equal(pub.status, 200);
  p = st();
  assert.deepEqual(p, { status: 'published', error: null });
});
