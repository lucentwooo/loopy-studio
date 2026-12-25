// Launch: drafts of Meta campaigns built from generated creatives. Export ZIP + bulk CSV, or publish (always PAUSED) via the Marketing API.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { db, id, now, insert, update, row, rows } from '../lib/db.js';
import { needBrand } from '../lib/brand-scope.js';
import { HttpError } from '../lib/http.js';
import { bus } from '../lib/bus.js';
import { config } from '../lib/env.js';
import { getAsset, absPath } from '../lib/storage.js';
import { buildLaunchPlan, buildBulkCsv, publishLaunch, aspectOf, OBJECTIVES, CTAS } from '../lib/meta.js';
import { getConnectorConfig } from './connectors.js';

const pexec = promisify(execFile);
const getLaunch = (lid) => row(db.prepare('SELECT * FROM launches WHERE id=?').get(lid), ['spec', 'result']);

/** Per-ad copy from asset.meta.copy (accepts the field names the image generator and chat tools use). */
export function adFromAsset(a, defaults = {}) {
  const c = a.meta?.copy || {};
  const pick = (...ks) => { for (const k of ks) if (c[k]) return String(c[k]); return ''; };
  const cta = pick('cta', 'call_to_action').toUpperCase().replace(/\s+/g, '_');
  return {
    asset_id: a.id, kind: a.kind, aspect: aspectOf(a.width, a.height), thumb: a.url, title: a.title || '',
    name: (a.title || '').slice(0, 80),
    primary_text: pick('primary_text', 'primary', 'primaryText', 'body', 'text'),
    headline: pick('headline', 'title'),
    description: pick('description', 'link_description'),
    cta: CTAS.includes(cta) ? cta : defaults.cta || 'SHOP_NOW',
    url: pick('url', 'link', 'website_url') || defaults.url || '',
  };
}

function defaultUrl(brandId, asset) {
  const p = asset?.product_id ? db.prepare('SELECT url FROM products WHERE id=?').get(asset.product_id) : null;
  if (p?.url) return p.url;
  const b = brandId ? db.prepare('SELECT website FROM brands WHERE id=?').get(brandId) : null;
  if (!b?.website) return '';
  return /^https?:\/\//.test(b.website) ? b.website : `https://${b.website}`;
}

/** Creates a draft from asset ids. Used by the page and the launch_ads_draft agent tool. */
export function createLaunchDraft(brandId, { asset_ids = [], name, objective = 'OUTCOME_SALES', daily_budget = 50, split } = {}) {
  const ads = [];
  for (const aid of asset_ids) {
    const a = getAsset(aid);
    if (!a || !['image', 'video'].includes(a.kind)) continue;
    ads.push(adFromAsset(a, { url: defaultUrl(brandId, a) }));
  }
  const date = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const spec = {
    campaign: { name: name || `Launch ${date}`, objective, daily_budget: Number(daily_budget) || 50, budget_level: 'adset', pixel_id: '' },
    split: split || { mode: 'aspect', n: 3 },
    targeting: { countries: ['US'], age_min: 18, age_max: 65 },
    ads,
  };
  const l = { id: id('l_'), brand_id: brandId || null, name: spec.campaign.name, channel: 'meta', spec, status: 'draft', created_at: now(), updated_at: now() };
  insert('launches', l);
  return getLaunch(l.id);
}

function metaStatus() {
  const cfg = getConnectorConfig('meta');
  return cfg ? { connected: true, account: cfg.account || null, ad_account_id: cfg.ad_account_id, page_id: cfg.page_id || null, instagram_actor_id: cfg.instagram_actor_id || null } : { connected: false };
}

function specWithIdentity(spec) {
  const m = getConnectorConfig('meta') || {};
  return { ...spec, page_id: spec.page_id || m.page_id || null, instagram_actor_id: spec.instagram_actor_id || m.instagram_actor_id || null };
}

const safeName = (s, fallback) => (String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || fallback);

async function publishInBackground(lid) {
  const l = getLaunch(lid);
  const cfg = getConnectorConfig('meta');
  const spec = specWithIdentity(l.spec);
  const plan = buildLaunchPlan(spec);
  const tmp = fs.mkdtempSync(path.join(config.dataDir, 'launch-'));
  const thumbs = {};
  try {
    for (const ad of spec.ads.filter((a) => a.kind === 'video')) {
      const out = path.join(tmp, `${ad.asset_id}.jpg`);
      try { await pexec('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.5', '-i', absPath(getAsset(ad.asset_id).path), '-frames:v', '1', out]); thumbs[ad.asset_id] = out; } catch { /* Meta may reject without a thumbnail */ }
    }
    const res = await publishLaunch(plan, {
      token: cfg.token, adAccountId: cfg.ad_account_id,
      media: (aid) => { const a = getAsset(aid); return a ? { kind: a.kind, file: absPath(a.path), thumbFile: thumbs[aid] } : null; },
      onProgress: (msg) => { update('launches', lid, { result: { progress: msg }, updated_at: now() }); },
    });
    update('launches', lid, { status: 'published', result: { ...res, ad_account_id: cfg.ad_account_id, published_at: now() }, updated_at: now() });
    bus.emit('notify', { message: `“${l.name}” is in Meta Ads Manager, paused`, level: 'info', type: 'launch' });
  } catch (e) {
    update('launches', lid, { status: 'failed', result: { error: String(e.message || e), partial: e.partial || null }, updated_at: now() });
    bus.emit('notify', { message: `Launch failed: ${e.message}`, level: 'error', type: 'launch' });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

export default (r) => {
  r.get('/api/launch/status', () => ({ meta: metaStatus(), objectives: OBJECTIVES, ctas: CTAS }));

  r.get('/api/launches', ({ brandId }) => rows(db.prepare('SELECT * FROM launches WHERE brand_id=? ORDER BY updated_at DESC LIMIT 100').all(brandId), ['spec', 'result'])
    .map((l) => ({ ...l, ad_count: l.spec?.ads?.length || 0, thumbs: (l.spec?.ads || []).slice(0, 4).map((a) => getAsset(a.asset_id)?.url).filter(Boolean) })));
  r.post('/api/launches', async ({ json, brandId }) => {
    needBrand(brandId);
    const b = await json();
    if (b.spec) {
      const l = { id: id('l_'), brand_id: brandId, name: b.spec.campaign?.name || 'Untitled launch', channel: 'meta', spec: b.spec, status: 'draft', created_at: now(), updated_at: now() };
      insert('launches', l);
      return getLaunch(l.id);
    }
    return createLaunchDraft(brandId, b);
  });
  // Ad rows for assets (used when adding creatives to an open draft).
  r.post('/api/launch/ads', async ({ json, brandId }) => {
    const b = await json();
    return (b.asset_ids || []).map((aid) => getAsset(aid)).filter((a) => a && ['image', 'video'].includes(a.kind)).map((a) => adFromAsset(a, { url: defaultUrl(brandId, a) }));
  });
  r.get('/api/launches/:id', ({ params }) => {
    const l = getLaunch(params.id);
    if (!l) throw new HttpError(404, 'Launch not found');
    for (const a of l.spec?.ads || []) a.thumb = getAsset(a.asset_id)?.url || null;
    return { ...l, check: buildLaunchPlan(specWithIdentity(l.spec)) };
  });
  r.patch('/api/launches/:id', async ({ params, json }) => {
    const l = getLaunch(params.id);
    if (!l) throw new HttpError(404, 'Launch not found');
    if (l.status === 'publishing') throw new HttpError(409, 'This launch is publishing');
    const b = await json();
    const spec = b.spec || l.spec;
    for (const a of spec.ads || []) delete a.thumb;
    update('launches', params.id, { spec, name: spec.campaign?.name || l.name, updated_at: now(), ...(l.status === 'failed' ? { status: 'draft' } : {}) });
    const out = getLaunch(params.id);
    return { ...out, check: buildLaunchPlan(specWithIdentity(out.spec)) };
  });
  r.delete('/api/launches/:id', ({ params }) => { db.prepare('DELETE FROM launches WHERE id=?').run(params.id); return { ok: true }; });

  // ZIP with media files + Meta bulk-upload CSV + copy sheet.
  r.post('/api/launches/:id/export', async ({ params, res }) => {
    const l = getLaunch(params.id);
    if (!l) throw new HttpError(404, 'Launch not found');
    const plan = buildLaunchPlan(l.spec, { requirePage: false });
    if (!plan.ok) throw new HttpError(400, plan.errors.join('. '));
    const tmp = fs.mkdtempSync(path.join(config.dataDir, 'launch-zip-'));
    try {
      const names = {};
      const used = new Set();
      l.spec.ads.forEach((a, i) => {
        const asset = getAsset(a.asset_id);
        if (!asset) return;
        const ext = path.extname(asset.path);
        let n = `${String(i + 1).padStart(2, '0')}-${safeName(a.name || asset.title, asset.id)}${ext}`;
        while (used.has(n)) n = n.replace(ext, `-x${ext}`);
        used.add(n);
        fs.copyFileSync(absPath(asset.path), path.join(tmp, n));
        names[a.asset_id] = n;
      });
      const { csv } = buildBulkCsv(l.spec, names);
      fs.writeFileSync(path.join(tmp, 'meta-bulk-upload.csv'), csv);
      fs.writeFileSync(path.join(tmp, 'README.txt'), [
        `${l.name}: ${l.spec.ads.length} ads, all set to PAUSED.`, '',
        'Upload: Meta Ads Manager → Import ads in bulk → choose meta-bulk-upload.csv.',
        'Upload the image and video files to your ad account media library first so the file names in the CSV match.',
        ...(plan.warnings.length ? ['', 'Notes:', ...plan.warnings.map((w) => `- ${w}`)] : []),
      ].join('\n'));
      const zip = path.join(tmp, 'launch.zip');
      await pexec('zip', ['-j', '-q', zip, ...fs.readdirSync(tmp).filter((f) => f !== 'launch.zip').map((f) => path.join(tmp, f))]);
      const data = fs.readFileSync(zip);
      if (l.status === 'draft') update('launches', l.id, { status: 'exported', updated_at: now() });
      res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Length': data.length, 'Content-Disposition': `attachment; filename="${safeName(l.name, 'launch')}.zip"` });
      res.end(data);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  // Publish to Meta (PAUSED). Runs in the background; poll GET /api/launches/:id.
  r.post('/api/launches/:id/publish', ({ params }) => {
    const l = getLaunch(params.id);
    if (!l) throw new HttpError(404, 'Launch not found');
    if (!getConnectorConfig('meta')) throw new HttpError(400, 'Connect your Meta ad account first (Connectors → Meta).');
    if (l.status === 'publishing') throw new HttpError(409, 'Already publishing');
    if (l.status === 'published') throw new HttpError(409, 'Already published. Duplicate it to launch again.');
    const plan = buildLaunchPlan(specWithIdentity(l.spec));
    if (!plan.ok) throw new HttpError(400, plan.errors.join('. '));
    update('launches', l.id, { status: 'publishing', result: { progress: 'Starting' }, updated_at: now() });
    publishInBackground(l.id);
    return getLaunch(l.id);
  });
  r.post('/api/launches/:id/duplicate', ({ params }) => {
    const l = getLaunch(params.id);
    if (!l) throw new HttpError(404, 'Launch not found');
    const copy = { id: id('l_'), brand_id: l.brand_id, name: `${l.name} (copy)`, channel: l.channel, spec: { ...l.spec, campaign: { ...l.spec.campaign, name: `${l.spec.campaign?.name || l.name} (copy)` } }, status: 'draft', created_at: now(), updated_at: now() };
    insert('launches', copy);
    return getLaunch(copy.id);
  });
};

// A publish interrupted by a restart is marked failed by server/lib/recovery.js once the server owns its port.
