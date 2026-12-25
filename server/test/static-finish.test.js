import test from 'node:test';
import assert from 'node:assert/strict';
import { adImagePrompt, finishFor } from '../lib/static-brief.js';

const ad = { layout: 'bold_statement', headline: 'Still hungry at ten?', emphasis: ['hungry'], subhead: 'Breakfast that lasts.', badges: ['12g protein', 'No added sugar'], footer: 'Free delivery over $40', scene: 'A kitchen bench.' };
const opts = { ratio: '1:1', product: { name: 'Oat Pot' }, brand: { name: 'Potco' }, productRefs: 1 };

test('a batch moves through different finishes and a single ad keeps the bar look', () => {
  const set = Array.from({ length: 10 }, (_, i) => finishFor(i, 10));
  assert.equal(new Set(set).size, 4);
  assert.ok(set.filter((f) => f === 'bar').length <= 3);
  for (let i = 1; i < set.length; i++) assert.notEqual(set[i], set[i - 1]);
  assert.equal(finishFor(0, 1), 'bar');
});

test('every finish keeps all the words and only the bar look asks for pills and a footer bar', () => {
  for (const finish of ['print', 'tag', 'poster', 'bar']) {
    const p = adImagePrompt(ad, { ...opts, finish });
    for (const w of [ad.headline, ad.subhead, ...ad.badges, ad.footer]) assert.ok(p.includes(`"${w}"`), `${finish}: ${w}`);
    assert.equal(/pill badges? side by side/.test(p), finish === 'bar');
    assert.equal(/footer bar flush/.test(p), finish === 'bar');
    assert.equal(/#F2B33D/.test(p), finish === 'bar');
  }
});

test('type is one flat colour and the contents match the pack', () => {
  const p = adImagePrompt(ad, opts);
  assert.match(p, /one flat, solid colour/);
  assert.match(p, /colour of the variant printed on the pack/);
});
