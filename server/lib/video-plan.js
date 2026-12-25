// Director planning. When the brand has skills for the chosen format or style (SKILL.md front matter
// `formats:` / `styles:`, see lib/skills.js skillsForVideo), the plan runs those skills in "auto" mode:
//   1. write   : research, angle, proof, dials, change map, three stories, the chosen script and
//                the hooks, following the script skill and the brand docs.
//   2. review  : a separate review pass (version 2.3): scorecard, fixes, compliance flags, research
//                check, realism check, and the revised script with the fixes applied.
//   3. board   : the storyboard skill: character sheets, location plates, voices, and one prompt per
//                clip for the main cut and every hook variant.
// Then code checks run on the copy (dashes, hooks naming the product, claim words) and every quoted
// buyer line is checked word for word against the brand's proof files and product reviews.
// Without matching skills (or on version 2.1) the simple planner in video-ai.js is used.
import fs from 'node:fs';
import path from 'node:path';
import { chat, parseJsonLoose } from './llm.js';
import { config } from './env.js';
import { SCRIPT_CRAFT } from './copywriting.js';
import { db, rows } from './db.js';
import { skillsForVideo, listSkills, loadSkill, readSkillFile, readBrandDoc, listBrandDocs, brandRoot, brandHardRules, videoSkillMap } from './skills.js';
import { directorFormat, directorStyles, directorEra, normalizeModifiers, directorVersion, DIRECTOR_FORMATS, ERAS, LANGUAGES, styleDesc, styleKey } from './video-options.js';
import { videoModel, clampDuration, directorPlan, SHOT_RULES } from './video-ai.js';

/** JSON call with one retry; a failed parse reports what the model actually sent back. */
async function completeJsonOnce(prompt, { system, model, maxTokens, effort = 'low' } = {}) {
  const messages = [{ role: 'system', content: (system ? system + '\n\n' : '') + 'Reply with valid JSON only. No markdown fences.' }, { role: 'user', content: prompt }];
  // The chat model always thinks first (it cannot be turned off, and a token budget is not honoured), so the
  // output ceiling has to leave room for the thinking plus the long JSON answer.
  const r = await chat({ model: model || config.fastModel(), messages, json: true, maxTokens, reasoning: { effort } });
  const text = r.content || r.toolCalls?.[0]?.arguments || '';
  try { return parseJsonLoose(text); } catch (e) {
    throw new Error(`${e.message} (model ${r.model}, ${r.usage?.completion_tokens ?? '?'} output tokens, ${r.usage?.completion_tokens_details?.reasoning_tokens ?? '?'} thinking): ${String(text || '(empty reply)').slice(0, 300)}`);
  }
}
const completeJson = async (prompt, opts) => { try { return await completeJsonOnce(prompt, opts); } catch (e) { console.warn('[director] LLM retry:', e.message); return completeJsonOnce(prompt, opts); } };

const cap = (t, n) => (t && t.length > n ? t.slice(0, n) + `\n[... ${t.length - n} more characters not shown]` : t || '');

// ---------- Skill and brand-doc context ----------

/** Script skills write the words; visual skills turn words into shots. Some skills do both. */
export function skillRole(s) {
  if (s.role) return s.role;
  const id = s.id.toLowerCase();
  if (/script/.test(id)) return 'script';
  if (/storyboard|visual|director/.test(id)) return 'visual';
  return 'both';
}

function pickExample(files) {
  const ex = files.filter((f) => /^examples\//.test(f) && !/readme/i.test(f));
  return ex.find((f) => /proven/i.test(f)) || ex.find((f) => /\.md$/.test(f)) || ex[0] || null;
}

/**
 * SKILL.md + every reference file it ships (references/, styles/ that match the look) + one example,
 * capped. `styles` are style keys. Returns { text, loaded: [relative paths] }.
 */
export function skillPack(brandId, skill, { styles = [], refCap = 9000, exampleCap = 12000 } = {}) {
  const s = loadSkill(brandId, skill.id);
  if (!s) return { text: '', loaded: [] };
  const parts = [`<skill name="${s.name}" id="${s.id}" source="${s.source}">\n${s.text}\n</skill>`];
  const loaded = [path.basename(s.file)];
  const want = (f) => {
    if (/^references\//.test(f)) return true;
    if (/^styles\//.test(f)) {
      const base = path.basename(f).toLowerCase();
      return styles.length === 0 || styles.includes('auto') || styles.some((x) => base.includes(String(x).split('-')[0]));
    }
    return false;
  };
  for (const f of s.files.filter(want).filter((f) => /\.(md|txt)$/i.test(f))) {
    try { parts.push(`<skill-file skill="${s.id}" path="${f}">\n${cap(readSkillFile(brandId, s.id, f), refCap)}\n</skill-file>`); loaded.push(f); } catch { /* unreadable */ }
  }
  const ex = pickExample(s.files);
  if (ex) {
    try { parts.push(`<skill-example skill="${s.id}" path="${ex}">\n${cap(readSkillFile(brandId, s.id, ex), exampleCap)}\n</skill-example>`); loaded.push(ex); } catch { /* ignore */ }
  }
  return { text: parts.join('\n\n'), loaded };
}

const DOC_CAPS = { 'CLAUDE.md': 12000 };

/** Brand docs: the hard rules file first, then the context docs in name order. Returns { text, loaded }. */
export function brandDocPack(brandId, { budget = 60000 } = {}) {
  const docs = listBrandDocs(brandId).map((d) => d.path);
  const ordered = [...docs.filter((p) => p === 'CLAUDE.md'), ...docs.filter((p) => /^(context\/|AGENTS\.md|RULES\.md)/.test(p)).sort()];
  const parts = [];
  const loaded = [];
  let used = 0;
  for (const p of ordered) {
    if (used >= budget) break;
    let t;
    try { t = p === 'CLAUDE.md' ? brandHardRules(brandId, DOC_CAPS[p]) : readBrandDoc(brandId, p); } catch { continue; }
    t = cap(t, Math.min(DOC_CAPS[p] || 10000, budget - used));
    used += t.length;
    parts.push(`<brand-doc path="${p}">\n${t}\n</brand-doc>`);
    loaded.push(p);
  }
  return { text: parts.join('\n\n'), loaded };
}

// ---------- Quote verification ----------

const norm = (s) => String(s || '').toLowerCase().replace(/[\u2018\u2019\u201c\u201d`']/g, '').replace(/\\[nrt]/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Text the quotes may come from: brand docs, proof/buyers and proof/market files, product reviews. */
export function proofCorpus(brandId, products = []) {
  const chunks = [];
  const root = brandRoot(brandId);
  if (root) {
    const take = (dir, re, maxBytes = 2_500_000) => {
      const d = path.join(root, dir);
      let ents = [];
      try { ents = fs.readdirSync(d); } catch { return; }
      for (const f of ents) {
        const p = path.join(d, f);
        try { if (re.test(f) && fs.statSync(p).isFile() && fs.statSync(p).size <= maxBytes) chunks.push({ source: path.join(dir, f), text: norm(fs.readFileSync(p, 'utf8')) }); } catch { /* skip */ }
      }
    };
    take('.', /^CLAUDE\.md$/);
    take('context', /\.md$/);
    take('proof/buyers', /\.(json|md)$/);
    take('proof/market', /\.(json|md)$/);
  }
  for (const p of products) for (const r of p?.reviews || []) chunks.push({ source: r.source || `${p.name} reviews`, text: norm(r.text) });
  return chunks;
}

/** True when every part of the quote (split on ellipses) appears word for word in one source. */
export function verifyQuote(quote, corpus) {
  const pieces = String(quote || '').split(/\.\.\.|…/).map(norm).filter((x) => x.split(' ').length >= 2 || x.length > 6);
  if (!pieces.length) return null;
  for (const c of corpus) if (pieces.every((p) => c.text.includes(p))) return c.source;
  return null;
}

// ---------- Copy checks (hard rules that can be checked by code) ----------

/** Replaces em/en dashes in all generated text: ranges become "to", the rest a comma. */
export function stripDashes(v) {
  if (typeof v === 'string') return v.replace(/(\d)\s*[–—]\s*(\d)/g, '$1 to $2').replace(/\s*[—–]\s*/g, ', ').replace(/,\s*,/g, ',');
  if (Array.isArray(v)) return v.map(stripDashes);
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = /(^id$|_id$|_ids$|^kit_refs$|^source$|^path$)/.test(k) ? x : stripDashes(x); return o; }
  return v;
}

const CLAIM_RE = /\b(\d+(\.\d+)?\s?(kg|kgs|kilo|kilos|kilograms?|pounds?|lbs?)|lose weight|lost weight|weight loss|burns? fat|in \d+ (days?|weeks?|months?)|day \d+|week \d+|guarantee[ds]?)\b/i;
const MEDICAL_RE = /\b(doctor|diabetes|diabetic|blood pressure|blood sugar|heart|surgery|ozempic|mounjaro|wegovy|glp-?1|cholesterol|cure[sd]?)\b/i;

/** Flags lines that break the brand's checkable hard rules. Lines inside a verified buyer quote are exempt. */
export function lintCopy({ hooks = [], lines = [], productNames = [], brandName = '', verifiedQuotes = [] }) {
  const flags = [];
  const names = [...productNames, brandName].filter(Boolean).map((n) => n.toLowerCase());
  const inQuote = (t) => verifiedQuotes.some((q) => norm(q).includes(norm(t)) || norm(t).includes(norm(q)));
  hooks.forEach((h, i) => {
    const text = (h.lines || []).map((l) => l.line).join(' ') + ' ' + (h.on_screen_text || '');
    const hit = names.find((n) => text.toLowerCase().includes(n) || text.toLowerCase().includes(n.replace(/^the /, '')));
    if (hit) flags.push({ level: 'error', where: `Hook ${i + 1}`, issue: `Names the product or brand ("${hit}"). Hooks carry no product, brand or claim.` });
    if (CLAIM_RE.test(text)) flags.push({ level: 'error', where: `Hook ${i + 1}`, issue: 'Has a claim word in the hook.' });
  });
  for (const l of lines) {
    const t = l.line || '';
    if (!t || inQuote(t)) continue;
    if (CLAIM_RE.test(t)) flags.push({ level: 'warn', where: l.where, issue: `Weight, time-to-result or guarantee wording outside a buyer's exact words: "${t.slice(0, 120)}"` });
    if (MEDICAL_RE.test(t)) flags.push({ level: 'warn', where: l.where, issue: `Medical wording needs a compliance check: "${t.slice(0, 120)}"` });
  }
  return flags;
}

// ---------- Inputs that feed the prompts ----------

/** Top Meta ads for the brand by purchases, then revenue, from synced performance rows. */
export function metaWinners(brandId, n = 5) {
  try {
    const r = rows(db.prepare(`SELECT ad_name, MAX(asset_id) asset_id, SUM(spend) spend, SUM(purchases) purchases, SUM(revenue) revenue, SUM(impressions) impressions
      FROM performance WHERE brand_id=? GROUP BY ad_name HAVING spend > 0 ORDER BY purchases DESC, revenue DESC LIMIT ?`).all(brandId, n));
    return r.map((x) => {
      let said = '';
      if (x.asset_id) { const a = db.prepare('SELECT prompt, meta FROM assets WHERE id=?').get(x.asset_id); try { const m = JSON.parse(a?.meta || '{}'); said = m.transcript?.text || a?.prompt || ''; } catch { /* ignore */ } }
      return { ad_name: x.ad_name, spend: +(x.spend || 0).toFixed(2), purchases: x.purchases || 0, roas: x.spend ? +((x.revenue || 0) / x.spend).toFixed(2) : null, said: said.slice(0, 500) };
    });
  } catch { return []; }
}

function hookAttachments(ids = []) {
  return ids.map((x) => db.prepare('SELECT id, title, prompt, kind, meta FROM assets WHERE id=?').get(x)).filter(Boolean).map((a) => {
    let m = {}; try { m = JSON.parse(a.meta || '{}'); } catch { /* ignore */ }
    return `- ${a.id} (${a.kind}) ${a.title || ''}${m.transcript?.text ? `. Says: "${m.transcript.text.slice(0, 400)}"` : a.prompt ? `. ${a.prompt.slice(0, 300)}` : ''}`;
  }).join('\n');
}

/** `format` is the format key. */
function languageLine(lang, format) {
  if (!lang || lang === 'Auto') return 'Language: Auto (the brand\'s own language and spelling, e.g. Australian English for an Australian brand).';
  if (LANGUAGES.narrated.includes(lang)) return `Language: ${lang}, narrated only. Nobody speaks ${lang} on camera: every spoken word is an unseen narrator, so plan voiceover lines, not lip-synced dialogue.${['selfie-talk', 'podcast', 'testimonial', 'street-interview'].includes(format) ? ' This format normally talks on camera; keep faces but put the words in narration.' : ''}`;
  return `Language: ${lang}, spoken on camera. Every line of dialogue is written in ${lang} and spoken by the characters with lips in sync.`;
}

function referenceBlock(reference, mode) {
  if (!reference) return '';
  return `Reference video to ${mode === 'clone' ? 'CLONE: keep its footage idea and timing, swap in a new person and our product' : 'REMAKE: keep the order and length of every shot, but cast someone else, use another location and show our product'}:
Duration ${reference.duration?.toFixed?.(1)}s. Transcript: ${reference.transcript?.text || '(none)'}
Hook: ${reference.analysis?.hook || ''}
Shots:
${(reference.analysis?.shot_list || []).map((s) => `- ${s.t}s-${s.end}s: ${s.description}${s.on_screen_text ? ` [text: ${s.on_screen_text}]` : ''}`).join('\n')}`;
}

function productText(product) {
  if (!product) return 'No product selected. Use the brand\'s main product from the brand docs, and never invent one.';
  const lines = [`Product: ${product.name}${product.handle ? ` (@${product.handle})` : ''} [id ${product.id}]`];
  if (product.url) lines.push(`URL: ${product.url}`);
  if (product.price) lines.push(`Price: ${product.price}`);
  if (product.description) lines.push(`Description: ${product.description}`);
  if (product.benefits?.length) lines.push(`Benefits: ${product.benefits.join('; ')}`);
  if (product.variants?.length) lines.push(`Variants (the only real ones): ${product.variants.map((v) => (typeof v === 'string' ? v : v.name)).join(', ')}`);
  if (product.facts?.length) lines.push('Facts (only these may be claimed):\n' + product.facts.map((f) => `- ${f.label}: ${f.value}${f.source ? ` (source: ${f.source})` : ''}`).join('\n'));
  if (product.reviews?.length) lines.push(`Buyer reviews on file (${product.reviews.length}; quote word for word with the id in brackets, never the reviewer's name):\n` + product.reviews.slice(0, 40).map((r) => `- "${cap(r.text, 500)}"${r.source ? ` [${r.source}]` : ''}`).join('\n'));
  if (product.hero_asset_id) lines.push(`Hero photo asset: ${product.hero_asset_id}`);
  return lines.join('\n');
}

const AUTO_MODE = `You are running the brand's skills in AUTO mode inside a video tool. Skills may be written as an interactive chat that asks one question at a time. Here nobody answers: wherever a skill shows options, asks a question or waits for "yes", pick the strongest option yourself, keep going, and record the step, your choice and why in "decisions". Do not print chat-style messages, warnings, headers or homework; return the content as JSON.
Rule order when sources disagree: (1) this video's brief, (2) the brand's hard rules (CLAUDE.md), (3) the other brand docs, (4) the skill. Research comes from the brand docs and product data below, never from scratch and never from your own knowledge. Write "not found" for a gap; never fill one with a guess.
Hard rules for every word of copy: plain English, short sentences, no hype words, no em dashes or en dashes; never invent a claim, product, size, flavour, price, statistic or customer line; no weight, kilos, time-to-result or medical claims unless inside a buyer's exact words; never claim the ad will perform. Quotes are copied word for word from the docs or reviews, with the source file and id, and never with the reviewer's name.`;

// ---------- The pipeline ----------

/**
 * Picks a format when the user left it on Auto: a quick call that prefers formats the brand has skills for.
 * Returns { label, why }.
 */
async function pickFormat({ brandId, prompt, product, reference }) {
  const skilled = videoSkillMap(brandId).formats;
  const choices = DIRECTOR_FORMATS.filter((f) => !['auto', 'new'].includes(f.key)).map((f) => `- ${f.label}${skilled[f.key] ? ' [brand has a skill for this]' : ''}: ${f.desc}`).join('\n');
  try {
    const j = await completeJson(`Pick the one video ad format that best fits this brief. Prefer a format marked [brand has a skill for this] when it fits the brief.
Brief: ${prompt || '(none)'}
${product ? `Product: ${product.name}. ${product.description || ''}` : ''}
${reference ? `There is a reference video: ${reference.analysis?.format || ''} ${reference.analysis?.hook || ''}` : ''}
Formats:
${choices}
Return {"format": string (exact label from the list), "why": string (one sentence)}`, { model: config.fastModel(), maxTokens: 1500 });
    const f = directorFormat(j.format);
    return f.key === 'auto' ? { label: directorFormat('story-product').label, why: 'Fallback: an everyday story that turns on the product suits most briefs.' } : { label: f.label, why: j.why || '' };
  } catch {
    return { label: directorFormat('story-product').label, why: 'Fallback: the format picker failed, so the Director used an everyday story that turns on the product.' };
  }
}

const WRITE_SCHEMA = `Return JSON:
{"decisions": [{"step": string, "choice": string, "why": string}],
 "research": {"product": string, "mechanism": string (only from the product page facts), "buyer": string, "what_hurts": string, "pain": string (how the problem affects them around other people), "tried_and_failed": string[], "biggest_doubt": string, "offer": string, "angle_evidence": string (what backs the angle, with source), "not_found": string[]},
 "angle": {"who": string, "promise": string, "reason": string, "not_said": string},
 "proof": [{"quote": string (word for word), "source": string (file path), "id": string|null (e.g. review-12), "use": string (where it goes in the ad)}],
 "dials": {"length": string, "tone": string, "claims": string},
 "reference_ad": {"name": string, "beats": string[]},
 "change_map": {"day": [{"moment": string, "before": string, "after": string}], "steps": [{"step": string, "change": string, "we_see": string}], "old_belief": string, "new_belief": string},
 "stories": [{"title": string, "logline": string (one line), "beats": string[], "realism": string}] (exactly 3),
 "chosen": number (0-based index into stories), "chosen_why": string,
 "script": {"title": string, "target_seconds": number, "characters": [{"name": string, "age": string, "look": string, "role": string, "wardrobe": string}],
   "scenes": [{"n": number, "beat": string, "location": string, "clips": [{"visual": string, "lines": [{"speaker": string, "line": string, "delivery": string, "on_camera": boolean}]}]}]},
 "hooks": [{"opener": string (how this hook opens), "visual": string, "lines": [{"speaker": string, "line": string}], "on_screen_text": string|null, "source": string (the real line or template it comes from, with file and id)}]}`;

const REVIEW_SCHEMA = `Return JSON:
{"scorecard": [{"beat": string, "score": "green"|"yellow"|"red", "working": string, "fix": string}],
 "fixes": [{"fix": string, "before": string, "after": string, "why": string}],
 "dial_check": string, "compliance_flags": [{"line": string, "issue": string}],
 "research_check": [{"item": string, "status": "used"|"left out"|"missed", "note": string}],
 "realism_check": [{"question": string, "answer": string, "pass": boolean}],
 "revised": {"script": (same shape as the draft script), "hooks": (same shape as the draft hooks)},
 "changes": string[] (what you changed in the revision, one line each)}`;

const BOARD_SCHEMA = `Return JSON:
{"title": string (max 7 words), "summary": string (one sentence),
 "audio": "native" | "voiceover" (native when characters speak on camera with lips in sync; voiceover when an unseen narrator speaks),
 "product_description": string (exact size, materials and label, for every product prompt),
 "characters": [{"name": string, "sheet_prompt": string (character reference sheet prompt per the skill), "wardrobe": string (full outfit, head to toe), "voice_profile": string, "kit_asset_id": string|null (a kit person to reuse instead of a new sheet)}],
 "locations": [{"name": string, "plate_prompt": string, "kit_asset_id": string|null}],
 "shots": [{"scene": number, "beat": string, "duration": number, "description": string (one line for the reviewer), "characters": string[] (names), "location": string|null, "shows_product": boolean, "prompt": string (the full clip prompt), "lines": [{"speaker": string, "line": string}], "on_screen_text": string|null}] (the body: everything after the hook, in order),
 "hook_shots": [[same shot shape]] (one array per hook, in the same order as the hooks; each 1 or 2 clips that cut into the first body shot),
 "voiceover": [{"shot": number, "line": string}] (only when audio is voiceover; shot numbers count from 1 over hook 1 + body),
 "pace_check": string[] (short timing notes: when the product first shows, how quickly the hook reads, total seconds),
 "edit_notes": string[]}
Pack rules (AI video garbles small label text; the edit swaps the real pack photo into static shots): show the pack large only in a steady shot where it stands still, front label to camera, nothing passing in front of it (the last shot must be one). In handling and close-up shots keep the pack small, turned away or out of focus; scoops come from the open top without moving it.`;

/**
 * Plans a Director video. Returns the plan object stored on the project.
 * opts: { brandId, brand, prompt, product, products, kit, reference, mode, format, style|styles, era, modifiers, language, aspect_ratio, model, version, voices, format_custom, style_custom, onStep }
 */
export async function planVideo(opts) {
  const { brandId, brand = null, prompt = '', product = null, kit = [], reference = null, mode = null, aspect_ratio = '9:16', model = 'seedance-2', voices = [], onStep = () => {} } = opts;
  const version = directorVersion(opts.version);
  let format = directorFormat(opts.format);
  const styles = directorStyles(opts.styles ?? opts.style);
  const era = directorEra(opts.era);
  const modifiers = normalizeModifiers(opts.modifiers, opts.language);
  const decisions = [];

  // Auto format: pick one first so the matching skills can load.
  if (format.key === 'auto' && version !== '2.1' && brandId && listSkills(brandId).length) {
    onStep('Picking the format');
    const pick = await pickFormat({ brandId, prompt, product, reference });
    format = directorFormat(pick.label);
    decisions.push({ step: 'Format', choice: format.label, why: pick.why });
  }

  const styleKeys = styles.map(styleKey).filter(Boolean);
  const skills = version === '2.1' || !brandId ? [] : skillsForVideo(brandId, { format: format.key, styles: styleKeys });
  if (!skills.length) {
    onStep('Writing the script and shot list');
    const plan = await directorPlan({ prompt, product, kit, reference, mode, format: format.label, formatDesc: format.key === 'new' ? opts.format_custom : format.desc, styles, styleCustom: opts.style_custom, era, modifiers, aspect_ratio, model, voices });
    return finish(plan, { brandId, brand, product, opts, format, styles, era, modifiers, version, decisions, skills: [], docs: [] });
  }

  const m = videoModel(model);
  const scriptSkills = skills.filter((s) => skillRole(s) !== 'visual');
  const visualSkills = skills.filter((s) => skillRole(s) !== 'script');
  const scriptPacks = scriptSkills.map((s) => skillPack(brandId, s, { styles: styleKeys }));
  const visualPacks = visualSkills.map((s) => skillPack(brandId, s, { styles: styleKeys, exampleCap: 8000 }));
  const docs = brandDocPack(brandId);
  const styleText = styles.includes('Auto') ? 'Auto (pick the look the skill and format call for, and say so in decisions).' : styles.map((s) => s === 'New' ? `Custom look: ${opts.style_custom || '(not described)'}` : `${s}: ${styleDesc(s)}`).join(' + ');
  const eraText = era === 'Auto' ? 'Auto (usually today).' : `${era}. ${ERAS.find((e) => e.label === era)?.desc || ''}`;
  const hookCount = modifiers.hooks.on ? modifiers.hooks.count : 3;
  const winners = modifiers.meta_winners ? metaWinners(brandId) : [];
  const attach = modifiers.hooks.on ? hookAttachments(modifiers.hooks.attachments) : '';

  const briefBlock = `# This video
Brief from the user: ${prompt || '(none: build from the product, the brand docs and any reference)'}
Format: ${format.label}. ${format.key === 'new' ? `Custom format: ${opts.format_custom || '(not described)'}` : format.desc}
Style: ${styleText}
Era: ${eraText}
${languageLine(modifiers.language, format.key)}
Aspect ratio: ${aspect_ratio}. Video model: ${m.label}, ${m.min} to ${m.max} seconds per clip, up to ${m.refs} reference images per clip, generates speech with lip sync and room sound.
Hooks: write exactly ${hookCount} hooks${modifiers.hooks.on && modifiers.hooks.notes ? `. Notes for the hooks from the user: ${modifiers.hooks.notes}` : ''}. Each hook opens a different way and all lead into the same next scene.${attach ? `\nAttached for the hooks:\n${attach}` : ''}
${winners.length ? `Top Meta ads (the brand's best ads by purchases from synced Meta data; strong evidence for the angle):\n${winners.map((w) => `- ${w.ad_name}: spend ${w.spend}, purchases ${w.purchases}, ROAS ${w.roas ?? 'n/a'}${w.said ? `. Says: "${w.said}"` : ''}`).join('\n')}` : modifiers.meta_winners ? 'Top Meta ads: on, but no synced Meta results were found. Say so in decisions.' : ''}
${(modifiers.legacy || []).length ? `Modifiers: ${modifiers.legacy.join(', ')}` : ''}
Length: if the brief names a length, use it. Otherwise use the skill's shortest length family and keep the finished ad under 90 seconds.
${referenceBlock(reference, mode)}

# Product
${productText(product)}`;

  // 1. Write
  onStep(`Running ${scriptSkills.map((s) => s.name).join(' + ') || 'the brand docs'}: angle, proof, stories, script, hooks`);
  const writePrompt = `${AUTO_MODE}

${briefBlock}

# Brand docs (rules and research; the hard rules beat everything below them)
${docs.text}

# Script skill${scriptPacks.length > 1 ? 's' : ''}
${scriptPacks.map((p) => p.text).join('\n\n') || `(No script skill for this format. Follow any ad process in the brand docs, then this guide. The hard rules at the top beat it.)\n\n${SCRIPT_CRAFT}`}

# Your task
Work through it in order: look at the brand's current ads and settle on one angle; collect the proof (buyer words word for word, with file and id); pick a reference ad structure from the skill's examples; fill the change map and the old and new belief; set the dials (claims always on the safest setting); pitch three different stories that pass the realism check and choose the strongest; write the chosen script in the skill's format, the main body first, then the ${hookCount} hooks. Hooks carry no product, no brand and no claim; they come from real lines or filled templates, with the source. Say the buyer's biggest doubt out loud when the product first appears, and answer it. Show one thing the buyer already tried. The last scene pays off the old belief.
${version === '2.2' ? 'Then review your own draft (the skill\'s review checklist, if it has one, and the brand docs) and put the notes and the revised script in "review" using the review shape below.\n' + REVIEW_SCHEMA.replace('Return JSON:', '"review" shape:') : ''}
${WRITE_SCHEMA}${version === '2.2' ? '\nAlso include "review" as described.' : ''}`;
  const draft = await completeJson(writePrompt, { model: config.chatModel(), system: 'You are a senior direct-response video creative director and scriptwriter.', maxTokens: 48000, effort: 'medium' });
  decisions.push(...(draft.decisions || []));

  // 2. Review pass (separate call on 2.3)
  let review = draft.review || null;
  if (version === '2.3') {
    onStep('Review pass and revised script');
    // A skill can ship a review checklist and hook notes as reference files.
    const refFiles = (s, re) => s.files.filter((f) => /^references\//.test(f) && re.test(path.basename(f)));
    const refText = (re) => scriptSkills.flatMap((s) => refFiles(s, re).map((f) => { try { return `<skill-file skill="${s.id}" path="${f}">\n${readSkillFile(brandId, s.id, f)}\n</skill-file>`; } catch { return ''; } })).join('\n');
    const checklist = refText(/review|checklist/i);
    const hooksRef = refText(/^hooks?\.md$/i);
    const reviewDocs = brandDocPack(brandId, { budget: 30000 });
    review = await completeJson(`${AUTO_MODE}

You are the reviewer. Check this draft with the skill's review checklist and these checks: research check, claims check against the brand docs and hard rules, a line-by-line review, and a realism check. Be honest: a draft always has yellow and red lines. Then APPLY your fixes yourself (auto mode: there is no writer to hand them to) and return the revised script and hooks in the same shape as the draft. Keep what works; change only what your notes call for. Quotes stay word for word.

${briefBlock}

# Brand docs
${reviewDocs.text}

# Review checklist
${checklist || '(none in the skill: use the checks above)'}
${hooksRef}

# The draft
${JSON.stringify({ angle: draft.angle, proof: draft.proof, research: draft.research, change_map: draft.change_map, dials: draft.dials, script: draft.script, hooks: draft.hooks }, null, 1)}

${REVIEW_SCHEMA}`, { model: config.chatModel(), system: 'You are a careful ad editor doing a review pass on a video script.', maxTokens: 40000, effort: 'low' });
  }
  const finalScript = review?.revised?.script?.scenes?.length ? review.revised.script : draft.script;
  const finalHooks = (review?.revised?.hooks?.length ? review.revised.hooks : draft.hooks || []).slice(0, hookCount);

  // 3. Storyboard
  onStep(`Running ${visualSkills.map((s) => s.name).join(' + ') || 'the shot planner'}: cast, places, voices, clip prompts`);
  const kitLines = kit.map((a) => `- ${a.id} [${a.meta?.kit_kind || a.role}] ${a.title || ''}${a.meta?.description ? `: ${a.meta.description}` : ''}`).join('\n');
  const board = await completeJson(`${AUTO_MODE}

${briefBlock}

# Visual skill${visualPacks.length > 1 ? 's' : ''}
${visualPacks.map((p) => p.text).join('\n\n') || SHOT_RULES}

# Kit assets you may reuse (people, locations, props, products) by id
${kitLines || '(none)'}

# The approved script (never change its lines; you choose pictures, voices and timing)
${JSON.stringify({ script: finalScript, hooks: finalHooks }, null, 1)}

# Your task
Run the visual skill end to end in auto mode: play the script back to yourself, lock every character (face, age, build, hair, full outfit per scene; a character sheet prompt each), one location plate per setting, the exact-size product description, one voice profile per speaking character, then the scene plan and one full clip prompt per clip, following the skill's prompt structure part by part (style, camera, dialogue rule, references, wardrobe, voices, SHOT list with the exact lines, sound, guards). Each clip is ${m.min} to ${m.max} seconds (the model's limit), so split longer scenes into several clips that each stand alone and repeat the wardrobe and voice text. References in a clip are the character sheets of the people in it, its location plate and the product photo (attached automatically when shows_product is true); refer to them in the prompt as the person's sheet, the location plate and the product photo. No subtitles, no music in any clip.
Write ${finalHooks.length} hook clip groups in hook_shots, in the same order as the hooks.
${BOARD_SCHEMA}`, { model: config.chatModel(), system: 'You are a senior video director who storyboards drama and creator-style ads for AI video models.', maxTokens: 48000, effort: 'low' });

  const plan = buildSkillPlan({ draft, review, finalScript, finalHooks, board, kit, model, voices, decisions });
  return finish(plan, { brandId, brand, product, opts, format, styles, era, modifiers, version, decisions, skills: [...new Map([...scriptSkills, ...visualSkills].map((s) => [s.id, s])).values()], packs: [...scriptPacks, ...visualPacks], docs: docs.loaded });
}

function toShot(s, i, { kit, model, charMap, locMap }) {
  const names = (s.characters || []).filter((n) => charMap.has(n));
  const kitRefs = [
    ...names.map((n) => charMap.get(n).kit_asset_id).filter((x) => x && kit.some((k) => k.id === x)),
    ...(s.location && locMap.get(s.location)?.kit_asset_id && kit.some((k) => k.id === locMap.get(s.location).kit_asset_id) ? [locMap.get(s.location).kit_asset_id] : []),
  ];
  return {
    n: i + 1, duration: clampDuration(model, s.duration), description: s.description || s.beat || '', prompt: s.prompt || s.description || '',
    kit_refs: [...new Set(kitRefs)], shows_product: !!s.shows_product, on_screen_text: s.on_screen_text || null,
    characters: names, location: s.location || null, scene: Number(s.scene) || null, beat: s.beat || null,
    lines: (s.lines || []).filter((l) => l?.line).map((l) => ({ speaker: String(l.speaker || ''), line: String(l.line) })),
    status: 'planned',
  };
}

function buildSkillPlan({ draft, review, finalScript, finalHooks, board, kit, model, voices }) {
  const characters = (board.characters || []).map((c) => ({ name: String(c.name || ''), sheet_prompt: c.sheet_prompt || '', wardrobe: c.wardrobe || '', voice_profile: c.voice_profile || '', kit_asset_id: kit.some((k) => k.id === c.kit_asset_id) ? c.kit_asset_id : null, asset_id: null })).filter((c) => c.name);
  const locations = (board.locations || []).map((l) => ({ name: String(l.name || ''), plate_prompt: l.plate_prompt || '', kit_asset_id: kit.some((k) => k.id === l.kit_asset_id) ? l.kit_asset_id : null, asset_id: null })).filter((l) => l.name);
  const charMap = new Map(characters.map((c) => [c.name, c]));
  const locMap = new Map(locations.map((l) => [l.name, l]));
  const ctx = { kit, model, charMap, locMap };
  const hookShots = (board.hook_shots || []).map((g) => (Array.isArray(g) ? g : [g]).filter(Boolean));
  const body = (board.shots || []).filter(Boolean);
  const main = [...(hookShots[0] || []), ...body].map((s, i) => toShot(s, i, ctx));
  const native = board.audio !== 'voiceover';
  const script = native
    ? main.flatMap((s) => s.lines.map((l) => ({ shot: s.n, line: `${l.speaker ? `${l.speaker}: ` : ''}${l.line}` })))
    : (board.voiceover || []).map((l) => ({ shot: Number(l.shot) || null, line: String(l.line || '') })).filter((l) => l.line);
  const hooks = finalHooks.map((h, i) => ({
    n: i + 1, opener: h.opener || '', visual: h.visual || '', lines: (h.lines || []).filter((l) => l?.line), on_screen_text: h.on_screen_text || null, source: h.source || '',
    shots: i === 0 ? null : (hookShots[i] || []).map((s, k) => toShot(s, k, ctx)),
  }));
  const chosen = Number.isInteger(draft.chosen) ? draft.chosen : 0;
  const stories = (draft.stories || []).slice(0, 3).map((s, i) => ({ title: s.title || `Story ${i + 1}`, logline: s.logline || '', beats: s.beats || [], realism: s.realism || '', chosen: i === chosen }));
  return {
    title: board.title || finalScript?.title || 'Director video', summary: board.summary || '',
    script, voice: { voice_id: voices[0]?.id, direction: native ? '' : (board.voice_direction || '') },
    native_dialogue: native,
    shots: main, captions: true, hooks, hook_shot_count: (hookShots[0] || []).length,
    storyboard: { characters, locations, product_description: board.product_description || '', pace_check: board.pace_check || [], edit_notes: board.edit_notes || [] },
    strategy: {
      research: draft.research || null, angle: draft.angle || null, proof: draft.proof || [], dials: draft.dials || null,
      reference_ad: draft.reference_ad || null, change_map: draft.change_map || null,
      stories, chosen_why: draft.chosen_why || '',
      draft: { script: draft.script || null, hooks: draft.hooks || [] },
      review: review ? { scorecard: review.scorecard || [], fixes: review.fixes || [], dial_check: review.dial_check || '', compliance_flags: review.compliance_flags || [], changes: review.changes || [] } : null,
      research_check: review?.research_check || [], realism_check: review?.realism_check || [],
      revised: { script: finalScript, hooks: finalHooks },
    },
  };
}

/** Shared tail: metadata, dash stripping, quote verification and copy checks. */
function finish(plan, { brandId, brand, product, opts, format, styles, era, modifiers, version, decisions, skills, packs = [], docs }) {
  plan = stripDashes(plan);
  plan.mode = skills.length ? 'skills' : 'classic';
  plan.version = version;
  plan.options = { format: format.label, format_key: format.key, styles, era, modifiers: { ...modifiers }, language: modifiers.language };
  plan.decisions = stripDashes(decisions);
  plan.skills = skills.map((s, i) => ({ id: s.id, name: s.name, source: s.source, role: skillRole(s), files: packs[i]?.loaded || [] }));
  plan.brand_docs = docs;
  // Hooks for simple plans, when the extras asked for them.
  plan.hooks ||= [];

  // Quote verification.
  const products = [product, ...(opts.products || [])].filter(Boolean);
  if (plan.strategy?.proof?.length) {
    const corpus = proofCorpus(brandId, products);
    plan.strategy.proof = plan.strategy.proof.map((q) => { const src = verifyQuote(q.quote, corpus); return { ...q, verified: !!src, found_in: src || null }; });
  }
  // Copy checks.
  const verified = (plan.strategy?.proof || []).filter((q) => q.verified).map((q) => q.quote);
  const lines = [
    ...(plan.shots || []).flatMap((s) => (s.lines?.length ? s.lines.map((l) => ({ where: `Shot ${s.n}`, line: l.line })) : [])),
    ...(plan.shots || []).filter((s) => s.on_screen_text).map((s) => ({ where: `Shot ${s.n} text`, line: s.on_screen_text })),
    ...(plan.native_dialogue ? [] : (plan.script || []).map((l) => ({ where: `VO shot ${l.shot || '?'}`, line: l.line }))),
  ];
  plan.flags = lintCopy({ hooks: plan.hooks, lines, productNames: products.map((p) => p.name), brandName: brand?.name || '', verifiedQuotes: verified });
  return plan;
}
