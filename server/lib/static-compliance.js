// Deterministic compliance checks for static ad copy. Pure functions (no DB, no LLM) so they are
// cheap to run after every rewrite and easy to test.
//
// Sources: loopy copy-skills banned_patterns_ai_copy_blacklist.md and words_that_kill_conversion.md,
// RULEBOOK §1 (honesty), §6 (hooks), §11 (banned in all copy), §15 (compliance), and the client's
// hard rules (no weight, time-to-result or medical claims unless they are a buyer's exact words,
// no brand or product in the hook, no em or en dashes, plain English).
//
// Verdicts per issue: 'fail' (must be rewritten before rendering), 'review' (allowed, but a human
// signs off, e.g. medical words inside a real buyer quote) and 'warn' (style nit, does not block).

// ---------------------------------------------------------------------------------------------
// Text helpers

export const normText = (s) => String(s || '')
  .toLowerCase()
  .replace(/[\u2018\u2019\u02bc]/g, "'")
  .replace(/[\u201c\u201d]/g, '"')
  .replace(/\.\.\.|\u2026/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();
/** Normalised text for verbatim matching: also drops surrounding quotes and end punctuation. */
const normQuote = (s) => normText(s).replace(/^["'\s]+|["'\s.,!?;:]+$/g, '').trim();
const squash = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const wordCount = (s) => (String(s || '').trim().match(/[A-Za-z0-9$#%'’]+/g) || []).length;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------------------------------------------------------------------------------------------
// Banned language

/** Always banned (blacklist §1-§3, words that kill, rulebook 11.4, 11.7-11.10). */
export const BANNED_PHRASES = [
  'honestly', 'to be honest', 'game changer', 'game-changer', 'life changing', 'life-changing', 'life changer',
  'i was skeptical at first', 'i was sceptical at first', 'this product is amazing', "can't believe it actually works",
  'best decision i ever made', "if you're on the fence", "let's dive in", "here's the thing", 'at the end of the day',
  "in today's fast-paced", 'whether you\'re a', 'more on that later', "but wait, there's more",
  "doctors don't want you to know", 'secret they', 'miracle', 'breakthrough', 'revolutionary', 'works instantly',
  'guaranteed to work', 'one weird trick', "you won't believe", 'introducing', 'unlock', 'discover', 'elevate',
  'cutting-edge', 'cutting edge', 'innovative', 'industry-leading', 'scientifically formulated', 'best-in-class',
  'clinically proven', 'premier quality', 'world-class', 'optimize', 'optimise', 'supercharge', 'transform your',
];
/** Hedges (blacklist §4, rulebook 11.6): banned in every field. */
export const HEDGES = ['might', 'could potentially', 'in many cases', 'often', 'usually', 'may help'];
/** Weak fillers (words that kill, rulebook 11.6): banned on the image and in short fields, a warning in primary text. */
export const FILLERS = ['very', 'really', 'just', 'things', 'stuff', 'kind of', 'sort of', 'i think', 'i feel like'];
/** Lazy closers as whole sentences (rulebook 11.4). */
const LAZY_CLOSERS = /(^|[.!?]\s+)(that's it|done|simple|easy as that)[.!]/i;
const RHETORICAL_OPENER = /(^|\n)\s*(so,? how does it work|but what does that (actually )?mean|imagine (if|waking|a|your|you))/i;
const FALSE_CONTRAST = /\bit'?s not\b[^.!?]*[.!?]\s*it'?s not\b/i;
const EMOJI = /\p{Extended_Pictographic}/u;

// ---------------------------------------------------------------------------------------------
// Claims

const NUMWORD = '(?:\\d+(?:\\.\\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve)';
export const CLAIM_PATTERNS = [
  // Weight and body
  { type: 'weight', re: /\b(lose|loses|losing|lost|drop|drops|dropping|dropped|shed|sheds|shedding|shift|shifts|shifting|burn|burns|burning|melt|melts|melting|torch|trim|trims|trimming|cut|cuts|cutting|blast)\b[^.!?\n]{0,30}?\b(weight|kilos?|kgs?|pounds|lbs|fat|gut|guts|belly|waist|waistline|inches|tummy|love handles|notch|belt hole|dad bod)\b/i },
  { type: 'weight', re: /\b(belly fat|beer gut|fat[- ]?(loss|burn|burning|burner)|weight[- ]?(loss|management)|slimm?(er|ing)?|skinnier|leaner|metabolism|metabolic|calorie deficit)\b/i },
  { type: 'weight', re: /\b\d+(\.\d+)?\s?(kg|kgs|kilos?|lbs?|pounds)\b/i },
  { type: 'weight', re: /\b(belt|pants|jeans|shirt)s?\b[^.!?\n]{0,25}\b(looser|tighter|another hole|new hole|notch|size down|smaller)\b/i },
  // Time to result
  { type: 'time', re: new RegExp(`\\b(in|within|after|by)\\s+(just\\s+|only\\s+)?${NUMWORD}\\s+(days?|weeks?|months?)\\b`, 'i') },
  { type: 'time', re: /\bby (day|week|month) \d+\b|\b\d+[- ]day (challenge|results?|transformation|plan)\b|\bovernight\b|\b(fast|quick|rapid|instant)(ly)? (results?|weight loss)\b/i },
  { type: 'time', re: /\b(full|fuller|satisfied|not hungry|no cravings|hunger)\b[^.!?\n]{0,25}?\b(until|till|til|for|through)\s+(lunch|lunchtime|dinner|midday|noon|hours|the afternoon|the arvo|\d+)\b/i },
  // Medical and GLP-1
  { type: 'medical', re: /\b(doctors?|dr\.?|gp|dietitian|diabet\w*|pre-?diabet\w*|blood pressure|cholesterol|heart|surgery|ozempic|mounjaro|wegovy|glp-?1|the jab|medication|medicine|prescription|cures?|cured|treat(s|ing)? (diabetes|obesity|disease|illness|conditions?)|disease|insulin|blood sugar|arthritis|apnoea|apnea|bloods)\b/i },
];

/** Second-person lines that imply the viewer has a body or health problem (Meta personal attributes, rulebook 15.1). */
const PERSONAL_ATTRIBUTE = /\byour (gut|belly|beer gut|weight|waist|waistline|belt|fat|body fat|love handles|moobs|man boobs|dad bod|diabetes|blood pressure|cholesterol|health problems?)\b|\bare you (overweight|fat|obese)\b/i;

// Numbers about the product must exist in the facts (rulebook 1.1). Times of day and illustrative
// numbers about the customer's day are fine, so only numbers next to product units are checked.
const PRODUCT_NUMBER = /(\$\s?\d+(?:\.\d+)?)|\b(\d+(?:\.\d+)?)\s?(g|grams?|mg|%|per ?cent|percent|calories|cals?|kcal|meals?|serves|servings?|scoops?|vitamins?|minerals?|reviews?|buyers?|blokes|men|customers|stars?|seconds?|secs?|minutes?|mins?|flavours?|flavors?|bars?|sachets?|bags?)(?![a-z])/gi;

const UNIT_FAMILIES = [
  ['g', 'grams?'], ['mg'], ['%', 'per ?cent', 'percent'], ['calories', 'cals?', 'kcal'], ['meals?', 'serves', 'servings?'], ['scoops?'],
  ['vitamins?', 'minerals?'], ['seconds?', 'secs?'], ['minutes?', 'mins?'], ['flavours?', 'flavors?'], ['bars?'], ['sachets?'], ['bags?'],
];
/** True when the facts state this number with the same unit (a count of reviews or people only needs the number). */
export function numberInFacts(num, unit, factsNorm) {
  const n = escapeRe(String(num).toLowerCase());
  if (!unit) return new RegExp(`\\$\\s?${n}($|[^0-9])`).test(factsNorm);
  const u = unit.toLowerCase();
  const fam = UNIT_FAMILIES.find((f) => f.some((x) => new RegExp(`^(${x})$`).test(u)));
  if (!fam) return new RegExp(`(^|[^0-9.])${n}($|[^0-9])`).test(factsNorm);
  return new RegExp(`(^|[^0-9.])${n}\\s?(${fam.join('|')})\\b`).test(factsNorm) || (fam[0] === '%' && new RegExp(`${n}%`).test(factsNorm));
}

// ---------------------------------------------------------------------------------------------
// Quotes

/** A quote bank entry: { id, text }. Returns the entry a fragment is copied from, or null. */
export function findQuote(fragment, quotes = []) {
  const f = normQuote(fragment);
  if (!f || wordCount(f) < 2) return null;
  for (const q of quotes) if (normText(q.text).includes(f)) return q;
  return null;
}

const NAME_ALLOW = new Set(['The', 'Bar', 'Go', 'GO', 'I', 'My', 'We', 'Our', 'Great', 'Highly', 'Love', 'Best', 'Very', 'So', 'Chocolate', 'Vanilla', 'Coffee', 'Caramel', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Australia', 'Australian']);
/** Flags text that looks like it names a person ("Thank you, Adam", "Adam Macdougall"). */
export function containsPersonName(text, extraNames = []) {
  const t = String(text || '');
  if (/\b(thank(s| you)|cheers|love you),?\s+[A-Z][a-z]{2,}/.test(t)) return true;
  for (const n of extraNames) if (n && new RegExp(`\\b${escapeRe(n)}\\b`).test(t)) return true;
  const re = /(?<![.!?]\s)(?<!^)\b([A-Z][a-z]{2,})\s+([A-Z][a-z]{2,})\b/g;
  let m;
  while ((m = re.exec(t))) if (!NAME_ALLOW.has(m[1]) && !NAME_ALLOW.has(m[2])) return true;
  return false;
}

/**
 * Ranges of `text` that are a buyer's exact words: quoted spans that match the bank, and bare
 * sentences (4+ words) that are a verbatim fragment of a stored quote. Also returns quoted spans
 * that do not match anything (invented or edited quotes).
 */
export function verbatimSpans(text, quotes = []) {
  const t = String(text || '');
  const spans = [];
  const unverified = [];
  const quoteRe = /["\u201c]([^"\u201c\u201d]{3,})["\u201d]/g;
  let m;
  while ((m = quoteRe.exec(t))) {
    const q = findQuote(m[1], quotes);
    if (q) spans.push({ start: m.index, end: m.index + m[0].length, quote: q, text: m[1] });
    else unverified.push(m[1]);
  }
  const sentRe = /[^.!?\n]+[.!?]*/g;
  while ((m = sentRe.exec(t))) {
    const s = m[0].trim();
    if (wordCount(s) < 4) continue;
    const start = m.index + m[0].indexOf(s);
    if (spans.some((x) => start >= x.start && start < x.end)) continue;
    const q = findQuote(s, quotes);
    if (q) spans.push({ start, end: start + s.length, quote: q, text: s });
  }
  return { spans, unverified };
}

/** Removes verified spans so style rules (dashes, fillers) do not fire on a buyer's own words. */
const stripSpans = (text, spans) => {
  let out = String(text || '');
  for (const s of [...spans].sort((a, b) => b.start - a.start)) out = out.slice(0, s.start) + ' '.repeat(s.end - s.start) + out.slice(s.end);
  return out;
};
const inSpan = (idx, spans) => spans.some((s) => idx >= s.start && idx < s.end);

// ---------------------------------------------------------------------------------------------
// Structure

// Decimal points ("2.4g", "$1.50") are not sentence ends: mask them before splitting.
const DEC = '\u0000';
const sentences = (s) =>
  (String(s || '').replace(/(\d)\.(\d)/g, `$1${DEC}$2`).match(/[^.!?\n]+[.!?]*/g) || [])
    .map((x) => x.replaceAll(DEC, '.').trim())
    .filter(Boolean);

/** Rulebook 11.1: two or more statements in one headline (a question plus one statement is fine). */
export function isStaccatoHeadline(s) {
  const parts = sentences(s);
  if (parts.length < 2) return false;
  const statements = parts.filter((p) => !p.endsWith('?')).length;
  return statements >= 2 || parts.length >= 3;
}
/** Blacklist §2 / rulebook 11.2: the same opener on two short sentences in a row, or a run of 3 very short sentences. */
export function hasParallelOrStaccatoRun(s) {
  const parts = sentences(s);
  for (let i = 1; i < parts.length; i++) {
    const a = parts[i - 1], b = parts[i];
    const fa = a.split(/\s+/)[0].toLowerCase().replace(/[^a-z']/g, ''), fb = b.split(/\s+/)[0].toLowerCase().replace(/[^a-z']/g, '');
    if (fa && fa === fb && wordCount(a) <= 6 && wordCount(b) <= 6) return true;
  }
  for (let i = 2; i < parts.length; i++) if ([parts[i - 2], parts[i - 1], parts[i]].every((p) => wordCount(p) <= 3)) return true;
  return false;
}

// ---------------------------------------------------------------------------------------------
// Copy fields

/** Flattens an ad's copy into checkable fields. `c` holds on-image text plus Meta copy. */
export function copyFields(c = {}) {
  const f = [];
  const push = (field, text, opts = {}) => { if (typeof text === 'string' && text.trim()) f.push({ field, text, ...opts }); };
  push('headline', c.headline, { onImage: true, hook: true, short: true });
  push('subhead', c.subhead, { onImage: true, short: true });
  (c.badges || []).forEach((b, i) => push(`badges[${i}]`, b, { onImage: true, short: true, label: true }));
  push('footer', c.footer, { onImage: true, short: true, label: true });
  (c.items || []).forEach((b, i) => push(`items[${i}]`, b, { onImage: true, short: true, label: true }));
  (c.panels || []).forEach((p, i) => { push(`panels[${i}].label`, p?.label, { onImage: true, short: true, label: true }); push(`panels[${i}].caption`, p?.caption, { onImage: true, short: true }); });
  if (c.quote?.text) push('quote.text', c.quote.text, { onImage: true, isQuote: true });
  push('cta', c.cta, { onImage: true, short: true, label: true });
  push('primary_text', c.primary_text, { long: true });
  push('meta_headline', c.meta_headline, { short: true });
  push('description', c.description, { short: true });
  return f;
}

export function getPath(obj, p) {
  return p.split(/\.|\[|\]/).filter(Boolean).reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
export function setPath(obj, p, v) {
  const keys = p.split(/\.|\[|\]/).filter(Boolean);
  let o = obj;
  for (let i = 0; i < keys.length - 1; i++) { const k = keys[i]; if (o[k] == null) o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {}; o = o[k]; }
  o[keys[keys.length - 1]] = v;
  return obj;
}

/**
 * Checks one ad's copy. ctx:
 *  quotes: [{id, text}]       stored buyer quotes (reviews in the DB + the brand's customer-voice doc)
 *  facts: string              product facts, benefits, description, price and offers (numbers must come from here)
 *  hookNames: string[]        brand and product names that may not appear in the hook
 *  allowBrandInHook: boolean  true for most-aware formats (offer stack), where naming the product is right
 *  quoteOnlyNames: string[]   names allowed only inside a buyer quote (e.g. a sister brand)
 *  bannedTopics: string[]     words the brand has not settled (e.g. "calories")
 *  personNames: string[]      known people who must never be named
 * Returns { status: 'pass'|'review'|'fail', issues: [{field, rule, severity, text, message}] }.
 */
export function checkAdCopy(c, ctx = {}) {
  const quotes = ctx.quotes || [];
  const factsNorm = normText(ctx.facts || '');
  // A brand that sells weight loss on its own page may name it in the feed copy (never on the image, never with an amount).
  const pageSellsWeightLoss = CLAIM_PATTERNS.some((p) => p.type === 'weight' && p.re.test(factsNorm));
  const issues = [];
  const add = (field, rule, severity, text, message) => issues.push({ field, rule, severity, text: String(text || '').slice(0, 160), message });

  for (const fd of copyFields(c)) {
    const { field, text } = fd;
    const { spans, unverified } = verbatimSpans(text, quotes);
    // The quote field is a buyer quote by definition: it must match the bank as a whole.
    if (fd.isQuote) {
      const q = findQuote(text, quotes);
      if (!q) add(field, 'unverified_quote', 'fail', text, 'Quote is not word for word from a stored buyer review.');
      else {
        spans.push({ start: 0, end: text.length, quote: q, text });
        if (c.quote?.id && q.id && c.quote.id !== q.id && !quotes.some((x) => x.id === c.quote.id && normText(x.text).includes(normQuote(text)))) add(field, 'quote_id_mismatch', 'warn', text, `Quote matches ${q.id}, not ${c.quote.id}.`);
      }
    }
    if (!fd.isQuote && wordCount(text) >= 3) {
      const whole = findQuote(text, quotes);
      if (whole) spans.push({ start: 0, end: text.length, quote: whole, text });
    }
    for (const u of unverified) add(field, 'unverified_quote', 'fail', u, 'Text in quotation marks must be a buyer\'s exact words from a stored review.');
    for (const s of spans) if (containsPersonName(s.text, ctx.personNames)) add(field, 'quote_has_name', 'fail', s.text, 'Buyer quotes must not name a person.');

    const free = stripSpans(text, spans);
    const freeNorm = normText(free);

    // Typography
    if (/[\u2014\u2013]/.test(free) || /\s-\s/.test(free) || /\s--\s/.test(free)) add(field, 'dash', 'fail', text, 'No em or en dashes (or a spaced hyphen used as one).');
    if (EMOJI.test(free)) add(field, 'emoji', 'fail', text, 'No emojis.');
    const bangs = (free.match(/!/g) || []).length;
    if (bangs > (fd.long ? 1 : 0)) add(field, 'exclamation', 'warn', text, 'Keep exclamation marks to the odd one.');

    // Banned words and patterns
    const hit = (list) => list.filter((w) => new RegExp(`(^|[^a-z'])${escapeRe(w)}($|[^a-z'])`, 'i').test(freeNorm));
    for (const w of hit(BANNED_PHRASES)) add(field, 'banned_word', 'fail', w, `"${w}" is on the AI-copy / conversion-killer blacklist.`);
    for (const w of hit(HEDGES)) add(field, 'hedge', fd.long ? 'warn' : 'fail', w, `Hedge "${w}" is banned.`);
    for (const w of hit(FILLERS)) add(field, 'filler', fd.long ? 'warn' : 'fail', w, `Filler "${w}" weakens the line.`);
    if (LAZY_CLOSERS.test(free)) add(field, 'lazy_closer', 'fail', text, 'Lazy closer ("That\'s it.", "Done.", "Simple.").');
    if (RHETORICAL_OPENER.test(free)) add(field, 'rhetorical_opener', 'fail', text, 'Rhetorical opener or "Imagine…" opener.');
    if (FALSE_CONTRAST.test(free)) add(field, 'false_contrast', 'fail', text, 'False contrast stack ("It\'s not X. It\'s not Y.").');
    const wholeQuote = spans.length > 0 && !/[a-z0-9]/i.test(free);
    if (!wholeQuote) {
      if ((field === 'headline' || field === 'subhead' || field === 'meta_headline' || field === 'description') && isStaccatoHeadline(free)) add(field, 'staccato', 'fail', text, 'Two or more statements in one line (staccato). A question plus one statement is fine.');
      else if (hasParallelOrStaccatoRun(free)) add(field, 'parallel_repetition', fd.long ? 'warn' : 'fail', text, 'Parallel repetition or a run of very short sentences.');
    }
    if (PERSONAL_ATTRIBUTE.test(free)) add(field, 'personal_attribute', 'fail', text, 'Says or implies the viewer has a body or health problem ("your gut"). Use third person or a buyer quote.');

    // Claims: weight, time-to-result and medical claims only as a buyer's exact words.
    for (const p of CLAIM_PATTERNS) {
      const re = new RegExp(p.re.source, p.re.flags.includes('g') ? p.re.flags : p.re.flags + 'g');
      let m;
      while ((m = re.exec(text))) {
        if (inSpan(m.index, spans)) {
          if (p.type === 'medical') add(field, 'medical_in_quote', 'review', m[0], 'Medical wording inside a real buyer quote: needs a compliance sign-off before it runs.');
        } else if (p.type === 'weight' && !fd.onImage && !/\d/.test(m[0]) && pageSellsWeightLoss) {
          add(field, 'page_claim', 'review', m[0], 'Weight-loss wording. The product page says it too, so check it still does before the ad runs.');
        } else {
          add(field, `${p.type}_claim`, 'fail', m[0], `${p.type === 'weight' ? 'Weight or body' : p.type === 'time' ? 'Time-to-result' : 'Medical'} claim that is not a buyer's exact words.`);
        }
        if (m[0].length === 0) re.lastIndex++;
      }
    }

    // Numbers about the product must be in the facts (or inside a buyer quote).
    if (ctx.facts != null) {
      let m;
      const re = new RegExp(PRODUCT_NUMBER.source, 'gi');
      while ((m = re.exec(free))) {
        const num = (m[1] || m[2] || '').replace(/[$\s]/g, '');
        if (!num || inSpan(m.index, spans)) continue;
        if (!numberInFacts(num, m[3], factsNorm)) add(field, 'unsourced_number', 'fail', m[0].trim(), `"${m[0].trim()}" is not in the product facts.`);
      }
    }
    for (const topic of ctx.bannedTopics || []) {
      const stem = topic.toLowerCase().replace(/s$/, '');
      if (stem && new RegExp(`\\b${escapeRe(stem)}`, 'i').test(free)) add(field, 'unsettled_fact', 'fail', topic, `The brand has not settled "${topic}": leave it out.`);
    }
    for (const n of ctx.quoteOnlyNames || []) if (n && new RegExp(`\\b${escapeRe(n)}\\b`, 'i').test(free)) add(field, 'quote_only_name', 'fail', n, `"${n}" may appear only inside a real buyer quote.`);

    // Hook: no brand or product name (house rule) unless the hook is a buyer's exact words.
    if (fd.hook && !ctx.allowBrandInHook && !wholeQuote) {
      const hitName = (ctx.hookNames || []).filter((n) => squash(n).length >= 4)
        .find((n) => new RegExp(`\\b${n.trim().split(/\s+/).map(escapeRe).join('[\\s-]*')}\\b`, 'i').test(free));
      if (hitName) add(field, 'brand_in_hook', 'fail', hitName, 'No brand or product name in the hook. Name the product in the subhead, pack or footer.');
    }

    // Lengths (rulebook 6.15, 7.2, 7.3, 12.7; Meta field limits)
    const wc = wordCount(free);
    if (field === 'headline' && !wholeQuote && wc > 12) add(field, 'length', 'warn', text, `Headline has ${wc} words (aim 5-9 for bold statics, 12 max).`);
    if (fd.label && wc > 6) add(field, 'length', 'warn', text, `Pill or label has ${wc} words (4 or fewer reads best).`);
    if (field === 'meta_headline' && text.length > 40) add(field, 'length', 'warn', text, 'Meta headline over 40 characters.');
    if (field === 'description' && text.length > 30) add(field, 'length', 'warn', text, 'Description over 30 characters.');
    if (field === 'primary_text' && wc > 220) add(field, 'length', 'warn', text, `Primary text has ${wc} words.`);
  }
  return { status: statusOf(issues), issues };
}

export function statusOf(issues = []) {
  if (issues.some((i) => i.severity === 'fail')) return 'fail';
  if (issues.some((i) => i.severity === 'review')) return 'review';
  return 'pass';
}

/** Mechanical fixes that never change meaning: dashes to commas, curly spacing. */
export function autoFix(text) {
  if (typeof text !== 'string') return text;
  return text.replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/\s+--?\s+/g, ', ').replace(/,\s*,/g, ',').replace(/\s+([,.!?])/g, '$1').trim();
}
