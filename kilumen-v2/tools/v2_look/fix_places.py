#!/usr/bin/env python3
"""Kilumen V2: map repairs found in the fourth look at every map. Safe to run again.
 - r9_cairnfold: two cave mouths were pasted over the Rest & Heal house and the office (also in V1). The houses are whole again; the mouths stand in the
   rock and pines at both ends of the high street, same caves behind them.
 - route_saltmere_mirefen: trees and bushes grew out of the river. The river is open there; its squares stay solid.
 - tidewater_coast: a dock worker's feet were behind the ship's bridge; one square east.
Usage: python tools/v2_look/fix_places.py [--write]"""
import json, os, re, sys
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/'); T = {t['id']: t['name'] for t in json.load(open(W + 'tileset.json', encoding='utf8'))['tiles']}; ID = {n: i for i, n in T.items()}
def load(n): raw = open(W + f'maps/{n}.json', encoding='utf8', newline='').read(); return raw, json.loads(raw)
def save(n, raw, m):
    s = json.dumps(m, ensure_ascii=False, indent=1) if raw[1] in '\r\n' else json.dumps(m, ensure_ascii=False, separators=(',', ':')) if '":"' in raw[:40] else json.dumps(m, ensure_ascii=False)
    if '\r\n' in raw.strip(): s = s.replace('\n', '\r\n')
    s += raw[len(raw.rstrip()):]; print(n, 'changed' if s != raw else 'same')
    if s != raw and '--write' in sys.argv: open(W + f'maps/{n}.json', 'w', encoding='utf8', newline='').write(s)
raw, m = load('r9_cairnfold'); L = m['layers']; D, C = L['decoration'], L['collision']; MOVE = {(17, 25): (9, 25), (32, 25): (45, 25)}
if any((w['x'], w['y']) in MOVE for w in m['warps']):
    for (x, y), house, c0, r0 in (((17, 25), 'x_alp_heal_centre', 4, 3), ((32, 25), 'x_alp_office', 0, 4)):
        for r in (0, 1):
            for c in (0, 1, 2): assert T[D[y - 1 + r][x - 1 + c]] == f'cave_entrance_{r}_{c}'; D[y - 1 + r][x - 1 + c] = ID[f'{house}_{r0 + r}_{c0 + c}']; C[y - 1 + r][x - 1 + c] = 1
    def clear(x, y):  # a whole tree or rock, not half of one
        q = re.match(r'(x_pine_snow(?:_small)?)_(\d)_(\d)$', T.get(D[y][x], ''))
        for a, b in ([(x - int(q[3]) + i, y - int(q[2]) + j) for j in (0, 1) for i in range(1 if 'small' in q[1] else 2)] if q else [(x, y)]): D[b][a] = 0
    for x in (9, 45):
        for a in (-1, 0, 1):
            for y in (24, 25, 26): clear(x + a, y)
        for r in (0, 1):
            for c in (0, 1, 2): D[24 + r][x - 1 + c] = ID[f'cave_entrance_{r}_{c}']; C[24 + r][x - 1 + c] = 1
        C[25][x] = 4
    for x, y in ((9, 26), (10, 26), (43, 26), (44, 26), (45, 26)): D[y][x] = 0; C[y][x] = 0
    for y in range(22, 29):  # whatever lost its picture but is still solid gets a rock
        for x in [*range(6, 12), *range(42, 49)]:
            if C[y][x] == 1 and not D[y][x] and not (L['overlay'][y][x]): D[y][x] = ID['x_frozen_rock']
    for w in m['warps']: w['x'], w['y'] = MOVE.get((w['x'], w['y']), (w['x'], w['y']))
save('r9_cairnfold', raw, m)
for n, (ox, nx) in (('r9_cairnfold_cave_w', (17, 9)), ('r9_cairnfold_cave_e', (32, 45))):
    raw, m = load(n)
    for w in m['warps']:
        if w['to'] == 'r9_cairnfold' and (w['tx'], w['ty']) == (ox, 26): w['tx'] = nx
    save(n, raw, m)
p = os.path.join(W, '../../../data/pass2_caves.json'); raw = open(p, encoding='utf8', newline='').read(); s = raw
for cave, a, b in (('r9_cairnfold_cave_w', 17, 9), ('r9_cairnfold_cave_e', 32, 45)):
    i = s.index(f'"cave": "{cave}"'); q = re.compile(r'("mouth":\s*\[\s*)%d(,\s*25\s*\])' % a).search(s, i); j = s.find('"cave": "', i + 9)
    if q and (j < 0 or q.start() < j): s = s[:q.start()] + q[1] + str(b) + q[2] + s[q.end():]
print('pass2_caves.json', 'changed' if s != raw else 'same')
if s != raw and '--write' in sys.argv: open(p, 'w', encoding='utf8', newline='').write(s)
raw, m = load('route_saltmere_mirefen'); L = m['layers']; G, D, O = L['ground'], L['decoration'], L['overlay']; k = 0
for y in range(m['height']):
    for x in range(m['width']):
        if re.search('tree_base$|^bush$', T.get(D[y][x], '')) and T.get(G[y][x], '').startswith('water'):
            D[y][x] = 0; k += 1
            if T.get(O[y - 1][x], '').endswith('tree_top'): O[y - 1][x] = 0
save('route_saltmere_mirefen', raw, m); print('  ', k, 'trees out of the river')
raw, m = load('tidewater_coast')
for q in m['npcs']:
    if q['id'] == 'tidewater_coast_dock_worker_6' and (q['x'], q['y']) == (39, 33): assert m['layers']['collision'][33][40] == 0; q['x'] = 40
save('tidewater_coast', raw, m)
