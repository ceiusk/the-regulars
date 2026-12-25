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

# ---- 1. tree foliage: ink drawn over the wall, so alpha = how much darker than the repaired wall
tp = poly([(0, 0), (445, 0), (445, 45), (345, 95), (305, 175), (262, 300), (185, 350), (105, 385), (62, 445), (0, 455)])
dark = ((cv2.GaussianBlur(g, (0, 0), 1.0) < 150) & tp).astype(np.float32)
region = (cv2.GaussianBlur(dark, (0, 0), 5) > 0.2) & tp
region = (cv2.dilate(region.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0) & tp
region[:, 40:84] = False                         # the lamp-post stays still
n, lab, st, cen = cv2.connectedComponentsWithStats(region.astype(np.uint8))
keep = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > 1500]
allm = np.isin(lab, keep)
# wall behind the foliage: smooth tone from the bright wall nearby (ink and wires excluded) plus the paper grain
box = np.zeros((H, W), bool); box[:560, :520] = True
valid = (g > 135) & box & ~(cv2.dilate(allm.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0)
gf = g.astype(np.float32)
num = cv2.GaussianBlur(gf * valid, (0, 0), 22); den = cv2.GaussianBlur(valid.astype(np.float32), (0, 0), 22)
smooth = np.where(den > .02, num / np.maximum(den, 1e-3), 225)
patch = gf[120:300, 560:900]; grain = patch - cv2.GaussianBlur(patch, (0, 0), 1.6)   # plain wall, fine grain only
grain = np.tile(grain, (H // grain.shape[0] + 1, W // grain.shape[1] + 1))[:H, :W]
wg = np.maximum(np.clip(smooth + grain, 0, 255), gf)   # never darker than the picture, so alpha >= 0
base[allm] = np.dstack([wg] * 3)[allm].round().astype(np.uint8)
for k, i in enumerate(keep):
    m = lab == i
    a = np.clip(1 - g.astype(np.float32) / np.maximum(wg, 1), 0, 1) * m
    x0, y0, x1, y1 = bbox(m)
    rgba = np.zeros((y1 - y0, x1 - x0, 4), np.uint8); rgba[..., 3] = (a[y0:y1, x0:x1] * 255 + .5).astype(np.uint8)
    save(f'tree{k}', rgba, x0, y0, kind='tree', pivot=[-120, -60])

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
    hull = cv2.convexHull(np.vstack(cn)); sub = np.zeros_like(c); cv2.fillConvexPoly(sub, hull, 255)
    if k == 2: sub[:, :32] = 0                  # keep the post out of the cut
    m[y0:y1, x0:x1] = sub
    if m.sum() < 255 * 120: continue
    fill = cv2.inpaint(base, cv2.dilate(m, np.ones((5, 5), np.uint8)), 5, cv2.INPAINT_TELEA)
    bx0, by0, bx1, by1 = bbox(m > 0, 1)
    al = cv2.GaussianBlur(cv2.erode(m, np.ones((2, 2), np.uint8)), (3, 3), 0)
    rgba = np.dstack([base[..., 0], base[..., 1], base[..., 2], al])[by0:by1, bx0:bx1].copy()
    base = np.where((cv2.dilate(m, np.ones((3, 3), np.uint8)) > 0)[..., None], fill, base)
    save(f'leaf{k}', rgba, bx0, by0, kind='leaf', pivot=[(bx0 + bx1) / 2, (by0 + by1) / 2])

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

cv2.imwrite(OUT + '/base.png', base)
Image.open(OUT + '/base.png').save(OUT + '/base.webp', quality=92, method=6); os.remove(OUT + '/base.png')
json.dump(dict(w=W, h=H, layers=layers), open('src/components/cafeLayers.json', 'w'), indent=1)
print(len(layers), 'layers', [l['name'] for l in layers])

# self-check: layers over the repaired base must give back the original picture
comp = base.astype(np.float32)
for l in layers:
    L = cv2.imread(f"{OUT}/layers/{l['name']}.png", cv2.IMREAD_UNCHANGED).astype(np.float32)
    a = L[..., 3:4] / 255; sl = (slice(l['y'], l['y'] + l['h']), slice(l['x'], l['x'] + l['w']))
    col = L[..., :3] if l['kind'] != 'tree' else 0
    comp[sl] = comp[sl] * (1 - a) + col * a
print('rest-state max error vs original:', np.abs(comp - src.astype(np.float32)).max(), 'mean', np.abs(comp - src.astype(np.float32)).mean())
