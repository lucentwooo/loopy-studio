// Ad cut: a finished short product ad from one request.
//   1. plan    : one model call writes the script (or a song) and 2 to 5 beats, each with a first-frame
//                picture brief and one motion. Cut-off lines in the request are finished, not dropped.
//   2. frames  : a still first frame per beat, with the real product photo as reference (exact pack).
//   3. clips   : each frame is animated for its beat (a cheap image-to-video model, no on-screen text).
//   4. audio   : a voiceover in a voice that fits the market, or an original song.
//   5. edit    : clips joined, held for an end card on the real product photo with the brand line,
//                audio mixed over the clips' own room sound, captions burned in from the script.
// The parent job costs nothing itself; every paid step is its own job (quoted, capped, logged).
import crypto from 'node:crypto';
import fs from 'node:fs';
import { registerProvider, submitJob, waitForJob, providerFor } from './jobs.js';
import { completeJson } from './llm.js';
import { config } from './env.js';
import { db } from './db.js';
import { HttpError } from './http.js';
import { getAsset, assetFile, saveAssetFromFile } from './storage.js';
import { getProduct, getBrand, productBlock } from '../agent/context.js';
import { SCRIPT_CRAFT } from './copywriting.js';
import { normalizeClip, concatClips, mixVoiceover, probeVideo, ffmpeg, tmpDir, realPackInShot, touchUp } from './video-ffmpeg.js';
import { endCard } from './video-endcard.js';
import { needVideoText } from './video-text.js';
import { transcribeFile, alignToScript } from './video-whisper.js';
import { burnCaptions } from './video-captions.js';
import { stripDashes } from './video-plan.js';
import { VOICES } from '../providers/tts.js';

export const AD_MODEL = 'ad-cut';
export const FRAME_MODEL = 'gpt-image-2.6';
export const CLIP_MODEL = 'grok-imagine-1.5';
export const TTS_MODEL = 'elevenlabs-multilingual-v2';
export const SONG_MODEL = 'suno-v6.1';
export const END_SECONDS = 2.5;
const RES = '720p';
const resOf = (r) => (['480p', '720p'].includes(r) ? r : RES);

const SIZES = { '9:16': [720, 1280], '1:1': [720, 720], '4:5': [720, 900], '16:9': [1280, 720] };
const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const hash = (v) => crypto.createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 12);

/** True when the request asks for a song or jingle rather than a voiceover. */
export const wantsSong = (prompt) => /\b(song|jingle|sing|sung|music video|lyrics|rap)\b/i.test(String(prompt || ''));

/** Target length: an explicit "15-second" / "15s" in the request, else the asked duration, else 15 (20 for songs). */
export function targetSeconds(prompt, asked) {
  const m = /\b(\d{1,2})\s*(?:-|\s)?(?:second|sec|s)\b/i.exec(String(prompt || ''));
  const d = Number(asked) || (m ? Number(m[1]) : 0) || (wantsSong(prompt) ? 20 : 15);
  return Math.max(8, Math.min(30, d));
}

/** Splits the seconds before the end card into beats of 4 to 6 whole seconds. */
export function beatSeconds(total) {
  const body = Math.max(4, Math.round(total - END_SECONDS));
  const n = Math.max(2, Math.min(5, Math.round(body / 5)));
  const base = Math.floor(body / n);
  const out = Array.from({ length: n }, () => base);
  for (let i = 0; i < body - base * n; i++) out[i % n]++;
  return out.map((s) => Math.max(3, Math.min(8, s)));
}

/** Brand research notes, when the brand has finished research. */
async function researchNotes(brandId) {
  try { const m = await import('./brand-research.js'); return m.researchBlock?.(brandId, { cap: 2500 }) || ''; } catch { return ''; }
}

const voiceList = () => VOICES.map((v) => `${v.id}: ${v.name}, ${v.desc}`).join('\n');

function planPrompt({ prompt, brand, product, seconds, song, research }) {
  const beatLen = seconds.reduce((a, b) => a + b, 0);
  const maxWords = Math.round(beatLen * 2.3);
  return `You are planning a short video ad that is made in steps you must write for:
- a still first frame for each beat (an image model; the real product photo is attached when the product is in shot),
- a few seconds of motion from that frame (a video model that cannot render readable words),
- a separate ${song ? 'song' : 'voiceover'} laid over the whole ad,
- an edit that ends on ${END_SECONDS}s of the real product photo with a short brand line.

The request. Follow every explicit instruction in it: timings, shots, actions, product details, tone and the words to say:
"""
${prompt}
"""

Brand: ${brand?.name || 'unknown'}${brand?.website ? ` (${brand.website})` : ''}${brand?.voice ? `. Voice: ${brand.voice}` : ''}
${product ? productBlock(product) : 'No product record: describe the product only from the request.'}
${research ? `\nWhat research found about the brand and its buyers (use it for the angle and the words; never invent beyond it):\n${research}\n` : ''}
Rules
- Read the request first. Keep its beats in order. ${seconds.length} beats of ${seconds.join(', ')} seconds (exactly these lengths, in order) cover the request's timeline before the end card; map its timings onto them.
- When the request quotes a line that stops mid-word or mid-sentence, keep the part that was given word for word and finish it in the same voice. Never leave a fragment. Then carry the voice on over the later beats so the whole ad tells the buyer what the product is and why it fits this moment.
${song
    ? `- Song: write an original short song for this ad. "style": music tags for a song model (genre, a quick tempo, voice, mood; under 120 characters). "lyrics": 6 to 8 short lines that can be sung in about ${Math.max(8, beatLen - 4)} seconds (songs open with a short intro and anything longer is cut). Open on one character in the buyer's real moment, let it get worse in the next line, then a chorus that names the product and says what it does for that character, sung so it sticks, and a last line that shows them after. Never sing the same line twice unless it is the chorus, and never sing a bare number: say what it does for them. Funny, specific, singable, family friendly. No body shaming, no health or weight claims.`
    : `- Voiceover: ${Math.round(beatLen * 1.5)} to ${maxWords} words in all, spoken over the beats (the end card stays quiet or carries the last 2 to 4 words). Plain spoken lines in the market's own spelling and idiom (Australian English for an Australian brand). Say the product name at most twice. Write the words first, as one piece that works with the pictures off, then split it over the beats. When the request gives the opening words, carry on from them: what that moment leads to, what this changes, and a last line that lands it. Follow the script guide below.`}
- Claims: only what the product facts or the request say. The main result the product is sold for may be named, no stronger than the facts put it. No amounts of weight, deadlines, medical claims or remarks about the viewer's body, no superlatives or comparisons (best, number one, better than), no prices or offers unless the request asks. Say the product's name the way the brand writes it.
- Show the product in at least one beat (usually the last) as well as on the end card.
- Beat 1 must earn attention in its first second: something moving or a surprising picture, never an empty establishing shot.
- For each beat write:
  - "frame": one detailed still photograph: subject and what is happening at that instant, setting, light, framing for a vertical phone screen, and the look (phone-shot realism by default, or exactly the style the request names, for example a 3D animated family-film look with original characters). When the product is in shot, write "the product pack from the reference photo", say where it sits, and that it stands upright with its front label facing camera; never describe its shape, colours or packaging yourself (the photo defines them). Physical truth: powders are scooped into a shaker and shaken, never poured as liquid from a pouch; hands have five fingers; one product only.
  - "motion": what moves during the beat: one clear action and one camera move that fit the seconds. No words appearing, no logos appearing, nobody talking to camera.
  - "product_in_frame": true or false.
  - "says": the ${song ? 'lyric' : 'voiceover words'} heard over this beat ("" if none).
- "end_line": 2 to 7 words shown on the end card in the brand's voice: the next step, or a real trial, guarantee or offer from the facts ("Try it for 30 nights"). Not a slogan, and never "tomorrow" or "tonight": an order takes days to arrive.
- "title": 2 to 5 words, sentence case, naming what the ad shows.
- "contents_look": if the product holds something that will be shown (powder, drink, food, cream), its real colour and texture from the flavour or facts, e.g. "chocolate-brown powder that mixes into a brown shake"; else "".
- "product_look": one sentence describing the product as it looks in a plain studio photo (shape, colours, materials, label), taken from the request and facts. Used only when there is no product photo.
${song ? '' : `
${SCRIPT_CRAFT}

- "voice_id": one id from this list that fits the request (accent and tone):\n${voiceList()}\n`}
Return JSON only:
{"title": string, "kind": "${song ? 'song' : 'voiceover'}", ${song ? '"song": {"style": string, "lyrics": string},' : '"voice_id": string, "vo": string,'} "beats": [{"seconds": number, "frame": string, "motion": string, "product_in_frame": boolean, "says": string}], "end_line": string, "contents_look": string, "product_look": string}`;
}

/** The end card line: kept whole up to 8 words (never cut mid-name), else its first sentence. */
export function endLine(t) {
  const line = String(t || '').trim();
  return line.split(/\s+/).length <= 8 ? line : line.split(/(?<=[.!?])\s/)[0].split(/\s+/).slice(0, 8).join(' ');
}

/** Cleans a model plan: exact beat lengths, known voice, no dashes, word cap. */
export function tidyPlan(raw, { seconds, song }) {
  const p = stripDashes(raw || {});
  const beats = (Array.isArray(p.beats) ? p.beats : []).slice(0, seconds.length);
  if (!beats.length) throw new Error('The ad plan came back without beats');
  while (beats.length < seconds.length) beats.push({ ...beats[beats.length - 1], says: '' });
  const out = {
    title: String(p.title || 'Product ad').slice(0, 60),
    kind: song ? 'song' : 'voiceover',
    beats: beats.map((b, i) => ({ n: i + 1, seconds: seconds[i], frame: String(b.frame || ''), motion: String(b.motion || ''), product_in_frame: b.product_in_frame !== false, says: String(b.says || '') })),
    end_line: endLine(p.end_line),
    product_look: String(p.product_look || ''),
    contents_look: String(p.contents_look || ''),
  };
  if (song) {
    out.song = { style: String(p.song?.style || 'upbeat pop, catchy, male vocal').slice(0, 200), lyrics: String(p.song?.lyrics || out.beats.map((b) => b.says).join('\n')).slice(0, 1500) };
  } else {
    out.voice_id = VOICES.some((v) => v.id === p.voice_id) ? p.voice_id : VOICES[0].id;
    const vo = String(p.vo || out.beats.map((b) => b.says).join(' ')).trim();
    const cap = Math.round(seconds.reduce((a, b) => a + b, 0) * 2.6);
    out.vo = words(vo) > cap ? vo.split(/\s+/).slice(0, cap).join(' ').replace(/[,;:]?$/, '.') : vo;
  }
  return out;
}

/** Paid steps for one plan. */
export function estimateAd(plan, { needsProductPhoto = false, resolution = RES } = {}) {
  const est = (kind, model, input) => { try { return Number(providerFor(kind, model).estimate(input, model)) || 0; } catch { return 0; } };
  const frames = plan.beats.length * est('image', FRAME_MODEL, { resolution: '1K' });
  const clips = plan.beats.reduce((a, b) => a + est('video', CLIP_MODEL, { duration: b.seconds, resolution: resOf(resolution) }), 0);
  const audio = plan.kind === 'song' ? est('music', SONG_MODEL, {}) : est('tts', TTS_MODEL, { text: plan.vo });
  const photo = needsProductPhoto ? est('image', FRAME_MODEL, { resolution: '1K' }) : 0;
  const usd = +(frames + clips + audio + photo).toFixed(3);
  return { usd, frames: +frames.toFixed(3), clips: +clips.toFixed(3), audio: +audio.toFixed(3), product_photo: +photo.toFixed(3), seconds: plan.beats.reduce((a, b) => a + b.seconds, 0) + END_SECONDS };
}

/** Quote before planning: the beats for this length, a typical voiceover or a song, a product photo if missing. */
export function quickAdEstimate({ prompt, duration, productId = null, resolution = RES }) {
  const song = wantsSong(prompt);
  const seconds = beatSeconds(targetSeconds(prompt, duration));
  const product = productId ? getProduct(productId) : null;
  const plan = { kind: song ? 'song' : 'voiceover', vo: 'x'.repeat(300), beats: seconds.map((s) => ({ seconds: s })) };
  const e = estimateAd(plan, { resolution, needsProductPhoto: !!product && !(product.hero_asset_id && getAsset(product.hero_asset_id)) });
  return { ...e, duration: e.seconds };
}

const plans = new Map(); // plan_id -> { plan, input, at }

/** Plans an ad (free: one model call). Returns { plan_id, plan, estimate }. */
export async function planAd({ prompt, brandId, productId = null, duration, aspect_ratio = '9:16', resolution = RES }) {
  prompt = String(prompt || '').trim();
  if (!prompt) throw new HttpError(400, 'Describe the ad');
  const product = productId ? getProduct(productId) : null;
  const brand = getBrand(brandId || product?.brand_id);
  const song = wantsSong(prompt);
  const seconds = beatSeconds(targetSeconds(prompt, duration));
  const research = await researchNotes(brand?.id);
  const raw = await completeJson(planPrompt({ prompt, brand, product, seconds, song, research }), { model: config.chatModel(), maxTokens: 6000 });
  const plan = tidyPlan(raw, { seconds, song });
  const needsProductPhoto = !!product && !(product.hero_asset_id && getAsset(product.hero_asset_id));
  const plan_id = `ad_${hash([prompt, productId, plan])}`;
  plans.set(plan_id, { plan, input: { prompt, product_id: productId, aspect_ratio: SIZES[aspect_ratio] ? aspect_ratio : '9:16', resolution: resOf(resolution) }, at: Date.now() });
  for (const [k, v] of plans) if (Date.now() - v.at > 6 * 3600e3) plans.delete(k);
  return { plan_id, plan, estimate: estimateAd(plan, { needsProductPhoto, resolution: resOf(resolution) }) };
}

export const cachedPlan = (planId) => plans.get(planId) || null;

/** Queues the render of a planned ad as one video job (its paid steps run as child jobs). */
export async function submitAd({ plan_id, plan: given, prompt, product_id, aspect_ratio, resolution, brandId, n, source = 'videos' }) {
  const c = plan_id ? cachedPlan(plan_id) : null;
  if (plan_id && !c && !given) throw new HttpError(409, 'That plan has expired. Plan the ad again.');
  const plan = given || c.plan;
  const inp = c?.input || { prompt, product_id: product_id || null, aspect_ratio: aspect_ratio || '9:16', resolution: resOf(resolution) };
  const res = resOf(inp.resolution);
  const product = inp.product_id ? getProduct(inp.product_id) : null;
  const total = plan.beats.reduce((a, b) => a + b.seconds, 0) + END_SECONDS;
  return submitJob({
    kind: 'video', model: AD_MODEL, brand_id: brandId,
    idempotency_key: `adcut:${hash([inp, plan])}`,
    input: {
      prompt: inp.prompt, plan, product_id: product?.id || null, aspect_ratio: inp.aspect_ratio, resolution: res, duration: total,
      title: plan.title, needs_product_photo: !!product && !(product.hero_asset_id && getAsset(product.hero_asset_id)),
      meta: { n, user_prompt: inp.prompt, source, mode: 'ad', duration: total, resolution: res },
    },
  });
}

/** Submits a child job (reusing a finished one with the same key; a failed one is tried again once). */
async function child(parent, key, spec) {
  // A remade shot gets a new key, so only that step runs again; every other step is reused.
  const redo = Number((parent.input?.remake || {})[key]) || 0;
  const k = `ad:${parent.input?.retry_of || parent.id}:${key}${redo ? `:remake${redo}` : ''}`;
  let j = await submitJob({ ...spec, brand_id: parent.brand_id, idempotency_key: k, input: { ...spec.input, meta: { ...(spec.input.meta || {}), part_of: parent.id } } });
  if (j.status === 'failed' || j.status === 'cancelled') j = await submitJob({ ...spec, brand_id: parent.brand_id, idempotency_key: `${k}:again`, input: { ...spec.input, meta: { ...(spec.input.meta || {}), part_of: parent.id } } });
  return j;
}
async function done(j, what) {
  const r = await waitForJob(j.id, 40 * 60 * 1000);
  if (r.status !== 'succeeded') throw new Error(`${what} failed: ${r.error || r.status}`);
  return r.output.asset_ids[0];
}

export function framePrompt(beat, { hasProduct, continuity = false, contents = '' }) {
  const pack = hasProduct && beat.product_in_frame;
  const inside = contents ? ` Anything poured from the product or made with it (powder, drink, food) looks like the real thing: ${contents}. No other brands, tubs or containers of product in the picture.` : '';
  return `${beat.frame}

One vertical picture for a phone screen.${pack ? ' The product must match the attached product photo exactly: same pack shape, colours, logo and label text, upright, label readable. Only this one product, once.' : ''}${inside}${continuity ? ` The ${pack ? 'last' : ''} attached picture is an earlier shot of this same ad: keep the same people (faces, hair, build, clothes), the same visual style and rendering, and the same setting where the scene continues. Do not copy its framing.` : ''} No added captions, titles, logos or watermarks anywhere in the picture.`.replace('The  attached', 'The attached');
}

export function motionPrompt(beat, { hasProduct }) {
  return `${beat.motion} Start exactly from the given first frame.${hasProduct && beat.product_in_frame ? ' The product pack keeps its exact shape and label throughout.' : ''} Natural room sound only: no music, no speech, no on-screen text.`;
}

/** Script words spread evenly over each beat (used when speech recognition is not available). */
export function beatWords(plan) {
  const out = [];
  let t = 0;
  for (const b of plan.beats) {
    const w = String(b.says || '').split(/\s+/).filter(Boolean);
    w.forEach((text, k) => out.push({ text, start: +(t + 0.15 + (k * (b.seconds - 0.3)) / w.length).toFixed(2), end: +(t + 0.15 + ((k + 1) * (b.seconds - 0.3)) / w.length).toFixed(2) }));
    t += b.seconds;
  }
  return out;
}

/** Words for burned captions: the recognised timings spelled as the script, else the script timed by beat. */
async function captionWords(audioFile, script, plan) {
  try {
    const tr = await transcribeFile(audioFile);
    if (tr.words?.length) return script ? alignToScript(tr.words, script) : tr.words;
  } catch (e) { console.warn('[ad-cut] speech timing unavailable, timing captions by beat:', e.message.split('.')[0]); }
  return beatWords(plan);
}

/**
 * Where each beat's line sits in one continuous read and where it should play, so words land on their own shot.
 * A line starts with its shot, or earlier when it needs the room; it never overlaps the line before it.
 * words must be the script's own words with times. Null when they can't be matched to the beats.
 */
export function placeLines(beats, words, total) {
  const lines = [];
  let i = 0;
  let at = 0;
  for (const b of beats) {
    const n = String(b.says || '').trim().split(/\s+/).filter(Boolean).length;
    if (n) {
      const own = words.slice(i, i + n);
      if (own.length !== n || !(own[n - 1].end > own[0].start)) return null;
      lines.push({ from: own[0].start, to: own[n - 1].end, shot: at, i, n });
      i += n;
    }
    at += Number(b.seconds) || 0;
  }
  if (lines.length < 2 || i !== words.length) return null;
  const gap = 0.12;
  let latest = total - 0.2;
  for (const l of [...lines].reverse()) { l.latest = Math.min(l.shot + 0.1, latest - (l.to - l.from)); latest = l.latest - gap; }
  let prev = lines[0].from;
  for (const l of lines) { l.at = +Math.max(prev, l.latest, 0).toFixed(3); prev = l.at + (l.to - l.from) + gap; }
  return prev - gap > total ? null : lines;
}

/** The quietest moment between two times in 16 kHz mono samples, so a read is never cut inside a word. */
export function quietest(pcm, from, to, rate = 16000) {
  const w = Math.round(rate * 0.03);
  let best = (from + to) / 2, low = Infinity;
  for (let s = Math.max(0, Math.round(from * rate)); s + w <= Math.min(pcm.length, Math.round(to * rate)); s += Math.round(w / 3)) {
    let e = 0;
    for (let k = s; k < s + w; k++) e += pcm[k] * pcm[k];
    if (e < low) { low = e; best = (s + w / 2) / rate; }
  }
  return best;
}

/** Moves each spoken line onto its shot. Returns the new audio file and word times, or null to keep the read as it is. */
async function voiceOnShots(audioFile, plan, total, t) {
  const tr = await transcribeFile(audioFile);
  if (!tr.words?.length) return null;
  const words = alignToScript(tr.words, plan.vo);
  // A line cut short in the edit keeps its first words; the rest of the read is dropped at the next breath.
  const kept = [], stops = {};
  let at = 0;
  const says = (b) => String(b.says || '').trim().split(/\s+/).filter(Boolean);
  for (const [k, b] of plan.beats.entries()) {
    const own = words.slice(at, at + says(b).length);
    const m = b.keep_words > 0 && b.keep_words < own.length ? b.keep_words : own.length;
    if (m < own.length) stops[k] = { start: own[m].start, end: own.at(-1).end };
    kept.push(...own.slice(0, m)); at += own.length;
  }
  const spoken = plan.beats.map((b, k) => (stops[k] ? { ...b, says: says(b).slice(0, b.keep_words).join(' ') } : b));
  const lines = placeLines(spoken, kept, total);
  if (!lines) return null;
  const lineBeats = spoken.map((b, k) => (says(b).length ? k : -1)).filter((k) => k >= 0);
  const raw = t.file('voice.raw');
  await ffmpeg(['-i', audioFile, '-ac', '1', '-ar', '16000', '-f', 's16le', raw]);
  const buf = fs.readFileSync(raw);
  const pcm = new Int16Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + (buf.length & ~1)));
  const len = pcm.length / 16000;
  // The read keeps its own start: recognised times are too loose to trim the first word.
  const cuts = [0];
  for (let k = 1; k < lines.length; k++) cuts.push(quietest(pcm, (stops[lineBeats[k - 1]]?.end ?? lines[k - 1].to) - 0.15, lines[k].from + 0.15));
  cuts.push(Math.min(len, lines.at(-1).to + 0.5));
  const parts = lines.map((l, k) => {
    const stop = stops[lineBeats[k]];
    const a = cuts[k], b = stop ? quietest(pcm, l.to - 0.1, stop.start + 0.1) : cuts[k + 1], delay = Math.max(0, l.at - (l.from - a));
    return { f: `[s${k}]atrim=${a.toFixed(3)}:${b.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st=${Math.max(0, b - a - 0.03).toFixed(3)}:d=0.03,adelay=${Math.round(delay * 1000)}:all=1[v${k}]`, shift: delay - a };
  });
  const out = t.file('voice.m4a');
  await ffmpeg(['-i', audioFile, '-filter_complex', [
    `[0:a]aresample=48000,asplit=${lines.length}${lines.map((_, k) => `[s${k}]`).join('')}`, ...parts.map((x) => x.f),
    `${lines.map((_, k) => `[v${k}]`).join('')}amix=inputs=${lines.length}:duration=longest:normalize=0[a]`,
  ].join(';'), '-map', '[a]', '-c:a', 'aac', '-b:a', '192k', out]);
  return { file: out, words: lines.flatMap((l, k) => kept.slice(l.i, l.i + l.n).map((w) => ({ ...w, start: +(w.start + parts[k].shift).toFixed(2), end: +(w.end + parts[k].shift).toFixed(2) }))) };
}

/** True when the request asks for footage that looks shot on a phone. */
export const wantsPhoneLook = (prompt) => /\b(phone|iphone|handheld|ugc|selfie)\b/i.test(String(prompt || ''));

/** Takes the studio gloss off generated footage: flatter colour, lifted blacks, sensor grain and a small hand sway. */
export function phoneFinish(W, H) {
  const m = Math.round(W * 0.014), w = W + 2 * m, h = Math.round((H * w) / W / 2) * 2, my = (h - H) / 2;
  return [`scale=${w}:${h}`,
    `crop=${W}:${H}:x='${m}+${m * 0.45}*sin(t*1.7)+${m * 0.35}*sin(t*2.9+1)':y='${my}+${my * 0.4}*sin(t*2.1+0.6)+${my * 0.35}*sin(t*3.3)'`,
    'eq=saturation=0.8:contrast=0.93:brightness=0.005', "curves=all='0/0.03 0.75/0.72 1/0.95'", 'noise=c0s=7:c0f=t+u', 'format=yuv420p'].join(',');
}

const plainWords = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
/** Share of the recognised words that are lyric words (0 to 1). */
export function lyricMatch(heard, lyrics) {
  const want = new Set(plainWords(lyrics));
  const got = heard.flatMap((w) => plainWords(w.text));
  if (got.length < 4) return 0;
  return got.filter((w) => want.has(w)).length / got.length;
}
/** Sung words timed by line: recognition places sung lines well but single sung words badly. */
export function segmentWords(segments = []) {
  const out = [];
  for (const sg of segments) {
    const text = String(sg.text || '').replace(/[♪♫]/g, ' ').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').trim();
    const w = text.split(/\s+/).filter(Boolean);
    if (!w.length || !(sg.end > sg.start)) continue;
    const step = (sg.end - sg.start) / w.length;
    w.forEach((t, k) => out.push({ text: t, start: +(sg.start + k * step).toFixed(2), end: +(sg.start + (k + 1) * step).toFixed(2) }));
  }
  return out;
}
async function songCaptionWords(audioFile, lyrics) {
  try {
    const tr = await transcribeFile(audioFile);
    const sung = segmentWords(tr.segments);
    if (sung.length && lyricMatch(sung, lyrics) >= 0.7) return alignToScript(sung, lyrics);
  } catch (e) { console.warn('[ad-cut] lyric timing unavailable:', e.message.split('.')[0]); }
  return [];
}

/** Seconds of instrumental before the first sung line, so the edit can start on the voice. */
export function vocalStart(segments = []) {
  for (const sg of segments) {
    const text = String(sg.text || '').replace(/[♪♫]/g, ' ').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').trim();
    if (text.split(/\s+/).filter((w) => /[a-z]{2}/i.test(w)).length >= 2 && sg.end > sg.start) return Math.max(0, sg.start);
  }
  return 0;
}
/** Where to start the song: just before the voice, keeping enough song to cover the ad. */
export function songOffset(vocal, songSeconds, needSeconds) {
  const lead = Math.max(0, vocal - 0.4);
  return +Math.max(0, Math.min(lead, 10, songSeconds - needSeconds)).toFixed(2);
}

const lyricText = (l) => String(l || '').split('\n').filter((x) => !/^\s*\[.*\]\s*$/.test(x)).join(' ').replace(/\s+/g, ' ').trim();

/** Crop window for a reframed shot: zoom 1 to 2, anchored by x and y from 0 (left/top) to 1 (right/bottom). */
export function reframeWindow({ zoom = 1.3, x = 0.5, y = 0.5 } = {}, W, H) {
  const z = Math.max(1, Math.min(2, Number(zoom) || 1));
  const w = Math.round(W / z / 2) * 2, h = Math.round(H / z / 2) * 2;
  const cl = (v) => Math.max(0, Math.min(1, Number(v)));
  return { w, h, x: Math.round((W - w) * cl(x ?? 0.5)), y: Math.round((H - h) * cl(y ?? 0.5)) };
}

const rgbOf = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '').trim()); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255) : null; };
function hsl([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, c = mx - mn;
  if (c < 1e-6) return [0, 0, l];
  const h = mx === r ? ((g - b) / c + 6) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return [h * 60, c / (1 - Math.abs(2 * l - 1) || 1), l];
}
function rgb([h, s, l]) {
  const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

/**
 * A colour table (.cube) that turns one colour family into another and leaves the rest alone, for a detail the
 * footage got wrong (a drink in another flavour's colour). Light and dark stay in step; range is in degrees of hue.
 */
export function recolourCube({ from, to, range = 24 }, size = 33) {
  const a = rgbOf(from), b = rgbOf(to);
  if (!a || !b) return null;
  const [fh, , fl] = hsl(a), [th, ts, tl] = hsl(b);
  const out = [`LUT_3D_SIZE ${size}`];
  for (let z = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = [x, y, z].map((v) => v / (size - 1));
    const [h, s, l] = hsl(c);
    const chroma = Math.max(...c) - Math.min(...c);
    const off = Math.abs(((h - fh + 540) % 360) - 180);
    const w = Math.max(0, Math.min(1, (range - off) / (range * 0.35))) * Math.max(0, Math.min(1, (chroma - 0.04) / 0.08));
    // Highlights stay highlights: lightness scales toward the new colour, fading out near white.
    const nl = l <= fl ? (l * tl) / (fl || 1) : tl + ((l - fl) * (1 - tl)) / (1 - fl || 1);
    const n = rgb([th, ts * Math.min(1, 0.7 + s), nl]);
    out.push(c.map((v, i) => (v + (n[i] - v) * w).toFixed(5)).join(' '));
  }
  return out.join('\n') + '\n';
}

/** How long a part of a clip lasts on screen: [from, to] or, slowed down, [from, to, speed]. */
const rangeSeconds = ([a, b, speed = 1]) => (b - a) / speed;
/** The parts of an existing clip to use for a shot: up to six [from, to, speed?] ranges inside it, in the order given. */
export function takeRanges(ranges, duration) {
  const out = (Array.isArray(ranges) && ranges.length ? ranges : [[0, duration]]).slice(0, 6)
    .map(([a, b, slow] = []) => [Math.max(0, Number(a) || 0), Math.min(duration, Number(b) || duration), ...(Number(slow) >= 0.4 && Number(slow) < 1 ? [Number(slow)] : [])]).filter(([a, b]) => b - a >= 0.4);
  return { ranges: out, seconds: +out.reduce((n, r) => n + rangeSeconds(r), 0).toFixed(3) };
}

/** Which seconds of a shot to keep and how long to hold its last picture. Null when the shot is used whole. */
export function shotTiming(t, seconds) {
  if (!t) return null;
  const from = Math.max(0, Math.min(seconds - 0.8, Number(t.from) || 0));
  const to = Math.max(from + 0.8, Math.min(seconds, Number(t.to) || seconds));
  const hold = Math.max(0, Math.min(3, Number(t.hold) || 0));
  return { from, to, hold, seconds: +(to - from + hold).toFixed(3) };
}

/**
 * When a spoken ad names the product well before showing it, a short cut to the pack goes where the name is said.
 * Returns { before, seconds } (the beat index it goes in front of) or null.
 */
export function packCutIn(plan, names = []) {
  const beats = plan.beats || [];
  const total = beats.reduce((a, b) => a + b.seconds, 0);
  const at = beats.findIndex((b) => b.product_in_frame);
  if (plan.kind === 'song' || at < 1 || at !== beats.length - 1) return null;
  if (beats.slice(0, at).reduce((a, b) => a + b.seconds, 0) < total * 0.4) return null;
  const said = beats.findIndex((b) => names.some((n) => n && plainWords(b.says).join(' ').includes(plainWords(n).join(' '))));
  return said > 0 && said < at ? { before: said, seconds: 1.4 } : null;
}

/** Caption height for a group: low in the frame, or above or below the pack while it stands where the caption would go. */
export function captionSpot(group, shots = [], low = 0.84) {
  const on = (x) => Math.min(group.end, x.shot[1]) - Math.max(group.start, x.shot[0]);
  const s = shots.find((x) => x.box && on(x) > (group.end - group.start) / 2);
  if (!s || s.box[1] < low - 0.05 || s.box[0] > low + 0.05) return low;
  if (s.box[0] > 0.17) return 0.09;
  return s.box[1] < 0.92 ? 0.95 : low;
}

/** A shot with its small repairs made, or the shot as it was when they can't be. */
async function touched(file, fixes, out) {
  if (!fixes?.length) return file;
  const r = await touchUp(file, out, fixes);
  if (!r.ok) console.warn('[ad-cut] shot left as it was:', String(r.reason).slice(0, 160));
  return r.ok ? out : file;
}

/** One height for the low captions of an ad, so they do not hop between shots. */
export function levelSpots(spots, low = 0.84) {
  const down = spots.filter((y) => y > low);
  return down.length ? spots.map((y) => (y >= low ? Math.max(...down) : y)) : spots;
}

/** Finds a phrase in a script by its words. Returns { at, n, script } (word index, word count, script without it) or null. */
export function withoutLine(script, phrase) {
  const w = String(script || '').split(/\s+/).filter(Boolean), p = plainWords(phrase);
  if (!p.length) return null;
  const at = w.findIndex((_, i) => p.every((x, k) => plainWords(w[i + k] || '').join('') === x));
  if (at < 0 || p.length >= w.length) return null;
  return { at, n: p.length, script: [...w.slice(0, at), ...w.slice(at + p.length)].join(' ') };
}

/** The length near `want` that keeps the beat when that much music is cut at `at`: the bars before each side of the cut line up. */
export function beatLength(env, at, want, { rate = 100, spread = 0.35, window = 2 } = {}) {
  let best = want, top = -Infinity;
  const n = Math.round(window * rate), a = Math.round(at * rate);
  const from = Math.max(0, a - n), len = a - from;
  if (len < rate / 2) return want;
  for (let L = Math.round((want - spread) * rate); L <= Math.round((want + spread) * rate); L++) {
    if (L < 1 || from + L + len > env.length) continue;
    let sab = 0, saa = 0, sbb = 0;
    for (let k = 0; k < len; k++) { const x = env[from + k], y = env[from + k + L]; sab += x * y; saa += x * x; sbb += y * y; }
    const c = sab / Math.sqrt(saa * sbb || 1);
    if (c > top) { top = c; best = L / rate; }
  }
  return best;
}

/** Takes whole lines out of a finished read or song. Returns { file, script }; a line that can't be found stays. */
async function dropLines(audioFile, script, lines, { song = false, file: tmp }) {
  let cur = audioFile, text = script;
  for (const [k, line] of lines.entries()) {
    const hit = withoutLine(text, line);
    if (!hit) continue;
    const tr = await transcribeFile(cur);
    const words = alignToScript(song ? segmentWords(tr.segments) : tr.words || [], text);
    if (words.length !== text.split(/\s+/).filter(Boolean).length) continue;
    const raw = tmp(`dl${k}`) + '.raw';
    await ffmpeg(['-i', cur, '-ac', '1', '-ar', '16000', '-f', 's16le', raw]);
    const buf = fs.readFileSync(raw), pcm = new Int16Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + (buf.length & ~1)));
    const len = pcm.length / 16000, first = words[hit.at], next = words[hit.at + hit.n], prev = words[hit.at - 1];
    const a = prev ? quietest(pcm, Math.max(0, prev.end - 0.12), Math.max(prev.end, first.start) + 0.1) : Math.max(0, first.start - 0.05);
    let b = next ? quietest(pcm, Math.max(a, words[hit.at + hit.n - 1].end - 0.12), next.start + 0.08) : len;
    if (song && next) {
      // Loudness rises, 100 a second: enough to see the beat.
      const env = new Float32Array(Math.floor(pcm.length / 160));
      let last = 0;
      for (let e = 0; e < env.length; e++) { let s2 = 0; for (let q = e * 160; q < (e + 1) * 160; q++) s2 += Math.abs(pcm[q]); env[e] = Math.max(0, s2 - last); last = s2; }
      b = a + beatLength(env, a, b - a);
    }
    const out = tmp(`dl${k}`) + '.m4a', x = song ? 0.05 : 0.02;
    if (next) await ffmpeg(['-i', cur, '-filter_complex', `[0:a]asplit[p][q];[p]atrim=0:${(a + x / 2).toFixed(3)},asetpts=PTS-STARTPTS[p1];[q]atrim=${(b - x / 2).toFixed(3)},asetpts=PTS-STARTPTS[q1];[p1][q1]acrossfade=d=${x}:c1=tri:c2=tri[a]`, '-map', '[a]', '-c:a', 'aac', '-b:a', '192k', out]);
    else await ffmpeg(['-i', cur, '-t', a.toFixed(3), '-af', `afade=t=out:st=${Math.max(0, a - 0.3).toFixed(3)}:d=0.3`, '-c:a', 'aac', '-b:a', '192k', out]);
    cur = out; text = hit.script;
  }
  return { file: cur, script: text };
}

/** Edits one shot after the fact, at no cost: recolour, reframe (punch in to drop something from the frame), still, timing. */
async function editShot(file, n, edit, { W, H, stills = {}, file: tmp }) {
  let cur = file;
  const cube = edit?.recolour?.[n] && recolourCube(edit.recolour[n]);
  if (cube) {
    const lut = tmp('lut').replace(/\.mp4$/, '.cube');
    fs.writeFileSync(lut, cube);
    const out = tmp('rc');
    await ffmpeg(['-i', cur, '-vf', `lut3d=file=${lut}:interp=tetrahedral,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'copy', out]);
    cur = out;
  }
  const fr = edit?.reframe?.[n];
  if (fr) {
    const c = reframeWindow(fr, W, H);
    const out = tmp('rf');
    await ffmpeg(['-i', cur, '-vf', `crop=${c.w}:${c.h}:${c.x}:${c.y},scale=${W}:${H}:flags=lanczos,setsar=1`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'copy', out]);
    cur = out;
  }
  const st = stills[n];
  if (st) {
    // The last seconds of the shot become the still, easing in; the shot keeps its length and room sound.
    const d = (await probeVideo(cur)).duration;
    const cut = Math.max(0.5, d - st.seconds);
    const out = tmp('st');
    await ffmpeg(['-i', cur, '-loop', '1', '-framerate', '30', '-t', (d - cut).toFixed(3), '-i', st.file, '-filter_complex',
      `[0:v]trim=0:${cut.toFixed(3)},setpts=PTS-STARTPTS,fps=30,format=yuv420p,setsar=1[a];` +
      `[1:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},scale=w='trunc(${W}*(1+0.04*t/${(d - cut).toFixed(3)})/2)*2':h=-2:eval=frame,crop=${W}:${H},fps=30,format=yuv420p,setsar=1[b];` +
      `[a][b]concat=n=2:v=1:a=0[v]`, '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'copy', '-t', d.toFixed(3), out]);
    cur = out;
  }
  const tm = shotTiming(edit?.timing?.[n], (await probeVideo(cur)).duration);
  if (tm) {
    const out = tmp('tm');
    await ffmpeg(['-i', cur, '-filter_complex', `[0:v]trim=${tm.from}:${tm.to},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=${tm.hold}[v];[0:a]atrim=${tm.from}:${tm.to},asetpts=PTS-STARTPTS,apad=pad_dur=${tm.hold}[a]`,
      '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', '-t', String(tm.seconds), out]);
    cur = out;
  }
  return cur;
}

/** Runs the whole ad. Provider start() for the parent job. */
async function runAd(job) {
  // The end card and captions are drawn last, so a machine that cannot draw them must stop here, before anything is paid for.
  await needVideoText();
  const i = job.input;
  const plan = i.plan;
  const product = i.product_id ? getProduct(i.product_id) : null;
  const [W, H] = SIZES[i.aspect_ratio] || SIZES['9:16'];
  const ar = SIZES[i.aspect_ratio] ? i.aspect_ratio : '9:16';

  // Audio first: it runs while the pictures are made.
  const audioJob = plan.kind === 'song'
    ? await child(job, 'song', { kind: 'music', model: SONG_MODEL, input: { prompt: `${plan.title}. ${plan.song.style}`, style: plan.song.style, lyrics: plan.song.lyrics, title: plan.title, duration: Math.max(20, Math.ceil(i.duration) + 5), negative_tags: 'explicit', meta: {} } })
    : await child(job, 'vo', { kind: 'tts', model: TTS_MODEL, input: { text: plan.vo, voice: plan.voice_id, title: `${plan.title} voiceover`, meta: {} } });

  // The product photo: the product's own, or one made from the plan's description when the product has none.
  let heroId = product?.hero_asset_id && getAsset(product.hero_asset_id) ? product.hero_asset_id : null;
  if (product && !heroId) {
    const pj = await child(job, 'product-photo', { kind: 'image', model: FRAME_MODEL, input: {
      prompt: `Studio product photo of ${plan.product_look || product.name}. ${product.name}. Front view, label facing camera, plain light grey background, soft shadow, nothing else in frame, no added text.`,
      aspect_ratio: '1:1', resolution: '1K', product_id: product.id, title: `${product.name} product photo`, meta: { kit_kind: 'product' } } });
    heroId = await done(pj, 'Product photo');
    if (!getProduct(product.id).hero_asset_id) db.prepare('UPDATE products SET hero_asset_id=? WHERE id=?').run(heroId, product.id);
  }
  const hasProduct = !!heroId;

  // Frame 1 first; every later frame also gets frame 1 so people, look and setting stay the same across beats.
  const frameJob = async (b, first) => child(job, `frame:${b.n}`, { kind: 'image', model: FRAME_MODEL, input: {
    prompt: framePrompt(b, { hasProduct, continuity: !!first, contents: plan.contents_look || (plan.product_look ? `the contents of ${plan.product_look.replace(/\.$/, '')}, in that flavour's real colour` : '') }), aspect_ratio: ar, resolution: '1K',
    reference_ids: [...(hasProduct && b.product_in_frame ? [heroId] : []), ...(first ? [first] : [])],
    product_id: product?.id || null, title: `${plan.title} · frame ${b.n}`, meta: {} } });
  const first = await done(await frameJob(plan.beats[0], null), 'Frame 1');
  const rest = [];
  for (const b of plan.beats.slice(1)) rest.push(await frameJob(b, first));
  const frames = [first, ...(await Promise.all(rest.map((j, n) => done(j, `Frame ${n + 2}`))))];

  const clipJobs = [];
  for (const [n, b] of plan.beats.entries()) {
    clipJobs.push(await child(job, `clip:${b.n}`, { kind: 'video', model: CLIP_MODEL, input: {
      prompt: motionPrompt(b, { hasProduct }), duration: b.seconds, aspect_ratio: ar, resolution: resOf(i.resolution), reference_ids: [frames[n]], sound: true,
      product_id: product?.id || null, title: `${plan.title} · clip ${b.n}`, meta: {} } }));
  }
  const clips = await Promise.all(clipJobs.map((j, n) => done(j, `Clip ${n + 1}`)));
  const audioId = await done(audioJob, plan.kind === 'song' ? 'Song' : 'Voiceover');
  // Stills cut into the end of a shot (for a result the video model would not show, like a box folded flat).
  const stills = {};
  for (const [k, st] of Object.entries(i.edit?.stills || {})) {
    const n = Number(k);
    if (!st?.prompt || !frames[n - 1]) continue;
    const sj = await child(job, `still:${n}:${crypto.createHash('sha1').update(st.prompt).digest('hex').slice(0, 8)}`, { kind: 'image', model: FRAME_MODEL, input: {
      prompt: `${st.prompt}\n\nOne vertical picture for a phone screen. The attached pictures are the real product and the shot this picture follows: same product, place, light, people and camera angle. No added captions, titles, logos or watermarks.`,
      aspect_ratio: ar, resolution: '1K', reference_ids: [...(hasProduct ? [heroId] : []), frames[n - 1]],
      product_id: product?.id || null, title: `${plan.title} · still after shot ${n}`, meta: {} } });
    stills[n] = { file: assetFile(await done(sj, `Still ${n}`)), seconds: Math.max(0.8, Math.min(3, Number(st.seconds) || 1.5)) };
  }

  const t = tmpDir('ad');
  try {
    const norm = [], takeLen = {}, takeCuts = {};
    for (const [n, c] of clips.entries()) {
      const out = t.file(`n${n}.mp4`);
      const take = i.edit?.takes?.[plan.beats[n].n ?? n + 1];
      if (take) {
        // A clip the user already has stands in for this shot.
        const src = assetFile(take.asset_id), tr = takeRanges(take.ranges, (await probeVideo(src)).duration);
        const parts = [], whole = t.file(`tk${n}w.mp4`);
        await normalizeClip(await touched(src, i.edit?.touchup?.[plan.beats[n].n ?? n + 1], t.file(`tu${n}.mp4`)), whole, { width: W, height: H, fps: 30 });
        for (const [k, [a, b, slow]] of tr.ranges.entries()) {
          const part = t.file(`tk${n}-${k}.mp4`);
          await ffmpeg(['-ss', a.toFixed(3), '-t', (b - a).toFixed(3), '-i', whole, ...(slow ? ['-vf', `setpts=PTS/${slow},minterpolate=fps=30:mi_mode=blend`, '-af', `atempo=${Math.max(0.5, slow)}`, '-t', ((b - a) / slow).toFixed(3)] : []), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', part]);
          parts.push(part);
        }
        await concatClips(parts, out);
        takeLen[n] = tr.seconds;
        takeCuts[n] = tr.ranges.slice(0, -1).reduce((c, r) => [...c, (c.at(-1) || 0) + rangeSeconds(r)], []);
        norm.push(out);
        continue;
      }
      await normalizeClip(await touched(assetFile(c), i.edit?.touchup?.[plan.beats[n].n ?? n + 1], t.file(`tu${n}.mp4`)), out, { width: W, height: H, fps: 30, duration: plan.beats[n].seconds });
      norm.push(await editShot(out, plan.beats[n].n ?? n + 1, i.edit, { W, H, stills, file: (x) => t.file(`${x}${n}.mp4`) }));
    }
    // Lines taken out of the read or the song, wherever they stand.
    let audioFile = assetFile(audioId), script = plan.kind === 'song' ? lyricText(plan.song.lyrics) : plan.vo, says = plan.beats.map((b) => b.says);
    if (i.edit?.drop_lines?.length) {
      const r = await dropLines(audioFile, script, i.edit.drop_lines, { song: plan.kind === 'song', file: t.file });
      audioFile = r.file; script = r.script;
      for (const line of i.edit.drop_lines) says = says.map((x) => withoutLine(x, line)?.script ?? x);
    }
    // The edit's own beat list: shots trimmed or held, and an early look at the pack when it would come late.
    const cut = { ...plan, vo: plan.kind === 'song' ? plan.vo : script, beats: plan.beats.map((b, n) => ({ ...b, says: says[n], keep_words: i.edit?.keep_words?.[b.n ?? n + 1] || 0, seconds: takeLen[n] ?? shotTiming(i.edit?.timing?.[b.n ?? n + 1], b.seconds)?.seconds ?? b.seconds })) };
    const early = hasProduct && (i.edit?.pack_early ?? true) === true && !Object.keys(takeLen).length ? packCutIn(plan, [product?.name, job.brand_id ? getBrand(job.brand_id)?.name : '']) : null;
    if (early) {
      const src = norm.at(-1), d = (await probeVideo(src)).duration, w = reframeWindow({ zoom: 1.18, x: 0.5, y: 0.7 }, W, H);
      const out = t.file('early.mp4');
      await ffmpeg(['-ss', Math.max(0, d - early.seconds).toFixed(3), '-i', src, '-vf', `crop=${w.w}:${w.h}:${w.x}:${w.y},scale=${W}:${H}:flags=lanczos,setsar=1`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', '-t', String(early.seconds), out]);
      const b = cut.beats[early.before];
      norm.splice(early.before, 0, out);
      cut.beats.splice(early.before, 1, { ...b, seconds: early.seconds }, { ...b, says: '', keep_words: 0 });
    }
    let cur = t.file('joined.mp4');
    await concatClips(norm, cur);
    if (hasProduct && Number.isFinite(i.edit?.pack_early)) {
      // A look at the pack at a chosen moment, laid over the picture so nothing after it moves.
      const src = norm.at(-1), d = (await probeVideo(src)).duration, len = 1.4, out = t.file('look.mp4');
      const at = Math.max(0.5, Math.min(i.edit.pack_early, (await probeVideo(cur)).duration - d - len));
      await ffmpeg(['-i', cur, '-ss', Math.max(0, d - len).toFixed(3), '-t', String(len), '-i', src, '-filter_complex',
        `[1:v]setpts=PTS-STARTPTS+${at.toFixed(3)}/TB[p];[0:v][p]overlay=0:0:eof_action=pass:enable='between(t,${at.toFixed(3)},${(at + len - 0.02).toFixed(3)})',format=yuv420p[v]`,
        '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'copy', out]);
      cur = out;
    }
    // Hold the last picture for the end card (the card itself is laid on top below).
    const body = (await probeVideo(cur)).duration;
    const held = t.file('held.mp4');
    await ffmpeg(['-i', cur, '-vf', `tpad=stop_mode=clone:stop_duration=${END_SECONDS}`, '-af', `apad=pad_dur=${END_SECONDS}`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'aac', '-b:a', '160k', held]);
    cur = held;
    const total = body + END_SECONDS;
    if (plan.kind === 'song') {
      const fitted = t.file('song.m4a');
      // Start on the voice: a long instrumental intro leaves the first seconds with no words.
      let off = 0;
      try { const tr = await transcribeFile(audioFile); off = songOffset(vocalStart(tr.segments), tr.duration || (await probeVideo(audioFile)).duration, total); } catch { /* keep the intro */ }
      await ffmpeg([...(off ? ['-ss', String(off)] : []), '-i', audioFile, '-t', total.toFixed(2), '-af', `afade=t=out:st=${Math.max(0, total - 1.4).toFixed(2)}:d=1.4`, '-c:a', 'aac', '-b:a', '192k', fitted]);
      audioFile = fitted;
    }
    let shotWords = null;
    if (plan.kind !== 'song') {
      const r = await voiceOnShots(audioFile, cut, body, t).catch((e) => { console.warn('[ad-cut] voice kept as one read:', e.message.split('\n')[0].slice(0, 160)); return null; });
      if (r) { audioFile = r.file; shotWords = r.words; }
    }
    const mixed = t.file('mixed.mp4');
    await mixVoiceover(cur, audioFile, mixed, { bed: plan.kind === 'song' ? 0.12 : 0.3 });
    cur = mixed;

    // Generated packs garble small label text: where the pack can be tracked, lay the real photo over it.
    let packInShot = false, packShots = [];
    // Every join in the edit, so a jump cut inside one take is still treated as a cut.
    const joins = [];
    if (Object.keys(takeCuts).length) {
      let at = 0;
      for (const [n, b] of cut.beats.entries()) {
        if (n) joins.push(at);
        for (const c of takeCuts[n] || []) joins.push(at + c);
        at += b.seconds;
      }
    }
    if (heroId) {
      const out = t.file('pack.mp4');
      const r = await realPackInShot(cur, assetFile(heroId), out, { cuts: joins, natural: wantsPhoneLook(i.prompt) }).catch((e) => ({ ok: false, reason: e.message }));
      if (r.ok && fs.existsSync(out)) { cur = out; packInShot = true; packShots = r.shots || []; } else if (r.reason) console.warn('[ad-cut] real pack not laid in:', String(r.reason).slice(0, 120));
    }
    // After the pack, so the real photo takes the same light and movement as the shot it stands in.
    if (wantsPhoneLook(i.prompt) && Object.keys(takeLen).length < plan.beats.length) {
      const out = t.file('phone.mp4');
      await ffmpeg(['-i', cur, '-vf', phoneFinish(W, H), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'copy', out]);
      cur = out;
    }
    // With the real pack standing in the closing shot, the brand line is titled over that shot and the voice keeps
    // its captions to the end; otherwise a card with the pack photo closes the ad and captions stop where it starts.
    let cardStart = null;
    // Sung words are captioned only when recognition clearly found the lyrics; wrong lyric captions are worse than none.
    const capWords = plan.kind === 'song' ? await songCaptionWords(audioFile, script) : shotWords || await captionWords(audioFile, script, cut);
    if (heroId) {
      const out = t.file('end.mp4');
      const brand = job.brand_id ? getBrand(job.brand_id) : null;
      // The card can show another picture of the product (both of its sizes, say), cropped to the part wanted.
      let cardPhoto = assetFile(heroId);
      const ep = i.edit?.end_photo, pic = ep && getAsset(ep.asset_id);
      if (pic) {
        const cropped = t.file('endphoto.png');
        const cut = ([l, tp, r, b]) => `crop=iw*${(r - l).toFixed(4)}:ih*${(b - tp).toFixed(4)}:iw*${l.toFixed(4)}:ih*${tp.toFixed(4)}`;
        // Two parts of one picture can stand one above the other, so each fills the width of a tall card.
        const vf = ep.under ? ['-filter_complex', `[0:v]split[a][b];[a]${cut(ep.crop)},scale=1080:-2[t];[b]${cut(ep.under)},scale=1080:-2[u];[t][u]vstack`] : ['-vf', cut(ep.crop)];
        await ffmpeg(['-i', assetFile(pic.id), ...vf, '-frames:v', '1', cropped]);
        cardPhoto = cropped;
      }
      const card = await endCard(cur, cardPhoto, out, { seconds: END_SECONDS, line: i.edit?.end_line || plan.end_line, name: brand?.name || product?.name || '', colors: brand?.colors || [], scene: packInShot && !pic, below: captionSpot({ start: total - 0.2, end: total }, packShots) === 0.95, lineAt: capWords.at(-1)?.end || 0 });
      if (!card.scene) cardStart = card.start;
      else for (const w of capWords) if (w.end > card.titleAt && w.start < card.titleAt) w.end = +Math.max(w.start + 0.05, card.titleAt).toFixed(2);
      cur = out;
    }

    const finalDur = (await probeVideo(cur)).duration;
    const allWords = capWords.filter((w) => w.end <= (cardStart ?? (packInShot ? finalDur : finalDur - END_SECONDS)) + 0.1);
    if (allWords.length) {
      const out = t.file('caps.mp4');
      try { await burnCaptions(cur, allWords, out, { style: 'bold', position: heroId ? (g, all) => levelSpots(all.map((x) => captionSpot(x, packShots)))[all.indexOf(g)] : undefined, cuts: packShots.flatMap((x) => x.shot) }); cur = out; } catch (e) { console.warn('[ad-cut] captions skipped:', e.message); }
    }

    const final = await saveAssetFromFile(cur, {
      brand_id: job.brand_id, product_id: product?.id || null, role: 'generated', job_id: job.id, title: plan.title, prompt: i.prompt,
      meta: { ...(i.meta || {}), model: AD_MODEL, aspect_ratio: ar, resolution: resOf(i.resolution), ad_cut: { plan, frames, clips, audio_id: audioId, product_photo_id: heroId }, transcript: { text: script } },
    });
    return { assets: [final], output: { frames, clips, audio_id: audioId }, cost: 0 };
  } finally { t.cleanup(); }
}

registerProvider('ad-cut', {
  name: 'ad-cut', kind: 'video',
  models: [{ id: AD_MODEL, label: 'Ad cut', min: 8, max: 30, refs: 1, hidden: true, desc: 'Script, shots, voice or song, and an end card on the real product photo.' }],
  estimate: (input) => (input?.plan ? estimateAd(input.plan, { needsProductPhoto: !!input.needs_product_photo, resolution: input.resolution }).usd : 0),
  start: runAd,
  poll: async () => null,
});


/** Cost of making some shots of a finished ad again (their frame and clip only). */
export function remakeEstimate(plan, beats, { resolution = RES } = {}) {
  const est = (kind, model, input) => { try { return Number(providerFor(kind, model).estimate(input, model)) || 0; } catch { return 0; } };
  const pick = plan.beats.filter((b, n) => beats.includes(b.n ?? n + 1));
  return +pick.reduce((a, b) => a + est('image', FRAME_MODEL, { resolution: '1K' }) + est('video', CLIP_MODEL, { duration: b.seconds, resolution: resOf(resolution) }), 0).toFixed(3);
}

/**
 * Makes the chosen shots of an ad again and re-edits it; every other step is reused at no cost.
 * With confirm false it only returns the estimate.
 */
export async function remakeShots(jobId, beats, { confirm = false } = {}) {
  const job = (await import('./jobs.js')).getJob(jobId);
  if (!job || job.model !== AD_MODEL) throw new HttpError(404, 'Ad not found');
  const list = [...new Set((beats || []).map(Number).filter((n) => n >= 1 && n <= job.input.plan.beats.length))];
  if (!list.length) throw new HttpError(400, 'Pick at least one shot to remake');
  const usd = remakeEstimate(job.input.plan, list, { resolution: job.input.resolution });
  if (!confirm) return { estimate_usd: usd, beats: list };
  const remake = { ...(job.input.remake || {}) };
  for (const n of list) for (const k of [`frame:${n}`, `clip:${n}`]) remake[k] = (Number(remake[k]) || 0) + 1;
  const next = await submitJob({ kind: job.kind, model: job.model, brand_id: job.brand_id, batch_id: job.batch_id, input: { ...job.input, remake, retry_of: job.input.retry_of || job.id } });
  return { job: next, estimate_usd: usd, beats: list };
}

/** A crop as [left, top, right, bottom] shares of the picture; the whole picture when it makes no sense. */
export function cropBox(c) {
  const v = Array.isArray(c) && c.length === 4 ? c.map((x) => Math.max(0, Math.min(1, Number(x)))) : [];
  return v.length === 4 && v.every(Number.isFinite) && v[2] - v[0] >= 0.05 && v[3] - v[1] >= 0.05 ? v : [0, 0, 1, 1];
}
const TOUCH_KINDS = ['lettering', 'empty', 'fold', 'neutral'];
/** Repairs asked for on one shot, checked: known kinds, boxes inside the frame, at most 40. Null when none are usable. */
export function touchFixes(list) {
  const num = (v, lo, hi) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.max(lo, Math.min(hi, Number(v))) : undefined);
  const out = (Array.isArray(list) ? list : []).slice(0, 40).filter((x) => TOUCH_KINDS.includes(x?.kind)).map((x) => {
    if (x.kind === 'fold') return { kind: x.kind, to: num(x.to, 0.15, 0.9) ?? 0.4 };
    if (x.kind === 'neutral') return { kind: x.kind, strength: num(x.strength, 0, 1) ?? 0.8 };
    const box = Array.isArray(x.box) && x.box.length === 4 ? x.box.map((v) => num(v, 0, 1)) : [];
    if (box.length !== 4 || box.includes(undefined) || box[2] <= box[0] || box[3] <= box[1]) return null;
    return { kind: x.kind, at: num(x.at, 0, 600) ?? 0, box, ...(num(x.from, 0, 600) !== undefined ? { from: num(x.from, 0, 600) } : {}), ...(num(x.to, 0, 600) !== undefined ? { to: num(x.to, 0, 600) } : {}) };
  }).filter(Boolean);
  return out.length ? out : null;
}

/** Re-edits a finished ad from its existing parts: touch up, drop a line, another picture on the end card, reframe, trim, hold, recolour or replace shots with a clip you have, or shorten a line (free), or cut a new still into a shot (one picture each, estimate first). */
export async function reeditAd(jobId, edit = {}) {
  const job = (await import('./jobs.js')).getJob(jobId);
  if (!job || job.model !== AD_MODEL) throw new HttpError(404, 'Ad not found');
  const clean = {};
  if (edit.reframe && typeof edit.reframe === 'object') clean.reframe = Object.fromEntries(Object.entries(edit.reframe).filter(([k]) => Number(k) >= 1 && Number(k) <= job.input.plan.beats.length));
  if (edit.stills && typeof edit.stills === 'object') clean.stills = Object.fromEntries(Object.entries(edit.stills).filter(([k, v]) => Number(k) >= 1 && Number(k) <= job.input.plan.beats.length && v?.prompt).map(([k, v]) => [k, { prompt: String(v.prompt).slice(0, 800), seconds: Number(v.seconds) || 1.5 }]));
  const shots = (o, fn) => Object.fromEntries(Object.entries(o).filter(([k]) => Number(k) >= 1 && Number(k) <= job.input.plan.beats.length).map(([k, v]) => [k, fn(v)]).filter(([, v]) => v));
  if (edit.timing && typeof edit.timing === 'object') clean.timing = shots(edit.timing, (v) => v && { from: Number(v.from) || 0, to: Number(v.to) || undefined, hold: Number(v.hold) || 0 });
  if (edit.recolour && typeof edit.recolour === 'object') clean.recolour = shots(edit.recolour, (v) => rgbOf(v?.from) && rgbOf(v?.to) && { from: v.from, to: v.to, range: Math.max(5, Math.min(60, Number(v.range) || 24)) });
  if (edit.keep_words && typeof edit.keep_words === 'object') clean.keep_words = shots(edit.keep_words, (v) => Math.max(0, Math.round(Number(v)) || 0));
  if (edit.takes && typeof edit.takes === 'object') {
    clean.takes = shots(edit.takes, (v) => {
      const a = v?.asset_id && getAsset(v.asset_id);
      if (!a || a.kind !== 'video' || (a.brand_id && job.brand_id && a.brand_id !== job.brand_id)) throw new HttpError(400, 'Pick a video from this brand for the shot');
      return { asset_id: a.id, ranges: Array.isArray(v.ranges) ? v.ranges : [] };
    });
  }
  if (typeof edit.pack_early === 'boolean' || Number.isFinite(edit.pack_early)) clean.pack_early = edit.pack_early;
  if (edit.touchup && typeof edit.touchup === 'object') clean.touchup = shots(edit.touchup, touchFixes);
  if (Array.isArray(edit.drop_lines)) clean.drop_lines = edit.drop_lines.map((x) => String(x).slice(0, 200)).filter(Boolean).slice(0, 6);
  if (typeof edit.end_line === 'string' && edit.end_line.trim()) clean.end_line = endLine(edit.end_line);
  if (edit.end_photo !== undefined) {
    const a = edit.end_photo?.asset_id && getAsset(edit.end_photo.asset_id);
    if (edit.end_photo && (!a || a.kind !== 'image' || (a.brand_id && job.brand_id && a.brand_id !== job.brand_id))) throw new HttpError(400, 'Pick a picture from this brand for the ending');
    clean.end_photo = a ? { asset_id: a.id, crop: cropBox(edit.end_photo.crop), ...(Array.isArray(edit.end_photo.under) ? { under: cropBox(edit.end_photo.under) } : {}) } : null;
  }
  // Each new still is one picture; everything else is reused.
  const known = job.input.edit?.stills || {};
  const fresh = Object.entries(clean.stills || {}).filter(([k, v]) => known[k]?.prompt !== v.prompt).length;
  const usd = +(fresh * (() => { try { return Number(providerFor('image', FRAME_MODEL).estimate({ resolution: '1K' }, FRAME_MODEL)) || 0; } catch { return 0; } })()).toFixed(3);
  if (usd > 0 && edit.confirm !== true) return { estimate_usd: usd };
  const next = await submitJob({ kind: job.kind, model: job.model, brand_id: job.brand_id, batch_id: job.batch_id, input: { ...job.input, edit: { ...(job.input.edit || {}), ...clean }, retry_of: job.input.retry_of || job.id } });
  return { job: next, estimate_usd: usd };
}
