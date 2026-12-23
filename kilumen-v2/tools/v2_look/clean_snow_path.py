#!/usr/bin/env python3
"""Kilumen V2: V1's slicing left navy slivers along both edges of the snow path; they become packed snow. Then run sync_webp.py."""
import json, os
import numpy as np
from PIL import Image
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/'); p = W + 'tiles_1x/wellspire_polish.png'
a = np.array(Image.open(p).convert('RGBA')); n = 0
for t in json.load(open(W + 'tileset_arena.json', encoding='utf8'))['tiles']:
    if not t['name'].startswith('ws_path_snow'): continue
    c = a.shape[1] // 64; X, Y = t['index'] % c * 64, t['index'] // c * 64; q = a[Y:Y + 64, X:X + 64].astype(int); k = (q[..., 3] > 0) & (q[..., :3].max(-1) < 92) & (q[..., 2] > q[..., 0] + 3); n += int(k.sum()); a[Y:Y + 64, X:X + 64][k] = (0xcb, 0xd7, 0xe9, 255)
if n: Image.fromarray(a, 'RGBA').save(p, optimize=True)
print(n, 'pixels')
