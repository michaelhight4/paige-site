#!/usr/bin/env python3
"""Kilumen V2: ground edge tiles that disagree with their neighbours (a stray grass line across a path, a hard seam where a border is missing).
A tile `a>b_NESW_DIAG` shows b on the sides flagged 1. Every flag is compared with the real neighbour; third terrains keep the old flag.
Only the ground picture changes, never collision. Usage: python tools/v2_look/fix_edges.py [--write]"""
import collections, glob, json, os, re, sys
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/')
TS = json.load(open(W + 'tileset.json', encoding='utf8'))['tiles']; by = {t['id']: t['name'] for t in TS}; ID = {t['name']: t['id'] for t in TS}
R = re.compile(r'^(\w+)>(\w+?)_([01]{4})_([01]{4})(?:_w\d)?$'); PAIRS = {(q[1], q[2]) for q in map(R.match, ID) if q}
S4, S8 = ((0, -1), (1, 0), (0, 1), (-1, 0)), ((1, -1), (1, 1), (-1, 1), (-1, -1))
def terrain(n): q = R.match(n); return q[1] if q else re.sub(r'_\d+$', '', n)
def write(p, raw, j):  # keep the file's own layout: only the ground row numbers are touched
    a = raw.index('"ground"'); b = raw.index('[', a); d = 0
    for i in range(b, len(raw)):
        d += (raw[i] == '[') - (raw[i] == ']')
        if d == 0: break
    v = iter(str(x) for r in j['layers']['ground'] for x in r); open(p, 'w', encoding='utf8', newline='').write(raw[:b] + re.sub(r'-?\d+', lambda _: next(v), raw[b:i]) + raw[i:])
KEEP = {(q['map'], x, y) for q in json.load(open(W + '../../../data/pass2_caves.json', encoding='utf8'))['pockets'] for x0, y0, x1, y1 in q['floor'] for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)}  # tested to stay plain
tot = 0
for p in sorted(glob.glob(W + 'maps/*.json')):
    raw = open(p, encoding='utf8', newline='').read(); j = json.loads(raw); G = j['layers']['ground']; H, L = len(G), len(G[0]); N = [[by.get(v, '') for v in r] for r in G]; T = [[terrain(n) for n in r] for r in N]; out = []
    for y in range(H):
        for x in range(L):
            if (os.path.basename(p)[:-5], x, y) in KEEP: continue
            n = N[y][x]; q = R.match(n); a = T[y][x]; near = [T[y + d][x + c] if 0 <= y + d < H and 0 <= x + c < L else None for c, d in S4]; far = [T[y + d][x + c] if 0 <= y + d < H and 0 <= x + c < L else None for c, d in S8]
            if q: b, e0, d0 = q[2], q[3], q[4]
            else:
                c = [t for t in near + far if t and t != a and (a, t) in PAIRS]
                if not c or not re.search(r'_\d+$', n): continue
                b, e0, d0 = collections.Counter(c).most_common(1)[0][0], '0000', '0000'
            pick = lambda t, old: '1' if t == b else '0' if t == a else old
            e = ''.join(pick(t, o) for t, o in zip(near, e0)); d = ''.join(pick(t, o) for t, o in zip(far, d0))
            if e == e0 and (q or '1' not in e): continue  # a missing inner corner alone is hardly visible
            new = f'{a}>{b}_{e}_{d}' if '1' in e + d else f'{a}_0'
            if new not in ID: new = next((k for k in (f'{a}>{b}_{e}_{v:04b}' for v in range(15, -1, -1)) if k in ID), '')
            if new: out.append((x, y, n, new)); 
    for x, y, _, new in out: G[y][x] = ID[new]
    if out:
        tot += len(out); print(os.path.basename(p)[:-5], len(out), *[f'({x},{y}) {n} -> {m}' for x, y, n, m in out[:2]], sep='  ')
        if '--write' in sys.argv: write(p, raw, j)
print(tot, 'tiles')
