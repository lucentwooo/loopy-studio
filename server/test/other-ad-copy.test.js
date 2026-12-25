import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.LB_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-other-copy-'));
const { db, migrate } = await import('../lib/db.js');
const { otherAdCopy } = await import('../lib/images-ads.js');

migrate();
db.exec('PRAGMA foreign_keys=OFF');
const add = (id, title, created, meta, product = 'p1') => db.prepare(
  "INSERT INTO assets (id, brand_id, product_id, kind, path, title, meta, created_at) VALUES (?, 'b1', ?, 'image', ?, ?, ?, ?)",
).run(id, product, `${id}.png`, title, JSON.stringify(meta), created);
const text = (t) => ({ copy: { headline: t, primary_text: t } });

test('a rewrite sees the other ads for the same product, newest writing first', () => {
  add('me', 'Mine', '2026-01-05', text('mine'));
  add('same', 'Mine', '2026-01-04', text('same ad, other size'));
  add('old', 'Old', '2026-01-01', { ...text('old, just rewritten'), copy_at: '2026-01-09' });
  add('new', 'New', '2026-01-03', text('new'));
  add('new2', 'New', '2026-01-02', text('new, earlier version'));
  add('gone', 'Gone', '2026-01-03', { ...text('gone'), archived: 1 });
  add('blank', 'Blank', '2026-01-03', {});
  add('else', 'Else', '2026-01-03', text('other product'), 'p2');
  const me = { id: 'me', brand_id: 'b1', product_id: 'p1', title: 'Mine' };
  assert.deepEqual(otherAdCopy(me).map((c) => c.headline), ['old, just rewritten', 'new']);
  assert.equal(otherAdCopy(me, 1).length, 1);
});
