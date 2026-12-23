"""Kilumen V2: shared rock and overhang painters for build_cliffs.py and build_skins.py."""
import os
import numpy as np
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/v2')
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], float)
COOL, WARM = hx('2c2c60'), hx('ffe9bc')
def ramp(c):  # 6 tones: crack, undercut, shade, face, lit, glint (shade leans indigo, light leans cream)
    c = hx(c); m = lambda a, b, t: a + (b - a) * t
    return np.array([m(c * .42, COOL, .42), m(c * .6, COOL, .34), m(c * .8, COOL, .16), c, m(c, WARM, .26), m(c, WARM, .5)])
def rock(W, H, base, cw, ch, seed, flat=.35, wrap=False):
    r = np.random.default_rng(seed); nx, ny = W // cw, H // ch + (0 if wrap else 3); yy, xx = np.mgrid[0:H, 0:W].astype(float)
    d1 = np.full((H, W), 1e9); d2 = d1.copy(); U = np.zeros((H, W)); V = U.copy(); T = U.copy()
    for j in range(ny):
        for i in range(nx):
            sx = (i + .5 * (j % 2) + r.uniform(-.28, .28) + .5) * cw; sy = (j - .5 + r.uniform(-.25, .25)) * ch; t = r.uniform(-.5, .5)
            dx = (xx - sx + W / 2) % W - W / 2; dy = (yy - sy + H / 2) % H - H / 2 if wrap else yy - sy; u, v = dx / cw, dy / ch
            d = np.maximum(np.abs(u), np.abs(v)) * .62 + np.hypot(u, v) * .38; n = d < d1
            d2 = np.where(n, d1, np.minimum(d2, d)); d1 = np.where(n, d, d1); U[n] = u[n]; V[n] = v[n]; T[n] = t
    lit = -(U * .8 + V * 1.5) + T * .7; edge = d2 - d1
    lv = np.full((H, W), 3); lv[lit > .5] = 4; lv[lit > 1.0] = 5; lv[lit < -.4] = 2; lv[lit < -.95] = 1; lv[edge < .055] = 1; lv[edge < .028] = 0
    k = np.arange(H) / H; lv[(k[:, None] > .8) & (lv > 2) & (not wrap)] -= 1
    img = ramp(base)[lv]; shade = (0 if wrap else 1) * np.clip((k - flat) / (1 - flat), 0, 1)[:, None, None] * .3
    return img * (1 - shade) + (img * hx('6a6cb0') / 255) * shade
def lip(img, a, y0, thick, cols, seed, rag):  # overhang: ragged fringe hanging over the face, bright rim, shade it throws on the rock
    W = img.shape[1]; r = np.random.default_rng(seed); n = np.zeros(W); c = [hx(x) for x in cols]
    for x in range(0, W, 4 if rag > 2 else 8):  # blades / drips
        L = r.uniform(.2, 1) * rag; w = 4 if rag > 2 else 8
        for i in range(w): n[(x + i) % W] = L * (1 - abs(i - (w - 1) / 2) / w)
    for x in range(W):
        e = int(y0 + thick + n[x]); s = min(img.shape[0], e + 6); img[e:s, x] = img[e:s, x] * .6 + hx('2a2a5e') * .28
        img[y0:e, x] = c[1]; img[y0:y0 + 3, x] = c[0]; img[max(y0, e - 3):e, x] = c[2]; img[e - 1:e, x] = c[3]; a[y0:e, x] = 255
        if r.random() < .16 and rag > 2: img[y0 + 4:y0 + 7, x] = c[0]
GRASS, DARK, SNOW = ('b4d86a', '86bd52', '5c9447', '41703f'), ('76b765', '4f9350', '37713f', '29543a'), ('fffaf0', 'e9eff6', 'bccbe2', '8fa3c8')
SAND, STONE, CITY = ('f3dfae', 'dcc08a', 'b8966a', '8d6d58'), ('bdb6be', '99939f', '757084', '524e6c'), ('f4ecdc', 'd8d2cc', 'a9a6b4', '7b7a94')
