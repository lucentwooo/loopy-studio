import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.LB_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-reply-test-'));
const { migrate } = await import('../lib/db.js');
migrate();
const { replyWordLimit, countWords } = await import('../agent/runner.js');

test('reply word limit only applies to a whole-reply sentence', () => {
  assert.equal(replyWordLimit('Pick a winner and explain why. Text only, no media. Under 170 words.'), 170);
  assert.equal(replyWordLimit('Write one feed caption under 50 words that I can post.'), null);
  assert.equal(replyWordLimit('Keep it under 120 words.'), 120);
  assert.equal(replyWordLimit('Plan 5 shots, with 22 spoken words in all.'), null);
});

test('countWords ignores markdown markers', () => {
  assert.equal(countWords('**Headline:** Skip the second coffee.\n- a | b'), 7);
});
