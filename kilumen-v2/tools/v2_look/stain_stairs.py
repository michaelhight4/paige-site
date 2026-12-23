#!/usr/bin/env python3
"""Kilumen V2: the house stairs were raw orange. Same picture, stained like the rest of the room's wood. Usage: python tools/v2_look/stain_stairs.py"""
import json, os
import numpy as np
from PIL import Image
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/')
MAP = {'d46616': 'a8743f', '9f4013': '7d5030', '561c0e': '50323a', 'fcd668': 'd8b27a', '6a3019': '5e3c30', '462c22': '43303c', '2c1a12': '2f2234'}
h = lambda s: [int(s[i:i + 2], 16) for i in (0, 2, 4)]
for q in ('', '_v2', '_v3'):
    p = W + f'tiles_1x/interior{q}.png'; im = Image.open(p).convert('RGBA'); a = np.array(im)
    for t in json.load(open(W + 'tileset.json'))['tiles']:
        if not t['name'].startswith(('stairs_up', 'stairs_down')) or not t['sheet'].endswith('/interior.png'): continue
        x, y = t['index'] % 16 * 64, t['index'] // 16 * 64; c = a[y:y + 64, x:x + 64]
        for k, v in MAP.items(): c[(c[..., :3] == h(k)).all(-1), :3] = h(v)
    Image.fromarray(a, 'RGBA').save(p, optimize=True)
