// Page builder pipeline: Loopy writes the copy plan, Builder writes the single-file HTML, Checker
// reviews it against the rules and patches it. Also: funnels, edits, versions and the shared page
// row helpers used by routes/pages.js and the build_page agent tool.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chat, completeJson, parseJsonLoose, requireAi } from './llm.js';
import { config } from './env.js';
import { db, id, now, insert, update, row, rows } from './db.js';
import { bus } from './bus.js';
import { getAsset, absPath, saveAssetFromFile } from './storage.js';
import { shopifyProduct, htmlToText } from './web.js';
import { getBrand, getProduct, brandProducts, productBlock } from '../agent/context.js';
import { getTemplate, getFunnel, kindLabel, KINDS } from './pages-templates.js';
import { readSource } from './pages-cloner.js';

const pexec = promisify(execFile);
const PAGE_JSON = ['spec', 'progress'];

// ------------------------------------------------------------------ rows

export function getPage(pid) {
  return row(db.prepare('SELECT * FROM pages WHERE id=?').get(pid), PAGE_JSON);
}
/** Page without its HTML (lists, events). */
export function pageSummary(p) {
  if (!p) return p;
  const { html, ...rest } = p;
  return { ...rest, kind_label: kindLabel(p.kind), has_html: !!html };
}
export function funnelOf(fid) {
  if (!fid) return null;
  const f = row(db.prepare('SELECT * FROM funnels WHERE id=?').get(fid), ['steps']);
  if (!f) return null;
  const pages = db.prepare('SELECT id, title, kind, slug, status, step FROM pages WHERE funnel_id=? ORDER BY step').all(fid).map((p) => ({ ...p, kind_label: kindLabel(p.kind) }));
  return { ...f, pages };
}

function emitPage(pid, extra = {}) {
  const p = getPage(pid);
  if (!p) return;
  bus.emit('page', { ...pageSummary(p), ...extra });
}

export function saveVersion(pid, html, note) {
  const v = { id: id('pv_'), page_id: pid, html, note: note || null, created_at: now() };
  insert('page_versions', v);
  return v;
}

const slugify = (s) => String(s || 'page').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'page';
export function uniqueSlug(base) {
  const b = slugify(base);
  for (let i = 0; i < 20; i++) {
    const s = `${b}-${Math.random().toString(36).slice(2, 6)}`;
    if (!db.prepare('SELECT 1 FROM pages WHERE slug=?').get(s)) return s;
  }
  return `${b}-${Date.now().toString(36)}`;
}

// ------------------------------------------------------------------ progress

const STEP_DEFS = {
  read: { role: 'Loopy', label: 'Reading the page you want to clone' },
  plan: { role: 'Loopy', label: 'Writing the copy plan from your product facts and reviews' },
  build: { role: 'Builder', label: 'Building the page' },
  check: { role: 'Checker', label: 'Checking claims, dashes, CTAs and mobile layout' },
};
function initialProgress(clone) {
  return { busy: 'building', steps: (clone ? ['read', 'plan', 'build', 'check'] : ['plan', 'build', 'check']).map((k) => ({ key: k, ...STEP_DEFS[k], status: 'waiting', detail: '' })) };
}
function setStep(pid, key, patch, extra) {
  const p = getPage(pid);
  if (!p) return;
  const prog = p.progress || { steps: [] };
  const s = prog.steps.find((x) => x.key === key);
  if (s) Object.assign(s, patch);
  update('pages', pid, { progress: prog, updated_at: now() });
  emitPage(pid, extra);
}
function setBusy(pid, busy, detail) {
  const p = getPage(pid);
  if (!p) return;
  const prog = p.progress || { steps: [] };
  prog.busy = busy;
  if (detail !== undefined) prog.detail = detail;
  update('pages', pid, { progress: prog, updated_at: now() });
  emitPage(pid);
}

// ------------------------------------------------------------------ inputs

/**
 * A web-sized copy (max 1400 px) of a big image so pages stay fast. Cached as an asset with
 * role 'page' and parent_id = the original.
 */
async function webImage(a) {
  if (!a || !a.width || a.width <= 1400) return a;
  const cached = db.prepare("SELECT id FROM assets WHERE parent_id=? AND role='page' AND title LIKE 'Web size%' LIMIT 1").get(a.id);
  if (cached) return getAsset(cached.id);
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lb-web-')), a.mime === 'image/jpeg' ? 'x.jpg' : 'x.png');
  try {
    await pexec('ffmpeg', ['-v', 'error', '-y', '-i', absPath(a.path), '-vf', 'scale=1400:-2', '-frames:v', '1', ...(out.endsWith('.jpg') ? ['-q:v', '3'] : ['-compression_level', '9']), out], { timeout: 60000 });
    return await saveAssetFromFile(out, { brand_id: a.brand_id, product_id: a.product_id, role: 'page', parent_id: a.id, title: `Web size: ${a.title || a.id}` });
  } catch { return a; } finally { fs.rmSync(path.dirname(out), { recursive: true, force: true }); }
}

/** Product images available to the page: hero first, then other product photos, then references. */
async function productImages(product, referenceIds = []) {
  const src = [];
  const seen = new Set();
  const add = (a, label) => { if (a && a.kind === 'image' && !seen.has(a.id)) { seen.add(a.id); src.push([a, label]); } };
  if (product?.hero_asset_id) add(getAsset(product.hero_asset_id), 'Product hero photo');
  if (product) for (const r of db.prepare("SELECT id FROM assets WHERE product_id=? AND role='product' ORDER BY created_at").all(product.id)) add(getAsset(r.id), 'Product photo');
  for (const rid of referenceIds || []) add(getAsset(rid), 'Photo the user added for this page');
  const list = [];
  for (const [a, label] of src.slice(0, 10)) {
    const w = await webImage(a);
    list.push({ id: w.id, url: w.url, path: w.path, width: w.width, height: w.height, label });
  }
  return list;
}

/** A template's HTML as a design reference: big inline SVG illustrations (sample product drawings) are cut to a
 * placeholder so the prompt carries the layout and CSS, not kilobytes of path data. */
export function designReference(html) {
  return html.replace(/<svg\b([^>]*)>[\s\S]*?<\/svg>/g, (m, attrs) => (m.length > 600 ? `<svg${attrs}><!-- sample illustration --></svg>` : m));
}

/** Text of .html/.txt/.md files the user attached to the build. */
function referenceDocs(ids = []) {
  const out = [];
  for (const rid of ids) {
    const a = getAsset(rid);
    if (!a || a.kind !== 'file' || !/\.(html?|txt|md)$/i.test(a.path)) continue;
    try {
      const raw = fs.readFileSync(absPath(a.path), 'utf8');
      out.push(`File "${a.title || a.path}":\n${/\.html?$/i.test(a.path) ? htmlToText(raw, 8000) : raw.slice(0, 8000)}`);
    } catch { /* unreadable */ }
  }
  return out;
}

/** Small PNG data URL of an image asset for vision input (keeps transparency). */
async function smallDataUrl(asset, w = 640) {
  const src = absPath(asset.path || asset.url.replace(/^\/media\//, ''));
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lb-img-')), 'x.png');
  try {
    // Flatten transparency onto white: vision models read transparent pixels as black.
    await pexec('ffmpeg', ['-v', 'error', '-y', '-i', src, '-filter_complex', `[0:v]scale='min(${w},iw)':-2,format=rgba[fg];[fg]split[a][b];[a]drawbox=c=white:t=fill[bg];[bg][b]overlay=format=auto,format=rgb24[out]`, '-map', '[out]', '-frames:v', '1', out], { timeout: 30000 });
    return `data:image/png;base64,${fs.readFileSync(out).toString('base64')}`;
  } catch { return null; } finally { fs.rmSync(path.dirname(out), { recursive: true, force: true }); }
}

/** Short descriptions of each image so the Builder can place them well. */
async function describeImages(imgs) {
  for (const im of imgs) {
    try {
      const { stdout } = await pexec('ffprobe', ['-v', 'error', '-show_entries', 'stream=pix_fmt', '-of', 'csv=p=0', absPath(im.path)]);
      im.alpha = /a/.test(stdout.trim().replace('gray', 'g'));
    } catch { /* unknown */ }
  }
  const urls = (await Promise.all(imgs.map((a) => smallDataUrl(a, 512)))).filter(Boolean);
  if (!urls.length) return imgs;
  try {
    const j = await completeJson(`Describe each image (in order) for a landing page designer in one line: what it shows, whether the background is transparent (shown to you as plain white)/white/studio/lifestyle scene, and the dominant colours of the product/packaging. Return {"images":[{"i":0,"description":"...","background":"transparent|white|studio|scene","colors":["#hex"]}]}`, { images: urls, model: config.visionModel(), maxTokens: 1500 });
    for (const d of j.images || []) if (imgs[d.i]) Object.assign(imgs[d.i], { description: d.description, background: d.background, colors: d.colors });
  } catch { /* descriptions are optional */ }
  return imgs;
}

/** Where the final CTA goes: a Shopify direct-checkout permalink when we can find a variant, else the product URL. */
async function checkoutHref(product, brand) {
  const url = product?.url || brand?.website || '#';
  if (product?.url) {
    const shop = await shopifyProduct(product.url).catch(() => null);
    const v = shop?.variants?.find((x) => x.available !== false) || shop?.variants?.[0];
    if (v?.id) return { href: `${new URL(product.url).origin}/cart/${v.id}:1`, product_url: product.url, direct: true };
  }
  return { href: url, product_url: url, direct: false };
}

function brandBlock(brand) {
  if (!brand) return '';
  const b = [`Brand: ${brand.name}`];
  if (brand.website) b.push(`Website: ${brand.website}`);
  if (brand.description) b.push(brand.description);
  if (brand.audience) b.push(`Audience: ${brand.audience}`);
  if (brand.voice) b.push(`Voice: ${brand.voice}`);
  if (brand.colors?.length) b.push(`Brand colours: ${brand.colors.join(', ')}`);
  if (brand.logo_url) b.push(`Logo URL: ${brand.logo_url}`);
  if (brand.rules?.length) b.push('Brand rules (always follow):\n' + brand.rules.map((r) => `- ${r}`).join('\n'));
  return b.join('\n');
}

/** Review attributions (name, reported result) when the product data has them. */
function reviewSources(product) {
  const rs = (product?.reviews || []).filter((r) => r.source && !/^(page|product page|import)$/i.test(r.source));
  if (!rs.length) return '';
  return `Review attributions as recorded (credit the quote to exactly this; a result like "lost 20kgs" stays credited to that customer, never stated as what the product does):\n${rs.map((r) => `- "${r.text}" (${r.source})`).join('\n')}`;
}

// ------------------------------------------------------------------ doctrine

const HONESTY = `Honesty rules (never broken):
- Every fact, number, price, ingredient, guarantee, shipping term and claim comes from the product data below. Never invent statistics, study results, review counts, star averages, "as seen in" logos, awards, doctors, experts, customer names, before/after results or testimonials.
- Customer quotes are copied word for word from the reviews on file and credited as "Verified customer" (or the name given in the review). Never edit or merge quotes.
- A result one customer reported stays that customer's words in quotation marks, never restated as what the product does.
- When a section cannot work without proof that is not on file (an expert, a study, a before/after), write a visible placeholder like "[ADD PROOF: ...]" or "[ADD EXPERT: name and credentials]" instead of inventing it. Use placeholders sparingly (at most 3 per page): if a nice-to-have detail is missing (a date, shipping terms, a guarantee, a review count), leave that element out instead of adding a placeholder.
- No fake urgency (countdowns, "only 3 left", "sale ends tonight") unless the product data states a real reason. No discount or bundle prices that are not in the product data; if bundles are useful but unpriced, write "[ADD PRICE]".
- Never assume the customer's gender.`;

const VOICE = `Writing rules:
- Never use em dashes or en dashes. Use commas, full stops, colons or brackets.
- Write like a person, in the customer's own words for the problem (take them from the reviews). No hype words ("revolutionary", "game-changer", "unlock", "elevate", "supercharge", "transform your", "say goodbye"), no "Introducing…", no "honestly".
- Headlines hurt or give hope; never merely inform. Blame a cause or mechanism, never the customer.
- Promise before mechanism; keep the mechanism simple enough to repeat at lunch.
- No staccato runs of very short sentences. No stacked "not X, but Y" negations.
- CTAs invite the reader to try or check something and say what happens next ("Check today's price", "See if it fits your routine", "Try it for 30 days"), never "Buy now" or "Learn more". The product page's add-to-cart button may say "Add to cart".
- Keep every section on one awareness stage.`;

const SANS = `-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif`;
const SERIF = `"Iowan Old Style","Palatino Linotype",Charter,Georgia,"Times New Roman",serif`;

const DESIGN = `Design rules (the bar is a premium DTC brand page built by a top Shopify agency):
- One complete HTML document, everything inline: a single <style> block, optional small vanilla <script>. No external CSS, JS, fonts, icon libraries or images other than the image URLs provided. Font stacks: sans ${SANS}; serif ${SERIF}.
- Mobile first. It must look designed at 390 px wide and at 1280 px: fluid type with clamp(), containers with max-width and 20 px side padding, grids that collapse to one column under 760 px, no fixed widths over 360 px, no horizontal scrolling, tap targets at least 44 px, body text 17 to 20 px.
- Strong typographic hierarchy (one huge headline, clear subheads, comfortable 1.55 to 1.7 line height), generous whitespace on a consistent 8 px rhythm, a restrained palette built from the product packaging and brand colours (one accent colour for CTAs), rounded cards, soft shadows, thin dividers.
- Use the product photos prominently: hero, offer box and at least one more place. A pack shot with a transparent or white background sits on a soft tinted panel or gradient, never stretched; use object-fit:contain, explicit aspect ratios and alt text. Use only the given image URLs, exactly as given.
- Where a lifestyle photo would normally go and none exists, design the space with typography and CSS instead: big numbered steps, tinted quote cards, comparison tables, icon rows drawn as small inline SVG, stat-free badges. Never leave empty grey boxes or broken images, and never use placeholder image services.
- Prefer small inline SVG icons (stroke 1.75, currentColor) over emoji.
- Put a CTA in the hero (or right after the first story beat on articles), after the proof, and in a final offer block. Add a sticky bottom CTA bar on mobile for long pages (hidden on desktop).
- Style any "[ADD ...]" placeholder as a visible dashed amber note so the marketer sees it.
- Include a small footer (brand name, Privacy, Terms). Advertorials, listicles and expert stories carry a small "Advertorial" label at the top.
- Accessible: semantic sections, alt text, sufficient contrast, lang attribute, <meta name="viewport" content="width=device-width,initial-scale=1">, a <title>.`;

// ------------------------------------------------------------------ lint + sanitize

export function cleanHtml(html) {
  let h = String(html || '').trim();
  h = h.replace(/^```(?:html)?\s*/i, '').replace(/\s*```\s*$/i, '');
  const start = h.search(/<!DOCTYPE html|<html/i);
  if (start > 0) h = h.slice(start);
  const end = h.lastIndexOf('</html>');
  if (end > 0) h = h.slice(0, end + 7);
  // Dashes: ranges become hyphens, the rest become commas.
  h = h.replace(/(\d)\s*[–—]\s*(\d)/g, '$1-$2').replace(/\s*—\s*/g, ', ').replace(/\s+–\s+/g, ', ').replace(/–/g, '-');
  h = h.replace(/&mdash;|&#8212;/g, ', ').replace(/&ndash;|&#8211;/g, '-');
  if (!/<meta[^>]+name=["']viewport/i.test(h)) h = h.replace(/<head([^>]*)>/i, '<head$1>\n<meta name="viewport" content="width=device-width,initial-scale=1">');
  if (!/^<!DOCTYPE/i.test(h)) h = '<!DOCTYPE html>\n' + h;
  return h;
}

export function lint(html, { ctaHref, images = [] } = {}) {
  const issues = [];
  const dashes = (html.match(/[—–]/g) || []).length;
  if (dashes) issues.push(`${dashes} em/en dashes`);
  if (!/<meta[^>]+viewport/i.test(html)) issues.push('missing viewport meta');
  if (!/<\/html>\s*$/i.test(html.trim())) issues.push('document is cut off (no closing </html>)');
  const links = [...html.matchAll(/<a\b[^>]*href=["']([^"']*)["']/gi)].map((m) => m[1]);
  const ctas = ctaHref ? links.filter((l) => l === ctaHref).length : links.length;
  if (!ctas) issues.push(`no link points to the CTA target ${ctaHref}`);
  const allowed = new Set(images.map((i) => i.url));
  const srcs = [...html.matchAll(/<img\b[^>]*src=["']([^"']+)["']/gi)].map((m) => m[1]);
  const foreign = srcs.filter((s) => !allowed.has(s) && !s.startsWith('data:'));
  if (foreign.length) issues.push(`images not from the product library: ${[...new Set(foreign)].slice(0, 4).join(', ')}`);
  if (/<link[^>]+rel=["']stylesheet["'][^>]+href=["']https?:/i.test(html) || /<script[^>]+src=["']https?:/i.test(html)) issues.push('external stylesheet or script');
  const placeholders = (html.match(/\[ADD [^\]]*\]/g) || []).length;
  return { issues, ctas, placeholders, images_used: srcs.length };
}

// ------------------------------------------------------------------ LLM steps

const rolePrompt = (who) => ({
  loopy: `You are Loopy, the senior direct-response copywriter and strategist inside Loopy Studio. You plan landing pages that sell with honest, specific, customer-language copy.`,
  builder: `You are Builder, a senior landing page designer and front-end developer. You turn a finished copy plan into a single, beautiful, fast, responsive HTML file.`,
  checker: `You are Checker, the strict reviewer who signs off every landing page before a marketer sees it. You check honesty, the writing rules, CTAs and the mobile layout, and you fix problems with precise edits.`,
}[who]);

async function writePlan({ brand, product, template, kind, prompt, funnelCtx, source, images, ctaHref, refDocs = [], signal, meta }) {
  const kindName = kind === 'clone' ? (source?.analysis?.kind ? kindLabel(source.analysis.kind) : 'landing page') : kindLabel(kind);
  const parts = [
    `Write the complete copy plan for a ${kindName}${product ? ` for ${product.name}` : ''}.`,
    prompt ? `What the marketer asked for:\n${prompt}` : '',
    refDocs.length ? `Files the marketer added (follow their instructions; facts in them about this product may be used):\n${refDocs.join('\n\n')}` : '',
    brandBlock(brand),
    product ? productBlock(product, { full: true }) : 'No product was selected. Use the brand information only and mark missing product facts with [ADD ...] placeholders.',
    reviewSources(product),
    images.length ? `Images available (use their ids in "image"):\n${images.map((im, i) => `- img${i}: ${im.label}${im.description ? `: ${im.description}` : ''}`).join('\n')}` : 'No product images are available.',
    template ? `Section outline of the chosen template (follow its order, adapt where the product needs it):\n${template.outline.map((o, i) => `${i + 1}. ${o}`).join('\n')}` : '',
    funnelCtx ? `Funnel: this page is step ${funnelCtx.index + 1} of ${funnelCtx.total} in "${funnelCtx.name}" (${funnelCtx.chain.join(' → ')}). ${funnelCtx.next ? `Its CTAs send the reader to the next step, the ${funnelCtx.next}, so they should promise what the reader sees next (for example "See the product" or "Check today's price"), not checkout.` : 'Its CTAs go to checkout.'} Keep the angle consistent across steps: ${funnelCtx.angleHint || 'pick one angle and one awareness stage'}.` : `The final CTA goes to ${ctaHref}.`,
    source ? `CLONE MODE. Rebuild the structure and persuasion flow of this reference page for OUR product. Keep its section order, layout patterns and devices. Do not copy its brand, product names, claims, numbers, testimonials or wording; every word and fact must come from our product data.\nReference page analysis: ${JSON.stringify(source.analysis || {}).slice(0, 6000)}\nReference headings (for structure only): ${source.outline.slice(0, 40).join(' | ')}` : '',
    HONESTY,
    VOICE,
    `Return JSON only:
{"title": "short internal page name", "meta_title": "browser title", "awareness": "unaware|problem|solution|product|most aware", "angle": "one sentence", "audience": "who this is for, in plain words",
 "palette": {"accent": "#hex", "ink": "#hex", "background": "#hex", "soft": "#hex", "reason": "taken from packaging/brand colours"},
 "type": "serif|sans pairing note",
 "sections": [{"id": "hero", "purpose": "job in the argument", "layout": "layout idea", "image": "img0|img1|none", "copy": {"eyebrow": "...", "headline": "...", "subhead": "...", "body": ["paragraph", "..."], "bullets": ["..."], "quotes": [{"text": "verbatim review", "by": "Verified customer"}], "cta": "button label", "note": "small print"}}],
 "cta": {"label": "main CTA label", "subtext": "what happens next"},
 "proof_gaps": ["what proof is missing and where a placeholder was used"]}
Write the full final copy for every section (all paragraphs, bullets and labels the page needs, not summaries). Omit copy fields a section does not use.`,
  ].filter(Boolean);
  const { content } = await chat({ model: config.chatModel(), messages: [{ role: 'system', content: rolePrompt('loopy') }, { role: 'user', content: parts.join('\n\n') }], json: true, maxTokens: 9000, signal, meta });
  return parseJsonLoose(content);
}

async function writeHtml({ brand, product, template, plan, images, imageInputs, ctaHref, checkout, funnelCtx, source, kind, signal, meta, onPartial }) {
  const imgList = images.map((im, i) => `- img${i}: ${im.url}${im.width ? ` (${im.width}×${im.height})` : ''}. ${im.label}${im.description ? `. ${im.description}` : ''}${im.alpha ? ' PNG cut-out with a TRANSPARENT background (no backdrop of its own): set it on a designed panel (soft tint, gradient or brand colour) with padding, sized so the product fills most of the panel.' : im.background ? ` Background: ${im.background}.` : ''}`).join('\n');
  const text = [
    `Build the page from this copy plan. Use the copy exactly as written (you may tighten wording for layout but never add claims, numbers or quotes).`,
    `COPY PLAN:\n${JSON.stringify(plan, null, 1)}`,
    images.length ? `IMAGE URLS (use exactly these src values):\n${imgList}` : 'No product images exist. Design without photos (strong typography, CSS shapes, tinted panels).',
    brand?.logo_url ? `Brand logo URL (may be used in the header): ${brand.logo_url}` : `No logo file: set the brand name "${brand?.name || product?.name || ''}" as a clean wordmark in the header.`,
    `CTA TARGET: every primary CTA link must use href="${ctaHref}"${checkout ? ' and carry the attribute data-lb-checkout' : ''}. Secondary in-page jumps (like "#offer") are fine for nav. No other outbound links except Privacy/Terms placeholders (href="#").`,
    funnelCtx ? `This is step ${funnelCtx.index + 1} of ${funnelCtx.total} of the funnel "${funnelCtx.name}". Keep the visual language consistent with the other steps: accent ${plan.palette?.accent || ''}.` : '',
    template ? `DESIGN REFERENCE: the template below shows the structure and visual language for a ${kindLabel(template.kind)}. Match its quality and layout patterns, then improve on it for this product (palette, imagery, rhythm). All its sample content (the product "Arbor", its reviews, prices and terms) is fake and must not appear. Its drawings are placeholders for the real product images.\n\n${designReference(template.html)}` : '',
    source ? `CLONE MODE: the attached screenshots are the reference page (desktop, top to bottom). Recreate its layout pattern, section order, density and persuasion devices closely, with our copy plan, our palette and our product images. Do not reproduce its logo, brand name, photos or exact wording.\nReference analysis: ${JSON.stringify(source.analysis || {}).slice(0, 5000)}` : '',
    kind === 'quiz' ? 'This is a quiz: build a working multi-step quiz with vanilla JS (progress bar, one question per screen, a result screen with the recommendation and CTA). Answer buttons must be <button> elements.' : '',
    DESIGN,
    `No em dashes or en dashes anywhere. Reply with the HTML document only, starting with <!DOCTYPE html>.`,
  ].filter(Boolean).join('\n\n');
  const content = imageInputs.length ? [{ type: 'text', text }, ...imageInputs.map((u) => ({ type: 'image_url', image_url: { url: u } }))] : text;
  const messages = [{ role: 'system', content: rolePrompt('builder') }, { role: 'user', content }];
  let html = '';
  let last = 0;
  const onDelta = (d) => {
    html += d;
    if (onPartial && Date.now() - last > 2500) { last = Date.now(); onPartial(html); }
  };
  await chat({ model: config.chatModel(), messages, maxTokens: 16000, signal, meta, onDelta });
  // The stream can stop mid-document (token limit or a dropped connection): ask for the rest, up to three times.
  for (let i = 0; i < 3 && !isComplete(html); i++) {
    console.warn(`[pages] Builder output incomplete at ${html.length} chars; continuing (${i + 1})`);
    const tail = html.slice(-400);
    const more = (await chat({ model: config.chatModel(), messages: [...messages, { role: 'assistant', content: html }, { role: 'user', content: `Your reply stopped before the end of the document. It ends with:\n---\n${tail}\n---\nWrite ONLY the rest, starting with the very next character after that text, and finish with </html>. No repetition, no commentary, no code fences.` }], maxTokens: 12000, signal, meta })).content.replace(/^```(?:html)?\s*/i, '').replace(/\s*```\s*$/, '');
    if (!more.trim()) continue;
    if (/^\s*<!DOCTYPE html/i.test(more) && isComplete(more)) { html = more; break; }
    // Drop any overlap the model repeated from the end of what we already have.
    let joined = html + more;
    for (let k = Math.min(300, more.length); k >= 20; k--) { if (html.endsWith(more.slice(0, k))) { joined = html + more.slice(k); break; } }
    html = joined;
    onPartial?.(html);
  }
  return html;
}

const isComplete = (h) => /<\/html>\s*(```)?\s*$/i.test(String(h).trim());

function applyEdits(html, edits = []) {
  let out = html, applied = 0, failed = [];
  for (const e of edits) {
    if (!e?.find || typeof e.replace !== 'string') continue;
    const i = out.indexOf(e.find);
    if (i < 0) { failed.push(e.find.slice(0, 80)); continue; }
    out = out.slice(0, i) + e.replace + out.slice(i + e.find.length);
    applied++;
  }
  return { html: out, applied, failed };
}

async function checkHtml({ html, product, brand, plan, prompt, ctaHref, images, signal, meta }) {
  const pre = lint(html, { ctaHref, images });
  const reviewPrompt = `Review this landing page and fix what breaks the rules.

${HONESTY}

${VOICE}

Also check:
- Every primary CTA links to ${ctaHref} and the hero area has a CTA.
- Mobile at 390 px: no fixed widths over 360 px, grids/tables collapse or scroll inside their own box, nothing overflows, text is at least 15 px, buttons are at least 44 px tall, a sticky mobile CTA exists on long pages.
- Images only use these URLs: ${images.map((i) => i.url).join(', ') || '(none)'}; every <img> has alt text and object-fit for pack shots.
- No leftover template sample content (the fake product "Arbor", its reviews or prices).
Automatic lint found: ${pre.issues.join('; ') || 'nothing'}.

Product data (the only allowed source of facts and quotes):
${product ? productBlock(product, { full: true }) : '(no product)'}
${reviewSources(product)}
${brandBlock(brand)}
${prompt ? `The marketer's brief for this page (its audience and angle are allowed; it is not a source of product facts):\n${prompt}` : ''}

Return JSON only:
{"issues": [{"type": "claim|quote|dash|cta|mobile|design|copy|other", "note": "what was wrong"}],
 "edits": [{"find": "an exact substring copied from the HTML (short but unique, 20 to 300 chars)", "replace": "the fixed text"}]}
Fix invented facts by replacing them with the true fact or an [ADD PROOF: ...] placeholder. Keep edits minimal. If the page is clean, return empty arrays.

HTML:
${html}`;
  // An empty or cut reply happens now and then on long inputs: try twice.
  let content = '';
  for (let i = 0; i < 2 && !/[{]/.test(content); i++) {
    content = (await chat({ model: config.chatModel(), messages: [{ role: 'system', content: rolePrompt('checker') }, { role: 'user', content: reviewPrompt }], json: true, maxTokens: 6000, signal, meta })).content;
  }
  let review;
  try { review = parseJsonLoose(content); } catch (e) { console.warn(`[pages] Checker reply was not JSON (${e.message}): ${String(content).slice(0, 200)}`); review = { issues: [{ type: 'other', note: 'Checker reply could not be read; automatic lint only' }], edits: [] }; }
  const res = applyEdits(html, review.edits || []);
  return { html: res.html, issues: review.issues || [], applied: res.applied, failed: res.failed, lint: pre };
}

// ------------------------------------------------------------------ build orchestration

const running = new Map(); // pageId -> AbortController

/**
 * Creates the page row(s) right away (status 'building') and builds them in the background.
 * body: { mode, template, funnel, steps, prompt, product_id, url, reference_ids, kind }
 * Returns { pages, funnel, done } where `done` resolves when every page has finished.
 */
export async function createBuild(brandId, body = {}) {
  const brand = getBrand(brandId);
  const mode = body.mode || (body.url ? 'clone' : body.funnel ? 'template' : body.template ? 'template' : 'scratch');
  let product = body.product_id ? getProduct(body.product_id) : null;
  if (!product && body.product_id !== null) product = brandProducts(brandId)[0] || null;
  if (mode === 'clone' && !body.url) throw Object.assign(new Error('Paste the link to the page you want to clone'), { status: 400 });
  if (mode === 'clone') { try { new URL(body.url); } catch { throw Object.assign(new Error('That link does not look like a URL'), { status: 400 }); } }
  if (mode === 'scratch' && !String(body.prompt || '').trim()) throw Object.assign(new Error('Add a short brief for the page'), { status: 400 });
  await requireAi(); // fail before any page row exists, so no page is left stuck in "building"

  const base = product?.handle || product?.name || brand?.name || 'page';
  const created = [];
  let funnel = null;

  if (body.funnel && mode !== 'clone') {
    const ft = getFunnel(body.funnel);
    if (!ft) throw Object.assign(new Error('Unknown funnel template'), { status: 400 });
    const steps = (ft.id === 'custom' ? body.steps : ft.steps || []).filter((k) => KINDS.some((x) => x.id === k));
    if (!steps.length) throw Object.assign(new Error('Add at least one step to the funnel'), { status: 400 });
    funnel = { id: id('fn_'), brand_id: brandId, product_id: product?.id || null, name: ft.id === 'custom' ? 'My Funnel' : ft.name, template: ft.id, steps, created_at: now() };
    insert('funnels', funnel);
    steps.forEach((k, i) => {
      const p = { id: id('pg_'), brand_id: brandId, product_id: product?.id || null, kind: k, title: `${kindLabel(k)}${product ? ` · ${product.name}` : ''}`, slug: uniqueSlug(`${base}-${k}`), html: null, spec: { mode: 'template', reference_ids: body.reference_ids || [] }, status: 'building', source_url: null, funnel_id: funnel.id, step: i, template: getTemplate(k)?.id || null, prompt: body.prompt || null, progress: initialProgress(false), created_at: now(), updated_at: now() };
      insert('pages', p);
      created.push(p);
    });
  } else {
    const template = mode === 'template' ? getTemplate(body.template || body.kind) : null;
    if (mode === 'template' && !template) throw Object.assign(new Error('Pick a template'), { status: 400 });
    const kind = template?.kind || (mode === 'clone' ? 'clone' : (KINDS.some((k) => k.id === body.kind) ? body.kind : 'custom'));
    const p = { id: id('pg_'), brand_id: brandId, product_id: product?.id || null, kind, title: mode === 'clone' ? `Clone of ${new URL(body.url).hostname.replace(/^www\./, '')}` : `${kindLabel(kind)}${product ? ` · ${product.name}` : ''}`, slug: uniqueSlug(`${base}-${kind}`), html: null, spec: { mode, reference_ids: body.reference_ids || [] }, status: 'building', source_url: mode === 'clone' ? body.url : null, funnel_id: null, step: null, template: template?.id || null, prompt: body.prompt || null, progress: initialProgress(mode === 'clone'), created_at: now(), updated_at: now() };
    insert('pages', p);
    created.push(p);
  }
  for (const p of created) emitPage(p.id);

  const checkout = await checkoutHref(product, brand);
  const done = Promise.all(created.map((p, i) => {
    const next = created[i + 1];
    const funnelCtx = funnel ? { index: i, total: created.length, name: funnel.name, chain: [...funnel.steps.map(kindLabel), 'Checkout'], next: next ? kindLabel(next.kind) : null, angleHint: body.prompt || null } : null;
    return runBuild(p.id, { brand, product, mode, url: body.url, prompt: body.prompt, referenceIds: body.reference_ids || [], funnelCtx, ctaHref: next ? `/p/${next.slug}` : checkout.href, checkout: !next });
  }));
  return { pages: created.map((p) => pageSummary(getPage(p.id))), funnel: funnel ? funnelOf(funnel.id) : null, done };
}

async function runBuild(pid, { brand, product, mode, url, prompt, referenceIds, funnelCtx, ctaHref, checkout }) {
  const ctrl = new AbortController();
  running.set(pid, ctrl);
  const meta = { brandId: brand?.id };
  const signal = ctrl.signal;
  let page = getPage(pid);
  const template = page.template ? getTemplate(page.template) : null;
  let stepKey = 'plan';
  try {
    let source = null;
    if (mode === 'clone') {
      stepKey = 'read';
      setStep(pid, 'read', { status: 'running', detail: url });
      source = await readSource(url, { brandId: brand?.id, progress: (t) => setStep(pid, 'read', { detail: t }) });
      const sections = source.analysis?.sections?.length || 0;
      update('pages', pid, { spec: { ...(page.spec || {}), source: { url: source.url, title: source.title, analysis: source.analysis, desktop_asset_id: source.desktop_asset?.id, mobile_asset_id: source.mobile_asset?.id } } });
      if (source.analysis?.kind && KINDS.some((k) => k.id === source.analysis.kind)) update('pages', pid, { kind: source.analysis.kind });
      setStep(pid, 'read', { status: 'done', detail: `${source.title || source.site}: ${sections} sections mapped${source.analysis?.summary ? `. ${source.analysis.summary}` : ''}` });
    }

    stepKey = 'plan';
    setStep(pid, 'plan', { status: 'running', detail: product ? `Reading ${product.name}: ${product.facts?.length || 0} facts, ${product.reviews?.length || 0} reviews` : 'No product selected' });
    const images = await describeImages(await productImages(product, referenceIds));
    page = getPage(pid);
    const kind = page.kind;
    const plan = await writePlan({ brand, product, template, kind, prompt, funnelCtx, source, images, ctaHref, refDocs: referenceDocs(referenceIds), signal, meta });
    const gaps = (plan.proof_gaps || []).length;
    update('pages', pid, { title: plan.title || page.title, spec: { ...(getPage(pid).spec || {}), plan } });
    setStep(pid, 'plan', { status: 'done', detail: `${plan.sections?.length || 0} sections. Angle: ${String(plan.angle || 'n/a').replace(/\.$/, '')}${gaps ? `. ${gaps} proof gap${gaps > 1 ? 's' : ''} marked [ADD PROOF]` : ''}` });

    stepKey = 'build';
    setStep(pid, 'build', { status: 'running', detail: 'Writing the HTML' });
    const heroInputs = (await Promise.all(images.slice(0, 2).map((a) => smallDataUrl(a, 640)))).filter(Boolean);
    const imageInputs = [...(source?.tiles || []).slice(0, 4), ...heroInputs];
    let html = await writeHtml({ brand, product, template, plan, images, imageInputs, ctaHref, checkout, funnelCtx, source, kind, signal, meta, onPartial: (partial) => {
      emitPage(pid, { partial_html: partial });
      setStep(pid, 'build', { detail: `Writing the HTML (${Math.round(partial.length / 1024)} KB)` });
    } });
    html = cleanHtml(html);
    update('pages', pid, { html });
    setStep(pid, 'build', { status: 'done', detail: `${Math.round(html.length / 1024)} KB, ${lint(html, { ctaHref, images }).images_used} images` });

    stepKey = 'check';
    setStep(pid, 'check', { status: 'running', detail: 'Reviewing every claim against the product facts' });
    const checked = await checkHtml({ html, product, brand, plan, prompt, ctaHref, images, signal, meta });
    html = cleanHtml(checked.html);
    const post = lint(html, { ctaHref, images });
    const notes = checked.issues.map((i) => i.note).filter(Boolean);
    setStep(pid, 'check', { status: 'done', detail: `${checked.applied} fix${checked.applied === 1 ? '' : 'es'} applied${notes.length ? `: ${notes.slice(0, 4).join('; ')}` : ''}${post.placeholders ? `. ${post.placeholders} [ADD ...] placeholder${post.placeholders > 1 ? 's' : ''} to fill` : ''}${post.issues.length ? `. Still open: ${post.issues.join('; ')}` : ''}`, issues: checked.issues });
    const prog = getPage(pid).progress;
    prog.busy = null;
    update('pages', pid, { html, status: 'draft', error: null, progress: prog, updated_at: now() });
    saveVersion(pid, html, 'Built by Builder, checked by Checker');
    emitPage(pid);
    bus.emit('notify', { message: `Page ready: ${getPage(pid).title}`, level: 'info', type: 'page', id: pid });
  } catch (e) {
    const msg = signal.aborted ? 'Stopped' : String(e.message || e).slice(0, 500);
    setStep(pid, stepKey, { status: 'error', detail: msg });
    const prog = getPage(pid)?.progress;
    if (prog) prog.busy = null;
    const cur = getPage(pid);
    update('pages', pid, { status: cur?.html ? 'draft' : 'failed', error: msg, progress: prog, updated_at: now() });
    emitPage(pid);
  } finally {
    running.delete(pid);
  }
}

export function stopBuild(pid) { running.get(pid)?.abort(); }

/** After a restart no build is running: pages left in "building" become drafts (if they have HTML) or failed. */
export function recoverPages() {
  const at = now();
  for (const p of rows(db.prepare("SELECT id, html, progress FROM pages WHERE status='building'").all(), ['progress'])) {
    const prog = p.progress && typeof p.progress === 'object' ? p.progress : { steps: [] };
    prog.busy = null;
    for (const st of prog.steps || []) if (st.status === 'running') st.status = 'error';
    update('pages', p.id, { status: p.html ? 'draft' : 'failed', error: 'Interrupted by a server restart', progress: prog, updated_at: at });
  }
}

// ------------------------------------------------------------------ edits

/**
 * Edits a page's HTML from an instruction. The model answers with SEARCH/REPLACE blocks for small
 * changes or a full document for larger ones; either way a full new version is stored.
 */
export async function editPage(pid, { instruction, selection, brandId } = {}) {
  const page = getPage(pid);
  if (!page?.html) throw Object.assign(new Error('This page has no HTML yet'), { status: 400 });
  if (running.has(pid)) throw Object.assign(new Error('This page is still being worked on'), { status: 409 });
  const ctrl = new AbortController();
  running.set(pid, ctrl);
  setBusy(pid, 'editing', instruction);
  const product = page.product_id ? getProduct(page.product_id) : null;
  const brand = getBrand(page.brand_id || brandId);
  const meta = { brandId: brand?.id };
  try {
    const prompt = `Change this landing page as the marketer asks.

Instruction: ${instruction}
${selection ? `\nThe marketer selected this element (apply the change here):\n${String(selection).slice(0, 4000)}\n` : ''}
${HONESTY}
No em dashes or en dashes. Keep the page responsive and keep everything else unchanged.
If the instruction asks for a fact, number, review or expert that is not in the product data, insert an [ADD PROOF: ...] placeholder instead of inventing it.

Product data:
${product ? productBlock(product, { full: true }) : '(no product)'}

Answer format:
- For targeted changes, reply ONLY with one or more blocks exactly like:
<<<<<<< SEARCH
(exact lines copied from the current HTML)
=======
(replacement)
>>>>>>> REPLACE
- For a redesign or changes across most of the page, reply ONLY with the full new HTML document starting with <!DOCTYPE html>.

Current HTML:
${page.html}`;
    const { content } = await chat({ model: config.chatModel(), messages: [{ role: 'system', content: rolePrompt('builder') }, { role: 'user', content: prompt }], maxTokens: 16000, signal: ctrl.signal, meta });
    let html = null;
    const blocks = [...content.matchAll(/<<<<<<< SEARCH\n([\s\S]*?)\n=======\n([\s\S]*?)\n>>>>>>> REPLACE/g)].map((m) => ({ find: m[1], replace: m[2] }));
    if (blocks.length) {
      const r = applyEdits(page.html, blocks);
      if (r.applied && !r.failed.length) html = r.html;
      else if (r.applied) html = r.html; // partial success is still progress; failed blocks are reported
      if (!r.applied) throw new Error('The edit did not match the page. Try describing the change differently.');
    } else if (/<!DOCTYPE html|<html/i.test(content)) {
      html = content;
    } else throw new Error('The editor did not return a change');
    html = cleanHtml(html);
    update('pages', pid, { html, updated_at: now() });
    const v = saveVersion(pid, html, `Edit: ${String(instruction).slice(0, 140)}`);
    return { page: getPage(pid), version: v };
  } finally {
    running.delete(pid);
    setBusy(pid, null, '');
  }
}

export const isBusy = (pid) => running.has(pid);
