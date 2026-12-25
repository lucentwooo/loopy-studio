// Build templates: every page template is complete, self-contained and filed under a known kind and category.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE_TEMPLATES, FUNNEL_TEMPLATES, KINDS, CATEGORIES, getTemplate, templateList, funnelList } from '../lib/pages-templates.js';

// Saved pages store the template id, so these ids must keep working.
const IDS = ['advertorial-story', 'listicle-reasons', 'product-pdp', 'sales-longform', 'quiz-routine', 'comparison-vs', 'expert-interview', 'bridge-bundles', 'list-calm-reasons', 'adv-tried-them-all', 'pdp-buy-box', 'pdp-study-results', 'sales-discount-promo', 'quiz-type-profile', 'checkout-four-step', 'play-tap-to-stop'];

test('template ids are stable and display names are unique', () => {
  const ids = new Set(PAGE_TEMPLATES.map((t) => t.id));
  assert.deepEqual(IDS.filter((id) => !ids.has(id)), []);
  const names = PAGE_TEMPLATES.map((t) => t.name);
  assert.equal(new Set(names).size, names.length, 'duplicate template name');
  const funnels = FUNNEL_TEMPLATES.map((f) => f.name);
  assert.equal(new Set(funnels).size, funnels.length, 'duplicate funnel name');
});

test('templates are complete, unique and self-contained', () => {
  const ids = new Set();
  for (const t of PAGE_TEMPLATES) {
    assert.ok(!ids.has(t.id), `duplicate id ${t.id}`); ids.add(t.id);
    assert.ok(KINDS.some((k) => k.id === t.kind), `${t.id}: unknown kind ${t.kind}`);
    assert.ok(CATEGORIES.some((c) => c.id === t.category), `${t.id}: unknown category ${t.category}`);
    assert.ok(t.description && t.outline.length >= 3, `${t.id}: needs a description and an outline`);
    assert.match(t.html, /^<!DOCTYPE html>/, `${t.id}: not a full document`);
    assert.match(t.html, /<meta name="viewport"/, `${t.id}: no viewport meta`);
    assert.doesNotMatch(t.html, /(src|href)=["']https?:|url\(\s*["']?https?:|@import/i, `${t.id}: loads an external resource`);
  }
  for (const c of CATEGORIES) assert.ok(PAGE_TEMPLATES.some((t) => t.category === c.id), `category ${c.id} is empty`);
});

test('a bare kind resolves to its core template; funnels use known kinds', () => {
  assert.equal(getTemplate('comparison').id, 'comparison-vs');
  assert.equal(getTemplate('advertorial').id, 'advertorial-story');
  for (const f of FUNNEL_TEMPLATES) for (const k of f.steps) assert.ok(getTemplate(k), `funnel ${f.id}: no template for ${k}`);
  assert.equal(templateList().filter((t) => t.kind_default).length, new Set(PAGE_TEMPLATES.map((t) => t.kind)).size);
  assert.ok(funnelList().every((f) => Array.isArray(f.chain)));
});
