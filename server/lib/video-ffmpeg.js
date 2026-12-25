// ffmpeg/ffprobe helpers for the video module: probing, silence cuts, upscale, trim, frames,
// clip normalising, concat and voiceover mixing. Everything runs locally and writes to temp files.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { config } from './env.js';
import { id } from './db.js';

export const TMP_DIR = path.join(config.dataDir, 'tmp', 'video');

/** Creates a fresh temp folder. Call cleanup() when done. */
export function tmpDir(prefix = 'v') {
  const dir = path.join(TMP_DIR, `${prefix}-${id()}`);
  fs.mkdirSync(dir, { recursive: true });
  return { dir, file: (name) => path.join(dir, name), cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

/** Runs a binary and resolves with { stdout, stderr }. Rejects with the tail of stderr on failure. */
export function run(bin, args, { timeoutMs = 20 * 60 * 1000, cwd } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    p.stdout.on('data', (d) => { stdout += d; if (stdout.length > 20e6) stdout = stdout.slice(-10e6); });
    p.stderr.on('data', (d) => { stderr += d; if (stderr.length > 4e6) stderr = stderr.slice(-2e6); });
    const t = setTimeout(() => { p.kill('SIGKILL'); reject(new Error(`${bin} timed out`)); }, timeoutMs);
    p.on('error', (e) => { clearTimeout(t); reject(new Error(`${bin} failed to start: ${e.message}`)); });
    p.on('close', (code) => {
      clearTimeout(t);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${bin} exited ${code}: ${stderr.trim().split('\n').slice(-4).join(' | ').slice(0, 600)}`));
    });
  });
}

export const ffmpeg = (args, opts) => run('ffmpeg', ['-hide_banner', '-nostdin', '-y', '-loglevel', 'error', ...args], opts);

// A small queue so several edits do not swamp the machine.
let active = 0;
const waiters = [];
export async function withSlot(fn, max = 2) {
  if (active >= max) await new Promise((r) => waiters.push(r));
  active++;
  try { return await fn(); } finally { active--; waiters.shift()?.(); }
}

/** Width, height, duration, fps and whether there is an audio track. */
export async function probeVideo(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', file]);
  const j = JSON.parse(stdout);
  const v = (j.streams || []).find((s) => s.codec_type === 'video');
  const a = (j.streams || []).find((s) => s.codec_type === 'audio');
  let fps = 30;
  if (v?.r_frame_rate) { const [n, d] = v.r_frame_rate.split('/').map(Number); if (n && d) fps = n / d; }
  return { width: v?.width || 0, height: v?.height || 0, duration: Number(j.format?.duration) || 0, fps: Math.min(60, Math.round(fps * 100) / 100), hasAudio: !!a, hasVideo: !!v };
}

const X264 = (crf = 20) => ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
const AAC = ['-c:a', 'aac', '-b:a', '160k', '-ar', '48000'];

/** Returns silent stretches longer than minSilence seconds: [{start,end}]. */
export async function detectSilences(file, { noise = '-32dB', minSilence = 0.35 } = {}) {
  const info = await probeVideo(file);
  if (!info.hasAudio) return [];
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostdin', '-i', file, '-af', `silencedetect=noise=${noise}:d=${minSilence}`, '-vn', '-f', 'null', '-']);
  const out = [];
  let start = null;
  for (const line of stderr.split('\n')) {
    const s = line.match(/silence_start: (-?[\d.]+)/);
    if (s) start = Math.max(0, Number(s[1]));
    const e = line.match(/silence_end: ([\d.]+)/);
    if (e && start !== null) { out.push({ start, end: Number(e[1]) }); start = null; }
  }
  if (start !== null) out.push({ start, end: info.duration });
  return out;
}

/** Turns silences into the ranges to keep, leaving `pad` seconds of breathing room around speech. */
export function keepRanges(silences, duration, { pad = 0.08, minKeep = 0.12 } = {}) {
  const keep = [];
  let cursor = 0;
  for (const s of silences) {
    const cutStart = s.start <= 0.01 ? 0 : s.start + pad;
    const cutEnd = s.end >= duration - 0.01 ? duration : s.end - pad;
    if (cutEnd - cutStart < 0.2) continue;
    if (cutStart - cursor >= minKeep) keep.push({ start: cursor, end: cutStart });
    cursor = cutEnd;
  }
  if (duration - cursor >= minKeep) keep.push({ start: cursor, end: duration });
  return keep.map((r) => ({ start: +r.start.toFixed(3), end: +r.end.toFixed(3) }));
}

/** Clamps keep-ranges to [0, duration] and drops ranges that end up empty (or start after the clip ends). */
export function clampSegments(ranges, duration) {
  const d = Number(duration) > 0 ? Number(duration) : Infinity;
  return (ranges || [])
    .map((r) => ({ start: Math.max(0, Number(r.start) || 0), end: Math.min(d, Number(r.end)) }))
    .filter((r) => Number.isFinite(r.end) && r.end - r.start > 0.04);
}

/** Keeps only the given time ranges (in order) and joins them. Re-encodes. */
export async function cutSegments(input, ranges, out) {
  const info = await probeVideo(input);
  const rs = clampSegments(ranges, info.duration);
  if (!rs.length) throw Object.assign(new Error('Nothing left to keep: the kept parts are outside the video'), { status: 400 });
  const parts = [];
  const labels = [];
  rs.forEach((r, i) => {
    parts.push(`[0:v]trim=start=${r.start}:end=${r.end},setpts=PTS-STARTPTS[v${i}]`);
    if (info.hasAudio) parts.push(`[0:a]atrim=start=${r.start}:end=${r.end},asetpts=PTS-STARTPTS[a${i}]`);
    labels.push(info.hasAudio ? `[v${i}][a${i}]` : `[v${i}]`);
  });
  parts.push(`${labels.join('')}concat=n=${rs.length}:v=1:a=${info.hasAudio ? 1 : 0}[v]${info.hasAudio ? '[a]' : ''}`);
  const script = out + '.filter.txt';
  fs.writeFileSync(script, parts.join(';\n'));
  await ffmpeg(['-i', input, '-filter_complex_script', script, '-map', '[v]', ...(info.hasAudio ? ['-map', '[a]', ...AAC] : []), ...X264(18), out]);
  fs.rmSync(script, { force: true });
  return { kept: rs, duration: rs.reduce((s, r) => s + r.end - r.start, 0) };
}

export async function removeSilence(input, out, opts = {}) {
  const info = await probeVideo(input);
  const silences = await detectSilences(input, opts);
  const keep = keepRanges(silences, info.duration);
  const removed = info.duration - keep.reduce((s, r) => s + r.end - r.start, 0);
  if (!silences.length || removed < 0.1) { fs.copyFileSync(input, out); return { silences: [], removed: 0 }; }
  await cutSegments(input, keep, out);
  return { silences, removed: +removed.toFixed(2) };
}

/** Lanczos upscale: to 1080 wide, or 2x (max 2160) when already 1080+. */
export async function upscale(input, out) {
  const info = await probeVideo(input);
  const w = info.width < 1080 ? 1080 : Math.min(info.width * 2, 2160);
  await ffmpeg(['-i', input, '-vf', `scale=${w}:-2:flags=lanczos`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'copy', out]);
  return { width: w };
}

export async function trim(input, out, start = 0, end) {
  const info = await probeVideo(input);
  const e = Math.min(end ?? info.duration, info.duration);
  const s = Math.max(0, Math.min(start, e - 0.1));
  await ffmpeg(['-ss', String(s), '-i', input, '-t', String(e - s), ...X264(18), ...(info.hasAudio ? AAC : []), out]);
  return { start: s, end: e };
}

export async function mute(input, out) {
  await ffmpeg(['-i', input, '-c:v', 'copy', '-an', out]);
}

export async function extractAudio(input, wavOut) {
  await ffmpeg(['-i', input, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wavOut]);
}

/** One JPEG with n evenly spaced frames side by side (timeline thumbnails). */
export async function frameStrip(input, out, { n = 12, height = 90 } = {}) {
  const info = await probeVideo(input);
  const step = Math.max(0.05, info.duration / n);
  await ffmpeg(['-i', input, '-vf', `fps=1/${step},scale=-2:${height},tile=${n}x1`, '-frames:v', '1', '-q:v', '4', out]);
  return { n, duration: info.duration };
}

/** Grabs up to `max` keyframes using scene detection, padded with evenly spaced frames. Returns [{t, file}]. */
export async function keyframes(input, dir, { max = 8, width = 512 } = {}) {
  const info = await probeVideo(input);
  max = Math.min(max, Math.max(3, Math.ceil(info.duration / 1.5)));
  const times = new Set([0.2]);
  try {
    const { stderr } = await run('ffmpeg', ['-hide_banner', '-nostdin', '-i', input, '-vf', "select='gt(scene,0.3)',showinfo", '-an', '-f', 'null', '-']);
    for (const m of stderr.matchAll(/pts_time:([\d.]+)/g)) times.add(Number(m[1]) + 0.15);
  } catch { /* scene detect is best effort */ }
  let list = [...times].filter((t) => t < info.duration - 0.05).sort((a, b) => a - b);
  // Merge cuts closer than 1s, then fill gaps so long takes still get frames.
  list = list.filter((t, i) => i === 0 || t - list[i - 1] > 1);
  const even = Array.from({ length: max }, (_, i) => (info.duration * (i + 0.5)) / max);
  for (const t of even) if (list.length < max && !list.some((x) => Math.abs(x - t) < info.duration / (max * 2))) list.push(t);
  list.sort((a, b) => a - b);
  if (list.length > max) { const stride = list.length / max; list = Array.from({ length: max }, (_, i) => list[Math.floor(i * stride)]); }
  const out = [];
  for (const [i, t] of list.entries()) {
    const file = path.join(dir, `kf-${i}.jpg`);
    await ffmpeg(['-ss', t.toFixed(2), '-i', input, '-frames:v', '1', '-vf', `scale=${width}:-2`, '-q:v', '3', file]);
    if (fs.existsSync(file)) out.push({ t: +t.toFixed(2), file });
  }
  return out;
}

/** Re-encodes a clip to an exact size/fps with a stereo audio track (adds silence when missing). Crops to fill. */
export async function normalizeClip(input, out, { width = 720, height = 1280, fps = 30, duration } = {}) {
  const info = await probeVideo(input);
  const vf = `scale=${width}:${height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${width}:${height},setsar=1,fps=${fps},format=yuv420p`;
  const args = ['-i', input];
  if (!info.hasAudio) args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
  args.push('-vf', vf, '-map', '0:v:0', '-map', info.hasAudio ? '0:a:0' : '1:a:0', '-ac', '2', ...X264(18), ...AAC);
  if (duration) args.push('-t', String(duration));
  else if (!info.hasAudio) args.push('-shortest');
  args.push(out);
  await ffmpeg(args);
}

/** Concatenates clips that were normalised to the same size/fps. */
export async function concatClips(files, out) {
  const parts = files.map((_, i) => `[${i}:v][${i}:a]`).join('');
  await ffmpeg([...files.flatMap((f) => ['-i', f]), '-filter_complex', `${parts}concat=n=${files.length}:v=1:a=1[v][a]`, '-map', '[v]', '-map', '[a]', ...X264(18), ...AAC, out]);
}

/**
 * Lays a voiceover over a video. The original audio is ducked under the voice (sidechain) and kept at
 * `bed` volume. The video is extended with its last frame if the voice runs longer.
 */
export async function mixVoiceover(video, voice, out, { bed = 0.35, voiceGain = 1.0 } = {}) {
  const v = await probeVideo(video);
  const a = await probeVideo(voice);
  const total = Math.max(v.duration, a.duration + 0.3);
  const pad = total - v.duration > 0.05 ? `tpad=stop_mode=clone:stop_duration=${(total - v.duration).toFixed(2)}` : 'null';
  let fc;
  if (v.hasAudio) {
    fc = [
      `[0:v]${pad}[v]`,
      `[1:a]aresample=48000,volume=${voiceGain},apad=whole_dur=${total.toFixed(2)},asplit=2[vo][sc]`,
      `[0:a]aresample=48000,volume=${bed},apad=whole_dur=${total.toFixed(2)}[bg]`,
      `[bg][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=300[duck]`,
      `[duck][vo]amix=inputs=2:duration=longest:normalize=0[a]`,
    ].join(';');
  } else {
    fc = `[0:v]${pad}[v];[1:a]aresample=48000,volume=${voiceGain},apad=whole_dur=${total.toFixed(2)}[a]`;
  }
  await ffmpeg(['-i', video, '-i', voice, '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-t', total.toFixed(2), ...X264(18), ...AAC, out]);
  return { duration: total };
}

/** Grabs one frame as JPEG (poster / vision input). */
export async function frameAt(input, t, out, width = 720) {
  await ffmpeg(['-ss', String(Math.max(0, t)), '-i', input, '-frames:v', '1', '-vf', `scale=${width}:-2`, '-q:v', '3', out]);
  return out;
}

/**
 * Real pack end card: the last seconds cross-fade to the real product photo (a cut-out PNG) over a blurred,
 * darkened copy of the closing shot, with a soft shadow and a slow push-in. Audio is untouched.
 * AI video models garble small pack text; this guarantees the final frame shows the true label.
 */
export async function packEndCard(input, packFile, out, { seconds, scale } = {}) {
  const v = await probeVideo(input);
  const d = Math.max(1.2, Math.min(Number(seconds) || 2.5, v.duration / 3));
  const x = 0.06; // near-hard cut: a long dissolve ghosts the generated label over the real one
  const start = Math.max(0, v.duration - d - x);
  const fps = Math.round(v.fps || 24) || 24;
  const packH = Math.round(v.height * (Number(scale) || 0.52)) & ~1;
  const len = (v.duration - start).toFixed(3);
  const filter = [
    `[0:v]split[main][tail]`,
    `[tail]trim=start=${start.toFixed(3)},setpts=PTS-STARTPTS,gblur=sigma=30,eq=brightness=-0.16:saturation=0.75[bg]`,
    `[1:v]format=rgba,scale=w=-2:h='trunc(${packH}*(0.93+0.07*min(t/${len},1))/2)*2':eval=frame,split[pk][pk2]`,
    `[pk2]colorchannelmixer=rr=0:gg=0:bb=0:aa=0.5,gblur=sigma=22[sh]`,
    `[bg][sh]overlay=x=(W-w)/2+${Math.round(v.width * 0.02)}:y=(H-h)/2-H*0.02:shortest=1[bg2]`,
    `[bg2][pk]overlay=x=(W-w)/2:y=(H-h)/2-H*0.05:shortest=1,format=yuv420p,setsar=1[card]`,
    `[main]format=yuv420p,setsar=1[m]`,
    `[m][card]xfade=transition=fade:duration=${x}:offset=${start.toFixed(3)}[v]`,
  ].join(';');
  await ffmpeg(['-i', input, '-loop', '1', '-framerate', String(fps), '-t', len, '-i', packFile,
    '-filter_complex', filter, '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'copy', '-movflags', '+faststart', out]);
  return { seconds: +(v.duration - start).toFixed(2) };
}

/**
 * Real pack in the closing shot: tracks the generated pack in the last shot and composites the real pack photo
 * over it (light-matched, occlusion-aware), so the ad ends on the true label standing in the scene.
 * Needs the OpenCV env (`npm run setup:cv`). Returns { ok, start, end } or { ok:false, reason }.
 */
export async function realPackInShot(input, packFile, out, { cuts = [], natural = false } = {}) {
  const py = path.join(config.dataDir, 'pyenv', 'bin', 'python');
  if (!fs.existsSync(py)) return { ok: false, reason: 'OpenCV env not installed (npm run setup:cv)' };
  const script = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/pack_replace.py');
  try {
    const r = await run(py, [script, input, packFile, out, cuts.map((c) => c.toFixed(3)).join(','), natural ? 'natural' : ''], { timeoutMs: 10 * 60 * 1000 });
    const line = String(r.stdout || '').trim().split('\n').pop();
    return JSON.parse(line);
  } catch (e) {
    const m = /\{.*"ok".*\}/.exec(String(e.stdout || e.message || ''));
    return m ? JSON.parse(m[0]) : { ok: false, reason: String(e.message || e).slice(0, 200) };
  }
}

/**
 * Small repairs to one shot, free: wipe stray lettering, clean a dish, show a collapsible pack flat, take out a colour cast.
 * Needs the OpenCV env. Returns { ok, fixes } or { ok:false, reason }.
 */
export async function touchUp(input, out, fixes) {
  const py = path.join(config.dataDir, 'pyenv', 'bin', 'python');
  if (!fs.existsSync(py)) return { ok: false, reason: 'OpenCV env not installed (npm run setup:cv)' };
  const spec = out + '.json';
  fs.writeFileSync(spec, JSON.stringify(fixes));
  try {
    const r = await run(py, [path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/shot_touchup.py'), input, out, spec], { timeoutMs: 10 * 60 * 1000 });
    return JSON.parse(String(r.stdout || '').trim().split('\n').pop());
  } catch (e) { return { ok: false, reason: String(e.message || e).slice(0, 200) }; }
}

/** Ends a product video on the real pack: in the closing shot when it can be tracked, else as an end card. */
export async function realPackEnding(input, packFile, out) {
  const r = await realPackInShot(input, packFile, out);
  if (r.ok) return { mode: 'in_shot', ...r };
  const c = await packEndCard(input, packFile, out);
  return { mode: 'end_card', reason: r.reason, ...c };
}
