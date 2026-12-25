// Server robustness fixes from the pre-release QA pass: validation and 404s, skills path safety, video edit
// clamping, packshot needs a photo, caption dedupe and SRT timing, strategist dates, connectors, chats.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-server-fixes-'));
process.env.LB_DATA_DIR = path.join(TMP, 'data');
process.env.LB_ENV_FILE = path.join(TMP, 'none.env');
delete process.env.OPENROUTER_API_KEY;
delete process.env.KIE_API_KEY;

const { db, migrate, insert, now } = await import('../lib/db.js');
migrate();
const { createRouter } = await import('../lib/http.js');
const router = createRouter();
for (const f of ['videos.js', 'products.js', 'assets.js', 'connectors.js', 'chat.js', 'strategist.js']) (await import(`../routes/${f}`)).default(router);

async function call(method, url, body = {}, { brandId = 'b1', raw } = {}) {
  const u = new URL(url, 'http://127.0.0.1');
  const m = router.match(method, u.pathname);
  assert.ok(m, `no route ${method} ${u.pathname}`);
  const req = raw !== undefined ? Object.assign(Readable.from([Buffer.from(raw)]), { headers: {} }) : { headers: {} };
  const res = { headersSent: false, writeHead() { this.headersSent = true; }, end() {} };
  try {
    return { status: 200, body: await m.handler({ req, res, params: m.params, query: Object.fromEntries(u.searchParams), brandId, json: async () => body }) };
  } catch (e) { return { status: e.status || 500, body: { error: e.message } }; }
}

insert('brands', { id: 'b1', name: 'Acme', colors: [], rules: [], created_at: now() });
insert('products', { id: 'p1', brand_id: 'b1', name: 'Shake', status: 'ready', created_at: now() });
insert('products', { id: 'p2', brand_id: 'b1', name: 'Bar', status: 'ready', created_at: now() });
const asset = (aid, fields) => insert('assets', { id: aid, brand_id: 'b1', kind: 'image', role: 'product', path: `x/${aid}.jpg`, created_at: now(), ...fields });
asset('img_p1', { product_id: 'p1' });
asset('img_p2', { product_id: 'p2' });

test('S2: skill files reached through a symlink that leaves the skill folder are refused', async () => {
  const fix = path.join(TMP, 'skills-fix');
  const dir = path.join(fix, 'brand', '.claude', 'skills', 'demo');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), '---\nname: Demo\ndescription: Demo skill\n---\n\nSteps.\n');
  fs.writeFileSync(path.join(dir, 'notes.md'), '# notes\n');
  fs.writeFileSync(path.join(fix, 'secret.md'), 'top secret\n');
  fs.symlinkSync(path.join(fix, 'secret.md'), path.join(dir, 'leak.md'));
  insert('brands', { id: 'b_sk', name: 'Skills', skills_dir: path.join(fix, 'brand'), colors: [], rules: [], created_at: now() });
  const { readSkillFile } = await import('../lib/skills.js');
  assert.match(readSkillFile('b_sk', 'demo', 'notes.md'), /notes/);
  assert.throws(() => readSkillFile('b_sk', 'demo', 'leak.md'), /outside/);
  assert.throws(() => readSkillFile('b_sk', 'demo', '../../../../secret.md'), /outside/);
});

test('S4: edit segments are clamped to the clip; none left is a 400, not an empty mp4', async () => {
  const { clampSegments } = await import('../lib/video-ffmpeg.js');
  assert.deepEqual(clampSegments([{ start: -1, end: 3 }, { start: 8, end: 20 }, { start: 12, end: 15 }], 10), [{ start: 0, end: 3 }, { start: 8, end: 10 }]);
  insert('assets', { id: 'vid1', brand_id: 'b1', kind: 'video', role: 'generated', path: 'x/v.mp4', duration: 10, created_at: now() });
  const r = await call('POST', '/api/videos/vid1/edit', { segments: [{ start: 12, end: 15 }, { start: 20, end: 30 }] });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /Nothing left to keep/);
});

test('S5 + S17: packshot needs a product photo; caption dedupe respects style', async () => {
  const { createVersion } = await import('../lib/video-versions.js');
  insert('assets', { id: 'vid2', brand_id: 'b1', kind: 'video', role: 'generated', path: 'x/v2.mp4', duration: 8, created_at: now() });
  for (const type of ['packshot', 'ad_finish']) {
    await assert.rejects(createVersion({ assetId: 'vid2', type, brandId: 'b1' }), (e) => e.status === 400 && /product photo/.test(e.message));
  }
  insert('assets', { id: 'vid2_bold', brand_id: 'b1', kind: 'video', role: 'generated', path: 'x/v2b.mp4', parent_id: 'vid2', meta: { version: 'captions', chain: ['captions'], options: { style: 'bold' } }, created_at: now() });
  const same = await createVersion({ assetId: 'vid2', type: 'captions', options: { style: 'bold' }, brandId: 'b1' });
  assert.equal(same.existing, true);
  assert.equal(same.asset.id, 'vid2_bold');
  const other = await createVersion({ assetId: 'vid2', type: 'captions', options: { style: 'yellow' }, brandId: 'b1' });
  assert.equal(other.existing, false);
  assert.ok(other.job?.id);
});

test('S17: the last SRT cue never ends after the video', async () => {
  const { toSrt, captionGroups } = await import('../lib/video-whisper.js');
  const words = [{ text: 'Hello', start: 0, end: 0.4 }, { text: 'there.', start: 0.5, end: 0.9 }, { text: 'Bye', start: 4.9, end: 4.95 }];
  const srt = toSrt(captionGroups(words), { duration: 5 });
  assert.match(srt, /00:00:04,900 --> 00:00:05,000\nBye/);
  assert.ok(!toSrt([{ start: 6, end: 7, text: 'late' }], { duration: 5 }).includes('late'));
});

test('S7: memories, products and ZIP export validate their input', async () => {
  assert.equal((await call('POST', '/api/memories', {})).status, 400);
  assert.equal((await call('POST', '/api/memories', { text: '   ' })).status, 400);
  assert.equal((await call('POST', '/api/memories', { text: 'Use Australian spelling' })).status, 200);
  assert.equal((await call('PATCH', '/api/memories/nope', { text: 'x' })).status, 404);
  assert.equal((await call('PATCH', '/api/products/nope', { name: 'x' })).status, 404);
  assert.equal((await call('POST', '/api/products/nope/refresh')).status, 404);
  const wrongHero = await call('PATCH', '/api/products/p1', { hero_asset_id: 'img_p2' });
  assert.equal(wrongHero.status, 400);
  assert.equal((await call('PATCH', '/api/products/p1', { hero_asset_id: 'img_p1' })).body.hero_asset_id, 'img_p1');
  for (const url of ['not a url', 'ftp://x.com/a', 'javascript:alert(1)']) assert.equal((await call('POST', '/api/products', { url })).status, 400, url);
  assert.equal((await call('PATCH', '/api/products/p1', { url: 'nope' })).status, 400);
  const zipDirs = () => fs.readdirSync(process.env.LB_DATA_DIR).filter((f) => f.startsWith('zip-')).length;
  const z = await call('POST', '/api/assets/zip', { ids: ['missing1', 'img_p1'] }); // img_p1 has no file on disk
  assert.equal(z.status, 404);
  assert.equal(zipDirs(), 0);
});

test('S7: a CSV without "Amount spent" lists every header it found', async () => {
  const r = await call('POST', '/api/strategist/csv', {}, { raw: 'Ad name,Reach,Impressions,Link clicks,Results,Cost per result,Ends,Starts,Frequency,CPM,CTR,Delivery,Budget\nA,1,2,3,4,5,6,7,8,9,10,11,12\n' });
  assert.equal(r.status, 400);
  for (const h of ['Ad name', 'Reach', 'Impressions', 'Budget', 'Delivery']) assert.ok(r.body.error.includes(`"${h}"`), h);
  assert.match(r.body.error, /"Amount spent" is missing/);
});

test('S8: CSV dates are day-first when any first number is over 12, and invalid dates are null', async () => {
  const { normDate, dateOrder, performanceFromCsv } = await import('../lib/meta.js');
  assert.equal(normDate('3/5/2024'), '2024-03-05');
  assert.equal(normDate('3/5/2024', 'dmy'), '2024-05-03');
  assert.equal(normDate('13/5/2024'), null);
  assert.equal(normDate('2/30/2024'), null);
  assert.equal(normDate('2024-13-01'), null);
  assert.equal(normDate('2024-05-03'), '2024-05-03');
  assert.equal(dateOrder(['1/2/2024', '25/2/2024']), 'dmy');
  assert.equal(dateOrder(['1/2/2024', '12/2/2024']), 'mdy');
  const { rows } = performanceFromCsv('Day,Ad name,Amount spent\n01/02/2024,A,5\n25/02/2024,B,6\n');
  assert.deepEqual(rows.map((r) => r.date), ['2024-02-01', '2024-02-25']);
});

test('S9: product data from the page is kept when the model step is skipped', async () => {
  const { pageProductData } = await import('../routes/products.js');
  const shop = { title: 'Choc Shake', price: 4999, description: '<p>A <b>tasty</b> shake.</p>', variants: [{ title: 'Chocolate' }, { title: 'Vanilla' }] };
  assert.deepEqual(pageProductData({ shop, ld: [], m: { title: 'ignored' } }), { name: 'Choc Shake', description: 'A tasty shake.', price: '49.99', variants: ['Chocolate', 'Vanilla'] });
  const ld = [{ '@type': 'Product', name: 'LD Shake', description: 'From JSON-LD', offers: [{ price: '39.00', priceCurrency: 'AUD', name: 'Big tub' }] }];
  assert.deepEqual(pageProductData({ shop: null, ld, m: {} }), { name: 'LD Shake', description: 'From JSON-LD', price: 'AUD 39.00', variants: ['Big tub'] });
  assert.equal(pageProductData({ shop: null, ld: [], m: { title: 'Meta title', description: 'Meta desc' } }).name, 'Meta title');
});

test('S10: only Meta and Shopify can be connected', async () => {
  const list = await call('GET', '/api/connectors');
  assert.deepEqual(list.body.map((c) => c.id), ['meta', 'shopify']);
  assert.equal((await call('POST', '/api/connectors/notion', { token: 'secret_abcdef123456' })).status, 404);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM connectors').get().n, 0);
});

test('S16: a normal chat needs a brand; incognito works without one', async () => {
  const r = await call('POST', '/api/chats', {}, { brandId: null });
  assert.equal(r.status, 400);
  assert.match(r.body.error, /Add a brand first/);
  assert.equal((await call('POST', '/api/chats', {}, { brandId: 'b_gone' })).status, 400);
  assert.equal((await call('POST', '/api/chats', { incognito: true }, { brandId: null })).status, 200);
  assert.equal((await call('POST', '/api/chats', {}, { brandId: 'b1' })).status, 200);
});
