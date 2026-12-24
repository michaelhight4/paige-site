#!/usr/bin/env python3
"""Kilumen V2: original furniture kit, drawn from scratch as solid volumes (no source art).
Every piece = warm lit TOP plane, mid FRONT plane, cool UNDERCUT, one light from the top left. A piece stands on its base row: the
sprite is as wide as its footprint (never wider) and only grows upward. Output: art/world/overworld/v2/furniture.png + .json
{name: {x, y, w, h, flat?, wall?}}; name = the map object it replaces. Usage: python3 tools/v2_look/build_furniture.py"""
import json, math, os, random, re
from PIL import Image, ImageDraw
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = os.path.join(ROOT, 'art/world/overworld/v2')
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
mx = lambda a, b, t: tuple(round(p + (q - p) * t) for p, q in zip(a, b))
mul = lambda a, k: tuple(round(p * k) for p in a)
class R:  # hue-shifted ramp of one material: shade leans indigo, light leans cream
    def __init__(s, c):
        c = hx(c) if isinstance(c, str) else c; s.c = c
        s.line = mx(mul(c, .34), (36, 30, 66), .4); s.under = mx(mul(c, .56), (44, 40, 92), .28); s.side = mx(mul(c, .8), (64, 58, 116), .16)
        s.top = mx(c, (255, 234, 188), .3); s.edge = mx(c, (255, 240, 205), .52); s.glint = mx(c, (255, 249, 232), .75)
METAL, CREAM, DARK, GLASS, GOLD, VIOLET, LEAF, CLAY = [R(c) for c in ('9aa3b4', 'e8dcc2', '4a4660', '7fb9d2', 'd9a94e', '8a5cc4', '5c9a55', 'b96a4a')]
BOOKS = ['b5524a', '4f7fb0', 'd0a24c', '5c946a', '8464ac', 'd8c8a4', 'c4763e', '4d8f94']
SETS = {'brook': ('a8703f', 'c25a4c'), 'fern': ('b98d50', '5f9a5c'), 'salt': ('c0a988', '6797c0'), 'cinder': ('7d4e3c', 'cc7f42'), 'lantern': ('91563b', '3f9080'),
        'aurelith': ('d6cab8', '8260bc'), 'revival': ('8d889c', '7a62b4'), 'home': ('9a6239', '4a69a4')}

class S:
    """Canvas with the ground line at the bottom. y counts up from the ground."""
    def __init__(s, w, h, seed=1): s.w, s.h = w, h; s.im = Image.new('RGBA', (w, h)); s.d = ImageDraw.Draw(s.im); s.r = random.Random(seed)
    def rc(s, x0, y0, x1, y1, c):  # x0..x1, heights y0..y1 above the ground (exclusive ends)
        if x1 > x0 and y1 > y0: s.d.rectangle([x0, s.h - y1, x1 - 1, s.h - y0 - 1], fill=(*c, 255) if len(c) == 3 else c)
    def el(s, cx, cy, rx, ry, c): s.d.ellipse([cx - rx, s.h - cy - ry, cx + rx, s.h - cy + ry], fill=(*c, 255))
    def poly(s, pts, c): s.d.polygon([(x, s.h - y) for x, y in pts], fill=(*c, 255))
    def ln(s, x0, y0, x1, y1, c, w=1): s.d.line([x0, s.h - y0, x1, s.h - y1], fill=(*c, 255), width=w)
    def grain(s, x0, y0, x1, y1, m, dark=True, n=None):
        for _ in range(n or int((x1 - x0) * (y1 - y0) / 150) + 1):
            L = s.r.randint(5, 16); x = s.r.randint(x0 + 1, max(x0 + 1, x1 - L - 1)); y = s.r.randint(y0 + 1, max(y0 + 1, y1 - 2))
            s.rc(x, y, min(x + L, x1 - 1), y + 1, mx(m, (60, 40, 60) if dark else (255, 240, 200), .16))
    def box(s, x0, x1, y0, H, D, m, wood=True, top=None):  # front plane y0..y0+H, top plane D deep above it
        t = top or m; s.rc(x0, y0, x1, y0 + H + D, m.line); s.rc(x0 + 1, y0 + 1, x1 - 1, y0 + H, m.c)
        s.rc(x1 - 4, y0 + 1, x1 - 1, y0 + H, m.side); s.rc(x0 + 1, y0 + 1, x1 - 1, y0 + min(5, H // 3), m.under); s.rc(x0 + 1, y0 + H - 3, x1 - 1, y0 + H - 1, m.side)
        if D > 1: s.rc(x0 + 1, y0 + H, x1 - 1, y0 + H + D - 1, t.top); s.rc(x0 + 1, y0 + H, x1 - 1, y0 + H + 2, t.edge); s.rc(x0 + 1, y0 + H + D - 3, x1 - 1, y0 + H + D - 1, mx(t.top, t.c, .5)); s.rc(x0 + 1, y0 + H + 2, x0 + 3, y0 + H + D - 1, t.edge)
        if wood:
            s.grain(x0 + 2, y0 + 5, x1 - 4, y0 + H - 3, m.c)
            if D > 6: s.grain(x0 + 3, y0 + H + 3, x1 - 3, y0 + H + D - 3, t.top)
    def round(s):  # knock the 4 outer corners off
        b = s.im.getbbox(); p = s.im.load()
        for x, y in ((b[0], b[1]), (b[2] - 1, b[1])): p[x, y] = (0, 0, 0, 0)
        return s
    def books(s, x0, x1, y, h):
        x = x0
        while x < x1 - 3:
            w = s.r.choice([3, 4, 4, 5, 6]); w = min(w, x1 - x); m = R(s.r.choice(BOOKS)); k = h - s.r.choice([0, 0, 1, 2, 4])
            if s.r.random() < .1: x += 3; continue
            s.rc(x, y, x + w, y + k, m.c); s.rc(x, y, x + 1, y + k, m.top); s.rc(x + w - 1, y, x + w, y + k, m.under)
            if w > 3: s.rc(x + 1, y + k - 4, x + w - 1, y + k - 3, m.glint)
            x += w
    def feet(s, x0, x1, h, m):
        for x in (x0, x1 - 6): s.rc(x, 0, x + 6, h, m.line); s.rc(x + 1, 1, x + 4, h, m.side)
    def knob(s, x, y, m=GOLD): s.rc(x, y, x + 3, y + 3, m.line); s.rc(x, y + 1, x + 2, y + 3, m.top)
    def mug(s, x, y, c='c9655a'): m = R(c); s.rc(x, y, x + 7, y + 8, m.line); s.rc(x + 1, y + 1, x + 6, y + 6, m.c); s.rc(x + 1, y + 6, x + 6, y + 8, m.under); s.rc(x + 1, y + 1, x + 2, y + 6, m.top); s.rc(x + 7, y + 2, x + 9, y + 6, m.side)
    def book(s, x, y, c='4f7fb0'): m = R(c); s.rc(x, y, x + 14, y + 9, m.line); s.rc(x + 1, y + 3, x + 13, y + 8, m.top); s.rc(x + 1, y + 1, x + 13, y + 3, CREAM.top); s.rc(x + 3, y + 5, x + 9, y + 6, m.glint)
    def lamp(s, x, y, c='e8b45c'):
        m = R(c); s.rc(x + 4, y, x + 12, y + 3, GOLD.under); s.rc(x + 7, y + 2, x + 9, y + 11, GOLD.c); s.poly([(x, y + 10), (x + 16, y + 10), (x + 12, y + 23), (x + 4, y + 23)], m.line); s.poly([(x + 2, y + 11), (x + 14, y + 11), (x + 11, y + 21), (x + 5, y + 21)], m.top); s.rc(x + 5, y + 12, x + 8, y + 20, m.glint)

def table(w, wood, cloth, dress=True, lamp=False, D=30):
    s = S(w, (78 if lamp else 58) + D - 30, w); m = R(wood); x0, x1 = 3, w - 3
    s.rc(x0 + 6, 0, x1 - 6, 12, (*m.line, 90)); s.feet(x0 + 2, x1 - 2, 18, m); s.box(x0, x1, 14, 9, D, m)
    if D > 60: s.rc(20, 74, 38, 88, CREAM.under); s.rc(20, 75, 37, 88, CREAM.glint); [s.rc(23, y, 34, y + 1, DARK.top) for y in (78, 81, 84)]; s.lamp(92, 78)
    if dress:
        c = R(cloth); a, b = (w // 2 - 15, w // 2 + 15) if w > 64 else (w // 2 - 11, w // 2 + 11)  # woven runner hanging over the front edge
        s.rc(a, 23, b, 22 + D, c.top); s.rc(a, 14, b, 23, c.c); s.rc(a, 14, b, 16, c.under); s.rc(a, 22, b, 24, c.glint)
        for y in (28, 47): s.rc(a, y, b, y + 1, c.glint)
        for x in range(a + 1, b, 3): s.rc(x, 12, x + 1, 14, c.edge)
        s.rc(a, 14, a + 1, 22 + D, c.edge); s.rc(b - 1, 14, b, 22 + D, c.side)
    if w > 64: s.mug(14, 36); s.book(94, 32, '5c946a'); s.el(64, 38, 9, 5, CREAM.side); s.el(64, 39, 8, 4, CREAM.glint); s.el(64, 39, 5, 2, R('d98a4e').c); s.mug(104, 42, '5f8fb4')
    elif lamp: s.lamp(24, 34)
    else: s.mug(12, 38, '5f8fb4'); s.el(33, 38, 7, 4, CREAM.side); s.el(33, 39, 6, 3, CREAM.glint)
    return s.round()

def chair(wood, cloth, face='up'):
    s = S(64, 66, 7); m = R(wood); c = R(cloth); x0, x1 = 15, 49
    s.feet(x0 + 1, x1 - 1, 14, m)
    if face in 'lr':
        s.box(x0, x1, 12, 7, 20, m); s.rc(x0 + 3, 21, x1 - 3, 37, c.top); s.rc(x0 + 3, 21, x1 - 3, 24, c.c); a = x0 if face == 'r' else x1 - 7
        s.box(a, a + 7, 14, 44, 3, m)
    else:
        s.box(x0, x1, 12, 7, 20, m); s.rc(x0 + 3, 21, x1 - 3, 38, c.top); s.rc(x0 + 3, 21, x1 - 3, 24, c.c); s.rc(x0 + 4, 34, x1 - 4, 37, c.edge)
        s.rc(x0, 38, x1, 62, m.line); s.rc(x0 + 1, 39, x1 - 1, 58, m.c); s.rc(x0 + 1, 58, x1 - 1, 61, m.edge); s.rc(x0 + 5, 41, x1 - 5, 55, m.under)
        for x in range(x0 + 7, x1 - 7, 7): s.rc(x, 40, x + 4, 56, m.c); s.rc(x, 40, x + 1, 56, m.top)
    return s.round()

def sofa(w, cloth, back=False, throw=None):
    s = S(w, 66, w + 3); c = R(cloth); x0, x1 = 3, w - 3; s.feet(x0 + 4, x1 - 4, 6, R('6b4634'))
    s.rc(x0 + 5, 28, x1 - 5, 62, c.line); s.rc(x0 + 6, 29, x1 - 6, 54, c.side); s.rc(x0 + 6, 54, x1 - 6, 61, c.top); s.rc(x0 + 6, 59, x1 - 6, 61, c.edge)  # back rest
    n = 2 if w > 64 else 1; a, b = x0 + 12, x1 - 12; q = (b - a) // n
    s.rc(a - 2, 5, b + 2, 36, c.line)
    for i in range(n):
        u = a + i * q; s.rc(u, 6, u + q - 1, 18, c.c); s.rc(u, 6, u + q - 1, 9, c.under); s.rc(u, 18, u + q - 1, 35, c.top); s.rc(u, 18, u + q - 1, 20, c.edge); s.rc(u + 1, 32, u + q - 2, 35, c.c)
        s.rc(u + 1, 36, u + q - 2, 52, c.c); s.rc(u + 1, 49, u + q - 2, 52, c.top); s.rc(u + q - 4, 37, u + q - 2, 52, c.side); s.rc(u + q // 2, 43, u + q // 2 + 2, 45, c.under)
    for u in (x0, x1 - 13): s.rc(u, 5, u + 13, 42, c.line); s.rc(u + 1, 6, u + 12, 30, c.c); s.rc(u + 1, 6, u + 12, 9, c.under); s.rc(u + 1, 30, u + 12, 41, c.top); s.rc(u + 1, 30, u + 12, 32, c.edge); s.rc(u + 10, 6, u + 12, 30, c.side)
    p = R(throw or 'e2b45c')
    for u in ((a + 3,) if n == 1 else (a + 2, b - 17)): s.rc(u, 24, u + 15, 39, p.line); s.rc(u + 1, 25, u + 14, 38, p.c); s.rc(u + 1, 34, u + 14, 38, p.top); s.rc(u + 4, 28, u + 9, 33, p.edge)
    return s.round()

def bed(wood, cloth):
    s = S(64, 134, 5); m = R(wood); c = R(cloth); x0, x1 = 4, 60
    s.box(x0, x1, 82, 34, 6, m); s.rc(x0 + 7, 90, x1 - 8, 110, m.under); s.rc(x0 + 8, 91, x1 - 9, 109, m.top); s.grain(x0 + 8, 92, x1 - 9, 108, m.top)  # headboard
    s.rc(x0 + 2, 8, x1 - 2, 96, CREAM.line); s.rc(x0 + 3, 14, x1 - 3, 95, CREAM.top); s.rc(x0 + 3, 14, x0 + 6, 95, CREAM.glint)
    s.rc(x0 + 8, 74, x1 - 8, 93, CREAM.side); s.rc(x0 + 9, 76, x1 - 9, 93, (250, 244, 230)); s.rc(x0 + 11, 78, x1 - 12, 80, CREAM.c); s.rc(x0 + 20, 83, x0 + 34, 84, CREAM.c)  # pillow
    s.rc(x0 + 2, 12, x1 - 2, 68, c.line); s.rc(x0 + 3, 13, x1 - 3, 67, c.top); s.rc(x0 + 3, 58, x1 - 3, 67, c.glint); s.rc(x0 + 3, 57, x1 - 3, 58, c.c)
    for y in range(18, 56, 12):
        for i, x in enumerate(range(x0 + 5, x1 - 6, 12)): s.rc(x, y, x + 11, y + 11, mx(c.top, c.c, .55) if (i + y // 12) % 2 else c.top); s.rc(x, y, x + 11, y + 1, mx(c.top, c.side, .5))
    s.rc(x1 - 8, 13, x1 - 3, 57, c.c); s.rc(x0 + 3, 9, x1 - 3, 15, c.c); s.rc(x0 + 3, 9, x1 - 3, 11, c.under)
    s.box(x0, x1, 0, 12, 3, m); return s.round()

def shelf(w, wood, H=104, rows=4, fill='books', back=None):
    s = S(w, H + 14, w + H + len(fill)); m = R(wood); x0, x1 = 3, w - 3; s.box(x0, x1, 0, H, 12, m); y = 9; gap = (H - 14) // rows
    for i in range(rows):
        s.rc(x0 + 5, y, x1 - 6, y + gap - 4, R(back).c if back else m.under); s.rc(x0 + 5, y + gap - 7, x1 - 6, y + gap - 4, m.line); s.rc(x0 + 4, y - 3, x1 - 5, y, m.edge); h = gap - 9
        if fill == 'books' and not (w <= 64 and i == 2): s.books(x0 + 6, x1 - 7, y, h)
        elif fill == 'books': s.books(x0 + 6, x0 + 26, y, h); s.rc(x0 + 32, y, x0 + 40, y + 7, CLAY.c); s.el(x0 + 36, y + 9, 5, 3, LEAF.c); s.el(x0 + 35, y + 10, 3, 2, LEAF.top)
        elif fill == 'goods':
            x = x0 + 7
            while x < x1 - 13:
                q = R(s.r.choice(['d06a5a', 'e0ac50', '5b9fc0', '7bb06a', 'a47cc8', 'e6dcc4'])); t = s.r.random(); k = min(h, 13)
                if t < .5: s.rc(x, y, x + 8, y + k - 3, q.c); s.rc(x, y, x + 2, y + k - 3, q.top); s.rc(x + 2, y + k - 3, x + 6, y + k, q.under); s.rc(x + 1, y + 3, x + 7, y + 6, q.glint)
                else: s.rc(x, y, x + 9, y + k - 2, q.c); s.rc(x, y + k - 4, x + 9, y + k - 2, q.edge); s.rc(x + 7, y, x + 9, y + k - 4, q.side)
                x += 10 if t < .5 else 11
        elif fill == 'trophy':
            for x in range(x0 + 14, x1 - 12, 22): q = R(s.r.choice(['e0ac50', 'b8c0cc', 'c98a5c'])); s.rc(x - 4, y, x + 5, y + 3, DARK.c); s.rc(x - 1, y + 3, x + 2, y + 7, q.side); s.el(x, y + 12, 6, 6, q.c); s.el(x - 2, y + 13, 3, 3, q.glint)
        y += gap
    return s.round()

def cabinet(w, wood, H, doors=2, D=14, drawers=0, top=None):
    s = S(w, H + D + 24, w + H); m = R(wood); x0, x1 = 3, w - 3; s.box(x0, x1, 0, H, D, m)
    if drawers:
        g = (H - 10) // drawers
        for i in range(drawers): y = 7 + i * g; s.rc(x0 + 5, y, x1 - 6, y + g - 3, m.side); s.rc(x0 + 6, y + 1, x1 - 7, y + g - 4, m.c); s.rc(x0 + 6, y + g - 6, x1 - 7, y + g - 4, m.top); s.knob(w // 2 - 2, y + g // 2 - 2)
    else:
        q = (x1 - x0 - 10) // doors
        for i in range(doors):
            u = x0 + 5 + i * q; s.rc(u, 7, u + q - 1, H - 5, m.under); s.rc(u + 1, 8, u + q - 2, H - 6, m.c); s.rc(u + 4, 12, u + q - 5, H - 10, m.side); s.rc(u + 5, 12, u + q - 5, H - 11, mx(m.c, m.top, .35)); s.knob(u + (q - 6 if i == 0 else 3), H // 2)
    if top == 'lamp': s.lamp(9, H + 3); s.book(36, H + 3, 'b5524a')
    if top == 'mirror': s.rc(20, H + 6, 44, H + 30, GOLD.side); s.rc(22, H + 8, 42, H + 28, GLASS.top); s.ln(25, H + 12, 36, H + 25, GLASS.glint, 2)
    return s.round()

def kitchen(kind, wood, wall=True, tile='8fb8b0'):
    s = S(64, 142 if wall else 62, 11); m = R(wood); st = R('dcd5c8')
    if wall:  # tiled splash and a cupboard hung on the wall plane; the counter stands on the floor in front of it
        t = R(tile); s.rc(0, 50, 64, 100, t.c)
        for y in range(50, 100, 8):
            for x in range(-4 if (y // 8) % 2 else 0, 64, 12): s.rc(max(0, x), y, x + 11, y + 7, mx(t.c, t.top, .3 + .4 * s.r.random()))
        if kind != 'stove': s.box(2, 62, 100, 32, 5, m); [(s.rc(u, 104, u + 26, 128, m.side), s.rc(u + 1, 105, u + 25, 127, mx(m.c, m.top, .3)), s.knob(k, 107)) for u, k in ((5, 26), (33, 35))]
        else: s.poly([(10, 98), (54, 98), (44, 122), (20, 122)], METAL.line); s.poly([(12, 100), (52, 100), (43, 121), (21, 121)], METAL.c); s.rc(12, 100, 52, 103, METAL.top); s.rc(22, 120, 42, 140, METAL.side); s.rc(22, 120, 27, 140, METAL.top)
        s.rc(0, 98 if kind == 'stove' else 97, 64, 99, (*t.under, 150))
    if kind == 'stove':
        s.box(1, 63, 0, 34, 22, METAL, False); s.rc(8, 6, 55, 26, DARK.line); s.rc(10, 8, 53, 24, DARK.c); s.rc(12, 10, 51, 15, R('d9803c').c); s.rc(12, 15, 30, 17, R('d9803c').top); s.rc(10, 27, 54, 29, METAL.glint)
        for x in (12, 24, 36, 48): s.el(x, 32, 2, 1, DARK.line)
        for x in (17, 45): s.el(x, 46, 10, 5, DARK.line); s.el(x, 47, 7, 3, DARK.side)
        s.rc(9, 47, 26, 57, R('b5524a').line); s.rc(10, 48, 25, 54, R('b5524a').c); s.rc(10, 54, 25, 57, R('b5524a').top); s.rc(26, 53, 31, 55, DARK.line)
    else:
        s.box(0, 64, 0, 36, 22, m, True, st)
        for u, k in ((4, 25), (33, 35)): s.rc(u, 6, u + 27, 31, m.under); s.rc(u + 1, 7, u + 26, 30, mx(m.c, m.top, .25)); s.rc(u + 4, 10, u + 23, 27, m.c); s.knob(k + 1, 19)
        if kind == 'sink': s.rc(14, 40, 50, 54, METAL.line); s.rc(16, 41, 48, 52, METAL.side); s.rc(16, 41, 48, 46, GLASS.c); s.rc(18, 42, 30, 44, GLASS.glint); s.rc(31, 52, 34, 62, METAL.line); s.rc(32, 52, 33, 61, METAL.glint); s.rc(31, 60, 40, 62, METAL.side); s.mug(53, 41, '7bb06a')
        else: s.rc(8, 41, 32, 53, R('b98d50').line); s.rc(9, 43, 31, 52, R('b98d50').top); s.el(20, 48, 6, 3, R('d06a5a').c); s.el(19, 49, 3, 1, R('d06a5a').top); s.rc(42, 41, 50, 54, R('e0ac50').line); s.rc(43, 42, 49, 53, R('e0ac50').c); s.rc(43, 42, 45, 53, R('e0ac50').top); s.rc(52, 41, 59, 50, CLAY.c); s.el(55, 53, 6, 4, LEAF.c); s.el(54, 54, 3, 2, LEAF.top)
    return s.round()

def fridge(c):
    s = S(64, 112, 2); m = R(c); s.box(5, 59, 0, 92, 16, m, False); s.rc(6, 58, 58, 60, m.line); s.rc(6, 60, 58, 62, m.edge); s.rc(8, 8, 11, 88, m.top)
    for y in (38, 66): s.rc(48, y, 52, y + 16, METAL.under); s.rc(48, y + 1, 50, y + 16, METAL.glint)
    for x, y, q in ((15, 70, 'f0e6c8'), (29, 76, 'e0ac50'), (16, 34, '8fc0d8'), (29, 40, 'f0e6c8')): s.rc(x, y, x + 11, y + 11, m.under); s.rc(x, y + 1, x + 10, y + 11, hx(q)); s.rc(x + 4, y + 9, x + 6, y + 11, R('c9655a').c)
    return s.round()

def fireplace(c='9a8c92'):
    s = S(128, 142, 9); m = R(c); s.box(4, 124, 0, 96, 8, m, False)
    for y in range(4, 94, 11):
        for x in range(6 - (7 if (y // 11) % 2 else 0), 122, 17): a, b = max(6, x), min(120, x + 15); s.rc(a, y, b, y + 9, mx(m.c, m.top if s.r.random() < .5 else m.side, s.r.random() * .7)); s.rc(a, y + 8, b, y + 9, m.edge)
    s.poly([(30, 0), (98, 0), (98, 50), (84, 66), (44, 66), (30, 50)], m.line); s.poly([(34, 0), (94, 0), (94, 48), (82, 61), (46, 61), (34, 48)], (38, 26, 44))
    for x, h, q in ((48, 26, 'c4502e'), (64, 40, 'c4502e'), (80, 28, 'c4502e'), (52, 20, 'ec8a34'), (66, 30, 'ec8a34'), (78, 20, 'ec8a34'), (64, 17, 'fcd878')): s.poly([(x - 10, 6), (x + 10, 6), (x + 4, h * .6 + 4), (x + 1, h + 6), (x - 5, h * .55 + 4)], hx(q))
    for x in (42, 60): s.rc(x, 3, x + 28, 9, R('7d4e3c').c); s.rc(x, 7, x + 28, 9, R('7d4e3c').top)
    s.box(0, 128, 92, 8, 14, R('8a5638')); s.rc(18, 106, 30, 122, GOLD.line); s.rc(19, 107, 29, 121, GOLD.c); s.el(24, 114, 4, 4, CREAM.glint); s.rc(56, 105, 76, 124, R('8a5638').line); s.rc(58, 107, 74, 122, GLASS.c); s.poly([(58, 107), (66, 117), (74, 107)], LEAF.c); s.rc(98, 105, 106, 113, CLAY.c); s.el(102, 117, 7, 6, LEAF.c); s.el(100, 119, 4, 3, LEAF.top)
    return s.round()

def plant(kind, pot='b96a4a'):
    tall = kind in ('palm', 'tall'); s = S(64, 112 if tall else 66, 21 + len(kind)); p = R(pot); r = s.r; l = R({'coral': 'd9788a', 'succulent': '7fae8a', 'frost': '8fbcd4'}.get(kind, '5c9a55')); base = 26
    def leaf(x, y, a, L, w, m): dx, dy = math.cos(a), math.sin(a); e = (x + dx * L, y + dy * L); q = (x + dx * L * .5, y + dy * L * .5); n = (-dy * w, dx * w); s.poly([(x, y), (q[0] + n[0], q[1] + n[1]), e, (q[0] - n[0], q[1] - n[1])], m)
    if kind in ('fern', 'tall', 'palm'):
        top = 74 if kind == 'palm' else 44 if kind == 'tall' else base; k = 1.25 if tall else 1
        if kind == 'palm': s.rc(29, base - 2, 35, top + 2, R('8a5638').line); s.rc(30, base - 2, 33, top + 2, R('8a5638').c); [s.rc(30, y, 34, y + 1, R('8a5638').under) for y in range(28, 74, 6)]
        if kind == 'tall':
            for y in (28, 40, 52): [leaf(32, y, math.radians(a), 25, 6, c) for a, c in ((155, l.side), (25, l.under), (130, l.c), (50, l.c))]
        for i, (a, c) in enumerate(((195, l.under), (-15, l.under), (172, l.side), (8, l.side), (150, l.c), (30, l.side), (125, l.c), (55, l.c), (105, l.top), (78, l.c), (138, l.top))): leaf(32, top, math.radians(a), (24 + r.random() * 5) * k * (.92 if abs(a - 90) > 90 else 1), 4.5, c)
        for a in (112, 140, 92): leaf(31, top + 2, math.radians(a), 17, 1.5, l.edge)
    elif kind == 'flower' or kind == 'mushroom' or kind == 'coral' or kind == 'frost':
        if kind == 'mushroom':
            for x, h, q in ((24, 14, 9), (40, 20, 12)): s.rc(x - 2, base - 3, x + 3, base + h, CREAM.c); s.el(x, base + h, q, 6, R('c4553f').line); s.el(x, base + h + 1, q - 1, 5, R('c4553f').c); s.el(x - 3, base + h + 3, q // 2, 2, R('c4553f').edge); s.rc(x + 2, base + h, x + 5, base + h + 2, CREAM.glint)
        elif kind == 'flower':
            for x, y, q in ((22, 36, 11), (42, 36, 11), (32, 44, 13)): s.el(x, y, q, 9, l.line); s.el(x, y + 1, q - 1, 8, l.c); s.el(x - 3, y + 3, q - 5, 4, l.top)
            for x, y, q in ((20, 38, 'e07a8c'), (30, 50, 'f0c860'), (41, 42, 'e07a8c'), (34, 38, 'f4ead8'), (26, 32, 'f0c860'), (46, 34, 'f4ead8')): c = R(q); s.el(x, y, 4, 3, c.side); s.el(x, y + 1, 3, 2, c.top)
        else:
            for a, L in ((150, 26), (120, 32), (90, 36), (60, 31), (32, 25)): dx, dy = math.cos(math.radians(a)), math.sin(math.radians(a)); s.ln(32, base - 2, 32 + dx * L, base + dy * L, l.line, 7); s.ln(32, base - 2, 32 + dx * L, base + dy * L, l.c, 5); s.ln(31, base, 31 + dx * L, base + dy * L, l.edge, 1); s.el(32 + dx * L, base + dy * L, 3, 3, l.top)
    else:
        for x, h, q in ((22, 16, 8), (43, 18, 8), (32, 30, 11)): s.el(x, base + h / 2, q, h / 2 + 4, l.line); s.el(x, base + h / 2 + 1, q - 1, h / 2 + 3, l.c); s.el(x - 2, base + h / 2 + 3, q // 2, h / 3, l.top)
    s.poly([(18, 24), (46, 24), (42, 2), (22, 2)], p.line); s.poly([(20, 23), (44, 23), (41, 3), (23, 3)], p.c); s.poly([(37, 23), (44, 23), (41, 3), (36, 3)], p.side); s.rc(22, 5, 26, 19, p.top); s.rc(16, 21, 48, 29, p.line); s.rc(17, 22, 47, 26, p.top); s.rc(17, 26, 47, 28, p.edge); s.rc(23, 2, 41, 5, p.under)
    return s

def rug(w, h, c, fringe=True):
    s = S(w, h, w); m = R(c); lt = R(mx(m.c, (238, 220, 186), .72)); b = mx(m.c, m.top, .35); s.rc(3, 1, w - 3, h - 1, m.line)
    s.rc(4, 2, w - 4, h - 2, m.side); s.rc(8, 6, w - 8, h - 6, lt.c); s.rc(11, 9, w - 11, h - 9, m.side); s.rc(13, 11, w - 13, h - 11, b)
    for x in range(14, w - 14, 4): s.rc(x, 7, x + 2, 9, m.side); s.rc(x, h - 9, x + 2, h - 7, m.side)
    for y in range(12, h - 12, 4): s.rc(8, y, 10, y + 2, m.side); s.rc(w - 10, y, w - 8, y + 2, m.side)
    for y in range(12, h - 12, 3): s.rc(13, y, w - 13, y + 1, mx(b, m.side, .22))
    if w > 100 and h > 100:
        for k, q in ((34, lt.c), (30, m.side), (20, lt.c), (17, b), (6, lt.c)): cx, cy = w // 2, h // 2; s.poly([(cx - k, cy), (cx, cy + k), (cx + k, cy), (cx, cy - k)], q)
        for X, Y in ((26, 26), (w - 26, 26), (26, h - 26), (w - 26, h - 26)): s.poly([(X - 7, Y), (X, Y + 7), (X + 7, Y), (X, Y - 7)], lt.c); s.poly([(X - 4, Y), (X, Y + 4), (X + 4, Y), (X, Y - 4)], m.side)
    if fringe: [s.rc(x, y, x + 1, y + 2, lt.top) for x in range(5, w - 4, 3) for y in (0, h - 2)]
    return s

def counter(c, topc, part, till=False, emblem=False):
    s = S(64, 66, 31); m = R(c); x0, x1 = 3 if part == 'l' else 0, 61 if part == 'r' else 64; t = R(topc); s.rc(x0, 0, x1, 60, m.line); s.rc(x0 + (part == 'l'), 1, x1 - (part == 'r'), 34, m.c)
    a, b = x0 + (part == 'l'), x1 - (part == 'r'); s.rc(a, 1, b, 6, m.under); s.rc(a, 31, b, 34, m.under); s.rc(a, 34, b, 59, t.top); s.rc(a, 34, b, 38, t.c); s.rc(a, 38, b, 40, t.glint); s.rc(a, 56, b, 59, mx(t.top, t.c, .6))
    for u in (4, 34): s.rc(max(a, u), 9, min(b, u + 26), 29, m.side); s.rc(max(a, u + 1), 10, min(b, u + 25), 28, mx(m.c, m.top, .3)); s.rc(max(a, u + 1), 26, min(b, u + 25), 28, m.edge)
    if part == 'r': s.rc(b - 3, 1, b, 34, m.side)
    if emblem and part == 'm': s.poly([(32, 11), (38, 19), (32, 27), (26, 19)], VIOLET.line); s.poly([(32, 13), (36, 19), (32, 25), (28, 19)], VIOLET.edge)
    if part == 'm' and till: s.rc(18, 44, 46, 62, DARK.line); s.rc(20, 52, 44, 61, DARK.c); s.rc(22, 54, 42, 60, GLASS.c); s.rc(22, 58, 32, 60, GLASS.glint); s.rc(19, 45, 45, 51, METAL.c); [s.rc(x, 46, x + 3, 49, METAL.glint) for x in range(22, 43, 5)]
    if part == 'l': s.rc(16, 44, 30, 56, CREAM.under); s.rc(16, 45, 29, 56, CREAM.glint); s.rc(18, 52, 26, 53, DARK.top); s.rc(18, 49, 24, 50, DARK.top); s.ln(34, 46, 42, 53, R('4f7fb0').c, 2)
    if part == 'r': s.rc(34, 44, 44, 52, CLAY.c); s.rc(34, 50, 44, 52, CLAY.top); s.el(39, 57, 8, 5, LEAF.c); s.el(37, 59, 4, 2, LEAF.top)
    return s

def machine(kind, w=64, c='8f9ab0', H=88):
    s = S(w, H + 30, w + len(kind)); m = R(c); x0, x1 = 4, w - 4
    if kind == 'tank':
        s.box(x0, x1, 0, 20, 10, DARK, False); s.rc(x0 + 3, 24, x1 - 3, 92, GLASS.line); g = R('5fb0a8'); s.rc(x0 + 4, 25, x1 - 4, 91, g.c); s.rc(x0 + 4, 25, x1 - 4, 40, g.side); s.rc(x0 + 7, 28, x0 + 11, 88, g.glint); s.rc(x1 - 9, 28, x1 - 6, 88, g.side)
        s.el(32, 56, 11, 12, g.under); s.el(32, 57, 9, 10, LEAF.c); s.el(29, 61, 4, 4, LEAF.edge); [s.el(x, y, 2, 2, g.glint) for x, y in ((21, 74), (42, 80), (44, 46), (24, 40))]; s.box(x0, x1, 90, 8, 12, DARK, False); s.rc(10, 6, 24, 12, GOLD.c); return s.round()
    if kind == 'crystal':
        s.box(x0 + 4, x1 - 4, 0, 34, 20, R('6b6484'), False); s.rc(18, 10, 46, 22, GOLD.side); s.rc(19, 11, 45, 21, GOLD.top); crystal(s, 32, 42, 1.15); return s.round()
    s.box(x0, x1, 0, H, 14, m, False)
    if kind == 'server':
        for y in range(8, H - 8, 11): s.rc(x0 + 6, y, x1 - 7, y + 9, DARK.line); s.rc(x0 + 7, y + 1, x1 - 8, y + 8, DARK.c); s.rc(x0 + 7, y + 7, x1 - 8, y + 8, DARK.top); [s.rc(x0 + 10 + i * 5, y + 3, x0 + 12 + i * 5, y + 5, hx(s.r.choice(['7fe0a0', 'f0c860', '6fc4e8', '5a5670']))) for i in range(4)]; s.rc(x1 - 22, y + 3, x1 - 11, y + 4, DARK.line)
    elif kind == 'filing':
        for y in range(7, H - 10, 26): s.rc(x0 + 5, y, x1 - 6, y + 23, m.under); s.rc(x0 + 6, y + 1, x1 - 7, y + 22, mx(m.c, m.top, .3)); s.rc(x0 + 6, y + 20, x1 - 7, y + 22, m.edge); s.rc(24, y + 6, 40, y + 9, m.line); s.rc(24, y + 8, 40, y + 10, m.glint); s.rc(26, y + 13, 38, y + 18, CREAM.glint)
    elif kind == 'locker':
        for u in (x0 + 4, 33): s.rc(u, 6, u + 23, H - 5, m.under); s.rc(u + 1, 7, u + 22, H - 6, mx(m.c, m.top, .25)); [s.rc(u + 6, y, u + 17, y + 2, m.under) for y in (H - 14, H - 18, H - 22)]; s.rc(u + 17, H // 2, u + 20, H // 2 + 9, METAL.glint)
    elif kind == 'heal':
        s.rc(x0 + 6, 46, x1 - 7, H - 6, DARK.line); s.rc(x0 + 8, 48, x1 - 9, H - 8, R('3f3a6a').c); crystal(s, 32, 50, .62)
        for y in (14, 27): [(s.el(x, y + 4, 5, 5, m.under), s.el(x, y + 5, 4, 4, VIOLET.c), s.el(x - 1, y + 6, 2, 2, VIOLET.glint)) for x in (17, 32, 47)]
    elif kind == 'lab':
        s.rc(x0 + 6, H - 34, x1 - 7, H - 7, DARK.line); s.rc(x0 + 8, H - 32, x1 - 9, H - 9, R('2f5e58').c); s.d.line([(14, s.h - H + 20), (22, s.h - H + 20), (27, s.h - H + 12), (32, s.h - H + 27), (37, s.h - H + 20), (49, s.h - H + 20)], fill=(150, 240, 190, 255), width=2)
        for i, q in enumerate(('d06a5a', 'f0c860', '7fe0a0', '6fc4e8')): s.el(15 + i * 11, H - 42, 3, 3, hx(q)); 
        for y in range(9, H - 52, 5): s.rc(12, y, 51, y + 2, m.under)
    elif kind == 'cooler': return cooler()
    return s.round()
def crystal(s, x, y, k):
    v = VIOLET
    for dx, h, w in ((-11, 26, 7), (11, 22, 7), (0, 42, 9)): X = x + dx * k; h *= k; w *= k; s.poly([(X - w, y), (X + w, y), (X + w * .8, y + h * .68), (X, y + h), (X - w * .8, y + h * .68)], v.line); s.poly([(X - w + 1.5, y + 1), (X, y + 1), (X, y + h - 2), (X - w * .7, y + h * .66)], v.edge); s.poly([(X, y + 1), (X + w - 1.5, y + 1), (X + w * .7, y + h * .66), (X, y + h - 2)], v.side)
def cooler():
    s = S(64, 96); m = R('dfe4ea'); s.box(17, 47, 0, 50, 12, m, False); s.rc(20, 58, 44, 88, GLASS.line); s.rc(21, 59, 43, 87, GLASS.c); s.rc(23, 62, 27, 84, GLASS.glint); s.rc(38, 60, 43, 86, GLASS.side); s.rc(24, 86, 40, 91, GLASS.top); s.rc(24, 30, 30, 36, hx('4f7fb0')); s.rc(34, 30, 40, 36, hx('d06a5a')); s.rc(22, 14, 42, 24, m.under); return s.round()
def polisher():
    s = S(128, 126, 3); m = R('6fa6bc'); s.box(5, 123, 0, 52, 30, m, False); s.rc(12, 10, 116, 22, m.side); s.rc(12, 11, 116, 21, DARK.c); [s.rc(x, 13, x + 3, 19, DARK.top) for x in range(16, 112, 6)]; [s.el(x, 36, 4, 4, hx(q)) for x, q in ((92, 'f0c860'), (104, '7fe0a0'))]; s.rc(16, 32, 60, 42, DARK.line); s.rc(18, 34, 58, 40, GLASS.c)
    s.box(20, 108, 60, 40, 12, m, False); s.el(64, 82, 24, 19, DARK.line); s.el(64, 82, 21, 16, R('3f8f86').c); s.el(64, 82, 14, 10, R('3f8f86').top); s.el(58, 87, 5, 3, R('3f8f86').glint)
    for x in (30, 92): s.rc(x, 72, x + 8, 92, DARK.c); s.rc(x + 1, 82, x + 7, 90, hx('f0c860'))
    return s.round()
def desk(w, wood, kind='pc'):
    s = S(w, 84, w + 1); m = R(wood); s.box(3, w - 3, 0, 32, 24, m); s.rc(8, 5, w // 2, 26, m.under); a = w // 2 + 4; [(s.rc(a, y, w - 8, y + 11, m.side), s.rc(a + 1, y + 1, w - 9, y + 10, m.top), s.knob((a + w - 8) // 2 - 1, y + 4)) for y in (5, 17)]
    def screen(x): s.rc(x + 9, 38, x + 25, 42, DARK.line); s.rc(x + 14, 40, x + 20, 48, DARK.c); s.rc(x, 46, x + 34, 74, DARK.line); s.rc(x + 2, 48, x + 32, 72, R('3a4a7c').c); [s.rc(x + 5, y, x + 5 + L, y + 2, hx(q)) for y, L, q in ((65, 18, '9fe0f0'), (60, 12, 'c8a4f0'), (55, 21, '9fe0f0'))]; s.rc(x + 2, 70, x + 32, 72, DARK.top)
    if kind == 'pc': screen(14 if w > 64 else 15); s.rc(16, 34, 44, 38, CREAM.side); s.rc(16, 35, 44, 38, CREAM.glint)
    if w > 64 and kind == 'pc': s.rc(80, 37, 96, 50, CREAM.under); s.rc(80, 38, 95, 50, CREAM.glint); [s.rc(82, y, 92, y + 1, DARK.top) for y in (41, 44, 47)]; s.mug(104, 40)
    if kind == 'lab':
        for x, q, h in ((62, '7fd0a0', 14), (74, 'd98ac0', 18), (86, '8fc4f0', 12)): c = R(q); s.rc(x, 38, x + 9, 40 + h, GLASS.line); s.rc(x + 1, 39, x + 8, 39 + h, c.c); s.rc(x + 2, 39, x + 3, 39 + h, c.glint); s.rc(x + 3, 40 + h, x + 6, 46 + h, GLASS.top)
        s.rc(18, 36, 42, 40, DARK.line); s.rc(26, 38, 32, 62, DARK.c); s.rc(28, 56, 44, 64, DARK.line); s.rc(38, 44, 43, 58, DARK.side); s.rc(29, 60, 38, 63, DARK.top); s.rc(100, 38, 116, 50, CREAM.glint); [s.rc(102, y, 112, y + 1, DARK.top) for y in (41, 44, 47)]
    return s.round()
def crates(wood='b98d50'):
    s = S(128, 92, 4)
    for x0, x1, y in ((4, 60, 0), (64, 122, 0), (12, 54, 44)):
        m = R(wood); s.box(x0, x1, y, 30, 16, m); s.rc(x0 + 5, y + 6, x1 - 6, y + 26, m.side)
        for u in range(x0 + 6, x1 - 8, 9): s.rc(u, y + 7, u + 7, y + 25, m.c); s.rc(u, y + 7, u + 1, y + 25, m.top)
        s.ln(x0 + 6, y + 7, x1 - 8, y + 25, m.top, 3); s.ln(x0 + 6, y + 6, x1 - 8, y + 24, m.under, 1)
    return s.round()
def barrel(c='a8703f'):
    s = S(64, 66, 6); m = R(c); s.poly([(15, 0), (49, 0), (53, 24), (49, 46), (15, 46), (11, 24)], m.line); s.poly([(17, 2), (47, 2), (51, 24), (48, 46), (16, 46), (13, 24)], m.c); s.poly([(38, 2), (47, 2), (51, 24), (48, 46), (39, 46)], m.side); [s.rc(x, 4, x + 1, 44, m.under) for x in (22, 30, 38)]; s.rc(16, 5, 20, 42, m.top); [s.rc(12, y, 52, y + 4, METAL.under) or s.rc(13, y + 2, 34, y + 4, METAL.c) for y in (9, 33)]; s.el(32, 48, 17, 8, m.line); s.el(32, 49, 15, 6, m.top); s.el(32, 48, 11, 4, m.c); return s
def bench(w, wood):
    s = S(w, 58, 8); m = R(wood); [s.rc(x, 0, x + 5, 48, DARK.line) or s.rc(x + 1, 1, x + 3, 48, DARK.top) for x in (9, w - 14)]; s.box(3, w - 3, 14, 6, 16, m); s.rc(4, 27, w - 4, 28, m.under); [s.box(3, w - 3, y, 8, 1, m) for y in (38, 48)]; return s.round()
def tv(w, front=False):
    s = S(w, 84, 12); m = R('8a5638'); s.box(3, w - 3, 0, 22, 18, m); s.rc(8, 5, w - 9, 17, m.under); s.rc(12, 6, w // 2 - 4, 16, DARK.c); s.books(w // 2 + 4, w - 14, 6, 9); a, b = (w // 2 - 36, w // 2 + 36) if w > 64 else (8, 56)
    s.rc(w // 2 - 12, 28, w // 2 + 12, 34, DARK.line); s.rc(a, 32, b, 76, DARK.line); s.rc(a + 1, 33, b - 1, 75, DARK.c); s.rc(a + 1, 72, b - 1, 75, DARK.top)
    if front: s.rc(a + 4, 37, b - 4, 71, GLASS.c); s.poly([(a + 4, 71), (a + 20, 71), (a + 6, 37), (a + 4, 37)], GLASS.edge)
    else: [s.rc(w // 2 - 14, y, w // 2 + 14, y + 2, DARK.line) for y in range(46, 64, 4)]; s.rc(b - 14, 38, b - 8, 42, hx('d06a5a'))
    return s.round()
def small(kind, wood='a8703f'):
    s = S(64, 78, 14 + len(kind)); m = R(wood)
    def stand(H=24): s.box(10, 54, 0, H, 18, m); s.rc(15, 5, 48, H - 5, m.under); s.rc(16, 6, 47, H - 6, m.top); s.knob(31, H // 2)
    if kind == 'radio': stand(); r = R('c25a4c'); s.box(15, 49, 28, 17, 6, r, False); s.el(25, 36, 6, 6, r.line); s.el(25, 36, 4, 4, GOLD.c); s.rc(34, 36, 45, 41, CREAM.glint); s.rc(34, 31, 37, 34, GOLD.top); s.rc(41, 31, 44, 34, GOLD.top); s.ln(44, 50, 52, 68, METAL.c, 1)
    if kind == 'globe': stand(18); s.rc(26, 24, 38, 27, GOLD.under); s.rc(31, 26, 33, 32, GOLD.c); s.el(32, 46, 15, 15, GOLD.side); s.el(32, 46, 13, 13, GLASS.side); s.el(30, 48, 10, 10, GLASS.c); s.el(27, 50, 5, 4, LEAF.top); s.el(37, 42, 4, 5, LEAF.c); s.el(26, 54, 3, 2, GLASS.glint)
    if kind == 'basket': b = R('c49a58'); s.poly([(12, 28), (52, 28), (47, 2), (17, 2)], b.line); s.poly([(14, 27), (50, 27), (46, 3), (18, 3)], b.c); [s.rc(18, y, 47, y + 1, b.under) for y in (7, 12, 17, 22)]; [s.rc(x, 4, x + 1, 27, b.side) for x in range(20, 46, 5)]; s.rc(10, 26, 54, 31, b.line); s.rc(11, 27, 53, 30, b.top); s.el(25, 34, 9, 6, R('c25a4c').c); s.el(23, 36, 4, 3, R('c25a4c').top); s.el(40, 34, 9, 6, R('4f7fb0').c); s.el(38, 36, 4, 3, R('4f7fb0').top)
    if kind == 'books': [(s.rc(x, y, x + w, y + 9, R(c).line), s.rc(x + 1, y + 1, x + w - 1, y + 6, R(c).c), s.rc(x + 1, y + 5, x + w - 1, y + 8, R(c).top), s.rc(x + w - 4, y + 2, x + w - 1, y + 5, CREAM.glint)) for x, y, w, c in ((12, 0, 38, 'b5524a'), (15, 8, 34, '4f7fb0'), (12, 16, 32, 'd0a24c'), (17, 24, 27, '5c946a'))]
    if kind == 'shoes': s.rc(8, 0, 56, 5, m.line); s.rc(9, 2, 55, 14, m.top); [s.el(x, 9, 6, 5, R(c).line) or s.el(x, 11, 5, 4, R(c).c) or s.rc(x - 2, 12, x + 2, 14, R(c).glint) for x, c in ((17, '4f7fb0'), (29, '4f7fb0'), (45, 'c25a4c'))]
    if kind == 'stool': s.rc(17, 0, 47, 24, m.line); s.rc(18, 1, 46, 24, m.c); s.rc(38, 1, 46, 24, m.side); s.rc(20, 3, 23, 22, m.top); s.el(32, 26, 16, 8, m.line); s.el(32, 27, 14, 6, m.edge); s.el(32, 27, 9, 4, m.top); s.el(32, 27, 4, 2, m.c)
    if kind == 'pcrate': s.box(8, 56, 0, 24, 18, R('a8703f')); [s.rc(x, 4, x + 1, 22, R('a8703f').under) for x in (20, 32, 44)]; crystal(s, 32, 28, .85)
    if kind == 'jars': stand(20); [(s.rc(x, 24, x + 11, 42, GLASS.line), s.rc(x + 1, 25, x + 10, 36, R(c).c), s.rc(x + 1, 36, x + 10, 40, GLASS.top), s.rc(x + 2, 26, x + 3, 39, GLASS.glint), s.rc(x + 1, 40, x + 10, 44, m.top)) for x, c in ((14, 'e8dcc2'), (27, '8fc0d8'), (40, 'e0a0b0'))]
    if kind == 'rods': s.box(14, 50, 0, 16, 12, R('5c946a')); [s.ln(x, 20, x + dx, 74, R(c).line, 3) or s.ln(x, 20, x + dx, 74, R(c).top, 1) or s.el(x + 1, 32, 3, 3, METAL.c) for x, dx, c in ((22, -3, 'a8703f'), (32, 2, 'c25a4c'), (41, 6, 'a8703f'))]
    if kind == 'terminal': b = R('6b6484'); s.box(12, 52, 0, 34, 16, b, False); s.rc(17, 6, 46, 26, b.side); s.rc(14, 44, 50, 72, DARK.line); s.rc(16, 46, 48, 70, R('3a4a7c').c); [s.rc(20, y, 20 + L, y + 2, hx('9fe0f0')) for y, L in ((64, 20), (59, 14), (54, 22))]; s.rc(16, 68, 48, 70, DARK.top)
    return s.round()
def lantern():
    s = S(64, 124); m = R('3f7f78'); s.rc(22, 0, 42, 7, m.line); s.rc(23, 2, 41, 6, m.top); s.rc(29, 6, 35, 78, m.line); s.rc(30, 6, 33, 78, m.c); s.rc(30, 6, 31, 78, m.edge); s.rc(19, 76, 45, 110, m.line); s.rc(22, 80, 42, 106, R('eea84a').c); s.rc(24, 82, 34, 104, R('fcd878').top); [s.rc(x, 78, x + 2, 108, m.c) for x in (20, 31, 42)]; s.poly([(15, 108), (49, 108), (38, 120), (26, 120)], m.line); s.poly([(18, 110), (46, 110), (37, 118), (27, 118)], m.top); return s
def coat():
    s = S(64, 118); m = R('8a5638'); s.rc(18, 0, 46, 5, m.line); s.rc(20, 2, 44, 5, m.top); s.rc(29, 4, 35, 108, m.line); s.rc(30, 4, 33, 108, m.c); s.rc(30, 4, 31, 108, m.edge); s.ln(18, 104, 46, 104, m.line, 4); s.ln(19, 105, 45, 105, m.top, 1)
    for x, w, y, c in ((9, 19, 50, 'c25a4c'), (36, 17, 56, '4f7fb0')): q = R(c); s.poly([(x + 3, 102), (x + w - 3, 102), (x + w, y), (x, y)], q.line); s.poly([(x + 4, 101), (x + w - 4, 101), (x + w - 2, y + 2), (x + 2, y + 2)], q.c); s.poly([(x + 4, 101), (x + 7, 101), (x + 5, y + 2), (x + 2, y + 2)], q.top); s.rc(x + w // 2, y + 4, x + w // 2 + 1, 98, q.under); s.rc(x + 2, y + 2, x + w - 2, y + 5, q.side)
    s.el(32, 110, 11, 4, R('c49a58').line); s.el(32, 111, 10, 3, R('c49a58').c); s.el(32, 114, 6, 3, R('c49a58').top); return s

def cork():
    s = S(64, 52, 77); m = R('a8703f'); c = R('c79a66'); s.rc(5, 0, 59, 46, m.line); s.rc(6, 1, 58, 45, m.c); s.rc(6, 43, 58, 45, m.edge); s.rc(9, 4, 55, 42, c.side); s.rc(9, 4, 55, 40, c.c)
    for x, y, w, h, q in ((12, 22, 15, 16, 'f0e6c8'), (31, 26, 11, 12, '8fc0d8'), (12, 7, 11, 11, 'e0ac50'), (27, 8, 14, 13, 'f0e6c8'), (45, 12, 8, 20, 'd9988c')): s.rc(x + 1, y - 1, x + w + 1, y + h - 1, c.under); s.rc(x, y, x + w, y + h, hx(q)); s.rc(x + w // 2 - 1, y + h - 3, x + w // 2 + 1, y + h - 1, R('b5524a').c); [s.rc(x + 2, k, x + w - 3, k + 1, mx(hx(q), (60, 50, 90), .4)) for k in range(y + 3, y + h - 5, 3)]
    return s
def photos():
    s = S(64, 54, 78)
    for x, y, w, h, q in ((4, 26, 20, 17, '8fc0d8'), (27, 28, 15, 20, 'e0b878'), (45, 24, 15, 15, 'b5a0d8'), (10, 5, 16, 16, 'd9988c'), (30, 4, 24, 17, '8fb890')): m = R('8a5638'); s.rc(x, y, x + w, y + h, m.line); s.rc(x + 1, y + 1, x + w - 1, y + h - 1, m.top); s.rc(x + 3, y + 3, x + w - 3, y + h - 3, hx(q)); s.rc(x + 3, y + 3, x + w - 3, y + 3 + h // 3, R(q).side); s.el(x + w / 2, y + h / 2 - 1, 3, 3, R('d9a88a').c); s.rc(x + 4, y + h - 5, x + 7, y + h - 4, R(q).glint)
    return s
A = {}
def add(n, s, **k): A[n] = (s.im, k)
for t, (w, c) in SETS.items():
    p = '' if t == 'home' else 'i_'
    add(f'i_bed_{t}', bed(w, c)); add(f'i_table_{t}', table(128, w, c)); add(f'i_table_small_{t}', table(64, w, c)); add(f'i_chair_{t}', chair(w, c)); add(f'i_sofa_{t}', sofa(128, c))
    add(f'i_bookcase_{t}', shelf(64, w)); add(f'i_cupboard_{t}', cabinet(64, w, 98)); add(f'i_dresser_{t}', cabinet(64, w, 38, D=20, drawers=2, top='lamp')); add(f'i_shelf_{t}', shelf(64, w, 48, 2)); add(f'i_mat_{t}', rug(64, 48, c), flat=1)
W, F = SETS['home']
add('sofa', sofa(128, '6a9c94')); add('armchair', sofa(64, 'c25a4c')); add('chair', chair(W, 'c25a4c')); add('bookcase', shelf(128, 'a8703f')); add('shelf', shelf(64, 'a8703f')); add('home_bookcase_cinder', shelf(64, W)); add('kit_bookshelf3_worn_brown', shelf(64, W))
for n in ('kit_table3_worn_brown',): add(n, table(128, W, F, D=84))
add('home_table_toast', table(128, W, F)); add('kit_side3_worn_brown', table(64, W, F, False, True)); add('kit_chair3_worn_brown_r', chair(W, F, 'r')); add('kit_chair3_worn_brown_l', chair(W, F, 'l')); add('kit_couch_low_worn_navy', sofa(128, F, throw='d9785a')); add('home_dresser_brook', cabinet(64, W, 38, D=20, drawers=2, top='lamp'))
for n in ('kit_tv_back_worn_brown', 'kit_tv_back_normal_brown', 'kit_tv_back_fancy_brown'): add(n, tv(128))
add('tv', tv(64, True)); add('i_tv_flat', tv(64, True))
for pre, wood, tile, fr in (('i_kitchen_', 'a8703f', '8fb8b0', 'dfe0dc'), ('home_kitchen_', W, '9fc0b4', '6db3a8'), ('kit_kitchen_', W, '9fc0b4', '6db3a8')):
    suf = '3_worn_teal' if pre == 'kit_kitchen_' else ''
    for k in ('stove', 'sink', 'counter'): add(pre + k + suf, kitchen(k, wood, True, tile), wall=1); add(pre + k + suf + '~low', kitchen(k, wood, False))
    add('kit_fridge3_worn_teal' if suf else pre + 'fridge', fridge(fr))
add('stove', kitchen('stove', W), wall=1); add('stove~low', kitchen('stove', W, False)); add('kcounter', kitchen('counter', W, False)); add('fireplace', fireplace()); add('i_fireplace', fireplace('a8625a'))
for k in ('fern', 'flower', 'mushroom', 'coral', 'succulent', 'palm'): add('i_plant_' + k, plant(k, {'coral': '4f7fb0', 'flower': '5b86b4', 'succulent': 'd8cdb8'}.get(k, 'b96a4a')))
add('i_plant_frost_coral', plant('frost', '6b6484')); add('plant', plant('fern')); add('kit_plant_tall3_worn_green', plant('tall'))
for n, c in (('red', 'b05048'), ('teal', '4f8f88'), ('violet', '7c60b0'), ('sand', 'c4a878')): add('i_rug_' + n, rug(192, 192, c), flat=1)
add('kit_rug_worn_purple', rug(192, 192, '7c60b0'), flat=1); add('i_mat_lab', rug(64, 48, '7f93a8'), flat=1); add('i_mat_rtbranch', rug(64, 48, '7a62b4'), flat=1); add('door_mat', rug(64, 40, 'b05048'), flat=1); add('stairs_mat', rug(64, 48, 'b05048'), flat=1); add('x_station_mat', rug(64, 48, '6b6484'), flat=1)
for n, c, t, e in (('i_counter_shop', '4a78b0', 'e6d6b4', 0), ('counter_shop', 'a8703f', 'e6d6b4', 0), ('i_counter_wood', 'a8703f', 'd9b888', 0), ('i_counter_steel', '7f88a0', 'c4cad4', 0), ('i_counter_marble', 'c9bca4', 'efe6d6', 0), ('i_counter_rt', '6f5aa8', 'cfd6e6', 1), ('counter_heal', '5fa39a', 'efe6d6', 1), ('x_ticket_counter', '9a6239', 'e6d6b4', 0)):
    for p in 'lmr': add(f'{n}_{p}', counter(c, t, p, p == 'm' and n != 'i_counter_marble', e))
    add(f'{n}_m~plain', counter(c, t, 'm', False, e))
add('i_shopshelf_wall', shelf(64, '8f9ab0', 104, 4, 'goods', '5d6684')); add('goods', shelf(64, 'a8b4c4', 100, 4, 'goods', '5d6684')); add('i_shopshelf_island', shelf(128, '8f9ab0', 52, 2, 'goods', '5d6684')); add('i_trophy_case', shelf(128, 'a8703f', 92, 3, 'trophy', '3f8078')); add('i_newsletter_rack', shelf(64, '6b6484', 54, 3, 'goods'))
add('desk_pc', desk(128, 'a8703f')); add('home_lab_desk', desk(128, 'b9a8a0', 'lab')); add('i_lab_desk', desk(128, 'b4bac8', 'lab')); add('pc', desk(64, 'a8703f')); add('i_pc', desk(64, 'a8703f')); add('i_terminal', small('terminal')); add('i_company_terminal', small('terminal'))
for n, k, c, H in (('i_specimen_tank', 'tank', '', 88), ('i_server_rack', 'server', '6b6a86', 96), ('i_lab_machine', 'lab', 'a9b0c2', 92), ('filing', 'filing', '8f9ab0', 88), ('i_locker', 'locker', '6f93b4', 98), ('heal_machine', 'heal', 'd8dde8', 92), ('i_crystal_display', 'crystal', '', 88), ('crystal_display', 'crystal', '', 88)): add(n, machine(k, 64, c or '8f9ab0', H))
add('cooler', cooler()); add('i_crystal_polisher', polisher()); add('i_crates', crates()); add('home_crates', crates('c49a5c')); add('kit_crates3_worn_red', crates('c49a5c')); add('i_barrel', barrel()); add('barrel', barrel()); add('i_bench', bench(128, 'b07c48')); add('x_bench', bench(128, '9a6239')); add('i_lantern_stand', lantern()); add('kit_coat_rack3_worn_red', coat())
for n, k in (('i_radio', 'radio'), ('home_radio', 'radio'), ('kit_radio_worn_red', 'radio'), ('i_globe', 'globe'), ('home_globe', 'globe'), ('kit_basket_worn_green', 'basket'), ('kit_book_stack_worn_red', 'books'), ('kit_shoes_worn_blue', 'shoes'), ('i_log_stool', 'stool'), ('i_crystal_crate', 'pcrate'), ('i_salt_jars', 'jars'), ('i_fishing_rods', 'rods'), ('home_fishing_rods', 'rods'), ('kit_rods_worn_green', 'rods')): add(n, small(k))
add('kit_cork3_worn_brown', cork(), hang=1); add('kit_photos_worn_teal', photos(), hang=1)
# ---- outdoor props ----
IRON, STONE, WOODO, HEDGE = R('4d5068'), R('9c98a4'), R('a8764a'), R('4f8f4e')
def lamppost(double=False):  # two squares tall, one square of ground: people walk behind the head
    s = S(64, 128, 41); m = IRON; s.rc(24, 0, 40, 5, m.line); s.rc(25, 2, 39, 5, m.top); s.rc(27, 5, 37, 14, m.line); s.rc(28, 5, 36, 13, m.c); s.rc(28, 5, 30, 13, m.edge); s.rc(29, 13, 35, 92, m.line); s.rc(30, 13, 34, 92, m.c); s.rc(30, 13, 31, 92, m.edge); s.rc(27, 50, 37, 53, m.line); s.rc(28, 51, 36, 53, m.top)
    if not double: heads = ((32, 90),)
    else: heads = ((16, 82), (48, 82)); s.rc(14, 90, 50, 95, m.line); s.rc(15, 92, 49, 94, m.top); s.rc(30, 92, 34, 104, m.c); s.el(32, 106, 4, 4, GOLD.c); s.el(31, 107, 2, 2, GOLD.glint)
    for x, y in heads:
        g = R('f2c878'); s.poly([(x - 7, y), (x + 7, y), (x + 10, y + 19), (x - 10, y + 19)], m.line); s.poly([(x - 5, y + 2), (x + 5, y + 2), (x + 8, y + 18), (x - 8, y + 18)], g.top); s.poly([(x - 4, y + 3), (x, y + 3), (x, y + 17), (x - 7, y + 17)], g.glint); s.rc(x - 1, y + 2, x + 1, y + 18, m.c)
        s.poly([(x - 12, y + 19), (x + 12, y + 19), (x + 5, y + 28), (x - 5, y + 28)], m.line); s.poly([(x - 9, y + 20), (x + 9, y + 20), (x + 4, y + 26), (x - 4, y + 26)], m.top); s.rc(x - 1, y + 28, x + 2, y + 32, m.line)
    return s
def post_sign(board=False):
    s = S(64, 66, 42); m = WOODO
    if board: [s.rc(x, 0, x + 6, 50, m.line) or s.rc(x + 1, 1, x + 4, 50, m.c) for x in (10, 48)]
    else: s.rc(28, 0, 36, 30, m.line); s.rc(29, 1, 34, 30, m.c); s.rc(29, 1, 30, 30, m.edge)
    y = 18 if board else 24; s.box(6, 58, y, 28, 5, m); s.rc(10, y + 4, 54, y + 25, m.under); s.rc(11, y + 5, 53, y + 24, CREAM.top if board else m.top); [s.rc(15, y + k, 15 + L, y + k + 2, mx(m.under, CREAM.c, .15)) for k, L in ((19, 33), (14, 26), (9, 30))]; return s.round()
def notice():
    s = S(64, 86, 43); m = WOODO; [s.rc(x, 0, x + 6, 58, m.line) or s.rc(x + 1, 1, x + 4, 58, m.c) for x in (8, 50)]; s.rc(5, 18, 59, 58, m.line); s.rc(6, 19, 58, 57, m.c); s.rc(9, 22, 55, 55, R('c79a66').c)
    for x, y, w, h, q in ((11, 38, 13, 15, 'f0e6c8'), (26, 41, 12, 12, '8fc0d8'), (40, 36, 13, 17, 'f0e6c8'), (12, 24, 11, 11, 'e0ac50'), (25, 24, 14, 13, 'd9988c'), (41, 24, 11, 9, '9cc49a')): s.rc(x, y, x + w, y + h, hx(q)); s.rc(x, y, x + w, y + 1, mx(hx(q), (50, 40, 90), .4)); s.rc(x + w // 2, y + h - 2, x + w // 2 + 2, y + h, R('b5524a').c)
    r = R('b05a48'); s.poly([(0, 57), (64, 57), (54, 78), (10, 78)], r.line); s.poly([(3, 59), (61, 59), (52, 76), (12, 76)], r.c); s.poly([(5, 66), (59, 66), (52, 76), (12, 76)], r.top); s.rc(3, 58, 61, 60, r.under); s.rc(12, 75, 52, 77, r.edge); return s
def fence(iron=False):
    s = S(64, 54, 44); m = IRON if iron else R('c09a66')
    for y in ((10, 32) if iron else (11, 27)): s.rc(0, y, 64, y + (4 if iron else 8), m.line); s.rc(0, y + 1, 64, y + (3 if iron else 7), m.c); s.rc(0, y + (2 if iron else 5), 64, y + (3 if iron else 7), m.top); s.rc(0, y + 1, 64, y + 2, m.under)
    if iron:
        for x in range(4, 64, 8): s.rc(x - 1, 2, x + 2, 42, m.line); s.rc(x - 1, 2, x, 40, m.top); s.rc(x - 1, 40, x + 1, 46, m.edge)
    else:
        for x in (11, 43): s.rc(x, 0, x + 11, 44, m.line); s.rc(x + 1, 1, x + 10, 40, m.c); s.rc(x + 7, 1, x + 10, 40, m.side); s.rc(x + 1, 38, x + 10, 43, m.edge); s.rc(x + 1, 1, x + 10, 4, m.under); s.rc(x + 1, 4, x + 3, 38, m.top)
    return s
def leaves(s, cx, cy, rx, ry, m, n):
    s.el(cx, cy, rx, ry, m.line); s.el(cx, cy + 1, rx - 1, ry - 1, m.side)
    for _ in range(n):
        a, k = s.r.uniform(0, 6.28), s.r.random() ** .5; x, y = cx + math.cos(a) * (rx - 6) * k, cy + math.sin(a) * (ry - 5) * k; t = (y - cy) / ry - (x - cx) / rx * .6 + s.r.uniform(-.42, .42); c = m.edge if t > .75 else m.top if t > .3 else m.c if t > -.35 else m.side
        s.el(x, y, s.r.uniform(1.6, 3.6), s.r.uniform(1.2, 2.4), c)
def bush(berries=None):
    s = S(64, 60, 45); m = HEDGE; leaves(s, 19, 18, 16, 16, m, 90); leaves(s, 45, 18, 16, 16, m, 90); leaves(s, 32, 27, 22, 22, m, 210)
    if berries: [s.el(x, y, 3, 3, R(berries).side) or s.el(x, y + 1, 2, 2, R(berries).edge) for x, y in ((20, 32), (34, 40), (44, 26), (28, 20), (14, 18), (50, 14))]
    return s
def hedge():
    s = S(64, 62, 46); m = HEDGE; s.rc(0, 1, 64, 54, m.line); s.rc(0, 2, 64, 30, m.side); s.rc(0, 30, 64, 53, m.c)
    for _ in range(190): x, y = s.r.uniform(1, 62), s.r.uniform(4, 51); s.el(x, y, s.r.uniform(2, 4.5), s.r.uniform(1.5, 3), (s.r.choice([m.top, m.edge, m.top]) if y > 32 else s.r.choice([m.c, m.side, m.side, m.under])))
    s.rc(0, 1, 64, 4, m.under); return s
def rock(big=False, snow=False, tint='9c98a4'):
    s = S(64, 62 if big else 50, 47); m = R(tint); k = 1 if big else .76; X = lambda x: 32 + (x - 32) * k; P = lambda *q: [(X(x), y * k) for x, y in q]
    s.poly(P((6, 0), (58, 0), (62, 14), (54, 38), (36, 52), (18, 44), (4, 20)), m.line); s.poly(P((8, 2), (56, 2), (59, 14), (52, 36), (36, 50), (19, 42), (6, 19)), m.c); s.poly(P((34, 2), (56, 2), (59, 14), (52, 36), (42, 24)), m.side); s.poly(P((8, 2), (56, 2), (58, 9), (7, 9)), m.under); s.poly(P((19, 42), (36, 50), (52, 36), (42, 25), (22, 28)), m.top); s.poly(P((19, 42), (36, 50), (40, 46), (22, 38)), m.edge); s.ln(X(22), 28 * k, X(17), 10 * k, m.side, 1); s.ln(X(42), 24 * k, X(38), 8 * k, m.under, 1)
    if snow: w = R('dfe8f2'); s.poly(P((10, 30), (18, 45), (36, 54), (54, 40), (56, 28), (48, 32), (42, 24), (34, 31), (26, 25), (18, 32)), w.side); s.poly(P((14, 34), (19, 46), (36, 54), (50, 41), (42, 32), (34, 37), (25, 32)), w.glint)
    return s
def flowers(cols, tall=False):
    s = S(64, 60, 48 + len(cols)); r = s.r
    pts = sorted(((X + r.uniform(-9, 9), Y + r.uniform(-6, 6), k) for X, Y, n, k in ((18, 40, 4, 0), (46, 32, 4, 1), (22, 14, 4, 2), (50, 8, 2, 0)) for _ in range(n)), key=lambda q: -q[1])
    for X, Y in ((18, 40), (46, 32), (24, 14)): [s.el(X + r.uniform(-11, 11), Y + r.uniform(-7, 5) - 2, r.uniform(2, 4), r.uniform(1, 2), r.choice([LEAF.side, LEAF.c, LEAF.top])) for _ in range(12)]
    for x, y, k in pts:
        x, y = min(57, max(5, x)), min(48, max(3, y)); c = R(cols[k % len(cols)]); s.ln(x, y, x, y + 6, LEAF.under, 1); s.el(x, y + 8, 3, 3, c.side); s.el(x, y + 9, 3, 2, c.c); s.el(x - 1, y + 9, 1, 1, c.edge); s.rc(int(x), int(y) + 8, int(x) + 1, int(y) + 9, GOLD.edge)
    return s
def planter():
    s = S(64, 66, 49); s.box(5, 59, 0, 24, 14, STONE, False); s.rc(9, 6, 54, 18, STONE.side); s.rc(10, 7, 54, 17, STONE.top)
    leaves(s, 20, 38, 14, 12, HEDGE, 50); leaves(s, 44, 38, 14, 12, HEDGE, 50); leaves(s, 32, 43, 15, 13, HEDGE, 60)
    for x, y, q in ((16, 40, 'e07a8c'), (27, 50, 'f0c860'), (38, 43, 'f4ead8'), (48, 40, 'e07a8c'), (24, 36, 'f4ead8'), (42, 33, 'f0c860'), (33, 38, 'e07a8c')): c = R(q); s.el(x, y, 4, 3, c.side); s.el(x, y + 1, 3, 2, c.top)
    return s
def bin_():
    s = S(64, 58, 50); m = R('4f8068'); s.poly([(16, 0), (48, 0), (51, 38), (13, 38)], m.line); s.poly([(18, 2), (46, 2), (49, 37), (15, 37)], m.c); s.poly([(38, 2), (46, 2), (49, 37), (40, 37)], m.side); [s.rc(x, 6, x + 2, 34, m.under) for x in (21, 28, 35, 42)]; s.rc(18, 2, 46, 5, m.under); s.el(32, 40, 20, 9, m.line); s.el(32, 41, 18, 7, m.top); s.el(32, 40, 12, 4, m.line); return s
def mailbox():
    s = S(64, 70, 51); w = WOODO; m = R('b5524a'); s.rc(28, 0, 36, 34, w.line); s.rc(29, 1, 34, 34, w.c); s.rc(29, 1, 30, 34, w.edge); s.box(14, 50, 32, 16, 12, m, False); s.rc(18, 37, 40, 44, m.side); s.rc(20, 41, 38, 43, m.line); s.rc(50, 42, 53, 62, GOLD.line); s.rc(47, 54, 53, 62, GOLD.c); return s.round()
def crystals():
    s = S(64, 66, 52); m = R('6b6484'); s.el(32, 8, 24, 8, m.line); s.el(32, 9, 22, 7, m.c); s.el(28, 11, 14, 4, m.top); crystal(s, 32, 8, 1.15); return s
def statue():
    s = S(64, 112, 53); m = STONE; s.box(8, 56, 0, 26, 18, m, False); s.rc(18, 8, 46, 19, GOLD.under); s.rc(19, 9, 45, 18, GOLD.c); crystal(s, 32, 38, 1); b = m
    s.poly([(20, 36), (44, 36), (40, 74), (24, 74)], b.line); s.poly([(22, 38), (42, 38), (38, 73), (26, 73)], b.c); s.poly([(34, 38), (42, 38), (38, 73), (34, 73)], b.side); s.el(32, 82, 9, 10, b.line); s.el(32, 83, 8, 9, b.c); s.el(29, 86, 4, 4, b.edge); s.poly([(38, 70), (52, 88), (48, 92), (34, 74)], b.line); s.poly([(38, 72), (50, 88), (48, 90), (36, 74)], b.top); s.el(51, 93, 5, 5, VIOLET.edge); return s
def hay():
    s = S(64, 54, 54); m = R('d9b458'); s.el(32, 22, 26, 21, m.line); s.el(32, 23, 24, 19, m.c); s.el(27, 28, 16, 12, m.top); [s.ln(32 + math.cos(a) * 5, 23 + math.sin(a) * 4, 32 + math.cos(a + .5) * 22, 23 + math.sin(a + .5) * 17, m.side, 1) for a in [i * .52 for i in range(12)]]; return s
add('lamp', lamppost(), lit=[(22, 18, 20, 18)]); add('x_city_lamp', lamppost(True), lit=[(6, 26, 20, 18), (38, 26, 20, 18)]); add('sign', post_sign()); add('i_sign_board', post_sign(True)); add('x_city_notice', notice()); add('fence_h', fence()); add('x_city_rail_fence', fence(True)); add('bush', bush()); add('bush~berry', bush('d0607a')); add('x_city_hedge', hedge())
add('rock', rock()); add('cave_rock', rock(True, tint='7d7688')); add('boulder', rock(True)); add('x_frozen_rock', rock(False, True, '8f97ac')); add('x_frozen_rock_big', rock(True, True, '8f97ac'))
add('flowers_warm', flowers(['e0685a', 'f0b850', 'f4ead8']), flat=1); add('flowers_violet', flowers(['9a78d0', 'c8a8ec', '7f8fdc']), flat=1); add('flowers_blue', flowers(['6f9fdc', 'f4ead8', 'a8c8f0']), flat=1)
add('x_city_planter', planter()); add('x_city_bin', bin_()); add('tl_mailbox', mailbox()); add('crystal', crystals()); add('x_city_statue', statue()); add('fp_hay_bale', hay()); add('x_city_bench_h', bench(64, 'b07c48'))
def spire():
    s = S(256, 500, 55); m = STONE; s.poly([(40, 0), (216, 0), (228, 22), (216, 40), (40, 40), (28, 22)], m.line); s.poly([(42, 2), (214, 2), (225, 21), (31, 21)], m.c); s.poly([(31, 22), (225, 22), (214, 38), (42, 38)], m.top); s.rc(42, 2, 214, 6, m.under)
    s.box(68, 188, 30, 62, 26, m, False); s.rc(80, 42, 176, 80, m.side); s.rc(82, 44, 174, 78, m.top); s.poly([(128, 48), (140, 61), (128, 74), (116, 61)], VIOLET.line); s.poly([(128, 51), (137, 61), (128, 71), (119, 61)], VIOLET.edge)
    v = VIOLET
    for X, w, y, h in ((92, 21, 104, 190), (166, 19, 104, 150), (128, 34, 100, 360)):
        s.poly([(X - w, y), (X + w, y), (X + w * .86, y + h * .74), (X, y + h), (X - w * .86, y + h * .74)], v.line); s.poly([(X - w + 3, y + 3), (X - w * .2, y + 3), (X - w * .2, y + h * .7), (X, y + h - 5), (X - w * .78, y + h * .73)], v.top); s.poly([(X - w * .2, y + 3), (X + w - 3, y + 3), (X + w * .78, y + h * .73), (X, y + h - 5), (X - w * .2, y + h * .7)], v.side)
        s.poly([(X + w * .45, y + 3), (X + w - 3, y + 3), (X + w * .78, y + h * .73), (X + w * .4, y + h * .72)], v.under); s.poly([(X - w * .7, y + h * .2), (X - w * .5, y + h * .2), (X - w * .45, y + h * .66), (X - w * .66, y + h * .7)], v.glint); s.poly([(X - w * .86, y + h * .74), (X - w * .2, y + h * .7), (X, y + h - 5)], v.edge)
    for y in (180, 270): s.rc(95, y, 161, y + 9, GOLD.line); s.rc(96, y + 2, 160, y + 8, GOLD.c); s.rc(96, y + 6, 130, y + 8, GOLD.edge)
    return s
add('x_city_spire', spire())
def bare():  # dead tree: crooked trunk, forked limbs, a few hanging moss threads
    s = S(64, 128, 56); m = R('7d7284')
    def limb(x, y, a, L, w, d):
        x1, y1 = x + math.cos(a) * L, y + math.sin(a) * L; n = int(L)
        for i in range(n + 1): t = i / n; X, Y, W = x + (x1 - x) * t, y + (y1 - y) * t, max(.8, w * (1 - t * .45)); s.el(X, Y, W + 1, W + 1, m.line); Q.append((X, Y, W))
        if d:
            for q in ((.5, -.42) if d % 2 else (.3, -.62)): limb(x1, y1, a + q + s.r.uniform(-.15, .15), L * s.r.uniform(.6, .72), w * .55, d - 1)
        elif s.r.random() < .5: s.rc(int(x1), int(y1) - 9, int(x1) + 1, int(y1), R('6f8a58').side)
    Q = []; s.poly([(20, 0), (44, 0), (38, 12), (27, 12)], m.line); s.poly([(22, 1), (42, 1), (37, 11), (28, 11)], m.c); limb(32, 6, 1.6, 38, 6, 3)
    for X, Y, W in Q: s.el(X, Y, W, W, m.side)
    for X, Y, W in Q: s.el(X - W * .3, Y, W * .55, W * .7, m.top if Y > 40 else m.c)
    s.ln(30, 4, 29, 36, m.edge, 1); s.poly([(34, 1), (42, 1), (37, 10)], m.under); return s
def reeds(water=False):
    s = S(64, 62, 57); m = R('6f9a4a'); r = s.r
    if water: s.el(32, 7, 24, 5, R('5f93c4').side); s.el(32, 8, 22, 4, R('5f93c4').top); s.el(32, 8, 19, 3, R('4f7fb0').c)
    for i in range(22):
        x = r.uniform(14, 50); b = r.uniform(3, 11); L = r.uniform(18, 38); q = (x - 32) * .28 + r.uniform(-2, 2); c = r.choice([m.under, m.side, m.side, m.c, m.top]); s.poly([(x - 1.6, b), (x + 1.6, b), (x + q, b + L)], c)
    for x, h, q in ((20, 46, -3), (29, 54, 0), (38, 50, 2), (46, 41, 4)): s.ln(x, 6, x + q, h - 8, m.side, 1); X = x + q; b = R('8a5a3a'); s.rc(X - 2, h - 9, X + 3, h + 3, b.line); s.rc(X - 1, h - 8, X + 2, h + 2, b.c); s.rc(X - 1, h - 6, X, h + 2, b.edge); s.rc(X, h + 3, X + 1, h + 7, m.side)
    return s
def pillar():
    s = S(64, 128, 58); m = R('4f9690'); s.box(12, 52, 0, 12, 8, m, False); s.rc(20, 14, 44, 106, m.line); s.rc(21, 14, 43, 106, m.c); s.rc(21, 14, 27, 106, m.top); s.rc(23, 14, 24, 106, m.edge); s.rc(35, 14, 43, 106, m.side); s.rc(40, 14, 43, 106, m.under); s.rc(21, 14, 43, 19, m.under)
    for y in (34, 84): s.rc(18, y, 46, y + 7, GOLD.line); s.rc(19, y + 1, 45, y + 6, GOLD.c); s.rc(19, y + 4, 40, y + 6, GOLD.edge)
    s.box(12, 52, 104, 9, 10, m, False); s.rc(21, 100, 43, 104, m.under); return s
def barrier(lit=True):
    s = S(64, 66, 59); m = R('6b6484'); s.rc(2, 0, 62, 9, m.line); s.rc(3, 1, 61, 8, m.c); s.rc(3, 6, 61, 8, m.top); v = VIOLET if lit else R('6e6a80')
    for x, w, h in ((11, 9, 40), (26, 10, 58), (41, 9, 48), (54, 7, 34)):
        s.poly([(x - w, 7), (x + w, 7), (x + w * .8, h - 12), (x, h), (x - w * .8, h - 12)], v.line); s.poly([(x - w + 2, 8), (x, 8), (x, h - 3), (x - w * .8 + 1, h - 12)], v.top); s.poly([(x, 8), (x + w - 2, 8), (x + w * .8 - 1, h - 12), (x, h - 3)], v.side); s.rc(x - w + 3, 10, x - w + 5, h - 14, v.glint if lit else v.edge); s.rc(x - w + 2, 7, x + w - 1, 10, v.under)
    return s
def stall(c, goods):
    s = S(64, 120, 60); w = WOODO; m = R(c); W = R('efe4cc')
    for x in (4, 55): s.rc(x, 30, x + 5, 88, w.line); s.rc(x + 1, 30, x + 4, 88, w.c); s.rc(x + 1, 30, x + 2, 88, w.edge)
    s.rc(9, 44, 55, 78, R('5a4a5c').under); s.box(1, 63, 0, 32, 16, w); [s.rc(x, 4, x + 1, 30, w.side) for x in (16, 32, 48)]; s.rc(2, 27, 62, 31, m.under); s.rc(2, 28, 62, 31, m.c)
    for i in range(16):  # goods in two rows on the counter
        x, y = 8 + (i % 8) * 6.8 + (3 if i > 7 else 0), 44 - (i // 8) * 7; g = R(goods[(i * 5 + i // 8) % len(goods)]); s.el(x, y, 4.4, 4, g.line); s.el(x, y + .5, 3.4, 3, g.c); s.el(x - 1, y + 1.6, 1.6, 1.2, g.edge)
    for i in range(6):  # awning: warm top plane, darker valance with scallops
        q = m if i % 2 == 0 else W; a, b = i * 64 / 6, (i + 1) * 64 / 6; A0, B0 = 8 + i * 8, 8 + (i + 1) * 8
        s.poly([(a, 78), (b, 78), (B0, 112), (A0, 112)], q.c); s.poly([(a * .5 + A0 * .5, 95), (b * .5 + B0 * .5, 95), (B0, 112), (A0, 112)], q.top); s.rc(a, 71, b, 78, q.side); s.el((a + b) / 2, 71, 5.4, 4, q.side); s.rc(a, 77, b, 78, q.edge)
    s.ln(0, 78, 8, 112, m.line, 1); s.ln(63, 78, 56, 112, m.line, 1); s.rc(8, 111, 56, 113, m.line); s.rc(8, 63, 56, 66, R('5a4a5c').line); return s
def cafe():
    s = S(64, 84, 61); m = R('c25a4c'); W = R('efe4cc'); w = WOODO
    for x in (4, 48): s.box(x, x + 12, 0, 12, 7, w)
    s.rc(29, 0, 35, 22, IRON.line); s.rc(30, 0, 34, 22, IRON.top); s.el(32, 22, 19, 8, W.line); s.el(32, 23, 18, 7, W.side); s.el(32, 25, 18, 6, W.top); s.mug(20, 24); s.rc(31, 26, 34, 74, w.line); s.rc(32, 26, 33, 74, w.top)
    for i in range(8): a, b = 2 + i * 7.5, 2 + (i + 1) * 7.5; q = m if i % 2 == 0 else W; s.poly([(a, 54), (b, 54), (32 + (b - 32) * .1, 80), (32 + (a - 32) * .1, 80)], (q.top, q.top, q.c, q.c, q.c, q.c, q.side, q.side)[i]); s.poly([(a, 54), (b, 54), ((a + b) / 2, 49)], q.under)
    s.el(32, 80, 2, 2, GOLD.c); return s
def street_tree():  # stone tree box, straight trunk, round crown: two squares tall on one square of ground
    s = S(64, 126, 62); t = R('8a5f42'); m = R('5fa050'); s.box(10, 54, 0, 14, 12, STONE, False); s.rc(14, 15, 50, 24, R('6b4a3c').c); s.rc(27, 18, 37, 62, t.line); s.rc(28, 18, 36, 62, t.c); s.rc(28, 18, 31, 62, t.top); s.rc(34, 18, 36, 62, t.under)
    leaves(s, 17, 72, 16, 17, m, 90); leaves(s, 47, 72, 16, 17, m, 90); leaves(s, 32, 86, 26, 30, m, 420); return s
add('x_dead_tree', bare()); add('x_reeds', reeds()); add('x_reeds_water', reeds(True)); add('x_station_pillar', pillar()); add('crystal_barrier_lit', barrier()); add('crystal_barrier_dim', barrier(False)); add('x_city_cafe_table', cafe()); add('x_city_tree_base', street_tree())
for n, c, g in (('fruit', 'c25a4c', ('d9564a', 'e6a040', '7fb04a')), ('crystal', '7c60b0', ('a58ae0', '7fb9d2', 'd98ab8')), ('bread', 'c99a5a', ('d9a862', 'b97f46', 'e6c890')), ('fabric', '4a6fb0', ('5b86b4', 'c25a4c', 'e0b850')), ('flowers', '4f9a5c', ('e07a8c', 'f0c860', 'b08ae0', 'f4ead8')), ('toys', 'd980a0', ('6fb0d8', 'f0c050', 'e0685a'))): add('x_city_stall_' + n, stall(c, g))
import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cave_mouth import mouth, STYLES
for k in STYLES: A['cave_entrance' + ('' if k == 'grass' else '~' + k)] = (mouth(k), {})
from boats import kit
for n, (s_, k) in kit(S, R, mx, hx).items(): A[n] = (s_.im, k)
from ridge import kit as ridge_kit
for n, im_ in ridge_kit().items(): A[n] = (im_, {})
from corner_props import kit as corner_kit
for n, (im_, k) in corner_kit(S, R, mx, hx).items(): A[n] = (im_, k)
# identical pictures share one place on the sheet; every sprite is trimmed at the top only
seen, items, js = {}, [], {}
for n, (im, k) in A.items():
    b = im.getbbox(); full = im.height; im = im.crop((0, b[1], im.width, im.height)); key = (im.size, im.tobytes())
    if 'lit' in k: k = dict(k, lit=[(x, y - b[1], w, h) for x, y, w, h in k['lit']])
    if key not in seen: seen[key] = len(items); items.append(im)
    js[n] = (seen[key], k)
order = sorted(range(len(items)), key=lambda i: -items[i].height); pos = {}; x = y = rowh = 0; SW = 2048
for i in order:
    w, h = items[i].size
    if x + w > SW: x = 0; y += rowh + 2; rowh = 0
    pos[i] = (x, y); x += w + 2; rowh = max(rowh, h)
sheet = Image.new('RGBA', (SW, y + rowh)); [sheet.alpha_composite(items[i], pos[i]) for i in order]; os.makedirs(OUT, exist_ok=True); sheet.save(OUT + '/furniture.png', optimize=True)
def base(im):  # left / right edge of what touches the ground
    b = im.crop((0, max(0, im.height - 14), im.width, im.height)).getbbox(); return [b[0], b[2]]
json.dump({n: dict(b=base(items[i]), v=[items[i].getbbox()[0], items[i].getbbox()[2]],  # v = left / right edge of the whole picture
     x=pos[i][0], y=pos[i][1], w=items[i].width, h=items[i].height, **k) for n, (i, k) in js.items()}, open(OUT + '/furniture.json', 'w', newline='\n'), indent=0, sort_keys=True)
print(sheet.size, len(items), 'pictures', len(js), 'names')
