// Ad Insights: performance data (Meta insights pull or Ads Manager CSV), ranked vs account baseline, LLM analysis.
import { db, id, now, insert, rows } from '../lib/db.js';
import { HttpError, readBody } from '../lib/http.js';
import { completeJson } from '../lib/llm.js';
import { config } from '../lib/env.js';
import { withUrl } from '../lib/storage.js';
import { fetchInsights, fetchAdThumbnails, performanceFromCsv } from '../lib/meta.js';
import { getConnectorConfig } from './connectors.js';
import { getSetting, setSetting } from './core.js';

const ymd = (d) => d.toISOString().slice(0, 10);
const ratio = (a, b) => (b ? a / b : null);

function loadRows(brandId, from, to) {
  const where = ['brand_id=?'];
  const args = [brandId];
  if (from) { where.push('(date IS NULL OR date>=?)'); args.push(from); }
  if (to) { where.push('(date IS NULL OR date<=?)'); args.push(to); }
  return rows(db.prepare(`SELECT * FROM performance WHERE ${where.join(' AND ')}`).all(...args), ['extra']);
}

/** ad_id -> asset_id from published launches, and lowercased asset title -> asset for name matches. */
function assetMatchers(brandId) {
  const byAdId = {};
  for (const l of rows(db.prepare("SELECT result FROM launches WHERE brand_id=? AND status='published'").all(brandId), ['result'])) {
    for (const a of l.result?.ads || []) byAdId[a.ad_id] = a.asset_id;
  }
  const byTitle = {};
  for (const a of rows(db.prepare("SELECT * FROM assets WHERE brand_id=? AND kind IN ('image','video') AND title IS NOT NULL").all(brandId), ['meta'])) byTitle[a.title.trim().toLowerCase()] = a;
  return { byAdId, byTitle };
}

export function aggregate(perfRows, matchers = { byAdId: {}, byTitle: {} }) {
  const ads = new Map();
  for (const r of perfRows) {
    const key = r.ad_id || r.ad_name;
    if (!ads.has(key)) ads.set(key, { key, ad_id: r.ad_id, ad_name: r.ad_name, spend: 0, impressions: 0, clicks: 0, purchases: 0, revenue: 0, ts_num: 0, ts_den: 0, days: 0, asset_id: r.asset_id || null, thumbnail_url: null, campaign_name: r.extra?.campaign_name || null, source: r.source });
    const a = ads.get(key);
    a.spend += r.spend || 0; a.impressions += r.impressions || 0; a.clicks += r.clicks || 0; a.purchases += r.purchases || 0; a.revenue += r.revenue || 0; a.days++;
    if (r.thumbstop !== null && r.thumbstop !== undefined) { a.ts_num += r.thumbstop * (r.impressions || 0); a.ts_den += r.impressions || 0; }
    if (!a.asset_id && r.asset_id) a.asset_id = r.asset_id;
    if (!a.thumbnail_url && r.extra?.thumbnail_url) a.thumbnail_url = r.extra.thumbnail_url;
  }
  const totals = { spend: 0, impressions: 0, clicks: 0, purchases: 0, revenue: 0, ts_num: 0, ts_den: 0 };
  for (const a of ads.values()) for (const k of Object.keys(totals)) totals[k] += a[k];
  const baseline = { spend: totals.spend, revenue: totals.revenue, purchases: totals.purchases, impressions: totals.impressions, clicks: totals.clicks, roas: ratio(totals.revenue, totals.spend), cpa: ratio(totals.spend, totals.purchases), ctr: ratio(totals.clicks, totals.impressions), thumbstop: ratio(totals.ts_num, totals.ts_den) };
  const list = [...ads.values()].map((a) => {
    const roas = ratio(a.revenue, a.spend);
    let asset = null;
    const aid = a.asset_id || (a.ad_id && matchers.byAdId[a.ad_id]);
    if (aid) { const r = db.prepare('SELECT * FROM assets WHERE id=?').get(aid); if (r) asset = withUrl(r); }
    if (!asset && a.ad_name) asset = matchers.byTitle[a.ad_name.trim().toLowerCase()] ? withUrl(matchers.byTitle[a.ad_name.trim().toLowerCase()]) : null;
    return {
      key: a.key, ad_id: a.ad_id, ad_name: a.ad_name, campaign_name: a.campaign_name, spend: a.spend, impressions: a.impressions, clicks: a.clicks, purchases: a.purchases, revenue: a.revenue,
      roas, cpa: ratio(a.spend, a.purchases), ctr: ratio(a.clicks, a.impressions), thumbstop: ratio(a.ts_num, a.ts_den),
      vs_baseline: roas !== null && baseline.roas ? roas / baseline.roas - 1 : null,
      asset: asset ? { id: asset.id, url: asset.url, kind: asset.kind, title: asset.title } : null, thumbnail_url: a.thumbnail_url,
    };
  }).sort((x, y) => (y.roas ?? -1) - (x.roas ?? -1) || y.spend - x.spend);
  // Only ads with meaningful spend count as winners/losers: at least a third of the average spend per ad.
  const avgSpend = list.length ? totals.spend / list.length : 0;
  const significant = list.filter((a) => a.spend >= Math.max(1, avgSpend / 3));
  const winners = baseline.roas ? significant.filter((a) => (a.roas || 0) >= baseline.roas * 1.2).slice(0, 6) : [];
  const losers = baseline.roas ? significant.filter((a) => (a.roas || 0) < baseline.roas * 0.7).sort((x, y) => (x.roas || 0) - (y.roas || 0) || y.spend - x.spend).slice(0, 6) : [];
  return { baseline, ads: list, winners: winners.map((a) => a.key), losers: losers.map((a) => a.key) };
}

const analysisKey = (brandId) => `strategist_analysis:${brandId}`;

export default (r) => {
  r.get('/api/strategist/summary', ({ brandId, query }) => {
    const meta = getConnectorConfig('meta');
    const span = db.prepare('SELECT MIN(date) min, MAX(date) max, COUNT(*) n, GROUP_CONCAT(DISTINCT source) sources FROM performance WHERE brand_id=?').get(brandId);
    const data = loadRows(brandId, query.from || null, query.to || null);
    return {
      connected: !!meta, account: meta?.account || null, has_data: span.n > 0, data_range: { from: span.min, to: span.max }, sources: span.sources ? span.sources.split(',') : [],
      range: { from: query.from || span.min, to: query.to || span.max }, row_count: data.length,
      ...aggregate(data, assetMatchers(brandId)),
      analysis: getSetting(analysisKey(brandId), null),
    };
  });

  // Pull daily ad-level insights from Meta for the range (default: last 30 days).
  r.post('/api/strategist/sync', async ({ json, brandId }) => {
    const cfg = getConnectorConfig('meta');
    if (!cfg) throw new HttpError(400, 'Connect Meta first, or upload a CSV export.');
    const b = await json();
    const until = b.to || ymd(new Date());
    const since = b.from || ymd(new Date(Date.now() - 29 * 864e5));
    const data = await fetchInsights({ token: cfg.token, adAccountId: cfg.ad_account_id, since, until });
    const thumbs = await fetchAdThumbnails({ token: cfg.token, adIds: [...new Set(data.map((d) => d.ad_id).filter(Boolean))] });
    db.exec('BEGIN');
    try {
      db.prepare("DELETE FROM performance WHERE brand_id=? AND source='meta' AND date>=? AND date<=?").run(brandId, since, until);
      for (const d of data) insert('performance', { id: id('pf_'), brand_id: brandId, ...d, extra: { ...d.extra, thumbnail_url: thumbs[d.ad_id] || null }, source: 'meta', created_at: now() });
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    setSetting(`strategist_synced:${brandId}`, now());
    return { ok: true, rows: data.length, from: since, to: until };
  });

  // Upload an Ads Manager CSV export (raw body). Replaces earlier CSV rows unless ?append=1.
  r.post('/api/strategist/csv', async ({ req, query, brandId }) => {
    const text = (await readBody(req, 30 * 1024 * 1024)).toString('utf8');
    const parsed = performanceFromCsv(text);
    if (!parsed.mapping.spend || !(parsed.mapping.ad_name || parsed.mapping.ad_id)) {
      const missing = [!(parsed.mapping.ad_name || parsed.mapping.ad_id) && '"Ad name"', !parsed.mapping.spend && '"Amount spent"'].filter(Boolean).join(' and ');
      const found = (parsed.headers || []).filter(Boolean);
      throw new HttpError(400, `This CSV needs an "Ad name" and an "Amount spent" column; ${missing} is missing. Columns found: ${found.length ? found.map((h) => `"${h}"`).join(', ') : 'none'}`);
    }
    if (!parsed.rows.length) throw new HttpError(400, 'No ad rows found in the CSV');
    db.exec('BEGIN');
    try {
      if (query.append !== '1') db.prepare("DELETE FROM performance WHERE brand_id=? AND source='csv'").run(brandId);
      for (const d of parsed.rows) insert('performance', { id: id('pf_'), brand_id: brandId, ...d, source: 'csv', created_at: now() });
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return { ok: true, rows: parsed.rows.length, skipped: parsed.skipped, mapping: parsed.mapping, unmapped: parsed.unmapped };
  });

  r.delete('/api/strategist/data', ({ brandId, query }) => {
    if (query.source) db.prepare('DELETE FROM performance WHERE brand_id=? AND source=?').run(brandId, query.source);
    else db.prepare('DELETE FROM performance WHERE brand_id=?').run(brandId);
    setSetting(analysisKey(brandId), null);
    return { ok: true };
  });

  r.post('/api/strategist/analyze', async ({ json, brandId }) => {
    const b = await json();
    const data = loadRows(brandId, b.from || null, b.to || null);
    if (!data.length) throw new HttpError(400, 'No performance data yet');
    const agg = aggregate(data, assetMatchers(brandId));
    const brand = db.prepare('SELECT name, description, audience FROM brands WHERE id=?').get(brandId);
    const fmt = (x, d = 2) => (x === null || x === undefined ? 'n/a' : Number(x).toFixed(d));
    const table = agg.ads.slice(0, 60).map((a) => {
      const assetRow = a.asset ? db.prepare('SELECT prompt, meta FROM assets WHERE id=?').get(a.asset.id) : null;
      let copy = '';
      try { const m = JSON.parse(assetRow?.meta || '{}'); copy = m.copy ? JSON.stringify(m.copy).slice(0, 300) : ''; } catch { /* none */ }
      return `- "${a.ad_name}"${a.asset ? ` [${a.asset.kind}]` : ''}: spend $${fmt(a.spend)}, ROAS ${fmt(a.roas)}, CPA ${a.cpa === null ? 'n/a' : `$${fmt(a.cpa)}`}, CTR ${a.ctr === null ? 'n/a' : `${fmt(a.ctr * 100)}%`}, thumbstop ${a.thumbstop === null ? 'n/a' : `${fmt(a.thumbstop * 100)}%`}, purchases ${fmt(a.purchases, 0)}${assetRow?.prompt ? `; creative prompt: ${assetRow.prompt.slice(0, 200)}` : ''}${copy ? `; copy: ${copy}` : ''}`;
    }).join('\n');
    const base = agg.baseline;
    const prompt = `You are a senior DTC creative strategist. Analyse this Meta ad account for ${brand?.name || 'the brand'}${brand?.description ? ` (${brand.description.slice(0, 300)})` : ''}.
Account baseline over the range: spend $${fmt(base.spend)}, ROAS ${fmt(base.roas)}, CPA ${base.cpa === null ? 'n/a' : `$${fmt(base.cpa)}`}, CTR ${base.ctr === null ? 'n/a' : `${fmt(base.ctr * 100)}%`}, thumbstop ${base.thumbstop === null ? 'n/a' : `${fmt(base.thumbstop * 100)}%`}.
Ads ranked by ROAS:
${table}

Use only these numbers. Infer hooks, formats and angles from ad names, prompts and copy; say when a pattern is a guess. Return JSON:
{"summary": "2-3 sentences", "working": [{"title": "pattern", "detail": "why, citing ad names and numbers", "type": "hook|format|angle"}], "kill": [{"ad_name": "...", "reason": "..."}], "winner": {"ad_name": "...", "why": "..."}, "next_tests": ["..."], "remix_prompt": "A chat prompt asking Loopy to remix the winner into five fresh cuts: name the winning ad, what to keep (hook mechanism, format, angle), and what to vary in each of the five cuts."}`;
    const out = await completeJson(prompt, { model: config.chatModel(), maxTokens: 4000, meta: { brandId } });
    const analysis = { ...out, created_at: now(), range: { from: b.from || null, to: b.to || null } };
    setSetting(analysisKey(brandId), analysis);
    return analysis;
  });
};
