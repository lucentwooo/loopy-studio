import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exactHeadline, allowedText, ruledOut, directiveBlock } from '../lib/static-directive.js';
import { applyLocks, adImagePrompt } from '../lib/static-brief.js';

const PORRIDGE = 'One square porridge ad. The tub from the photo sits on a hallway shelf next to socks and trainers, morning light from the left, label readable. Headline exactly “Socks. Shoes. Porridge?” in heavy dark type over the empty wall. No extra copy. No badges, offers or health claims.';
const BROLLY = 'One square ad for a folding umbrella. Pale grey background, the umbrella open on the left and folded on the right. Headline exactly “Rain is over. Fold smaller.” in dark green. Only other text: “90 cm”, “22 cm”, “Brolly Co · $35”. No other branding.';

test('reads an exact headline word for word', () => {
  assert.equal(exactHeadline(PORRIDGE), 'Socks. Shoes. Porridge?');
  assert.equal(exactHeadline(BROLLY), 'Rain is over. Fold smaller.');
  assert.equal(exactHeadline('Make 10 ads with curiosity hooks'), '');
});

test('reads the only other words allowed', () => {
  assert.deepEqual(allowedText(BROLLY), ['90 cm', '22 cm', 'Brolly Co · $35']);
  assert.deepEqual(allowedText(PORRIDGE), []);
});

test('reads what the request rules out', () => {
  const r = ruledOut(PORRIDGE);
  assert.equal(r.offers, true);
  assert.equal(r.health_claims, true);
  assert.equal(r.badges, true);
  assert.equal(r.extra_text, true);
  assert.equal(ruledOut(BROLLY).other_branding, true);
  assert.equal(ruledOut('Make 10 ads').offers, false);
});

test('locks put back the fixed headline and strip extra on-image words', () => {
  const d = { headline: 'Rain is over. Fold smaller.', text_only_listed: true, other_text: ['90 cm', '22 cm'], rules: { badges: true } };
  const c = applyLocks({ headline: 'After the rain, shrink it', subhead: 'x', badges: ['a'], footer: 'f', items: ['i'], meta_headline: '' }, d);
  assert.equal(c.headline, d.headline);
  assert.equal(c.subhead, '');
  assert.deepEqual(c.badges, []);
  assert.equal(c.footer, '');
  assert.deepEqual(c.extra_words, ['90 cm', '22 cm']);
  assert.equal(c.meta_headline, d.headline);
  assert.match(directiveBlock(d), /fixed: "Rain is over\. Fold smaller\."/);
});

test('a directed ad prompt keeps the brief and lists only the allowed words', () => {
  const c = applyLocks({ id: 'c1', layout: 'directed', art_direction: 'Pale grey background, the umbrella open and folded.', headline: 'x' }, { headline: 'Rain is over. Fold smaller.', text_only_listed: true, other_text: ['90 cm', '22 cm'], rules: {} });
  const p = adImagePrompt(c, { ratio: '1:1', product: { name: 'Umbrella' }, brand: { name: 'Brolly Co' }, productRefs: 1 });
  assert.match(p, /Pale grey background/);
  assert.match(p, /render only these words[^\n]*"Rain is over\. Fold smaller\.", "90 cm", "22 cm"/);
  assert.doesNotMatch(p, /amber/i);
});

test('a fixed headline that trips the copy rules as the Meta headline is a note, not a block', async () => {
  const { clearLockedIssues } = await import('../lib/static-brief.js');
  const d = { headline: 'Rain is over. Fold smaller.' };
  const a = { meta_headline: 'Rain is over. Fold smaller.', compliance: { status: 'fail', issues: [
    { field: 'meta_headline', rule: 'staccato', severity: 'fail', text: 'Rain is over. Fold smaller.', message: 'Two statements' },
    { field: 'headline', rule: 'staccato', severity: 'fail', text: 'Rain is over. Fold smaller.', message: 'Two statements' },
  ] } };
  clearLockedIssues(a, d);
  assert.equal(a.compliance.status, 'pass');
  assert.ok(a.compliance.issues.every((i) => i.severity === 'warn'));
});

test('words the request allows are carried to the render check, so it does not call them extra', async () => {
  const { onImageRecord, requiredWords } = await import('../lib/images-ads.js');
  const rec = onImageRecord({ headline: 'Rain is over. Fold smaller.', extra_words: ['90 cm', '22 cm'] });
  assert.deepEqual(requiredWords({ concept: rec }), ['Rain is over. Fold smaller.', '90 cm', '22 cm']);
});
