#!/usr/bin/env python3
"""Kilumen V2: Wellspire Switchbacks was painted with 264 one-off picture slices (ws_*), so none of the V2 path, tall grass or snow rules
reached it. Its lower half is the same trail as Frostspire Pass, so the regular tile of the same square there replaces the slice; tall grass
becomes the regular snow kind. Pictures only: collision, encounters, exits and people are not touched. Runs once; safe to run again."""
import json, os
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/'); J = lambda p: json.load(open(W + p, encoding='utf8'))
name = {t['id']: t['name'] for f in ('tileset_arena.json', 'tileset.json') for t in J(f)['tiles']}; ident = {n: i for i, n in name.items()}
p = W + 'maps/r9_switchbacks.json'; m = J('maps/r9_switchbacks.json'); ref = J('maps/frostspire_pass.json'); n = 0; odd = []
TALL = {'ws_grass_front_': 'x_tall_snow_front_1111_v0', 'ws_grass_tips_': 'x_tall_snow_tips_11_v0', 'ws_grass_': 'x_tall_snow_1111_v0'}
for l in ('ground', 'decoration', 'overlay'):
    for y, row in enumerate(m['layers'][l]):
        for x, i in enumerate(row):
            q = name.get(i, '')
            if not q.startswith('ws_'): continue
            t = next((v for k, v in TALL.items() if q.startswith(k)), None) or name.get(ref['layers'][l][y][x], '')
            if q.startswith('ws_path_snow') and not t.startswith('path'): odd.append((x, y, q, t))
            row[x] = ident.get(t, 0); n += 1
print(n, 'squares', odd)
if n and not odd: open(p, 'w', encoding='utf8', newline='').write(json.dumps(m, ensure_ascii=False, indent=1).replace('\n', '\r\n') + '\r\n')
