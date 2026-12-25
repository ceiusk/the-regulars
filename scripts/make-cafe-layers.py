"""Cuts the moving parts (tree foliage, loose leaves, hanging sign) out of the user's storefront
picture assets-upload/cafe_front.jpg into transparent layers, and repairs the wall behind them.
Layers composited at rest reproduce the original picture; the app only moves the layers.
Needs: pip install numpy opencv-python-headless pillow.   Run: python3 scripts/make-cafe-layers.py"""
import json, os
import cv2, numpy as np
from PIL import Image, ImageDraw

SRC = 'assets-upload/cafe_front.jpg'
OUT = 'public/assets/menu'
os.makedirs(OUT + '/layers', exist_ok=True)
src = cv2.imread(SRC)
H, W = src.shape[:2]
g = cv2.cvtColor(src, cv2.COLOR_BGR2GRAY)
base = src.copy()
layers = []

def poly(pts):
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon(pts, fill=255); return np.asarray(im) > 0

def save(name, rgba, x, y, **kw):
    cv2.imwrite(f'{OUT}/layers/{name}.png', rgba)
    layers.append(dict(name=name, x=int(x), y=int(y), w=rgba.shape[1], h=rgba.shape[0], **kw))

def bbox(m, pad=2):
    ys, xs = np.where(m); return max(xs.min() - pad, 0), max(ys.min() - pad, 0), min(xs.max() + 1 + pad, W), min(ys.max() + 1 + pad, H)

# ---- 1. tree foliage: only leaf masses move (thick branch, pole, cables and wall stay in the base).
# Masses are cut along their own outlines, split into compact pieces, each pivoting where it is closest to something that stays still.
tp = poly([(0, 0), (445, 0), (445, 45), (345, 95), (305, 175), (262, 300), (185, 350), (105, 385), (62, 445), (0, 455)])
ink = (cv2.GaussianBlur(g, (0, 0), .8) < 140).astype(np.float32)
dark = ((cv2.GaussianBlur(g, (0, 0), 1.0) < 150) & tp).astype(np.float32)
pole = np.zeros((H, W), bool); pole[:, 36:92] = True
blob = ((cv2.GaussianBlur(ink, (0, 0), 2.5) > .30) & tp & ~pole).astype(np.uint8)
blob = cv2.morphologyEx(blob, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(blob)
blob = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= 120]).astype(np.uint8)
region = (cv2.dilate(blob, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0) & tp & ~pole
# long thin ink (cables, twigs) stays put even where it crosses a leaf mass
thin = (ink > .5) & ~(cv2.morphologyEx(ink, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))) > .5)
tn, tl, tst, _ = cv2.connectedComponentsWithStats(thin.astype(np.uint8), connectivity=8)
longthin = np.isin(tl, [i for i in range(1, tn) if max(tst[i, 2], tst[i, 3]) >= 70 and tst[i, 4] < 3.2 * max(tst[i, 2], tst[i, 3])])
region &= ~(cv2.dilate(longthin.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
allm = region
# wall behind the foliage: pale wall tone on sparse twigs, local mean tone inside dense foliage, plus the paper grain
box = np.zeros((H, W), bool); box[:560, :520] = True
valid = (g > 135) & box & ~(cv2.dilate(allm.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0)
gf = g.astype(np.float32)
def wall(sig):
    num = cv2.GaussianBlur(gf * valid, (0, 0), sig); den = cv2.GaussianBlur(valid.astype(np.float32), (0, 0), sig)
    return num / np.maximum(den, 1e-3), den
s9, d9 = wall(9); s22, d22 = wall(22)       # local tone first, so the dappled shade carries on under the leaves
smooth = np.where(d9 > .08, s9, np.where(d22 > .02, s22, 225))
patch = gf[120:300, 560:900]; grain = patch - cv2.GaussianBlur(patch, (0, 0), 1.6)
grain = np.tile(grain, (H // grain.shape[0] + 1, W // grain.shape[1] + 1))[:H, :W]
dens = cv2.GaussianBlur(dark, (0, 0), 5)
wdense = np.clip((dens - .30) / .30, 0, 1) ** 1.2
under = smooth * (1 - wdense) + cv2.GaussianBlur(gf, (0, 0), 5) * wdense
wg = np.maximum(np.clip(under + grain, 0, 255), gf)   # never darker than the picture, so alpha >= 0
base[allm] = np.dstack([wg] * 3)[allm].round().astype(np.uint8)
# pieces: k-means inside each mass; pivot at the piece pixel nearest to the pole / picture edge / long ink
anchor = pole | longthin | (np.arange(W)[None, :] < 3)
dist = cv2.distanceTransform((~anchor).astype(np.uint8), cv2.DIST_L2, 5)
n, lab, st, _ = cv2.connectedComponentsWithStats(allm.astype(np.uint8))
k = 0
for i in range(1, n):
    ys, xs = np.where(lab == i)
    if len(xs) < 150: continue
    kk = max(1, round(len(xs) / 2200))
    if kk > 1:
        pts = np.float32(np.c_[xs, ys])
        _, cl, _ = cv2.kmeans(pts, kk, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, .5), 3, cv2.KMEANS_PP_CENTERS)
        cl = cl.ravel()
    else: cl = np.zeros(len(xs), int)
    for c in range(kk):
        sel = cl == c
        if sel.sum() < 80: continue
        px, py = xs[sel], ys[sel]
        m = np.zeros((H, W), bool); m[py, px] = True
        a = np.clip(1 - gf / np.maximum(wg, 1), 0, 1) * m
        x0, y0, x1, y1 = bbox(m, 1)
        j = np.argmin(dist[py, px]); pv = [int(px[j]), int(py[j])]
        r = float(np.hypot(px - pv[0], py - pv[1]).max())
        rgba = np.zeros((y1 - y0, x1 - x0, 4), np.uint8); rgba[..., 3] = (a[y0:y1, x0:x1] * 255 + .5).astype(np.uint8)
        save(f'tree{k}', rgba, x0, y0, kind='tree', pivot=pv, r=round(r, 1)); k += 1

# ---- 2. loose leaves: isolated, so cut their outline (filled) and repair the wall under them
leaf_boxes = [(176, 536, 244, 596, 120), (940, 858, 1010, 922, 150), (60, 425, 140, 520, 120), (1095, 1560, 1165, 1630, 150),
              (750, 1850, 820, 1910, 150), (860, 1950, 930, 2010, 150), (290, 1660, 360, 1710, 150)]
for k, (x0, y0, x1, y1, thr) in enumerate(leaf_boxes):
    c = g[y0:y1, x0:x1]
    t = cv2.morphologyEx((c < thr).astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    nn, lb, s2, _ = cv2.connectedComponentsWithStats(t)
    kp = np.zeros_like(t)
    for j in range(1, nn):
        if s2[j, cv2.CC_STAT_AREA] >= 40 and (x0 + s2[j, 0] > 0 or True): kp[lb == j] = 255
    cn, _ = cv2.findContours(kp, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cn: continue
    m = np.zeros((H, W), np.uint8)
    sub = np.zeros_like(c); cv2.drawContours(sub, cn, -1, 255, -1)   # the leaf's own outline, filled: no box, no wall dapple
    if k == 2: sub[:, :32] = 0                  # keep the post out of the cut
    m[y0:y1, x0:x1] = sub
    if m.sum() < 255 * 120: continue
    fill = cv2.inpaint(base, cv2.dilate(m, np.ones((5, 5), np.uint8)), 5, cv2.INPAINT_TELEA)
    bx0, by0, bx1, by1 = bbox(m > 0, 1)
    al = cv2.GaussianBlur(cv2.erode(m, np.ones((2, 2), np.uint8)), (3, 3), 0)
    rgba = np.dstack([base[..., 0], base[..., 1], base[..., 2], al])[by0:by1, bx0:bx1].copy()
    base = np.where((cv2.dilate(m, np.ones((3, 3), np.uint8)) > 0)[..., None], fill, base)
    save(f'leaf{k}', rgba, bx0, by0, kind='leaf', air=k < 4, pivot=[(bx0 + bx1) / 2, (by0 + by1) / 2])

# ---- 3. the hanging sign swings from its bracket
sm = np.zeros((H, W), np.uint8)
cv2.ellipse(sm, (389, 518), (82, 102), 0, 0, 360, 255, -1)
cv2.line(sm, (392, 344), (392, 430), 255, 11)
fill = cv2.inpaint(base, cv2.dilate(sm, np.ones((7, 7), np.uint8)), 6, cv2.INPAINT_TELEA)
x0, y0, x1, y1 = bbox(sm > 0, 1)
al = cv2.GaussianBlur(sm, (3, 3), 0)
rgba = np.dstack([base[..., 0], base[..., 1], base[..., 2], al])[y0:y1, x0:x1].copy()
base = np.where((cv2.dilate(sm, np.ones((5, 5), np.uint8)) > 0)[..., None], fill, base)
save('sign', rgba, x0, y0, kind='sign', pivot=[392, 340])

# ---- 4. dappled leaf shadows on the wall: a soft multiply layer, so they can drift without bending any ink
bg = cv2.cvtColor(base, cv2.COLOR_BGR2GRAY).astype(np.float32)
zone = poly([(84, 110), (440, 110), (440, 285), (300, 295), (300, 640), (84, 670)])
zone &= ~poly([(200, 315), (305, 315), (305, 410), (200, 410)])      # lamp
zone[:, 36:90] = False                                                # lamp-post
zone = cv2.GaussianBlur(zone.astype(np.float32), (0, 0), 14)         # soft edges, so the layer has no visible border when it drifts
bgw = cv2.morphologyEx(bg, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))   # thin ink (cables, bracket) is not shadow
sh = np.clip((1 - cv2.GaussianBlur(bgw, (0, 0), 5) / 238 - .05) * 1.15, 0, .5) * zone
sh = np.minimum(sh, 1 - bg / 255)                                     # so base/(1-sh) never exceeds white: exact at rest
x0, y0, x1, y1 = bbox(sh > 0.003, 4)
base = np.clip(base.astype(np.float32) / (1 - sh)[..., None], 0, 255).round().astype(np.uint8)
v = ((1 - sh[y0:y1, x0:x1]) * 255).round().astype(np.uint8)
save('shade', np.dstack([v, v, v]), x0, y0, kind='shade', pivot=[0, 0])

cv2.imwrite(OUT + '/base.png', base)
Image.open(OUT + '/base.png').save(OUT + '/base.webp', quality=92, method=6); os.remove(OUT + '/base.png')
json.dump(dict(w=W, h=H, layers=layers), open('src/components/cafeLayers.json', 'w'), indent=1)
print(len(layers), 'layers', [l['name'] for l in layers])

# self-check: layers over the repaired base must give back the original picture
comp = base.astype(np.float32)
for l in layers:
    L = cv2.imread(f"{OUT}/layers/{l['name']}.png", cv2.IMREAD_UNCHANGED).astype(np.float32)
    if l['kind'] == 'shade':
        comp[l['y']:l['y'] + l['h'], l['x']:l['x'] + l['w']] *= L / 255; continue
    a = L[..., 3:4] / 255; sl = (slice(l['y'], l['y'] + l['h']), slice(l['x'], l['x'] + l['w']))
    col = L[..., :3] if l['kind'] != 'tree' else 0
    comp[sl] = comp[sl] * (1 - a) + col * a
print('rest-state max error vs original:', np.abs(comp - src.astype(np.float32)).max(), 'mean', np.abs(comp - src.astype(np.float32)).mean())
