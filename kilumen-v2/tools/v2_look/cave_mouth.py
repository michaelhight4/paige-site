"""Kilumen V2: the way into a cave as a real outcrop: rounded shoulders, a lit cap in the colour of the ground around it, faceted rock face,
a dressed stone arch and a dark passage with a worn sill. 3 x 2 squares on the ground, grows upward only. Used by build_furniture.py."""
import math
import numpy as np
from PIL import Image
from rocklib import rock, ramp, hx, GRASS, DARK, SNOW, SAND, STONE
STYLES = {'grass': (GRASS, '8d8494', 4), 'dark': (DARK, '7d7688', 4), 'snow': (SNOW, '8a93b0', 1), 'sand': (SAND, 'a08f86', 1), 'cave': (STONE, '6d6884', 1)}
def mouth(style):
    capc, stone, rag = STYLES[style]; W, H = 192, 176; r = np.random.default_rng(12); cap = [hx(c) for c in capc]; a = np.zeros((H, W)); im = np.zeros((H, W, 3))
    face = rock(W, H, stone, 34, 24, 9, .45); x = np.arange(W)
    u = np.abs(x - 95.5) / 95.5; n = 2.2 * np.sin(x / 7.) + 1.6 * np.sin(x / 3.1 + 1)
    top = 4 + 62 * np.clip((u - .3) / .7, 0, 1) ** 1.9 + n * .8; lipy = top + 30 - 13 * u + n * .6  # outline of the hump; where the cap folds over into the face
    side = 2 + (np.arange(H) < 130) * (130 - np.arange(H)) * .06  # shoulders lean in
    for i in range(W):
        y0 = int(max(0, top[i])); e = int(lipy[i] + (r.uniform(0, 1) * rag * 1.6 if i % 3 == 0 else rag * .5))
        im[y0:, i] = face[y0:, i]; a[y0:, i] = 255; im[e:e + 7, i] = im[e:e + 7, i] * .58 + hx('2a2a5e') * .26
        im[y0:e, i] = cap[1]; im[y0:y0 + 3, i] = cap[0]; im[max(y0, e - 5):e, i] = cap[2]; im[e - 1:e, i] = cap[3]
    for _ in range(70):  # quiet life on the cap
        i, q = int(r.integers(8, W - 8)), r.uniform(.15, .75); y = int(top[i] + (lipy[i] - top[i]) * q); im[y:y + 2, i:i + int(r.integers(2, 5))] = cap[0] if r.random() < .6 else cap[2]
    for y in range(H):
        s = int(side[y]); a[y, :s] = 0; a[y, W - s:] = 0
    k = np.clip((x - W * .6) / (W * .4), 0, 1)[None, :, None] * .26; below = np.arange(H)[:, None] > lipy[None, :]; im = np.where(below[..., None], im * (1 - k) + im * hx('5c60a8') / 255 * k, im)  # right shoulder turns from the sun
    im[H - 5:] = im[H - 5:] * .62 + hx('12183a') * .3
    # arch: voussoirs around a 58 px wide passage
    yy, xx = np.mgrid[0:H, 0:W].astype(float); cx, R, cy = 95.5, 29., H - 52.
    d = np.where(yy < cy, np.hypot(xx - cx, yy - cy), np.abs(xx - cx)); ring = (d < R + 13) & (d >= R); hole = d < R; m = ramp('a49cac' if style != 'cave' else '8f8aa6')
    ang = np.where(yy < cy, np.degrees(np.arctan2(cy - yy, xx - cx)), np.where(xx < cx, 180 + (yy - cy) * 1.55, -(yy - cy) * 1.55)); seam = np.abs((ang + 360) % 22.5 - 11.25) > 10.1
    lit = -(xx - cx) / 60 + (cy - yy) / 60; lv = np.where(lit > .45, 4, np.where(lit < -.35, 2, 3)); lv = np.where(d > R + 11.4, np.where(lit > 0, 5, 1), lv); lv = np.where(d < R + 1.6, 1, lv); lv = np.where(seam, 1, lv)
    out = (d >= R + 13) & (d < R + 17) & (xx > cx - 20); im[out] = im[out] * .7 + hx('12183a') * .15
    im[ring] = m[lv[ring]]; depth = np.clip((yy - (cy - R)) / (H - cy + R), 0, 1)
    dark = np.array([hx('17132e'), hx('1d1836'), hx('272043'), hx('352c54'), hx('483d68')]); q = np.where(depth > .93, 4, np.where(depth > .84, 3, np.where(depth > .7, 2, np.where(depth > .45, 1, 0)))); im[hole] = dark[q[hole]]
    left = hole & (d > R - 6) & (xx < cx) ; im[left & (yy > cy - 18)] = hx('352c54')  # the passage wall catches a little light
    im[H - 4:, 68:124] = m[4]; im[H - 1:, 68:124] = m[1]
    img = Image.fromarray(np.dstack([np.clip(im, 0, 255), a]).astype('uint8'), 'RGBA').copy(); p = img.load()
    def crystal(x0, y0, s):  # the seam shows: a small cluster on each side
        for dx, w, h in ((-7, 4, 13), (6, 4, 16), (0, 5, 24)):
            for y in range(int(h * s)):
                f = y / (h * s); hw = w * s * (1 if f < .62 else (1 - f) / .38)
                for q in range(-math.ceil(hw), math.ceil(hw) + 1):
                    if abs(q) <= hw: p[int(x0 + dx * s + q), int(y0 - y)] = (*(hx('3a2a68') if abs(q) > hw - 1 else hx('c9a8f0') if q < -hw * .2 else hx('8f68cc') if q < hw * .4 else hx('6a4aa6')).astype(int), 255)
    crystal(30, H - 34, .95); crystal(163, H - 26, .8)
    def boulder(cx, w, h):
        b = rock(w, h, stone, max(8, w // 2), max(8, h // 2), cx, .3)
        for y in range(h):
            for q in range(w):
                e = ((q - w / 2 + .5) / (w / 2)) ** 2 + max(0, (h * .62 - y) / (h * .62)) ** 2
                if e <= 1: c = b[y, q] * (1.12 if y < h * .4 else .92); p[cx - w // 2 + q, H - h + y] = (*(ramp(stone)[0] if e > .86 or y == h - 1 else np.clip(c, 0, 250)).astype(int), 255)
    boulder(17, 28, 22); boulder(178, 24, 17); boulder(43, 16, 11); return img
if __name__ == '__main__':
    s = Image.new('RGBA', (192 * 5, 176), (111, 165, 81, 255)); [s.alpha_composite(mouth(k), (i * 192, 0)) for i, k in enumerate(STYLES)]; s.resize((1920, 352), 0).save('mouth.png')
