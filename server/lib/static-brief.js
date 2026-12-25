// Static ad brief pipeline: proof bank → brief (angle, proof, layout) → copy → compliance gate →
// image prompt. Every step before the image prompt is text only, so a batch can be planned and
// checked for free and rendered later (images-ads.js does the rendering).
//
// Guidance comes from any static ad skills the brand has (e.g. static-ad-brief-generator,
// static-ad-headline-generator) and the brand's own folder (CLAUDE.md hard rules and the markdown
// docs in context/, when present). The brand's rules win.
import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';
import { config } from './env.js';
import { completeJson } from './llm.js';
import { getAsset } from './storage.js';
import { getBrand, getProduct, brandProducts } from '../agent/context.js';
import { getSkill, loadSkill, brandHardRules, readBrandDoc, brandRoot } from './skills.js';
import { checkAdCopy, copyFields, getPath, setPath, autoFix, statusOf, findQuote, normText } from './static-compliance.js';
import { readDirective, directiveBlock } from './static-directive.js';
import { COPY_CRAFT } from './copywriting.js';

// ---------------------------------------------------------------------------------------------
// Layouts: common direct-response static ad structures (form only, never words).

export const LAYOUTS = {
  bold_statement: {
    label: 'Bold headline + pack', awareness: ['problem', 'solution'],
    plan: 'Huge headline across the top, one accent subhead line, the real pack large in a real setting, 2 pill badges, a footer bar. The default format.',
    elements: { headline: true, subhead: true, badges: [2, 2], footer: true },
  },
  spec_grid: {
    label: 'Macro spec grid', awareness: ['solution', 'product'],
    plan: 'Headline on top, the pack on one side, a 2x2 grid of big-number spec tiles (value + small label) on the other, footer bar. Numbers only from the product facts.',
    elements: { headline: true, items: [4, 4], footer: true },
  },
  us_vs_them: {
    label: 'Us vs them split', awareness: ['solution', 'problem'],
    plan: 'Split frame. Brand side first (left), vibrant, with a green tick; the usual category habit (the habit or product the buyer uses today) on the other side, muted, with a red cross. A short label and caption per side, headline on top, footer bar.',
    elements: { headline: true, panels: [2, 2], footer: true },
  },
  quote_card: {
    label: 'Buyer quote card', awareness: ['product', 'problem'],
    plan: 'A big review card with 5 stars and one verbatim buyer quote as the hook, "buyer review" credit with no name, the pack beside it, footer bar.',
    elements: { quote: true, badges: [0, 2], footer: true },
  },
  problem_solution: {
    label: 'Problem / solution split', awareness: ['problem'],
    plan: 'Two matched frames of the same setting: the problem moment (muted) then the fix with the pack (warm). One caption per frame, headline above, footer bar.',
    elements: { headline: true, panels: [2, 2], footer: true },
  },
  checklist: {
    label: 'Checklist note', awareness: ['problem', 'unaware'],
    plan: 'A clipboard or note in a real setting (a fridge door, a desk, a car dashboard) with a short headline and 3 tick-box lines in the customer\'s words; the pack beside it; one pill; footer bar.',
    elements: { headline: true, items: [3, 3], badges: [0, 1], footer: true },
  },
  native_scene: {
    label: 'Candid photo + caption', awareness: ['unaware', 'problem'],
    plan: 'A candid phone photo of the buyer\'s real moment (a car at dawn, a work break, a kitchen bench) with the pack in shot, and the headline in a white rounded caption card like a story post. One small subhead. No footer bar.',
    elements: { headline: true, subhead: true },
  },
  offer_stack: {
    label: 'Offer stack', awareness: ['most'], needsOffer: true,
    plan: 'Only with a real offer from the facts: product named in the headline with the deal, packs stacked, offer pills, footer bar with the offer. Most-aware audiences only.',
    elements: { headline: true, subhead: true, badges: [2, 3], footer: true },
  },
};
// The user's own art direction (a request that fixes the headline or describes the picture). Never rotated in.
LAYOUTS.directed = {
  label: 'As directed', awareness: ['unaware', 'problem', 'solution', 'product', 'most'],
  plan: 'The picture the user described, with only the words they allow.',
  elements: { headline: true, subhead: true, badges: [0, 2], footer: true },
};
export const LAYOUT_KEYS = Object.keys(LAYOUTS).filter((k) => k !== 'directed');
const OFFER_WORDS = /\b(offer|deal|sale|discount|bundle|save|saving|free|% off|black friday|subscribe|price)\b/i;

// ---------------------------------------------------------------------------------------------
// Product, references and proof

const squash = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** The product a prompt is about: a name or handle it mentions (longest match), else the brand's namesake, else the best-reviewed. */
export function pickProduct(brandId, prompt = '') {
  const list = brandProducts(brandId);
  if (!list.length) return null;
  const p = squash(prompt);
  const hits = list.map((x) => ({ x, n: Math.max(...[x.name, x.handle].filter(Boolean).map((k) => (p.includes(squash(k)) ? squash(k).length : 0))) })).filter((h) => h.n > 0).sort((a, b) => b.n - a.n);
  if (hits.length) return hits[0].x;
  const brand = getBrand(brandId);
  return list.find((x) => squash(x.name) === squash(brand?.name)) || [...list].sort((a, b) => (b.reviews?.length || 0) - (a.reviews?.length || 0))[0];
}

/**
 * Hero photo first, then up to two more of the product's own photos. A product sold in several variants
 * (flavours, colours) keeps only the hero: the other photos usually show other variants, and the image model
 * blends them into the pack it draws.
 */
export function productReferenceIds(product, max = 3) {
  if (!product) return [];
  const ids = [];
  if (product.hero_asset_id && getAsset(product.hero_asset_id)) ids.push(product.hero_asset_id);
  if (ids.length && (product.variants || []).length > 1) return ids;
  const more = db.prepare("SELECT id FROM assets WHERE product_id=? AND role='product' AND kind='image' ORDER BY created_at").all(product.id).map((r) => r.id);
  for (const aid of more) if (ids.length < max && !ids.includes(aid)) ids.push(aid);
  return ids;
}

function safeDoc(brandId, rel, cap = 20000) {
  try { const t = readBrandDoc(brandId, rel); return t.length > cap ? t.slice(0, cap) + '\n[cut]' : t; } catch { return ''; }
}

/** Parses context/customer-voice.md: themes with confirmed counts, and numbered verbatim quotes with source ids (e.g. review#12). */
export function parseCustomerVoice(md) {
  const themes = [];
  const quotes = [];
  if (!md) return { themes, quotes, base: '' };
  const base = (md.match(/## The base\n([\s\S]*?)\n## /) || [])[1]?.split('\n').filter((l) => l.startsWith('- ')).slice(0, 2).join('\n') || '';
  const parts = md.split(/^## /m).slice(1);
  for (const part of parts) {
    const head = part.split('\n')[0];
    const hm = head.match(/^(\d+)\.\s+(.+)$/);
    if (!hm) continue;
    const file = (part.match(/proof\/buyers\/([\w-]+)\.json/) || [])[1] || `theme${hm[1]}`;
    const conf = part.match(/Confirmed:\s*\*\*([\d,]+)\*\*\s+of\s+([\d,]+)/);
    const mention = part.match(/Mention it:\s*([\d,]+)/);
    const ads = part.match(/His ads:\s*([^(\n]+)/);
    const sowhat = part.match(/So what for the ads:\s*(.+)/);
    const summary = (part.split('\n').slice(1).find((l) => l.trim() && !l.startsWith('-')) || '').trim();
    themes.push({ key: file, title: hm[2].trim(), summary, confirmed: conf ? conf[1] : null, base: conf ? conf[2] : null, mention: mention?.[1] || null, ads: ads?.[1]?.trim() || '', so_what: sowhat?.[1]?.trim() || '' });
    for (const m of part.matchAll(/^\d+\.\s+"(.+)"\s+\(([^)]*)\)/gm)) {
      const id = (m[2].match(/\b[A-Za-z][\w-]*#\d+\b/) || [])[0] || `${file}:${quotes.length + 1}`;
      quotes.push({ id, text: m[1], theme: file, source: m[2], origin: 'customer-voice' });
    }
  }
  return { themes, quotes, base };
}

/** Facts corpus (for the number check) as plain text. */
export function factsText(product, themes = [], base = '') {
  if (!product) return base;
  const out = [product.name, product.description, product.price, ...(product.benefits || []), ...(product.variants || []).map((v) => (typeof v === 'string' ? v : v.name))];
  for (const f of product.facts || []) out.push(`${f.label}: ${f.value || f.summary || ''} ${(f.lines || []).join(' ')}`);
  for (const t of themes) if (t.confirmed) out.push(`${t.title}: ${t.confirmed} of ${t.base} reviews (confirmed)`);
  out.push(base);
  return out.filter(Boolean).join('\n');
}

/** Proof bank for a brand + product: stored reviews and the brand's customer-voice quotes and counts. */
export function gatherProof(brandId, product) {
  const quotes = [];
  (product?.reviews || []).forEach((r, i) => {
    if (!r?.text) return;
    const src = String(r.source || '');
    quotes.push({ id: (src.match(/\b[A-Za-z][\w-]*#\d+\b/) || [])[0] || `${product.id}#${i + 1}`, text: r.text, rating: r.rating || null, theme: (src.match(/proof\/buyers\/([\w-]+)\.json/) || [])[1] || null, source: src || 'product reviews', origin: 'review' });
  });
  const voice = parseCustomerVoice(safeDoc(brandId, 'context/customer-voice.md'));
  for (const q of voice.quotes) quotes.push(q);
  const themes = voice.themes;
  for (const q of quotes) if (!q.theme) q.theme = null;
  return { quotes, themes, base: voice.base, facts: factsText(product, themes, voice.base) };
}

function brandCompliance(brand, product, proof) {
  const rules = (brand?.rules || []).join('\n');
  const names = [brand?.name, ...(product ? [product.name, product.handle] : []), ...brandProducts(brand?.id).map((p) => p.name)].filter(Boolean);
  const hookNames = [...new Set(names.flatMap((n) => [n, n.replace(/^the\s+/i, '')]))].filter((n) => n.replace(/[^a-z0-9]/gi, '').length >= 4);
  const quoteOnlyNames = [...rules.matchAll(/(?:The\s+)?([A-Z][\w]+(?:\s[A-Z][\w]+)*)\s+is the sister brand/g)].map((m) => m[1]);
  const bannedTopics = (product?.facts || []).filter((f) => /^not settled/i.test(f.summary || f.value || '')).map((f) => f.label);
  const personNames = [];
  const root = brandRoot(brand?.id);
  if (root) {
    const bm = safeDoc(brand.id, 'context/brand.md', 8000);
    for (const m of bm.matchAll(/\b(?:founder|contact|director) is ([A-Z][a-z]+)/g)) personNames.push(m[1]);
    for (const m of bm.matchAll(/Our contact is ([A-Z][a-z]+)/g)) personNames.push(m[1]);
  }
  return { quotes: proof.quotes, facts: proof.facts, hookNames, quoteOnlyNames, bannedTopics, personNames: [...new Set(personNames)] };
}

// ---------------------------------------------------------------------------------------------
// Doctrine from the skills

function mdSection(text, heading) {
  const lines = String(text || '').split('\n');
  const i = lines.findIndex((l) => /^#{1,6}\s/.test(l) && l.replace(/^#+\s*/, '').toLowerCase().startsWith(heading.toLowerCase()));
  if (i < 0) return '';
  const level = lines[i].match(/^#+/)[0].length;
  let j = i + 1;
  while (j < lines.length && !(/^#{1,6}\s/.test(lines[j]) && lines[j].match(/^#+/)[0].length <= level)) j++;
  return lines.slice(i, j).join('\n').trim();
}
const readIf = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };

const FALLBACK_DOCTRINE = `Static ad rules (condensed): one idea and one emotion per headline; it must hurt or give hope; carry one concrete detail; customer words over marketer words; blame a habit or mechanism, never the customer; headline 5-9 words for bold statics; subhead adds one new concrete thing (15-25 words); callouts 4 words max, one benefit each, traceable to facts; no staccato (two statements in one headline), no parallel repetition, no "It's not X. It's not Y.", no hedges (might, often, usually), no fillers (very, really, just), no hype (game changer, unlock, discover, revolutionary, miracle), no emojis, no em or en dashes.`;

/** Doctrine text for the brief and copy steps, pulled from the skills the brand can see. */
export function staticDoctrine(brandId) {
  const used = [];
  const out = [];
  const brief = loadSkill(brandId, 'static-ad-brief-generator');
  if (brief) {
    used.push('static-ad-brief-generator');
    for (const h of ['Core Philosophy', 'The 12 Non-Negotiable Copy Rules', 'Headline Structure Patterns', 'Subheadlines', 'Callouts', 'Copy Length Standards by Format', 'Format Selection Logic', 'MANDATORY: Per-Concept Copy Audit']) {
      const s = mdSection(brief.text, h);
      if (s) out.push(s.replace(/\[`?references\/[^\]]*\]\([^)]*\)/g, 'the blacklist below'));
    }
  }
  const head = getSkill(brandId, 'static-ad-headline-generator');
  if (head) {
    used.push('static-ad-headline-generator');
    const t = readIf(head.file);
    for (const h of ['Step 0.5', 'Step 4: Quality Check']) { const s = mdSection(t, h); if (s) out.push(s); }
    const cats = readIf(path.join(head.dir, 'headline-categories.md'));
    if (cats) {
      const names = [...cats.matchAll(/^## \d+\.\s+(.+)$/gm)].map((m) => m[1].trim());
      if (names.length) out.push(`### Headline categories (pick one per concept, never print the name)\n${names.join('; ')}`);
      const guide = mdSection(cats, 'Quick Selection Guide');
      if (guide) out.push(guide.slice(0, 3500));
    }
  }
  const lib = brief ? path.dirname(brief.dir) : head ? path.dirname(head.dir) : null;
  if (lib) {
    for (const f of ['banned_patterns_ai_copy_blacklist.md', 'words_that_kill_conversion.md']) {
      const t = readIf(path.join(lib, f));
      if (t) { out.push(t.replace(/\\([#*\[\]_-])/g, '$1').slice(0, 6000)); used.push(f.replace(/\.md$/, '')); }
    }
  }
  if (!out.length) out.push(FALLBACK_DOCTRINE);
  return { text: out.join('\n\n').slice(0, 42000), used };
}

/** Brand docs that sit above the skills: hard rules, the ad process, current ads, concepts, tone. */
function brandDocs(brandId) {
  const used = [];
  const parts = [];
  const rules = brandHardRules(brandId, 9000);
  if (rules) { parts.push(`## Brand hard rules (CLAUDE.md, these beat any skill)\n${rules}`); used.push('CLAUDE.md'); }
  const proc = safeDoc(brandId, 'context/ad-process.md', 6000);
  if (proc) { parts.push(`## The brand's ad process\n${proc}`); used.push('context/ad-process.md'); }
  const bm = safeDoc(brandId, 'context/brand.md', 8000);
  for (const h of ['Tone', 'What not to say']) { const s = mdSection(bm, h); if (s) { parts.push(s); if (!used.includes('context/brand.md')) used.push('context/brand.md'); } }
  const now = safeDoc(brandId, 'context/ads-now.md', 4000);
  if (now) { parts.push(`## What the brand's current ads already say\n${now}`); used.push('context/ads-now.md'); }
  const concepts = safeDoc(brandId, 'context/concepts.md', 12000);
  if (concepts) { parts.push(`## Approved concepts, hook templates and real lines\n${concepts}`); used.push('context/concepts.md'); }
  return { text: parts.join('\n\n'), used };
}

function brandLine(brand) {
  if (!brand) return 'Brand: (none)';
  const out = [`Brand: ${brand.name}`];
  if (brand.description) out.push(`About: ${brand.description}`);
  if (brand.audience) out.push(`Audience: ${brand.audience}`);
  if (brand.voice) out.push(`Voice: ${brand.voice}`);
  if (brand.rules?.length) out.push('Brand rules:\n' + brand.rules.map((r) => `- ${r}`).join('\n'));
  const mem = db.prepare('SELECT text FROM memories WHERE brand_id IS NULL OR brand_id=? ORDER BY created_at').all(brand.id).map((m) => m.text);
  if (mem.length) out.push('Saved memory:\n' + mem.map((m) => `- ${m}`).join('\n'));
  return out.join('\n');
}

function productFacts(product) {
  if (!product) return 'No product selected: make brand-level ads and never show or invent a package.';
  const L = [`Product: ${product.name}`];
  if (product.description) L.push(`Description: ${product.description}`);
  if (product.price) L.push(`Price: ${product.price}`);
  if (product.benefits?.length) L.push(`Benefits (product page): ${product.benefits.join('; ')}`);
  if (product.facts?.length) L.push('Facts (the only product claims and numbers allowed):\n' + product.facts.map((f) => `- ${f.label}: ${f.value || f.summary}`).join('\n'));
  return L.join('\n');
}

function proofBlock(proof, { ids = null, cap = 80 } = {}) {
  const L = [];
  if (proof.base) L.push(`Review base:\n${proof.base}`);
  if (proof.themes.length) {
    L.push('What buyers say (confirmed counts; use these numbers exactly, never add them together):');
    for (const t of proof.themes) L.push(`- [${t.key}] ${t.title}: ${t.confirmed ? `${t.confirmed} of ${t.base} reviews (confirmed)` : 'count not stated'}. ${t.summary}${t.ads ? ` His ads: ${t.ads}.` : ''}${t.so_what ? ` ${t.so_what}` : ''}`);
  }
  const qs = (ids ? proof.quotes.filter((q) => ids.includes(q.id)) : proof.quotes).slice(0, cap);
  L.push(`Buyer quotes (copy word for word; you may cut one contiguous fragment; never edit; never add a name):\n${qs.map((q) => `- [${q.id}]${q.theme ? ` (${q.theme})` : ''}${q.rating ? ` ${q.rating}★` : ''} "${q.text.replace(/\s+/g, ' ').slice(0, 420)}"`).join('\n')}`);
  return L.join('\n');
}

// ---------------------------------------------------------------------------------------------
// Steps

const BRIEF_SYSTEM = `You are Loopy, the creative strategist planning a batch of static Meta ads. Follow the static-ad-brief-generator skill (Phase 1: concept directions) and the client's own ad process. Output a plan, not chat.

How to plan each concept:
- Read the request first. If it fixes a headline, words, a setting or a look, every concept keeps them; plan around them, never replace them.
- Start from an angle the brand already runs or a buyer theme with a confirmed count. Lock ONE person, ONE angle, ONE cause (a habit or mechanism, never their fault) and say what is left out.
- Pull proof before anything else: 2 to 4 buyer quote ids from the bank that carry this angle, plus the theme's confirmed count line if it has one. Never use a quote that names a person.
- Pick the hook source: a real buyer line, or a hook template filled with words from a real line.
- Match the layout to the awareness stage. Use every layout once before you repeat one. Different concepts use different angles or different hook mechanisms, never rewords.
- Hook mix: at most 3 in every 10 concepts put a buyer's verbatim line on the image as the hook (quote_card, or a native_scene caption). The rest fill a hook template with words from a real line, in the bold direct-response style that stops a scroll: his inner-voice question, a named moment with a time or place ("Out the door before six with no breakfast?"), a hidden cause, a negation, a confrontation. The hook names the moment or problem; it never makes a claim and never names the brand.
- Claims: no weight, body, time-to-result or medical promise in the brand's own voice. Those may appear only as a buyer's exact words in quotation marks. Prefer angles that need no such claim (keeps him full, quick breakfast before an early start, fits shift work, keeps his normal life, his partner is in it).
- Offers: only a real offer stated in the facts, and only on the offer_stack layout for most-aware audiences.`;

const COPY_SYSTEM = `You are Loopy, the direct-response copywriter writing finished static ads. Follow the static-ad-brief-generator skill (Phase 2 copy, the mandatory per-concept audit) and the static-ad-headline-generator quality gate. The brand's hard rules beat every skill.

Write in the brand's plain voice. Short sentences, contractions, Grade 7 reading level. Customer words over marketer words.

Non-negotiable:
- Every number, ingredient, price and offer comes from the product facts. Every quote is word for word from the bank (one contiguous fragment allowed), credited as a buyer review with no name.
- On the image: no weight, body, time-to-result or medical claim unless it is a buyer's exact words inside quotation marks. In primary_text, meta_headline and description you may also name the result the product page itself sells, no stronger than the page puts it. Never an amount, a deadline or a medical claim. Nowhere a second-person line that points at a body flaw or personal attribute ("your belly", "your weight", "your skin problem").
- If the request fixes a headline or the words on the image, use them exactly and add nothing else to the image.
- If the image shows a buyer quote, the primary text quotes that same buyer (or no buyer at all). Never show one quote on the image and a different one in the copy.
- The on-image headline is the hook: no brand or product name and no claim in it (except offer_stack). Name the product in the subhead, a pill, the footer or the primary text.
- No em or en dashes. No staccato (two statements in one headline), no parallel repetition, no "It's not X. It's not Y.", no hedges, no fillers on the image, no hype or AI words, no emojis.
- Write ONLY the copy elements the layout has (element-set match). Fields a layout does not use stay empty.
- Run the 7-check audit and the 16-point headline gate silently before you answer, and fix any failure.

Look of the finished ad: one huge bold headline, a short amber subhead, the real pack big, short pills, a footer bar. So:
- headline: 5-9 words, Title Case on bold layouts, sentence case on native_scene and checklist. No quotation marks unless the whole headline is a buyer's exact words (then it is a quote hook: only a clean line, no hedges, fillers, typos or run-ons).
- subhead: one plain sentence that adds the mechanism or the outcome the headline sets up. Never a source label ("Buyer review, ...").
- pills and spec labels: 2-4 words each. footer: 3-7 words, reads well in capitals (a fact, a confirmed count or a real offer).
- Credits for quotes are added by the layout, so never write "from a buyer review" on the image.
- Write in the brand's market spelling and idiom (from the website and research); never invent local slang.

The primary text, meta headline and description are the feed copy around the image, and they follow the guide below. The first line of the primary text carries on from the image's headline without repeating it. In this copy, quotation marks are only for a real buyer's exact words. A buyer quote is optional: use one only where it lands the change.

${COPY_CRAFT}`;

const COMPLIANCE_SYSTEM = `You are the compliance editor for a brand's static ads. You check every line against the brand's hard rules, Meta's ad policies (personal attributes, unrealistic results, before/after) and the copy blacklist, then rewrite only the lines that break a rule.

Rules you enforce:
- Proof, not prediction. No claim that an ad or the product will produce a result for everyone.
- On the image, weight, body, time-to-result and medical claims appear only as a buyer's exact words in quotation marks, word for word from the quote bank. In primary_text, meta_headline and description our own voice may also name the result the product page sells, with no amount, deadline or guarantee. Our own voice may say what the product page says (protein, sugar, fibre, vitamins, "swap 1 or 2 meals a day") and what buyers say with their count.
- No second-person body or health lines ("your gut", "your belly fat", "your belt").
- Medical words (doctor, disease names, blood pressure, heart, surgery, prescription drug names) only inside a real buyer quote, and flag them for sign-off.
- Anything the request rules out (offers, health claims, badges, extra words) stays out, in every field.
- A headline or word the request fixes is never rewritten.
- No brand or product name in the hook (the on-image headline), except a most-aware offer ad.
- Quotes word for word with no reviewer names. Never invent a quote, number, product, flavour, pack, offer or guarantee.
- Sister brands are never attacked and appear only inside a buyer quote.
- Plain English. No em or en dashes, no staccato, no parallel repetition, no hedges, no fillers on the image, no hype or AI words, no emojis.
The primary text is a story in short paragraphs, 130 to 190 words. Fix the line that breaks a rule and leave the rest of the story, its length and its paragraph breaks as they are.
When you rewrite: keep the angle, layout and hook mechanism; change as little as possible; keep the same field; a quote may only be replaced by another exact fragment from the bank.`;

/** JSON call with one retry when the reply is cut off or malformed. */
async function jsonCall(prompt, opts) {
  try { return await completeJson(prompt, opts); } catch (e) {
    if (opts.signal?.aborted || !/JSON/i.test(String(e.message))) throw e;
    return completeJson(`${prompt}\n\nKeep every field short. Your last reply was cut off: return complete, valid JSON.`, { ...opts, maxTokens: 16000 });
  }
}

function enforceLayouts(concepts, eligible) {
  // Every eligible layout once before any repeats (variety across the batch), then fill by awareness fit.
  const max = Math.max(1, Math.ceil(concepts.length / eligible.length));
  const count = Object.fromEntries(eligible.map((k) => [k, 0]));
  for (const c of concepts) {
    if (!eligible.includes(c.layout)) c.layout = null;
    if (c.layout && count[c.layout] >= max) c.layout = null;
    if (c.layout) count[c.layout]++;
  }
  for (const c of concepts) {
    if (c.layout) continue;
    const fit = eligible.filter((k) => !c.awareness || LAYOUTS[k].awareness.includes(c.awareness));
    const pool = (fit.length ? fit : eligible).sort((a, b) => count[a] - count[b]);
    c.layout = pool[0];
    count[c.layout]++;
  }
  // Swap repeats into unused layouts when the batch is big enough to show them all.
  for (const k of eligible.filter((x) => count[x] === 0)) {
    if (concepts.length < eligible.length) break;
    const dup = [...concepts].reverse().find((c) => count[c.layout] > 1 && (!c.awareness || LAYOUTS[k].awareness.includes(c.awareness)))
      || [...concepts].reverse().find((c) => count[c.layout] > 1);
    if (!dup) break;
    count[dup.layout]--; dup.layout = k; count[k]++;
  }
  return concepts;
}

/** Keeps only the copy elements the layout has, trimmed to its counts. */
export function applyElementSet(c) {
  const el = LAYOUTS[c.layout]?.elements || LAYOUTS.bold_statement.elements;
  const out = { ...c };
  if (!el.subhead) out.subhead = '';
  if (!el.footer) out.footer = '';
  out.badges = el.badges ? (c.badges || []).filter(Boolean).slice(0, el.badges[1]) : [];
  out.items = el.items ? (c.items || []).filter(Boolean).slice(0, el.items[1]) : [];
  out.panels = el.panels ? (c.panels || []).filter(Boolean).slice(0, el.panels[1]).map((p) => ({ label: p.label || '', caption: p.caption || '' })) : [];
  if (!el.quote) out.quote = null;
  if (el.quote && out.quote?.text) out.headline = out.quote.text;
  return out;
}

async function planBrief({ brand, product, proof, prompt, n, base, researchNotes, docs, doctrine, eligible, directive, signal }) {
  if (base?.static_brief || base?.layout) {
    const b = { ...(base.static_brief || {}), layout: base.static_brief?.layout || base.layout || base.format };
    return Array.from({ length: n }, (_, i) => ({ ...b, id: `c${i + 1}`, variation_of: base.headline || '' }));
  }
  const parts = [
    brandLine(brand), docs.text, productFacts(product), proofBlock(proof),
    `## Layouts you can use (common direct-response static structures)\n${eligible.map((k) => `- ${k}: ${LAYOUTS[k].label}. ${LAYOUTS[k].plan} Awareness: ${LAYOUTS[k].awareness.join(', ')}.`).join('\n')}`,
    `## Skill excerpts\n${doctrine.text.slice(0, 16000)}`,
    researchNotes ? `## Research notes (angles and language only; claims still come from facts and quotes)\n${researchNotes}` : '',
    `## Request\n${prompt?.trim() || 'Choose the strongest angles from the buyer themes.'}\nPlan exactly ${n} concept(s). Unless the request says otherwise, top of funnel means unaware or problem-aware buyers who are not yet solution aware.`,
    directiveBlock(directive),
    `Return JSON: {"concepts":[{"id":"c1","layout":"one of ${eligible.join('|')}","awareness":"unaware|problem|solution|product|most","who":"one buyer in one sentence","moment":"where they are and what just happened","angle":"one-sentence angle statement: the belief this ad shifts","cause":"the one reason the problem keeps happening (habit or mechanism)","doubt":"what stops him believing it","not_said":"angles deliberately left out","theme":"theme key from the bank or empty","proof_ids":["2-4 quote ids from the bank"],"proof_count":"the theme's confirmed count as a plain line, numbers exactly as given, or empty","hook_source":{"quote_id":"id","words":"the real words the hook builds on"},"headline_category":"one category name","reference":"which reference-app structure it follows and its beats (form only)","why":"one line for the user: why this ad should earn attention, citing the proof"}]}`,
  ].filter(Boolean);
  const out = await jsonCall(parts.join('\n\n'), { system: BRIEF_SYSTEM, model: config.chatModel(), maxTokens: Math.min(16000, 3000 + n * 1100), signal, meta: { brandId: brand?.id } });
  const list = (Array.isArray(out) ? out : out.concepts || []).slice(0, n);
  if (!list.length) throw new Error('The brief step returned no concepts');
  while (list.length < n) list.push({ ...list[list.length % list.length] });
  return list.map((c, i) => ({ ...c, id: `c${i + 1}` }));
}

function layoutSpec(key) {
  const L = LAYOUTS[key];
  const e = L.elements;
  const parts = [];
  if (e.headline) parts.push('headline');
  if (e.quote) parts.push('quote {id,text} (headline = the same quote text)');
  if (e.subhead) parts.push('subhead');
  if (e.badges) parts.push(`badges (${e.badges[0]}-${e.badges[1]} pills, 4 words max each, one fact each)`);
  if (e.items) parts.push(key === 'spec_grid' ? `items (${e.items[1]} tiles as "value | label", values only from the facts)` : `items (${e.items[1]} short tick-box lines in the customer's words)`);
  if (e.panels) parts.push(key === 'us_vs_them' ? 'panels [brand side {label, caption}, usual habit side {label, caption}]' : 'panels [problem frame {label, caption}, fix frame {label, caption}]');
  if (e.footer) parts.push('footer (one bar line: a proof count, a fact or a real offer)');
  return `${key} (${L.label}): ${parts.join(', ')}`;
}

async function writeCopyChunk({ brand, product, proof, chunk, doctrine, docs, prompt = '', directive = null, signal }) {
  const ids = [...new Set(chunk.flatMap((c) => [...(c.proof_ids || []), c.hook_source?.quote_id].filter(Boolean)))];
  const parts = [
    brandLine(brand), docs.text.slice(0, 14000), productFacts(product),
    proofBlock(proof, { ids: null, cap: 70 }),
    ids.length ? `Quotes planned for these concepts: ${ids.join(', ')}` : '',
    `## Skill doctrine\n${doctrine.text}`,
    prompt && fixesSomething(directive) ? `## The user's request (follow it: tone, audience, hook style, anything it fixes)\n${prompt.trim()}` : '',
    directiveBlock(directive),
    `## Concepts to write (one finished ad each)\n${chunk.map((c) => `### ${c.id}\nLayout: ${layoutSpec(c.layout)}\n${JSON.stringify({ awareness: c.awareness, who: c.who, moment: c.moment, angle: c.angle, cause: c.cause, doubt: c.doubt, not_said: c.not_said, proof_ids: c.proof_ids, proof_count: c.proof_count, hook_source: c.hook_source, headline_category: c.headline_category, reference: c.reference, ...(c.variation_of ? { variation_of: `Write a different headline structure from "${c.variation_of}" (hook test, same angle)` } : {}) })}`).join('\n\n')}`,
    chunk.some((c) => c.variation_of) ? 'These are hook variations of one concept: same angle and layout, each headline a distinct structure.' : '',
    `Return JSON: {"ads":[{"id":"c1","headline":"on-image hook, 5-9 words (a quote card uses the quote; a fixed headline is copied exactly)","emphasis":["1-3 words of the headline to colour"],"subhead":"one sentence, 8-18 words, one new concrete thing, may name the product","badges":["..."],"items":["..."],"panels":[{"label":"","caption":""}],"footer":"","quote":{"id":"","text":""} or null,"scene":"what a photographer would shoot for this layout: setting, light, props, the buyer's hands or the buyer (no face needed), where the real pack sits; real and lived-in, not glossy; follow the request's art direction when it gives one","cta":"Shop Now","primary_text":"the full feed copy, 130-190 words (80-120 for a simple, cheap product), all the beats in the guide, a blank line between paragraphs. Each ad in the batch opens a different way and names a different cause.","meta_headline":"under 40 characters","description":"under 30 characters","proof_used":["quote ids you used"],"audit":"one line: checks run and what you fixed"}]}`,
  ].filter(Boolean);
  const out = await jsonCall(parts.join('\n\n'), { system: COPY_SYSTEM, model: config.chatModel(), maxTokens: Math.min(16000, 2500 + chunk.length * 2400), signal, meta: { brandId: brand?.id } });
  return Array.isArray(out) ? out : out.ads || [];
}

function adCopyOf(c) {
  return { headline: c.headline, subhead: c.subhead, badges: c.badges, footer: c.footer, items: c.items, panels: c.panels, quote: c.quote, cta: c.cta, primary_text: c.primary_text, meta_headline: c.meta_headline, description: c.description };
}

const wc = (s) => (String(s || '').match(/[A-Za-z0-9$%'’.]+/g) || []).length;
function deterministic(c, cctx) {
  const r = checkAdCopy(adCopyOf(c), { ...cctx, allowBrandInHook: c.layout === 'offer_stack' });
  // Layout fit: this look only works with short bars and pills.
  if (c.footer && wc(c.footer) > 9) r.issues.push({ field: 'footer', rule: 'too_long', severity: 'fail', text: c.footer, message: 'Footer bar over 9 words: it will not read at phone size.' });
  (c.badges || []).forEach((b, i) => { if (wc(b) > 5) r.issues.push({ field: `badges[${i}]`, rule: 'too_long', severity: 'fail', text: b, message: 'Pill over 5 words.' }); });
  if (c.headline && !LAYOUTS[c.layout]?.elements.quote && wc(c.headline) > 14 && !findQuote(c.headline, cctx.quotes)) r.issues.push({ field: 'headline', rule: 'too_long', severity: 'fail', text: c.headline, message: 'Headline over 14 words.' });
  if (c.layout === 'offer_stack') r.issues.push({ field: 'footer', rule: 'offer_check', severity: 'review', text: c.footer || '', message: 'Check the offer on the live site the day it runs.' });
  if (LAYOUTS[c.layout]?.elements.quote && !c.quote?.text) r.issues.push({ field: 'quote.text', rule: 'missing_quote', severity: 'fail', text: '', message: 'The quote card needs a verbatim buyer quote.' });
  return { status: statusOf(r.issues), issues: r.issues };
}

async function complianceRound({ brand, product, ads, proof, docs, round, directive = null, signal }) {
  const ids = [...new Set(ads.flatMap((a) => [...(a.proof_used || []), ...(a.proof_ids || [])]))];
  const prompt = [
    brandLine(brand),
    docs.text.split('## The client\'s ad process')[0].slice(0, 10000),
    productFacts(product),
    proofBlock(proof, { cap: 70 }),
    ids.length ? `Quotes these ads lean on: ${ids.join(', ')}` : '',
    directiveBlock(directive),
    `## Ads to check (round ${round})\n${ads.map((a) => `### ${a.id} (layout ${a.layout}, awareness ${a.awareness})\nCopy: ${JSON.stringify(adCopyOf(a))}\nAutomatic checks found: ${a._det.issues.filter((i) => i.severity !== 'warn').map((i) => `${i.field}: ${i.rule} (${i.message}) "${i.text}"`).join(' | ') || 'nothing'}`).join('\n\n')}`,
    'Field paths for rewrites: headline, subhead, footer, cta, primary_text, meta_headline, description, badges[0], items[2], panels[1].caption, quote (as {"id","text"}). Rewrite every field the automatic checks flagged, plus anything else that breaks a rule. Leave passing fields out of "rewrite".',
    'Return JSON: {"reviews":[{"id":"c1","ok":true,"issues":[{"field":"","rule":"","note":""}],"rewrite":{"field path":"new text"}}]}',
  ].filter(Boolean).join('\n\n');
  const out = await jsonCall(prompt, { system: COMPLIANCE_SYSTEM, model: config.chatModel(), maxTokens: Math.min(16000, 2000 + ads.length * 1200), signal, meta: { brandId: brand?.id } });
  return Array.isArray(out) ? out : out.reviews || [];
}

function applyRewrite(c, field, value, round, log, editable = null) {
  if (editable && !editable.includes(field.split(/[.[]/)[0])) return;
  if (field === 'quote' && value && typeof value === 'object') {
    log.push({ round, field: 'quote', from: c.quote?.text || '', to: value.text || '' });
    c.quote = { id: value.id || c.quote?.id || '', text: value.text || '' };
    if (LAYOUTS[c.layout]?.elements.quote) c.headline = c.quote.text;
    return;
  }
  if (typeof value !== 'string') return;
  const allowed = new Set(copyFields(adCopyOf(c)).map((f) => f.field).concat(['headline', 'subhead', 'footer', 'cta', 'primary_text', 'meta_headline', 'description']));
  if (!allowed.has(field) && !/^(badges|items)\[\d\]$|^panels\[\d\]\.(label|caption)$|^quote\.text$/.test(field)) return;
  const from = getPath(c, field);
  if (from === value) return;
  setPath(c, field, value);
  if (field === 'quote.text' && LAYOUTS[c.layout]?.elements.quote) c.headline = value;
  log.push({ round, field, from: from || '', to: value });
}

const unquote = (s) => String(s || '').trim().replace(/^["\u201c](.*)["\u201d]$/s, '$1').trim();
const cleanAll = (c) => {
  for (const f of copyFields(adCopyOf(c))) if (f.field !== 'quote.text') setPath(c, f.field, autoFix(f.text));
  // Quotation marks around a whole headline are added by the layout, not stored in the text.
  if (c.headline) c.headline = unquote(c.headline);
  if (c.quote?.text) c.quote.text = unquote(c.quote.text);
  return c;
};

/** Runs the LLM + deterministic compliance gate (up to 2 rewrite rounds). Mutates and returns the ads. */
export async function complianceGate({ brand, product, ads, proof, cctx, docs, signal, onProgress, editable = null, directive = null }) {
  for (const a of ads) { a._log = []; cleanAll(a); a._det = deterministic(a, cctx); a._llm = null; }
  for (let round = 1; round <= 2; round++) {
    const todo = round === 1 ? ads : ads.filter((a) => a._det.status === 'fail' || (a._llm && a._llm.ok === false && !a._llm.fixed));
    if (!todo.length) break;
    onProgress?.(round === 1 ? `Compliance check on ${todo.length} ad${todo.length === 1 ? '' : 's'}` : `Rewriting ${todo.length} ad${todo.length === 1 ? '' : 's'} that still break a rule`);
    let reviews = [];
    try { reviews = await complianceRound({ brand, product, ads: todo, proof, docs, round, directive, signal }); } catch (e) { if (signal?.aborted) throw e; reviews = []; }
    for (const a of todo) {
      const r = reviews.find((x) => x.id === a.id) || null;
      if (r?.rewrite && typeof r.rewrite === 'object') for (const [field, v] of Object.entries(r.rewrite)) applyRewrite(a, field, v, round, a._log, editable);
      cleanAll(a);
      const flagged = (r?.issues || []).map((i) => i.field);
      a._llm = r ? { ok: !!r.ok, issues: r.issues || [], fixed: !r.ok && flagged.every((f) => r.rewrite && Object.keys(r.rewrite).some((k) => k === f || k.startsWith(f))), round } : { ok: null, issues: [], error: 'No reply from the compliance check', round };
      a._det = deterministic(a, cctx);
    }
  }
  for (const a of ads) {
    let status = a._det.status;
    const unresolved = a._llm && a._llm.ok === false && !a._llm.fixed;
    if (status === 'pass' && (unresolved || a._llm?.ok == null)) status = 'review';
    a.compliance = {
      status, checked_at: new Date().toISOString(), rounds: Math.max(0, ...a._log.map((l) => l.round), a._llm?.round || 0),
      issues: a._det.issues, llm: a._llm, rewrites: a._log,
      summary: status === 'pass' ? 'Passed the automatic checks and the compliance review.' : status === 'review' ? 'Allowed, but needs a human sign-off.' : 'Still breaks a rule after two rewrites. Not rendered.',
    };
    delete a._det; delete a._llm; delete a._log;
  }
  return ads;
}

/**
 * Plans a batch end to end without rendering: brief → copy → compliance.
 * Returns { product, proof (bank summary), doctrine (sources), concepts: [...] }.
 */
export async function planStaticAds({ brandId, productId, prompt, n, base = null, researchNotes = '', signal, onProgress }) {
  const brand = getBrand(brandId);
  const product = productId ? getProduct(productId) : null;
  const proof = gatherProof(brandId, product);
  const cctx = brandCompliance(brand, product, proof);
  const doctrine = staticDoctrine(brandId);
  const docs = brandDocs(brandId);
  const directive = base ? null : await readDirective(prompt, { brandId, signal });
  const allowOffer = OFFER_WORDS.test(prompt || '') && !directive?.rules?.offers;
  const eligible = LAYOUT_KEYS.filter((k) => !LAYOUTS[k].needsOffer || allowOffer);

  onProgress?.(`Writing the brief for ${n} ad${n === 1 ? '' : 's'} from ${proof.quotes.length} buyer quotes`);
  let briefs = await planBrief({ brand, product, proof, prompt, n, base, researchNotes, docs, doctrine, eligible, directive, signal });
  if (!base) briefs = enforceLayouts(briefs, eligible);
  // A request that fixes the headline or describes the picture is drawn as asked, not in a stock layout.
  if (directive?.directed) for (const b of briefs) { b.layout = 'directed'; b.art_direction = directive.art_direction || prompt; }

  onProgress?.(`Writing copy for ${n} ad${n === 1 ? '' : 's'}`);
  const chunks = [];
  const size = base ? n : 4;
  for (let i = 0; i < briefs.length; i += size) chunks.push(briefs.slice(i, i + size));
  const written = (await Promise.all(chunks.map((chunk) => writeCopyChunk({ brand, product, proof, chunk, doctrine, docs, prompt, directive, signal })))).flat();

  let ads = briefs.map((b) => {
    const w = written.find((x) => x.id === b.id) || {};
    return applyLocks(applyElementSet({ ...b, ...w, id: b.id, layout: b.layout, emphasis: w.emphasis || [], badges: w.badges || [], items: w.items || [], panels: w.panels || [], quote: w.quote?.text ? w.quote : null }), directive);
  });
  ads = await complianceGate({ brand, product, ads, proof, cctx, docs, signal, onProgress, directive, editable: lockedEditable(directive) });
  for (const a of ads) clearLockedIssues(applyLocks(a, directive), directive);
  // A headline cut from a buyer's sentence still starts with a capital on the image.
  const cap1 = (t) => (typeof t === 'string' && /^[a-z]/.test(t) ? t[0].toUpperCase() + t.slice(1) : t);
  for (const a of ads) { a.headline = cap1(a.headline); a.meta_headline = cap1(a.meta_headline); }
  for (const a of ads) {
    const used = [...new Set([...(a.proof_used || []), ...(a.proof_ids || []), a.quote?.id].filter(Boolean))];
    a.proof = used.map((qid) => proof.quotes.find((q) => q.id === qid)).filter(Boolean).map((q) => ({ id: q.id, text: q.text, theme: q.theme, rating: q.rating, source: q.source }));
    if (a.quote?.text) {
      const q = findQuote(a.quote.text, proof.quotes);
      if (q && !a.proof.some((p) => p.id === q.id)) a.proof.unshift({ id: q.id, text: q.text, theme: q.theme, rating: q.rating, source: q.source });
      if (q) a.quote.id = q.id;
    }
    const hq = !LAYOUTS[a.layout]?.elements.quote && a.headline ? findQuote(a.headline, proof.quotes) : null;
    a.headline_quote = hq ? { id: hq.id, rating: hq.rating || null } : null;
    if (hq && !a.proof.some((p) => p.id === hq.id)) a.proof.unshift({ id: hq.id, text: hq.text, theme: hq.theme, rating: hq.rating, source: hq.source });
    const theme = proof.themes.find((t) => t.key === a.theme);
    a.theme_title = theme?.title || '';
  }
  return {
    product, ads,
    proof: { quotes: proof.quotes.length, themes: proof.themes.map((t) => ({ key: t.key, title: t.title, confirmed: t.confirmed, base: t.base })) },
    doctrine: [...doctrine.used, ...docs.used], directive,
    compliance_ctx: { hookNames: cctx.hookNames, quoteOnlyNames: cctx.quoteOnlyNames, bannedTopics: cctx.bannedTopics },
  };
}

/** True when the request fixes a headline, the words or the picture (an open brief fixes nothing). */
const fixesSomething = (d) => !!(d && (d.directed || d.headline || d.text_only_listed));

const ALL_FIELDS = ['headline', 'subhead', 'footer', 'cta', 'primary_text', 'meta_headline', 'description', 'badges', 'items', 'panels', 'quote'];

/** Puts back what the request fixed: the exact headline, and no extra words on the image when it limits them. */
export function applyLocks(c, d) {
  if (!d) return c;
  if (d.headline) {
    c.headline = d.headline;
    c.quote = null;
    if (!c.meta_headline || d.headline.length <= 40) c.meta_headline = d.headline.length <= 40 ? d.headline : c.meta_headline;
  }
  if (d.text_only_listed) { c.subhead = ''; c.badges = []; c.items = []; c.panels = []; c.footer = ''; c.quote = null; c.emphasis = []; }
  if (d.rules?.badges) c.badges = [];
  c.extra_words = d.text_only_listed ? [...(d.other_text || [])] : [];
  return c;
}
/** Fields the compliance editor may rewrite when the request fixed some of them. */
function lockedEditable(d) {
  if (!d?.headline && !d?.text_only_listed) return null;
  return ALL_FIELDS.filter((f) => !(d.headline && f === 'headline') && !(d.text_only_listed && ['subhead', 'footer', 'badges', 'items', 'panels', 'quote'].includes(f)));
}
/** The user's own fixed headline (on the image or as the Meta headline) is their call: its findings become a note, never a block. */
export function clearLockedIssues(a, d) {
  if (!d?.headline || !a.compliance) return a;
  const locked = (i) => i.field === 'headline' || (i.field === 'meta_headline' && normText(i.text || a.meta_headline) === normText(d.headline));
  const kept = (a.compliance.issues || []).filter((i) => !locked(i));
  const note = (a.compliance.issues || []).filter(locked).map((i) => ({ ...i, severity: 'warn', message: `${i.message} (headline set in the request)` }));
  const status = statusOf(kept);
  a.compliance = { ...a.compliance, issues: [...kept, ...note], status: status === 'fail' ? 'fail' : a.compliance.status === 'review' ? 'review' : status };
  return a;
}

/** An asset's concept + Meta copy as one ad object the gate understands. */
export function adFromAsset(a) {
  const c = a.meta?.concept || {};
  return { id: 'c1', ...(a.meta?.static_brief || {}), ...c, layout: c.layout || a.meta?.static_brief?.layout || (LAYOUTS[c.format] ? c.format : 'bold_statement'), headline: c.headline || a.title || '', primary_text: a.meta?.copy?.primary_text || '', meta_headline: a.meta?.copy?.headline || '', description: a.meta?.copy?.description || '' };
}

/** Re-runs the deterministic checks on an asset's current copy (after a manual edit). No LLM call. */
export function recheckAsset(a) {
  const product = a.product_id ? getProduct(a.product_id) : null;
  const proof = gatherProof(a.brand_id, product);
  const cctx = brandCompliance(getBrand(a.brand_id), product, proof);
  const r = deterministic(adFromAsset(a), cctx);
  const prev = a.meta?.compliance || {};
  // Keep the earlier LLM review; a manual edit only changes the automatic verdict.
  const status = r.status === 'pass' && prev.llm && prev.llm.ok === false && !prev.llm.fixed ? 'review' : r.status;
  return { ...prev, status, issues: r.issues, checked_at: new Date().toISOString(), summary: status === 'pass' ? 'Passes the automatic checks.' : status === 'review' ? 'Allowed, but needs a human sign-off.' : 'Breaks a rule: fix the flagged lines before it runs.' };
}

/** Runs the full gate (LLM review + rewrite) on an asset's Meta copy only; on-image text is fixed in the image. */
export async function gateAssetCopy(a, { signal } = {}) {
  const product = a.product_id ? getProduct(a.product_id) : null;
  const brand = getBrand(a.brand_id);
  const proof = gatherProof(a.brand_id, product);
  const cctx = brandCompliance(brand, product, proof);
  const [ad] = await complianceGate({ brand, product, ads: [adFromAsset(a)], proof, cctx, docs: brandDocs(a.brand_id), signal, editable: ['primary_text', 'meta_headline', 'description'] });
  return { copy: { primary_text: ad.primary_text, headline: ad.meta_headline, description: ad.description }, compliance: ad.compliance };
}
export { brandCompliance, deterministic as recheckAd };

// ---------------------------------------------------------------------------------------------
// Image prompt

const VERTICAL = new Set(['9:16', '4:5', '3:4']);
const quoteText = (s) => `"${String(s || '').replace(/"/g, "'")}"`;

/**
 * How the type, facts and closing line are finished. A batch moves through these so ten ads for one
 * product do not all wear the same pills and footer bar. The layout stays the concept's own.
 */
const FINISHES = [
  {
    key: 'print',
    look: 'Finish: a magazine page. Headline in a heavy condensed sans serif, sentence case, near-black, set on a bright, calm, pale part of the setting (a wall, tiles, a window) that is really there. Subhead in the same near-black, regular weight. No dark strip behind the type, no pills, no bars.',
    palette: 'near-black type on light, natural colour in the photo, and one accent sampled from the pack',
    facts: (b) => `The facts as one quiet line of plain text with thin vertical rules between them, no boxes: ${b}`,
    footer: (f) => `Last, ${f} as one small line of bold near-black text in the bottom margin, on a calm area. No bar behind it.`,
  },
  {
    key: 'tag',
    look: 'Finish: real paper in the scene. Headline in a heavy grotesque sans serif, sentence case, white on a naturally dark, calm part of the photo. Subhead in plain white, smaller. No pills and no footer bar.',
    palette: 'white type, natural colour in the photo, off-white paper, and one accent sampled from the pack',
    facts: (b) => `The facts printed in near-black on one off-white card standing on the surface beside the pack, one fact per line, square to the camera: ${b}`,
    footer: (f) => `Last, ${f} printed in near-black on a small off-white paper swing tag lying flat in a lower corner, clear of the pack, large enough to read on a phone.`,
  },
  {
    key: 'poster',
    look: 'Finish: a two-colour poster. The headline area is one flat field of solid colour sampled from the artwork on the pack, with the headline in a huge heavy grotesque sans serif, sentence case, in off-white. The photo starts at a clean straight edge below it and the top of the pack overlaps that edge. No pills, no gradients, no red.',
    palette: 'one solid colour sampled from the pack artwork, off-white and near-black',
    facts: (b) => `The facts in bold off-white on a slim flat strip of the same solid colour, evenly spaced, no outlines: ${b}`,
    footer: (f) => `Last, ${f} in small bold off-white, on a slim flat strip of the same solid colour along the bottom edge.`,
  },
  { key: 'bar' },
];
/** The finish for one ad's place in its batch. A single ad keeps the bar look. */
export const finishFor = (index, count) => (count > 1 ? FINISHES[index % FINISHES.length].key : 'bar');

/**
 * The exact image prompt for one planned ad, in a bold direct-response look:
 * bold headline, accent subhead, the real pack from the reference photos, pill badges, footer bar.
 */
export function adImagePrompt(c, { ratio = '1:1', product, brand, productRefs = 0, userRefs = 0, safeZones = false, finish = 'bar' }) {
  const fin = c.layout === 'directed' ? null : FINISHES.find((f) => f.key === finish && f.look);
  const L = [];
  const v = VERTICAL.has(ratio);
  const lay = LAYOUTS[c.layout] ? c.layout : 'bold_statement';
  const colors = (brand?.colors || []).filter(Boolean);
  const pack = (product?.facts || []).find((f) => /^pack/i.test(f.label));
  const accent = colors.length ? `the brand colours ${colors.join(', ')}` : productRefs ? 'the main colours printed on the real pack (sample them from the product photo)' : 'one confident accent colour that suits the product';
  L.push(`Design a finished, ready-to-run ${ratio === 'auto' ? '' : `${ratio} `}static Meta ad${brand ? ` for ${brand.name}` : ''}${product ? `, selling ${product.name}` : ''}. Render the whole ad as one polished image: photography, layout, typography and every word.${lay === 'directed' ? ' It must look art-directed by a person for this brand, not like a template.' : ''}`);
  if (lay === 'directed') {
    L.push(`Art direction from the brief (follow it exactly; it beats any habit of yours): ${c.art_direction || c.scene || ''}`);
    L.push(`Craft: photoreal, believable light and contact shadows, crisp type with correct spelling, everything legible at phone size, generous margins. Use ${accent} only where the brief leaves colour open.`);
  } else if (fin) {
    L.push(`Look: photoreal commercial photography of a real, lived-in setting with believable light. One huge headline that fills the width of its area. ${fin.look} Max three type sizes, strong contrast, everything legible at phone size. Where the layout notes below ask for pills, amber type, a dark strip or a bar, this finish wins; keep their positions.`);
    L.push(`Palette: ${fin.palette}${colors.length ? `. Brand colours, used first: ${colors.join(', ')}` : ''}${lay === 'us_vs_them' ? ', plus a green #2DB84D tick and a red #D7261E cross' : ''}.`);
  } else {
    L.push(`Look: a bold direct-response DTC static. Photoreal commercial photography of a real, lived-in setting with warm natural light and shallow depth of field. One huge headline in a heavy grotesque sans serif, ALL CAPS, tight leading, white on a darkened part of the photo (or near-black on a light one), filling the width of its area. A one-line subhead right under it in a bold sans in a warm amber accent. Rounded pill badges: charcoal fill at 90% opacity, a thin light outline, white bold caps. A solid full-width footer bar ${safeZones && ratio === '9:16' ? 'above the bottom safe zone' : 'flush with the bottom edge'}, white bold caps centred. Max three type sizes, strong contrast, crisp edges, everything legible at phone size. Where the layout notes below differ, they win.`);
    L.push(`Palette: ${colors.length ? `brand colours ${colors.join(', ')}` : 'black and white'}, plus warm amber #F2B33D for the subhead and emphasised words${lay === 'us_vs_them' ? ', a green #2DB84D tick and a red #D7261E cross' : ''}. Footer bar in deep red #C8201A or brand black.`);
  }
  if (lay !== 'directed') L.push('Type: every letter of a line is one flat, solid colour from its first letter to its last. No fade, glow, light or shadow falls across a letter, and no line runs over a hand, an arm, the pack or a busy edge. If the photo is busy where a line goes, simplify the photo there or move the person.');
  if (productRefs) {
    L.push(`Product: ${productRefs === 1 ? 'image 1 is the real product photo' : `images 1 to ${productRefs} are photos of the real product`}${pack ? ` (${String(pack.summary || pack.value).split(';')[0]})` : ''}. Render exactly this pack: same shape, proportions, colours, logo, artwork and printed label text. Never redesign it, re-letter it, add text to it or invent another flavour, size or pack. The pack is the hero: large, sharp, front facing or a slight three-quarter turn, standing on a real surface with a soft contact shadow. If its contents are shown (a powder, a drink, a cream), they are the colour of the variant printed on the pack.`);
  } else if (product) L.push(`Product: ${product.name}. No reference photo is attached, so show it as a plain unbranded pack and never invent label text.`);
  if (userRefs) L.push(`The next ${userRefs} reference image(s) are style references only: borrow their layout and mood, never their words, logos or products.`);

  const credit = c.headline_quote ? 'Buyer review' : '';
  const head = c.headline ? (c.headline_quote ? `\u201c${c.headline}\u201d (a buyer's own words: draw the curly quotation marks, and set ${quoteText(credit)} in small caps under it)` : quoteText(c.headline)) : '';
  const emph = (c.emphasis || []).filter(Boolean).slice(0, 3);
  const em = emph.length && finish !== 'poster' ? ` Colour ${emph.map(quoteText).join(' and ')} in the ${lay === 'directed' || fin ? 'accent colour' : 'amber accent'}, whole words only.` : '';
  const scene = c.scene ? `Scene: ${c.scene}` : '';
  const badges = (c.badges || []).filter(Boolean);
  const pills = badges.length && fin ? fin.facts(badges.map(quoteText).join(', ')) : badges.length ? `${badges.length} pill badge${badges.length > 1 ? 's' : ''} side by side: ${badges.map(quoteText).join(', ')}` : '';
  const footerPos = safeZones && ratio === '9:16' ? 'a full-width footer bar sitting just above the bottom 20% safe zone' : 'a footer bar flush with the bottom edge';
  const footer = c.footer && fin ? fin.footer(quoteText(c.footer)) : c.footer ? `Then ${footerPos}, about ${v ? 7 : 9}% of the height: ${quoteText(c.footer)}.` : '';
  const sub = c.subhead ? `Subhead directly under the headline, one or two lines, ${lay === 'directed' || fin ? 'smaller and lighter' : 'amber'}: ${quoteText(c.subhead)}.` : '';

  switch (lay) {
    case 'directed': {
      const extra = (c.extra_words || []).filter(Boolean);
      L.push(`Words: the headline ${head}${c.headline_quote ? '' : ', set exactly as written (same capitalisation and punctuation)'}.${extra.length ? ` The only other words, each placed where the brief puts it: ${extra.map(quoteText).join(', ')}.` : ''}${sub && !extra.length ? ` ${sub}` : ''} ${pills && !extra.length ? `${pills}.` : ''} ${footer && !extra.length ? footer : ''}`.trim());
      break;
    }
    case 'spec_grid': {
      const tiles = (c.items || []).map((x) => String(x).split('|').map((s) => s.trim()));
      L.push(`Layout (macro spec grid): headline across the top ${v ? '22' : '24'}%: ${head}.${em} ${v ? 'Below it the pack, large and centred, then' : 'Below it, left 52%: the pack, large. Right 48%:'} a 2x2 grid of ${fin ? 'square tiles (flat, no outline, even gaps, in the finish colours)' : 'rounded square tiles (charcoal, thin light outline, even gaps)'}. Each tile shows a huge bold number on top and a small caps label under it: ${tiles.map(([a, b]) => `${quoteText(a)} over ${quoteText(b || '')}`).join('; ')}. ${footer}`);
      break;
    }
    case 'us_vs_them': {
      const [us, them] = c.panels || [];
      L.push(`Layout (us vs them): headline ${fin ? 'across the top, in the finish above' : 'in a solid dark strip across the top'}: ${head}.${em} Below, the frame splits into two equal halves with a thin white divider. ${v ? 'TOP' : 'LEFT'} half (the brand side, warm and vibrant): the pack ${us?.label ? `with the label ${quoteText(us.label)} in green caps above it` : ''}, a green circle tick in its corner, caption ${quoteText(us?.caption || '')} in bold green caps at the bottom of the half. ${v ? 'BOTTOM' : 'RIGHT'} half (the usual habit, muted grey, slightly desaturated): the old option shot plainly, no brand marks${them?.label ? `, the label ${quoteText(them.label)} in red caps` : ''}, a red circle cross in its corner, caption ${quoteText(them?.caption || '')} in bold red caps. ${footer}`);
      break;
    }
    case 'quote_card': {
      const q = c.quote?.text || c.headline;
      L.push(`Layout (buyer quote card): a soft, warm photo background of the setting. A large off-white rounded card ${v ? 'across the upper 55%' : 'over the left 60%'} with five gold stars at the top, then the buyer quote in big bold dark sans with large quotation marks: ${quoteText(q)}.${em} Under the quote in small grey caps: ${quoteText(`${c.proof?.find((p) => p.id === c.quote?.id)?.rating || 5}-star buyer review`)}. The pack stands ${v ? 'below the card' : 'on the right'}, overlapping the card edge. ${pills ? `${pills}.` : ''} ${footer}`);
      break;
    }
    case 'problem_solution': {
      const [p1, p2] = c.panels || [];
      L.push(`Layout (problem / solution): headline across the top: ${head}.${em} Then two matched frames of the same setting and camera angle, ${v ? 'stacked' : 'side by side'}, with a thin white gap. Frame 1 (the problem, cool muted light)${p1?.label ? ` labelled ${quoteText(p1.label)}` : ''}: caption strip ${quoteText(p1?.caption || '')}. Frame 2 (the fix, warm light, the pack in shot)${p2?.label ? ` labelled ${quoteText(p2.label)}` : ''}: caption strip ${quoteText(p2?.caption || '')}. ${footer}`);
      break;
    }
    case 'checklist': {
      L.push(`Layout (checklist note): a clipboard or paper note pinned in the setting, filling ${v ? 'the upper 55%' : 'the left 58%'}. On it, written in thick black marker: the headline ${head}, then three tick-box lines: ${(c.items || []).map(quoteText).join('; ')}.${em} The pack stands ${v ? 'below the note' : 'on the right'}, large. ${pills ? `${pills}, near the pack.` : ''} ${footer}`);
      break;
    }
    case 'native_scene': {
      L.push(`Layout (candid photo + caption): a candid phone photo, slightly imperfect framing, natural light, not a studio shot. The pack is clearly in shot. In the ${v ? 'upper third' : 'top area'}, a white rounded caption card (like a story text box) with the headline in bold black sans, sentence case: ${head}.${sub ? ` Under the card in smaller white text with a soft shadow: ${quoteText(c.subhead)}.` : ''} No footer bar.`);
      break;
    }
    case 'offer_stack': {
      L.push(`Layout (offer stack): headline across the top: ${head}.${em} ${sub} Centre: the real packs stacked and fanned on a clean dark surface (show only the real pack, repeated). ${pills ? `${pills}, beside the stack.` : ''} ${footer}`);
      break;
    }
    default: {
      L.push(`Layout (bold headline + pack): headline across the top ${v ? '24' : '28'}%: ${head}.${em} ${sub} Centre: the pack, about ${v ? '40' : '45'}% of the frame height, in the scene. ${pills ? `${pills}, ${v ? 'above the footer' : 'in the lower area'}.` : ''} ${footer}`);
    }
  }
  if (scene) L.push(scene);
  const words = [];
  if (lay !== 'quote_card' && c.headline) words.push(c.headline);
  if (credit && lay !== 'quote_card') words.push(credit);
  if (lay === 'quote_card' && c.quote?.text) words.push(c.quote.text);
  if (c.subhead) words.push(c.subhead);
  badges.forEach((b) => words.push(b));
  (c.items || []).forEach((x) => String(x).split('|').forEach((s) => s.trim() && words.push(s.trim())));
  (c.panels || []).forEach((p) => { if (p.label) words.push(p.label); if (p.caption) words.push(p.caption); });
  if (lay === 'quote_card') words.push(`${c.proof?.find((p) => p.id === c.quote?.id)?.rating || 5}-star buyer review`);
  if (c.footer) words.push(c.footer);
  for (const x of c.extra_words || []) if (x && !words.includes(x)) words.push(x);
  L.push(`Text: render only these words, each exactly once and spelled exactly as written: ${words.map(quoteText).join(', ')}. No other words anywhere (no extra slogans, prices, URLs, logos, watermarks, signs or screen text) except what is already printed on the real pack. Never draw an em dash or en dash.`);
  if (safeZones) L.push(ratio === '9:16' ? 'Safe zones: keep all text, pills and the footer bar out of the top 14% and the bottom 20% of the frame; only photography may extend there.' : 'Safe zones: keep all text at least 6% from every edge.');
  return L.join('\n\n');
}
