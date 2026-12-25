// Display helpers for tile titles. They never change stored data.

const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'by', 'from', 'as', 'into', 'over', 'is', 'are']);
const clean = (s: string) => s.replace(/\([^)]*\)/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/[“”"*#_`]/g, '').replace(/\s+/g, ' ').trim();
const norm = (s: string) => clean(s).toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

/**
 * A short title from a long prompt: its first clause, at most `maxWords` words, never cut mid-word.
 * Adds "…" only when words were dropped from inside that clause.
 */
export function shortTitle(text: string | null | undefined, maxWords = 6): string {
  const t = clean(String(text || ''));
  if (!t) return '';
  // Skip label lines like "Brand: Acme." so the title says what the video is about.
  const sentences = t.split(/(?<=[.!?;])\s+/).filter(Boolean);
  const sentence = sentences.find((x) => !/^[\w ]{1,20}:/.test(x)) || sentences[0] || t;
  const clauses = sentence.split(/(?<=[:,])\s+|\s+[—–-]\s+/).map((c) => c.replace(/[.!?;:,]+$/, '').trim()).filter(Boolean);
  const first = clauses.find((c) => c.split(' ').length >= 2) || clauses[0] || sentence;
  let words = first.split(' ');
  let cut = false;
  if (words.length > maxWords) {
    words = words.slice(0, maxWords);
    while (words.length > 2 && SMALL.has(words[words.length - 1].toLowerCase())) words.pop();
    cut = true;
  }
  const out = words.join(' ').replace(/[,;:]+$/, '');
  return out.charAt(0).toUpperCase() + out.slice(1) + (cut ? '…' : '');
}

/** True when `title` is just the start of `prompt` (a cut-off copy), not a title of its own. */
export function isPromptCopy(title: string | null | undefined, prompt: string | null | undefined): boolean {
  const a = norm(String(title || ''));
  const b = norm(String(prompt || ''));
  return !!a && !!b && b.startsWith(a);
}

/** A tile title: the stored title when it is a real title, otherwise a short one made from the prompt. */
export function displayTitle({ title, prompt, fallback }: { title?: string | null; prompt?: string | null; fallback: string }): string {
  const generic = !title || /^(video|untitled)( \d+)?$/i.test(title.trim());
  if (!generic && !isPromptCopy(title, prompt)) return title!.trim();
  return shortTitle(prompt) || (title || '').trim() || fallback;
}

/**
 * Sentence case for display. Conservative: it only touches titles that are written in Title Case, and then only
 * lowercases plain capitalised words (e.g. "Morning", not "SPF", "30g", "iPhone") after the first word.
 * Words in `keep` (brand and product names) stay as they are, and so does the first word after a colon.
 */
export function sentenceCase(title: string | null | undefined, keep: Iterable<string> = []): string {
  const s = String(title || '');
  const keepSet = new Set(Array.from(keep, (w) => w.toLowerCase()));
  const parts = s.split(/(\s+)/);
  const words = parts.filter((p) => /[A-Za-z]/.test(p));
  if (words.length < 3) return s;
  const capitalised = words.slice(1).filter((w) => /^[A-Z]/.test(w.replace(/^[^A-Za-z0-9]+/, ''))).length;
  if (capitalised / (words.length - 1) < 0.6) return s; // Already sentence case, or a name-heavy title: leave it.
  let seenFirst = false;
  let afterColon = false;
  return parts.map((p) => {
    if (!/[A-Za-z0-9]/.test(p)) { if (p.trim()) afterColon = /[:!?.]$/.test(p); return p; }
    const core = p.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
    const lower = !seenFirst || afterColon ? false : (core === 'A' || /^[A-Z][a-z]+(?:'[a-z]+)?$/.test(core)) && !keepSet.has(core.toLowerCase());
    seenFirst = true;
    afterColon = /[:!?.]$/.test(p);
    return lower ? p.replace(core, core.toLowerCase()) : p;
  }).join('');
}

/** Words from brand and product names, for `sentenceCase(…, keep)`. */
export const nameWords = (names: (string | null | undefined)[]) => names.flatMap((n) => String(n || '').split(/[^A-Za-z0-9']+/)).filter(Boolean);
