// .env.local parsing (inline comments, export) and saving provider keys from Settings: file mode 0600, other lines
// kept, applied without a restart, and no endpoint ever returns a key value.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-keys-test-'));
const ENV = path.join(TMP, '.env.local');
fs.writeFileSync(ENV, '# my settings\nexport LB_CHAT_MODEL=some/model # chosen by hand\nPORT=48999\nKIE_API_KEY="old-kie-key-123" # old\n\nOTHER_THING=keep me\n');
process.env.LB_ENV_FILE = ENV;
process.env.LB_DATA_DIR = path.join(TMP, 'data');
delete process.env.OPENROUTER_API_KEY;
delete process.env.KIE_API_KEY;
delete process.env.REVANA_API_KEY;
delete process.env.LB_MEDIA_PROVIDER;
delete process.env.LB_CHAT_MODEL;

const { parseEnv, config, env } = await import('../lib/env.js');
const { migrate } = await import('../lib/db.js');
migrate();
const { createRouter } = await import('../lib/http.js');
const router = createRouter();
(await import('../routes/settings.js')).default(router);
(await import('../routes/core.js')).default(router);

async function call(method, url, body) {
  const m = router.match(method, url);
  assert.ok(m, `no route ${method} ${url}`);
  try { return { status: 200, body: await m.handler({ params: m.params, query: {}, brandId: null, json: async () => body }) }; } catch (e) { return { status: e.status || 500, body: { error: e.message } }; }
}

test('parses export, quotes and inline comments', () => {
  assert.deepEqual(parseEnv('export A=1 # note\nB="x # y" # z\nC=a#b\n# D=2\nE=\'q\'\n  F = v  \n'), { A: '1', B: 'x # y', C: 'a#b', E: 'q', F: 'v' });
  assert.equal(env('LB_CHAT_MODEL'), 'some/model');
  assert.equal(config.kieKey(), 'old-kie-key-123');
  assert.equal(config.openrouterKey(), '');
});

test('PUT /api/workspace/provider-keys saves to .env.local (0600), keeps other lines, applies at once', async () => {
  const OR = 'sk-or-v1-abcdefabcdef1234567890';
  const r = await call('PUT', '/api/workspace/provider-keys', { openrouter: `  ${OR} `, kie: 'new-kie-key-456' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, keys: { openrouter: { present: true, source: 'file' }, kie: { present: true, source: 'file' }, revana: { present: false, source: null } } });
  assert.equal(fs.statSync(ENV).mode & 0o777, 0o600);
  const text = fs.readFileSync(ENV, 'utf8');
  assert.match(text, /^# my settings$/m);
  assert.match(text, /^export LB_CHAT_MODEL=some\/model # chosen by hand$/m);
  assert.match(text, /^PORT=48999$/m);
  assert.match(text, /^OTHER_THING=keep me$/m);
  assert.match(text, /^KIE_API_KEY=new-kie-key-456$/m); // replaced in place
  assert.equal(text.match(/KIE_API_KEY/g).length, 1);
  assert.match(text, new RegExp(`^OPENROUTER_API_KEY=${OR}$`, 'm'));
  // No restart needed.
  assert.equal(config.openrouterKey(), OR);
  assert.equal(config.kieKey(), 'new-kie-key-456');

  // Key values never come back from any settings/status endpoint.
  for (const [m, u] of [['GET', '/api/workspace/general'], ['GET', '/api/workspace/provider-keys'], ['GET', '/api/health']]) {
    const out = JSON.stringify((await call(m, u)).body);
    assert.ok(!out.includes(OR) && !out.includes('new-kie-key-456'), `${u} leaked a key`);
  }
  assert.deepEqual((await call('GET', '/api/workspace/general')).body.keys, { ai: true, openrouter: true, kie: true, revana: false, media: true });
});

test('null removes a key, a missing field leaves it, bad values are refused', async () => {
  const r = await call('PUT', '/api/workspace/provider-keys', { kie: null });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.keys.kie, { present: false, source: null });
  assert.equal(r.body.keys.openrouter.present, true);
  assert.equal(config.kieKey(), '');
  assert.ok(!fs.readFileSync(ENV, 'utf8').includes('KIE_API_KEY'));
  assert.equal(fs.statSync(ENV).mode & 0o777, 0o600);
  for (const bad of [{ openrouter: 'has space in it' }, { openrouter: 'short' }, { openrouter: 'abc"def#ghijk' }, { kie: 42 }, {}, []]) {
    const x = await call('PUT', '/api/workspace/provider-keys', bad);
    assert.equal(x.status, 400, JSON.stringify(bad));
  }
  assert.ok(!JSON.stringify((await call('PUT', '/api/workspace/provider-keys', { openrouter: 'x y' })).body).includes('x y'));
});

test('creates .env.local with mode 0600 when there is none', async () => {
  fs.rmSync(ENV);
  const r = await call('PUT', '/api/workspace/provider-keys', { kie: 'fresh-kie-key-789' });
  assert.equal(r.status, 200);
  assert.equal(fs.statSync(ENV).mode & 0o777, 0o600);
  assert.equal(fs.readFileSync(ENV, 'utf8'), 'KIE_API_KEY=fresh-kie-key-789\n');
});
