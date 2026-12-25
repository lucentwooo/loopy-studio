// Meta Marketing API helpers plus pure builders (launch plan, bulk CSV, insights + CSV normalisers) that are unit-tested.
// Access tokens are passed in per call and never logged.
import fs from 'node:fs';

export const GRAPH = 'https://graph.facebook.com/v21.0';

export const OBJECTIVES = [
  { id: 'OUTCOME_SALES', label: 'Sales', optimization: 'OFFSITE_CONVERSIONS' },
  { id: 'OUTCOME_TRAFFIC', label: 'Traffic', optimization: 'LINK_CLICKS' },
  { id: 'OUTCOME_ENGAGEMENT', label: 'Engagement', optimization: 'POST_ENGAGEMENT' },
  { id: 'OUTCOME_AWARENESS', label: 'Awareness', optimization: 'REACH' },
];
export const CTAS = ['SHOP_NOW', 'LEARN_MORE', 'ORDER_NOW', 'BUY_NOW', 'GET_OFFER', 'SIGN_UP', 'SUBSCRIBE', 'CONTACT_US', 'DOWNLOAD'];

export const normActId = (v) => {
  const s = String(v || '').trim().replace(/^act_/, '');
  return /^\d+$/.test(s) ? `act_${s}` : null;
};

/** Low-level Graph call. GET params go in the query; POST params are form-encoded (objects JSON-encoded). */
export async function graph(path, { token, method = 'GET', params = {}, form = null, timeoutMs = 60000 } = {}) {
  const url = new URL(path.startsWith('http') ? path : `${GRAPH}/${path.replace(/^\//, '')}`);
  const enc = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v));
  let body;
  if (method === 'GET') {
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) url.searchParams.set(k, enc(v));
    if (token) url.searchParams.set('access_token', token);
  } else if (form) {
    body = form;
    if (token) body.append('access_token', token);
  } else {
    body = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) body.append(k, enc(v));
    if (token) body.append('access_token', token);
  }
  const r = await fetch(url, { method, body, signal: AbortSignal.timeout(timeoutMs) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) {
    const e = new Error(`Meta: ${j.error?.error_user_msg || j.error?.message || `HTTP ${r.status}`}`);
    e.status = r.status === 400 || r.status === 401 || r.status === 403 ? 400 : 502;
    e.meta = j.error || null;
    throw e;
  }
  return j;
}

/** Checks the token can see the ad account. Returns { adAccountId, account }. */
export async function verifyMeta({ token, adAccountId }, g = graph) {
  const act = normActId(adAccountId);
  if (!act) { const e = new Error('Ad account id should look like act_1234567890'); e.status = 400; throw e; }
  const accounts = [];
  let next = 'me/adaccounts';
  let params = { fields: 'id,account_id,name,account_status,currency,timezone_name', limit: 200 };
  for (let page = 0; next && page < 10; page++) {
    const j = await g(next, { token, params });
    accounts.push(...(j.data || []));
    if (accounts.some((a) => a.id === act)) break;
    next = j.paging?.next || null;
    params = {};
  }
  const acc = accounts.find((a) => a.id === act);
  if (!acc) { const e = new Error(`This token cannot access ${act}. It sees ${accounts.length} ad account(s)${accounts.length ? `: ${accounts.slice(0, 5).map((a) => a.id).join(', ')}` : ''}.`); e.status = 400; throw e; }
  return { adAccountId: act, account: { id: acc.id, name: acc.name, currency: acc.currency, timezone: acc.timezone_name, status: acc.account_status } };
}

/* ---------------- Launch ---------------- */

export function aspectOf(w, h) {
  if (!w || !h) return 'other';
  const r = w / h;
  const known = [['1:1', 1], ['4:5', 0.8], ['9:16', 9 / 16], ['16:9', 16 / 9], ['3:4', 0.75], ['4:3', 4 / 3]];
  let best = known[0];
  for (const k of known) if (Math.abs(k[1] - r) < Math.abs(best[1] - r)) best = k;
  return Math.abs(best[1] - r) < 0.04 ? best[0] : 'other';
}

/** Groups ad indexes into ad sets per the split mode: single | aspect | per_n. */
export function splitAdSets(ads, split = { mode: 'aspect' }) {
  const mode = split?.mode || 'aspect';
  if (mode === 'single' || ads.length === 0) return [{ key: 'all', label: 'All ads', ads: ads.map((_, i) => i) }];
  if (mode === 'per_n') {
    const n = Math.max(1, Math.min(50, Number(split.n) || 3));
    const out = [];
    for (let i = 0; i < ads.length; i += n) out.push({ key: `g${out.length + 1}`, label: `Group ${out.length + 1}`, ads: ads.slice(i, i + n).map((_, j) => i + j) });
    return out;
  }
  const groups = new Map();
  ads.forEach((a, i) => {
    const k = a.aspect || 'other';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(i);
  });
  return [...groups.entries()].map(([k, idx]) => ({ key: k, label: k === 'other' ? 'Other sizes' : k, ads: idx }));
}

/**
 * Turns a launch spec into Graph payloads. Everything is created PAUSED.
 * spec: { campaign:{name, objective, daily_budget (USD), budget_level:'adset'|'campaign', pixel_id}, split:{mode,n},
 *         targeting:{countries, age_min, age_max}, page_id, instagram_actor_id, ads:[{asset_id, kind, aspect, name, primary_text, headline, description, cta, url}] }
 * Image/video ids are placeholders ({IMAGE_HASH:<asset_id>}, {VIDEO_ID:<asset_id>}, {THUMB_HASH:<asset_id>}) filled in after upload.
 */
export function buildLaunchPlan(spec, { requirePage = true } = {}) {
  const errors = [];
  const warnings = [];
  const c = spec.campaign || {};
  const name = String(c.name || '').trim();
  if (!name) errors.push('Campaign name is required');
  const objective = OBJECTIVES.find((o) => o.id === c.objective) || OBJECTIVES[0];
  const budget = Number(c.daily_budget);
  if (!(budget >= 1)) errors.push('Daily budget must be at least $1');
  const ads = spec.ads || [];
  if (!ads.length) errors.push('Pick at least one creative');
  if (requirePage && !spec.page_id) errors.push('A Facebook Page id is needed to publish ads (add it to the Meta connector)');
  ads.forEach((a, i) => {
    const label = a.name || `Ad ${i + 1}`;
    if (!a.url) errors.push(`${label}: website URL is required`);
    else if (!/^https?:\/\//i.test(a.url)) errors.push(`${label}: URL must start with http(s)://`);
    if (!a.primary_text) warnings.push(`${label}: no primary text`);
    if (!a.headline) warnings.push(`${label}: no headline`);
    if (!['image', 'video'].includes(a.kind)) errors.push(`${label}: only images and videos can be launched`);
  });

  const cbo = c.budget_level === 'campaign';
  const cents = Math.round(budget * 100);
  const groups = splitAdSets(ads, spec.split);
  let optimization = objective.optimization;
  let promoted;
  if (objective.id === 'OUTCOME_SALES') {
    if (c.pixel_id) promoted = { pixel_id: String(c.pixel_id), custom_event_type: 'PURCHASE' };
    else { optimization = 'LINK_CLICKS'; warnings.push('No pixel id: Sales ad sets will optimise for link clicks. Add a pixel id to optimise for purchases.'); }
  }
  const t = spec.targeting || {};
  const targeting = {
    geo_locations: { countries: (t.countries?.length ? t.countries : ['US']).map((x) => String(x).toUpperCase()) },
    age_min: Math.max(18, Number(t.age_min) || 18),
    age_max: Math.min(65, Number(t.age_max) || 65),
    targeting_automation: { advantage_audience: 0 },
  };

  const campaign = {
    name, objective: objective.id, status: 'PAUSED', special_ad_categories: [], buying_type: 'AUCTION',
    ...(cbo ? { daily_budget: cents, bid_strategy: 'LOWEST_COST_WITHOUT_CAP' } : { is_adset_budget_sharing_enabled: false }),
  };
  // ABO: the daily budget is split across ad sets (at least $1 each).
  const perSet = cbo ? null : Math.max(100, Math.floor(cents / Math.max(1, groups.length)));
  if (!cbo && groups.length > 1) warnings.push(`Budget split across ${groups.length} ad sets: $${(perSet / 100).toFixed(2)}/day each`);
  const adsets = groups.map((g, gi) => ({
    key: g.key,
    ad_indexes: g.ads,
    params: {
      name: `${name} · ${g.label}`.slice(0, 200), status: 'PAUSED', billing_event: 'IMPRESSIONS', optimization_goal: optimization,
      targeting, ...(cbo ? {} : { daily_budget: perSet, bid_strategy: 'LOWEST_COST_WITHOUT_CAP' }),
      ...(promoted ? { promoted_object: promoted } : {}),
    },
    index: gi,
  }));

  const adPayloads = ads.map((a, i) => {
    const cta = CTAS.includes(a.cta) ? a.cta : 'SHOP_NOW';
    const identity = { page_id: spec.page_id ? String(spec.page_id) : '{PAGE_ID}', ...(spec.instagram_actor_id ? { instagram_user_id: String(spec.instagram_actor_id) } : {}) };
    const story = a.kind === 'video'
      ? { ...identity, video_data: { video_id: `{VIDEO_ID:${a.asset_id}}`, image_hash: `{THUMB_HASH:${a.asset_id}}`, message: a.primary_text || '', title: a.headline || '', link_description: a.description || '', call_to_action: { type: cta, value: { link: a.url } } } }
      : { ...identity, link_data: { link: a.url, message: a.primary_text || '', name: a.headline || '', description: a.description || '', image_hash: `{IMAGE_HASH:${a.asset_id}}`, call_to_action: { type: cta, value: { link: a.url } } } };
    const adName = (a.name || `${name} · Ad ${i + 1}`).slice(0, 200);
    return {
      index: i, asset_id: a.asset_id, kind: a.kind, adset_key: groups.find((g) => g.ads.includes(i))?.key,
      creative: { name: `${adName} creative`.slice(0, 200), object_story_spec: story },
      ad: { name: adName, status: 'PAUSED' },
    };
  });
  return { ok: errors.length === 0, errors, warnings, campaign, adsets, ads: adPayloads };
}

/** Replaces {IMAGE_HASH:x} style placeholders inside a payload. */
export function fillPlaceholders(obj, media) {
  return JSON.parse(JSON.stringify(obj), (_, v) => {
    if (typeof v !== 'string') return v;
    const m = v.match(/^\{(IMAGE_HASH|VIDEO_ID|THUMB_HASH):(.+)\}$/);
    if (!m) return v;
    const val = { IMAGE_HASH: media[m[2]]?.image_hash, VIDEO_ID: media[m[2]]?.video_id, THUMB_HASH: media[m[2]]?.thumb_hash }[m[1]];
    if (!val) throw new Error(`Missing uploaded media for ${m[2]}`);
    return val;
  });
}

const csvCell = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (header, rowsArr) => [header, ...rowsArr].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

export const BULK_COLUMNS = ['Campaign Name', 'Campaign Status', 'Campaign Objective', 'Buying Type', 'Campaign Daily Budget', 'Ad Set Name', 'Ad Set Run Status', 'Ad Set Daily Budget', 'Optimization Goal', 'Billing Event', 'Countries', 'Age Min', 'Age Max', 'Ad Name', 'Ad Status', 'Title', 'Body', 'Link Description', 'Link', 'Call to Action', 'Image File Name', 'Video File Name'];

/** Meta Ads Manager bulk-import style CSV (one row per ad). `fileNames[asset_id]` gives the media file name inside the ZIP. */
export function buildBulkCsv(spec, fileNames = {}) {
  const plan = buildLaunchPlan(spec, { requirePage: false });
  const out = [];
  for (const ad of plan.ads) {
    const set = plan.adsets.find((s) => s.key === ad.adset_key);
    const a = spec.ads[ad.index];
    out.push([
      plan.campaign.name, 'PAUSED', plan.campaign.objective, 'AUCTION', plan.campaign.daily_budget ? (plan.campaign.daily_budget / 100).toFixed(2) : '',
      set.params.name, 'PAUSED', set.params.daily_budget ? (set.params.daily_budget / 100).toFixed(2) : '', set.params.optimization_goal, set.params.billing_event,
      set.params.targeting.geo_locations.countries.join(', '), set.params.targeting.age_min, set.params.targeting.age_max,
      ad.ad.name, 'PAUSED', a.headline || '', a.primary_text || '', a.description || '', a.url || '', CTAS.includes(a.cta) ? a.cta : 'SHOP_NOW',
      a.kind === 'image' ? fileNames[a.asset_id] || '' : '', a.kind === 'video' ? fileNames[a.asset_id] || '' : '',
    ]);
  }
  return { csv: toCsv(BULK_COLUMNS, out), plan };
}

/**
 * Uploads media and creates campaign → ad sets → creatives → ads, all PAUSED.
 * media(asset_id) must return { kind, file, thumbFile? }. Returns ids; on failure throws with err.partial = what was created.
 */
export async function publishLaunch(plan, { token, adAccountId, media, onProgress = () => {} }, g = graph) {
  const act = normActId(adAccountId);
  const created = { campaign_id: null, adsets: {}, ads: [], media: {} };
  const step = async (label, fn) => { onProgress(label); return fn(); };
  try {
    for (const ad of plan.ads) {
      if (created.media[ad.asset_id]) continue;
      const m = media(ad.asset_id);
      if (!m?.file || !fs.existsSync(m.file)) throw new Error(`Media file missing for ${ad.asset_id}`);
      const uploadImage = async (file) => {
        const j = await g(`${act}/adimages`, { token, method: 'POST', params: { bytes: fs.readFileSync(file).toString('base64') } });
        const first = Object.values(j.images || {})[0];
        if (!first?.hash) throw new Error('Meta did not return an image hash');
        return first.hash;
      };
      if (m.kind === 'video') {
        const form = new FormData();
        form.append('source', new Blob([fs.readFileSync(m.file)]), m.file.split('/').pop());
        const v = await step(`Uploading video ${ad.asset_id}`, () => g(`${act}/advideos`, { token, method: 'POST', form, timeoutMs: 600000 }));
        const entry = { video_id: v.id };
        if (m.thumbFile) entry.thumb_hash = await uploadImage(m.thumbFile);
        // Wait for Meta to finish processing before the creative references it.
        for (let i = 0; i < 60; i++) {
          const s = await g(v.id, { token, params: { fields: 'status' } });
          const st = s.status?.video_status;
          if (st === 'ready') break;
          if (st === 'error') throw new Error('Meta could not process the video');
          await new Promise((res) => setTimeout(res, 5000));
        }
        created.media[ad.asset_id] = entry;
      } else {
        created.media[ad.asset_id] = { image_hash: await step(`Uploading image ${ad.asset_id}`, () => uploadImage(m.file)) };
      }
    }
    const camp = await step('Creating campaign', () => g(`${act}/campaigns`, { token, method: 'POST', params: plan.campaign }));
    created.campaign_id = camp.id;
    for (const s of plan.adsets) {
      const res = await step(`Creating ad set ${s.params.name}`, () => g(`${act}/adsets`, { token, method: 'POST', params: { ...s.params, campaign_id: camp.id } }));
      created.adsets[s.key] = res.id;
    }
    for (const ad of plan.ads) {
      const creative = fillPlaceholders(ad.creative, created.media);
      const cr = await step(`Creating creative ${ad.ad.name}`, () => g(`${act}/adcreatives`, { token, method: 'POST', params: creative }));
      const res = await step(`Creating ad ${ad.ad.name}`, () => g(`${act}/ads`, { token, method: 'POST', params: { ...ad.ad, adset_id: created.adsets[ad.adset_key], creative: { creative_id: cr.id } } }));
      created.ads.push({ asset_id: ad.asset_id, ad_id: res.id, creative_id: cr.id, name: ad.ad.name });
    }
    return created;
  } catch (e) {
    e.partial = created;
    throw e;
  }
}

/* ---------------- Performance (insights + CSV) ---------------- */

const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(/[^0-9.\-eE]/g, ''));
  return Number.isFinite(n) ? n : null;
};
const pickAction = (list, types) => {
  for (const t of types) { const a = (list || []).find((x) => x.action_type === t); if (a) return num(a.value); }
  return null;
};
const PURCHASE_TYPES = ['omni_purchase', 'purchase', 'offsite_conversion.fb_pixel_purchase'];

/** Normalises one /insights row (level=ad). Thumbstop = 3-second video plays / impressions. */
export function normalizeInsight(r) {
  const impressions = num(r.impressions) || 0;
  const v3 = pickAction(r.actions, ['video_view']) ?? num(r.video_3_sec_watched_actions?.[0]?.value);
  return {
    date: r.date_start || null, ad_id: r.ad_id || null, ad_name: r.ad_name || null,
    spend: num(r.spend) || 0, impressions, clicks: num(r.inline_link_clicks) ?? num(r.clicks) ?? 0,
    purchases: pickAction(r.actions, PURCHASE_TYPES) || 0, revenue: pickAction(r.action_values, PURCHASE_TYPES) || 0,
    thumbstop: v3 !== null && impressions ? v3 / impressions : null,
    extra: { campaign_name: r.campaign_name || null, adset_name: r.adset_name || null, video_3s: v3 },
  };
}

/** Pulls daily ad-level insights for a date range (follows paging). */
export async function fetchInsights({ token, adAccountId, since, until }, g = graph) {
  const act = normActId(adAccountId);
  const out = [];
  let next = `${act}/insights`;
  let params = {
    level: 'ad', time_increment: 1, limit: 500, time_range: { since, until },
    fields: 'ad_id,ad_name,adset_name,campaign_name,spend,impressions,clicks,inline_link_clicks,actions,action_values,date_start,date_stop',
  };
  for (let page = 0; next && page < 50; page++) {
    const j = await g(next, { token, params, timeoutMs: 120000 });
    out.push(...(j.data || []).map(normalizeInsight));
    next = j.paging?.next || null;
    params = {};
  }
  return out;
}

/** Creative thumbnails for ad ids: { ad_id: url }. */
export async function fetchAdThumbnails({ token, adIds }, g = graph) {
  const out = {};
  for (let i = 0; i < adIds.length; i += 50) {
    const j = await g('', { token, params: { ids: adIds.slice(i, i + 50).join(','), fields: 'creative{thumbnail_url,image_url}' } }).catch(() => ({}));
    for (const [k, v] of Object.entries(j || {})) out[k] = v?.creative?.image_url || v?.creative?.thumbnail_url || null;
  }
  return out;
}

/** RFC 4180 CSV parser. Detects comma, tab or semicolon delimiters; strips a BOM. */
export function parseCsv(text) {
  const s = String(text || '').replace(/^\uFEFF/, '');
  const firstLine = s.split(/\r?\n/, 1)[0] || '';
  const delim = [',', '\t', ';'].map((d) => [d, firstLine.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rowsOut = [];
  let rowArr = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"' && cell === '') q = true;
    else if (ch === delim) { rowArr.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      rowArr.push(cell); cell = '';
      if (rowArr.some((c) => c !== '')) rowsOut.push(rowArr);
      rowArr = [];
    } else cell += ch;
  }
  rowArr.push(cell);
  if (rowArr.some((c) => c !== '')) rowsOut.push(rowArr);
  return rowsOut;
}

// Ads Manager export headers → our fields. First matching header wins (order = preference).
const CSV_MAP = {
  ad_name: [/^ad name$/, /^ad$/, /^ad_name$/],
  ad_id: [/^ad id$/, /^ad_id$/],
  date: [/^day$/, /^date$/, /^reporting starts$/, /^date start$/],
  spend: [/^amount spent/, /^spend/, /^cost$/],
  impressions: [/^impressions$/],
  clicks: [/^link clicks$/, /^clicks \(all\)$/, /^clicks$/, /^outbound clicks$/],
  purchases: [/^purchases$/, /^website purchases$/, /^meta pixel purchases?$/, /^conversions$/],
  revenue: [/^purchases conversion value$/, /^website purchases conversion value$/, /^purchase conversion value$/, /^purchase value$/, /^conversion value$/, /^revenue$/],
  roas: [/^purchase roas/, /^website purchase roas/, /^roas$/],
  video_3s: [/^3.second video plays$/, /^video plays at 3s$/, /^3s video views$/],
  thumbstop: [/^thumbstop/, /^hook rate/],
  campaign_name: [/^campaign name$/],
  adset_name: [/^ad set name$/],
};

/** Maps a Meta Ads Manager CSV export to performance rows. Returns { rows, mapping, unmapped, skipped }. */
export function performanceFromCsv(text) {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], mapping: {}, unmapped: table[0] || [], headers: (table[0] || []).map((h) => h.trim()), skipped: 0 };
  const headers = table[0].map((h) => h.trim());
  const norm = headers.map((h) => h.toLowerCase().replace(/\s+/g, ' ').trim());
  const mapping = {};
  for (const [field, patterns] of Object.entries(CSV_MAP)) {
    for (const p of patterns) {
      const i = norm.findIndex((h, idx) => p.test(h) && !Object.values(mapping).includes(idx));
      if (i >= 0) { mapping[field] = i; break; }
    }
  }
  const out = [];
  let skipped = 0;
  const order = mapping.date === undefined ? 'mdy' : dateOrder(table.slice(1).map((r) => r[mapping.date]));
  for (const r of table.slice(1)) {
    const get = (f) => (mapping[f] === undefined ? null : r[mapping[f]]);
    const name = (get('ad_name') || '').trim();
    const adId = (get('ad_id') || '').trim();
    if (!name && !adId) { skipped++; continue; }
    const spend = num(get('spend')) || 0;
    const impressions = num(get('impressions')) || 0;
    let revenue = num(get('revenue'));
    if (revenue === null && num(get('roas')) !== null) revenue = num(get('roas')) * spend;
    const v3 = num(get('video_3s'));
    let thumbstop = v3 !== null && impressions ? v3 / impressions : null;
    if (thumbstop === null && num(get('thumbstop')) !== null) {
      const t = num(get('thumbstop'));
      thumbstop = /%/.test(String(get('thumbstop'))) || t > 1 ? t / 100 : t;
    }
    out.push({
      date: normDate(get('date'), order), ad_id: adId || null, ad_name: name || adId,
      spend, impressions, clicks: num(get('clicks')) || 0, purchases: num(get('purchases')) || 0, revenue: revenue || 0, thumbstop,
      extra: { campaign_name: get('campaign_name') || null, adset_name: get('adset_name') || null, video_3s: v3 },
    });
  }
  return { rows: out, mapping: Object.fromEntries(Object.entries(mapping).map(([k, i]) => [k, headers[i]])), unmapped: headers.filter((_, i) => !Object.values(mapping).includes(i)), headers, skipped };
}

const SLASH_DATE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
const ymdOf = (y, mo, d) => {
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (mo < 1 || mo > 12 || d < 1 || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null; // no 31/02 or month 13
  return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

/** Day-first or month-first for a column of dates: Ads Manager US exports use M/D/YYYY, most other locales D/M/YYYY. */
export function dateOrder(values) {
  for (const v of values || []) {
    const m = String(v || '').trim().match(SLASH_DATE);
    if (m && Number(m[1]) > 12) return 'dmy';
  }
  return 'mdy';
}

/** A CSV date as YYYY-MM-DD, or null when it is not a real date. order: 'mdy' (default) or 'dmy'. */
export function normDate(v, order = 'mdy') {
  if (!v) return null;
  const s = String(v).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return ymdOf(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const m = s.match(SLASH_DATE);
  if (m) {
    const [a, b, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return order === 'dmy' ? ymdOf(y, b, a) : ymdOf(y, a, b);
  }
  if (/^[\d\s/.-]+$/.test(s)) return null; // numeric but not a shape we know: do not guess
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : ymdOf(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
