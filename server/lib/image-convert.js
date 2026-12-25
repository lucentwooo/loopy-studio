// Image → JPEG for previews and model inputs. sips is fast on macOS; everywhere else (and for formats sips
// refuses) ffmpeg does the same job.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const pexec = promisify(execFile);

/** Writes `src` as a JPEG to `out`. max: longest side in pixels (0 = keep size). quality: 1..100. */
export async function toJpeg(src, out, { max = 0, quality = 85, timeout = 60000 } = {}) {
  if (process.platform === 'darwin') {
    const args = ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality)];
    if (max) args.push('-Z', String(max));
    try { await pexec('sips', [...args, src, '--out', out], { timeout }); return out; } catch { /* fall back to ffmpeg */ }
  }
  const vf = max ? ['-vf', `scale='min(${max},iw)':'min(${max},ih)':force_original_aspect_ratio=decrease`] : [];
  const q = Math.max(2, Math.min(31, Math.round(2 + ((100 - quality) * 29) / 100))); // ffmpeg JPEG scale: 2 best, 31 worst
  await pexec('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, ...vf, '-frames:v', '1', '-q:v', String(q), out], { timeout });
  return out;
}
