"""Real pack in the closing shot.

AI video models garble small pack text. For every shot of a video (the closing shot required, earlier ones
best effort) this tracks the generated product pack (SIFT match against the real pack cut-out, RANSAC homography, frame-to-frame fallback, corner
smoothing), and composites the real pack photo over it, light-matched, so the ad ends on the true label
standing in the scene. Frames where something passes in front of the pack (low match quality) are skipped
by starting the swap after the last such frame.

usage: pack_replace.py in.mp4 pack.png out.mp4 [cuts] [natural]
cuts: known cut times in seconds, comma separated (a jump cut inside one take is too small to detect)
natural: give the pack the room's own black and white points, for footage that should look shot on a phone
prints JSON: {"ok": true, "start": s, "end": e, "tracked": n} or {"ok": false, "reason": "..."}; always exits 0 (read ok).
"""
import os, sys, json, subprocess
import cv2, numpy as np

def done(ok, **kw):
    print(json.dumps({'ok': ok, **kw})); sys.exit(0)

inp, pack_path, out = sys.argv[1:4]
cap = cv2.VideoCapture(inp)
fps = cap.get(cv2.CAP_PROP_FPS) or 24
W, H = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
frames = []
while True:
    ok, f = cap.read()
    if not ok: break
    frames.append(f)
N = len(frames)
if N < fps * 2: done(False, reason='video too short')

# Last shot: the last hard cut (frame difference far above the clip's norm).
small = [cv2.resize(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), (90, 160)).astype(np.float32) for f in frames]
diff = np.array([0.0] + [float(np.mean(np.abs(small[i] - small[i - 1]))) for i in range(1, N)])
thr = max(18.0, 4 * float(np.median(diff[1:])))
# A cut is an isolated spike; fast motion (a shake) gives a run of high differences and is not a cut.
nb = lambda i: max(diff[i - 1] if i > 1 else 0.0, diff[i + 1] if i + 1 < N else 0.0)
cuts = [i for i in range(1, N) if diff[i] > thr and diff[i] > 1.6 * nb(i)]
known = [int(round(float(c) * fps)) for c in (sys.argv[4].split(',') if len(sys.argv) > 4 and sys.argv[4] else [])]
cuts = sorted({c for c in cuts if all(abs(c - k) > 0.3 * fps for k in known)} | {k for k in known if 0 < k < N})

pack = cv2.imread(pack_path, cv2.IMREAD_UNCHANGED)
if pack is None or pack.shape[2] != 4: done(False, reason='pack photo needs a transparent background')
ys, xs = np.where(pack[:, :, 3] > 10)
pack = pack[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
prgb, pa = pack[:, :, :3], pack[:, :, 3]
ph, pw = pa.shape
sift = cv2.SIFT_create(4000)
gray = lambda im: cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
kp_p, de_p = sift.detectAndCompute(gray(prgb), (pa > 128).astype(np.uint8) * 255)
bf = cv2.BFMatcher()
corners = np.float32([[0, 0], [pw, 0], [pw, ph], [0, ph]]).reshape(-1, 1, 2)

def homog(kpa, dea, kpb, deb, ratio=0.75):
    if dea is None or deb is None or len(kpb) < 12: return None, 0
    good = [a for a, b in (x for x in bf.knnMatch(dea, deb, k=2) if len(x) == 2) if a.distance < ratio * b.distance]
    if len(good) < 12: return None, len(good)
    src = np.float32([kpa[g.queryIdx].pt for g in good]).reshape(-1, 1, 2)
    dst = np.float32([kpb[g.trainIdx].pt for g in good]).reshape(-1, 1, 2)
    Hm, mask = cv2.findHomography(src, dst, cv2.RANSAC, 4.0)
    return Hm, int(mask.sum()) if mask is not None else 0

def sane(q):
    q2 = q.reshape(-1, 2).astype(np.float32)
    a = cv2.contourArea(q2)
    return 0.01 * W * H < a < 0.85 * W * H and cv2.isContourConvex(q2)

def process_shot(shot0, shot1):
    quads, inl = {}, {}
    prev = None
    for i in range(shot0, shot1):
        kp_f, de_f = sift.detectAndCompute(gray(frames[i]), None)
        Hm, n = homog(kp_p, de_p, kp_f, de_f)
        q = cv2.perspectiveTransform(corners, Hm) if Hm is not None and n >= 15 else None
        if q is not None and not sane(q): q = None
        if q is None and prev is not None:
            Hf, n2 = homog(prev[0], prev[1], kp_f, de_f, 0.8)
            if Hf is not None and n2 >= 15 and prev[2] is not None:
                q = cv2.perspectiveTransform(prev[2], Hf); n = 0
                if not sane(q): q = None
        if q is not None: quads[i], inl[i] = q.reshape(4, 2), n
        prev = (kp_f, de_f, q if q is not None else (prev[2] if prev else None))

    if len(quads) < 0.7 * (shot1 - shot0): return {'shot': [round(shot0 / fps, 2), round(shot1 / fps, 2)], 'ok': False, 'reason': f'tracked {len(quads)} of {shot1 - shot0} frames'}
    # Frames with weak direct matching (a hand passing in front) borrow the nearest good frame's position.
    # A static or slow shot barely moves, so the swap can start right on the cut, where nobody sees it
    # appear; if the pack is unclear for longer than half a second, start after it instead (with a fade).
    # Weak is judged against the second around a frame: in a push-in the match count drifts as the pack grows.
    def med(i):
        near = [inl[k] for k in range(max(shot0, i - int(fps)), min(shot1, i + int(fps) + 1)) if inl.get(k, 0) > 0]
        return float(np.median(near)) if near else 1e9
    weak = [i for i in range(shot0, shot1) if i not in quads or inl.get(i, 0) < 0.5 * med(i)]
    for i in weak: quads.pop(i, None)
    lead = next((i for i in range(shot0, shot1) if i in quads), shot1) - shot0
    start = shot0 if lead <= int(0.5 * fps) else max([i + 1 for i in weak if i < shot0 + (shot1 - shot0) // 2] + [shot0])
    start = min(start, shot1 - int(fps * 0.6))
    idx = sorted(quads)
    if len([k for k in idx if k >= start]) < fps * 0.6: return {'shot': [round(shot0 / fps, 2), round(shot1 / fps, 2)], 'ok': False, 'reason': 'pack not clear long enough'}
    full = {}
    for i in range(start, shot1):
        j = int(np.searchsorted(idx, i))
        a, b = idx[max(0, min(j, len(idx) - 1) - (0 if i in quads else 1))], idx[min(j, len(idx) - 1)]
        if i in quads: full[i] = quads[i]
        elif i <= a: full[i] = quads[a]
        elif i >= b: full[i] = quads[b]
        else: full[i] = quads[a] + (quads[b] - quads[a]) * (i - a) / (b - a)
    keys = list(range(start, shot1))
    HS = {}
    for k, i in enumerate(keys):
        q = np.mean([full[keys[m]] for m in range(max(0, k - 3), min(len(keys), k + 4))], axis=0)
        c = q.mean(axis=0); q = c + (q - c) * 1.04  # cover the generated pack's edges
        HS[i] = cv2.getPerspectiveTransform(corners.reshape(4, 2), q.astype(np.float32))
    # Occlusion: unwarp every frame into the pack's own coordinates; the median over the shot is the pack as the
    # footage shows it (garbled text included). Pixels far from that median in one frame are something moving in
    # front of it (an arm, a hand, a shaker), so the footage is kept there.
    sc = 0.25
    sw, sh = max(8, int(pw * sc)), max(8, int(ph * sc))
    S_ = np.diag([sc, sc, 1.0])
    unw = {i: cv2.warpPerspective(frames[i], S_ @ np.linalg.inv(HS[i]), (sw, sh)).astype(np.float32) for i in keys}
    plate = np.median(np.stack([unw[i] for i in keys]), axis=0)
    plate_b = cv2.GaussianBlur(plate, (0, 0), 2.5)
    pmask = cv2.resize((pa > 128).astype(np.uint8), (sw, sh), interpolation=cv2.INTER_NEAREST)
    pedge = pmask - cv2.erode(pmask, np.ones((7, 7), np.uint8))
    thick = max(3, int(0.07 * sw)) | 1  # an arm or a hand is wide; an outline mismatch is a thin line
    rim = max(3, int(0.07 * sw)) | 1
    inner = cv2.erode(cv2.copyMakeBorder(pmask, 1, 1, 1, 1, cv2.BORDER_CONSTANT), np.ones((rim, rim), np.uint8), iterations=2)[1:-1, 1:-1]
    def occlusion(i):
        # The core of an occluder is found on blurred images, so small misregistration of fine print (a push-in)
        # never reads as one; it is then grown a short way through the sharp difference, which catches an arm
        # over busy print (where blurred skin and blurred badges look alike) without spreading along the print.
        d_b = np.abs(cv2.GaussianBlur(unw[i], (0, 0), 2.5) - plate_b).mean(axis=2)
        d_f = cv2.GaussianBlur(np.abs(unw[i] - plate).mean(axis=2), (0, 0), 1.0)
        core = cv2.morphologyEx(((d_b > 34) & (pmask > 0)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((thick, thick), np.uint8))
        n_, lab = cv2.connectedComponents(core)
        if n_ > 1:  # things in front come in over the pack's edge; blobs wholly inside are label differences
            # and reach well into it; a sliver along the rim is the drawn pack's outline differing from the real one.
            touch = np.intersect1d(np.unique(lab[(core > 0) & (pedge > 0)]), np.unique(lab[(core > 0) & (inner > 0)]))
            core = (np.isin(lab, touch) & (lab > 0)).astype(np.uint8)
        fine = ((d_f > 38) & (pmask > 0)).astype(np.uint8) | core
        m = core
        for _ in range(8):
            m = cv2.dilate(m, np.ones((3, 3), np.uint8)) & fine
        m = cv2.dilate(m, np.ones((5, 5), np.uint8))
        full_m = cv2.warpPerspective(m.astype(np.float32), HS[i] @ np.linalg.inv(S_), (W, H))
        return cv2.GaussianBlur(full_m, (0, 0), 2.5).clip(0, 1)
    # Quality gate: the real pack must line up with the footage. Normalised correlation of the blurred
    # structure inside the pack (occluded pixels excluded), sampled through the shot; skip the shot below 0.55,
    # and skip it when something covers most of the pack for long (close-up handling shots).
    shot_tag = [round(shot0 / fps, 2), round(shot1 / fps, 2)]
    scores, covered = [], []
    pg = cv2.GaussianBlur(gray(prgb).astype(np.float32), (0, 0), 3)
    for i in keys[::4]:
        fw = cv2.warpPerspective(cv2.GaussianBlur(gray(frames[i]).astype(np.float32), (0, 0), 3), np.linalg.inv(HS[i]), (pw, ph))
        oc = cv2.resize(occlusion(i), (W, H))
        ocp = cv2.warpPerspective(oc, np.linalg.inv(HS[i]), (pw, ph))
        m = (pa > 128) & (ocp < 0.3)
        covered.append(1 - m.sum() / max(1, (pa > 128).sum()))
        if m.sum() < 500: continue
        a_, b_ = fw[m] - fw[m].mean(), pg[m] - pg[m].mean()
        scores.append(float((a_ * b_).sum() / (np.sqrt((a_ ** 2).sum() * (b_ ** 2).sum()) + 1e-6)))
    ncc = float(np.median(scores)) if scores else 0.0
    cov = float(np.median(covered)) if covered else 1.0
    # A pack followed in nearly every frame with nothing in front may sit a little off the drawn label's layout.
    strong = float(np.median([v for v in inl.values() if v > 0] or [0])) >= 30
    steady = len(idx) >= 0.95 * (shot1 - shot0) and cov < 0.15 and strong and ncc >= 0.3
    if ((ncc < 0.55 and not steady) or cov > 0.35) and not os.environ.get('PACK_NOGATE'):
        return {'shot': shot_tag, 'ok': False, 'reason': f'alignment {ncc:.2f}, covered {cov:.0%}', '_quads': full}
    pa_f = cv2.GaussianBlur(pa, (5, 5), 0).astype(np.float32) / 255.0
    prgb_soft = cv2.GaussianBlur(prgb, (0, 0), 0.6)
    # Scene lighting: the generated pack's broad shading (window light falling off across it, a darker side)
    # relative to the photo's, at a scale far coarser than any lettering, is laid onto the real pack.
    big = max(4.0, 0.12 * min(sw, sh))
    lum = lambda im: cv2.cvtColor(im.clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32) + 8
    m_s = (pmask > 0).astype(np.float32)
    def soft(x):  # blur inside the pack only, so the background doesn't bleed into the edges
        return cv2.GaussianBlur(x * m_s, (0, 0), big) / np.maximum(cv2.GaussianBlur(m_s, (0, 0), big), 1e-3)
    shade = soft(lum(plate)) / soft(lum(cv2.resize(prgb, (sw, sh), interpolation=cv2.INTER_AREA).astype(np.float32)))
    shade = shade / max(1e-3, float(np.median(shade[m_s > 0])))  # overall exposure is matched by gain below
    shade = cv2.resize(np.clip(shade, 0.72, 1.2), (pw, ph), interpolation=cv2.INTER_LINEAR)
    prgb_soft = (prgb_soft.astype(np.float32) * shade[:, :, None]).clip(0, 255).astype(np.uint8)
    # Tone: the room's own black and white points, per channel, so the photo does not sit deeper or cooler than the shot.
    natural = len(sys.argv) > 5 and sys.argv[5] == 'natural'
    m_t = pmask > 0
    small_p = cv2.resize(prgb_soft, (sw, sh), interpolation=cv2.INTER_AREA).astype(np.float32)
    toned = prgb_soft.astype(np.float32)
    for ch in range(3):
        lo_p, hi_p = np.percentile(small_p[:, :, ch][m_t], [8, 96]); lo_f, hi_f = np.percentile(plate[:, :, ch][m_t], [8, 96])
        k_ = float(np.clip((hi_f - lo_f) / max(20.0, hi_p - lo_p), 0.6, 1.15))
        toned[:, :, ch] = toned[:, :, ch] * k_ + float(np.clip(lo_f - lo_p * k_, -15, 45))
    if natural: prgb_soft = toned.clip(0, 255).astype(np.uint8)
    # Sensor grain: the footage's own noise level, measured on the generated pack (fine detail minus a blur).
    hp = [float(np.median(np.abs(cv2.cvtColor(frames[i], cv2.COLOR_BGR2GRAY).astype(np.float32) - cv2.GaussianBlur(cv2.cvtColor(frames[i], cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.2)))) for i in keys[::6]]
    grain = float(np.clip(1.4826 * np.median(hp), 0.8, 4.0))
    rng = np.random.default_rng(7)
    fade = max(1, int(round(0.12 * fps)))
    gain = None
    for k, i in enumerate(keys):
        Hm = HS[i]
        warped = cv2.warpPerspective(prgb_soft, Hm, (W, H)).astype(np.float32)
        wa = cv2.warpPerspective(pa_f, Hm, (W, H))
        if gain is None:  # match the scene's exposure once, from the generated pack's brightness
            m = wa > 0.9
            g = float(np.mean(frames[i].astype(np.float32)[m])) / max(1.0, float(np.mean(warped[m])))
            gain = float(np.clip(g, 0.8, 1.15))
        f = frames[i].astype(np.float32)
        occ = occlusion(i)
        # Contact shadow: a soft dark ellipse where the pouch meets the surface, so it sits on the bench.
        q = cv2.perspectiveTransform(corners, Hm).reshape(4, 2)
        bl, br = q[3], q[2]
        hq = float(np.linalg.norm(q[3] - q[0]))
        sh = np.zeros((H, W), np.float32)
        ctr = (bl + br) / 2 + np.float32([0, 0.008 * hq])
        ang = float(np.degrees(np.arctan2(br[1] - bl[1], br[0] - bl[0])))
        cv2.ellipse(sh, (int(ctr[0]), int(ctr[1])), (int(0.56 * np.linalg.norm(br - bl)), max(2, int(0.03 * hq))), ang, 0, 360, 1.0, -1)
        sh = cv2.GaussianBlur(sh, (0, 0), max(2.0, 0.018 * hq)) * (1 - occ)
        f = f * (1 - 0.55 * sh * min(1.0, (k + 1) / fade if start != shot0 else 1.0))[:, :, None]
        wa = (wa * (1 - occ))[:, :, None] * (1.0 if start == shot0 else min(1.0, (k + 1) / fade))
        noise = cv2.GaussianBlur(rng.normal(0, grain * 1.25, (H, W)).astype(np.float32), (0, 0), 0.6)[:, :, None]
        frames[i] = (f * (1 - wa) + (warped * gain + noise) * wa).clip(0, 255).astype(np.uint8)
    # Where the pack stands (top and bottom, 0 to 1), so captions can stay off its label.
    ends = [cv2.perspectiveTransform(corners, HS[i]).reshape(4, 2)[:, 1] / H for i in keys]
    box = [round(float(min(e.min() for e in ends)), 3), round(float(max(e.max() for e in ends)), 3)]
    return {'shot': shot_tag, 'ok': True, 'box': box, 'matches': int(np.median([v for v in inl.values() if v > 0] or [0])), 'start': round(start / fps, 2), 'tracked': len(idx), 'alignment': round(ncc, 2)}


# Label mode, for close-ups where the whole pack can't be swapped (the model drew the pouch open, bent or in a
# different layout, so its outline doesn't match the real one). Only the white label block (logo, tagline,
# flavour panel), where the garbled words are, is replaced: the block is found in each frame as the white
# region inside the tracked pack, its four corners are fitted and smoothed, and the real block is warped onto it.
hsv_p = cv2.cvtColor(prgb, cv2.COLOR_BGR2HSV)
_wm = ((hsv_p[:, :, 2] > 150) & (hsv_p[:, :, 1] < 60) & (pa > 128)).astype(np.uint8)
_n, _lab, _st, _ = cv2.connectedComponentsWithStats(_wm)
_panels = [_st[i] for i in range(1, _n) if _st[i][4] > 0.004 * _wm.size and _st[i][2] > 1.3 * _st[i][3]]
if _panels:
    bx0 = min(b[0] for b in _panels); by0 = min(b[1] for b in _panels)
    bx1 = max(b[0] + b[2] for b in _panels); by1 = max(b[1] + b[3] for b in _panels)
    block = prgb[by0:by1, bx0:bx1]
    bh_, bw_ = block.shape[:2]
    bcorn = np.float32([[0, 0], [bw_, 0], [bw_, bh_], [0, bh_]])
    bcorn_in_pack = bcorn + np.float32([bx0, by0])
else:
    block = None

def order4(q):
    c = q.mean(axis=0)
    q = q[np.argsort(np.arctan2(q[:, 1] - c[1], q[:, 0] - c[0]))]  # clockwise from the left in image coords
    k = int(np.argmin(q.sum(axis=1)))
    return np.roll(q, -k, axis=0)

def white(f):
    h = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    return ((h[:, :, 2] > 150) & (h[:, :, 1] < 60)).astype(np.uint8)

def label_shot(shot0, shot1, full):
    tag = [round(shot0 / fps, 2), round(shot1 / fps, 2)]
    if block is None: return {'shot': tag, 'ok': False, 'reason': 'no label panels on the pack photo'}
    k_close = max(9, int(W / 28)) | 1
    found = {}
    for i in range(shot0, shot1):
        if i not in full: continue
        Hp = cv2.getPerspectiveTransform(corners.reshape(4, 2), full[i].astype(np.float32))
        pred = cv2.perspectiveTransform(bcorn_in_pack.reshape(-1, 1, 2), Hp).reshape(4, 2)
        c = pred.mean(axis=0)
        region = np.zeros((H, W), np.uint8)
        cv2.fillConvexPoly(region, (c + (pred - c) * 1.3).astype(np.int32), 1)
        m = cv2.morphologyEx(white(frames[i]) & region, cv2.MORPH_CLOSE, np.ones((k_close, k_close), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(m)
        if n < 2: continue
        j = 1 + int(np.argmax(st[1:, 4]))
        cnt, _ = cv2.findContours((lab == j).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        hull = cv2.convexHull(cnt[0])
        ap = cv2.approxPolyDP(hull, 0.04 * cv2.arcLength(hull, True), True).reshape(-1, 2).astype(np.float32)
        if len(ap) != 4 or not cv2.isContourConvex(ap): continue
        a_found, a_pred = cv2.contourArea(ap), cv2.contourArea(pred.astype(np.float32))
        if not 0.6 < a_found / max(1.0, a_pred) < 1.8: continue
        found[i] = order4(ap)
    if len(found) < 0.4 * (shot1 - shot0): return {'shot': tag, 'ok': False, 'reason': f'label found in {len(found)} of {shot1 - shot0} frames'}
    # The label is fixed on the pack, so solve its place once, in the tracked pack's own coordinates (median over
    # the frames where it was found, robust to a hand hiding part of it), then carry it with the pack track.
    P = {i: cv2.getPerspectiveTransform(corners.reshape(4, 2), full[i].astype(np.float32)) for i in range(shot0, shot1)}
    u = np.stack([cv2.perspectiveTransform(found[i].reshape(-1, 1, 2), np.linalg.inv(P[i])).reshape(4, 2) for i in found])
    u_star = np.median(u, axis=0)
    spread = float(np.median(np.abs(u - u_star).max(axis=(1, 2)))) / max(pw, ph)
    q_all = {i: cv2.perspectiveTransform(u_star.reshape(-1, 1, 2).astype(np.float32), P[i]).reshape(4, 2) for i in range(shot0, shot1)}
    def iou(qa, qb):
        ma = np.zeros((H, W), np.uint8); mb = np.zeros((H, W), np.uint8)
        cv2.fillConvexPoly(ma, qa.astype(np.int32), 1); cv2.fillConvexPoly(mb, qb.astype(np.int32), 1)
        return (ma & mb).sum() / max(1, (ma | mb).sum())
    fit = float(np.median([iou(found[i], q_all[i]) for i in list(found)[::2]]))
    if (fit < 0.8 or spread > 0.06) and not os.environ.get('PACK_NOLABELGATE'):
        return {'shot': tag, 'ok': False, 'reason': f'label fit {fit:.2f}, spread {spread:.3f}'}
    keys = list(range(shot0, shot1))
    HB = {}
    for k, i in enumerate(keys):
        q = np.mean([q_all[keys[m]] for m in range(max(0, k - 2), min(len(keys), k + 3))], axis=0)
        c = q.mean(axis=0); q = c + (q - c) * 1.03
        HB[i] = cv2.getPerspectiveTransform(bcorn, q.astype(np.float32))
    # Occlusion (hands, spoon, jug), judged in the label's own coordinates.
    sc_ = min(1.0, 200.0 / bw_)
    sw_, sh_ = max(8, int(bw_ * sc_)), max(8, int(bh_ * sc_))
    S2 = np.diag([sc_, sc_, 1.0])
    unw = {i: cv2.warpPerspective(frames[i], S2 @ np.linalg.inv(HB[i]), (sw_, sh_)).astype(np.float32) for i in keys}
    ledge = np.zeros((sh_, sw_), np.uint8); ledge[:4, :] = ledge[-4:, :] = 1; ledge[:, :4] = 1; ledge[:, -4:] = 1
    def occl(i):
        hs = cv2.cvtColor(unw[i].clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV)
        v = hs[:, :, 2].astype(np.float32)
        # A printed label is black ink on white: anything coloured (skin, cocoa) or mid-grey over an area (a steel
        # spoon, glass, a shaker) is in front of it. Thin mid-grey is just letter edges, removed by the opening.
        op = lambda x: cv2.morphologyEx(x.astype(np.uint8), cv2.MORPH_OPEN, np.ones((4, 4), np.uint8))
        col, grey = op((hs[:, :, 1] > 60) & (v > 60)), op((v > 70) & (v < 140))
        m = np.zeros_like(col)
        for mk, need_edge in ((col, False), (grey, True)):  # grey blobs inside the label are blurred letters
            n_, lab_, st_, _ = cv2.connectedComponentsWithStats(mk)
            on_edge = set(np.unique(lab_[(mk > 0) & (ledge > 0)])) if need_edge else None
            keep = [j for j in range(1, n_) if st_[j][4] > 0.004 * mk.size and (not need_edge or j in on_edge)]
            m |= np.isin(lab_, keep).astype(np.uint8)
        return cv2.dilate(m, np.ones((5, 5), np.uint8)).astype(np.float32)
    ncc = fit
    feather = np.ones((bh_, bw_), np.float32)
    e = max(2, int(0.01 * bw_)); feather[:e, :] = feather[-e:, :] = 0; feather[:, :e] = 0; feather[:, -e:] = 0
    feather = cv2.GaussianBlur(feather, (0, 0), e)
    bsoft = cv2.GaussianBlur(block, (0, 0), 0.6)
    gain = None
    for i in keys:
        warped = cv2.warpPerspective(bsoft, HB[i], (W, H)).astype(np.float32)
        wa = cv2.warpPerspective(feather, HB[i], (W, H))
        if gain is None:
            mk = wa > 0.9
            gain = float(np.clip(np.mean(frames[i].astype(np.float32)[mk]) / max(1.0, np.mean(warped[mk])), 0.8, 1.15))
        oc = cv2.GaussianBlur(cv2.warpPerspective(cv2.resize(occl(i), (bw_, bh_)), HB[i], (W, H)), (0, 0), 2.0)
        wa = (wa * (1 - oc.clip(0, 1)))[:, :, None]
        frames[i] = (frames[i].astype(np.float32) * (1 - wa) + warped * gain * wa).clip(0, 255).astype(np.uint8)
    return {'shot': tag, 'ok': True, 'mode': 'label', 'alignment': round(ncc, 2)}


def defocus_shot(shot0, shot1, full):
    """Last resort for a close-up neither swap can match: soften the pack's printed areas (white panels and
    their text) as if focus were on the hands in front, so no misspelt word is readable. Coloured things
    (hands, cocoa) and the rest of the frame stay sharp."""
    tag = [round(shot0 / fps, 2), round(shot1 / fps, 2)]
    k_close = max(9, int(W / 40)) | 1
    sig = max(2.5, W / 220)
    for i in range(shot0, shot1):
        q = full.get(i)
        if q is None: continue
        c = q.mean(axis=0)
        region = np.zeros((H, W), np.uint8)
        cv2.fillConvexPoly(region, (c + (q - c) * 1.15).astype(np.int32), 1)
        hs = cv2.cvtColor(frames[i], cv2.COLOR_BGR2HSV)
        m = cv2.morphologyEx(white(frames[i]) & region, cv2.MORPH_CLOSE, np.ones((k_close, k_close), np.uint8))
        m = cv2.dilate(m, np.ones((5, 5), np.uint8)) & region
        m &= ~((hs[:, :, 1] > 60) & (hs[:, :, 2] > 60))  # skin and cocoa stay sharp
        m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), sig)[:, :, None]
        soft = cv2.GaussianBlur(frames[i], (0, 0), sig).astype(np.float32)
        frames[i] = (frames[i] * (1 - m) + soft * m).clip(0, 255).astype(np.uint8)
    return {'shot': tag, 'ok': True, 'mode': 'defocus'}

# Every shot long enough to matter; the closing shot is required, earlier shots are best effort.
bounds = [0] + cuts + [N]
results = []
for k in range(len(bounds) - 1):
    if bounds[k + 1] - bounds[k] < 0.6 * fps: continue
    r = process_shot(bounds[k], bounds[k + 1])
    if not r['ok'] and r.get('_quads') and not os.environ.get('PACK_NOLABEL'):
        lr = label_shot(bounds[k], bounds[k + 1], r['_quads'])
        if lr['ok']: r = {**lr, 'why': r['reason']}
        else: r = {**defocus_shot(bounds[k], bounds[k + 1], r['_quads']), 'why': r['reason'], 'label': lr['reason']}
    r.pop('_quads', None)
    results.append(r)
last = results[-1] if results and results[-1]['shot'][1] >= round((N - 1) / fps, 2) - 0.05 else None
if not last or not last['ok']: done(False, reason=(last or {}).get('reason', 'closing shot too short'), shots=results)

p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-',
                      '-i', inp, '-map', '0:v', '-map', '1:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p',
                      '-c:a', 'copy', '-shortest', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
for f in frames: p.stdin.write(f.tobytes())
p.stdin.close(); p.wait()
if p.returncode != 0: done(False, reason='encode failed')
done(True, start=last.get('start', last['shot'][0]), end=round(N / fps, 2), tracked=last.get('tracked', 0), mode=last.get('mode', 'pack'), shots=results)
