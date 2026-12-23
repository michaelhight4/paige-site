#!/usr/bin/env python3
"""Kilumen V2: the Revival Tech tower had a hard checkered glow painted over its roof and windows. The patch is rebuilt from the facade's own
bays (62 px apart) and a clean crystal from the V2 kit stands on the roof. Safe to run again. Usage: python tools/v2_look/clean_hq_roof.py"""
import json, os
from PIL import Image
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art/world/overworld/'); T = {t['name']: t for t in json.load(open(W + 'tileset.json'))['tiles']}
box = lambda t: (t['index'] % 16 * 64, t['index'] // 16 * 64, t['index'] % 16 * 64 + 64, t['index'] // 16 * 64 + 64)
sheet = Image.open(W + T['x_city_rthq_0_3']['sheet']).convert('RGBA'); f = Image.new('RGBA', (512, 128)); cells = [(r, c, box(T[f'x_city_rthq_{r}_{c}'])) for r in (0, 1) for c in range(8)]
for r, c, b in cells: f.paste(sheet.crop(b), (c * 64, r * 64))
x0, x1 = 190, 322; roof = f.crop((x0 - 186, 0, x1 - 186, 64)); bays = f.crop((x0 - 124, 64, x0 - 124 + 62, 118)); f.paste(roof, (x0, 0)); [f.paste(bays, (x0 + 62 * i, 64)) for i in (0, 1)]; f.paste(bays.crop((0, 0, x1 - x0 - 124, 54)), (x0 + 124, 64))
k = json.load(open(W + 'v2/furniture.json'))['crystal']; c = Image.open(W + 'v2/furniture.png').crop((k['x'], k['y'], k['x'] + k['w'], k['y'] + k['h'])); f.alpha_composite(c, (256 - k['w'] // 2, max(0, 66 - k['h'])))
for r, q, b in cells: sheet.paste(f.crop((q * 64, r * 64, q * 64 + 64, r * 64 + 64)), b[:2])
sheet.save(W + T['x_city_rthq_0_3']['sheet'], optimize=True)
