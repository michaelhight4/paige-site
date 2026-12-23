#!/usr/bin/env python3
"""Kilumen V2: remove the shadows painted into V1's 1x prop sheets (flat ovals, checkered fringes). V2 throws one real sun shadow per
object, so the painted one doubled it. Only dark see-through pixels go; solid art is never touched. Safe to run again.
Usage: python tools/v2_look/strip_baked_shadows.py [--write]"""
import glob, os, sys
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld')
for p in sorted(glob.glob(D + '/tiles_1x/*.png') + glob.glob(D + '/tiles_extra/1x/*.png')):
    if os.path.basename(p) in ('sports.png',): continue  # court lines
    im = Image.open(p)
    if im.mode != 'RGBA': continue
    a = np.array(im); m = (a[..., 3] > 0) & (a[..., 3] <= 100) & (a[..., :3].max(-1) < 112)
    if not m.any(): continue
    print(os.path.basename(p), int(m.sum())); a[m] = 0
    if '--write' in sys.argv: Image.fromarray(a, 'RGBA').save(p, optimize=True)
