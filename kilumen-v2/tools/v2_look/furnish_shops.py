#!/usr/bin/env python3
"""Kilumen V2: the shared shop and the Cairnfold shop were four loose shelves on an empty floor. Same furniture kit as the other shops: stocked wall
shelves, two low islands with an aisle all round, a rug before the counter, goods waiting in a corner, notices on the wall. Whole squares only; clerk,
counter, door mat and the way in stay where they were. Safe to run again. Usage: python tools/v2_look/furnish_shops.py"""
import json, os
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/'); ID = {t['name']: t['id'] for t in json.load(open(W + 'tileset.json', encoding='utf8'))['tiles']}
WALL = [(x, 'i_shopshelf_wall') for x in (6, 7, 9, 10)]; ISLE = [(6, 5), (9, 5)]
ROOMS = {'shop_int': dict(one=[(5, 3, 'i_plant_flower'), (11, 3, 'i_newsletter_rack'), (0, 7, 'plant'), (0, 3, 'i_salt_jars')], crates=(10, 7), wall=[(2, 1, 'i_poster_join'), (4, 1, 'i_poster_care')]),
         'shop_cairnfold': dict(one=[(5, 3, 'plant'), (11, 3, 'i_tool_rack'), (0, 7, 'i_barrel'), (0, 3, 'i_salt_jars')], crates=(10, 7), wall=[(2, 1, 'i_poster_safety'), (4, 1, 'i_poster_care')])}
for n, R in ROOMS.items():
    p = W + f'maps/{n}.json'; raw = open(p, encoding='utf8', newline='').read(); m = json.loads(raw); D, O, C = (m['layers'][k] for k in ('decoration', 'overlay', 'collision'))
    keep = {ID[k] for k in ('i_counter_shop_l', 'i_counter_shop_m', 'i_counter_shop_r', 'door_mat')}
    for y in range(9):
        for x in range(12):
            if D[y][x] not in keep: D[y][x] = O[y][x] = 0; C[y][x] = 1 if y < 3 else 0
    def put(x, y, t, solid=1): D[y][x] = ID[t]; C[y][x] = solid
    for x, t in WALL: put(x, 2, t + '_0_0'); put(x, 3, t + '_1_0')
    for x, y in ISLE: put(x, y, 'i_shopshelf_island_0_0'); put(x + 1, y, 'i_shopshelf_island_0_1')
    for x, y, t in R['one'] + R['wall']: put(x, y, t)
    x, y = R['crates']; put(x, y, 'i_crates_0_0'); put(x + 1, y, 'i_crates_0_1')
    for j, y in enumerate((5, 6)):
        for i in range(3): put(1 + i, y, f'i_rug_violet_{j * 2}_{i}', 0)
    free = {(x, y) for y in range(9) for x in range(12) if C[y][x] in (0, 4)}; q = [(5, 8)]; seen = set(q)
    while q:
        x, y = q.pop()
        for a in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if a in free and a not in seen: seen.add(a); q.append(a)
    assert seen == free, (n, free - seen); assert all((c['x'], c['y']) in free for c in m['npcs'])
    s = (json.dumps(m, ensure_ascii=False, indent=1) if raw[1] in '\r\n' else json.dumps(m, ensure_ascii=False, separators=(',', ':') if '":"' in raw[:40] else None)); s = s.replace('\n', '\r\n') if '\r\n' in raw.strip() else s
    open(p, 'w', encoding='utf8', newline='').write(s + raw[len(raw.rstrip()):]); print(n, 'furnished')
