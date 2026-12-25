import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.LB_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-adlayout-'));
const { migrate } = await import('../lib/db.js');
migrate();
const { markWords, adPage, posterPage, ownWords, adFromPicture, adPoster } = await import('../lib/ad-layout.js');
const { buildSystemPrompt } = await import('../agent/context.js');

test('emphasised words are marked and everything else is escaped', () => {
  assert.equal(markWords('Oats & no <fuss>', ['fuss']), 'Oats &amp; no &lt;<em>fuss</em>&gt;');
  assert.equal(markWords('Plain line', []), 'Plain line');
});

test('a layout holds the headline, facts and pack; a quote gets its marks', () => {
  const html = adPage({ picture: 'p.png', pack: 'k.png', headline: 'Breakfast in the car', quote: true, facts: ['Oat Pot, 60 seconds'] });
  assert.ok(html.includes('\u201cBreakfast in the car\u201d') && html.includes('Oat Pot, 60 seconds') && html.includes('src="k.png"'));
});

test('a poster needs its big word to be in the headline', () => {
  const html = posterPage({ headline: 'Why does 3pm feel so long?', giant: '3pm' });
  assert.ok(html.includes('Why does<b>3pm</b>feel so long?'));
  assert.equal(posterPage({ headline: 'Why does 3pm feel so long?', giant: '9pm' }), null);
  assert.equal(posterPage({ headline: 'Why does 3pm feel so long?', giant: '' }), null);
});

test('only words the ad already carries can be placed on it', async () => {
  const own = ownWords({ subhead: 'Hot in a minute', badges: ['Oats'], panels: [{ label: 'Before', caption: 'Cold toast' }] });
  assert.ok(own.has('Cold toast') && own.has('Oats') && !own.has('Best in the world'));
  await assert.rejects(() => adFromPicture('a_missing', {}), /not found/i);
  await assert.rejects(() => adPoster('a_missing', {}), /finished ad/i);
});

test('chat always carries the copywriting guide', () => {
  assert.ok(buildSystemPrompt({ incognito: true }).includes('## Writing ad copy'));
});
