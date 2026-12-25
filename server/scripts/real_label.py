"""The real label on a finished static ad.

Image models draw a pack well but smear its smallest print. This finds the drawn pack, lines the real pack photo up
with it (first as a flat sheet, then letting it bend with the drawn one), gives it the picture's own light and lays
it in only where the fine print is wrong. Anything standing in front of the pack stays in front.

usage: real_label.py ad.png pack.png out.png
prints JSON {"ok": true, "packs": n, ...} or {"ok": false, "reason": "..."}; always exits 0 (read ok).
"""
import sys, json
import cv2, numpy as np

DEBUG = '--debug' in sys.argv
AGREE = 0.93

def done(ok, **kw):
    print(json.dumps({'ok': ok, **kw})); sys.exit(0)

ad = cv2.imread(sys.argv[1], cv2.IMREAD_COLOR)
pack = cv2.imread(sys.argv[2], cv2.IMREAD_UNCHANGED)
if ad is None or pack is None: done(False, reason='could not read the pictures')
if pack.ndim < 3 or pack.shape[2] != 4: done(False, reason='pack photo needs a transparent background')
H, W = ad.shape[:2]
ys, xs = np.where(pack[..., 3] > 10)
pack = pack[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
# Close to the size it will be drawn at: matching and resampling are both better there.
k = min(1.0, 1.25 * max(H, W) / max(pack.shape[:2]))
pack = cv2.resize(pack, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
rgb, alpha = pack[..., :3], pack[..., 3]
ph, pw = alpha.shape
gray = lambda im: cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
sift = cv2.SIFT_create(12000)
ka, da = sift.detectAndCompute(gray(rgb), (alpha > 200).astype(np.uint8) * 255)
free = np.full((H, W), 255, np.uint8)
out, placed = ad.copy(), []
for _ in range(3):
    kb, db = sift.detectAndCompute(gray(ad), free)
    if db is None or len(kb) < 20: break
    good = [m for m, n in (x for x in cv2.BFMatcher().knnMatch(da, db, k=2) if len(x) == 2) if m.distance < 0.78 * n.distance]
    if len(good) < 40: break
    src = np.float32([ka[g.queryIdx].pt for g in good]); dst = np.float32([kb[g.trainIdx].pt for g in good])
    M, inl = cv2.findHomography(src, dst, cv2.RANSAC, 0.004 * max(H, W))
    if M is None or inl.sum() < 40: break
    quad = cv2.perspectiveTransform(np.float32([[[0, 0]], [[pw, 0]], [[pw, ph]], [[0, ph]]]), M)[:, 0]
    area = cv2.contourArea(quad)
    cv2.fillConvexPoly(free, quad.astype(np.int32), 0)
    if not cv2.isContourConvex(quad.astype(np.float32)) or area < 0.02 * H * W: continue
    size = float(np.sqrt(area))
    warp = lambda im, fl=cv2.INTER_AREA: cv2.warpPerspective(im, M, (W, H), flags=cv2.INTER_LINEAR)
    # Shrinking past half size needs a softened source, or fine print shimmers into noise.
    shrink = np.sqrt(ph * pw / area)
    base = cv2.GaussianBlur(rgb, (0, 0), 0.42 * shrink) if shrink > 1.3 else rgb
    real, a = warp(base), warp(alpha).astype(np.float32) / 255
    inside = a > 0.98
    # Let the sheet bend with the drawn pack: a smooth flow, trusted only where there is print to hold on to.
    x0, y0 = np.maximum(quad.min(0).astype(int) - 20, 0); x1, y1 = np.minimum(quad.max(0).astype(int) + 20, [W, H])
    sl = np.s_[y0:y1, x0:x1]
    s1, s2 = gray(ad)[sl], gray(real)[sl]
    norm = cv2.createCLAHE(3.0, (8, 8))
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    s2f = np.where(inside[sl], s2, s1)
    flow = dis.calc(norm.apply(s1), norm.apply(s2f), None)
    lim = 0.03 * size
    tex = cv2.GaussianBlur(np.abs(cv2.Laplacian(s1.astype(np.float32), cv2.CV_32F)), (0, 0), 0.01 * size)
    w = (tex * inside[sl] * (np.hypot(flow[..., 0], flow[..., 1]) < lim)).astype(np.float32) + 1e-4
    sg = 0.035 * size
    fl = np.dstack([cv2.GaussianBlur(flow[..., i] * w, (0, 0), sg) / cv2.GaussianBlur(w, (0, 0), sg) for i in (0, 1)]).astype(np.float32)
    gy, gx = np.mgrid[0:y1 - y0, 0:x1 - x0].astype(np.float32)
    # One resample from the full-size photo, so the print keeps its edge.
    Mi = np.linalg.inv(M); X, Y = gx + fl[..., 0] + x0, gy + fl[..., 1] + y0
    d = Mi[2, 0] * X + Mi[2, 1] * Y + Mi[2, 2]
    mx = ((Mi[0, 0] * X + Mi[0, 1] * Y + Mi[0, 2]) / d).astype(np.float32); my = ((Mi[1, 0] * X + Mi[1, 1] * Y + Mi[1, 2]) / d).astype(np.float32)
    R = cv2.remap(base, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    A = cv2.remap(alpha, mx, my, cv2.INTER_LINEAR, borderValue=0).astype(np.float32) / 255
    G = ad[sl].astype(np.float32)
    core = cv2.erode((A > 0.98).astype(np.uint8), np.ones((5, 5), np.uint8))
    m = core.astype(np.float32)
    def soft(v, k, s):
        d = np.maximum(cv2.GaussianBlur(k, (0, 0), s), 1e-3)
        n = cv2.GaussianBlur(v * (k if v.ndim == 2 else k[..., None]), (0, 0), s)
        return n / (d if v.ndim == 2 else d[..., None])
    # The picture's light, read locally as a gain and an offset per colour, so ink stays ink and paper stays paper.
    def light(k):
        s = 0.045 * size
        mr, mg = soft(R, k, s), soft(G, k, s)
        spread = lambda v, mean: np.sqrt(np.maximum(soft(v * v, k, s) - mean * mean, 0) + 40)
        gain = np.clip(spread(G, mg) / spread(R, mr), 0.6, 1.5)
        return np.clip(R * gain + mg - mr * gain, 0, 255)
    lit = light(m)
    # In front of the pack: broad patches whose colour is nothing like the label there.
    t = max(3, int(0.03 * size)) | 1
    disc = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
    far = np.abs(soft(G, m, 0.008 * size) - soft(lit, m, 0.008 * size)).mean(2)
    odd = cv2.morphologyEx(((far > 38) & (core > 0)).astype(np.uint8), cv2.MORPH_OPEN, disc(t))
    odd = cv2.dilate(odd, disc(t))
    covered = float((odd & core).sum()) / max(1, core.sum())
    if covered > 0.45: continue
    lit = light(m * (1 - odd))
    # Small print only: thin strokes with real contrast, gathered into whole badges and lines of text. Big lettering
    # is drawn well already and stays exactly as it is, and so does any small print that already reads right.
    g1, g2 = gray(G.astype(np.uint8)).astype(np.float32), gray(lit.astype(np.uint8)).astype(np.float32)
    thin = disc(int(0.0125 * size) | 1)
    r8 = gray(np.clip(R, 0, 255).astype(np.uint8))
    lines = np.maximum(cv2.morphologyEx(r8, cv2.MORPH_BLACKHAT, thin), cv2.morphologyEx(r8, cv2.MORPH_TOPHAT, thin))
    marks = ((lines > 42) & (core > 0)).astype(np.uint8)
    marks = (cv2.boxFilter(marks.astype(np.float32), -1, (int(0.03 * size) | 1,) * 2) > 0.10).astype(np.uint8)
    marks = cv2.morphologyEx(marks, cv2.MORPH_OPEN, disc(int(0.012 * size) | 1))
    f1, f2 = (v - cv2.GaussianBlur(v, (0, 0), 0.008 * size) for v in (g1, g2))
    wrong = np.zeros_like(core)
    count, tags, stats, _ = cv2.connectedComponentsWithStats(marks)
    for i in range(1, count):
        # Scraps narrower than a word are corners of big letters or bits of a picture, not small print.
        if stats[i][2] < 0.1 * size: continue
        here = tags == i
        if (odd[here] > 0).mean() > 0.05: continue
        c = float((f1 * f2)[here].sum() / (np.sqrt((f1[here] ** 2).sum() * (f2[here] ** 2).sum()) + 1))
        if DEBUG: print(i, [round(v / size, 3) for v in stats[i][:4]], round(c, 2), file=sys.stderr)
        if c < AGREE: wrong[here] = 1
    wrong = cv2.dilate(wrong, disc(int(0.008 * size) | 1)) * cv2.erode(core * (1 - odd), disc(5))
    if not wrong.any():
        placed.append({'box': [round(float(v), 3) for v in (x0 / W, y0 / H, x1 / W, y1 / H)], 'matches': int(inl.sum()), 'covered': round(covered, 3), 'fixed': 0.0}); continue
    keep = cv2.GaussianBlur(wrong.astype(np.float32), (0, 0), max(1.0, 0.002 * size))[..., None] * (1 - odd)[..., None]
    # The picture's grain, so the new print sits in the photo.
    noise = (g1 - cv2.GaussianBlur(g1, (0, 0), 1.0)); quiet = cv2.GaussianBlur(np.abs(f2), (0, 0), 3) < 4
    grain = float(np.std(noise[quiet & (core > 0)])) if (quiet & (core > 0)).sum() > 500 else 0.0
    lit = np.clip(lit + np.random.default_rng(1).normal(0, min(grain, 4.0), g1.shape)[..., None], 0, 255)
    out[sl] = np.clip(out[sl] * (1 - keep) + lit * keep, 0, 255).astype(np.uint8)
    placed.append({'box': [round(float(v), 3) for v in (x0 / W, y0 / H, x1 / W, y1 / H)], 'matches': int(inl.sum()), 'covered': round(covered, 3), 'fixed': round(float(wrong.sum()) / core.sum(), 3)})
if not placed: done(False, reason='no pack lined up well enough')
cv2.imwrite(sys.argv[3], out)
done(True, packs=len(placed), placed=placed)
