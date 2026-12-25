// Static ad generator. Planning (static-brief.js) runs the brief → copy → compliance steps from the
// copy skills and the brand's own rules; each passing ad becomes one image job that renders the
// whole finished ad (layout, type, the real pack). Shared by routes/images.js and the agent tools
// (static_ad_generator, edit_image).
import { COPY_CRAFT } from './copywriting.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { db, id, now, row, rows } from './db.js';
import { config } from './env.js';
import { chat, completeJson } from './llm.js';
import { submitJob, catalog, providerFor, onJobSucceeded } from './jobs.js';
import { assertBudget } from './usage.js';
import { getAsset, assetFile, updateAsset, saveAssetFromFile } from './storage.js';
import { bus } from './bus.js';
import { HttpError } from './http.js';
import { toJpeg } from './image-convert.js';
import { getBrand, getProduct, productBlock } from '../agent/context.js';
import { LAYOUTS, LAYOUT_KEYS, pickProduct, productReferenceIds, planStaticAds, adImagePrompt, finishFor, gateAssetCopy, recheckAsset } from './static-brief.js';

const pexec = promisify(execFile);

export const RATIOS = ['auto', '1:1', '3:4', '4:5', '9:16', '4:3', '16:9'];
export const FORMATS = LAYOUT_KEYS;
export const FORMAT_LABEL = Object.fromEntries(LAYOUT_KEYS.map((k) => [k, LAYOUTS[k].label]));

export function defaultImageModel() {
  const list = catalog('image');
  return (list.find((m) => m.default) || list[0])?.id || 'gpt-image-2.6';
}
export const normRatio = (r) => (r === 'Auto' ? 'auto' : String(r || '1:1'));
export function ratioValue(r) {
  const m = String(r || '').match(/^(\d+):(\d+)$/);
  return m ? Number(m[1]) / Number(m[2]) : 1;
}

/** Removes dashes and other banned typography from generated copy (rulebook 11.5). */
export function cleanCopy(s) {
  if (typeof s !== 'string') return s;
  return s.replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/,\s*,/g, ',').replace(/\s+([,.!?])/g, '$1').trim();
}
const cleanDeep = (o) => (Array.isArray(o) ? o.map(cleanDeep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, cleanDeep(v)])) : cleanCopy(o));

// ---------------------------------------------------------------------------------------------
// Doctrine used to rewrite the Meta copy of a finished ad (the full brief pipeline lives in static-brief.js).
const COPY_DOCTRINE = `You write the Meta feed copy for a finished direct-response static ad.

HONESTY (never broken)
- Every claim, number, result, ingredient, price, offer and guarantee comes from the product facts, description, benefits, price or reviews you are given. Never invent reviews, quotes, stats, studies, experts, discounts or guarantees.
- A quote is copied word for word from the reviews (one contiguous fragment allowed), in quotation marks, with no reviewer name.
- No amount of weight, deadline or medical claim unless it is a buyer's exact words in quotation marks. The result the product page itself sells may be named, no stronger than the page puts it. No "your gut" or "your belly" lines.
- Quotation marks are only for a real buyer's exact words.
- Follow every brand rule.

AD COPY
- primary_text: carries on from the image's headline without repeating it, and follows the guide below.
- headline: Meta headline under the image, max 40 characters, one phrase.
- description: max 30 characters, one phrase.
- Banned everywhere: em and en dashes, staccato (two short statements in a row), parallel repetition ("No X. No Y."), "It's not X. It's not Y.", hedges (might, often, usually), fillers (very, really, just), hype and AI words (game changer, unlock, discover, elevate, revolutionary, miracle, secret), emojis, hashtags.

${COPY_CRAFT}`;

// ---------------------------------------------------------------------------------------------
// Context helpers

function memories(brandId) {
  return db.prepare('SELECT text FROM memories WHERE brand_id IS NULL OR brand_id=? ORDER BY created_at').all(brandId || '').map((m) => m.text);
}

export function brandBlock(brandId) {
  const b = getBrand(brandId);
  if (!b) return 'Brand: (none)';
  const out = [`Brand: ${b.name}`];
  if (b.website) out.push(`Website: ${b.website}`);
  if (b.description) out.push(`About: ${b.description}`);
  if (b.audience) out.push(`Audience: ${b.audience}`);
  if (b.voice) out.push(`Voice: ${b.voice}`);
  if (b.colors?.length) out.push(`Brand colours: ${b.colors.join(', ')}`);
  if (b.rules?.length) out.push('Brand rules (always follow):\n' + b.rules.map((r) => `- ${r}`).join('\n'));
  const mem = memories(brandId);
  if (mem.length) out.push('Saved memory (always apply):\n' + mem.map((m) => `- ${m}`).join('\n'));
  return out.join('\n');
}

/** Small JPEG data URL of an image asset (for vision context). */
export async function smallDataUrl(assetId, max = 640) {
  const file = assetFile(assetId);
  if (!file || !fs.existsSync(file)) return null;
  const tmp = path.join(os.tmpdir(), `lb-small-${id()}.jpg`);
  try {
    await toJpeg(file, tmp, { max, quality: 80 });
    return `data:image/jpeg;base64,${fs.readFileSync(tmp).toString('base64')}`;
  } catch { return null; } finally { fs.rmSync(tmp, { force: true }); }
}

/** Light web research on the category for customer language and competitor angles. */
async function quickResearch({ brandId, product, brief }) {
  try {
    const { content } = await chat({
      model: config.fastModel(), plugins: [{ id: 'web' }], maxTokens: 1500, meta: { brandId },
      messages: [{ role: 'user', content: `Research for a static ad brief. Product: ${product?.name || 'unknown'} (${product?.description?.slice(0, 300) || ''}). Brief: ${brief || 'none'}.\nIn under 250 words list: (1) phrases real customers use about the problem and the result (quote forum/review language), (2) the 3 most common competitor ad angles in this category, (3) one under-used angle. Bullets only.` }],
    });
    return content.trim();
  } catch (e) { return ''; }
}

// ---------------------------------------------------------------------------------------------
// Planning (text only, free): brief → copy → compliance → image prompts. Plans are cached so a
// batch can be reviewed first ("brief only") and rendered later without re-planning.

const plans = new Map(); // plan_id -> { plan, created_at }
const PLAN_TTL = 12 * 3600e3;
export const getPlan = (planId) => { const p = plans.get(planId); return p && Date.now() - p.at < PLAN_TTL ? p.plan : null; };

/** Per-ad slim record for the UI, the agent and the quality docs. */
export function briefRecord(ad) {
  return {
    id: ad.id, layout: ad.layout, layout_label: LAYOUTS[ad.layout]?.label || ad.layout, awareness: ad.awareness,
    who: ad.who, moment: ad.moment, angle: ad.angle, cause: ad.cause, doubt: ad.doubt, not_said: ad.not_said,
    theme: ad.theme || '', theme_title: ad.theme_title || '', proof_ids: ad.proof_ids || [], proof_count: ad.proof_count || '',
    hook_source: ad.hook_source || null, headline_category: ad.headline_category || '', reference: ad.reference || '', why: ad.why || '',
  };
}
export function onImageRecord(ad) {
  return { headline: ad.headline || '', emphasis: ad.emphasis || [], subhead: ad.subhead || '', badges: ad.badges || [], items: ad.items || [], panels: ad.panels || [], footer: ad.footer || '', quote: ad.quote || null, cta: ad.cta || '', scene: ad.scene || '', extra_words: ad.extra_words || [] };
}

/**
 * Plans a batch without rendering. opts: { brandId, prompt, product_id, ratios, variations, reference_ids, safe_zones, research, base }.
 * Returns the cached plan: { plan_id, product_id, ratios, ads: [{ ...brief, ...copy, compliance, proof, ratio, prompt, reference_ids }] }.
 */
export async function planBatch(opts, { onProgress, signal } = {}) {
  const brandId = opts.brandId;
  let ratios = (opts.ratios?.length ? opts.ratios : ['1:1']).map(normRatio).filter((r) => RATIOS.includes(r));
  if (!ratios.length) ratios = ['1:1'];
  const n = Math.max(ratios.length, Math.min(10, Number(opts.variations) || ratios.length));
  const perRatio = Array.from({ length: n }, (_, i) => ratios[i % ratios.length]);
  const product = opts.product_id ? getProduct(opts.product_id) : pickProduct(brandId, opts.prompt);
  if (opts.product_id && !product) throw new HttpError(404, 'Product not found');
  const brand = getBrand(brandId);
  const userRefs = (opts.reference_ids || []).filter(Boolean).slice(0, 7);
  const productRefs = productReferenceIds(product);
  const researchNotes = opts.research ? await quickResearch({ brandId, product, brief: opts.prompt }) : '';
  const planned = await planStaticAds({ brandId, productId: product?.id, prompt: opts.prompt, n, base: opts.base || null, researchNotes, signal, onProgress });
  const ads = planned.ads.map((ad, i) => {
    const ratio = perRatio[i];
    const prompt = adImagePrompt(ad, { ratio, product, brand, productRefs: productRefs.length, userRefs: userRefs.length, safeZones: !!opts.safe_zones, finish: finishFor(i, planned.ads.length) });
    return { ...ad, ratio, prompt, reference_ids: [...productRefs, ...userRefs] };
  });
  const plan = {
    plan_id: id('plan_'), brand_id: brandId, product_id: product?.id || null, product_name: product?.name || null, prompt: opts.prompt || '', ratios: perRatio,
    created_at: now(), doctrine: planned.doctrine, proof_bank: planned.proof, compliance_ctx: planned.compliance_ctx, ads,
  };
  plans.set(plan.plan_id, { plan, at: Date.now() });
  for (const [k, v] of plans) if (Date.now() - v.at > PLAN_TTL) plans.delete(k);
  return plan;
}

// ---------------------------------------------------------------------------------------------
// Planning placeholders (shown in the gallery while the creative director works)

const planning = new Map(); // batch_id -> { brand_id, brief, ratios, created_at, model, project_id, product_id }
export function planningFor(brandId) {
  const out = [];
  for (const [bid, p] of planning) {
    if (brandId && p.brand_id !== brandId) continue;
    p.ratios.forEach((r, i) => out.push({ id: `plan_${bid}_${i}`, kind: 'image', status: 'planning', model: p.model, batch_id: bid, created_at: p.created_at, updated_at: p.created_at, input: { prompt: p.brief || 'Planning ad concepts', aspect_ratio: r, title: null, meta: { brief: p.brief, product_id: p.product_id, project_id: p.project_id } } }));
  }
  return out;
}
const ping = (batch_id, status) => bus.emit('job', { id: `plan_${batch_id}`, kind: 'image', status, batch_id, input: {} });

// ---------------------------------------------------------------------------------------------
// Generation

/** Estimated cost of n images in USD. */
export const imageCost = (n, model = defaultImageModel(), resolution = '2K') => Number(providerFor('image', model).estimate?.({ resolution }, model) || 0) * n;

/**
 * Plans and submits a batch. Returns { batch_id, jobs, concepts }.
 * opts: { brandId, prompt, mode, product_id, reference_ids, ratios, variations, model, project_id, safe_zones, research, resolution, batch_id }
 */
export async function generateBatch(opts, { onProgress, signal } = {}) {
  const brandId = opts.brandId;
  const mode = opts.mode === 'anything' ? 'anything' : 'ads';
  const cached = opts.plan_id ? getPlan(opts.plan_id) : null;
  if (opts.plan_id && !cached) throw new HttpError(404, 'That plan has expired. Plan the batch again.');
  if (cached && cached.brand_id !== brandId) throw new HttpError(400, 'That plan belongs to another brand');
  let ratios = (cached ? cached.ratios : opts.ratios?.length ? opts.ratios : ['1:1']).map(normRatio).filter((r) => RATIOS.includes(r));
  if (!ratios.length) ratios = ['1:1'];
  const n = cached ? cached.ads.length : Math.max(ratios.length, Math.min(10, Number(opts.variations) || ratios.length));
  const perRatio = cached ? cached.ratios : Array.from({ length: n }, (_, i) => ratios[i % ratios.length]);
  const model = opts.model || defaultImageModel();
  const resolution = opts.resolution || '2K';
  const userRefs = (opts.reference_ids || []).filter(Boolean).slice(0, 9);
  const product = cached?.product_id ? getProduct(cached.product_id) : opts.product_id ? getProduct(opts.product_id) : null;
  if (opts.product_id && !product) throw new HttpError(404, 'Product not found');
  const hero = product?.hero_asset_id && getAsset(product.hero_asset_id) ? product.hero_asset_id : null;
  const refs = [...(hero ? [hero] : []), ...userRefs];
  const brand = getBrand(brandId);
  const batch_id = opts.batch_id || id('b_');
  if (mode === 'ads' && !cached && !String(opts.prompt || '').trim() && !product) throw new HttpError(400, 'Pick a product or describe the ads you want');
  if (mode === 'anything' && !String(opts.prompt || '').trim()) throw new HttpError(400, 'Describe the image you want');

  // Check the whole batch fits the daily budget before spending on planning.
  assertBudget(imageCost(n, model, resolution));

  const baseMeta = { brief: opts.prompt || '', mode, origin: opts.origin || 'page', product_id: product?.id || null, project_id: opts.project_id || null, reference_ids: userRefs, safe_zones: !!opts.safe_zones, resolution, batch_id };
  const jobs = [];
  if (mode === 'anything') {
    const title = String(opts.prompt).replace(/\s+/g, ' ').trim().split(' ').slice(0, 7).join(' ');
    for (let i = 0; i < n; i++) {
      const ratio = perRatio[i];
      const prompt = [opts.prompt, hero ? 'Image 1 is the real product: keep it faithful (shape, colours, label).' : '', opts.safe_zones ? safeZoneLine(ratio) : ''].filter(Boolean).join('\n\n');
      jobs.push(await submitJob({ kind: 'image', model, brand_id: brandId, batch_id, input: { prompt, aspect_ratio: ratio, resolution, reference_ids: refs, product_id: product?.id || null, project_id: opts.project_id || null, title, meta: { ...baseMeta, ratio, type: 'image', copy: { primary_text: '', headline: '', description: '' } } } }));
    }
    return { batch_id, jobs, concepts: [] };
  }

  planning.set(batch_id, { brand_id: brandId, brief: opts.prompt || '', ratios: perRatio, created_at: now(), model, product_id: product?.id || null, project_id: opts.project_id || null });
  ping(batch_id, 'planning');
  let concepts = [];
  const skipped = [];
  try {
    if (!cached) onProgress?.(`Planning ${n} ad concept${n === 1 ? '' : 's'}`);
    const plan = cached || await planBatch({ ...opts, product_id: product?.id || null, ratios: perRatio, variations: n }, { onProgress, signal });
    concepts = plan.ads;
    const render = concepts.filter((c) => c.compliance?.status !== 'fail');
    for (const c of concepts) if (c.compliance?.status === 'fail') skipped.push(c);
    onProgress?.(`Rendering ${render.length} ad${render.length === 1 ? '' : 's'}: ${render.map((c) => c.headline).filter(Boolean).join(' · ').slice(0, 160)}`);
    for (const c of render) {
      const ratio = c.ratio || perRatio[0];
      const brief = briefRecord(c);
      jobs.push(await submitJob({
        kind: 'image', model, brand_id: brandId, batch_id,
        input: {
          prompt: c.prompt, aspect_ratio: ratio, resolution, reference_ids: c.reference_ids || refs, product_id: plan.product_id || null, project_id: opts.project_id || null,
          parent_id: opts.parent_id || null, title: c.headline || 'Static ad',
          meta: {
            ...baseMeta, brief: plan.prompt || opts.prompt || '', product_id: plan.product_id || null, ratio, type: 'ad', format: c.layout, plan_id: plan.plan_id,
            concept: { format: c.layout, layout: c.layout, awareness: c.awareness, angle: c.angle, ...onImageRecord(c) },
            static_brief: brief, proof: c.proof || [], compliance: c.compliance || null, doctrine: plan.doctrine,
            copy: { primary_text: c.primary_text || '', headline: c.meta_headline || '', description: c.description || '' },
          },
        },
      }));
    }
  } finally {
    planning.delete(batch_id);
    ping(batch_id, 'planned');
  }
  return { batch_id, jobs, concepts, skipped };
}

// ---------------------------------------------------------------------------------------------
// Per-asset helpers

export function requireImage(assetId) {
  const a = getAsset(assetId);
  if (!a) throw new HttpError(404, 'Image not found');
  if (a.kind !== 'image') throw new HttpError(400, 'Not an image');
  return a;
}
export const assetRatio = (a) => normRatio(a.meta?.ratio || a.meta?.aspect_ratio || (a.width && a.height ? nearestRatio(a.width / a.height) : '1:1'));
export function nearestRatio(v) {
  let best = '1:1', d = 9;
  for (const r of RATIOS.slice(1)) { const x = Math.abs(ratioValue(r) - v); if (x < d) { d = x; best = r; } }
  return best;
}
const heroOf = (a) => { const p = a.product_id ? getProduct(a.product_id) : null; return p?.hero_asset_id && getAsset(p.hero_asset_id) ? p.hero_asset_id : null; };
// pollKie spreads input.meta over {model, aspect_ratio}, so never carry those from the parent.
const carryMeta = (a, extra = {}) => ({ ...(a.meta || {}), model: undefined, aspect_ratio: undefined, public_url: undefined, public_url_at: undefined, archived: undefined, ...extra });

/** The copy of the product's other ads, newest writing first, one per on-image headline. */
export function otherAdCopy(a, limit = 10) {
  const list = rows(db.prepare(`SELECT * FROM assets WHERE kind='image' AND brand_id IS ? AND product_id IS ? AND id<>?
    AND json_extract(meta,'$.archived') IS NOT 1 AND length(json_extract(meta,'$.copy.primary_text'))>0
    ORDER BY COALESCE(json_extract(meta,'$.copy_at'), created_at) DESC LIMIT 80`).all(a.brand_id ?? null, a.product_id ?? null, a.id), ['meta']);
  const seen = new Set([a.title || '']);
  return list.filter((x) => !seen.has(x.title || '') && seen.add(x.title || '')).slice(0, limit).map((x) => x.meta.copy);
}
const othersBlock = (others) => (others.length ? `Other ads already written for this product. The same people will see them side by side, so this one must not sound like any of them. Do not reuse their opening, the phrase that brings the product in, their doubt, their way of comparing the price, or their closing line. Do not use a buyer quote that is already in one of them: pick another that proves this ad's promise, or prove it another way.
${others.map((c, i) => `--- Ad ${i + 1}: ${c.headline || ''}\n${c.primary_text}`).join('\n')}` : '');

/** Rewrites the ad copy (all fields or one). Stores it in meta.copy and returns the asset. */
export async function regenerateCopy(assetId, { field = null, instruction = '' } = {}) {
  const a = requireImage(assetId);
  const product = a.product_id ? getProduct(a.product_id) : null;
  const current = a.meta?.copy || {};
  const fields = field ? [field] : ['primary_text', 'headline', 'description'];
  for (const f of fields) if (!['primary_text', 'headline', 'description'].includes(f)) throw new HttpError(400, `Unknown field ${f}`);
  const prompt = [
    brandBlock(a.brand_id),
    product ? productBlock(product, { full: true }) : '',
    `The ad image's on-image headline: "${a.title || ''}"`,
    a.meta?.concept ? `Concept: ${JSON.stringify(a.meta.concept)}` : a.prompt ? `Image prompt: ${a.prompt.slice(0, 1200)}` : '',
    `Current copy: ${JSON.stringify(current)}`,
    fields.includes('primary_text') ? othersBlock(otherAdCopy(a)) : '',
    `Rewrite ${field ? `only "${field}"` : 'primary_text, headline and description'} so it pays off the image's headline.${instruction ? ` Direction from the user: ${instruction}` : ' Make it a fresh take, not a reword.'}`,
    `Return JSON with only these keys: ${fields.map((f) => `"${f}"`).join(', ')}.`,
  ].filter(Boolean).join('\n\n');
  const proof = (a.meta?.proof || []).map((q) => `- [${q.id}] "${q.text}"`).join('\n');
  const img = await smallDataUrl(assetId, 768);
  const out = await completeJson(proof ? `${prompt}\n\nBuyer quotes behind this ad (quote word for word only):\n${proof}` : prompt, { system: COPY_DOCTRINE, model: config.chatModel(), images: img ? [img] : [], maxTokens: 1500, meta: { brandId: a.brand_id } });
  const copy = { primary_text: '', headline: '', description: '', ...current };
  for (const f of fields) if (typeof out[f] === 'string') copy[f] = cleanCopy(out[f]);
  // Compliance gate on the new copy (Meta fields only; the on-image text is baked into the image).
  let compliance = a.meta?.compliance || null;
  try {
    const gated = await gateAssetCopy({ ...a, meta: { ...(a.meta || {}), copy } });
    for (const f of fields) copy[f] = gated.copy[f] ?? copy[f];
    compliance = gated.compliance;
  } catch { compliance = recheckAsset({ ...a, meta: { ...(a.meta || {}), copy } }); }
  return updateAsset(assetId, { meta: { ...(a.meta || {}), copy, copy_at: now(), compliance } });
}

/** Re-runs the automatic compliance checks on an asset's current copy (free, no LLM). */
export function recheckCompliance(assetId) {
  const a = requireImage(assetId);
  return updateAsset(assetId, { meta: { ...(a.meta || {}), compliance: recheckAsset(a) } });
}

/** Edit job: "change the headline to X", "make the background blue". */
export async function editImage(assetId, { instruction, model, brandId }) {
  const a = requireImage(assetId);
  if (!String(instruction || '').trim()) throw new HttpError(400, 'Say what to change');
  const ratio = assetRatio(a);
  let plan = { prompt: '', title: a.title, headline_changed: false };
  try {
    plan = await completeJson(`An existing static ad image (attached as reference image 1) has on-image headline "${a.title || ''}".\nThe user wants this edit: "${instruction}".\nWrite a precise image-edit prompt for an image model that changes only what was asked and keeps everything else identical (layout, product, colours, typography, all other text). Quote any new on-image text exactly. If the edit changes the headline, give the new headline.\nReturn JSON {"prompt": "...", "title": "the on-image headline after the edit", "headline_changed": true|false}`, { model: config.fastModel(), maxTokens: 800, meta: { brandId } });
  } catch { /* fall back to a plain instruction */ }
  const hero = heroOf(a);
  const prompt = cleanCopy(plan.prompt) || `Edit this ad image: ${instruction}. Keep everything else identical: layout, product, colours, typography and all other text.`;
  const keepProduct = hero ? '\n\nImage 2 is the real product photo: keep the product faithful to it.' : '';
  const meta = carryMeta(a, { edit_instruction: instruction, ratio, parent_asset: a.id });
  if (plan.headline_changed && plan.title) meta.concept = { ...(meta.concept || {}), headline: cleanCopy(plan.title) };
  return submitJob({
    kind: 'image', model: model || a.meta?.model || defaultImageModel(), brand_id: brandId || a.brand_id, batch_id: id('b_'),
    input: { prompt: `Image 1 is the ad to edit.\n\n${prompt}${keepProduct}`, aspect_ratio: ratio, resolution: a.meta?.resolution || '2K', reference_ids: [a.id, ...(hero ? [hero] : [])], product_id: a.product_id, project_id: a.project_id, parent_id: a.id, title: (plan.headline_changed && cleanCopy(plan.title)) || a.title, meta },
  });
}

export async function resizeImage(assetId, { ratio, brandId }) {
  const a = requireImage(assetId);
  const r = normRatio(ratio);
  if (!RATIOS.includes(r) || r === 'auto') throw new HttpError(400, 'Pick a ratio');
  const hero = heroOf(a);
  const prompt = `Image 1 is a finished static ad. Recompose this exact ad for a ${r} canvas. Keep the same headline and all other text word for word, the same product, photography style, colours and typography. Rearrange and extend the layout naturally so nothing is cropped or squashed and the text stays legible.${hero ? ' Image 2 is the real product photo: keep the product faithful to it.' : ''}${a.meta?.safe_zones ? '\n\n' + safeZoneLine(r) : ''}`;
  return submitJob({ kind: 'image', model: a.meta?.model || defaultImageModel(), brand_id: brandId || a.brand_id, batch_id: id('b_'), input: { prompt, aspect_ratio: r, resolution: a.meta?.resolution || '2K', reference_ids: [a.id, ...(hero ? [hero] : [])], product_id: a.product_id, project_id: a.project_id, parent_id: a.id, title: a.title, meta: carryMeta(a, { ratio: r, resized_from: a.id }) } });
}

export async function variationsOf(assetId, { n = 2, brandId }) {
  const a = requireImage(assetId);
  const count = Math.max(1, Math.min(6, Number(n) || 2));
  const ratio = assetRatio(a);
  const base = { ...(a.meta?.concept || { format: a.meta?.format }), headline: a.meta?.concept?.headline || a.title, static_brief: a.meta?.static_brief || null };
  if (a.meta?.type === 'image' || a.meta?.mode === 'anything') {
    return generateBatch({ brandId: brandId || a.brand_id, prompt: a.meta?.brief || a.prompt, mode: 'anything', product_id: a.product_id, project_id: a.project_id, ratios: [ratio], variations: count, model: a.meta?.model, resolution: a.meta?.resolution, reference_ids: [a.id] });
  }
  return generateBatch({ brandId: brandId || a.brand_id, prompt: a.meta?.brief || '', mode: 'ads', product_id: a.product_id, project_id: a.project_id, ratios: [ratio], variations: count, model: a.meta?.model, resolution: a.meta?.resolution, reference_ids: [a.id], safe_zones: a.meta?.safe_zones, base, parent_id: a.id });
}

export async function animateImage(assetId, { prompt, model, duration, brandId }) {
  const a = requireImage(assetId);
  const r = assetRatio(a);
  const ar = ['9:16', '16:9', '1:1', '4:3', '3:4'].includes(r) ? r : (ratioValue(r) > 1 ? '16:9' : '9:16');
  const p = String(prompt || '').trim() || 'Bring this ad to life as a short loop: slow cinematic push-in, soft natural motion in the background (light, steam, fabric), the product stays sharp and unchanged, all on-image text stays perfectly legible and unchanged. No new text.';
  return submitJob({ kind: 'video', model: model || 'seedance-2', brand_id: brandId || a.brand_id, batch_id: id('b_'), input: { prompt: p, duration: Number(duration) || 5, aspect_ratio: ar, resolution: '720p', reference_ids: [a.id], product_id: a.product_id, project_id: a.project_id, parent_id: a.id, title: a.title ? `${a.title} (animated)` : 'Animated ad', sound: false, meta: { type: 'animation', source_asset: a.id, ratio: ar } } });
}

// ---------------------------------------------------------------------------------------------
// Listing

export function listImages({ brandId, saved, product_id, project_id, ratio, model, archived, q, owner, type, limit = 400 }) {
  const where = ["kind='image'", "role='generated'", "json_extract(meta,'$.part_of') IS NULL"]; // ad-cut frames live with their video
  const args = [];
  if (brandId) { where.push('brand_id=?'); args.push(brandId); }
  if (saved === '1' || saved === 'true' || saved === true) where.push('saved=1');
  if (product_id) { where.push('product_id=?'); args.push(product_id); }
  if (project_id) { where.push('project_id=?'); args.push(project_id); }
  if (ratio) { where.push("COALESCE(json_extract(meta,'$.ratio'), json_extract(meta,'$.aspect_ratio'))=?"); args.push(ratio); }
  if (model) { where.push("json_extract(meta,'$.model')=?"); args.push(model); }
  if (owner === 'agent') where.push("json_extract(meta,'$.origin')='agent'");
  else if (owner === 'me') where.push("COALESCE(json_extract(meta,'$.origin'),'page')!='agent'");
  if (type === 'image') where.push("(json_extract(meta,'$.type')='image' OR json_extract(meta,'$.mode')='anything')");
  else if (type === 'ad') where.push("COALESCE(json_extract(meta,'$.type'),'ad')!='image' AND COALESCE(json_extract(meta,'$.mode'),'ads')!='anything'");
  if (q) { where.push('(title LIKE ? OR prompt LIKE ?)'); args.push(`%${q}%`, `%${q}%`); }
  where.push(archived === '1' ? "COALESCE(json_extract(meta,'$.archived'),0)=1" : "COALESCE(json_extract(meta,'$.archived'),0)=0");
  return rows(db.prepare(`SELECT * FROM assets WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT ${Math.min(Number(limit) || 400, 1000)}`).all(...args), ['meta'])
    .map((a) => ({ ...a, url: `/media/${a.path}`, thumb: `/api/images/${a.id}/thumb.jpg` }));
}

export function pendingImages(brandId) {
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const jobs = rows(db.prepare(`SELECT * FROM jobs WHERE kind='image' AND json_extract(input,'$.meta.part_of') IS NULL AND ${brandId ? 'brand_id=? AND' : ''} (status IN ('queued','running') OR (status='failed' AND created_at>? AND COALESCE(json_extract(output,'$.dismissed'),0)=0)) ORDER BY created_at DESC LIMIT 200`).all(...(brandId ? [brandId, since] : [since])), ['input', 'output']);
  const slim = jobs.map((j) => ({ id: j.id, kind: j.kind, status: j.status, model: j.model, batch_id: j.batch_id, error: j.error, created_at: j.created_at, updated_at: j.updated_at, est_cost_usd: j.est_cost_usd, input: { prompt: j.input?.meta?.brief || j.input?.prompt, title: j.input?.title, aspect_ratio: j.input?.aspect_ratio, product_id: j.input?.product_id, project_id: j.input?.project_id, reference_ids: j.input?.meta?.reference_ids || [], meta: { mode: j.input?.meta?.mode, type: j.input?.meta?.type, origin: j.input?.meta?.origin } } }));
  return [...planningFor(brandId), ...slim];
}

export function dismissJob(jobId) {
  const j = row(db.prepare('SELECT * FROM jobs WHERE id=?').get(jobId), ['output']);
  if (!j) throw new HttpError(404, 'Job not found');
  db.prepare('UPDATE jobs SET output=? WHERE id=?').run(JSON.stringify({ ...(j.output || {}), dismissed: 1 }), jobId);
  bus.emit('job', { id: jobId, kind: j.kind, status: j.status, dismissed: true });
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------
// Render check: a vision pass reads every finished ad. When a word is missing, misspelt or extra, or the
// pack is drawn wrong, the ad is rendered once more with the findings and the faulty one is archived.

/** Words an ad must show, from its planned on-image copy. */
export function requiredWords(meta = {}) {
  const c = meta.concept || {};
  const out = [];
  if (c.layout === 'quote_card' && c.quote?.text) out.push(c.quote.text); else if (c.headline) out.push(c.headline);
  if (c.subhead) out.push(c.subhead);
  for (const b of c.badges || []) out.push(b);
  for (const x of c.items || []) for (const part of String(x).split('|')) if (part.trim()) out.push(part.trim());
  for (const pnl of c.panels || []) { if (pnl.label) out.push(pnl.label); if (pnl.caption) out.push(pnl.caption); }
  if (c.footer) out.push(c.footer);
  for (const x of c.extra_words || []) out.push(x);
  return out.filter(Boolean);
}

export async function checkRenderedAd(asset, { heroId } = {}) {
  const img = await smallDataUrl(asset.id, 1024);
  if (!img) return null;
  const hero = heroId ? await smallDataUrl(heroId, 768) : null;
  const words = requiredWords(asset.meta);
  const j = await completeJson(`You check a finished static ad before it runs. Image 1 is the ad.${hero ? ' Image 2 is the real product photo.' : ''}
Words the ad must show, each spelled exactly: ${words.map((w) => `"${w}"`).join(', ') || '(none listed)'}.
Text printed on the product pack itself does not count as extra words.
Check: (1) every listed word is present and spelled right; (2) no other words were added outside the pack; (3) the pack matches the real product (shape, colours, logo, flavour or variant, label lettering not garbled)${hero ? '' : ' as far as you can tell'}; (4) obvious rendering faults (warped hands or objects, melted text, duplicated products).
Return JSON: {"pass": true|false, "missing": ["listed words missing or misspelt, as drawn"], "extra": ["added words"], "product_ok": true|false, "product_issues": "", "faults": ["..."]}
Fail only for real defects a client would reject.`, { model: config.chatModel(), images: hero ? [img, hero] : [img], maxTokens: 800, meta: { brandId: asset.brand_id } });
  return { pass: !!j.pass && j.product_ok !== false, missing: j.missing || [], extra: j.extra || [], product_ok: j.product_ok !== false, product_issues: j.product_issues || '', faults: j.faults || [], checked_at: now() };
}

/**
 * The real label, free: image models smear a pack's smallest print, so the real pack photo's print is laid over the
 * drawn pack where they disagree. The first render stays beside the file. Needs a product photo with a transparent
 * background and the OpenCV env. Returns { ok, packs, placed } or { ok:false, reason }; the ad is untouched when not ok.
 */
export async function realLabel(assetId, heroId) {
  const file = assetFile(assetId), pack = heroId && assetFile(heroId);
  if (!file || !pack || !fs.existsSync(file) || !fs.existsSync(pack)) return { ok: false, reason: 'No product photo to match' };
  const py = path.join(config.dataDir, 'pyenv', 'bin', 'python');
  if (!fs.existsSync(py)) return { ok: false, reason: 'OpenCV env not installed (npm run setup:cv)' };
  const { dir, name, ext } = path.parse(file);
  const drawn = path.join(dir, `${name}.drawn${ext}`), out = path.join(dir, `${name}.label${ext}`);
  try {
    // Always starts from the first render, so running it twice gives the same picture.
    const from = fs.existsSync(drawn) ? drawn : file;
    const { stdout } = await pexec(py, [path.resolve(import.meta.dirname, '../scripts/real_label.py'), from, pack, out], { timeout: 180000 });
    const r = JSON.parse(String(stdout).trim().split('\n').pop());
    if (!r.ok) return r;
    if (from === file) fs.copyFileSync(file, drawn);
    fs.renameSync(out, file);
    const a = getAsset(assetId);
    updateAsset(assetId, { meta: { ...(a.meta || {}), real_label: { packs: r.packs, at: now() } } });
    return r;
  } catch (e) { return { ok: false, reason: String(e.message || e).slice(0, 200) }; }
}

/** The real label on a finished ad, asked for by a person. */
export async function fixLabel(assetId) {
  const a = getAsset(assetId);
  if (!a) throw new HttpError(404, 'Image not found');
  const job = a.job_id ? row(db.prepare('SELECT input FROM jobs WHERE id=?').get(a.job_id), ['input']) : null;
  const productId = a.meta?.product_id || job?.input?.product_id;
  const heroId = productId ? getProduct(productId)?.hero_asset_id : null;
  const r = await realLabel(assetId, heroId);
  if (!r.ok) throw new HttpError(409, `The label was left as it is: ${r.reason}`);
  return getAsset(assetId);
}

/** Checks a picked list: known ids only, no repeats, exactly n, topped up in the given order. */
export function settlePick(picked, ids, n) {
  const seen = [...new Set((picked || []).map(Number))].filter((i) => Number.isInteger(i) && i >= 1 && i <= ids.length).slice(0, n);
  for (let i = 1; i <= ids.length && seen.length < n; i++) if (!seen.includes(i)) seen.push(i);
  return seen.map((i) => ids[i - 1]);
}

const STILL_FIXES = { calm: ['amount'], keep: ['box'], white: ['box', 'to'], height: ['box', 'base', 'by'], measure: ['x', 'from', 'to', 'colour'], swap: ['box', 'divider'], wipe: ['box'], tint: ['box', 'from', 'to', 'range'], move: ['box', 'by'], slide: ['box', 'by', 'gap', 'from'], patch: ['box', 'from'] };

/** Keeps only known fixes with sane numbers. */
export function stillFixes(list) {
  const share = (v) => Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 1;
  return (Array.isArray(list) ? list : []).filter((f) => {
    if (!f || !Object.hasOwn(STILL_FIXES, f.fix)) return false;
    if (STILL_FIXES[f.fix].includes('box') && !(Array.isArray(f.box) && f.box.length === 4 && f.box.every(share) && f.box[2] > f.box[0] && f.box[3] > f.box[1])) return false;
    if (f.fix === 'height') return share(f.base) && share(f.by) && f.base > f.box[1];
    if (f.fix === 'move') return Array.isArray(f.by) && f.by.length === 2 && f.by.every((v) => Math.abs(Number(v)) <= 1);
    if (f.fix === 'patch') return Array.isArray(f.from) && f.from.length === 2 && f.from.every(share);
    if (f.fix === 'slide') return Number(f.by) !== 0 && Math.abs(Number(f.by)) <= 0.15 && [f.gap, f.from].every((v) => v === undefined || share(v));
    if (f.fix === 'tint') return [f.from, f.to].every((c) => Array.isArray(c) && c.length === 3 && c.every((v) => Number(v) >= 0 && Number(v) <= 255));
    if (f.fix === 'swap') return Array.isArray(f.divider) && f.divider.length === 2 && f.divider.every(share) && f.box[0] < f.divider[0] && f.divider[0] <= f.divider[1] && f.divider[1] < f.box[2];
    if (f.fix === 'measure') return share(f.x) && share(f.from) && share(f.to) && Number(f.to) > Number(f.from);
    return true;
  }).map((f) => Object.fromEntries(['fix', ...STILL_FIXES[f.fix]].filter((k) => f[k] !== undefined).map((k) => [k, k === 'fix' ? f[k] : Array.isArray(f[k]) ? f[k].map(Number) : Number(f[k])])));
}

/** Small repairs to a finished ad without rendering it again. Saves the result as a new image beside the first. */
export async function touchUpStill(assetId, list) {
  const a = getAsset(assetId), fixes = stillFixes(list);
  if (!a) throw new HttpError(404, 'Image not found');
  if (!fixes.some((f) => f.fix !== 'keep')) throw new HttpError(400, 'No repair to make');
  const py = path.join(config.dataDir, 'pyenv', 'bin', 'python');
  if (!fs.existsSync(py)) throw new HttpError(409, 'Repairs need one setup step first: npm run setup:cv');
  const out = path.join(os.tmpdir(), `lb-still-${id()}.png`), spec = `${out}.json`;
  fs.writeFileSync(spec, JSON.stringify(fixes));
  try {
    const { stdout } = await pexec(py, [path.resolve(import.meta.dirname, '../scripts/still_touchup.py'), assetFile(assetId), out, spec], { timeout: 180000 });
    const r = JSON.parse(String(stdout).trim().split('\n').pop());
    if (!r.ok) throw new HttpError(409, `The image was left as it is: ${r.reason}`);
    const { compliance, copy, concept, type, product_id: productId } = a.meta || {};
    return await saveAssetFromFile(out, { mime: 'image/png', kind: 'image', role: a.role, brand_id: a.brand_id, product_id: a.product_id, project_id: a.project_id, title: a.title, prompt: a.prompt, job_id: a.job_id, parent_id: a.id, meta: { compliance, copy, concept, type, product_id: productId, touchup: fixes } });
  } finally { fs.rmSync(out, { force: true }); fs.rmSync(spec, { force: true }); }
}

/** Splits ads 1..count over at most `sheets` sheets, as evenly as possible. */
export function sheetGroups(count, sheets) {
  const k = Math.min(count, sheets), out = [];
  for (let i = 0, at = 1; i < k; i++) { const size = Math.floor(count / k) + (i < count % k ? 1 : 0); out.push(Array.from({ length: size }, () => at++)); }
  return out;
}

/** Puts pictures side by side at one height and returns a JPEG data URL. */
async function sideBySide(files) {
  const out = path.join(os.tmpdir(), `lb-sheet-${id()}.jpg`);
  const each = files.map((_, i) => `[${i}:v]scale=-2:1000,pad=iw+24:ih:12:0:white,setsar=1,format=yuv420p[s${i}]`).join(';');
  const join = files.length > 1 ? `;${files.map((_, i) => `[s${i}]`).join('')}hstack=inputs=${files.length}[v]` : '';
  try {
    await pexec('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', each + join, '-map', files.length > 1 ? '[v]' : '[s0]', '-frames:v', '1', '-q:v', '3', out], { timeout: 60000 });
    return `data:image/jpeg;base64,${fs.readFileSync(out).toString('base64')}`;
  } catch { throw new HttpError(409, 'One of these images could not be read'); } finally { fs.rmSync(out, { force: true }); }
}

/**
 * Picks the strongest set of n from finished ads: a vision pass looks at them together, drops visible faults and
 * repeats, and keeps the widest spread of moments, layouts and buyers. Costs nothing on media.
 */
export async function pickStrongest(assetIds, n) {
  const ads = assetIds.map((x) => getAsset(x)).filter(Boolean);
  const ids = ads.map((a) => a.id);
  if (ids.length <= n) return { ids, why: [] };
  if (ids.length > 32) throw new HttpError(400, 'Pick from up to 32 ads at a time');
  // A model call takes 8 pictures, so ads go side by side on up to 8 sheets.
  const groups = sheetGroups(ads.length, 8);
  const images = [];
  for (const g of groups) images.push(await sideBySide(g.map((i) => assetFile(ads[i - 1].id))));
  const j = await completeJson(`You choose which finished static ads a brand should run together. ${ads.length} ads are attached on ${groups.length} sheets, each sheet read left to right: ${groups.map((g, i) => `sheet ${i + 1} holds ads ${g.join(', ')}`).join('; ')}. Their headlines: ${ads.map((a, i) => `${i + 1}. ${a.meta?.concept?.headline || a.meta?.concept?.quote?.text || a.title || 'untitled'}`).join(' | ')}
Choose the ${n} that make the strongest set. In order of weight:
1. Leave out any ad with a visible fault: smudged or patched areas, garbled words, a story that reads in the wrong order, props that contradict the message, text that is hard to read, a soft or blurry photograph, a pack squeezed out of shape or tight against the edge, words set across a person whose head is cropped off.
2. Every ad must earn its place by itself: a moment a buyer recognises at once, a picture that carries the idea before the words are read, and a line worth stopping for. A face that shows the feeling stops people better than a pack alone, so keep the ads that have one. The set must look like one brand: leave out a cartoon or 3D picture when the rest are photographs, and the other way round. Leave out plain pack shots, with a quote or with a list of numbers, unless nothing better is left; a poster where one giant word carries the moment is not one of those, and one or two of them in a set break up the photographs.
3. Together they should cover different buyers, moments, places and layouts. Never keep two that make the same point or use the same quote.
Put the strongest ad first and never place two similar looking ads side by side.
Return JSON: {"pick": [numbers in running order], "why": ["one short reason per picked ad"], "left_out": [{"ad": number, "reason": ""}]}`, { model: config.chatModel(), images, maxTokens: 2500, meta: { brandId: ads[0].brand_id } });
  return { ids: settlePick(j.pick, ids, n), why: j.why || [], left_out: j.left_out || [] };
}

const fixNote = (qa) => [
  qa.missing?.length ? `These words were wrong or missing last time; draw them exactly: ${qa.missing.map((w) => `"${w}"`).join(', ')}.` : '',
  qa.extra?.length ? `Remove these extra words: ${qa.extra.map((w) => `"${w}"`).join(', ')}.` : '',
  qa.product_ok === false ? `The pack was drawn wrong (${qa.product_issues || 'it did not match the photo'}); copy the real product photo exactly.` : '',
  qa.faults?.length ? `Avoid: ${qa.faults.join('; ')}.` : '',
].filter(Boolean).join(' ');

onJobSucceeded(async (job, assets) => {
  const m = job.input?.meta || {};
  if (job.kind !== 'image' || m.type !== 'ad' || m.qa === false || process.env.LB_RENDER_CHECK === '0') return;
  const asset = assets[0] && getAsset(assets[0].id);
  if (!asset) return;
  const heroId = job.input.product_id ? getProduct(job.input.product_id)?.hero_asset_id : null;
  // First the free fix: small print smeared on the pack is put right from the real photo, not by paying for a new render.
  if (heroId && getAsset(heroId)) await realLabel(asset.id, heroId);
  let qa;
  try { qa = await checkRenderedAd(asset, { heroId: heroId && getAsset(heroId) ? heroId : null }); } catch (e) { qa = null; }
  if (!qa) return;
  const attempt = Number(m.qa_attempt || 1);
  // One paid fix, only for defects a buyer sees at a glance: wrong or missing words, added words, the wrong pack.
  const serious = (qa.missing?.length || 0) + (qa.extra?.length || 0) > 0 || qa.product_ok === false;
  if (qa.pass || attempt >= 2 || !serious) {
    updateAsset(asset.id, { meta: { ...(getAsset(asset.id)?.meta || {}), qa: { ...qa, status: qa.pass ? 'pass' : 'review', attempt } } });
    return;
  }
  try {
    const retry = await submitJob({
      kind: 'image', model: job.model, brand_id: job.brand_id, batch_id: job.batch_id,
      input: { ...job.input, prompt: `${job.input.prompt}\n\nFix from the last render: ${fixNote(qa)}`, meta: { ...m, qa_attempt: attempt + 1, qa_previous: asset.id } },
    });
    updateAsset(asset.id, { meta: { ...(getAsset(asset.id)?.meta || {}), archived: true, qa: { ...qa, status: 'replaced', attempt, replaced_by_job: retry.id } } });
  } catch (e) {
    // Over the daily cap or no media key: keep the ad and flag it for a person.
    updateAsset(asset.id, { meta: { ...(getAsset(asset.id)?.meta || {}), qa: { ...qa, status: 'review', attempt, note: String(e.message || e).slice(0, 200) } } });
  }
});

