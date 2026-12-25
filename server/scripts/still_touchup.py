"""Small repairs to a finished still ad, free. Boxes are [left, top, right, bottom] as shares of the picture.

usage: still_touchup.py in.png out.png fixes.json
fixes: [{"fix": "calm", "amount": 0.5}                      takes the heat out of orange light and eases crunchy texture
        {"fix": "white", "box": [..], "to": 246}            brings a pale part (a lid, a plate) back to clean white
        {"fix": "measure", "x": 0.03, "from": 0.4, "to": 0.7, "colour": [r, g, b]}   a thin height line with end ticks
        {"fix": "height", "box": [..], "base": 0.68, "by": 0.75}   draws a thing on a plain background at its true height
        {"fix": "swap", "box": [..], "divider": [0.50, 0.515]}    trades the left and right panels of a split picture
        {"fix": "wipe", "box": [..]}                        clears a stray mark from a plain surface
        {"fix": "tint", "box": [..], "from": [r, g, b], "to": [r, g, b], "range": 24}   recolours one thing, light and shade kept
        {"fix": "move", "box": [..], "by": [0.05, 0]}       shifts dark words on a plain background
        {"fix": "slide", "box": [..], "by": -0.04, "from": 0.45}   slides a thing along the surface it lies on, off the edge
        {"fix": "patch", "box": [..], "from": [x, y]}       covers a mark on a textured surface with the same surface from (x, y)
        {"fix": "keep", "box": [..]}]                        leaves this part alone in "calm" (a pack, a headline)
prints JSON {"ok": true, "fixes": [...]} or {"ok": false, "reason": "..."}; always exits 0.
"""
import sys, json
import cv2, numpy as np

def done(ok, **kw):
    print(json.dumps({'ok': ok, **kw})); sys.exit(0)

im = cv2.imread(sys.argv[1], cv2.IMREAD_COLOR)
if im is None: done(False, reason='could not read the picture')
fixes = json.load(open(sys.argv[3]))
H, W = im.shape[:2]
px = lambda b: (int(b[0] * W), int(b[1] * H), int(b[2] * W), int(b[3] * H))
out, did = im.astype(np.float32), []
for f in fixes:
    kind = f.get('fix')
    if kind == 'calm':
        k = float(np.clip(f.get('amount', 0.5), 0, 1))
        hold = np.zeros((H, W), np.float32)
        for g in fixes:
            if g.get('fix') == 'keep':
                x0, y0, x1, y1 = px(g['box']); hold[y0:y1, x0:x1] = 1
        hold = cv2.GaussianBlur(hold, (0, 0), 0.004 * W)[..., None]
        # Texture: keep the edges, ease what sits between them.
        soft = cv2.bilateralFilter(np.clip(out, 0, 255).astype(np.uint8), 7, 16, 3).astype(np.float32)
        v = out + (soft - out) * 0.6 * k
        lab = cv2.cvtColor(np.clip(v, 0, 255).astype(np.uint8), cv2.COLOR_BGR2LAB).astype(np.float32)
        a, b = lab[..., 1] - 128, lab[..., 2] - 128
        # Only the yellow to orange family, and more of it the stronger the cast is.
        warm = np.clip(b / 45, 0, 1) * np.clip((b - np.abs(a) * 0.3) / 20, 0, 1)
        lab[..., 2] = 128 + b * (1 - 0.42 * k * warm)
        lab[..., 1] = 128 + a * (1 - 0.25 * k * warm)
        v = cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)
        out = out * hold + v * (1 - hold)
    elif kind == 'white':
        x0, y0, x1, y1 = px(f['box']); reg = out[y0:y1, x0:x1]
        hsv = cv2.cvtColor(np.clip(reg, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV)
        # The background is pale too, so the part is found by its own tint: greyer than what surrounds it.
        edge = np.concatenate([reg[:3].reshape(-1, 3), reg[:, :3].reshape(-1, 3), reg[:, -3:].reshape(-1, 3)])
        back = float(np.median(edge[:, 2] - edge[:, 0])); tint = cv2.GaussianBlur(reg[..., 2] - reg[..., 0], (0, 0), 1.2)
        seed = ((hsv[..., 2] > 130) & (tint < back * 0.72) & (tint > -12)).astype(np.uint8)
        seed = cv2.morphologyEx(cv2.morphologyEx(seed, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)), cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
        n, tags, st, _ = cv2.connectedComponentsWithStats(seed)
        big = [i for i in range(1, n) if st[i][4] > 0.02 * seed.size]
        if not big: continue
        # The part's outline is taken as one plain shape, so light bounced off something colourful still belongs to it.
        seen = cv2.morphologyEx(np.isin(tags, big).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
        hull = cv2.convexHull(np.argwhere(seen)[:, ::-1].astype(np.int32))
        part = cv2.fillConvexPoly(np.zeros_like(seen), hull, 1)
        part &= ((hsv[..., 2] > 120) & (hsv[..., 1] < 75)).astype(np.uint8)
        part = cv2.morphologyEx(part, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        m = cv2.GaussianBlur(part.astype(np.float32), (0, 0), 1.3)[..., None]
        grey = reg.mean(2, keepdims=True)
        top = float(np.percentile(grey[np.isin(tags, big)], 90)); gain = float(f.get('to', 246)) / top
        clean = np.clip((reg * 0.25 + grey * 0.75) * gain, 0, 252)
        out[y0:y1, x0:x1] = reg * (1 - m) + clean * m
    elif kind == 'height':
        # Shortens a thing on a plain background towards the line it stands on; the background above is stretched down.
        x0, y0, x1, y1 = px(f['box']); base = int(f['base'] * H); by = float(np.clip(f['by'], 0.5, 1)); lift = int(0.05 * H)
        t0 = max(0, y0 - lift); rows = np.arange(t0, y1, dtype=np.float32); ntop = base - (base - y0) * by
        src = np.where(rows >= base, rows, np.where(rows >= ntop, base - (base - rows) / by, t0 + (rows - t0) * (y0 - t0) / (ntop - t0)))
        mx, my = np.meshgrid(np.arange(x0, x1, dtype=np.float32), src.astype(np.float32))
        new = cv2.remap(out, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        w = cv2.GaussianBlur(cv2.copyMakeBorder(np.ones((new.shape[0] - 24, new.shape[1] - 24), np.float32), 12, 12, 12, 12, cv2.BORDER_CONSTANT, value=0), (0, 0), 4)[..., None]
        out[t0:y1, x0:x1] = out[t0:y1, x0:x1] * (1 - w) + new * w
    elif kind == 'swap':
        x0, y0, x1, y1 = px(f['box']); a, b = (int(v * W) for v in f['divider'])
        out[y0:y1, x0:x1] = np.concatenate([out[y0:y1, b:x1], out[y0:y1, a:b], out[y0:y1, x0:a]], axis=1).copy()
    elif kind == 'wipe':
        x0, y0, x1, y1 = px(f['box']); hole = np.zeros((H, W), np.uint8); hole[y0:y1, x0:x1] = 255
        flat = cv2.inpaint(np.clip(out, 0, 255).astype(np.uint8), hole, 5, cv2.INPAINT_TELEA).astype(np.float32)
        grain = np.random.default_rng(2).normal(0, 1.6, (H, W, 1)) * (hole[..., None] > 0)
        out = np.where(hole[..., None] > 0, flat + grain, out).astype(np.float32)
    elif kind == 'tint':
        x0, y0, x1, y1 = px(f['box']); reg = np.clip(out[y0:y1, x0:x1], 0, 255).astype(np.uint8)
        lab = lambda c: cv2.cvtColor(np.uint8([[c[::-1]]]), cv2.COLOR_BGR2LAB)[0, 0].astype(np.float32)
        src, dst = lab(f['from']), lab(f['to']); L = cv2.cvtColor(reg, cv2.COLOR_BGR2LAB).astype(np.float32)
        hue = lambda a, b: np.degrees(np.arctan2(b - 128, a - 128)); chroma = np.hypot(L[..., 1] - 128, L[..., 2] - 128)
        off = np.abs((hue(L[..., 1], L[..., 2]) - hue(src[1], src[2]) + 180) % 360 - 180); rng = float(f.get('range', 24))
        m = np.clip((rng - off) / (rng * 0.3), 0, 1) * np.clip((chroma - 3) / 8, 0, 1)
        m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.0)[..., None]; k = chroma[..., None] / max(1.0, float(np.hypot(*(src[1:] - 128))))
        new = np.dstack([L[..., 0] + (dst[0] - src[0]), 128 + (dst[1:] - 128)[None, None] * np.clip(k, 0, 1.25)])
        new = cv2.cvtColor(np.clip(new, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)
        out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - m) + new * m
    elif kind == 'move':
        x0, y0, x1, y1 = px(f['box']); dx, dy = int(f['by'][0] * W), int(f['by'][1] * H)
        reg = out[y0:y1, x0:x1].copy(); edge = np.concatenate([reg[0], reg[-1]])
        plain = cv2.GaussianBlur(cv2.inpaint(np.clip(out, 0, 255).astype(np.uint8)[y0:y1, x0:x1], cv2.dilate((np.abs(reg - np.median(edge, 0)).max(2) > 14).astype(np.uint8), np.ones((13, 13), np.uint8)) * 255, 9, cv2.INPAINT_TELEA), (0, 0), 3).astype(np.float32)
        word = np.clip(reg / np.maximum(plain, 1), 0, 1); word = np.where(word > 0.96, 1, word)   # what the ink holds back
        plain += np.random.default_rng(3).normal(0, 1.2, plain.shape[:2])[..., None]
        out[y0:y1, x0:x1] = plain
        nx, ny = max(0, x0 + dx), max(0, y0 + dy); hh, ww = min(y1 - y0, H - ny), min(x1 - x0, W - nx)
        out[ny:ny + hh, nx:nx + ww] *= word[:hh, :ww]
    elif kind == 'slide':
        # The box slides over the surface it lies on: the gap it moves into closes up, the strip it leaves is filled
        # with the same surface from `from` across, row for row, so light and depth still match.
        x0, y0, x1, y1 = px(f['box']); dx = int(f['by'] * W); gap = int(f.get('gap', 0.12) * W); fade = max(6, int(0.012 * H))
        xs = np.arange(W, dtype=np.float32)
        if dx < 0: move = np.interp(xs, [x0 - gap, x0 + dx, W], [0, -dx, -dx])
        else: move = np.interp(xs, [0, x1 + dx, x1 + gap], [-dx, -dx, 0])
        mx = np.tile((xs + move).astype(np.float32), (y1 - y0, 1)); my = np.tile(np.arange(y0, y1, dtype=np.float32)[:, None], (1, W))
        new = cv2.remap(out, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
        n = abs(dx) + max(2, int(0.003 * W)); src = int(f.get('from', 0.45) * W); band = out[y0:y1, src:src + n]
        strip = slice(W - n, W) if dx < 0 else slice(0, n)
        # The surface carries on past the edge as its own mirror image, except where that would mirror the thing itself.
        lum = new[:, strip].mean(2); thing = cv2.dilate((cv2.GaussianBlur(lum, (0, 0), 0.003 * W) < 0.62 * np.median(band.mean(2))).astype(np.uint8), np.ones((int(0.012 * W) | 1,) * 2, np.uint8))
        ramp = np.clip(np.arange(n) / max(3, 0.004 * W), 0, 1).astype(np.float32); ramp = (ramp if dx < 0 else ramp[::-1])[None, :]
        # Rows that need the borrowed surface take it whole, softened up and down into the rows that do not.
        need = cv2.GaussianBlur(np.repeat(thing.max(1, keepdims=True), 3, 1).astype(np.float32), (0, 0), sigmaX=0.1, sigmaY=0.01 * H)[:, :1] if thing.any() else np.zeros((y1 - y0, 1), np.float32)
        m = (np.clip(need * 1.6, 0, 1) * ramp)[..., None]
        new[:, strip] = new[:, strip] * (1 - m) + band * m
        rows = np.arange(y1 - y0, dtype=np.float32); w = np.clip(np.minimum(rows, (y1 - y0 - 1 - rows) if y1 < H else fade) / fade, 0, 1)
        side = np.clip((xs - (x0 - gap)) / 4, 0, 1) if dx < 0 else np.clip(((x1 + gap) - xs) / 4, 0, 1)
        w = (w[:, None] * side[None])[..., None]
        out[y0:y1] = out[y0:y1] * (1 - w) + new * w
    elif kind == 'patch':
        x0, y0, x1, y1 = px(f['box']); h, w = y1 - y0, x1 - x0; sx, sy = int(f['from'][0] * W), int(f['from'][1] * H)
        if sx + w > W or sy + h > H: continue
        here, src = out[y0:y1, x0:x1], out[sy:sy + h, sx:sx + w]; wide = 0.008 * W
        # Only the fine grain is borrowed; the light and shade stay as they are here.
        new = cv2.GaussianBlur(here, (0, 0), wide) + src - cv2.GaussianBlur(src, (0, 0), wide)
        pad = max(3, int(min(h, w) * 0.16)); m = np.zeros((h, w), np.float32); m[pad:-pad, pad:-pad] = 1
        m = cv2.GaussianBlur(m, (0, 0), pad / 2.5)[..., None]
        out[y0:y1, x0:x1] = here * (1 - m) + new * m
    elif kind == 'measure':
        big = np.clip(out, 0, 255).astype(np.uint8); c = [int(v) for v in f.get('colour', [20, 26, 60])][::-1]
        t = max(2, int(round(0.0028 * W))); arm = int(0.0095 * W); x = int(f['x'] * W); y0, y1 = int(f['from'] * H), int(f['to'] * H)
        cv2.rectangle(big, (x - t // 2, y0), (x - t // 2 + t - 1, y1), c, -1)
        for y in (y0, y1 - t + 1): cv2.rectangle(big, (x - arm, y), (x + arm, y + t - 1), c, -1)
        out = big.astype(np.float32)
    elif kind != 'keep': continue
    if kind != 'keep': did.append(kind)
if not did: done(False, reason='nothing to fix was found')
cv2.imwrite(sys.argv[2], np.clip(out, 0, 255).astype(np.uint8))
done(True, fixes=did)
