// The copy guide: one argument, used for written ads and spoken scripts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'loopy-copy-'));
process.env.LB_DATA_DIR = path.join(tmp, 'data');
process.env.LB_ENV_FILE = path.join(tmp, '.env.local');

const { COPY_GUIDE, COPY_CRAFT, SCRIPT_CRAFT, CLAIM_LINE } = await import('../lib/copywriting.js');
const count = (s, t) => s.split(t).length - 1;

test('chat gets both guides, with the shared parts said once', () => {
  assert.match(COPY_GUIDE, /## Writing ad copy/);
  assert.match(COPY_GUIDE, /## Writing scripts and voiceovers/);
  assert.equal(count(COPY_GUIDE, CLAIM_LINE), 1);
  assert.equal(count(COPY_GUIDE, '- The doubt:'), 1);
});

test('each guide stands alone where only one is used', () => {
  for (const g of [COPY_CRAFT, SCRIPT_CRAFT]) {
    assert.equal(count(g, CLAIM_LINE), 1);
    for (const part of ['The reader', 'What it costs them', 'The promise', 'The reason', 'The doubt', 'The proof']) assert.equal(count(g, `- ${part}:`), 1, part);
  }
});

test('the worked example keeps the guide\'s own limits', () => {
  assert.ok(/Headline: (.+)/.exec(COPY_CRAFT)[1].length <= 40);
  assert.ok(/Description: (.+)/.exec(COPY_CRAFT)[1].length <= 30);
  const words = COPY_CRAFT.split('"""')[1].trim().split(/\s+/).length;
  assert.ok(words >= 140 && words <= 200, `${words} words`);
  assert.doesNotMatch(COPY_GUIDE, /[\u2013\u2014]/);
});
