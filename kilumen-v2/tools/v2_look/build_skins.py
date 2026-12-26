#!/usr/bin/env python3
"""Kilumen V2: original tile skins, generated from scratch (no source art). Tall grass = rows of real tufts whose patch edge is made of
whole tufts; cave rock = faceted wall face, calm dark top and lit rims. Which picture a square gets is decided in src/look/skins.js.
Output: art/world/overworld/v2/skins.png + .json. Usage: python tools/v2_look/build_skins.py"""
import json, math, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rocklib import rock, ramp, lip, hx, OUT, STONE
# ---- tall grass: blades are drawn pixel by pixel; tone climbs from cool root to warm tip, left side lit
KINDS = {'grass': dict(ramp=('24513f', '2f6b41', '3f8646', '5da04c', '86ba57', 'b0d46c'), head=None, H=32),
         'snow': dict(ramp=('2f5a72', '3a7488', '4f929c', '78b1b4', 'aed3d2', 'eef6f4'), head=None, H=32),
         'swamp': dict(ramp=('2c4a3c', '3b613f', '54793f', '748f46', '99a851', 'bcc26a'), head=('6b4632', '94643f'), H=36),
         'ember': dict(ramp=('4a2a38', '6c3a3a', '8e523c', 'b27a46', 'd0a458', 'e8cc84'), head=('7a3a34', 'b05a3c'), H=33),
         'fern': dict(ramp=('2e2458', '43317c', '5b459c', '7a62b8', 'a48ad4', 'd2bcf0'), head=None, H=30)}
def tuft(px, a, cx, base, r, k, small=False):
    C = [hx(c) for c in k['ramp']]; H = k['H'] * (.62 if small else 1); n = 5 if small else 8
    order = sorted(range(n), key=lambda i: -abs(i - (n - 1) / 2))  # outer blades first, the middle stands in front
    for i in order:
        s = (i - (n - 1) / 2) / ((n - 1) / 2); h = H * (1 - .34 * abs(s)) * r.uniform(.84, 1.08); lean = s * r.uniform(8, 12) + r.uniform(-1.5, 1.5); x0 = cx + s * 6; w = 4.6
        for j in range(int(h) + 1):
            f = j / h; x = x0 + lean * f ** 1.7; hw = max(.6, w * (1 - f) ** .8 / 2 + .35); y = int(base - j)
            if not 0 <= y < px.shape[0]: continue
            t = f * 4.3 - .15 + (.35 if s < 0 else -.15)
            for q in range(math.floor(x - hw), math.ceil(x + hw) + 1):
                e = (q - x) / hw
                if abs(e) > 1.15: continue
                lv = int(min(5, max(0, t + (.8 if e < -.25 else -.75 if e > .45 else 0)))); X = q % px.shape[1]; px[y, X] = C[lv]; a[y, X] = 255
        if k['head'] and not small and i == (n // 2) and r.random() < .55:
            x, y = int(x0 + lean), int(base - h - 2)
            for yy in range(y - 7, y + 3):
                for q in range(-1, 2):
                    if 0 <= yy < px.shape[0]: px[yy, (x + q) % px.shape[1]] = hx(k['head'][1 if q < 1 and yy < y else 0]); a[yy, (x + q) % px.shape[1]] = 255
ROWS = (18, 40, 61)
def cell_tufts(gx, gy):  # tufts of one square: fixed for each of the 4x4 pattern squares
    r = np.random.default_rng(900 + (gx % 4) * 7 + (gy % 4) * 31); out = []
    for i, b in enumerate(ROWS):
        for j in range(4): out.append((8 + j * 16 + (8 if i % 2 else 0) + r.uniform(-3, 3), b + r.uniform(-2, 2), int(r.integers(1e9)), i))
    return out
def keep(x, b, i, L, R): return not (L and x < 13) and not (R and x > 51)
def grass(kind, gx, gy, L, R, B, part):
    k = KINDS[kind]; W = 64 + 128; px = np.zeros((192, W, 3)); a = np.zeros((192, W)); T = []; C0 = hx(k['ramp'][0])
    for dy in (0, 1):  # this square and the one below, whose tips reach up into this one
        if dy and B: continue
        for dx in (-1, 0, 1):
            if dx < 0 and L or dx > 0 and R: continue
            for x, b, s, i in cell_tufts(gx + dx, gy + dy):
                if dx == 0 and not keep(x, b, i, L, R): continue
                T.append((b + dy * 64, x + dx * 64, s, i, dy))
    if part == 'back':  # rooted ground: cool and solid inside the patch, open at its edges
        r = np.random.default_rng(gx * 5 + gy); yy, xx = np.mgrid[0:64, 0:64]; m = np.zeros((64, 64), bool)
        for b, x, s, i, dy in T: m |= ((xx - x) / 14.) ** 2 + ((yy - b + 5) / 11.) ** 2 < 1
        s = np.zeros((64, 64), bool)
        for b, x, _, i, dy in T: s |= ((xx - x - 3) / 14.) ** 2 + ((yy - b) / 4.) ** 2 < 1
        px[64:128, 64:128][s] = (18, 24, 52); a[64:128, 64:128][s] = 90; px[64:128, 64:128][m] = C0; a[64:128, 64:128][m] = 255
    for b, x, s, i, dy in sorted(T):
        if part == 'front' and not dy and i != 2: continue  # the row before the feet, then the next square's tips over its roots
        if part == 'tips' and dy: continue
        tuft(px, a, x + 64, b + 64, np.random.default_rng(s), k)
    y0 = 0 if part == 'tips' else 64
    return np.dstack([px, a])[y0:y0 + 64, 64:128]
def patch(kd):  # the pattern repeats every 4 x 2 squares
    D = {}
    for gx in range(4):
        for gy in range(2):
            for i, e in enumerate('mlro'):
                q = (kd, gx, gy, i & 1, i >> 1)
                for B in (0, 1):
                    for part in ('back', 'front'): D[f'{kd}_{part}_{e}{B}_{gx}{gy}'] = grass(*q, B, part)
                D[f'{kd}_tips_{e}_{gx}{gy}'] = grass(*q, 1, 'tips')
    return D
def cave():
    P = {}
    # ---- cave rock
    top = rock(256, 256, "4d4766", 64, 32, 21, .99, True); mean = top.reshape(-1, 3).mean(0); top = mean * .8 + (top - mean) * .42
    for g in range(16): x, y = g % 4 * 64, g // 4 * 64; P[f'cave_top_{g % 4}{g // 4}'] = np.dstack([top[y:y + 64, x:x + 64], np.full((64, 64), 255.)])
    for H, nm in ((64, 'cave_face1'), (128, 'cave_face2')):
        im = rock(256, H, '716c86', 32, 20, 33 + H, .3); al = np.full((H, 256), 255.); lip(im, al, 0, 9, STONE, 4, 1)
        for i, k in enumerate((.86, .74, .6, .46)): im[H - 4 + i] = im[H - 4 + i] * k + hx('12183a') * (1 - k) * .6
        for x in range(4):
            for y in range(H // 64): P[f'{nm}_{x}{y}'] = np.dstack([im[y * 64:y * 64 + 64, x * 64:x * 64 + 64], al[y * 64:y * 64 + 64, x * 64:x * 64 + 64]])
    for m in range(1, 16):  # rim of the rock mass towards open floor (bits N1 E2 S4 W8)
        q = np.zeros((64, 64, 4)); r = np.random.default_rng(m)
        def edge(side, lit):
            n = [1.6 * math.sin(i * math.pi / 32 + side) + 1.4 * math.sin(i * math.pi * 3 / 32 + side * 2) + (1 if i // 8 % 3 == side % 3 else 0) for i in range(64)]
            for i in range(64):
                w = int(8 + n[i])
                for d in range(w + 3):
                    y, x = ((d, i), (i, 63 - d), (63 - d, i), (i, d))[side]
                    q[y, x] = [*(hx(lit) if d < 2 else hx(STONE[1]) * .86 if d < w - 2 else hx(STONE[2]) if d < w else hx('1c1c42')), 255 if d < w else 150]
        for s, lit in ((2, '8f8ba3'), (1, '8984a2'), (3, 'b9b2c4'), (0, 'c6bfcd')):
            if m >> s & 1: edge(s, lit)
        P[f'cave_rim_{m}'] = q
    return P
def cloud():  # sea of clouds: rows of puffs, cream on top, lilac below; open sides (N1 E2 S4 W8) end in whole puffs
    P = {}; C = [hx(c) for c in ('a9acd6', 'c3c6e6', 'dcdff2', 'eef0f8', 'fdf9f0')]; yy, xx = np.mgrid[0:64, 0:64]
    def puffs(gx, gy):
        r = np.random.default_rng(70 + gx % 4 * 5 + gy % 2 * 23); return [(11 + i * 21 + r.uniform(-4, 4) + (8 if j % 2 else 0), 12 + j * 21 + r.uniform(-3, 3), r.uniform(13, 18)) for j in range(3) for i in range(3)]
    for gx in range(4):
        for gy in range(2):
            for m in range(16):
                q = np.zeros((64, 64, 4)); T = []
                if not m: q[...] = [*C[1], 255]
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        if dy < 0 and m & 1 or dx > 0 and m & 2 or dy > 0 and m & 4 or dx < 0 and m & 8: continue
                        for x, y, R in puffs(gx + dx, gy + dy):
                            if m & 1 and y < 16 or m & 4 and y > 48 or m & 8 and x < 16 or m & 2 and x > 48: continue
                            T.append((y + dy * 64, x + dx * 64, R))
                for y, x, R in sorted(T):
                    d = np.hypot(xx - x, (yy - y) * 1.15) / R; k = d < 1; t = (yy - y) / R * .8 + (xx - x) / R * .35 + d * .25; lv = np.select([t < -.35, t < .05, t < .45, t < .8], [4, 3, 2, 1], 0)
                    for c in range(3): q[..., c][k] = np.array([v[c] for v in C])[lv][k]
                    q[..., 3][k] = 255
                P[f'cloud_{m}_{gx}{gy}'] = q
    return P
def lava():
    P = {}; r = rock(256, 256, '808080', 64, 32, 77, .99, True).mean(-1); lv = np.searchsorted(np.unique(r), r); n = lv.max(); pal = np.array([hx(c) for c in ('f6b04e', 'e8853a', 'b04a34', 'a04234', '963c34', '8c3834')])
    im = pal[np.clip(lv * 5 // max(1, n), 0, 5)]
    for g in range(16): x, y = g % 4 * 64, g // 4 * 64; P[f'lava_{g % 4}{g // 4}'] = np.dstack([im[y:y + 64, x:x + 64], np.full((64, 64), 255.)])
    for m in range(1, 16):
        q = np.zeros((64, 64, 4))
        for s in range(4):
            if not m >> s & 1: continue
            for i in range(64):
                w = int((13 if s == 0 else 6) + 1.8 * math.sin(i * math.pi / 16 + s) + (1 if i // 8 % 3 == s % 3 else 0))
                for d in range(w + 2): y, x = ((d, i), (i, 63 - d), (63 - d, i), (i, d))[s]; q[y, x] = [*(hx('5c5268') if d < w - 3 else hx('3a2c48') if d < w else hx('ffd27a')), 255]
        P[f'lava_rim_{m}'] = q
    for v in (0, 1):  # mine rail: sleepers on gravel, one bright crystal rail between two steel ones
        q = np.zeros((64, 64, 4))
        for a in range(0, 64, 16): q[14:52, a + 3:a + 13] = [*hx('7a5a48'), 255]; q[14:17, a + 3:a + 13, :3] = hx('a07c5e'); q[49:52, a + 3:a + 13, :3] = hx('4a3648'); q[14:52, a + 3, :3] = hx('94705a')
        for y, c in ((20, ('d0cede', '8b8aa4', '3e3c5c')), (41, ('d0cede', '8b8aa4', '3e3c5c')), (31, ('dcc8f4', '9a70d0', '4a3478'))): q[y] = [*hx(c[0]), 255]; q[y + 1:y + 3] = [*hx(c[1]), 255]; q[y + 3] = [*hx(c[2]), 255]
        P['rail_' + 'hv'[v]] = q.transpose(1, 0, 2) if v else q
    return P
# ---- masters' halls: a wall square is a lit cap (top plane) or, where open floor lies in front of it, a short cap + a coursed stone face
HALLS = {  # cap, face, inlay: every town's hall has its own stone, all darker than the pale floors so the maze reads at a glance
    'moss': ('8fa67e', '66805f', 'd9c27a'), 'blue': ('8aa9c4', '5a7ea6', 'cfe6ee'), 'violet': ('a79cc6', '7768a4', 'd9c0f4'), 'teal': ('86a89c', '58807a', 'd8d08a'), 'ember': ('b98a78', '8f5548', 'f2b65c'),
    'sea': ('84adb0', '4f8490', 'e8d9a8'), 'slate': ('9a9db4', '6b6e8c', 'f0c870'), 'ice': ('a9c6dc', '6f97bc', 'eaf6fa')}
def hall(nm):
    capc, facec, inl = HALLS[nm]; P = {}; CAP = 20; r = np.random.default_rng(sum(map(ord, nm))); t = ramp(capc); f = ramp(facec); G = [ramp(inl)[i] for i in (1, 3, 5)]; full = lambda q: np.dstack([q, np.full(q.shape[:2], 255.)])
    top = np.zeros((128, 256, 3)); top[:] = t[3]  # calm slabs 64 x 32, one quiet seam
    for j in range(4):
        for i in range(4):
            x0 = (i * 64 + (32 if j % 2 else 0)) % 256; k = r.uniform(-.05, .05)
            for x in range(x0, x0 + 64): top[j * 32:j * 32 + 32, x % 256] *= 1 + k
            top[j * 32:j * 32 + 32, x0] = t[3] * .72 + t[2] * .28; top[j * 32:j * 32 + 32, (x0 + 1) % 256] = t[3] * .7 + t[4] * .3
        top[j * 32] = t[3] * .72 + t[2] * .28; top[j * 32 + 1] = t[3] * .7 + t[4] * .3
    for g in range(8): x, y = g % 4 * 64, g // 4 * 64; P[f'hall_{nm}_top_{g % 4}{g // 4}'] = full(top[y:y + 64, x:x + 64])
    face = np.zeros((64, 256, 3)); face[:] = f[3]; face[:CAP] = top[:CAP]; face[0:1] = top[2]; H = 64 - CAP
    for j, (y0, h) in enumerate(((CAP, 15), (CAP + 15, 15), (CAP + 30, 14))):
        for i in range(8):
            x0 = i * 32 + (16 if j % 2 else 0); k = 1 + r.uniform(-.07, .07)
            for x in range(x0, x0 + 32):
                q = x % 256; e = x - x0; face[y0:y0 + h, q] = f[3] * k if e < 27 else f[3] * k * .6 + f[2] * .4; face[y0 + 1, q] = f[4]; face[y0 + h - 2:y0 + h, q] = f[2]; face[y0 + h - 1, q] = f[1]
            face[y0:y0 + h, x0 % 256] = f[1]; face[y0 + 1:y0 + h - 2, (x0 + 1) % 256] = f[4]
    k = np.clip((np.arange(H) - 6) / (H - 6), 0, 1)[:, None, None] * .34; face[CAP:] = face[CAP:] * (1 - k) + face[CAP:] * hx('6a6cb0') / 255 * k
    for y, c in ((CAP - 3, t[5]), (CAP - 2, t[4]), (CAP - 1, t[4]), (CAP, f[0]), (CAP + 1, f[1]), (CAP + 2, f[1] * .5 + f[2] * .5)): face[y] = c  # lit front edge of the cap, shade right under it
    for x in range(96 - 9, 96 + 10):  # one inlaid stone every four squares
        for y in range(43 - 9, 43 + 10):
            d = abs(x - 96) + abs(y - 43)
            if d <= 9: face[y, x] = f[0] if d > 7 else G[0] if (x - 96) + (y - 43) > 2 else G[2] if (x - 96) + (y - 43) < -3 else G[1]
    for g in range(4):
        for i, e in enumerate('mlro'):
            q = face[:, g * 64:g * 64 + 64].copy()
            if i & 1: q[:CAP, 0:1] = t[2]; q[:CAP, 1:4] = t[5]; q[CAP:, 0:1] = f[0]; q[CAP:, 1:4] = q[CAP:, 1:4] * .45 + f[5] * .55
            if i & 2: q[:CAP, 63:] = t[1]; q[:CAP, 60:63] = t[2]; q[CAP:, 63:] = f[0]; q[CAP:, 56:63] = q[CAP:, 56:63] * .55 + f[1] * .45
            P[f'hall_{nm}_face_{e}_{g}'] = full(q)
    for m in range(1, 16):  # open sides of a cap (N1 E2 W8; 4 = the wall ends in front: never used for a cap)
        q = np.zeros((64, 64, 4)); put = lambda ys, xs, c: q.__setitem__((ys, xs), [*c, 255])
        if m & 1: put(slice(0, 1), slice(None), t[1]); put(slice(1, 4), slice(None), t[5]); put(slice(4, 5), slice(None), t[2])
        if m & 2: put(slice(None), slice(60, 63), t[2]); put(slice(None), slice(63, 64), t[0])
        if m & 8: put(slice(None), slice(0, 1), t[1]); put(slice(None), slice(1, 4), t[5]); put(slice(5 if m & 1 else 0, None), slice(4, 5), t[2])
        P[f'hall_{nm}_rim_{m}'] = q
    return P
def snowice():  # pond ice, thawed grass and the snow that drifts over the edge of both
    P = {}; full = lambda q: np.dstack([q, np.full(q.shape[:2], 255.)]); r = np.random.default_rng(5); yy, xx = np.mgrid[0:256, 0:256].astype(float); w = 2 * math.pi / 256
    v = np.sin((xx + yy) * w * 2 + 1.1 * np.sin((xx - yy) * w)) + .5 * np.sin((xx + yy) * w * 5 + 2 * np.sin(yy * w)); v = np.floor(v * 2) / 2; C = [hx(c) for c in ('93bfd8', '9ec8de', 'a9d1e4', 'b6dbea')]
    ice = np.array(C)[np.select([v < -.6, v < .3, v < 1.05], [0, 1, 2], 3)]
    for _ in range(15):  # short glints and a few hair cracks, all along the light
        x, y, L = r.integers(256), r.integers(256), r.integers(10, 26); c = hx('dff2f7') if r.random() < .7 else hx('7fb0cd')
        for i in range(L): ice[(y - i) % 256, (x + i) % 256] = c; ice[(y - i) % 256, (x + i + 1) % 256] = c
    gv = np.sin((2 * xx + yy) * w + 1.3 * np.sin((xx - 2 * yy) * w)) + .6 * np.sin((3 * xx - 2 * yy) * w + 1.7 * np.sin(2 * yy * w))  # damp and dry patches: grass just out of the snow
    gr = np.array([hx(c) for c in ('6b9a5a', '74a35d', '7dab63')])[np.select([gv < -.7, gv < .75], [0, 1], 2)]
    for _ in range(620):  # short tufts of two or three blades, some still straw-coloured from the winter
        x, y = r.integers(256), r.integers(256); lit, dark = (('b3b271', '8f9a60') if r.random() < .2 else ('8dba6d', '5f8d53'))
        for k, L in ((0, 4), (3, 6), (6, 3))[:r.integers(2, 4)]:
            for i in range(L): gr[(y - i) % 256, (x + k) % 256] = hx(lit if i > 1 else dark); gr[(y - i) % 256, (x + k + 1) % 256] = hx(dark)
    for g in range(16): x, y = g % 4 * 64, g // 4 * 64; P[f'ice_{g % 4}{g // 4}'] = full(ice[y:y + 64, x:x + 64]); P[f'thaw_{g % 4}{g // 4}'] = full(gr[y:y + 64, x:x + 64])
    y, x = np.mgrid[0:64, 0:64].astype(float); wob = lambda t, s: 2.4 * np.sin(t * math.pi / 32 + s) + 1.6 * np.sin(t * math.pi * 3 / 32 + s * 2.3)  # wraps every square, so neighbours meet
    def drift(d):  # d = how deep a point lies inside the snow (px, > 0 = snow)
        q = np.zeros((64, 64, 4))
        for lo, hi, c, a in ((-5, 0, '2a3a78', 60), (0, 2, 'aebfdc', 255), (2, 4, 'd3def0', 255), (4, 7, 'f1f3f6', 255), (7, 99, 'e6ebf4', 255)): k = (d > lo) & (d <= hi); q[k] = [*hx(c), a]
        return q
    D = [11 + wob(x, 0) - y, 11 + wob(y, 1) - (63 - x), 11 + wob(x, 2) - (63 - y), 11 + wob(y, 3) - x]
    for m in range(1, 16):
        d = np.full((64, 64), -99.)
        for s in range(4):
            if m >> s & 1: d = np.maximum(d, D[s])
        for a, b, X, Y in ((0, 3, 0, 0), (0, 1, 63, 0), (2, 1, 63, 63), (2, 3, 0, 63)):  # two sides meet in a round corner
            if m >> a & 1 and m >> b & 1: d = np.maximum(d, 30 - np.hypot(np.abs(x - X) - 0, np.abs(y - Y)) * .98)
        P[f'drift_{m}'] = drift(d)
    for i, (X, Y) in enumerate(((0, 0), (63, 0), (63, 63), (0, 63))): P[f'drift_c{i}'] = drift(13 - np.hypot(x - X, y - Y))
    for m in range(1, 16):  # ice set into a stone floor: sunk a little, lit far edge
        q = np.zeros((64, 64, 4)); S = [y, 63 - x, 63 - y, x]
        for s in (2, 1, 3, 0):
            if not m >> s & 1: continue
            for lo, hi, c in ((0, 2, '4f6f94'), (2, 5, '6f9abc' if s in (0, 3) else 'cfe8f1')): k = (S[s] >= lo) & (S[s] < hi); q[k] = [*hx(c), 255]
        P[f'ice_rim_{m}'] = q
    return P
def pier():  # quay and jetty: calm cross boards; towards open water a lit rim; the front face hangs below the deck square, never inside it
    P = {}; r = np.random.default_rng(77); w = ramp('b08a60'); deck = np.zeros((128, 256, 3)); m = lambda a, b, t: a + (b - a) * t; calm = m(w[3], w[4], .25)
    for j in range(8):  # boards 16 px wide, joints staggered over 4 squares
        cuts = sorted((int(q) // 8 * 8 + (j % 2) * 48) % 256 for q in (r.integers(0, 60), r.integers(118, 190))); y = j * 16
        for i in range(2):
            a, b = cuts[i], cuts[(i + 1) % 2] + (256 if i else 0); c = calm * r.uniform(.955, 1.03); xs = np.arange(a, b) % 256
            deck[y:y + 16, xs] = c; deck[y, xs] = m(c, w[5], .3); deck[y + 14, xs] = m(c, w[2], .45); deck[y + 15, xs] = m(c, w[1], .8); deck[y:y + 16, a % 256] = m(c, w[1], .55)
            for _ in range(int((b - a) / 26)):
                g, L, h = r.integers(a + 4, b - 4), r.integers(8, 22), r.integers(4, 12); deck[y + h, np.arange(g, min(b - 2, g + L)) % 256] = m(c, w[2], .3)
            for q in (a + 4, b - 5): deck[y + 7:y + 9, [q % 256, (q + 1) % 256]] = m(c, w[1], .75)
    for g in range(8): x, y = g % 4 * 64, g // 4 * 64; P[f'pier_{g % 4}{g // 4}'] = np.dstack([deck[y:y + 64, x:x + 64], np.full((64, 64), 255.)])
    for k in range(1, 16):  # open sides: 1 north, 2 east, 4 south, 8 west
        q = np.zeros((64, 64, 4)); put = lambda y0, y1, x0, x1, c: q.__setitem__((slice(y0, y1), slice(x0, x1)), [*c, 255])
        if k & 1: put(0, 1, 0, 64, w[1]); put(1, 4, 0, 64, w[5]); put(4, 5, 0, 64, w[2])
        if k & 8: put(0, 64, 0, 1, w[1]); put(0, 64, 1, 4, w[5]); put(0, 64, 4, 5, w[2])
        if k & 2: put(0, 64, 59, 60, w[2]); put(0, 64, 60, 63, w[4]); put(0, 64, 63, 64, w[1])
        if k & 4: put(58, 59, 0, 64, w[2]); put(59, 63, 0, 64, w[5]); put(63, 64, 0, 64, w[1])  # planks to the very edge: whoever stands here has wood under both feet
        P[f'pier_edge_{k}'] = q
    for k in range(4):  # front of the deck, hung into the water square below it: beam on post heads, shade behind (1 = left end, 2 = right end)
        q = np.zeros((64, 64, 4)); put = lambda y0, y1, x0, x1, c, a=255: q.__setitem__((slice(y0, y1), slice(x0, x1)), [*c, a])
        put(9, 20, 0, 64, hx('1d2f5c')); put(0, 1, 0, 64, w[1]); put(1, 9, 0, 64, w[2]); put(1, 2, 0, 64, w[3]); put(7, 9, 0, 64, w[1])
        for x in (6, 46): put(0, 23, x, x + 12, w[0]); put(1, 22, x + 1, x + 11, w[2]); put(1, 22, x + 1, x + 4, w[3]); put(1, 3, x + 1, x + 11, w[4]); put(15, 22, x + 1, x + 11, w[1])
        if k & 1: put(0, 20, 0, 1, w[0])
        if k & 2: put(0, 20, 63, 64, w[0])
        P[f'pier_front_{k}'] = q; b = q.copy(); b[(q[..., :3] == hx('1d2f5c')).all(-1)] = [*hx('1b2d30'), 255]; P[f'pier_front_bog_{k}'] = b  # murky shade below a boardwalk in the bog
    return P
def roofs():  # the city far below a roof terrace: streets with a few lights, hazy blocks with a lit edge; quiet and cool so the terrace stands high
    P = {}; r = np.random.default_rng(404); im = np.zeros((256, 256, 3)); im[:] = hx('6d7793'); m = lambda a, b, t: a + (b - a) * t; haze = hx('8f9dbb')
    for a in (0, 128): im[a:a + 14] = hx('5d6684'); im[:, a:a + 14] = hx('5d6684')
    for a in range(4, 256, 16):
        for b in (0, 128): im[b + 6:b + 8, a:a + 7] = hx('8b91a8'); im[a:a + 7, b + 6:b + 8] = hx('8b91a8')
    for by in (0, 1):
        for bx in (0, 1):
            y = by * 128 + 20
            for h in (44, 50):
                x = bx * 128 + 20
                while x < bx * 128 + 116:
                    w = min(int(r.integers(26, 46)), bx * 128 + 122 - x); w = w if w > 14 else 0
                    if not w: break
                    if r.random() < .16: c = hx('668a78'); im[y:y + h - 6, x:x + w - 5] = m(c, haze, .3); [im.__setitem__((slice(q, q + 4), slice(p, p + 5)), m(hx('7fa588'), haze, .3)) for q, p in zip(r.integers(y, y + h - 12, 9), r.integers(x, x + w - 11, 9))]
                    else:
                        c = m(hx(['9a7a72', '7f8aa6', 'a59a94', '6f8f94', '8a7a9c', 'b0a08c'][r.integers(6)]), haze, .42); b, a = y + h - 6, x + w - 5
                        im[y + 5:b + 5, x + 5:a + 5] = hx('525a78'); im[b - 9:b, x:a] = c * .74; im[y:b - 9, x:a] = c; im[y:y + 2, x:a] = m(c, hx('fff0d0'), .4); im[y:b - 9, x:x + 2] = m(c, hx('fff0d0'), .3); im[b - 11:b - 9, x:a] = c * .84
                        for q in range(x + 4, a - 4, 7): im[b - 6:b - 3, q:q + 3] = hx('d8c690') if r.random() < .3 else hx('56607e')
                        im[y + 7:y + 14, x + 6:x + 14] = c * .8; im[y + 6:y + 8, x + 6:x + 14] = m(c, hx('fff0d0'), .3)
                    x += w
                y += h
    for g in range(16): x, y = g % 4 * 64, g // 4 * 64; P[f'roofs_{g % 4}{g // 4}'] = np.dstack([im[y:y + 64, x:x + 64], np.full((64, 64), 255.)])
    return P
def weed():  # duckweed rafts for the bog, each inside its own square
    P = {}; r = np.random.default_rng(31)
    for i in range(4):
        q = np.zeros((64, 64, 4))
        for cx, cy, n, s in [(r.integers(20, 44), r.integers(20, 44), 26, 8.5), (r.integers(14, 50), r.integers(14, 50), 9, 4)]:
            for _ in range(n):
                x, y = (int(np.clip(v, 4, 57)) // 2 * 2 for v in (cx + r.normal(0, s), cy + r.normal(0, s * .55))); c = hx(['47705a', '517d58', '5d8a5c'][r.integers(3)])
                q[y + 2:y + 4, x:x + 4] = [*hx('24393a'), 255]; q[y:y + 2, x:x + 4] = [*c, 255]
        P[f'weed_{i}'] = q
    return P
def log():  # fallen log across a trail, pointing away from the viewer: bark lit from the left, moss, a sawn end with rings towards the viewer
    w = [hx(c) for c in ('2c1a12', '472a1e', '64402c', '85593c', 'a87850', 'c99c6c')]; r = np.random.default_rng(77); im = np.zeros((192, 64, 4)); n = np.zeros((192, 64))
    for x in range(64): n[:, x] = np.repeat(r.normal(0, .5, 24), 8) if x % 3 else np.repeat(r.normal(-.7, .4, 12), 16)
    for y in range(18, 172):
        hw = 19 + round(np.sin(y * .05) * 1.2); c0 = 32
        for x in range(c0 - hw, c0 + hw):
            u = (x + .5 - c0) / hw; v = 3.9 - 1.6 * (u + .35) ** 2 - 1.1 * u + n[y, x]; im[y, x] = [*w[0 if abs(u) > .95 else int(np.clip(round(v), 1, 5))], 255]
        im[y, c0 + hw:c0 + hw + 7] = [18, 24, 52, 70]
    for cx, cy, a, b in ((24, 40, 9, 6), (30, 96, 12, 7), (22, 140, 7, 5)):  # moss
        for y in range(-b, b + 1):
            for x in range(-a, a + 1):
                if x * x / a / a + y * y / b / b < 1 + r.normal(0, .12) and im[cy + y, cx + x, 3] == 255: im[cy + y, cx + x, :3] = hx('8fb552' if y < -b * .3 and x < a * .3 else '5c8a3e' if y < b * .4 else '35603a')
    yy, xx = np.mgrid[0:192, 0:64]
    for cy, b, end in ((18, 9, 0), (170, 13, 1)):
        d = ((xx + .5 - 32) / 20) ** 2 + ((yy + .5 - cy) / b) ** 2; m = d < 1
        if end: im[m] = [*w[4], 255]; q = np.sqrt(d); [im.__setitem__(m & (np.abs(q - k) < .045), [*w[2], 255]) for k in (.3, .55, .78)]; im[m & (q < .1)] = [*w[1], 255]; im[m & (yy < cy - 4) & (xx < 36) & (q < .72) & ((xx + yy) % 5 < 2)] = [*w[5], 255]
        else: im[m] = [*w[3], 255]; im[m & (yy < cy - 3)] = [*w[4], 255]
        im[m & (d > .86)] = [*w[0], 255]
    sh = (((xx - 36) / 24) ** 2 + ((yy - 181) / 6) ** 2 < 1) & (im[..., 3] == 0); im[sh] = [18, 24, 52, 80]
    return {f'log_{k}': im[i * 64:i * 64 + 64] for i, k in enumerate('tmb')}
def main():
    P = {}
    with ProcessPoolExecutor(5) as ex:
        jobs = [ex.submit(patch, k) for k in KINDS] + [ex.submit(f) for f in (cave, cloud, lava, snowice, pier, weed, roofs, log)] + [ex.submit(hall, k) for k in HALLS]
        for f in jobs: P.update(f.result())
    js, uniq, W = {}, {}, 1024; items = []
    for n, im in P.items():
        b = np.clip(im, 0, 255).astype('uint8'); key = b.tobytes()
        if key not in uniq: uniq[key] = len(items); items.append(b)
        js[n] = [uniq[key] % 16 * 64, uniq[key] // 16 * 64]
    sheet = Image.new('RGBA', (W, (len(items) + 15) // 16 * 64)); [sheet.paste(Image.fromarray(b, 'RGBA'), (i % 16 * 64, i // 16 * 64)) for i, b in enumerate(items)]
    sheet.save(OUT + '/skins.png', optimize=True); json.dump(js, open(OUT + '/skins.json', 'w', newline='\n'), separators=(',', ':')); print(sheet.size, len(items), len(js), os.path.getsize(OUT + '/skins.png') // 1024, 'KB')
if __name__ == '__main__': main()
