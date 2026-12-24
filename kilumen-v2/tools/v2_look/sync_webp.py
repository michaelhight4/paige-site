#!/usr/bin/env python3
"""Kilumen V2: the game loads the lossless .webp twin of a 1x tile sheet when there is one. Run this after changing any sheet .png.
Rebuilds only twins that differ and checks every pixel. Usage: python tools/v2_look/sync_webp.py [--check]"""
import glob, hashlib, json, os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld')
def px(p): a = np.array(Image.open(p).convert('RGBA')); a[a[..., 3] == 0] = 0; return a
def one(w):
    p = w[:-5] + '.png'
    if not os.path.exists(p): return None
    a = px(p); b = px(w)
    if a.shape == b.shape and (a == b).all(): return None
    if '--check' not in sys.argv:
        Image.fromarray(a, 'RGBA').save(w, lossless=True, quality=60, method=4); assert (px(w) == a).all(), w
    return os.path.relpath(w, D)
with ThreadPoolExecutor(4) as ex: bad = [r for r in ex.map(one, glob.glob(D + '/tiles_1x/*.webp') + glob.glob(D + '/tiles_extra/1x/*.webp')) if r]
if '--check' not in sys.argv:
    T = sorted(w[:-5] + '.png' for w in glob.glob(D + '/tiles_1x/*.webp') + glob.glob(D + '/tiles_extra/1x/*.webp') if os.path.exists(w[:-5] + '.png'))
    json.dump({os.path.relpath(p, D).replace(os.sep, '/'): hashlib.sha1(open(p, 'rb').read()).hexdigest() for p in T}, open(D + '/v2/webp_sync.json', 'w', newline='\n'), indent=0)
print(len(bad), 'twins', 'stale' if '--check' in sys.argv else 'rebuilt', *bad); sys.exit(bool(bad) and '--check' in sys.argv)
