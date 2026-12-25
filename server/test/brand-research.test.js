// Brand research: the doc sanitiser (no source, unknown source or a quote not in the source text = dropped),
// the no-website path (product details only, no web search) and the website path, all with stubbed network and model.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-brand-research-'));
process.env.LB_DATA_DIR = path.join(TMP, 'data');
process.env.LB_ENV_FILE = path.join(TMP, 'none.env');
delete process.env.OPENROUTER_API_KEY;

const { db, migrate, insert, now } = await import('../lib/db.js');
migrate();
const R = await import('../lib/brand-research.js');
const { buildSystemPrompt } = await import('../agent/context.js');
const { createImportRows } = await import('../routes/products-extra.js');

const index = (entries) => new Map(entries.map(([url, text]) => [R.urlKey(url), { url, text }]));
const never = (name) => async () => { throw new Error(`${name} must not be called`); };

test('sanitiser drops items without a source, with a source we never read, and quotes not in the source text', () => {
  const idx = index([
    ['https://shop.example/pages/faq', 'Shipping is free over $50. We offer a 30-day money-back guarantee.'],
    ['https://www.reddit.com/r/sleep/comments/abc', 'One user wrote: \u201cI tried everything   and nothing helped my back\u201d and another said it fixed it.'],
    [R.PRODUCT_SOURCE, 'Product: Calm Pillow\nCustomer reviews:\n- "Best sleep I have had in years"'],
  ]);
  const doc = R.sanitizeDoc({
    summary: 'A pillow brand.',
    offers: [
      { offer: 'Free shipping over $50', source: 'https://shop.example/pages/faq/' }, // trailing slash still matches
      { offer: 'Buy one get one free' }, // no source
      { offer: '50% off today', source: 'https://made-up.example/deal' }, // never read
    ],
    customer_language: [
      { quote: '"I tried everything and nothing helped my back"', source: 'https://reddit.com/r/sleep/comments/abc' }, // curly quotes, spacing, www
      { quote: 'This pillow changed my life forever', source: 'https://www.reddit.com/r/sleep/comments/abc' }, // not in the text
      { quote: 'Best sleep I have had in years', source: 'product page' },
      { quote: 'Best sleep I have had in years', source: 'product page' }, // duplicate
      { quote: 'Shipping is free over $50', source: null },
    ],
    objections: [{ objection: 'What if it does not work?', answer: '30-day money-back guarantee', source: 'https://shop.example/pages/faq' }, { objection: 'Too pricey', answer: null }],
    competitors: [{ name: 'Other Pillow Co', url: 'otherpillow', how_they_sell: 'Discounts', source: 'https://www.reddit.com/r/sleep/comments/abc' }],
    gaps: ['No reviews on review sites', '', 42],
  }, idx);
  assert.deepEqual(doc.offers, [{ offer: 'Free shipping over $50', source: 'https://shop.example/pages/faq' }]);
  assert.deepEqual(doc.customer_language.map((q) => q.quote), ['I tried everything and nothing helped my back', 'Best sleep I have had in years']);
  assert.equal(doc.customer_language[1].source, R.PRODUCT_SOURCE);
  assert.equal(doc.objections.length, 1);
  assert.equal(doc.competitors[0].url, null, 'a competitor url that is not a link is cleared');
  assert.deepEqual(doc.gaps, ['No reviews on review sites']);
  assert.deepEqual(doc.audience, []);
  assert.equal(doc.summary, 'A pillow brand.');
});

test('sanitiser rejects product page items when there are no product details, and checks quotes around an ellipsis', () => {
  const idx = index([['https://shop.example/', 'Our customers say "the fit is perfect and the fabric is soft" every week.']]);
  const doc = R.sanitizeDoc({
    proof: [{ claim: '10,000 happy customers', source: 'product page' }],
    customer_language: [
      { quote: 'the fit is perfect ... fabric is soft', source: 'https://shop.example' },
      { quote: 'the fit is perfect ... and cheap', source: 'https://shop.example' },
    ],
  }, idx);
  assert.deepEqual(doc.proof, []);
  assert.deepEqual(doc.customer_language.map((q) => q.quote), ['the fit is perfect ... fabric is soft']);
  assert.equal(R.sanitizeDoc(null, idx).customer_language.length, 0);
});

test('page helpers: site url, internal pages, colours, offers, product links', () => {
  assert.equal(R.siteUrl('example.com').href, 'https://example.com/');
  assert.equal(R.siteUrl(''), null);
  assert.equal(R.siteUrl('not a site'), null);
  const html = `<meta name="theme-color" content="#1a2B3c"><style>:root{--color-primary:#f60;--brand-accent: #1a2b3c}</style>
    <a href="/pages/about-us">About</a><a href="/policies/shipping-policy">Shipping</a><a href="/pages/faq">FAQ</a>
    <a href="https://other.example/pages/about">x</a><a href="/collections/all/products/blue-mug">Mug</a><a href="/products/red-mug?v=1">Red</a><a href="/cart">Cart</a>`;
  assert.deepEqual(R.internalPages(html, 'https://shop.example/'), ['https://shop.example/pages/about-us', 'https://shop.example/pages/faq', 'https://shop.example/policies/shipping-policy']);
  assert.deepEqual(R.findColors(html), ['#1a2b3c', '#ff6600']);
  assert.deepEqual(R.productLinks(html, 'https://shop.example/'), ['https://shop.example/products/blue-mug', 'https://shop.example/products/red-mug']);
  const offers = R.findOffers('Welcome\nFree shipping on orders over $60\nOur story\nSubscribe & save 15% on every order', 'https://shop.example/');
  assert.deepEqual(offers.map((o) => o.offer), ['Free shipping on orders over $60', 'Subscribe & save 15% on every order']);
});

test('no website: builds the doc from product details only, never searches the web, and stores it', async () => {
  insert('brands', { id: 'b_nosite', name: 'Moonbrew', colors: [], rules: [], created_at: now() });
  insert('products', { id: 'p_moon', brand_id: 'b_nosite', name: 'Moonbrew Night Tea', description: 'A caffeine-free herbal tea for winding down.', facts: [{ label: 'Servings', value: '30 cups' }], benefits: ['No caffeine'], variants: [], reviews: [{ text: 'I fall asleep faster since I started drinking it', rating: 5 }], status: 'ready', created_at: now() });
  let prompt = '';
  const deps = {
    aiProvider: async () => 'claude',
    fetchPage: never('fetchPage'), webSearch: never('webSearch'), fetchCatalog: never('fetchCatalog'), importProduct: never('importProduct'),
    completeJson: async (p) => {
      prompt = p;
      return {
        summary: 'Moonbrew sells a caffeine-free night tea.',
        audience: [{ who: 'People who struggle to fall asleep', evidence: 'Review mentions falling asleep faster', source: 'product page' }, { who: 'Night shift nurses', evidence: 'none' }],
        customer_language: [{ quote: 'I fall asleep faster since I started drinking it', source: 'product page' }, { quote: 'Tastes like a warm hug', source: 'product page' }],
        competitors: [{ name: 'Moonbrew Coffee Roasters', how_they_sell: 'Same name, unrelated', source: 'https://moonbrew-coffee.example' }],
        gaps: ['No price on file'],
      };
    },
  };
  const doc = await R.runResearch('b_nosite', { deps });
  assert.equal(doc.mode, 'products');
  assert.match(prompt, /no website on file/i);
  assert.match(prompt, /Moonbrew Night Tea/);
  assert.equal(doc.audience.length, 1);
  assert.deepEqual(doc.customer_language.map((q) => q.quote), ['I fall asleep faster since I started drinking it']);
  assert.deepEqual(doc.competitors, [], 'a competitor from a source we never read is dropped');
  assert.ok(doc.gaps.some((g) => /No website on file/.test(g)));
  assert.ok(doc.gaps.includes('No price on file'));

  const stored = R.getResearch('b_nosite');
  assert.equal(stored.status, 'done');
  assert.equal(stored.doc.summary, 'Moonbrew sells a caffeine-free night tea.');
  assert.deepEqual(R.researchQuotes('b_nosite'), [{ id: 'research#1', text: 'I fall asleep faster since I started drinking it', source: R.PRODUCT_SOURCE }]);
  const block = R.researchBlock('b_nosite');
  assert.match(block, /## Brand research/);
  assert.match(block, /"I fall asleep faster since I started drinking it" \[product page\]/);
  assert.ok(R.researchBlock('b_nosite', { cap: 120 }).length <= 120);
  assert.match(buildSystemPrompt({ brandId: 'b_nosite' }), /## Brand research/);
});

test('no website and no products: honest gaps, no model call', async () => {
  insert('brands', { id: 'b_empty', name: 'Blank Co', colors: [], rules: [], created_at: now() });
  const doc = await R.researchBrand('b_empty', { deps: { aiProvider: never('aiProvider'), completeJson: never('completeJson'), webSearch: never('webSearch'), fetchPage: never('fetchPage') } });
  assert.equal(doc.summary, '');
  assert.deepEqual(doc.customer_language, []);
  assert.ok(doc.gaps.length >= 2);
});

test('no AI service: research fails with a clear message and is stored as failed', async () => {
  insert('brands', { id: 'b_noai', name: 'Quiet Co', colors: [], rules: [], created_at: now() });
  insert('products', { id: 'p_noai', brand_id: 'b_noai', name: 'Quiet Mat', description: 'A mat.', facts: [], benefits: [], variants: [], reviews: [], status: 'ready', created_at: now() });
  await assert.rejects(R.runResearch('b_noai', { deps: { aiProvider: async () => null, completeJson: never('completeJson') } }), /needs an AI service/);
  const r = R.getResearch('b_noai');
  assert.equal(r.status, 'failed');
  assert.match(r.error, /Connect one in Settings/);
});

test('website: reads pages, imports at most 8 new products, runs 3 searches and keeps only sourced items', async () => {
  insert('brands', { id: 'b_site', name: 'Trail Socks', website: 'trailsocks.example', colors: [], rules: [], created_at: now() });
  const pages = {
    'https://trailsocks.example/': `<html><head><title>Trail Socks</title><meta name="description" content="Merino hiking socks."><meta name="theme-color" content="#225533">
      <script type="application/ld+json">{"@type":"Organization","logo":"/logo.png"}</script></head><body>
      <h1>Socks for long trails</h1><p>Free shipping on orders over $40</p><a href="/pages/about">About</a><a href="/policies/refund-policy">Returns</a>
      <p>${'Warm, soft and made to last on every trail. '.repeat(8)}</p></body></html>`,
    'https://trailsocks.example/pages/about': `<p>${'We started in a small mountain town and knit every pair from merino wool. '.repeat(4)}</p>`,
    'https://trailsocks.example/policies/refund-policy': `<p>${'Returns are accepted within 60 days of delivery for unworn pairs. '.repeat(3)}</p>`,
  };
  const fetched = [];
  const searches = [];
  const imported = [];
  const deps = {
    aiProvider: async () => 'codex',
    fetchPage: async (url) => { fetched.push(url); if (!pages[url]) throw new Error('404'); return { url, html: pages[url] }; },
    fetchCatalog: async () => ({ items: Array.from({ length: 12 }, (_, i) => ({ handle: `sock-${i}`, title: `Sock ${i}`, url: `https://trailsocks.example/products/sock-${i}` })) }),
    createImportRows,
    dismissedHandles: () => ['sock-0'],
    handleFromUrl: (u) => u.split('/products/')[1] || null,
    importProduct: async (pid) => { imported.push(pid); db.prepare("UPDATE products SET status='ready', description='Merino crew sock.' WHERE id=?").run(pid); },
    webSearch: async (q) => {
      searches.push(q);
      return searches.length === 1 ? 'A reviewer on [a forum](https://forum.example/t/socks) said "no blisters after a 20 mile day".' : 'Nothing found.';
    },
    completeJson: async () => ({
      summary: 'Trail Socks sells merino hiking socks.',
      offers: [{ offer: 'Free shipping on orders over $40', source: 'https://trailsocks.example/' }],
      objections: [{ objection: 'What if they do not fit?', answer: 'Returns within 60 days for unworn pairs', source: 'https://trailsocks.example/policies/refund-policy' }],
      customer_language: [
        { quote: 'no blisters after a 20 mile day', source: 'https://forum.example/t/socks' },
        { quote: 'best socks I have ever owned', source: 'https://forum.example/t/socks' },
      ],
      proof: [{ claim: 'Rated 4.9 by 2,000 hikers', source: 'https://reviews.example/trail-socks' }],
    }),
  };
  const doc = await R.researchBrand('b_site', { deps });
  assert.deepEqual(fetched, ['https://trailsocks.example/', 'https://trailsocks.example/pages/about', 'https://trailsocks.example/policies/refund-policy']);
  assert.equal(imported.length, 8);
  assert.equal(doc.catalogue.imported, 8);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM products WHERE brand_id='b_site' AND url LIKE '%/sock-0'").get().n, 0, 'dismissed products are skipped');
  assert.equal(searches.length, 3);
  assert.ok(searches.every((q) => q.includes('trailsocks.example') || q.includes('Sock')));
  assert.deepEqual(doc.customer_language.map((q) => q.quote), ['no blisters after a 20 mile day']);
  assert.deepEqual(doc.proof, []);
  assert.equal(doc.objections.length, 1);
  assert.equal(doc.offers[0].offer, 'Free shipping on orders over $40');
  assert.equal(doc.brand.logo_url, 'https://trailsocks.example/logo.png');
  assert.deepEqual(doc.brand.colors, ['#225533']);
  const b = db.prepare("SELECT description, logo_url, colors FROM brands WHERE id='b_site'").get();
  assert.equal(b.description, 'Merino hiking socks.', 'empty brand fields are filled from the site');
  assert.equal(b.logo_url, 'https://trailsocks.example/logo.png');
  // A second run imports the next products, still at most 8, never the same ones twice.
  imported.length = 0;
  await R.researchBrand('b_site', { deps });
  assert.equal(imported.length, 3);
});
