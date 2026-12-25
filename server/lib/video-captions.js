// Burned-in word-group captions. This ffmpeg build has no libass/drawtext, so each caption group is
// drawn as a transparent PNG with Pillow (system python3) and laid over the video with one overlay
// filter fed by a concat list of timed images.
import fs from 'node:fs';
import path from 'node:path';
import { run, ffmpeg, probeVideo } from './video-ffmpeg.js';
import { captionGroups } from './video-whisper.js';

export const CAPTION_STYLES = [
  { id: 'bold', label: 'Bold', desc: 'White, black outline, lower third' },
  { id: 'yellow', label: 'Highlight', desc: 'Yellow, black outline' },
  { id: 'boxed', label: 'Boxed', desc: 'White on a black box' },
  { id: 'minimal', label: 'Minimal', desc: 'Small white with shadow' },
];

const FONTS = [
  '/System/Library/Fonts/Supplemental/Arial Black.ttf',
  '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
  '/Library/Fonts/Arial Bold.ttf',
  '/System/Library/Fonts/Helvetica.ttc',
];

const PY = String.raw`
import json, sys
from PIL import Image, ImageDraw, ImageFont
spec = json.load(open(sys.argv[1]))
W, H = spec['width'], spec['height']
style = spec['style']
font_path = spec['font']
base = spec['size']
def font(sz):
    try: return ImageFont.truetype(font_path, sz)
    except Exception: return ImageFont.load_default()
def wrap(text, f, maxw, draw):
    words = text.split()
    if draw.textlength(text, font=f) <= maxw or len(words) < 2:
        return [text]
    # Two balanced lines: pick the split with the narrowest widest line.
    best = None
    for i in range(1, len(words)):
        a, b = ' '.join(words[:i]), ' '.join(words[i:])
        w = max(draw.textlength(a, font=f), draw.textlength(b, font=f))
        if best is None or w < best[0]: best = (w, [a, b])
    return best[1]
def fit(text, sz, d):
    # Prefer one line if a slightly smaller font fits.
    f = font(sz)
    if d.textlength(text, font=f) > W * 0.86:
        small = int(sz * 0.84)
        fs = font(small)
        if d.textlength(text, font=fs) <= W * 0.86: return small, fs, [text]
    return sz, f, wrap(text, f, W * 0.84, d)
Image.new('RGBA', (W, H), (0, 0, 0, 0)).save(spec['blank'])
for g in spec['groups']:
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    text = g['text'].upper() if style in ('bold', 'yellow', 'boxed') else g['text']
    sz, f, lines = fit(text, base, d)
    while any(d.textlength(l, font=f) > W * 0.9 for l in lines) and sz > 18:
        sz -= 2; f = font(sz); lines = wrap(text, f, W * 0.84, d)
    stroke = max(2, int(sz * (0.13 if style != 'minimal' else 0.0)))
    lh = int(sz * 1.18)
    total = lh * len(lines)
    # Two lines low in the frame move up rather than run off it.
    y = min(int(H * g.get('y', spec['y'])) - total // 2, int(H * 0.975) - total)
    fill = (255, 214, 0, 255) if style == 'yellow' else (255, 255, 255, 255)
    for i, line in enumerate(lines):
        tw = d.textlength(line, font=f)
        x = (W - tw) / 2
        ly = y + i * lh
        if style == 'boxed':
            pad = int(sz * 0.28)
            d.rounded_rectangle([x - pad, ly - pad * 0.6, x + tw + pad, ly + lh - pad * 0.2], radius=int(sz * 0.25), fill=(0, 0, 0, 215))
            d.text((x, ly), line, font=f, fill=fill)
        elif style == 'minimal':
            d.text((x + 2, ly + 3), line, font=f, fill=(0, 0, 0, 170))
            d.text((x, ly), line, font=f, fill=fill)
        else:
            d.text((x, ly), line, font=f, fill=fill, stroke_width=stroke, stroke_fill=(0, 0, 0, 255))
    img.save(g['file'])
print('ok')
`;

/** Splits a group where the picture cuts, so each part can sit where its own shot leaves room. */
export function splitAtCuts(groups, cuts = [], min = 0.15) {
  return groups.flatMap((g) => {
    const inside = cuts.filter((c) => c > g.start + min && c < g.end - min).sort((a, b) => a - b);
    return [g.start, ...inside].map((start, i) => ({ ...g, start, end: inside[i] ?? g.end }));
  });
}

/**
 * Burns captions into `input` → `out`. `words` come from transcribeFile(). Returns the caption groups used.
 * style: bold | yellow | boxed | minimal. position: 0..1 vertical centre (default lower third), or a function of the group.
 */
export async function burnCaptions(input, words, out, { style = 'bold', position, cuts = [] } = {}) {
  const info = await probeVideo(input);
  const groups = splitAtCuts(captionGroups(words || []), cuts);
  if (!groups.length) { fs.copyFileSync(input, out); return { groups: [] }; }
  const dir = out + '-caps';
  fs.mkdirSync(dir, { recursive: true });
  try {
    const W = info.width, H = info.height;
    const portrait = H > W;
    const size = Math.round((portrait ? W * 0.078 : H * 0.075) * (style === 'minimal' ? 0.78 : 1));
    const font = FONTS.find((f) => fs.existsSync(f)) || FONTS[0];
    const spec = {
      width: W, height: H, style, font, size, y: typeof position === 'number' ? position : (portrait ? 0.7 : 0.82), blank: path.join(dir, 'blank.png'),
      groups: groups.map((g, i) => ({ text: g.text, ...(typeof position === 'function' ? { y: position(g, groups) } : {}), file: path.join(dir, `g${i}.png`) })),
    };
    fs.writeFileSync(path.join(dir, 'spec.json'), JSON.stringify(spec));
    const pyFile = path.join(dir, 'render.py');
    fs.writeFileSync(pyFile, PY);
    try { await run('python3', [pyFile, path.join(dir, 'spec.json')], { timeoutMs: 5 * 60 * 1000 }); }
    catch (e) { throw new Error(`Caption rendering needs python3 with Pillow (python3 -m pip install --user pillow): ${e.message}`); }

    // Timed image list: blank between groups, each group for its window.
    const lines = ['ffconcat version 1.0'];
    let t = 0;
    const add = (file, dur) => { if (dur > 0.001) { lines.push(`file '${file.replace(/'/g, "'\\''")}'`, `duration ${dur.toFixed(3)}`); t += dur; } };
    groups.forEach((g, i) => {
      add(spec.blank, g.start - t);
      add(spec.groups[i].file, g.end - Math.max(t, g.start));
    });
    add(spec.blank, Math.max(0.1, info.duration - t));
    lines.push(`file '${spec.blank}'`);
    const list = path.join(dir, 'list.txt');
    fs.writeFileSync(list, lines.join('\n') + '\n');
    await ffmpeg([
      '-i', input, '-f', 'concat', '-safe', '0', '-i', list,
      '-filter_complex', '[1:v]format=rgba,setpts=PTS-STARTPTS[c];[0:v][c]overlay=0:0:eof_action=pass:format=auto,format=yuv420p[v]',
      '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-movflags', '+faststart', '-c:a', 'copy', '-t', String(info.duration), out,
    ]);
    return { groups };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
