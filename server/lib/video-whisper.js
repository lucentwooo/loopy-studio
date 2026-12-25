// Local speech-to-text with whisper-cli (whisper.cpp). Produces word timings for captions and cuts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { env, config } from './env.js';
import { run, extractAudio, tmpDir, probeVideo } from './video-ffmpeg.js';
import { db } from './db.js';

// Default: <data dir>/models/ggml-small.en.bin (`npm run setup:whisper` downloads it). LB_WHISPER_MODEL overrides.
export const WHISPER_MODEL_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.en.bin';
export const WHISPER_MODEL = () => env('LB_WHISPER_MODEL', path.join(config.dataDir, 'models', 'ggml-small.en.bin'));
export const whisperModelFix = (model = WHISPER_MODEL()) => `npm run setup:whisper (or: curl -L --create-dirs -o "${model}" ${WHISPER_MODEL_URL}), or set LB_WHISPER_MODEL to a model you already have`;

/** Settings key `dictionary`: [{from, to}] word replacements applied to transcripts and captions. */
export function getDictionary() {
  try {
    const r = db.prepare("SELECT value FROM settings WHERE key='dictionary'").get();
    const v = r ? JSON.parse(r.value) : [];
    return Array.isArray(v) ? v.filter((d) => d && d.from) : [];
  } catch { return []; }
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function applyDictionary(text, dict = getDictionary()) {
  let t = text;
  for (const d of dict) t = t.replace(new RegExp(`(^|[^\\w])${esc(d.from)}(?=$|[^\\w])`, 'gi'), (_, pre) => pre + (d.to ?? ''));
  return t;
}

const ms = (o) => (o ?? 0) / 1000;

/**
 * Transcribes a media file. Returns { text, words:[{text,start,end}], segments:[{start,end,text}], sentences:[...], duration }.
 * Words are rebuilt from whisper tokens (a token without a leading space continues the previous word).
 */
export async function transcribeFile(file, { dictionary = getDictionary() } = {}) {
  const info = await probeVideo(file).catch(() => ({ hasAudio: true, duration: 0 }));
  if (!info.hasAudio) return { text: '', words: [], segments: [], sentences: [], duration: info.duration, note: 'No audio track' };
  const model = WHISPER_MODEL();
  if (!fs.existsSync(model)) throw new Error(`Whisper model not found at ${model}. Download it with: ${whisperModelFix(model)}`);
  const t = tmpDir('wh');
  try {
    const wav = t.file('a.wav');
    await extractAudio(file, wav);
    await run('whisper-cli', ['-m', model, '-f', wav, '-ojf', '-of', t.file('out'), '-np', '-t', String(Math.max(2, Math.min(8, os.cpus().length - 2)))], { timeoutMs: 30 * 60 * 1000 });
    const j = JSON.parse(fs.readFileSync(t.file('out.json'), 'utf8'));
    const words = [];
    const segments = [];
    for (const seg of j.transcription || []) {
      const segText = (seg.text || '').trim();
      if (segText) segments.push({ start: ms(seg.offsets?.from), end: ms(seg.offsets?.to), text: segText });
      for (const tok of seg.tokens || []) {
        const raw = tok.text || '';
        if (!raw || /^\[_?[A-Z_]+_?\]$/.test(raw.trim()) || raw.startsWith('[_')) continue;
        const start = ms(tok.offsets?.from), end = ms(tok.offsets?.to);
        const startsWord = /^\s/.test(raw) || !words.length;
        const piece = raw.trim();
        if (!piece) continue;
        if (startsWord && !/^[.,!?;:'")\]-]/.test(piece)) words.push({ text: piece, start, end });
        else { const w = words[words.length - 1]; w.text += piece; w.end = Math.max(w.end, end); }
      }
    }
    // Clamp odd timings (whisper sometimes stretches a token across a pause).
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const next = words[i + 1];
      if (next && w.end > next.start) w.end = next.start;
      const maxLen = 0.35 + w.text.length * 0.09;
      if (w.end - w.start > maxLen) w.start = Math.max(w.start, w.end - maxLen);
      if (w.end <= w.start) w.end = w.start + 0.12;
      w.start = +w.start.toFixed(2); w.end = +w.end.toFixed(2);
      if (dictionary.length) w.text = applyDictionary(w.text, dictionary);
    }
    const clean = words.filter((w) => w.text.trim());
    const text = applyDictionary(clean.map((w) => w.text).join(' ').replace(/\s+([.,!?;:])/g, '$1'), dictionary);
    return { text, words: clean, segments, sentences: sentencesOf(clean), duration: info.duration };
  } finally { t.cleanup(); }
}

/** Groups words into sentences (punctuation or long pauses). */
export function sentencesOf(words) {
  const out = [];
  let cur = [];
  const flush = () => { if (cur.length) out.push({ start: cur[0].start, end: cur[cur.length - 1].end, text: cur.map((w) => w.text).join(' ') }); cur = []; };
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (/[.!?]$/.test(w.text) || (next && next.start - w.end > 0.8) || cur.length >= 30) flush();
  });
  flush();
  return out;
}

/** Caption groups of up to `max` words, broken at punctuation and pauses. */
export function captionGroups(words, { max = 4, maxChars = 24 } = {}) {
  const groups = [];
  let cur = [];
  const flush = () => { if (cur.length) groups.push({ start: cur[0].start, end: cur[cur.length - 1].end, text: cur.map((w) => w.text).join(' ') }); cur = []; };
  words.forEach((w, i) => {
    const next = words[i + 1];
    const chars = cur.reduce((s, x) => s + x.text.length + 1, 0) + w.text.length;
    if (cur.length && chars > maxChars) flush();
    cur.push(w);
    if (cur.length >= max || /[.!?,;:]$/.test(w.text) || (next && next.start - w.end > 0.5)) flush();
  });
  flush();
  // A phrase never leaves its last word alone on screen ("Cheap black socks never" / "last,"): it joins the words before it.
  for (let i = groups.length - 1; i > 0; i--) {
    const g = groups[i], p = groups[i - 1];
    if (/\s/.test(g.text) || /[.!?,;:]$/.test(p.text) || g.start - p.end > 0.5 || p.text.length + g.text.length + 1 > maxChars * 1.4) continue;
    groups.splice(i - 1, 2, { start: p.start, end: g.end, text: `${p.text} ${g.text}` });
  }
  // Hold each group until the next starts when the gap is small, so captions do not flicker.
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i], n = groups[i + 1];
    if (n && n.start - g.end < 0.35) g.end = n.start;
    if (g.end - g.start < 0.3) g.end = g.start + 0.3;
    if (n && g.end > n.start) g.end = n.start;
  }
  return groups;
}

/** SRT text from caption groups (for downloads). With `duration`, no cue starts or ends after the video. */
export function toSrt(groups, { duration } = {}) {
  const ts = (s) => { const d = new Date(Math.max(0, s) * 1000); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}:${String(d.getUTCSeconds()).padStart(2, '0')},${String(d.getUTCMilliseconds()).padStart(3, '0')}`; };
  const end = Number(duration) > 0 ? Number(duration) : Infinity;
  const cues = groups.filter((g) => g.start < end).map((g) => ({ ...g, end: Math.min(g.end, end) }));
  return cues.map((g, i) => `${i + 1}\n${ts(g.start)} --> ${ts(g.end)}\n${g.text}\n`).join('\n');
}

// ---------- Script-aligned captions ----------
// Speech recognition mishears brand words and slang ("scoons", "break is sorted"). When we know the script,
// captions use the script's words with the recognised timings (global alignment, fuzzy word match).

const NUM = { 0: 'zero', 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 15: 'fifteen', 18: 'eighteen', 20: 'twenty', 30: 'thirty' };
const norm = (w) => { const s = String(w).toLowerCase().replace(/[^a-z0-9']/g, ''); return NUM[s] || s; };
function sim(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  // Levenshtein ratio
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - d[m][n] / Math.max(m, n);
}

/** Dialogue lines from a shot prompt: text inside {"..."} or {voice-over: "..."} blocks, in order. */
export function scriptFromPrompt(prompt) {
  const out = [];
  const re = /\{[^{}"]*"([^"]+)"[^{}]*\}/g;
  let m;
  while ((m = re.exec(String(prompt || '')))) out.push(m[1].trim());
  return out.join(' ');
}

/**
 * Returns caption words: the script's words, timed from the recognised words. Falls back to the recognised
 * words when the script and the audio don't match well enough (under 55% of script words aligned).
 */
export function alignToScript(words, script) {
  const sw = String(script || '').split(/\s+/).filter(Boolean);
  if (!sw.length || !words?.length) return words || [];
  const A = words.map((w) => norm(w.text)), B = sw.map(norm);
  const n = A.length, m = B.length, GAP = -0.4;
  const S = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const P = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1)); // 1 diag, 2 up (skip heard), 3 left (skip script)
  for (let i = 1; i <= n; i++) { S[i][0] = i * GAP; P[i][0] = 2; }
  for (let j = 1; j <= m; j++) { S[0][j] = j * GAP; P[0][j] = 3; }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const s = sim(A[i - 1], B[j - 1]);
    const diag = S[i - 1][j - 1] + (s >= 0.5 ? s : -0.6), up = S[i - 1][j] + GAP, left = S[i][j - 1] + GAP;
    if (diag >= up && diag >= left) { S[i][j] = diag; P[i][j] = 1; } else if (up >= left) { S[i][j] = up; P[i][j] = 2; } else { S[i][j] = left; P[i][j] = 3; }
  }
  const match = new Array(m).fill(-1); // script index -> heard index
  const heardFor = new Array(m).fill(null).map(() => []);
  let i = n, j = m, good = 0;
  while (i > 0 || j > 0) {
    const p = P[i][j];
    if (i > 0 && j > 0 && p === 1) { match[j - 1] = i - 1; heardFor[j - 1].push(i - 1); if (sim(A[i - 1], B[j - 1]) >= 0.5) good++; i--; j--; }
    else if (i > 0 && (p === 2 || j === 0)) { // extra heard word ("break IS sorted"): give its time to the next matched script word
      if (j < m) heardFor[j].push(i - 1); i--;
    } else j--;
  }
  if (good / m < 0.55) return words;
  const out = sw.map((text, k) => {
    const hs = heardFor[k].length ? heardFor[k] : match[k] >= 0 ? [match[k]] : [];
    if (!hs.length) return { text, start: null, end: null };
    return { text, start: Math.min(...hs.map((h) => words[h].start)), end: Math.max(...hs.map((h) => words[h].end)) };
  });
  // Unheard script words borrow time from their neighbours.
  for (let k = 0; k < out.length; k++) if (out[k].start == null) {
    const prev = out.slice(0, k).reverse().find((w) => w.end != null), next = out.slice(k + 1).find((w) => w.start != null);
    const s = prev ? prev.end : next ? Math.max(0, next.start - 0.3) : 0;
    const e = next ? next.start : s + 0.3;
    out[k] = { ...out[k], start: s, end: Math.max(s + 0.05, e) };
  }
  // Whisper sometimes stamps a word long before the rest of its sentence ("two" at 4.5s, "scoops" at 6.2s,
  // spoken together at 6.0s), which flashes a lone caption over silence. Inside a sentence, a word that ends
  // more than 0.7s before the next one is pulled up against it.
  for (let k = out.length - 2; k >= 0; k--) {
    const w = out[k], nx = out[k + 1];
    if (/[.?!]$/.test(w.text) || nx.start - w.end <= 0.7) continue;
    const dur = Math.min(0.35, Math.max(0.12, w.end - w.start));
    out[k] = { ...w, start: Math.max(0, nx.start - dur), end: nx.start };
  }
  return out;
}
