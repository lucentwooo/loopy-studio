import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.LB_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-survey-test-'));
const { migrate, insert, now } = await import('../lib/db.js');
migrate();
const { createRouter } = await import('../lib/http.js');
const mod = await import('../routes/survey.js');
const router = createRouter();
mod.default(router);
insert('brands', { id: 'b1', name: 'Acme Oats', colors: [], rules: [], created_at: now() });

const call = async (method, url, { brandId = 'b1', body } = {}) => {
  const u = new URL(url, 'http://x');
  const m = router.match(method, u.pathname);
  return m.handler({ params: m.params, query: Object.fromEntries(u.searchParams), brandId, json: async () => body });
};

test('maps other tools\' free-text answers to channels', () => {
  assert.equal(mod.channelOf('Saw an IG ad'), 'Facebook or Instagram');
  assert.equal(mod.channelOf('tiktok'), 'TikTok');
  assert.equal(mod.channelOf('my mate told me'), 'Friend or family');
  assert.equal(mod.channelOf('billboard'), 'Other');
});

test('imports a CSV export, skips blanks and repeat orders, and summarises', async () => {
  const csv = 'Order ID,Created At,How did you hear about us?\n1001,2026-12-01,Instagram\n1002,2026-12-02,"Friend, at the gym"\n1003,2026-12-02,\n1001,2026-12-03,TikTok\n1004,2026-12-04,TikTok\n';
  const r = await call('POST', '/api/survey/import', { body: { csv } });
  assert.equal(r.added, 3);
  assert.equal(r.skipped, 2);
  assert.equal(r.total, 3);
  const s = await call('GET', '/api/survey');
  assert.deepEqual(s.channels.map((c) => c.answer).sort(), ['Facebook or Instagram', 'Friend or family', 'TikTok']);
  assert.ok(s.link.endsWith('/p/survey/b1'));
});

test('parses quoted CSV fields', () => {
  assert.deepEqual(mod.parseCsv('a,b\n"x, y","he said ""hi"""\n'), [['a', 'b'], ['x, y', 'he said "hi"']]);
});
