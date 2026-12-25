// A static ad from a picture that already exists: the picture carries the idea, the app sets the type and stands the
// real pack in it. Nothing is rendered by an image model, so it costs nothing and every word and label is exact.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { id } from './db.js';
import { HttpError } from './http.js';
import { requireChrome } from './chrome.js';
import { getAsset, assetFile, saveAssetFromFile } from './storage.js';
import { getProduct } from '../agent/context.js';

const pexec = promisify(execFile);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const SIZES = { '9:16': [1152, 2048], '1:1': [2048, 2048], '4:5': [1638, 2048] };

/** The pack photo without the empty space around it. Falls back to the photo as it is. */
async function trimmed(file, out) {
  try {
    const { stderr } = await pexec('ffmpeg', ['-hide_banner', '-i', file, '-vf', 'alphaextract,bbox=min_val=20', '-frames:v', '1', '-f', 'null', '-']);
    const m = /crop=(\d+:\d+:\d+:\d+)/.exec(stderr);
    if (!m) return file;
    await pexec('ffmpeg', ['-y', '-v', 'error', '-i', file, '-vf', `crop=${m[1]},scale='min(1200,iw)':-2`, '-frames:v', '1', out]);
    return out;
  } catch { return file; }
}

/** Marks the emphasised words of a line. */
export function markWords(line, words = []) {
  let out = esc(line);
  for (const w of words.filter(Boolean)) out = out.replace(esc(w), `<em>${esc(w)}</em>`);
  return out;
}

/**
 * The page. The type sits on a shaded band at the foot (or the top) of the picture, the pack stands beside it.
 * Sizes are shares of the width, so every ratio keeps the same look.
 */
export function adPage({ picture, pack, headline, emphasis = [], quote = false, subhead = '', facts = [], footer = '', ratio = '9:16', band = 'bottom', focus = '50% 0%', lift = 0.05, zoom = 1, accent = '#ffb648', shade = '#120c08' }) {
  const [w, h] = SIZES[ratio] || SIZES['9:16'];
  const u = w / 100, top = band === 'top';
  // Two lines across the full width, up to a size that still leaves the picture its space.
  const size = Math.max(7.2, Math.min(11.5, 160 / Math.max(14, headline.length / 2 + 2)));
  return `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:${w}px;height:${h}px;overflow:hidden;position:relative;font-family:"Avenir Next","Helvetica Neue",Inter,Arial,sans-serif;color:#fff;background:${shade}}
.pic{position:absolute;left:0;right:0;height:100%;top:${top ? 0 : -lift * 100}%;background:url("${picture}") ${focus}/cover no-repeat;transform:scale(${zoom});transform-origin:${focus}}
.shade{position:absolute;inset:0;background:linear-gradient(to ${top ? 'top' : 'bottom'},transparent 40%,${shade}8c 54%,${shade}ec 63%,${shade} 74%)}
.band{position:absolute;left:${6 * u}px;right:${6 * u}px;${top ? `top:${6 * u}px` : `bottom:${7.5 * u}px`}}
h1{font-weight:800;font-size:${size * u}px;line-height:1.02;letter-spacing:-.024em;text-wrap:balance}
em{font-style:normal;color:${accent}}
.row{display:flex;align-items:center;gap:${4 * u}px;margin-top:${3.4 * u}px}
.say{flex:1;min-width:0}
p{font-weight:600;font-size:${3.9 * u}px;line-height:1.3;text-wrap:pretty}
ul{list-style:none;padding:0;margin-top:${3 * u}px;border-top:${0.3 * u}px solid #ffffff40}
li{padding:${1.5 * u}px 0;border-bottom:${0.3 * u}px solid #ffffff40;font-weight:800;font-size:${4.7 * u}px}
small{display:block;margin-top:${2.6 * u}px;font-weight:600;font-size:${3.4 * u}px;color:#ffffffd8}
img{width:${34 * u}px;flex:none;filter:drop-shadow(0 ${1.4 * u}px ${2.4 * u}px #000c) drop-shadow(0 0 ${7 * u}px #ffffff30)}
</style><div class="pic"></div><div class="shade"></div><div class="band"><h1>${quote ? '“' : ''}${markWords(headline, emphasis)}${quote ? '”' : ''}</h1><div class="row"><div class="say">${subhead ? `<p>${esc(subhead)}</p>` : ''}${facts.length ? `<ul>${facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}${footer ? `<small>${esc(footer)}</small>` : ''}</div>${pack ? `<img src="${pack}">` : ''}</div></div>`;
}

/**
 * A poster with no photograph: one word of the headline (a time, a number) fills the width, the pack stands in front
 * of it, and the rest of the headline reads on from it. Returns null when the word is not in the headline.
 */
export function posterPage({ pack, headline, giant, facts = [], footer = '', ratio = '9:16', ground = '#101a33', glow = '#e0752f', accent = '#ffb648', ink = '#ffffff' }) {
  const at = headline.indexOf(giant || '\0');
  if (at < 0) return null;
  const [w, h] = SIZES[ratio] || SIZES['9:16'];
  const u = w / 100, before = headline.slice(0, at).trim(), after = headline.slice(at + giant.length).trim();
  // A first guess at the size; the page then measures the word and sets it to the full width.
  const big = Math.min(50, 92 / (0.75 * giant.length)), tail = /[gjpqy]/.test(giant) ? 0.15 : 0;
  return `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:${w}px;height:${h}px;overflow:hidden;position:relative;font-family:"Avenir Next","Helvetica Neue",Inter,Arial,sans-serif;color:${ink};background:radial-gradient(circle at 68% 72%,${glow} 0,${glow}66 24%,transparent 58%),${ground}}
.top{position:absolute;left:${6 * u}px;right:${6 * u}px;top:${8 * u}px}
h1{font-weight:800;font-size:${9.6 * u}px;line-height:1.04;letter-spacing:-.024em;text-wrap:balance}
b{display:block;font-weight:900;font-size:${big * u}px;line-height:.86;letter-spacing:-.05em;color:${accent};width:max-content;margin:${before ? 0.03 : 0}em 0 ${0.08 + tail}em -.04em;white-space:nowrap}
.pack{position:absolute;right:${3 * u}px;bottom:${7 * u}px;width:${54 * u}px;filter:drop-shadow(0 ${2 * u}px ${3 * u}px #000a)}
.say{position:absolute;left:${6 * u}px;bottom:${9 * u}px;width:${34 * u}px}
p{font-weight:800;font-size:${5.4 * u}px;line-height:1.14;padding:${2.4 * u}px 0;border-top:${0.35 * u}px solid ${ink}66;text-wrap:balance}
small{display:block;font-weight:600;font-size:${3.6 * u}px;line-height:1.3;padding-top:${2.4 * u}px;border-top:${0.35 * u}px solid ${ink}66}
</style><div class="top"><h1>${esc(before)}<b>${esc(giant)}</b>${esc(after)}</h1></div>${pack ? `<img class="pack" src="${pack}">` : ''}<div class="say">${facts.map((f) => `<p>${esc(f)}</p>`).join('')}${footer ? `<small>${esc(footer)}</small>` : ''}</div><script>const b=document.querySelector('b'),z=parseFloat(getComputedStyle(b).fontSize);b.style.fontSize=Math.min(${52 * u},z*${88 * u}/b.offsetWidth)+'px'</script>`;
}

const colour = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : undefined);

/** Only words the ad already carries, so nothing unchecked gets on the picture. */
export const ownWords = (c) => new Set([c.subhead, c.footer, ...(c.badges || []), ...(c.items || []), ...(c.panels || []).flatMap((p) => [p.label, p.caption])].filter(Boolean));

/** Draws a page with Chrome and saves it as a new version of the ad. `build(dir, pack)` returns the HTML. */
async function renderAd(ad, ratio, meta, build) {
  const [w, h] = SIZES[ratio];
  const heroId = ad.product_id || ad.meta?.product_id ? getProduct(ad.product_id || ad.meta.product_id)?.hero_asset_id : null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-layout-'));
  const page = path.join(dir, 'ad.html'), out = path.join(dir, `${id()}.png`);
  try {
    const pack = heroId ? pathToFileURL(await trimmed(assetFile(heroId), path.join(dir, 'pack.png'))).href : '';
    const html = await build(dir, pack);
    if (!html) throw new HttpError(400, 'That word is not in the headline');
    fs.writeFileSync(page, html);
    await pexec(requireChrome(), ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', `--user-data-dir=${path.join(dir, 'profile')}`, `--window-size=${w},${h}`, '--force-device-scale-factor=1', `--screenshot=${out}`, pathToFileURL(page).href], { timeout: 60000 });
    const { compliance, copy, concept, type, product_id: productId } = ad.meta;
    return await saveAssetFromFile(out, { mime: 'image/png', kind: 'image', brand_id: ad.brand_id, product_id: ad.product_id, project_id: ad.project_id, title: ad.title, parent_id: ad.id, meta: { compliance, copy, concept, type, product_id: productId, made_by: 'layout', ...meta } });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** Sets a finished ad's words as a poster: no photograph, nothing rendered by an image model. Returns the new image. */
export async function adPoster(adId, { ratio = '9:16', giant, facts, footer, ground, glow, accent, ink } = {}) {
  const ad = getAsset(adId), c = ad?.meta?.concept;
  if (!c?.headline) throw new HttpError(404, 'Pick a finished ad with a headline');
  if (!SIZES[ratio]) throw new HttpError(400, 'Pick 9:16, 4:5 or 1:1');
  const own = ownWords(c);
  return renderAd(ad, ratio, {}, (_, pack) => posterPage({
    pack, ratio, headline: c.headline, giant: String(giant || c.emphasis?.[0] || ''),
    facts: (facts === undefined ? c.badges || [] : facts).filter((f) => own.has(f)), footer: footer === undefined || own.has(footer) ? footer ?? c.footer ?? '' : '',
    ground: colour(ground), glow: colour(glow), accent: colour(accent), ink: colour(ink),
  }));
}

/** Sets the words of a finished ad on another picture, or a moment of a clip (`at` seconds), from the same brand. Returns the new image. */
export async function adFromPicture(pictureId, { ad_id: adId, ratio = '9:16', subhead, facts, footer, band, focus, accent, shade, lift, zoom, at = 0 } = {}) {
  const pic = getAsset(pictureId), ad = adId && getAsset(adId);
  if (!pic || !['image', 'video'].includes(pic.kind)) throw new HttpError(404, 'Picture not found');
  const c = ad?.meta?.concept;
  if (!c || ad.brand_id !== pic.brand_id) throw new HttpError(400, 'Pick a finished ad from the same brand to take the words from');
  if (!SIZES[ratio]) throw new HttpError(400, 'Pick 9:16, 4:5 or 1:1');
  const isQuote = !!c.quote?.text, own = ownWords(c);
  const pick = (v, d) => (v === undefined ? d : own.has(v) ? v : '');
  const within = (v, lo, hi) => (Number(v) >= lo && Number(v) <= hi ? Number(v) : undefined);
  return renderAd(ad, ratio, { picture_id: pic.id }, async (dir, pack) => {
    // A moment from a clip works as the picture too: one frame, enlarged, with a little grain so it does not look soft.
    let picture = assetFile(pic.id);
    if (pic.kind === 'video') {
      picture = path.join(dir, 'frame.png');
      await pexec('ffmpeg', ['-y', '-v', 'error', '-ss', String(Math.max(0, Number(at) || 0)), '-i', assetFile(pic.id), '-frames:v', '1', '-vf', `scale=${SIZES[ratio][0]}:-2:flags=lanczos,unsharp=7:7:0.9:5:5:0,noise=alls=5:allf=u`, picture]);
    }
    return adPage({
      picture: pathToFileURL(picture).href, pack, headline: isQuote ? c.quote.text : c.headline, emphasis: c.emphasis || [], quote: isQuote, ratio, band,
      accent: colour(accent), shade: colour(shade), zoom: within(zoom, 1, 2), lift: within(lift, 0, 0.2), focus: /^\d{1,3}% \d{1,3}%$/.test(focus || '') ? focus : undefined,
      subhead: pick(subhead, c.subhead || ''), facts: facts === undefined ? c.badges || [] : facts.filter((f) => own.has(f)), footer: pick(footer, c.footer || ''),
    });
  });
}
