#!/usr/bin/env python3
"""Kilumen V2: original tree sprites, drawn from scratch as lit volumes (no source art).
Leaf clumps are spheres lit from the top left; the light value is broken up into leaf-sized dabs and snapped to a hue-shifted ramp
(warm yellow-green light -> cool blue-green shade). Output: art/world/overworld/v2/trees.png + trees.json (feet at `foot`).
Usage: python3 tools/v2_look/build_trees.py"""
import json, math, os, random
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = os.path.join(ROOT, 'art/world/overworld/v2')
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
RAMPS = {  # outline, deep shade, shade, base, light, sunlit, glint
    'leaf_a': ['1c3d40', '24524a', '2f6b4c', '43884c', '63a550', '8fc05a', 'c0da78'],
    'leaf_b': ['1b3a42', '225050', '2b6853', '3b8354', '57a056', '80ba5c', 'b0d474'],
    'leaf_c': ['213f3c', '2c5745', '3b7146', '558f48', '78aa4e', 'a3c45c', 'd0dc80'],
    'dark_a': ['162a3c', '1b3a48', '234f52', '30675a', '448060', '679c68', '98ba7c'],
    'dark_b': ['172844', '1e3850', '274c5a', '356464', '4b7e6a', '6c9a70', '9ab884'],
    'pine': ['14293a', '193a46', '22504f', '2f6857', '45825b', '6a9e64', '9cbd78'],
    'snow': ['1b2f4a', '234660', '2d6068', 'a9bfd8', 'cddaea', 'e6edf4', 'f6f2ea'],
    'bark': ['2c1f2c', '432c30', '62413a', '855c44', 'a67a54', 'c49c6c', 'dcbc88'],
}
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47

def leafnoise(w, h, rng, n):
    """Little overlapping leaf dabs: each has one brightness, so the shade edge breaks up into leaves instead of dots."""
    a = np.zeros((h, w)); yy, xx = np.mgrid[0:h, 0:w]
    for _ in range(n):
        x, y, v = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(-1, 1); rx, ry = rng.uniform(2.2, 4.4), rng.uniform(1.4, 2.6); t = rng.choice([-.5, .5])
        dx, dy = xx - x, yy - y; a[((dx + dy * t) / rx) ** 2 + (dy / ry) ** 2 < 1] = v
    return a

def paint(im, mask, t, ramp):
    lv = np.clip(np.round(t * 5.4 + .5), 1, 6).astype(int); pal = np.array([hx(c) for c in RAMPS[ramp]])
    im[mask, :3] = pal[lv][mask]; im[mask, 3] = 255

def outline(im, ramp, bottom_only=False):
    a = im[..., 3] > 0; e = np.zeros_like(a)
    e[:, 1:] |= ~a[:, :-1]; e[:, 0] = True; e[:, :-1] |= ~a[:, 1:]; e[:, -1] = True; e[1:] |= ~a[:-1]; e[0] = True; e[:-1] |= ~a[1:]; e[-1] = True
    e &= a; h, w = a.shape; yy, xx = np.mgrid[0:h, 0:w]
    lit = (xx - w / 2) / w + (yy - h / 2) / h < -.16  # no dark line on the sunlit rim
    im[e & ~lit, :3] = hx(RAMPS[ramp][0]); im[e & lit, :3] = hx(RAMPS[ramp][3])

def trunk(im, cx, y0, y1, w):
    h, W = im.shape[:2]; pal = [hx(c) for c in RAMPS['bark']]
    for y in range(int(y0), int(y1)):
        f = (y - y0) / max(1, y1 - y0); hw = w / 2 * (1 + .5 * max(0, f - .72) / .28)
        for x in range(int(cx - hw), int(cx + hw) + 1):
            if not 0 <= x < W: continue
            u = (x - cx) / hw; k = 4 - (u + 1) * 1.7 - (1.3 if f < .35 else 0) + (.5 if (x * 3 + y // 5) % 7 == 0 else 0)
            im[y, x] = (*pal[int(max(0, min(5, round(k))))], 255)
    for sx, sl in ((-1, 5), (1, 6)):  # root flare
        for i in range(sl): im[int(y1) - 1 - max(0, 2 - i // 2), int(np.clip(cx + sx * (w / 2 + i), 0, W - 1))] = (*pal[1 if sx > 0 else 2], 255)

def broadleaf(w, h, ramp, seed, trunk_h):
    rng = random.Random(seed); im = np.zeros((h, w, 4), np.uint8); cx = w / 2; ch = h - trunk_h; trunk(im, cx, ch - 22, h - 2, w * .15 + 1)
    R = w / 2 - 1; ry = ch / 2; blobs = []
    for ring, (n, a0, a1, k, rr) in enumerate(((7, 198, 342, .60, .42), (6, 176, 364, .50, .40), (5, 20, 160, .50, .40))):  # crown clumps: back arc, middle, front skirt
        for i in range(n):
            a = math.radians(a0 + (a1 - a0) * (i + rng.uniform(.3, .7)) / n); r = R * rr * rng.uniform(.9, 1.12)
            q = k if ring != 1 else k * rng.uniform(.55, 1.05)
            bx, by = cx + math.cos(a) * R * q, ry + math.sin(a) * ry * q * 1.02
            blobs.append((min(w - 1 - r, max(1 + r, bx)), min(ch - r * .92, max(r * .92 + 1, by)), r, ring))
    blobs.append((cx, ry, R * .7, -1)); blobs.sort(key=lambda b: b[3] * 1000 + b[1])
    yy, xx = np.mgrid[0:h, 0:w]; t = np.zeros((h, w)); m = np.zeros((h, w), bool); noise = leafnoise(w, h, rng, w * h // 9)
    for bx, by, r, ring in blobs:
        dx, dy = (xx + .5 - bx) / r, (yy + .5 - by) / (r * .92); d2 = dx * dx + dy * dy; s = d2 < 1 + noise * .16
        nz = np.sqrt(np.clip(1.08 - d2, 0, 1)); l = (-.55 * dx - .68 * dy + .5 * nz)
        gx, gy = (xx - cx) / R, (yy - ry) / ry; g = (-.40 * gx - .66 * gy)
        v = .39 + .30 * l + .33 * g + noise * .09 - .12 * (d2 > .80)
        t[s] = v[s]; m |= s
    paint(im, m, np.clip(t, .02, .99), ramp); outline(im, ramp); return im

def pine(w, h, ramp, seed, trunk_h, snow=False):
    rng = random.Random(seed); im = np.zeros((h, w, 4), np.uint8); cx = w / 2; ch = h - trunk_h; trunk(im, cx, ch - 8, h - 2, w * .13 + 1)
    yy, xx = np.mgrid[0:h, 0:w]; noise = leafnoise(w, h, rng, w * h // 10); T = 5
    for k in reversed(range(T)):
        y0 = ch * (k * .175); y1 = min(ch, y0 + ch * (.30 + .02 * k)); hw = (w / 2 - 1) * (.36 + .16 * k); f = (yy - y0) / (y1 - y0)
        u = (xx + .5 - cx) / (hw * np.clip(f, .02, 1) ** .82 + 1e-6); sag = 1 - .16 * np.abs(u) ** 2 + noise * .05 + .05 * np.cos(u * 11 + k)
        s = (f >= 0) & (np.abs(u) < 1) & (f < sag); v = .52 - .26 * u - .30 * f + noise * .1 + (.12 if k == 0 else 0)
        paint(im, s, np.clip(v, .02, .99), ramp)
        if snow:
            c = s & (f < .50 + noise * .16 - .20 * u); paint(im, c, np.clip(.86 - .24 * u - .2 * f + noise * .06, .56, .99), 'snow')
    outline(im, ramp); return im

SPECS = []
def add(kind, name, im): SPECS.append((kind, name, im))
for i, r in enumerate(('leaf_a', 'leaf_b', 'leaf_c', 'leaf_a')): add('leaf_s', f'leaf_s{i}', broadleaf(64, (116, 120, 112, 122)[i], r, 11 + i, 15))
for i, r in enumerate(('leaf_a', 'leaf_b', 'leaf_c', 'leaf_b')): add('leaf_l', f'leaf_l{i}', broadleaf(96, (140, 146, 136, 150)[i], r, 31 + i, 15))
for i, r in enumerate(('dark_a', 'dark_b', 'dark_a')): add('dark_s', f'dark_s{i}', broadleaf(64, (118, 122, 114)[i], r, 51 + i, 15))
for i, r in enumerate(('dark_a', 'dark_b', 'dark_b')): add('dark_l', f'dark_l{i}', broadleaf(96, (144, 150, 140)[i], r, 61 + i, 15))
for i in range(3): add('pine_s', f'pine_s{i}', pine(64, (124, 120, 128)[i], 'pine', 71 + i, 14))
for i in range(3): add('snow_s', f'snow_s{i}', pine(64, (124, 120, 128)[i], 'pine', 81 + i, 14, True))
for i in range(2): add('snow_l', f'snow_l{i}', pine(96, (156, 150)[i], 'pine', 91 + i, 16, True))
add('grand_l', 'grand_l0', broadleaf(128, 188, 'leaf_a', 97, 24))  # landmark oak: two squares of ground
for k, r in (('leaf', ('leaf_a', 'leaf_c')), ('dark', ('dark_a', 'dark_b'))):  # low growth in front of something that must stay in sight
    for i, q in enumerate(r): add(k + '_low', f'{k}_low{i}', broadleaf(62, 50 + i * 4, q, 101 + i, 2))
add('snow_low', 'snow_low0', pine(60, 56, 'pine', 111, 6, True))
W = 1024; x = y = rowh = 0; pos = {}
for kind, name, im in SPECS:
    h, w = im.shape[:2]
    if x + w > W: x, y, rowh = 0, y + rowh, 0
    pos[name] = dict(kind=kind, x=x, y=y, w=w, h=h); x += w; rowh = max(rowh, h)
sheet = Image.new('RGBA', (W, y + rowh))
for kind, name, im in SPECS: sheet.paste(Image.fromarray(im), (pos[name]['x'], pos[name]['y']))
os.makedirs(OUT, exist_ok=True); sheet.save(os.path.join(OUT, 'trees.png'), optimize=True)
json.dump({'_note': 'Generated by tools/v2_look/build_trees.py (original art). Feet: bottom centre of each cell.', 'sprites': pos}, open(os.path.join(OUT, 'trees.json'), 'w', newline='\n'), indent=1)
print(sheet.size, len(pos))
