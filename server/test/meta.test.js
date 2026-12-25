import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildLaunchPlan, buildBulkCsv, splitAdSets, fillPlaceholders, publishLaunch, verifyMeta, aspectOf, normalizeInsight, parseCsv, performanceFromCsv } from '../lib/meta.js';

const spec = (over = {}) => ({
  campaign: { name: 'Winter Push', objective: 'OUTCOME_SALES', daily_budget: 60, budget_level: 'adset', pixel_id: '999' },
  split: { mode: 'aspect' },
  targeting: { countries: ['us', 'ca'], age_min: 21, age_max: 55 },
  page_id: '12345',
  ads: [
    { asset_id: 'a1', kind: 'image', aspect: '1:1', name: 'Square A', primary_text: 'Body A', headline: 'Head A', description: 'Desc', cta: 'SHOP_NOW', url: 'https://shop.test/a' },
    { asset_id: 'a2', kind: 'image', aspect: '4:5', primary_text: 'Body B', headline: 'Head B', cta: 'LEARN_MORE', url: 'https://shop.test/b' },
    { asset_id: 'v1', kind: 'video', aspect: '9:16', primary_text: 'Body V', headline: 'Head V', cta: 'BOGUS', url: 'https://shop.test/v' },
    { asset_id: 'a3', kind: 'image', aspect: '1:1', primary_text: 'Body C', headline: 'Head C', url: 'https://shop.test/c' },
  ],
  ...over,
});

test('launch plan: everything paused, split by aspect, ABO budget divided', () => {
  const p = buildLaunchPlan(spec());
  assert.equal(p.ok, true, p.errors.join('; '));
  assert.equal(p.campaign.status, 'PAUSED');
  assert.equal(p.campaign.objective, 'OUTCOME_SALES');
  assert.equal(p.campaign.daily_budget, undefined);
  assert.equal(p.campaign.is_adset_budget_sharing_enabled, false);
  assert.deepEqual(p.adsets.map((s) => s.key), ['1:1', '4:5', '9:16']);
  assert.deepEqual(p.adsets[0].ad_indexes, [0, 3]);
  for (const s of p.adsets) {
    assert.equal(s.params.status, 'PAUSED');
    assert.equal(s.params.daily_budget, 2000); // $60 / 3 ad sets, in cents
    assert.equal(s.params.optimization_goal, 'OFFSITE_CONVERSIONS');
    assert.deepEqual(s.params.promoted_object, { pixel_id: '999', custom_event_type: 'PURCHASE' });
    assert.deepEqual(s.params.targeting.geo_locations.countries, ['US', 'CA']);
    assert.equal(s.params.targeting.age_min, 21);
  }
  for (const a of p.ads) assert.equal(a.ad.status, 'PAUSED');
  const img = p.ads[0].creative.object_story_spec;
  assert.equal(img.page_id, '12345');
  assert.equal(img.link_data.image_hash, '{IMAGE_HASH:a1}');
  assert.equal(img.link_data.message, 'Body A');
  assert.equal(img.link_data.name, 'Head A');
  assert.deepEqual(img.link_data.call_to_action, { type: 'SHOP_NOW', value: { link: 'https://shop.test/a' } });
  const vid = p.ads[2].creative.object_story_spec.video_data;
  assert.equal(vid.video_id, '{VIDEO_ID:v1}');
  assert.equal(vid.image_hash, '{THUMB_HASH:v1}');
  assert.equal(vid.call_to_action.type, 'SHOP_NOW', 'unknown CTA falls back to SHOP_NOW');
  assert.equal(p.ads[2].adset_key, '9:16');
});

test('launch plan: CBO puts budget on the campaign; no pixel falls back to link clicks', () => {
  const p = buildLaunchPlan(spec({ campaign: { name: 'X', objective: 'OUTCOME_SALES', daily_budget: 25.5, budget_level: 'campaign' }, split: { mode: 'single' } }));
  assert.equal(p.campaign.daily_budget, 2550);
  assert.equal(p.adsets.length, 1);
  assert.equal(p.adsets[0].params.daily_budget, undefined);
  assert.equal(p.adsets[0].params.optimization_goal, 'LINK_CLICKS');
  assert.ok(p.warnings.some((w) => /pixel/i.test(w)));
});

test('launch plan: validation errors', () => {
  const p = buildLaunchPlan({ campaign: { name: '', daily_budget: 0 }, ads: [{ asset_id: 'x', kind: 'audio', url: 'shop.test' }] });
  assert.equal(p.ok, false);
  assert.ok(p.errors.some((e) => /Campaign name/.test(e)));
  assert.ok(p.errors.some((e) => /budget/.test(e)));
  assert.ok(p.errors.some((e) => /Page id/.test(e)));
  assert.ok(p.errors.some((e) => /http/.test(e)));
  assert.ok(p.errors.some((e) => /only images and videos/.test(e)));
  assert.equal(buildLaunchPlan({ ...spec(), page_id: null }, { requirePage: false }).ok, true);
});

test('split per N ads', () => {
  const ads = Array.from({ length: 7 }, () => ({}));
  assert.deepEqual(splitAdSets(ads, { mode: 'per_n', n: 3 }).map((g) => g.ads), [[0, 1, 2], [3, 4, 5], [6]]);
});

test('aspect detection', () => {
  assert.equal(aspectOf(1080, 1080), '1:1');
  assert.equal(aspectOf(1080, 1350), '4:5');
  assert.equal(aspectOf(1080, 1920), '9:16');
  assert.equal(aspectOf(1000, 300), 'other');
});

test('placeholders are filled and missing media throws', () => {
  const filled = fillPlaceholders({ a: '{IMAGE_HASH:a1}', b: ['{VIDEO_ID:v1}'] }, { a1: { image_hash: 'h1' }, v1: { video_id: 'vid' } });
  assert.deepEqual(filled, { a: 'h1', b: ['vid'] });
  assert.throws(() => fillPlaceholders({ a: '{IMAGE_HASH:zz}' }, {}));
});

test('bulk CSV has a row per ad with file names, all paused', () => {
  const { csv } = buildBulkCsv(spec(), { a1: 'square-a.png', v1: 'video.mp4' });
  const rows = parseCsv(csv);
  assert.equal(rows.length, 5);
  const h = rows[0];
  const col = (r, name) => r[h.indexOf(name)];
  assert.equal(col(rows[1], 'Campaign Status'), 'PAUSED');
  assert.equal(col(rows[1], 'Ad Status'), 'PAUSED');
  assert.equal(col(rows[1], 'Image File Name'), 'square-a.png');
  assert.equal(col(rows[3], 'Video File Name'), 'video.mp4');
  assert.equal(col(rows[1], 'Ad Set Daily Budget'), '20.00');
});

test('publishLaunch calls the Graph API in order with paused payloads (fake graph)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-meta-'));
  const f = path.join(dir, 'a.png'); fs.writeFileSync(f, 'png');
  const calls = [];
  const fake = async (p, { method = 'GET', params = {} } = {}) => {
    calls.push({ p, method, params });
    if (p.endsWith('/adimages')) return { images: { x: { hash: `hash${calls.length}` } } };
    if (p.endsWith('/campaigns')) return { id: 'c1' };
    if (p.endsWith('/adsets')) return { id: `s${calls.length}` };
    if (p.endsWith('/adcreatives')) return { id: `cr${calls.length}` };
    if (p.endsWith('/ads')) return { id: `ad${calls.length}` };
    throw new Error(`unexpected ${p}`);
  };
  const s = spec({ ads: spec().ads.filter((a) => a.kind === 'image') });
  const plan = buildLaunchPlan(s);
  const res = await publishLaunch(plan, { token: 't', adAccountId: '123', media: () => ({ kind: 'image', file: f }) }, fake);
  assert.equal(res.campaign_id, 'c1');
  assert.equal(res.ads.length, 3);
  assert.deepEqual(calls.map((c) => c.p.split('/').pop()), ['adimages', 'adimages', 'adimages', 'campaigns', 'adsets', 'adsets', 'adcreatives', 'ads', 'adcreatives', 'ads', 'adcreatives', 'ads']);
  assert.ok(calls.every((c) => c.p.startsWith('act_123/')));
  for (const c of calls.filter((c) => /campaigns|adsets|\/ads$/.test(c.p))) assert.equal(c.params.status, 'PAUSED');
  const cr = calls.find((c) => c.p.endsWith('adcreatives'));
  assert.match(cr.params.object_story_spec.link_data.image_hash, /^hash\d+$/);
  const ad = calls.find((c) => c.p.endsWith('/ads'));
  assert.ok(ad.params.adset_id && ad.params.creative.creative_id);
});

test('verifyMeta finds the ad account across pages', async () => {
  const fake = async (p) => (p === 'me/adaccounts' ? { data: [{ id: 'act_1', name: 'One' }], paging: { next: 'page2' } } : { data: [{ id: 'act_42', name: 'Answer', currency: 'USD' }] });
  const r = await verifyMeta({ token: 't', adAccountId: '42' }, fake);
  assert.equal(r.adAccountId, 'act_42');
  assert.equal(r.account.name, 'Answer');
  await assert.rejects(verifyMeta({ token: 't', adAccountId: 'act_7' }, fake), /cannot access act_7/);
  await assert.rejects(verifyMeta({ token: 't', adAccountId: 'abc' }, fake), /should look like/);
});

test('insight row normalisation', () => {
  const r = normalizeInsight({
    ad_id: '1', ad_name: 'Hook A', date_start: '2026-12-01', spend: '100.50', impressions: '10000', clicks: '300', inline_link_clicks: '200',
    actions: [{ action_type: 'video_view', value: '2500' }, { action_type: 'purchase', value: '5' }, { action_type: 'offsite_conversion.fb_pixel_purchase', value: '5' }],
    action_values: [{ action_type: 'purchase', value: '400' }],
  });
  assert.equal(r.spend, 100.5);
  assert.equal(r.clicks, 200);
  assert.equal(r.purchases, 5, 'duplicate purchase action types are not summed');
  assert.equal(r.revenue, 400);
  assert.equal(r.thumbstop, 0.25);
});

test('CSV parser handles quotes, commas, newlines, BOM and tabs', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, y","he said ""hi"""\n"multi\nline",2\n'), [['a', 'b'], ['x, y', 'he said "hi"'], ['multi\nline', '2']]);
  assert.deepEqual(parseCsv('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
});

test('Meta Ads Manager export maps to performance rows', () => {
  const csv = [
    'Reporting starts,Reporting ends,Ad name,Ad ID,Amount spent (USD),Impressions,Link clicks,Purchases,Purchases conversion value,3-second video plays,Campaign name',
    '2026-12-01,2026-12-01,"Hook: ""Stop scrolling""",111,"1,234.50","50,000",900,20,"2,400.00",12500,Winter',
    '12/02/2026,12/02/2026,Static B,222,$50,2000,10,,,,Winter',
    ',,,,,,,,,,',
  ].join('\n');
  const { rows, mapping, skipped } = performanceFromCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(skipped, 0);
  assert.equal(mapping.spend, 'Amount spent (USD)');
  assert.equal(mapping.clicks, 'Link clicks');
  assert.equal(rows[0].ad_name, 'Hook: "Stop scrolling"');
  assert.equal(rows[0].spend, 1234.5);
  assert.equal(rows[0].impressions, 50000);
  assert.equal(rows[0].revenue, 2400);
  assert.equal(rows[0].thumbstop, 0.25);
  assert.equal(rows[1].date, '2026-12-02');
  assert.equal(rows[1].purchases, 0);
  assert.equal(rows[1].thumbstop, null);
});

test('CSV with ROAS but no value derives revenue; hook rate percent', () => {
  const { rows } = performanceFromCsv('Ad name,Spend,Impressions,Purchase ROAS (return on ad spend),Hook rate\nA,100,1000,2.5,31.5%\n');
  assert.equal(rows[0].revenue, 250);
  assert.equal(rows[0].thumbstop, 0.315);
});
