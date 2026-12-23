#!/usr/bin/env python3
"""Kilumen V2: the small pocket caves were one room copied about 30 times. Each gets its own rocks and its own reason to exist (camp, crystal
nook, store, garden, frozen den, shore den). Solid pieces stand on whole squares along the rock wall; the lane from the way in to the way
out, every exit and every floor square stay reachable. Also: a ledge on thawed grass no longer sits on a strip of snow.
Usage: python tools/v2_look/dress_caves.py [--write]   (dressed maps carry "v2_dressed" and are skipped)"""
import glob, json, os, random, sys
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/'); T = {t['id']: t['name'] for t in json.load(open(W + 'tileset.json', encoding='utf8'))['tiles']}; ID = {n: i for i, n in T.items()}
SETS = {'camp': ['i_barrel', 'camp_cold', 'i_log_stool', 'hd_sacks'], 'crystal': ['crystal', 'crystal', 'crystal', 'rock'], 'store': ['hd_sacks', 'i_barrel', 'hd_sacks', 'i_barrel', 'i_ore_cart'], 'garden': ['bush', 'x_reeds', 'bush'],
        'frozen': ['x_frozen_rock', 'x_frozen_rock', 'crystal'], 'shore': ['i_plant_coral', 'i_barrel', 'i_net', 'x_reeds']}
def theme(n, title, r):
    s = (n + ' ' + title).lower()
    for k, v in (('garden', 'garden'), ('archive', 'store'), ('hive', 'crystal'), ('loft', 'camp'), ('switchback', 'frozen'), ('icefall', 'frozen'), ('cairnfold', 'frozen'), ('saltmere', 'shore'), ('grotto', 'shore'), ('caldera', 'crystal')):
        if k in s and (v not in ('frozen', 'shore') or r.random() < .7): return v
    return r.choice(['camp', 'crystal', 'store', 'garden'])
def save(p, j, raw):  # V1's map files: one space per level, no trailing spaces; only the changed squares show up in a diff
    open(p, 'w', encoding='utf8', newline='\n').write(json.dumps(j, ensure_ascii='\\u' in raw, separators=(',', ': '), indent=1) + ('\n' if raw.endswith('\n') else ''))
for p in sorted(glob.glob(W + 'maps/*.json')):
    raw = open(p, encoding='utf8').read(); j = json.loads(raw); n = j.get('name', ''); L = j.get('layers', {}); w, h = j.get('width', 0), j.get('height', 0); ch = 0
    if n in ('frostspire_pass', 'r9_switchbacks'):
        G, D = L['ground'], L['decoration']; g = lambda x, y: T.get(G[y][x]) or ''
        for y in range(1, h - 1):
            for x in range(w):
                if (T.get(D[y][x]) or '').startswith('ledge_') and 'snow_' in g(x, y) and all('thaw_grass' in g(x, y + d) for d in (-1, 1)): G[y][x] = ID[f'x_thaw_grass_{(x + y) % 2}']; ch += 1
    if j.get('interior_role') == 'pocket_cave' and (w, h) == (14, 11) and not j.get('v2_dressed'):
        D, C = L['decoration'], L['collision']; r = random.Random(n); keep = {(q['x'] + a, q['y'] + b) for k in ('warps', 'npcs', 'signs', 'items', 'interact_spots') for q in j.get(k) or [] if 'x' in q for a in (-1, 0, 1) for b in (-1, 0, 1)}
        for y in range(h):
            for x in range(w):
                if D[y][x] == ID['cave_rock']: D[y][x] = 0; C[y][x] = 0
        floor = [(x, y) for y in range(h) for x in range(w) if C[y][x] == 0]; N = lambda x, y: ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
        def whole(b):
            left = [q for q in floor if q not in b]; seen = {left[0]}; st = [left[0]]
            while st:
                for q in N(*st.pop()):
                    if q in left and q not in seen: seen.add(q); st.append(q)
            return len(seen) == len(left)
        k = theme(n, j.get('title', ''), r); todo = [t for t in SETS[k] if t in ID] + ['cave_rock'] * r.choice([2, 3, 3]); r.shuffle(todo); wall = [q for q in floor if q not in keep and q[0] not in (6, 7) and any(C[b][a] == 1 for a, b in N(*q))]; r.shuffle(wall); wall.sort(key=lambda q: abs(q[0] - r.choice((3, 10))) + r.random()); used = set()
        for t in todo:
            for q in wall:
                if q not in used and whole(used | {q}): used.add(q); D[q[1]][q[0]] = ID[t]; C[q[1]][q[0]] = 1; break
        j['v2_dressed'] = 1; ch += 1; print(n, k, sorted(used), [t for t in SETS[k] if t not in ID])
    if ch and '--write' in sys.argv: save(p, j, raw)
