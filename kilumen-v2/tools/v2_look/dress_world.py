#!/usr/bin/env python3
"""Kilumen V2: set dressing for towns and routes, one whole square per prop. Seeded, so the same input gives the same map.
Towns: flowerbeds and shrubs along house fronts, lamps and benches beside paths, short fenced gardens. Routes: shrubs and stones along the
tree line and flower drifts. Solid props only go where the 8 squares around them stay connected, so nothing can be cut off; people,
doors, signs, items, wild grass and every square the game code names for that map are kept clear.
Usage: python3 tools/v2_look/dress_world.py [--write]   (each dressed map is marked "v2_dressed" and skipped on the next run)"""
import glob, json, os, random, re, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); W = ROOT + '/art/world/overworld/'; WRITE = '--write' in sys.argv
TS = json.load(open(W + 'tileset.json', encoding='utf8'))['tiles']; T = {t['id']: t for t in TS}; ID = {t['name']: t['id'] for t in TS}
# sunmeadow_fields and aurelith are left alone: tools/towns/balance_pass.py already tuned their density to Gary's notes (tests/density_balance.test.mjs)
TOWNS = ['brookhollow', 'fernwick', 'saltmere', 'mirefen', 'cindervale', 'lanternport', 'tidewater_coast', 'revival_heights', 'gullhaven', 'lantern_rest', 'r9_cairnfold']
ROUTES = ['route1', 'route_aurelith_saltmere', 'route_cindervale', 'route_coast', 'route_east', 'route_fernwick_lanternport', 'route_revival', 'route_revival_saltmere', 'route_revival_sunmeadow', 'route_saltmere_mirefen', 'route_sunmeadow_mirefen', 'thornwood', 'gullhaven_cliffs']
SRC = [open(f, encoding='utf8', errors='ignore').read().split('\n') for f in glob.glob(ROOT + '/src/**/*.js', recursive=True) + glob.glob(ROOT + '/src/**/*.json', recursive=True) if os.path.getsize(f) < 900000]
def named(m):  # every coordinate pair the code writes on a line that names this map
    out = set(); q = re.compile(r"\b" + re.escape(m) + r"\b")
    for lines in SRC:
        for i, l in enumerate(lines):
            if len(l) < 4000 and q.search(l):
                for k in lines[i:i + 3]: out |= {(int(a), int(b)) for a, b in re.findall(r"\bt?x['\"]?: ?(\d+), ?['\"]?t?y['\"]?: ?(\d+)", k)} | {(int(a), int(b)) for a, b in re.findall(r"\[(\d+), ?(\d+)\]", k)}
    return out
def pairs(o):
    if isinstance(o, dict):
        if isinstance(o.get('x'), int) and isinstance(o.get('y'), int): yield (o['x'], o['y'])
        for v in o.values(): yield from pairs(v)
    elif isinstance(o, list):
        if len(o) == 2 and all(isinstance(v, int) for v in o): yield tuple(o)
        else:
            for v in o: yield from pairs(v)
RING = [(-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0)]
for name in TOWNS + ROUTES:
    p = W + f'maps/{name}.json'; raw = open(p, encoding='utf8').read(); j = json.loads(raw)
    if j.get('v2_dressed'): print(name, 'already dressed'); continue
    town = name in TOWNS; rng = random.Random(name); L = j['layers']; G, D, O, C = L['ground'], L['decoration'], L['overlay'], L['collision']; E = L.get('encounter'); w, h = j['width'], j['height']
    g = lambda x, y: T.get(G[y][x], {}).get('name', '') if 0 <= x < w and 0 <= y < h else ''; inside = lambda x, y: 0 < x < w - 1 and 0 < y < h - 1
    lawn = lambda x, y: bool(re.match(r'grass(_dark)?_\d+$', g(x, y))); grass = lambda x, y: bool(re.match(r'(x_|xs_)?(grass(_dark)?|mud|sand|snow|ash)(_\d+)?$', g(x, y)))
    kind = 'snow' if 'cairnfold' in name else 'dry' if not any(lawn(x, y) for y in range(h) for x in range(w)) else 'green'; SHRUB = {'snow': 'x_frozen_rock', 'dry': 'rock', 'green': 'bush'}[kind]; STONE = 'x_frozen_rock' if kind == 'snow' else 'rock'; path = lambda x, y: bool(re.match(r'(path|trail)', g(x, y)))
    hard = {q for k in ('npcs', 'warps', 'signs', 'items', 'interact_spots', 'exits') for q in pairs(j.get(k) or [])} | named(name); near = {(x + a, y + b) for x, y in hard for a in (-1, 0, 1) for b in (-1, 0, 1)}
    wide = {(x + a, y + b) for q in ('npcs', 'warps') for x, y in pairs(j.get(q) or []) for a in range(-2, 3) for b in range(-2, 3)}
    free = lambda x, y: inside(x, y) and grass(x, y) and not D[y][x] and not O[y][x] and C[y][x] == 0 and not (E and E[y][x]) and (x, y) not in hard
    def safe(x, y):  # may this square become solid without splitting what is around it?
        if not free(x, y) or (x, y) in near or (x, y) in wide: return False
        r = [C[y + b][x + a] == 0 for a, b in RING]; return sum(r) >= 4 and sum(1 for i in range(8) if r[i] and not r[i - 1]) <= 1
    n = {}
    def put(x, y, t, solid=True):
        D[y][x] = ID[t]; n[t] = n.get(t, 0) + 1
        if solid: C[y][x] = 1
    def bloom(x, y, t):
        if lawn(x, y): put(x, y, t, False)
    far = lambda x, y, lst, d: all(max(abs(x - a), abs(y - b)) >= d for a, b in lst)
    cells = [(x, y) for y in range(1, h - 1) for x in range(1, w - 1)]; lamps = [(x, y) for x, y in cells if 'lamp' in T.get(D[y][x], {}).get('name', '')]; seats = []; yards = []; tree = lambda x, y: 0 <= x < w and 0 <= y < h and bool(re.search('tree|pine', T.get(D[y][x], {}).get('name', '')))
    if town:
        homes = [(x, y) for x, y in cells if T.get(D[y][x], {}).get('category') == 'building' and T.get(D[y + 1][x], {}).get('category') != 'building']
        for x, y in homes:  # beds along the house front, shrubs at its corners
            if free(x, y + 1) and not path(x - 1, y + 1) and not path(x + 1, y + 1): bloom(x, y + 1, 'flowers_warm' if (x // 3) % 2 else 'flowers_violet')
            for d in (-1, 1):
                if (x + d, y) not in homes and safe(x + d, y) and rng.random() < .55: put(x + d, y, SHRUB if kind == 'green' or rng.random() < .4 else 'i_barrel')
        order = cells[:]; rng.shuffle(order)
        for x, y in order:  # fenced garden: 3-4 squares of fence beside a path, flowers behind it
            k = rng.choice([2, 3, 4])
            if len(yards) < w * h // 300 and far(x, y, yards, 6) and all(safe(x + i, y) and free(x + i, y - 1) and path(x + i, y + 1) and C[y + 1][x + i] == 0 for i in range(k)):
                for i in range(k):
                    if safe(x + i, y): put(x + i, y, 'fence_h')
                    bloom(x + i, y - 1, 'flowers_warm' if i % 2 else 'flowers_violet')
                yards.append((x, y))
        for x, y in order:  # a bench faces the path, with a flower tub of colour beside it
            if len(seats) < w * h // 380 and far(x, y, seats, 9) and far(x, y, yards, 4) and safe(x, y) and path(x, y + 1) and grass(x, y - 1):
                put(x, y, 'x_city_bench_h'); seats.append((x, y))
                for d in (-1, 1):
                    if free(x + d, y): bloom(x + d, y, 'flowers_warm' if d > 0 else 'flowers_violet')
        for x, y in order:  # lamps line the paths
            if len(lamps) < w * h // 120 and far(x, y, lamps, 6) and safe(x, y) and (path(x, y + 1) or path(x - 1, y) or path(x + 1, y)) and not D[y - 1][x]: put(x, y, 'lamp'); lamps.append((x, y))
    for x, y in cells:  # the tree line frays into shrubs and stones
        if (tree(x - 1, y) or tree(x + 1, y) or tree(x, y - 1)) and safe(x, y) and not any(path(x + a, y + b) for a, b in RING): 
            q = rng.random()
            if q < .20: put(x, y, SHRUB)
            elif q < .27: put(x, y, STONE)
    for _ in range(w * h // (80 if town else 90)):  # flower drifts
        x, y = rng.choice(cells); hue = rng.choice(['flowers_warm', 'flowers_violet'])
        for a, b in ((0, 0), (1, 0), (0, 1), (-1, 0), (1, 1)):
            if rng.random() < .7 and free(x + a, y + b): bloom(x + a, y + b, hue)
    print(name, n); j['v2_dressed'] = 1
    if WRITE: open(p, 'w', encoding='utf8', newline='\n').write(json.dumps(j, ensure_ascii=False, separators=(', ', ': ') if '": ' in raw[:200] else (',', ':'), indent=None if not raw.startswith('{\n') else 1) + ('\n' if raw.endswith('\n') else ''))
