"""Kilumen V2: original harbour kit for build_furniture.py: rowboat, fishing boat, cargo ship, quay crane and buoy as solid volumes.
Same camera and sun as the furniture: you look down on the deck and at the near side of the hull. A boat fills its squares and never
hangs over them sideways or downward; masts and wheelhouses only grow upward. y counts up from the waterline square's lower edge."""
import math
def kit(S, R, mx, hx):
    FOAM, WET = hx('cfe6ea'), hx('24406e'); STEEL, WHITE, GLASS, ROPE = R('8b93a8'), R('e6e0d2'), R('6fb4d0'), R('c9ab74')
    def bow(cx, half, y0, y1, k=2.4):  # half outline of a hull pointing at us: round shoulders, blunt tip at y0
        n = 26; L = [(cx - half * (1 - (1 - i / n) ** k) ** (1 / 1.55), y0 + (y1 - y0) * i / n) for i in range(n + 1)]; return L[::-1] + [(2 * cx - x, y) for x, y in L]
    def foam(s, pts, grow=2):  # broken white line where the hull meets the sea
        c = sum(x for x, _ in pts) / len(pts); s.poly([(x + (grow if x > c else -grow), y - grow) for x, y in pts], WET)
        for i, (x, y) in enumerate(pts):
            if i % 5 != 3: s.rc(int(x + (grow if x > c else -grow - 1)) - 1, int(y - grow), int(x + (grow if x > c else -grow - 1)) + 2, int(y - grow) + 2, FOAM)
    def rowboat(c):  # seen from its long side
        s = S(64, 58, 91); m, w = R(c), R('b98352')
        hull = [(3, 31), (6, 21), (13, 11), (22, 7), (50, 7), (57, 12), (61, 27), (58, 22), (14, 21)]; s.rc(9, 3, 58, 7, WET)
        for x in range(8, 58, 7): s.rc(x, 3 + (x // 7) % 2, x + 5, 5 + (x // 7) % 2, FOAM)
        s.poly([(1, 33), (5, 19), (12, 9), (21, 5), (51, 5), (58, 10), (63, 28), (62, 35), (53, 43), (16, 43)], m.line)
        s.poly([(4, 30), (7, 20), (13, 11), (22, 7), (50, 7), (56, 12), (60, 27), (55, 23), (15, 22)], m.c)
        s.poly([(8, 18), (13, 11), (22, 7), (50, 7), (56, 12), (57, 15), (18, 14)], m.side); s.poly([(13, 11), (22, 7), (50, 7), (55, 11)], m.under); s.ln(12, 18, 56, 18, m.top, 1)
        s.poly([(3, 33), (15, 24), (56, 24), (61, 29), (60, 34), (52, 41), (17, 41)], m.top); s.ln(4, 33, 17, 41, m.edge, 1); s.ln(17, 41, 52, 41, m.edge, 1)  # rim
        s.poly([(9, 33), (17, 27), (54, 27), (57, 30), (56, 33), (50, 38), (19, 38)], w.under); s.poly([(13, 32), (19, 28), (53, 28), (55, 30), (20, 33)], w.c)  # floor in the shade of the near side
        for x in (22, 32, 42): s.ln(x, 28, x - 1, 33, w.side, 1)
        for x in (24, 41): s.rc(x, 27, x + 8, 39, w.line); s.rc(x + 1, 28, x + 7, 38, w.top); s.rc(x + 1, 28, x + 2, 38, w.edge)
        s.ln(14, 35, 55, 45, w.line, 3); s.ln(14, 36, 55, 46, R('d8b07a').top, 1); s.rc(52, 44, 61, 49, w.line); s.rc(53, 45, 60, 48, R('d8b07a').top)  # oar laid across
        return s
    def fishboat():  # bow towards us, two squares long
        s = S(64, 150, 92); m, w = R('4f86a8'), R('c08a56'); O = bow(32, 27, 3, 60); foam(s, [p for p in O if p[1] < 40])
        s.poly(O + [(57, 112), (50, 120), (14, 120), (7, 112)], m.line); I = bow(32, 25, 5, 60); s.poly(I + [(57, 60), (57, 100), (7, 100), (7, 60)], m.c); s.poly([(32, 5), (46, 12), (57, 40), (57, 60), (40, 30)], m.side)
        s.poly([(x, y) for x, y in bow(32, 25, 5, 60) if y < 14], R('b5524a').side)
        D = bow(32, 25, 27, 72); s.poly(D + [(57, 110), (50, 118), (14, 118), (7, 110)], WHITE.line); s.poly(bow(32, 24, 29, 72) + [(56, 110), (49, 117), (15, 117), (8, 110)], WHITE.top)
        s.poly(bow(32, 19, 36, 74) + [(51, 108), (46, 113), (18, 113), (13, 108)], w.line); s.poly(bow(32, 18, 38, 74) + [(50, 108), (45, 112), (19, 112), (14, 108)], w.c)
        for x in range(18, 48, 6): s.rc(x, 50 if 22 < x < 42 else 60, x + 1, 112, w.side)
        for x, y in ((21, 57), (23, 53)): s.el(x + 3, y, 7, 5, ROPE.line); s.el(x + 3, y + 1, 6, 4, ROPE.c); s.el(x + 3, y + 1, 3, 2, ROPE.under)  # coiled rope
        s.box(35, 47, 48, 8, 7, R('d08a4a'))
        s.box(16, 48, 70, 26, 20, WHITE, False, R('4f86a8')); s.rc(19, 80, 45, 92, GLASS.line)  # wheelhouse
        for x in (20, 29, 37): s.rc(x, 81, x + 7, 91, GLASS.c); s.rc(x, 87, x + 7, 91, GLASS.top); s.rc(x + 1, 84, x + 2, 90, GLASS.glint)
        s.rc(30, 112, 34, 146, STEEL.line); s.rc(31, 112, 33, 145, STEEL.top); s.rc(22, 132, 42, 134, STEEL.line); s.poly([(34, 145), (46, 140), (34, 136)], R('d9a94e').line); s.poly([(34, 144), (43, 140), (34, 137)], R('d9a94e').top); return s
    def ship():  # freighter, bow towards us: 3 squares wide, 4 long
        s = S(192, 296, 93); m = R('3f5f94'); red = R('a8483e'); dk = R('8d8794'); O = bow(96, 90, 4, 84); foam(s, [p for p in O if p[1] < 60], 3)
        s.poly(O + [(186, 236), (172, 250), (20, 250), (6, 236)], m.line); s.poly(bow(96, 88, 6, 84) + [(184, 150), (8, 150)], m.c)
        s.poly([(96, 6), (140, 12), (172, 34), (184, 84), (184, 150), (150, 90), (112, 40)], m.side); B = bow(96, 88, 6, 84); s.poly([p for p in B if p[1] <= 22], red.side); s.poly([p for p in B if p[1] <= 22 and p[0] < 100], red.c)
        s.poly(bow(96, 88, 52, 116) + [(184, 234), (171, 248), (21, 248), (8, 234)], WHITE.line); s.poly(bow(96, 86, 55, 116) + [(182, 234), (170, 246), (22, 246), (10, 234)], WHITE.top)  # bulwark rim
        s.poly(bow(96, 79, 64, 120) + [(175, 232), (166, 240), (26, 240), (17, 232)], dk.line); s.poly(bow(96, 77, 66, 120) + [(173, 232), (165, 239), (27, 239), (19, 232)], dk.c); s.rc(20, 120, 26, 232, dk.side)
        for x0 in (70, 114): s.poly([(x0, 36), (x0 + 8, 36), (x0 + 8, 44), (x0, 44)], m.line); s.rc(x0 + 3, 28, x0 + 5, 38, STEEL.top); s.rc(x0, 26, x0 + 8, 29, STEEL.top)  # anchors
        s.box(84, 108, 74, 10, 12, STEEL, False); s.el(76, 86, 5, 4, ROPE.line); s.el(76, 87, 4, 3, ROPE.c)
        for x, y, c in ((30, 150, 'c9764a'), (76, 150, '5f9a8c'), (122, 150, 'd0a24c'), (30, 106, '5f9a8c'), (76, 106, 'd0a24c'), (122, 106, 'b5524a')):  # containers, back row first
            q = R(c); s.box(x, x + 42, y, 26, 20, q, False)
            for u in range(x + 5, x + 38, 5): s.rc(u, y + 6, u + 1, y + 23, q.side); s.rc(u + 1, y + 6, u + 2, y + 23, q.top)
            for u in (x + 14, x + 27): s.rc(u, y + 28, u + 1, y + 43, q.c)
        s.box(24, 168, 198, 40, 24, WHITE, False); s.rc(32, 214, 160, 230, GLASS.line)  # bridge across the stern
        for u in range(34, 156, 14): s.rc(u, 215, u + 12, 229, GLASS.c); s.rc(u, 223, u + 12, 229, GLASS.top); s.rc(u + 1, 218, u + 3, 227, GLASS.glint)
        s.rc(26, 204, 166, 207, red.c); s.box(80, 112, 248, 20, 14, red, False); s.rc(81, 258, 111, 263, WHITE.top); s.el(96, 275, 11, 4, red.line)
        s.rc(140, 260, 143, 292, STEEL.line); s.rc(141, 260, 142, 292, STEEL.top); s.rc(132, 280, 151, 282, STEEL.line); return s
    def crane():  # quay crane: braced tower on one square, cab half way, folded jib and hook
        s = S(64, 186, 94); y = R('d9a23e'); s.box(8, 56, 0, 10, 14, STEEL, False)
        for x in (14, 44): s.rc(x, 14, x + 7, 132, y.line); s.rc(x + 1, 14, x + 6, 132, y.c); s.rc(x + 1, 14, x + 3, 132, y.top)
        for k in range(14, 126, 28): s.ln(21, k, 44, k + 28, y.line, 4); s.ln(21, k + 1, 44, k + 29, y.side, 2); s.ln(21, k + 28, 44, k, y.line, 4); s.ln(21, k + 29, 44, k + 1, y.c, 2)
        s.box(10, 54, 74, 22, 14, y, False); s.rc(15, 80, 49, 92, GLASS.line); s.rc(16, 81, 32, 91, GLASS.c); s.rc(33, 81, 48, 91, GLASS.c); s.rc(16, 86, 32, 91, GLASS.top); s.rc(33, 86, 48, 91, GLASS.top)
        s.box(6, 58, 130, 12, 18, y, False); s.rc(29, 160, 35, 184, y.line); s.rc(30, 160, 34, 183, y.top); s.ln(32, 182, 10, 150, STEEL.line, 1); s.ln(32, 182, 54, 150, STEEL.line, 1)
        s.rc(31, 108, 33, 132, STEEL.line); s.rc(28, 102, 36, 109, R('b5524a').line); s.rc(29, 103, 35, 108, R('b5524a').top); s.rc(30, 97, 32, 102, STEEL.line); s.rc(32, 96, 35, 98, STEEL.line); return s
    def buoy():
        s = S(64, 68, 95); r, f = R('cc4a40'), R('e6b83e'); s.el(32, 9, 19, 5, WET)
        for x in range(15, 48, 8): s.rc(x, 4 + (x // 8) % 2 * 2, x + 5, 6 + (x // 8) % 2 * 2, FOAM)
        s.el(32, 16, 15, 11, r.line); s.el(32, 16, 14, 10, r.c); s.el(35, 13, 9, 6, r.side); s.rc(19, 13, 46, 19, WHITE.c); s.rc(38, 13, 46, 19, WHITE.side); s.el(32, 24, 9, 4, r.line); s.el(32, 24, 8, 3, r.top); s.rc(21, 15, 25, 21, WHITE.glint)
        s.rc(30, 24, 34, 60, STEEL.line); s.rc(31, 24, 33, 59, STEEL.top); s.poly([(34, 60), (54, 53), (34, 43)], f.line); s.poly([(34, 58), (50, 53), (34, 45)], f.c); s.poly([(34, 58), (50, 53), (34, 53)], f.top); return s
    def fruit():  # open slatted crate of fruit
        s = S(64, 58, 96); w = R('b98352'); s.box(8, 56, 0, 24, 22, w); s.rc(12, 26, 52, 43, w.under)
        for y in (6, 13): s.rc(9, y, 55, y + 1, w.under); s.rc(9, y + 1, 55, y + 2, w.top)
        for i in range(15):
            x, y = 16 + (i % 5) * 8 + (i // 5 % 2) * 2 - 1, 41 - i // 5 * 6; g = R(('d9564a', 'e6a040', '7fb04a')[(i * 7 + i // 5) % 3]); s.el(x, y, 5, 5, g.line); s.el(x, y, 4, 4, g.c); s.el(x - 1, y + 1, 2, 2, g.edge)
        s.rc(9, 22, 55, 25, w.edge); s.rc(9, 21, 55, 22, w.under); return s
    ghost = S(64, 64); ghost.im.putpixel((32, 63), (24, 40, 90, 1))  # the front half of a two-square piece: its picture hangs on the back square
    k = dict(afloat=1); return {'hd_deck_crate': (fruit(), {}), 'hd_rowboat_red': (rowboat('b5524a'), k), 'hd_rowboat_teal': (rowboat('4d9a90'), k), 'hd_fishboat_1': (fishboat(), k), 'hd_fishboat_0': (ghost, dict(ghost=1)), 'hd_cargoship': (ship(), k), 'hd_crane_base': (crane(), {}), 'hd_crane_top': (ghost, dict(ghost=1)), 'hd_buoy_flag': (buoy(), k)}
