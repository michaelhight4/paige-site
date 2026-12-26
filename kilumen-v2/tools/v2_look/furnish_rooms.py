#!/usr/bin/env python3
"""Kilumen V2: rooms that were one half-empty layout copied around get a purpose of their own, from the existing furniture kit.
 - Galleria floors 1-4: care goods, battle gear, sports, and a home floor with a show bedroom and lounge. - Arena lobby: waiting corner, trophies.
 - Frostspire / Saltmere offices, RT outpost, Heritage Lodge: a visitors' corner each (sea things, field kit, fireplace).
 - Lighthouse 1F and First Lab Spire 1F: only the front room; the ghost maze and its walkthrough squares stay empty.
Whole squares only. People, signs, read-from squares, doors, mats and lifts keep free access; every free square stays reachable (checked). Safe to run again.
Usage: python tools/v2_look/furnish_rooms.py [--write]"""
import json, os, re, sys
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/'); TS = json.load(open(W + 'tileset.json', encoding='utf8'))['tiles']; ID = {t['name']: t['id'] for t in TS}; NAME = {i: n for n, i in ID.items()}
PARTS = {}
for n in ID:
    q = re.match(r'(.*)_(\d+)_(\d+)$', n)
    if q: PARTS.setdefault(q[1], []).append((int(q[2]), int(q[3]), ID[n]))
RUG = lambda c, x, y, w, h: ('rug', c, x, y, w, h)
# (x, y, piece): x,y = left square of the FLOOR row the piece stands on (a tall piece reaches up over the wall or the square behind)
GAL = [('clear', (1, 7)), ('clear', (1, 8)), (9, 3, 'i_counter_marble_l'), (11, 3, 'i_counter_marble_r')]
ROOMS = {
 'aurelith_galleria_1f_int': GAL + [(5, 3, 'i_newsletter_rack'), (8, 3, 'i_salt_jars'), (4, 1, 'i_poster_care'), (0, 3, 'i_plant_fern'), (13, 3, 'i_plant_fern'), (1, 8, 'i_crystal_display'), (12, 8, 'i_crystal_display'), (3, 8, 'i_crystal_crate'), (12, 6, 'i_plant_flower'), RUG('violet', 5, 7, 3, 2)],
 'aurelith_galleria_2f_int': GAL + [(5, 3, 'i_tool_rack'), (8, 3, 'i_locker'), (4, 1, 'i_poster_safety'), (0, 3, 'i_plant_fern'), (13, 3, 'i_plant_fern'), (0, 8, 'i_crystal_crate'), (1, 8, 'i_barrel'), (0, 7, 'i_barrel'), (11, 8, 'i_crates'), (13, 8, 'i_crystal_crate'), (13, 6, 'i_plant_palm'), RUG('teal', 6, 7, 3, 2)],
 'aurelith_galleria_3f_int': GAL + [(5, 3, 'i_fishing_rods'), (8, 3, 'i_tool_rack'), (4, 1, 'i_poster_trail'), (0, 3, 'i_plant_fern'), (13, 3, 'i_plant_fern'), (0, 8, 'i_net'), (1, 8, 'home_luggage'), (0, 6, 'i_telescope'), (11, 8, 'i_bench'), (13, 6, 'i_plant_palm'), RUG('red', 6, 7, 3, 2)],
 'aurelith_galleria_4f_int': GAL + [('clear', (5, 6)), ('clear', (6, 6)), ('clear', (8, 6)), ('clear', (9, 6)), (5, 3, 'i_cupboard_aurelith'), (8, 3, 'i_dresser_aurelith'), (0, 3, 'i_plant_fern'), (13, 3, 'i_plant_fern'), (0, 8, 'i_bed_aurelith'), (1, 8, 'i_dresser_aurelith'), (0, 5, 'i_plant_palm'),
    RUG('violet', 9, 7, 3, 2), (9, 6, 'i_sofa_aurelith'), (12, 6, 'i_plant_flower'), (12, 8, 'i_tv_flat'), (4, 6, 'i_table_aurelith'), (4, 7, 'i_chair_aurelith'), (5, 7, 'i_chair_aurelith'), (13, 8, 'i_radio')],
 'aurelith_arena': [(2, 3, 'i_plant_fern'), (6, 3, 'i_crystal_display'), (11, 3, 'i_crystal_display'), (13, 3, 'i_newsletter_rack'), (0, 8, 'i_plant_palm'), (17, 8, 'i_plant_palm'), (13, 7, 'i_bench'), (5, 7, 'i_plant_flower'), (12, 7, 'i_plant_flower')],
 'frostspire_office_int': [(2, 3, 'cooler'), (0, 3, 'i_plant_fern'), (0, 7, 'i_sofa_revival'), (2, 7, 'i_table_small_revival'), (11, 7, 'i_plant_frost_coral'), (11, 3, 'i_suggestion_box'), RUG('teal', 4, 6, 3, 2)],
 'saltmere_office_int': [(2, 3, 'i_salt_jars'), (0, 3, 'i_plant_coral'), (0, 7, 'i_sofa_salt'), (2, 7, 'i_table_small_salt'), (11, 7, 'i_anchor'), (11, 3, 'i_ship_wheel'), RUG('teal', 4, 6, 3, 2)],
 'rt_outpost_int': [(2, 3, 'i_tool_rack'), (0, 3, 'i_locker'), (0, 7, 'i_crates'), (2, 7, 'i_crystal_crate'), (11, 7, 'i_barrel'), (11, 3, 'i_suggestion_box'), (9, 7, 'i_bench'), RUG('sand', 4, 6, 3, 2)],
 'r9_lodge_int': [(6, 3, 'i_fireplace'), (0, 3, 'i_plant_fern'), (11, 3, 'i_globe'), (0, 7, 'i_sofa_cinder'), (2, 7, 'i_table_small_cinder'), (11, 7, 'i_lantern_stand'), (9, 7, 'i_log_stool'), RUG('red', 4, 6, 3, 2)],
 'lanternport_lighthouse_int': [(13, 7, 'i_lantern_stand'), (14, 7, 'i_cupboard_lantern'), (15, 7, 'i_shelf_lantern'), (16, 7, 'i_globe'), (17, 7, 'i_telescope'), (18, 7, 'i_bookcase_lantern'), (21, 7, 'i_lantern_stand'), (1, 9, 'i_net'), (2, 9, 'i_barrel'), (3, 9, 'i_anchor'), (14, 9, 'i_table_lantern'), (13, 9, 'i_chair_lantern'), (18, 9, 'i_crates'), (20, 9, 'i_barrel'), (21, 9, 'i_ship_wheel')],
 'fin_lab1_now_f1': [(13, 7, 'i_crates'), (15, 7, 'i_crystal_crate'), (16, 7, 'i_lab_desk'), (19, 7, 'i_server_rack'), (20, 7, 'i_server_rack'), (21, 7, 'i_plant_fern'), (1, 9, 'i_crystal_crate'), (2, 9, 'i_crates'), (18, 9, 'i_lab_desk'), (21, 9, 'i_barrel')],
 'fin_past_lab1_f1': [(14, 7, 'i_specimen_tank'), (15, 7, 'i_specimen_tank'), (16, 7, 'i_lab_desk'), (18, 7, 'i_lab_machine'), (19, 7, 'i_server_rack'), (20, 7, 'i_server_rack'), (21, 7, 'i_plant_fern'), (1, 9, 'i_plant_fern'), (2, 9, 'i_bench'), (18, 9, 'i_lab_desk'), (20, 9, 'pc'), (21, 9, 'i_plant_fern')],
}
def points(o):
    if isinstance(o, dict):
        if isinstance(o.get('x'), int) and isinstance(o.get('y'), int): yield o['x'], o['y']
        for k, v in o.items():
            if k in ('stand', 'sight_cells') and v: yield from ([tuple(v)] if isinstance(v[0], int) else map(tuple, v))
            elif k != 'layers': yield from points(v)
    elif isinstance(o, list):
        for v in o: yield from points(v)
def flood(C, s, h, w):
    seen = {s}; q = [s]
    while q:
        x, y = q.pop()
        for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= a < w and 0 <= b < h and C[b][a] in (0, 4) and (a, b) not in seen: seen.add((a, b)); q.append((a, b))
    return seen
for n, items in ROOMS.items():
    p = W + f'maps/{n}.json'; raw = open(p, encoding='utf8', newline='').read(); m = json.loads(raw)
    if m.get('v2_furnished'): print(n, 'is furnished'); continue
    L = m['layers']; D, C = L['decoration'], L['collision']; w, h = m['width'], m['height']; busy = set(points(m)); busy |= {(s['x'], s['y'] + 1) for s in m['signs'] if s.get('read_from') == 'down'}; busy |= {(q['x'], q['y'] - 1) for q in m['warps'] if q['y'] == h - 1}; new = set()
    start = next((q['x'], q['y']) for q in m['warps'] if q['y'] == h - 1); had = flood(C, start, h, w); freed = set()
    for it in items:
        if it[0] == 'clear': x, y = it[1]; D[y][x] = 0; C[y][x] = 0; freed.add((x, y)); continue
        if it[0] == 'rug':
            _, c, x, y, rw, rh = it
            for j in range(rh):
                for i in range(rw):
                    if not D[y + j][x + i]: D[y + j][x + i] = ID[f'i_rug_{c}_{0 if j == 0 else 2 if j == rh - 1 else 1}_{0 if i == 0 else 2 if i == rw - 1 else 1}']
            continue
        x, y, t = it; cells = [(0, 0, ID[t])] if t in ID else PARTS[t]; H = max(c[0] for c in cells) + 1
        for r, c, i in cells:
            a, b = x + c, y - (H - 1 - r); wall = b < 3 or (n.endswith(('_f1', 'lighthouse_int')) and b < 7)
            assert D[b][a] == 0 or NAME.get(D[b][a], '').startswith('i_rug'), (n, t, a, b, NAME.get(D[b][a]))
            assert wall or (a, b) not in busy, (n, t, 'on a used square', a, b)
            D[b][a] = i
            if not wall: C[b][a] = 1; new.add((a, b))
    got = flood(C, start, h, w); assert got == (had | freed) - new, (n, 'cut off', sorted((had | freed) - new - got)); m['v2_furnished'] = 1
    s = json.dumps(m, ensure_ascii=False, indent=1) if raw[1] in '\r\n' else json.dumps(m, ensure_ascii=False, separators=(',', ':')) if '":"' in raw[:40] else json.dumps(m, ensure_ascii=False)
    if '\r\n' in raw.strip(): s = s.replace('\n', '\r\n')
    s += raw[len(raw.rstrip()):]; print(n, len(new), 'squares furnished')
    if '--write' in sys.argv: open(p, 'w', encoding='utf8', newline='').write(s)
