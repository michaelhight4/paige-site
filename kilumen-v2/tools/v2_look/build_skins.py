#!/usr/bin/env python3
"""Kilumen V2: original tile skins, generated from scratch (no source art). Tall grass = rows of real tufts whose patch edge is made of
whole tufts; cave rock = faceted wall face, calm dark top and lit rims. Which picture a square gets is decided in src/look/skins.js.
Output: art/world/overworld/v2/skins.png + .json. Usage: python tools/v2_look/build_skins.py"""
import json, math, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rocklib import rock, lip, hx, OUT, STONE
# ---- tall grass: blades are drawn pixel by pixel; tone climbs from cool root to warm tip, left side lit
KINDS = {'grass': dict(ramp=('24513f', '2f6b41', '3f8646', '5da04c', '86ba57', 'b0d46c'), head=None, H=32),
         'snow': dict(ramp=('2f5a72', '3a7488', '4f929c', '78b1b4', 'aed3d2', 'eef6f4'), head=None, H=32),
         'swamp': dict(ramp=('2c4a3c', '3b613f', '54793f', '748f46', '99a851', 'bcc26a'), head=('6b4632', '94643f'), H=36),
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
def main():
    P = {}
    with ProcessPoolExecutor(5) as ex:
        jobs = [ex.submit(patch, k) for k in KINDS] + [ex.submit(f) for f in (cave, cloud, lava)]
        for f in jobs: P.update(f.result())
    js, uniq, W = {}, {}, 1024; items = []
    for n, im in P.items():
        b = np.clip(im, 0, 255).astype('uint8'); key = b.tobytes()
        if key not in uniq: uniq[key] = len(items); items.append(b)
        js[n] = [uniq[key] % 16 * 64, uniq[key] // 16 * 64]
    sheet = Image.new('RGBA', (W, (len(items) + 15) // 16 * 64)); [sheet.paste(Image.fromarray(b, 'RGBA'), (i % 16 * 64, i // 16 * 64)) for i, b in enumerate(items)]
    sheet.save(OUT + '/skins.png', optimize=True); json.dump(js, open(OUT + '/skins.json', 'w', newline='\n'), separators=(',', ':')); print(sheet.size, len(items), len(js), os.path.getsize(OUT + '/skins.png') // 1024, 'KB')
if __name__ == '__main__': main()
