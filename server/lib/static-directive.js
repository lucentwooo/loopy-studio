// Reads what a static ad request locks down before any planning: an exact headline, the only other words
// allowed on the image, things the user ruled out (offers, health claims, badges, extra copy) and the art
// direction they gave (setting, props, colours, type). A request that locks the headline or describes the
// picture is "directed": the planner keeps the user's words and look instead of inventing its own.
import { completeJson } from './llm.js';
import { config } from './env.js';

const QUOTE = /[“"']([^”"']{1,160})[”"']/g;
const quoted = (s) => [...String(s || '').matchAll(QUOTE)].map((m) => m[1].trim()).filter(Boolean);

/** Exact headline the request asks for, e.g. `headline exactly "X"` or `Headline: "X"`. */
export function exactHeadline(prompt) {
  const t = String(prompt || '');
  const m = t.match(/head(?:line|ing)[^“"\n]{0,60}?(?:exactly|reading|reads|says|that says|:)\s*[“"]([^”"]{1,160})[”"]/i)
    || t.match(/[“"]([^”"]{1,160})[”"]\s*(?:as|for) the head(?:line|ing)/i);
  return m ? m[1].trim() : '';
}

/** Words the request allows besides the headline: `Only other text: "a", "b"`. Empty when not limited. */
export function allowedText(prompt) {
  const t = String(prompt || '');
  const m = t.match(/only (?:other )?(?:text|words|copy)[^:\n]{0,40}:\s*([^\n]+?)(?:\.\s+[A-Z]|\.$|$)/i);
  return m ? quoted(m[1]) : [];
}

/** Things the request rules out, read from plain "No ..." sentences. */
export function ruledOut(prompt) {
  const t = String(prompt || '').toLowerCase();
  const no = (re) => re.test(t);
  return {
    offers: no(/\bno\b[^.]{0,40}\b(offers?|discounts?|deals?|promos?|prices?)\b/),
    health_claims: no(/\bno\b[^.]{0,40}\b(health|medical|weight|body)[- ]?(claims?|outcomes?)?/),
    badges: no(/\bno\b[^.]{0,40}\b(badges?|pills?|stickers?|seals?)\b/),
    extra_text: no(/\bno (extra|other|additional) (copy|text|words)\b/) || no(/\bno copy outside\b/) || allowedText(prompt).length > 0,
    other_branding: no(/\bno other brand(s|ing)?\b/),
  };
}

const looksDirected = (prompt) => /\b(show|shows|showing|on a|beside|next to|left|right|above|below|background|surface|bench|headline|studio|lighting|light)\b/i.test(prompt || '')
  && String(prompt || '').split(/\s+/).length >= 18;

/**
 * Reads a request. Exact strings come from the text itself (never paraphrased); the LLM only fills in the
 * art direction and any rule the patterns missed. Returns
 * { directed, headline, other_text[], text_only_listed, rules:{offers,health_claims,badges,extra_text,other_branding},
 *   art_direction, count_hint, notes[] }.
 */
export async function readDirective(prompt, { brandId, signal } = {}) {
  const text = String(prompt || '').trim();
  const headline = exactHeadline(text);
  const other = allowedText(text);
  const rules = ruledOut(text);
  const base = { directed: !!headline || looksDirected(text), headline, other_text: other, text_only_listed: !!headline && (rules.extra_text || other.length > 0), rules, art_direction: '', notes: [] };
  if (!text) return { ...base, directed: false };
  try {
    const j = await completeJson(`Read this request for a static ad and return what it fixes. Copy the user's own words; never improve them.

Request:
"""${text.slice(0, 4000)}"""

Return JSON:
{"directed": true if the request describes the picture (setting, props, layout, colours or type) or gives an exact headline, else false,
 "headline": "the exact headline if one is given, else empty",
 "other_text": ["every other exact word or phrase the request says may appear on the image"],
 "text_only_listed": true if the request limits the image to the listed words,
 "rules": {"offers": bool (offers, prices or discounts ruled out), "health_claims": bool, "badges": bool, "extra_text": bool (no extra copy), "other_branding": bool},
 "art_direction": "the picture as the user described it: setting, product placement and states, props, light, colours, type treatment. Their words, tidied into sentences, nothing added.",
 "notes": ["any other instruction a designer must follow"]}`, { model: config.fastModel(), maxTokens: 1200, signal, meta: { brandId } });
    const merged = {
      directed: base.directed || !!j.directed,
      // Exact strings from the text win; the model's copy is used only when the patterns found nothing.
      headline: headline || (typeof j.headline === 'string' && text.includes(j.headline.trim()) ? j.headline.trim() : ''),
      other_text: other.length ? other : (Array.isArray(j.other_text) ? j.other_text.map((s) => String(s).trim()).filter((s) => s && text.includes(s)) : []),
      rules: Object.fromEntries(Object.keys(rules).map((k) => [k, rules[k] || !!j.rules?.[k]])),
      art_direction: String(j.art_direction || '').trim(),
      notes: Array.isArray(j.notes) ? j.notes.map(String).filter(Boolean).slice(0, 8) : [],
    };
    merged.text_only_listed = !!merged.headline && (merged.rules.extra_text || merged.other_text.length > 0 || !!j.text_only_listed);
    return merged;
  } catch {
    return { ...base, art_direction: base.directed ? text : '' };
  }
}

/** Lines for the brief and copy prompts that say what the request locked. */
export function directiveBlock(d) {
  if (!d) return '';
  const L = [];
  if (d.headline) L.push(`- The on-image headline is fixed: "${d.headline}". Use it exactly, every character, and use it as the Meta headline too unless it is over 40 characters.`);
  if (d.text_only_listed) L.push(`- The image carries no other words except: ${d.other_text.length ? d.other_text.map((s) => `"${s}"`).join(', ') : 'nothing'} (plus what is printed on the real pack). No subhead, pills, badges, footer or quote on the image.`);
  if (d.rules?.offers) L.push('- No offers, discounts, bundles, prices or shipping deals anywhere, including the Meta copy.');
  if (d.rules?.health_claims) L.push('- No health, weight, body or medical claims anywhere, including the Meta copy and quotes.');
  if (d.rules?.badges) L.push('- No badges or pills on the image.');
  if (d.rules?.other_branding) L.push('- No other brand names or logos.');
  for (const n of d.notes || []) L.push(`- ${n}`);
  return L.length ? `## What the request locks (these beat every other rule except honesty)\n${L.join('\n')}` : '';
}
