#!/usr/bin/env python3
"""Kilumen V2: put floor-standing furniture on the first floor row IN FRONT of the skirting board (V1 stood it inside the wall row).
Moves whole objects one row down (sideways along the wall when that square is taken), with their collision and inspect spots.
A move is only made when every square a player could reach before stays reachable, and no person, item, sign, door or stand square is covered.
Usage: python3 tools/v2_look/place_furniture.py [--write]   (idempotent: a second run finds nothing to move)"""
import collections, glob, json, os, re, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); W = ROOT + '/art/world/overworld/'; WRITE = '--write' in sys.argv
T = {}
for f in ('tileset', 'tileset_ix2', 'tileset_hallanim', 'tileset_hallart', 'tileset_arena'):
    for t in json.load(open(W + f + '.json', encoding='utf8')).get('tiles', []): T.setdefault(t['id'], t['name'])
F = json.load(open(W + 'v2/furniture.json')); WALK = {0, 4, 7, 9}
def part(n): m = re.match(r'(.*)_(\d+)_(\d+)$', n or ''); return (m[1], int(m[2]), int(m[3])) if m and m[1] in F else (n, 0, 0)
moved = left = 0; notes = []
for path in sorted(glob.glob(W + 'maps/*.json')):
    raw = open(path, encoding='utf8').read(); j = json.loads(raw); L = j.get('layers')
    if not L or 'decoration' not in L or 'collision' not in L: continue
    G, D, O, C = L['ground'], L['decoration'], L['overlay'], L['collision']; w, h = j['width'], j['height']; n = lambda l, x, y: T.get(l[y][x], '') if 0 <= x < w and 0 <= y < h else ''
    face = lambda x, y: 'wall' in n(G, x, y) and 'cavewall' not in n(G, x, y); objs = collections.OrderedDict()
    for l in (D, O):
        for y in range(h):
            for x in range(w):
                b, r, c = part(n(l, x, y))
                if b in F and not F[b].get('flat') and not F[b].get('hang'): objs.setdefault((b, x - c, y - r), []).append((l is O, x, y))
    todo = [(k, v) for k, v in objs.items() if all(face(x, y) and not face(x, y + 1) and n(G, x, y + 1) for _, x, y in v if y == max(q[2] for q in v))]
    if not todo: continue
    def reach(C, starts):
        seen = set(starts); q = list(starts)
        while q:
            x, y = q.pop()
            for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= a < w and 0 <= b < h and (a, b) not in seen and C[b][a] in WALK: seen.add((a, b)); q.append((a, b))
        return seen
    spots = j.get('interact_spots') or []; people = {(p['x'], p['y']) for p in j.get('npcs', [])}; doors = {(p['x'], p['y']) for p in j.get('warps', [])}
    doors |= {tuple(e[k] for k in 'xy') for e in j.get('exits', []) if isinstance(e, dict) and 'x' in e and 'y' in e}
    keep = people | doors | {(p['x'], p['y']) for k in ('items', 'signs') for p in j.get(k, [])}; start = [p for p in doors if C[p[1]][p[0]] in WALK]; changed = False
    for (b, ox, oy), cells in todo:
        base = max(y for _, _, y in cells); own = [s for s in spots if (s['x'], s['y']) in {(x, y) for _, x, y in cells}]; before = reach(C, start); best = None
        for dx in sorted(range(-w, w), key=abs):
            if dx and abs(dx) > 4: break
            new = [(o, x + dx, y + 1) for o, x, y in cells]; feet = [(x, y) for _, x, y in new if y == base + 1]; old = {(o, x, y) for o, x, y in cells}
            if not all(0 <= x < w and y < h for _, x, y in new): continue
            if any((O if o else D)[y][x] and (o, x, y) not in old for o, x, y in new): continue
            if any(D[y][x] or face(x, y) or not face(x, y - 1) or C[y][x] not in (0,) or (x, y) in keep for x, y in feet): continue
            if dx and any(re.search('window|door|lift|stairs|poster|panel|banner', n(D, x, y)) or n(D, x, y) and (False, x, y) not in old for _, x, y in new if face(x, y)): continue
            stands = {tuple(s['stand']) for s in spots if s.get('stand') and s not in own}
            if any(f in stands for f in feet) or any(abs(x - a) + abs(y - b2) == 1 for x, y in feet for a, b2 in doors): continue
            C2 = [r[:] for r in C]
            for x, y in feet: C2[y][x] = 1
            after = reach(C2, start)
            if start and before - after - set(feet): continue
            if any((s['stand'][0] + dx, s['stand'][1] + 1) not in after or (s['stand'][0] + dx, s['stand'][1] + 1) in keep for s in own if s.get('stand')): continue
            best = (dx, new, feet, C2); break
        if not best: left += 1; notes.append(f"{j['name']}: {b} at {ox},{base} stays"); continue
        dx, new, feet, C2 = best; ids = [(o, x, y, (O if o else D)[y][x]) for o, x, y in cells]
        for o, x, y, _ in ids: (O if o else D)[y][x] = 0
        for o, x, y, i in ids: (O if o else D)[y + 1][x + dx] = i
        for r in range(h): C[r][:] = C2[r]
        for s in own:
            s['x'] += dx; s['y'] += 1
            if s.get('stand'): s['stand'] = [s['stand'][0] + dx, s['stand'][1] + 1]
        moved += 1; changed = True
    if changed and WRITE:
        ind = re.match(r'\{\n( *)"', raw); js = json.dumps(j, ensure_ascii=False, indent=len(ind[1]) if ind else None, separators=None if ', "' in raw[:3000] or ind else (',', ':'))
        if ind and re.search(r'\[\d+, ?\d+', raw): js = re.sub(r'\[\s+(-?\d+(?:,\s+-?\d+)*)\s+\]', lambda m: '[' + re.sub(r'\s+', '' if re.search(r'\[\d+,\d', raw) else ' ', m[1]) + ']', js)
        open(path, 'w', encoding='utf8', newline='\n').write(js + ('\n' if raw.endswith('\n') else ''))
print('moved', moved, 'left', left); print('\n'.join(notes))
