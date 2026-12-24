"""Kilumen V2: the last small props that were still flat V1 squares (anchor, ship's wheel, net, tool rack, ore cart, telescope, suggestion box, luggage).
Each stands on the floor with a foot or a frame, so it can lean against a wall; used by build_furniture.py. y counts up from the ground."""
def kit(S, R, mx, hx):
    WOOD, IRON, GOLD, VIO, CREAM = R('9a6239'), R('5c6078'), R('d9a94e'), R('8a5cc4'), R('e8dcc2'); O = {}
    def ring(s, cx, cy, r, w, m):  # a turned wooden or iron ring, lit from the top left
        px = s.im.load()
        for y in range(cy - r - 1, cy + r + 2):
            for x in range(cx - r - 1, cx + r + 2):
                d = ((x - cx) ** 2 + (y - cy) ** 2) ** .5
                if r - w <= d <= r + .4: k = (y - cy) - (x - cx); c = m.line if d > r - .7 or d < r - w + .8 else m.edge if k > r * .7 else m.side if k < -r * .5 else m.c; px[x, s.h - 1 - y] = (*c, 255)
    s = S(64, 70, 301); s.box(19, 45, 0, 7, 9, IRON, False); s.rc(29, 14, 35, 32, IRON.line); s.rc(30, 14, 34, 32, IRON.c); s.rc(30, 14, 31, 32, IRON.top); s.box(10, 54, 28, 24, 13, VIO, False)  # suggestion box on a post
    s.rc(17, 33, 47, 47, VIO.line); s.rc(18, 34, 46, 46, CREAM.top); s.rc(22, 41, 42, 42, VIO.side); s.rc(22, 37, 36, 38, VIO.side); s.rc(21, 57, 43, 60, VIO.line); s.rc(27, 58, 38, 67, CREAM.line); s.rc(28, 58, 37, 66, CREAM.glint); O['i_suggestion_box'] = s
    s = S(64, 78, 302); s.box(9, 55, 0, 7, 13, WOOD)  # anchor on a plinth
    for c, w in ((IRON.line, 7), (IRON.c, 4)):
        s.ln(32, 14, 32, 62, c, w)
        for a, b in (((32, 13), (19, 18)), ((19, 18), (12, 30)), ((32, 13), (45, 18)), ((45, 18), (52, 30))): s.ln(*a, *b, c, w)
    for q in (1, -1): s.poly([(32 + q * 23, 38), (32 + q * 13, 29), (32 + q * 24, 25)], IRON.line); s.poly([(32 + q * 22, 35), (32 + q * 16, 30), (32 + q * 23, 27)], IRON.c)
    s.rc(19, 50, 45, 56, WOOD.line); s.rc(20, 51, 44, 55, WOOD.c); s.rc(20, 53, 44, 55, WOOD.edge); s.rc(30, 16, 31, 60, IRON.edge); ring(s, 32, 67, 7, 4, IRON); O['i_anchor'] = s
    s = S(64, 84, 303); s.box(14, 50, 0, 6, 11, WOOD); s.rc(28, 12, 36, 50, WOOD.line); s.rc(29, 12, 35, 50, WOOD.side); s.rc(29, 12, 31, 50, WOOD.top)  # ship's wheel on its stand
    for x, y in ((0, 29), (21, 21), (29, 0), (21, -21), (0, -29), (-21, -21), (-29, 0), (-21, 21)): s.ln(32, 52, 32 + x, 52 + y, WOOD.line, 5); s.ln(32, 52, 32 + x, 52 + y, WOOD.top if y > 0 or x < 0 else WOOD.c, 2)
    ring(s, 32, 52, 21, 7, WOOD); s.el(32, 52, 6, 6, GOLD.line); s.el(32, 52, 5, 5, GOLD.c); s.el(30, 54, 2, 2, GOLD.glint); O['i_ship_wheel'] = s
    def net(s, y0, y1):
        c = R('b8a078'); [s.ln(x, y1, x + (y1 - y0) * .5, y0, c.side, 1) for x in range(-16, 60, 8)]; [s.ln(x, y1, x - (y1 - y0) * .5, y0, c.c, 1) for x in range(4, 84, 8)]
        px = s.im.load()
        for y in range(s.h - y1 - 1, min(s.h, s.h - y0 + 2)):
            for x in list(range(9)) + list(range(55, 64)): px[x, y] = (0, 0, 0, 0)
        for x, y, q in ((20, y0 + 14, 'd9782e'), (38, y0 + 26, '7fb9d2'), (46, y0 + 8, 'd9782e')): m = R(q); s.el(x, y, 5, 5, m.line); s.el(x, y, 4, 4, m.c); s.el(x - 1, y + 1, 1.6, 1.6, m.glint)
    s = S(64, 84, 304); net(s, 16, 70)  # net drying on a frame
    for x in (6, 53): s.rc(x - 3, 0, x + 8, 5, WOOD.line); s.rc(x - 2, 1, x + 7, 4, WOOD.c); s.rc(x, 3, x + 5, 76, WOOD.line); s.rc(x + 1, 4, x + 4, 75, WOOD.c); s.rc(x + 1, 4, x + 2, 75, WOOD.edge)
    s.rc(3, 69, 61, 76, WOOD.line); s.rc(4, 70, 60, 75, WOOD.c); s.rc(4, 73, 60, 75, WOOD.edge); O['i_net'] = s
    s = S(64, 56, 305); net(s, 2, 48); s.rc(5, 46, 59, 52, WOOD.line); s.rc(6, 47, 58, 51, WOOD.c); s.rc(6, 49, 58, 51, WOOD.edge); O['i_net~hang'] = s
    s = S(64, 88, 306)  # tool rack: two posts, a rail, shovel, hammer and pick
    for x in (5, 53): s.rc(x - 2, 0, x + 8, 5, WOOD.line); s.rc(x - 1, 1, x + 7, 4, WOOD.c); s.rc(x, 3, x + 6, 80, WOOD.line); s.rc(x + 1, 4, x + 5, 79, WOOD.c); s.rc(x + 1, 4, x + 2, 79, WOOD.edge)
    s.rc(9, 14, 55, 62, R('5a4a5c').under)
    for y in (10, 62): s.rc(3, y, 61, y + 9, WOOD.line); s.rc(4, y + 1, 60, y + 8, WOOD.c); s.rc(4, y + 5, 60, y + 8, WOOD.top)
    for x in (18, 32, 46): s.rc(x - 2, 18, x + 2, 74, WOOD.line); s.rc(x - 1, 19, x + 1, 73, WOOD.edge)
    s.rc(12, 17, 24, 33, IRON.line); s.rc(13, 18, 23, 32, IRON.c); s.rc(13, 18, 16, 32, IRON.edge); s.rc(25, 72, 40, 82, IRON.line); s.rc(26, 73, 39, 81, IRON.c); s.rc(26, 78, 39, 81, IRON.edge)
    for a, b in (((46, 76), (36, 70)), ((46, 76), (57, 70))): s.ln(*a, *b, IRON.line, 5); s.ln(*a, *b, IRON.top, 2)
    O['i_tool_rack'] = s
    s = S(64, 62, 307); rust = R('8f5a44'); s.box(6, 58, 9, 24, 15, rust, False); s.rc(10, 34, 54, 45, rust.under)  # ore cart
    for x in (16, 47): s.rc(x - 1, 12, x + 1, 32, rust.side); s.el(x, 8, 8, 8, IRON.line); s.el(x, 8, 6, 6, IRON.c); s.el(x, 8, 2, 2, IRON.edge)
    for x, y, q in ((16, 42, 'd98a4a'), (30, 45, '6b6484'), (44, 42, 'd98a4a'), (23, 38, '6b6484'), (38, 38, 'c76a4a'), (49, 38, '6b6484')): m = R(q); s.el(x, y, 8, 7, m.line); s.el(x, y, 7, 6, m.side); s.el(x - 1, y + 1, 5, 4, m.c); s.el(x - 2, y + 3, 2, 1.5, m.edge)
    s.rc(7, 30, 57, 33, rust.edge); O['i_ore_cart'] = s
    s = S(64, 82, 308)  # telescope on a tripod
    for x in (12, 32, 51): s.ln(32, 42, x, 1, WOOD.line, 5); s.ln(32, 42, x, 2, WOOD.c if x > 20 else WOOD.edge, 2)
    s.rc(20, 17, 45, 20, WOOD.line); s.el(32, 43, 6, 5, GOLD.line); s.el(32, 44, 4, 3, GOLD.top); br = R('c98f4a')
    for x0, y0, x1, y1, w in ((10, 42, 26, 50, 7), (24, 49, 41, 58, 10), (39, 57, 54, 65, 14)): s.ln(x0, y0, x1, y1, br.line, w + 3); s.ln(x0, y0, x1, y1, br.c, w); s.ln(x0, y0 + w // 3, x1, y1 + w // 3, br.edge, 2)
    s.ln(53, 72, 58, 60, GOLD.line, 5); s.ln(53, 71, 57, 61, R('7fb9d2').c, 2); O['i_telescope'] = s
    s = S(64, 62, 309); a, b = R('b5524a'), R('4f7fb0'); s.box(8, 42, 0, 32, 14, a, False); s.box(27, 57, 0, 22, 12, b, False)  # luggage
    for x0, x1, h, q in ((8, 42, 32, a), (27, 57, 22, b)): s.rc(x0 + 5, 1, x0 + 7, h, GOLD.c); s.rc(x1 - 9, 1, x1 - 7, h, GOLD.side)
    s.rc(18, 44, 32, 52, R('4a4660').line); s.rc(20, 44, 30, 49, (0, 0, 0, 0)); s.rc(37, 32, 48, 39, R('4a4660').line); s.rc(39, 32, 46, 36, b.side); O['home_luggage'] = s
    return {n: (q.im, dict(hang=1) if '~hang' in n else {}) for n, q in O.items()}
