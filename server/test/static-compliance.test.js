import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAdCopy, findQuote, verbatimSpans, isStaccatoHeadline, containsPersonName, autoFix, statusOf, setPath, getPath } from '../lib/static-compliance.js';

const quotes = [
  { id: 'review#1', text: "No snacking for 5 hrs after a bowl" },
  { id: 'review#2', text: 'Lost 6 kg since autumn, all I swapped was my morning toast and I still eat pizza on Fridays' },
  { id: 'review#3', text: 'Easy to make, keeps me going until lunch' },
  { id: 'review#4', text: 'my doctor wants me off sugar because of diabetes and high blood pressure' },
  { id: 'review#5', text: 'Thank you, Dana Whitfield, for changing my mornings!' },
];
const ctx = {
  quotes,
  facts: '17g of protein. Only 5g of sugar per serve. 12 vitamins and minerals. 8g of dietary fibre. 10 servings per tub. $32.00 a tub. Buy 4 tubs, get 1 free, about $3.20 a bowl.',
  hookNames: ['Acme Oats', 'Acme Oats', 'AcmeOats'],
  quoteOnlyNames: ['Sister Oats'],
  bannedTopics: ['Calories'],
};
const rules = (r) => r.issues.filter((i) => i.severity === 'fail').map((i) => i.rule);

test('weight claims fail', () => {
  for (const headline of ['Late snacks are holding on to your belly fat', 'Eating after nine keeps the belly fat around', 'Lose The Gut And Keep Dinner']) {
    const r = checkAdCopy({ headline }, ctx);
    assert.equal(r.status, 'fail', headline);
    assert.ok(rules(r).includes('weight_claim'), `${headline}: ${rules(r)}`);
  }
});

test('second-person body problem fails (personal attributes)', () => {
  const r = checkAdCopy({ headline: 'Why is your belt on its last notch again?' }, ctx);
  assert.ok(rules(r).includes('personal_attribute') || rules(r).includes('weight_claim'));
});

test('feed copy may name the weight loss the product page sells, never on the image, with an amount or about the reader\'s body', () => {
  const page = { ...ctx, facts: `${ctx.facts} Made for healthy, sustainable weight loss.` };
  const line = 'No lunch sounds like the way to lose the gut. By three you are at the biscuit tin.';
  assert.equal(checkAdCopy({ primary_text: line }, ctx).status, 'fail', 'the page says nothing about weight');
  const r = checkAdCopy({ primary_text: line, meta_headline: 'Lose the gut and keep breakfast' }, page);
  assert.equal(r.status, 'review');
  assert.ok(r.issues.every((i) => i.rule === 'page_claim'));
  assert.ok(rules(checkAdCopy({ headline: 'Lose the gut and keep breakfast' }, page)).includes('weight_claim'));
  assert.ok(rules(checkAdCopy({ primary_text: 'Drop 5 kg before summer with one bowl.' }, page)).includes('weight_claim'));
  assert.ok(rules(checkAdCopy({ primary_text: 'Your gut is why the shirt is tight.' }, page)).length > 0);
});

test('em and en dashes fail, auto fix removes them', () => {
  assert.ok(rules(checkAdCopy({ subhead: 'Breakfast that comes with you \u2014 every early start' }, ctx)).includes('dash'));
  assert.ok(rules(checkAdCopy({ primary_text: 'Add hot water \u2013 stir, then eat.' }, ctx)).includes('dash'));
  assert.ok(rules(checkAdCopy({ description: 'Mix it - go' }, ctx)).includes('dash'));
  assert.equal(autoFix('Breakfast \u2014 sorted'), 'Breakfast, sorted');
});

test('banned AI words, hedges and fillers fail on the image', () => {
  assert.ok(rules(checkAdCopy({ headline: 'The breakfast game changer for busy people' }, ctx)).includes('banned_word'));
  assert.ok(rules(checkAdCopy({ subhead: 'Unlock your best mornings' }, ctx)).includes('banned_word'));
  assert.ok(rules(checkAdCopy({ subhead: 'It might keep the hunger away' }, ctx)).includes('hedge'));
  assert.ok(rules(checkAdCopy({ headline: 'Breakfast is really this easy' }, ctx)).includes('filler'));
  // Fillers in primary text are only a warning.
  assert.equal(checkAdCopy({ primary_text: 'Add hot water and stir it for a minute. It is really that quick to make on a cold morning.' }, ctx).status, 'pass');
});

test('staccato and parallel repetition fail; a question plus one statement passes', () => {
  assert.ok(isStaccatoHeadline('Eat Up. Slim Right Down.'));
  assert.ok(isStaccatoHeadline('Socks. Shoes. Porridge?'));
  assert.ok(!isStaccatoHeadline('On the early train with nothing in your stomach?'));
  assert.ok(!isStaccatoHeadline('On the early train? Porridge can come with you.'));
  assert.ok(!isStaccatoHeadline('17g of oat protein and only 5.5g of sugar per serve'), 'decimal points are not sentence ends');
  assert.ok(rules(checkAdCopy({ headline: 'Socks. Shoes. Porridge?' }, ctx)).includes('staccato'));
  assert.ok(rules(checkAdCopy({ subhead: 'No cooking. No dishes. No fuss at all.' }, ctx)).length > 0);
  // In the long feed copy one short run is a note, not a block.
  assert.equal(checkAdCopy({ primary_text: 'No cooking. No dishes. No fuss at all.' }, ctx).status, 'pass');
});

test('a claim that is a stored buyer quote passes, word for word', () => {
  const bare = checkAdCopy({ headline: "No snacking for 5 hrs after a bowl" }, ctx);
  assert.equal(bare.status, 'pass', JSON.stringify(bare.issues));
  const quoted = checkAdCopy({ primary_text: 'One buyer put it plainly: "Lost 6 kg since autumn, all I swapped was my morning toast". Their words, not a promise.' }, ctx);
  assert.equal(quoted.status, 'pass', JSON.stringify(quoted.issues));
  const card = checkAdCopy({ quote: { id: 'review#3', text: 'Easy to make, keeps me going until lunch' } }, ctx);
  assert.equal(card.status, 'pass', JSON.stringify(card.issues));
});

test('the same claim reworded or invented fails', () => {
  assert.ok(rules(checkAdCopy({ headline: 'Lose 6 kg in 3 months' }, ctx)).includes('weight_claim'));
  assert.ok(rules(checkAdCopy({ headline: 'Stay full until lunch at your desk' }, ctx)).includes('time_claim'));
  assert.ok(rules(checkAdCopy({ primary_text: 'A buyer said "it melted 10 kilos off me in a month".' }, ctx)).includes('unverified_quote'));
  assert.ok(rules(checkAdCopy({ quote: { id: 'review#3', text: 'Keeps me full until dinner every day' } }, ctx)).includes('unverified_quote'));
});

test('medical words: fail in our voice, review inside a real buyer quote', () => {
  assert.ok(rules(checkAdCopy({ subhead: 'Built to lower your blood pressure' }, ctx)).includes('medical_claim'));
  const r = checkAdCopy({ quote: { id: 'review#4', text: 'my doctor wants me off sugar because of diabetes and high blood pressure' } }, ctx);
  assert.equal(r.status, 'review', JSON.stringify(r.issues));
});

test('quotes must not name a person', () => {
  assert.ok(containsPersonName('Thank you, Dana Whitfield, for changing my mornings!'));
  assert.ok(!containsPersonName('Easy to make, keeps me going until lunch'));
  assert.ok(rules(checkAdCopy({ quote: { id: 'review#5', text: 'Thank you, Dana Whitfield, for changing my mornings!' } }, ctx)).includes('quote_has_name'));
});

test('brand or product in the hook fails unless the format is most aware', () => {
  assert.ok(rules(checkAdCopy({ headline: 'Acme Oats fixes the cold morning' }, ctx)).includes('brand_in_hook'));
  assert.ok(rules(checkAdCopy({ headline: 'Why nurses switched to AcmeOats' }, ctx)).includes('brand_in_hook'));
  assert.ok(!rules(checkAdCopy({ headline: 'Acme Oats tubs: buy 4, get 1 free' }, { ...ctx, allowBrandInHook: true })).includes('brand_in_hook'));
  assert.ok(!rules(checkAdCopy({ headline: 'On the early train with nothing in your stomach?', subhead: 'Acme Oats cooks in the tub with hot water.' }, ctx)).includes('brand_in_hook'));
});

test('product numbers must come from the facts; unsettled facts and quote-only names fail', () => {
  assert.equal(checkAdCopy({ badges: ['17g protein', '5g sugar', '12 vitamins and minerals'] }, ctx).status, 'pass');
  assert.ok(rules(checkAdCopy({ badges: ['120mg caffeine'] }, ctx)).includes('unsourced_number'));
  assert.ok(rules(checkAdCopy({ subhead: 'Breakfast sorted in 30 seconds flat' }, ctx)).includes('unsourced_number'));
  assert.ok(rules(checkAdCopy({ badges: ['Only 203 calories'] }, ctx)).includes('unsettled_fact'));
  assert.ok(rules(checkAdCopy({ primary_text: 'Better than the Sister Oats for busy mornings.' }, ctx)).includes('quote_only_name'));
});

test('helpers', () => {
  assert.equal(findQuote('keeps me going until lunch', quotes)?.id, 'review#3');
  assert.equal(findQuote('keeps me going until dinner', quotes), null);
  assert.equal(verbatimSpans('He said "keeps me going until lunch" and left.', quotes).spans.length, 1);
  assert.equal(statusOf([{ severity: 'warn' }]), 'pass');
  const o = {};
  setPath(o, 'panels[1].caption', 'x');
  assert.equal(getPath(o, 'panels[1].caption'), 'x');
});
