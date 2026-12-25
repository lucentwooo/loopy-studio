// The closing card of an ad: the real product photo, crisp, on a clean field with the brand line set as a
// title, easing in slowly. Drawn with Pillow (this ffmpeg build has no drawtext) and cut onto the end of the edit.
import fs from 'node:fs';
import path from 'node:path';
import { run, ffmpeg, probeVideo } from './video-ffmpeg.js';

const FONTS = [
  '/System/Library/Fonts/Supplemental/Arial Black.ttf',
  '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
  '/Library/Fonts/Arial Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
];

const PY = String.raw`
import json, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageStat
s = json.load(open(sys.argv[1]))
W, H = s['width'], s['height']
pack = Image.open(s['pack']).convert('RGBA')
a = pack.getchannel('A')
corners = [(0, 0), (pack.width - 1, 0), (0, pack.height - 1), (pack.width - 1, pack.height - 1)]
cut_out = min(a.getpixel(c) for c in corners) < 250
def lum(c): return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255
def hexrgb(h):
    h = h.strip().lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) if len(h) == 6 else None
if not cut_out:
    # A photo on its own background: use that background so the photo sits in the card without a seam.
    px = [pack.getpixel(c)[:3] for c in corners]
    bg = tuple(sum(p[i] for p in px) // 4 for i in range(3))
else:
    mean = ImageStat.Stat(pack.convert('RGB'), mask=a).mean
    dark_pack = lum(mean) < 0.45
    bg = None
    for h in s.get('colors') or []:
        c = hexrgb(h)
        if c and abs(lum(c) - lum(mean)) > 0.35: bg = c; break
    if bg is None: bg = (242, 238, 232) if dark_pack else (22, 22, 22)
scene = bool(s.get('scene'))
ink = (17, 17, 17) if lum(bg) > 0.55 and not scene else (250, 250, 250)
card = Image.new('RGBA', (W, H), (0, 0, 0, 0) if scene else bg + (255,))
d = ImageDraw.Draw(card)
portrait = H > W
if scene:
    # Over the closing shot: a soft shade at the top so the title reads on any picture; the pack stays in the scene.
    sh = Image.new('L', (1, H), 0)
    for yy in range(H):
        t = max(0.0, 1 - yy / (H * 0.3))
        sh.putpixel((0, yy), int(150 * t * t))
    if s.get('below'): sh = sh.transpose(Image.FLIP_TOP_BOTTOM)
    card.putalpha(sh.resize((W, H)))
# Pack: as large as the space under the title allows.
box_w, box_h = W * ((0.9 if s.get('name') else 0.74) if portrait else 0.42), H * ((0.62 if s.get('name') and not cut_out and pack.height > pack.width else 0.5) if portrait else 0.66)
if cut_out:
    bb = pack.getbbox()
else:
    # Crop the photo to the product: the pixels that differ from its background, plus a margin.
    from PIL import ImageChops
    rgb = pack.convert('RGB')
    diff = ImageChops.difference(rgb, Image.new('RGB', rgb.size, bg)).convert('L').point(lambda v: 255 if v > 28 else 0)
    bb = diff.getbbox() or (0, 0, pack.width, pack.height)
    m = int(max(bb[2] - bb[0], bb[3] - bb[1]) * 0.12)
    bb = (max(0, bb[0] - m), max(0, bb[1] - m), min(pack.width, bb[2] + m), min(pack.height, bb[3] + m))
pk = pack.crop(bb)
k = min(box_w / pk.width, box_h / pk.height)
pk = pk.resize((max(1, int(pk.width * k)), max(1, int(pk.height * k))), Image.LANCZOS)
cx = W // 2 if portrait else int(W * 0.7)
cy = int(H * ((0.64 if box_h > H * 0.55 else 0.6) if portrait else 0.52))
x, y = cx - pk.width // 2, cy - pk.height // 2
if scene:
    pass
elif cut_out:
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse([x + pk.width * 0.1, y + pk.height * 0.93, x + pk.width * 0.9, y + pk.height * 1.03], fill=(0, 0, 0, 90))
    card = Image.alpha_composite(card, sh.filter(ImageFilter.GaussianBlur(W * 0.02)))
if not cut_out and not scene:
    # Feather the photo's edges into the card so no rectangle shows.
    f = max(2, int(min(pk.size) * 0.08))
    mask = Image.new('L', pk.size, 0)
    ImageDraw.Draw(mask).rectangle([f, f, pk.width - f, pk.height - f], fill=255)
    pk.putalpha(mask.filter(ImageFilter.GaussianBlur(f / 2)))
if not scene: card.alpha_composite(pk, (x, y))
d = ImageDraw.Draw(card)
# Title: the brand line, one or two lines, set large above the pack.
line = (s.get('line') or '').strip()
# Over a shot the line is set like the captions before it, so the ad keeps one voice on screen.
if scene: line = line.upper()
name = (s.get('name') or '').strip() if not scene else ''
if name:
    # Whose ad it is: the name set large, the brand line under it at reading size.
    maxw = W * (0.84 if portrait else 0.44)
    left = None if portrait else int(W * 0.07)
    nz = int(W * (0.17 if portrait else 0.085))
    while d.textlength(name, font=ImageFont.truetype(s['font'], nz)) > maxw and nz > 24: nz -= 2
    lz = int(W * (0.066 if portrait else 0.034))
    while line and d.textlength(line, font=ImageFont.truetype(s['font'], lz)) > maxw and lz > 18: lz -= 2
    y0 = int(H * (0.13 if portrait else 0.36))
    for txt, z, yy in ((name, nz, y0), (line, lz, y0 + int(nz * 1.32))):
        f = ImageFont.truetype(s['font'], z)
        d.text(((W - d.textlength(txt, font=f)) / 2 if left is None else left, yy), txt, font=f, fill=ink + (255,))
elif line:
    maxw = W * (0.84 if portrait else 0.44)
    size = int(W * ((0.078 if s.get('below') else 0.1 if scene else 0.125) if portrait else 0.07))
    def fit(sz):
        f = ImageFont.truetype(s['font'], sz)
        words, rows, cur = line.split(), [], ''
        for w in words:
            t = (cur + ' ' + w).strip()
            if d.textlength(t, font=f) <= maxw or not cur: cur = t
            else: rows.append(cur); cur = w
        rows.append(cur)
        return f, rows
    f, rows = fit(size)
    while (len(rows) > 2 or any(d.textlength(r, font=f) > maxw for r in rows)) and size > 20:
        size -= 2; f, rows = fit(size)
    if len(rows) == 2:
        # Balance two lines: split where the longer line is shortest.
        words = line.split()
        best = min(range(1, len(words)), key=lambda i: max(d.textlength(' '.join(words[:i]), font=f), d.textlength(' '.join(words[i:]), font=f)))
        rows = [' '.join(words[:best]), ' '.join(words[best:])]
    lh = int(size * 1.08)
    # Over a scene the title keeps to the top edge, clear of the pack standing in the shot.
    top = int(H * (0.045 if scene else 0.12)) if portrait else int(H * 0.5 - lh * len(rows) / 2)
    if scene and s.get('below'): top = int(H * 0.975 - lh * len(rows))  # the pack fills the frame up to the top edge
    left = None if portrait else int(W * 0.07)
    for i, r in enumerate(rows):
        tw = d.textlength(r, font=f)
        pos = ((W - tw) / 2 if left is None else left, top + i * lh)
        d.text(pos, r, font=f, fill=ink + (255,), **(dict(stroke_width=max(2, int(size * 0.13)), stroke_fill=(0, 0, 0, 255)) if scene else {}))
(card if scene else card.convert('RGB')).save(s['out'])
`;

/**
 * Replaces the last `seconds` of the edit with the end card. With scene true (the real pack is already in the
 * closing shot) the title is laid over the closing shot instead, so the ad holds on the pack where it stands. The card eases in (a slow push) and the cut into it
 * is a short dissolve. Audio is kept from the input. Returns { seconds, start }.
 */
export async function endCard(input, packFile, out, { seconds = 2.5, line = '', name = '', colors = [], scene = false, below = false, lineAt = 0 } = {}) {
  const v = await probeVideo(input);
  const d = Math.max(1.2, Math.min(Number(seconds) || 2.5, v.duration / 3));
  const x = 0.2;
  // Over a scene the title waits for the last caption, so two lines never compete.
  const start = Math.max(0, v.duration - d);
  const wait = scene ? Math.max(0, Math.min(lineAt - start, d - 1)) : 0;
  const fps = Math.round(v.fps || 30) || 30;
  const dir = out + '-card';
  fs.mkdirSync(dir, { recursive: true });
  try {
    const png = path.join(dir, 'card.png');
    const spec = { width: v.width, height: v.height, pack: packFile, line, name, colors, scene, below, out: png, font: FONTS.find((f) => fs.existsSync(f)) || FONTS[0] };
    fs.writeFileSync(path.join(dir, 'spec.json'), JSON.stringify(spec));
    fs.writeFileSync(path.join(dir, 'card.py'), PY);
    try { await run('python3', [path.join(dir, 'card.py'), path.join(dir, 'spec.json')], { timeoutMs: 2 * 60 * 1000 }); }
    catch (e) { throw new Error(`End card needs python3 with Pillow: ${e.message}`); }
    const len = (v.duration - start + x).toFixed(3);
    const push = `scale=w='trunc(${v.width}*(1+0.05*min(t/${len},1))/2)*2':h=-2:eval=frame,crop=${v.width}:${v.height}`;
    const filter = scene ? [
      `[0:v]format=yuv420p,setsar=1,fps=${fps},split[a][b]`,
      `[a]trim=0:${start.toFixed(3)},setpts=PTS-STARTPTS[a1]`,
      `[b]trim=${start.toFixed(3)},setpts=PTS-STARTPTS,${push}[b1]`,
      `[1:v]format=rgba,fade=t=in:st=${wait.toFixed(2)}:d=${x}:alpha=1[t]`,
      `[b1][t]overlay=0:0:shortest=1,format=yuv420p[b2]`,
      `[a1][b2]concat=n=2:v=1:a=0[v]`,
    ].join(';') : [
      `[1:v]scale=w='trunc(${v.width}*(1+0.05*min(t/${len},1))/2)*2':h=-2:eval=frame,crop=${v.width}:${v.height},fps=${fps},format=yuv420p,setsar=1[card]`,
      `[0:v]format=yuv420p,setsar=1,fps=${fps}[m]`,
      `[m][card]xfade=transition=fade:duration=${x}:offset=${Math.max(0, start - x).toFixed(3)}[v]`,
    ].join(';');
    await ffmpeg(['-i', input, '-loop', '1', '-framerate', String(fps), '-t', len, '-i', png,
      '-filter_complex', filter, '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'copy', '-t', v.duration.toFixed(3), '-movflags', '+faststart', out]);
    return { seconds: +(v.duration - start).toFixed(2), start: +(start - (scene ? 0 : x)).toFixed(2), titleAt: +(start + wait).toFixed(2), scene };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
