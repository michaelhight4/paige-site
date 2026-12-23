#!/usr/bin/env python3
"""Kilumen V2: small map repairs for places that did not read as what they are. Safe to run again.
 - aurelith: a ledge ran along the avenue, across two zebra crossings. Removed; no square is reached that could not be reached before.
 - aurelith_galleria_roof: timber terrace, trees and planters, no stray line tiles.
 - gullhaven_lagoon: the three cobbled strips in the sea are timber jetties, with open water beside them.
 - gullhaven, _cliffs, _sea, _lagoon: single palms and rocks on the empty beaches. Only where nothing is cut off; people, signs, warps, exits stay clear.
Usage: python tools/v2_look/shape_places.py [--write]"""
import collections, json, os, random, re, sys
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/'); T = {t['id']: t['name'] for t in json.load(open(W + 'tileset.json', encoding='utf8'))['tiles']}; ID = {n: i for i, n in T.items()}
def load(n): raw = open(W + f'maps/{n}.json', encoding='utf8', newline='').read(); return raw, json.loads(raw)
def save(n, raw, m):
    s = json.dumps(m, ensure_ascii=False, indent=1) if raw[1] in '\r\n' else json.dumps(m, ensure_ascii=False, separators=(',', ':')) if raw.startswith('{"name":"') else json.dumps(m, ensure_ascii=False)
    if '\r\n' in raw: s = s.replace('\n', '\r\n')
    s += re.search(r'\s*$', raw).group(0); print(n, 'changed' if s != raw else 'same')
    if s != raw and '--write' in sys.argv: open(W + f'maps/{n}.json', 'w', encoding='utf8', newline='').write(s)
def reach(m, start, ok=(0, 4, 5), ledge=True):
    C = m['layers']['collision']; w, h = m['width'], m['height']; seen = {start}; q = collections.deque(seen)
    while q:
        x, y = q.popleft()
        for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            u, v = x + a, y + b
            if 0 <= u < w and 0 <= v < h and C[v][u] == 2 and b == 1 and ledge: v += 1
            if 0 <= u < w and 0 <= v < h and C[v][u] in ok and (u, v) not in seen: seen.add((u, v)); q.append((u, v))
    return seen
def points(o):
    if isinstance(o, dict):
        if isinstance(o.get('x'), int) and isinstance(o.get('y'), int): yield o['x'], o['y']
        for v in o.values(): yield from points(v)
    elif isinstance(o, list):
        for v in o: yield from points(v)
raw, m = load('aurelith'); L = m['layers']; before = reach(m, (29, 42)); gone = [(x, 40) for x in range(m['width']) if 'ledge' in T.get(L['decoration'][40][x], '')]
for x, y in gone: L['decoration'][y][x] = 0; L['collision'][y][x] = 0
after = reach(m, (29, 42)); assert after - before <= set(gone) and before <= after, sorted(after - before)[:9]; save('aurelith', raw, m)

raw, m = load('aurelith_galleria_roof'); L = m['layers']; G, D, C = L['ground'], L['decoration'], L['collision']
for y in range(10):
    for x in range(14): G[y][x] = ID['bridge_dock'] if 1 <= x <= 12 and 1 <= y <= 8 else ID['x_city_plaza_0']
for x, y, n in ((1, 1, 'x_city_tree_base'), (10, 1, 'x_city_tree_base'), (1, 8, 'x_city_tree_base'), (12, 8, 'x_city_tree_base'), (5, 1, 'x_city_planter'), (8, 1, 'x_city_planter'), (6, 8, 'x_city_lamp'), (7, 1, 'x_city_lamp')):
    assert (x, y) not in set(points({k: v for k, v in m.items() if k != 'layers'})) and D[y][x] in (0, ID[n]), (x, y); D[y][x] = ID[n]; C[y][x] = 1
free = {(x, y) for y in range(10) for x in range(14) if C[y][x] == 0}; assert reach(m, (7, 5)) == free; save('aurelith_galleria_roof', raw, m)

raw, m = load('gullhaven_lagoon'); L = m['layers']; G = L['ground']
for x in (9, 10, 15, 16, 21, 22):
    for y in range(8, 16):
        if T[G[y][x]].startswith('path'): G[y][x] = ID['bridge_dock']
        elif T[G[y][x]].startswith('water>'): G[y][x] = ID['water']
for y in range(8, 16):
    for x in range(4, 28):
        n = T[G[y][x]]
        if n.startswith('water>sand') and (y > 8): G[y][x] = ID['water_1' if (x * 7 + y * 3) % 5 == 0 else 'water']
        elif n.startswith('water>sand') and y == 8 and not n.startswith('water>sand_1000_1001'): G[y][x] = ID['water>sand_1000_1001']
save('gullhaven_lagoon', raw, m)

for n, count, rocks in (('gullhaven', 16, 5), ('gullhaven_cliffs', 11, 5), ('gullhaven_sea', 34, 9), ('gullhaven_lagoon', 12, 4)):
    raw, m = load(n)
    if m.get('v2_palms'): print(n, 'has its palms'); continue
    L = m['layers']; G, D, O, C = (L[k] for k in ('ground', 'decoration', 'overlay', 'collision')); w, h = m['width'], m['height']; r = random.Random(n + 'palm'); E = L.get('encounter')
    hard = set(points({k: v for k, v in m.items() if k != 'layers'})); near = {(x + a, y + b) for x, y in hard for a in (-1, 0, 1) for b in (-1, 0, 1, 2)}
    for e in m.get('exits') or []: near |= {(x, y) for x in range(w) for y in range(h) if min(x, y, w - 1 - x, h - 1 - y) < 3}
    sand = lambda x, y: T.get(G[y][x], '').startswith('sand_') and not D[y][x] and C[y][x] == 0; RING = [(-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0)]
    S = max(((x, y) for x in range(0, w, 3) for y in range(0, h, 3) if C[y][x] == 0), key=lambda q: len(reach(m, q, (0, 3, 4, 5, 11)))); A0 = reach(m, S, (0, 3, 4, 5, 11)); done = []; cells = [(x, y) for y in range(2, h - 2) for x in range(2, w - 2)]; r.shuffle(cells)
    def shore(x, y): return any('water' in T.get(G[y + b][x + a], '') for a in range(-2, 3) for b in range(-2, 3))
    for kind, k in (('gh_tree_base', count), ('rock', rocks)):
        for x, y in sorted(cells, key=lambda q: not shore(*q)) if kind == 'rock' else cells:
            if k <= 0: break
            if (x, y) in near or not sand(x, y) or O[y][x] or O[y - 1][x]: continue
            if not all(C[y + b][x + a] in (0, 3) for a, b in RING) or any(abs(x - a) + abs(y - b) < (3 if r.random() < .3 else 5) for a, b in done): continue
            D[y][x] = ID[kind]; C[y][x] = 1; done.append((x, y)); k -= 1
    assert reach(m, S, (0, 3, 4, 5, 11)) == A0 - set(done), n; m['v2_palms'] = len(done); save(n, raw, m); print('  ', len(done), 'pieces')
