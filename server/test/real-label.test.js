import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.LB_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-label-'));
const { migrate } = await import('../lib/db.js');
migrate();
const { settlePick, sheetGroups, realLabel, fixLabel, stillFixes, touchUpStill } = await import('../lib/images-ads.js');

test('a picked set keeps the chosen order, drops repeats and unknown ads, and is topped up to size', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(settlePick([4, 2, 4, 9, 0, '5'], ids, 3), ['d', 'b', 'e']);
  assert.deepEqual(settlePick([3], ids, 3), ['c', 'a', 'b']);
  assert.deepEqual(settlePick(null, ids, 2), ['a', 'b']);
  assert.deepEqual(settlePick([1, 2, 3, 4, 5], ids, 2), ['a', 'b']);
});

test('the label step leaves an ad alone when there is no product photo to match', async () => {
  const r = await realLabel('a_missing', null);
  assert.equal(r.ok, false);
  await assert.rejects(() => fixLabel('a_missing'), /not found/i);
});

test('every ad lands on exactly one sheet and there are never more than eight sheets', () => {
  for (const n of [1, 7, 8, 9, 20, 32]) {
    const g = sheetGroups(n, 8);
    assert.ok(g.length <= 8);
    assert.deepEqual(g.flat(), Array.from({ length: n }, (_, i) => i + 1));
    assert.ok(Math.max(...g.map((x) => x.length)) - Math.min(...g.map((x) => x.length)) <= 1);
  }
});

test('still repairs keep known fixes with sane numbers and nothing else', async () => {
  const box = [0.1, 0.2, 0.5, 0.6];
  assert.deepEqual(stillFixes([
    { fix: 'white', box, to: 246, shell: 'x' }, { fix: 'white' }, { fix: 'white', box: [0.5, 0.2, 0.1, 0.6] }, { fix: 'erase', box },
    { fix: 'height', box, base: 0.55, by: 0.75 }, { fix: 'height', box, base: 0.1, by: 0.75 }, { fix: 'measure', x: 0.1, from: 0.6, to: 0.2 }, null,
  ]), [{ fix: 'white', box, to: 246 }, { fix: 'height', box, base: 0.55, by: 0.75 }]);
  assert.equal(stillFixes([{ fix: 'swap', box: [0, 0.1, 1, 0.9], divider: [0.5, 0.51] }, { fix: 'swap', box: [0, 0.1, 1, 0.9], divider: [0.5, 0.4] }, { fix: 'swap', box }]).length, 1);
  assert.equal(stillFixes([{ fix: 'tint', box, from: [80, 110, 170], to: [120, 118, 115] }, { fix: 'tint', box, from: [80, 110], to: [1, 2, 3] }]).length, 1);
  assert.equal(stillFixes([{ fix: 'move', box, by: [0.05, 0] }, { fix: 'move', box, by: 0.05 }]).length, 1);
  assert.equal(stillFixes([{ fix: 'slide', box, by: -0.04, from: 0.4 }, { fix: 'slide', box, by: 0 }, { fix: 'slide', box, by: 0.5 }]).length, 1);
  assert.equal(stillFixes([{ fix: 'patch', box, from: [0.2, 0.3] }, { fix: 'patch', box, from: [2, 0.3] }]).length, 1);
  assert.deepEqual(stillFixes('nope'), []);
  await assert.rejects(() => touchUpStill('a_missing', [{ fix: 'calm' }]), /not found/i);
});
