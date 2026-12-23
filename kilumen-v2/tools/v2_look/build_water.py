#!/usr/bin/env python3
"""Kilumen V2: original open water, generated from scratch (no source art). A calm field with long lazy ripples that cross and part,
256 x 256 px (4 x 4 squares) seamless in both directions, 8 frames that loop without a jump. Drawn on a 2 px grid in five colours of the
game palette, so src/look/ramps.js recolours it for every time of day like any other water. Used by src/look/sea.js.
Output: art/world/overworld/v2/water.png (8 frames side by side). Usage: python tools/v2_look/build_water.py"""
import os
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/v2/water.png')
N, F = 128, 8  # cells per side, frames
FIELD, SHADE, DEEP, LIGHT, GLINT = [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in ('2c64a8', '30488c', '1e4078', '4a70ba', '7ac2e8')]
y, x = np.mgrid[0:N, 0:N] / N * 2 * np.pi
def frame(k):
    t = k / F * 2 * np.pi
    w = .55 * np.sin(2 * x + y + .6) + .4 * np.sin(x - 2 * y + 2.1 + np.sin(t) * .35)            # slow bend of every line
    a = np.sin(6 * y + 1.5 * w + 1.1 * np.sin(2 * x + 1 + .4 * np.sin(t)) + t)
    b = np.sin(9 * y - 1.9 * w + 1.4 * np.sin(3 * x + 4 + .4 * np.cos(t)) - t + 2)
    c = np.sin(5 * x + 3 * y + 2 * w + 1.3) * np.sin(4 * x - 2 * y + w + np.sin(t) * .5)           # breaks lines into short strokes
    d = np.sin(x + y + .8) * .6 + np.sin(2 * x - y + 3 + w) * .5                                  # wide quiet patches
    im = np.zeros((N, N, 3), np.uint8); im[:] = FIELD; crest = a + b
    im[d + .35 * crest < -.72] = SHADE
    im[(crest < -1.72) & (c < .1)] = DEEP
    im[(crest > 1.62) & (c > -.05)] = LIGHT
    im[(crest > 1.86) & (c > .38)] = GLINT
    return im
os.makedirs(os.path.dirname(OUT), exist_ok=True)
sheet = Image.fromarray(np.concatenate([frame(k) for k in range(F)], 1)).resize((N * 2 * F, N * 2), Image.NEAREST)
sheet.quantize(8, dither=Image.Dither.NONE).convert('RGB').save(OUT, optimize=True); print(sheet.size, os.path.getsize(OUT))
