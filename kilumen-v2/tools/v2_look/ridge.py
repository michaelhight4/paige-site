"""Kilumen V2: low rock ridges and side railings (original art). V1 closed off high paths with a row of single stones, evenly spaced like beads;
a run of four or more is drawn as one weathered ridge instead: lit top, faceted face, dark foot, broken skyline. Used by build_furniture.py."""
import math
import numpy as np
from PIL import Image
from rocklib import rock, ramp, hx
H = 58
def ridge(snow=False, base='8d899c'):
    """{end + variant: image}; end m/l/r (neighbours on both sides / open left / open right), four pictures that join in any order of x."""
    W = 256; f = rock(W, H, base, 34, 24, 61 + snow, .45); c = ramp(base); r = np.random.default_rng(9 + snow); A = np.zeros((H, W)); xs = np.arange(W)
    sky = 11 + 4.5 * np.sin(xs * math.pi / 32 + .6) + 3 * np.sin(xs * math.pi / 16 + 2) + 2 * np.sin(xs * 5 * math.pi / 128); sky = (np.round(sky / 2) * 2).astype(int)
    top = rock(W, H, base, 40, 13, 88 + snow, .99, True)
    for x in range(W):
        s = max(1, sky[x]); d = s + 15 + int(3 * math.sin(x * math.pi / 32 + 2)); A[s:, x] = 255
        f[s:d, x] = top[s:d, x] * .45 + c[4] * .55; f[s + 1:s + 3, x] = c[5]; f[s, x] = c[1]; f[d:d + 2, x] = f[d:d + 2, x] * .5 + c[1] * .5  # lit top plane, shade where it turns
        if snow: e = d - 2 + int(3 * math.sin(x * .2) + 2 * math.sin(x * math.pi / 8)); f[s:e, x] = hx('e8eef6'); f[s:s + 3, x] = hx('fbf7f0'); f[e - 2:e, x] = hx('b9c8e0'); f[s, x] = hx('8fa3c8')
        f[H - 4:, x] = f[H - 4:, x] * .45 + hx('1c1c44') * .55; f[H - 1, x] = c[0]
    out = {}
    for g in range(4):
        q = np.dstack([f, A])[:, g * 64:g * 64 + 64]
        for e in 'mlro':
            p = q.copy()
            for side in (0, 1):
                if e in 'mr' and side == 0 or e in 'ml' and side == 1: continue
                for y in range(H):  # rounded shoulder
                    k = y / H; n = int(3 + 21 * max(0, 1 - k * 1.25) ** 1.7 + 1.5 * math.sin(y * .7)); X = lambda i: 63 - i if side else i
                    for i in range(n): p[y, X(i), 3] = 0
                    if p[y, X(n), 3]: p[y, X(n), :3] = c[0]
                    if p[y, X(n + 1), 3]: p[y, X(n + 1), :3] = c[2] if side else c[5]
            out[e + str(g)] = Image.fromarray(np.clip(p, 0, 255).astype('uint8'), 'RGBA')
    return out
def side_rail(iron=True):
    """A railing or fence that runs away from the viewer: its top bar as a strip, the end post in front. Runs overlap into one line."""
    im = np.zeros((106, 64, 4)); c = ramp('6b7088' if iron else 'c09a66'); put = lambda y0, y1, x0, x1, q: im.__setitem__((slice(y0, y1), slice(x0, x1)), [*q, 255]); w = 3 if iron else 5
    put(0, 104, 32 - w - 1, 32 + w + 1, c[0]); put(62, 104, 32 - w, 32 + w, c[2]); put(62, 104, 32 + w - 2, 32 + w, c[1]); put(100, 104, 32 - w, 32 + w, c[1])
    put(0, 62, 32 - w, 32 + w, c[4]); put(0, 62, 32 - w, 32 - w + 2, c[5]); put(0, 62, 32 + w - 2, 32 + w, c[3]); put(62, 64, 32 - w, 32 + w, c[1])
    for y in range(6, 62, 16): put(y, y + 5, 32 - w - 2, 32 + w + 2, c[0]); put(y + 1, y + 4, 32 - w - 1, 32 + w + 1, c[5]); put(y + 3, y + 4, 32 - w - 1, 32 + w + 1, c[3])  # post heads
    return Image.fromarray(im.astype('uint8'), 'RGBA')
def kit():
    out = {'fence_h~side': side_rail(False), 'x_city_rail_fence~side': side_rail(True)}
    for n, s in (('rockrow', False), ('rockrow_snow', True), ('rockrow_cave', None)):
        for k, im in (ridge(s) if s is not None else ridge(False, '77718a')).items(): out[f'{n}_{k}'] = im
    return out
