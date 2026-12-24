#!/usr/bin/env python3
"""Kilumen V2: rooms after furniture was pushed flush against the walls (placeFurniture in src/look/stage.js).
 1. A tall narrow piece (shelf, palm, trophy case) covers two squares of picture but stands on ONE: V1 gave it two floor rows, so its
    foot was a whole square away from the wall. It moves up one row, its top over the wall; the freed square becomes floor. Beds keep both rows.
 2. A window (or the painting in house_1f) that is now half hidden by furniture or a poster moves to the nearest free piece of wall, or goes.
Usage: python3 tools/v2_look/snug_walls.py [--write]   (idempotent)"""
import glob, json, os, re, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); W = ROOT + '/art/world/overworld/'; WRITE = '--write' in sys.argv
T = {}; ID = {}
for f in ('tileset', 'tileset_ix2', 'tileset_hallanim', 'tileset_hallart', 'tileset_arena'):
    for t in json.load(open(W + f + '.json', encoding='utf8')).get('tiles', []): T.setdefault(t['id'], t['name']); ID.setdefault(t['name'], t['id'])
F = json.load(open(W + 'v2/furniture.json'))
def part(n):
    m = re.match(r'(.*)_(\d+)_(\d+)$', n or ''); return (m[1], int(m[2]), int(m[3])) if m and m[1] in F else (n, 0, 0)
for path in sorted(glob.glob(W + 'maps/*.json')):
    raw = open(path, encoding='utf8').read(); j = json.loads(raw); L = j.get('layers')
    if not L or 'decoration' not in L or 'collision' not in L or '_arena_room_' in path: continue
    w, h = j['width'], j['height']; G, D, C = L['ground'], L['decoration'], L['collision']; O = L.get('overlay') or [[0] * w for _ in range(h)]; n = lambda l, x, y: T.get(l[y][x], '') if 0 <= x < w and 0 <= y < h else ''
    wall = lambda x, y: 'wall' in n(G, x, y) and 'cavewall' not in n(G, x, y); log = []
    def objects():
        o = {}
        for l in (D, O):
            for y in range(h):
                for x in range(w):
                    b, r, c = part(n(l, x, y))
                    if b in F and not F[b].get('flat') and not F[b].get('hang'): o.setdefault((b, x - c, y - r), []).append((l, x, y))
        return o
    for (b, ox, oy), cells in objects().items():
        ys = sorted({y for _, _, y in cells}); xs = sorted({x for _, x, _ in cells})
        if 'bed' in b or len(ys) != 2 or any(wall(x, y) for _, x, y in cells) or not all(wall(x, ys[0] - 1) for x in xs): continue
        if any(l[ys[0] - 1][x] for l in (D, O) for x in xs) or any((s['x'], s['y']) in {(x, y) for _, x, y in cells} for s in j.get('interact_spots') or []): log.append(f'{b} at {ox},{oy} stays'); continue
        ids = [(l, x, y, l[y][x]) for l, x, y in cells]
        for l, x, y, _ in ids: l[y][x] = 0
        for l, x, y, i in ids: l[y - 1][x] = i
        for x in xs: C[ys[1]][x] = 0
        log.append(f'{b} {ox},{oy} up one row')
    tall = {x for (b, _, _), cells in objects().items() if b in F and F[b]['h'] >= 96 for _, x, y in cells if wall(x, y) or wall(x, y - 1)}
    for y in range(h - 2):
        for x in range(w):
            g = n(G, x, y)
            if 'wall_upper_win_' not in g: continue
            busy = lambda q: q in tall or any(l[k][q] for l in (D, O) for k in (y, y + 1))
            if not busy(x): continue
            plain = ID[g.replace('_win_', '_')]; G[y][x] = plain
            free = [q for q in sorted(range(w), key=lambda q: abs(q - x)) if 0 < abs(q - x) <= 3 and G[y][q] == plain and not busy(q) and not any('_win_' in n(G, q + d, y) for d in (-1, 1))]
            if free: G[y][free[0]] = ID[g]
            log.append(f'window {x} -> {free[0] if free else "gone"}')
    if j['name'] == 'house_1f' and n(D, 5, 1).startswith('kit_wall_art') or j['name'] == 'house_1f' and n(O, 5, 1).startswith('kit_wall_art'):
        for l in (D, O):
            if n(l, 5, 1).startswith('kit_wall_art') and not D[1][9] and not O[1][9]: l[1][9], l[1][5] = l[1][5], 0; log.append('painting 5,1 -> 9,1')
    if log: print(j['name'] + ':', '; '.join(log))
    if WRITE and any('stays' not in q for q in log):
        ind = re.match(r'\{\n( *)"', raw); js = json.dumps(j, ensure_ascii=False, indent=len(ind[1]) if ind else None, separators=None if ', "' in raw[:3000] or ind else (',', ':'))
        if ind and re.search(r'\[\d+, ?\d+', raw): js = re.sub(r'\[\s+(-?\d+(?:,\s+-?\d+)*)\s+\]', lambda m: '[' + re.sub(r'\s+', '' if re.search(r'\[\d+,\d', raw) else ' ', m[1]) + ']', js)
        open(path, 'w', encoding='utf8', newline='\n').write(js + ('\n' if raw.endswith('\n') else ''))
