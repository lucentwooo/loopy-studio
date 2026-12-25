"""Small repairs to a finished shot, frame by frame, at no cost.

usage: shot_touchup.py in.mp4 out.mp4 spec.json
spec: a list of fixes, applied in order. Boxes are [left, top, right, bottom] as shares of the frame.
  {"kind": "lettering", "at": 3.6, "box": [...]}  wipes stray light lettering from a dark prop (a bottle, a mug)
  {"kind": "empty", "at": 3.6, "box": [...]}      cleans warm-coloured leftovers out of a pale bowl or plate
      The box marks the thing at that second; it is followed from there. Optional "from" and "to" limit how far.
  {"kind": "fold", "to": 0.38}         shows a collapsible pack pressed flat: its coloured body shrinks to this share
                                       of its height and whatever covers the pack in the shot still covers it
  {"kind": "neutral", "strength": 0.8} takes a colour cast out of the light, measured on the shot's pale surfaces
prints JSON {"ok": true, "frames": n, "fixes": [...]} or {"ok": false, "reason": "..."}; always exits 0 (read ok).
"""
import sys, json, subprocess
import cv2, numpy as np

def done(ok, **kw):
    print(json.dumps({'ok': ok, **kw})); sys.exit(0)

inp, out, spec = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
cap = cv2.VideoCapture(inp)
fps = cap.get(cv2.CAP_PROP_FPS) or 24
frames = []
while True:
    ok, f = cap.read()
    if not ok: break
    frames.append(f)
if not frames: done(False, reason='no frames')
H, W = frames[0].shape[:2]
grays = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in frames]

def px(box):
    x0, y0, x1, y1 = [min(1.0, max(0.0, float(v))) for v in box]
    return int(x0 * W), int(y0 * H), max(int(x0 * W) + 8, int(x1 * W)), max(int(y0 * H) + 8, int(y1 * H))

def track(fx, drift=0.5):
    """Follows the marked patch from its own moment through the shot, both ways, until it is hidden or the picture cuts."""
    at = min(len(frames) - 1, max(0, int(round(float(fx.get('at', 0)) * fps))))
    x0, y0, x1, y1 = px(fx['box'])
    w, h = x1 - x0, y1 - y0
    lo = max(0, int(float(fx.get('from', 0)) * fps)); hi = min(len(frames), int(float(fx.get('to', 1e6)) * fps) + 1)
    spots = {at: (x0, y0)}
    r = max(10, int(H * 0.025))
    for step in (1, -1):
        x, y, t, miss = x0, y0, at, 0
        tpl = first = grays[at][y0:y1, x0:x1]
        while lo <= t + step < hi and miss < 6:
            t += step
            sx, sy = max(0, x - r), max(0, y - r)
            win = grays[t][sy:min(H, y + h + r), sx:min(W, x + w + r)]
            if win.shape[0] < h or win.shape[1] < w: break
            # The last sure look at it and the first one vote together, so it neither slips nor goes stale.
            v = cv2.matchTemplate(win, tpl, cv2.TM_CCOEFF_NORMED) * (1 - drift) + cv2.matchTemplate(win, first, cv2.TM_CCOEFF_NORMED) * drift
            _, s, _, p = cv2.minMaxLoc(v)
            if s < 0.45: miss += 1; continue
            miss = 0
            x, y = sx + p[0], sy + p[1]
            spots[t] = (x, y)
            if s > 0.6: tpl = grays[t][y:y + h, x:x + w]
    # Frames lost between two good ones take the place in between.
    ts = sorted(spots)
    for a, b in zip(ts, ts[1:]):
        for t in range(a + 1, b):
            k = (t - a) / (b - a)
            spots[t] = tuple(int(round(spots[a][i] * (1 - k) + spots[b][i] * k)) for i in (0, 1))
    return spots, w, h

def lettering(fx):
    spots, w, h = track(fx)
    kw, pad = max(9, int(W * 0.035)) | 1, 4
    for t, (x, y) in spots.items():
        sl = np.s_[max(0, y - 20):y + h + 20, max(0, x - 20):x + w + 20]
        roi = frames[t][sl]
        g = grays[t][sl]
        inside = np.zeros(g.shape, np.uint8)
        ox, oy = x - max(0, x - 20), y - max(0, y - 20)
        inside[max(0, oy - pad):oy + h + pad, max(0, ox - pad):ox + w + pad] = 1
        across = cv2.morphologyEx(g, cv2.MORPH_TOPHAT, np.ones((1, kw), np.uint8))
        lab = cv2.cvtColor(roi, cv2.COLOR_BGR2LAB).astype(np.int16)
        # Fingers in front of the lettering are coloured; the lettering is not.
        skin = ((lab[..., 1] - 128 > 9) & (lab[..., 0] > 80)).astype(np.uint8)
        cov = ((across > 5) & (inside > 0)).astype(np.uint8)
        cov = cv2.dilate(cov, np.ones((3, 3), np.uint8)) & (1 - cv2.dilate(skin, np.ones((3, 3), np.uint8)))
        if not cov.any(): continue
        fixed = cv2.inpaint(roi, cov, 4, cv2.INPAINT_TELEA)
        fixed = cv2.GaussianBlur(fixed, (0, 0), 1.2)
        a = cv2.GaussianBlur(cv2.dilate(cov, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.8)[..., None] * (1 - skin[..., None])
        frames[t][sl] = (roi * (1 - a) + fixed * a).astype(np.uint8)
    return {'kind': 'lettering', 'frames': len(spots), 'from': round(min(spots) / fps, 2), 'to': round(max(spots) / fps, 2)}

def empty(fx):
    spots, w, h = track(fx)
    pad = max(6, w // 6)
    for t, (x, y) in spots.items():
        sl = np.s_[max(0, y - pad):y + h + pad, max(0, x - pad):x + w + pad]
        lab = cv2.cvtColor(frames[t][sl], cv2.COLOR_BGR2LAB).astype(np.float32)
        L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
        inside = np.zeros(L.shape, np.float32)
        ox, oy = x - max(0, x - pad), y - max(0, y - pad)
        cv2.ellipse(inside, (ox + w // 2, oy + h // 2), (w // 2 + 2, h // 2 + 2), 0, 0, 360, 1, -1)
        # The dish's own colour: the pale pixels round the patch. Leftovers are warmer than it.
        rim = (inside == 0) & (L > np.percentile(L, 50))
        if rim.sum() < 20: continue
        a0, b0 = np.median(a[rim]), np.median(b[rim])
        m = ((b - b0 > 3.5) & (inside > 0)).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
        soft = cv2.GaussianBlur(inside, (0, 0), 2.0)
        lab[..., 1] = a * (1 - soft) + a0 * soft
        lab[..., 2] = b * (1 - soft) + b0 * soft
        if m.sum() > 12:
            clean = (inside > 0) & (m == 0)
            target = np.median(L[clean]) if clean.sum() > 30 else np.median(L[rim])
            near = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.5)
            smooth = cv2.GaussianBlur(L, (0, 0), 3)
            lab[..., 0] = L + near * ((smooth - L) * 0.7 + max(0.0, target - np.median(L[m > 0])))
        frames[t][sl] = cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
    return {'kind': 'empty', 'frames': len(spots), 'from': round(min(spots) / fps, 2), 'to': round(max(spots) / fps, 2)}

def body_mask(f):
    """The pack's coloured parts: strongly saturated pixels, cleaned up."""
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    return ((hsv[..., 1] > 170) & (hsv[..., 2] > 60)).astype(np.uint8)

def box(k):
    """A k by k brush at the 416 px width these sizes were set on, scaled to this shot."""
    n = max(3, int(round(k * W / 416))) | 1
    return np.ones((n, n), np.uint8)

def fold(fx):
    to = max(0.15, min(0.9, float(fx.get('to', 0.38))))
    ref = frames[0].copy()
    m = cv2.morphologyEx(body_mask(ref), cv2.MORPH_CLOSE, box(9))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, box(9))
    cnt, lbl, st, _ = cv2.connectedComponentsWithStats(m)
    if cnt < 2: return {'kind': 'fold', 'frames': 0, 'why': 'no pack found'}
    # The pack: the largest coloured part near the middle of the shot.
    mid = [st[i][4] * (1 - abs((st[i][0] + st[i][2] / 2) / W - 0.5)) for i in range(1, cnt)]
    i = 1 + int(np.argmax(mid))
    bx, by, bw, bh, _ = st[i]
    body = (lbl == i).astype(np.uint8)
    # The lid: pale pixels sitting on top of the body.
    hsv = cv2.cvtColor(ref, cv2.COLOR_BGR2HSV)
    pale = ((hsv[..., 1] < 70) & (hsv[..., 2] > 78)).astype(np.uint8)
    zone = np.zeros_like(pale); zone[max(0, by - int(bh * 0.35)):by + int(bh * 0.4), max(0, bx - int(bw * 0.05)):bx + int(bw * 1.05)] = 1
    lid = cv2.morphologyEx(cv2.morphologyEx(pale & zone, cv2.MORPH_OPEN, box(3)), cv2.MORPH_CLOSE, box(9))
    # One lid: the piece resting on the body, filled to its outline.
    cl, ll, sl2, _ = cv2.connectedComponentsWithStats(lid)
    if cl > 1:
        big = 1 + int(np.argmax(sl2[1:, 4]))
        pts = np.column_stack(np.where(np.isin(ll, [j for j in range(1, cl) if sl2[j][4] > 0.05 * sl2[big][4]]))[::-1]).astype(np.int32)
        lid = np.zeros_like(lid); cv2.fillConvexPoly(lid, cv2.convexHull(pts), 1)
    whole = cv2.morphologyEx((body | lid).astype(np.uint8), cv2.MORPH_CLOSE, box(13))
    ys, xs = np.where(whole); X0, X1, Y0, Y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    ly = np.where(lid.sum(1) > bw * 0.3)[0]
    seam = int(ly.max()) + 1 if len(ly) else by
    # A flat version of the pack: the lid as it is, the body pressed down to its new height.
    k = (Y1 - Y0) / 100.0
    pad = 6
    x0, x1 = max(0, X0 - pad), min(W, X1 + pad)
    h_body = max(3, int(round((Y1 - seam) * to)))
    drop = (Y1 - seam) - h_body
    a_ref = cv2.erode(whole, box(3)).astype(np.float32)
    flat, fa = np.zeros_like(ref, np.float32), np.zeros((H, W), np.float32)
    flat[Y0 + drop:seam + drop, x0:x1] = ref[Y0:seam, x0:x1]; fa[Y0 + drop:seam + drop, x0:x1] = a_ref[Y0:seam, x0:x1]
    sq = cv2.resize(ref[seam:Y1, x0:x1], (x1 - x0, h_body), interpolation=cv2.INTER_AREA)
    flat[seam + drop:Y1, x0:x1] = sq
    fa[seam + drop:Y1, x0:x1] = cv2.resize(a_ref[seam:Y1, x0:x1], (x1 - x0, h_body), interpolation=cv2.INTER_AREA)
    # What shows where the pack used to stand: the surface just above it, carried down.
    back = ref.astype(np.float32).copy()
    top = max(0, Y0 - max(8, int((Y1 - Y0) * 0.28)))
    # Its darker, plainer tone only, so a seam or an edge above the pack is not dragged down with it.
    strip = ref[top:Y0 - 3, x0 + (x1 - x0) // 5:x1 - (x1 - x0) // 5].reshape(-1, 3)
    tone = np.median(strip[strip.mean(1) <= np.percentile(strip.mean(1), 45)], 0)
    rng = np.random.RandomState(3)
    grain = cv2.GaussianBlur(rng.normal(0, 1, (Y1 - Y0 + 3, x1 - x0)).astype(np.float32), (0, 0), 6) * 14
    fall = np.linspace(1.0, 0.45, Y1 - Y0 + 3)[:, None, None]
    back[Y0 - 3:Y1, x0:x1] = np.clip(tone[None, None] * fall + grain[..., None], 4, 255)
    # Follow the pack from the first frame with the points on it.
    g0 = cv2.cvtColor(ref, cv2.COLOR_BGR2GRAY)
    p0 = cv2.goodFeaturesToTrack(g0, 200, 0.01, 5, mask=cv2.erode(whole, box(5)))
    M = np.float32([[1, 0, 0], [0, 1, 0]]); prev, pp, ids = g0, p0, np.arange(len(p0))
    n = 0
    ref_c = ref.astype(np.float32)
    for t, f in enumerate(frames):
        if t:
            g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
            if len(pp) >= 6:
                nx, ok, _ = cv2.calcOpticalFlowPyrLK(prev, g, pp, None, winSize=(21, 21), maxLevel=3)
                bk, ok2, _ = cv2.calcOpticalFlowPyrLK(g, prev, nx, None, winSize=(21, 21), maxLevel=3)
                good = (ok[:, 0] == 1) & (ok2[:, 0] == 1) & (np.linalg.norm(bk - pp, axis=2)[:, 0] < 1.0)
                pp, ids = nx[good], ids[good]
                if len(pp) >= 6:
                    M2, inl = cv2.estimateAffinePartial2D(p0[ids], pp, ransacReprojThreshold=2.0)
                    if M2 is not None:
                        M = M2.astype(np.float32); keep = inl[:, 0] == 1
                        if keep.sum() >= 6: pp, ids = pp[keep], ids[keep]
            prev = g
        warp = lambda im, fl=cv2.INTER_LINEAR: cv2.warpAffine(im, M, (W, H), flags=fl)
        area = cv2.dilate((warp(whole.astype(np.float32)) > 0.2).astype(np.uint8), box(5))
        # Where the pack can be seen in this frame: its strong colours, or its pale lid, inside where it stands.
        h2 = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
        lids = cv2.dilate((warp(lid.astype(np.float32)) > 0.2).astype(np.uint8), box(5))
        seen = ((h2[..., 1] > 130) & (h2[..., 2] > 28)).astype(np.uint8) & area
        seen |= ((h2[..., 1] < 80) & (h2[..., 2] > 125)).astype(np.uint8) & lids
        seen = cv2.morphologyEx(seen, cv2.MORPH_OPEN, box(3))
        # Its shaded rim: greyer pixels touching what was found. Specks elsewhere are not the pack.
        rim = cv2.dilate(seen, box(15)) & lids & (h2[..., 2] > 42).astype(np.uint8)
        seen = cv2.morphologyEx(seen | rim, cv2.MORPH_CLOSE, box(9)) & area
        cnt2, lb2, st2, _ = cv2.connectedComponentsWithStats(seen)
        for i2 in range(1, cnt2):
            if st2[i2][4] < 0.01 * whole.sum(): seen[lb2 == i2] = 0
        if seen.sum() < 30: continue
        s = cv2.GaussianBlur(cv2.dilate(seen, box(7)).astype(np.float32), (0, 0), 2.2)[..., None]
        fa2 = cv2.GaussianBlur(warp(fa), (0, 0), 0.7)[..., None]
        # The pack dims as the opening closes over it; the flat one dims with it.
        lit = seen > 0
        light = min(1.1, float(np.median(f[lit].max(1))) / max(1.0, float(np.median(warp(ref_c)[lit].max(1)))))
        new = (warp(back) * (1 - fa2) + warp(flat) * fa2) * light
        f[:] = np.clip(f * (1 - s) + new * s, 0, 255).astype(np.uint8)
        n += 1
    return {'kind': 'fold', 'frames': n, 'pack': [int(X0), int(Y0), int(X1), int(Y1)], 'seam': seam}

def neutral(fx):
    s = max(0.0, min(1.0, float(fx.get('strength', 0.8))))
    acc = []
    for f in frames[::max(1, len(frames) // 12)]:
        sm = cv2.resize(f, (W // 4, H // 4), interpolation=cv2.INTER_AREA).reshape(-1, 3).astype(np.float32)
        lum = sm.mean(1); sat = (sm.max(1) - sm.min(1)) / np.maximum(sm.max(1), 1)
        pick = sm[(lum > np.percentile(lum, 70)) & (sat < 0.3) & (sm.max(1) < 252)]
        if len(pick) > 50: acc.append(np.median(pick, 0))
    if not acc: return {'kind': 'neutral', 'frames': 0}
    c = np.median(np.array(acc), 0)
    # Aim a touch warm of grey, the way a phone sets a daylit room.
    aim = c.mean() * np.array([0.965, 1.0, 1.03])
    gain = 1 + (aim / c - 1) * s
    x = np.arange(256, dtype=np.float32)
    lut = np.stack([np.clip(x * g, 0, 255) for g in gain], 1)
    # Gentle contrast: a little more light in the mid tones, blacks kept.
    v = lut / 255.0; lut = 255 * np.clip(v + 0.22 * v * (1 - v) * (0.35 + v), 0, 1)
    lut = lut.astype(np.uint8)[None]
    for f in frames:
        f[:] = cv2.LUT(f, lut)
    return {'kind': 'neutral', 'frames': len(frames), 'gain': [round(float(g), 3) for g in gain[::-1]]}

FIX = {'lettering': lettering, 'empty': empty, 'fold': fold, 'neutral': neutral}
info = [FIX[x['kind']](x) for x in spec if x.get('kind') in FIX]
p = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-',
    '-i', inp, '-map', '0:v', '-map', '1:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'copy', out], stdin=subprocess.PIPE)
for f in frames: p.stdin.write(f.tobytes())
p.stdin.close()
if p.wait() != 0: done(False, reason='could not write the shot')
done(True, frames=len(frames), fixes=info)
