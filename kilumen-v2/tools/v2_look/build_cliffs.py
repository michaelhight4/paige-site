#!/usr/bin/env python3
"""Kilumen V2: original cliff, ledge, stair and battle-pad art, generated from scratch (no source art).
Three planes each: warm lit LIP on top, faceted rock FACE lit from the top left, cool FOOT with a contact shadow on the ground below.
A face is a 4-square strip that repeats seamlessly, in 4 end shapes (m = middle, l / r = that end is free, o = both).
Output: art/world/overworld/v2/cliffs.png + .json {"<kind>_<style>_<end>": {x, y, w, h}}. Usage: python tools/v2_look/build_cliffs.py"""
import json, os
import numpy as np
from PIL import Image, ImageDraw
from rocklib import *
def ends(rgb, a, y0, y1, taper, round_top):  # cut the free end of each square, with a lit / shaded side edge
    out = {}
    for e in 'mlro':
        p, q = rgb.copy(), a.copy()
        for k in range(4):
            for y in range(y0, y1):
                f = (y - y0) / max(1, y1 - y0); j = int(2 * np.sin(y * .55 + k) + 2 * np.sin(y * .23 + k * 2)); cut = int(4 + taper * (1 - f) + (round_top * max(0, 1 - (y - y0) / round_top) ** 2 if round_top else 0)) + max(0, j)
                if e in 'lo': X = k * 64; q[y, X:X + cut] = 0; p[y, X + cut:X + cut + 2] = p[y, X + cut:X + cut + 2] * .35 + hx('2c2c5c') * .5
                if e in 'ro': X = k * 64 + 64; q[y, X - cut:X] = 0; p[y, X - cut - 9:X - cut] = p[y, X - cut - 9:X - cut] * .74 + hx('343472') * .14; p[y, X - cut - 2:X - cut] = p[y, X - cut - 2:X - cut] * .5 + hx('2c2c5c') * .4
        out[e] = np.dstack([p, q])
    return out
A = {}
def face(name, base, cols, H, y0, thick, rag, cw, ch, seed, taper, rt):
    F = H - 10; rgb = rock(256, H, base, cw, ch, seed); a = np.zeros((H, 256)); a[y0 + 2:F] = 255
    lip(rgb, a, y0, thick, cols, seed + 5, rag)
    for x in range(256):  # little stones break the straight foot line
        a[F - int(1.5 + 1.5 * np.sin(x * np.pi / 32) * np.sin(x * np.pi / 16)):F, x] = 0
    for e, im in ends(rgb, a, y0, F, taper, rt).items():
        im = im.copy(); solid = im[F - 5:F, :, 3].max(0) > 0
        for i, al in enumerate((150, 120, 92, 72, 54, 38, 24, 12)):  # contact + soft shade on the ground, leaning right
            s = np.zeros(256, bool)
            for k in range(4):
                b = solid[k * 64:k * 64 + 64]; s[k * 64:k * 64 + 64] |= b
                if e in 'ro': s[k * 64:k * 64 + 64] |= np.roll(b, min(i, 4)) & (np.arange(64) > 8)
            y = F + i - 1; m = s & (im[y, :, 3] == 0); im[y, m] = [18, 24, 52, al]
        for y in range(F - 4, F - 1): m = solid & (im[y, :, 3] == 0); im[y, m] = [18, 24, 52, 165]
        A[f'{name}_{e}'] = im
for st, base, cols, rag in (('grass', 'a87f5c', GRASS, 7), ('dark', '8b7468', DARK, 7), ('snow', '8791b4', SNOW, 6), ('sand', 'b48f66', SAND, 2), ('cave', '86808e', STONE, 1), ('city', 'a5a1ae', CITY, 0)):
    s = sum(map(ord, st)); face('ledge_' + st, base, cols, 72, 20, 10, rag, 32 if st != 'city' else 64, 15 if st != 'city' else 18, s, 1, 7)
    if st in ('grass', 'dark', 'snow'): face('cliff_' + st, base, cols, 138, 2, 13, rag + 2, 32, 24, s + 9, 5, 9)
def stairs(name, base, down, snow=False, wood=False):  # five treads between low side walls; a down flight sinks into cool dark
    R = [tuple(int(v) for v in c) for c in ramp(base)]; im = Image.new('RGBA', (64, 64)); d = ImageDraw.Draw(im); N = 5; h = 11
    for i in range(N):  # 0 = far (top of the picture)
        y = 4 + i * h; ins = 0
        t, f = (R[5] if not i else R[4], R[2])
        if down: k = [.28, .42, .6, .8, 1][i]; t, f = [tuple(int(v * k + c * (1 - k)) for v, c in zip(q, (24, 24, 58))) for q in (R[4], R[2])]
        d.rectangle([8, y, 55, y + 6], fill=(*t, 255)); d.rectangle([8, y + 7, 55, y + h - 1], fill=(*f, 255)); d.line([8, y, 55, y], fill=(*(R[5] if not down else t), 255)); d.line([8, y + h - 1, 55, y + h - 1], fill=(*(R[1] if not down else tuple(int(v * .7) for v in f)), 255))
        for x in ((22, 41) if i % 2 else (31,)) if not wood else (): d.line([x, y + 1, x, y + 6], fill=(*(R[3] if not down else f), 255))
        d.rectangle([8, y, 12, y + h - 1], fill=(*(R[2] if not down else f), 255)) # shade of the left wall
    for x0 in (1, 55):  # side walls: top plane + front
        d.rectangle([x0, 1, x0 + 7, 59], fill=(*R[0], 255)); d.rectangle([x0 + 1, 2, x0 + 6, 52], fill=(*R[4], 255)); d.rectangle([x0 + 1, 2, x0 + 2, 52], fill=(*R[5], 255)); d.rectangle([x0 + 1, 53, x0 + 6, 58], fill=(*R[2], 255))
        for y in range(14, 52, 13) if not wood else (): d.line([x0 + 1, y, x0 + 6, y], fill=(*R[3], 255))
        if snow: d.rectangle([x0, 0, x0 + 7, 50], fill=(233, 239, 246, 255)); d.rectangle([x0, 0, x0 + 7, 1], fill=(255, 250, 240, 255)); d.rectangle([x0, 48, x0 + 7, 51], fill=(188, 203, 226, 255))
    d.line([1, 60, 62, 60], fill=(18, 24, 52, 130)); d.line([3, 61, 63, 61], fill=(18, 24, 52, 80)); d.line([4, 62, 63, 62], fill=(18, 24, 52, 40)); A[name] = np.array(im).astype(float)
for n, b, k in (('cave', '88828f', {}), ('stone', 'b0a494', {}), ('snow', '98a2be', dict(snow=True)), ('wood', '9a6239', dict(wood=True)), ('steel', '8c96aa', dict(wood=True))):
    for dn in (0, 1): stairs(f'stairs_{n}_{"down" if dn else "up"}', b, dn, **k)
def pad(name, base, cols, W, H, seed):  # battle ground: a low round slab of rock
    t = rock(256 * 2, H, base, 64, 24, seed, .6); rgb = np.zeros((H, W, 4)); top = np.array([hx(c) for c in cols]); r = np.random.default_rng(seed); ry, D = (H - 26) / 2, 18
    for y in range(H):
        for x in range(W):
            u = (x - W / 2) / (W / 2 - 3); w = u * u
            if w >= 1: continue
            s = (1 - w) ** .5; yt, yb = ry + 2 - ry * s, ry + 2 + ry * s; yb += 1.5 * np.sin(x * .19) + np.sin(x * .07)
            if yt <= y < yb: q = (y - yt) / (yb - yt); rgb[y, x] = [*(top[0] if y < yt + 2 else top[1] * (1.04 - .12 * q) if y < yb - 3 else top[0]), 255]
            elif yb <= y < yb + D * (.5 + .5 * s): rgb[y, x] = [*t[y, x % 512], 255]
            elif yb <= y < yb + D * (.5 + .5 * s) + 5: rgb[y, x] = [18, 24, 52, 110 - 20 * (y - yb - D * (.5 + .5 * s))]
    for _ in range(W // 5):  # chips and cracks lying flat on the top
        a, l = r.uniform(0, 6.28), r.uniform(.1, .85); x, y = int(W / 2 + np.cos(a) * l * W / 2), int(ry + 2 + np.sin(a) * l * ry); L = int(r.integers(5, 16))
        for i in range(L):
            if x + i < W and rgb[y, x + i, 3] == 255: rgb[y, x + i, :3] = top[2] * .55 + top[1] * .45; rgb[y - 1, x + i, :3] = top[0] * .4 + top[1] * .6
    A[name] = rgb
pad('pad_cave', '5b6390', ('8f9cc8', '66719f', '4a5284'), 420, 130, 3); pad('pad_mountain', 'a08672', ('e2cda4', 'bda27e', '8e7866'), 420, 130, 8)
js, x, y, rh = {}, 0, 0, 0; W = 1040
for n, im in A.items():
    h, w = im.shape[:2]
    if x + w > W: x, y, rh = 0, y + rh + 2, 0
    js[n] = dict(x=x, y=y, w=w, h=h); x += w + 2; rh = max(rh, h)
sheet = Image.new('RGBA', (W, y + rh)); [sheet.paste(Image.fromarray(np.clip(im, 0, 255).astype('uint8'), 'RGBA'), (js[n]['x'], js[n]['y'])) for n, im in A.items()]
sheet.save(OUT + '/cliffs.png', optimize=True); json.dump(js, open(OUT + '/cliffs.json', 'w', newline='\n'), indent=0); print(sheet.size, len(js))
