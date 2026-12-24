// Kilumen V2 look: colour ramps (pure). The tile art uses one exact 64-colour palette, so ground can be re-coloured by exact
// swaps. Rules (vault 02 Color Palette & Value Hierarchy): walkable ground sits in a tight, calm value band so people, doors
// and creatures pop; light steps lean warm (yellow), dark steps lean cool (blue-green / violet); nothing is pure black/white.
// Each class: `day` = exact swaps; `base` + `k` = in dawn/dusk/night the graded colours are pulled towards the graded base by k,
// which keeps the same calm contrast under every time-of-day grade.
const hx = (s) => parseInt(s, 16);
const M = (o) => new Map(Object.entries(o).map(([k, v]) => [hx(k), hx(v)]));

const GRASS = { '52983a': '6fa551', '78ba48': '7cb058', 'a6d460': '94bf66', '367634': '62994f', '38683e': '578c4e', '54864e': '689e55', '24522e': '457848', '244e34': '41724a', '18382c': '366348', 'f8eabe': 'e6e0a8' };
const DARKG = { '367634': '4e8752', '54864e': '588f57', '38683e': '477d4d', '24522e': '3f7149', '244e34': '3b6b49', '52983a': '5d9757', '78ba48': '6fa45c', '18382c': '315c46', 'a6d460': '86b566' };
const PATH = { 'ccc6c2': 'd0c19c', 'ccaa6e': 'c5ad7e', 'e8ce92': 'd8c594', 'deb478': 'cbb282', 'ba8856': 'b0966b', '87604d': 'a18763', 'ecdec4': 'decfa6', 'daa2ba': 'ccb491', 'a8a0a4': 'b7a886', 'f8eabe': 'e4d8b0', '6a442e': '846b50' };
const TRAIL = { 'ba8856': 'c0a06c', '92623e': 'ab8a5d', '87604d': 'a5855c', 'ccaa6e': 'ccb07c', 'deb478': 'd5ba85', '827a84': 'ab9a7c', '6a442e': '8f7150', 'a8a0a4': 'bcab87', 'c46e2e': 'b48f5e' };
const SAND = { 'e8ce92': 'e0cb9a', 'ecdec4': 'e6d4a8', 'deb478': 'd6bd8a', 'f8eabe': 'ebdcb4', 'ccaa6e': 'cdb383', 'fcf6e8': 'efe3c2', 'ba8856': 'c0a477' };
const MUD = { '6a442e': '7b6150', '462c22': '69524a', '2c2320': '574745', '54444e': '6b5a5a', '92623e': '886b54', '87604d': '826852', '2c1a12': '523f3e', '6a3019': '775947', '3e3a48': '5b5058', '5e5866': '70646a' };
const SNOW = { 'fafcff': 'f1f3f6', 'f0f5fc': 'e6ebf4', 'e4edf9': 'dbe3f0', 'd6e4f4': 'cbd7e9', 'ffffff': 'f7f5f2' };
const CAVE = { '5e5866': '6b6474', '3e3a48': '575063', '827a84': '7d7583', '54444e': '605566', '29252b': '484255', '342842': '4a4159', 'a8a0a4': '918993', '2c2320': '474051' };
const TALL = { '18382c': '2f6448', '24522e': '37744a', '244e34': '356f4a', '367634': '478e50', '38683e': '427f4d', '54864e': '589a57', '52983a': '5ca556', '78ba48': '80c063', 'a6d460': 'aad97c' };

// Cindervale: warm ash underfoot, the moss flecks of the mud tiles become scorched leaf litter close to the ground colour
const LITTER = { '367634': '86604e', '54864e': '916852', '38683e': '7f5b4e', '24522e': '75544b', '244e34': '71514a', '52983a': '9a6f54', '78ba48': 'a67a58', '18382c': '674a47', 'a6d460': 'b58a62' };
const ASH = { '6a442e': '7e6660', '462c22': '71595a', '2c2320': '624d52', '54444e': '735f64', '92623e': '8b7064', '87604d': '876c63', '2c1a12': '5f4a50', '6a3019': '7a5e58', '3e3a48': '675660', '5e5866': '776870' };

// open water after the deep remap (water_depth.js): a clear mid blue-green field, ripples one quiet step away from it
const WATER = { '2c64a8': '3f83b3', '30488c': '3a7bad', '1e4078': '3573a6', '4a70ba': '4f94bd', '7ac2e8': '6eb2cf', 'ccc6c2': 'c3d3d6' };

export const CLASSES = {
  water: { day: M({ ...WATER, 'ccc6c2': '83bbd4' }), base: hx('2c64a8'), k: 0.36, mute: 0.3 },
  // still water under a roof, and the bog: the same slow picture in their own colours (`own` = graded from these, not from the blue)
  cavesea: { own: true, day: M({ '2c64a8': '345c8c', '30488c': '305685', '1e4078': '2b4f7d', '4a70ba': '3f6997', '7ac2e8': '5580a8' }), base: hx('2c64a8'), k: 1 },
  bogsea: { own: true, day: M({ '2c64a8': '2f4c48', '30488c': '2b4644', '1e4078': '27403f', '4a70ba': '385751', '7ac2e8': '4b6c60' }), base: hx('2c64a8'), k: 1 },
  grass: { day: M({ ...WATER, ...GRASS }), base: hx('52983a'), k: 0.5 },
  darkgrass: { day: M({ ...WATER, ...DARKG }), base: hx('367634'), k: 0.55 },
  path: { day: M({ ...WATER, ...GRASS, ...PATH }), base: hx('ccaa6e'), k: 0.55, mix: true },
  darkpath: { day: M({ ...WATER, ...DARKG, ...PATH }), base: hx('ccaa6e'), k: 0.55, mix: true },
  trail: { day: M({ ...WATER, ...GRASS, ...TRAIL }), base: hx('ba8856'), k: 0.55, mix: true },
  darktrail: { day: M({ ...WATER, ...DARKG, ...TRAIL }), base: hx('ba8856'), k: 0.55, mix: true },
  sand: { day: M({ ...WATER, ...GRASS, ...SAND }), base: hx('e8ce92'), k: 0.6, mix: true },
  mud: { day: M({ ...WATER, ...DARKG, ...MUD }), base: hx('6a442e'), k: 0.6, mix: true, mute: 0.45 },
  ash: { own: true, day: M({ ...WATER, ...LITTER, ...ASH }), base: hx('6a442e'), k: 0.5, mute: 0.35 },
  ashpath: { own: true, day: M({ ...WATER, ...LITTER, ...PATH, '462c22': '71595a', '2c2320': '624d52', '54444e': '735f64' }), base: hx('ccaa6e'), k: 0.55, mix: true },
  snow: { day: M({ ...WATER, ...GRASS, ...SNOW }), base: hx('f0f5fc'), k: 0.42, mix: true },
  cave: { day: M(CAVE), base: hx('5e5866'), k: 0.7 },
  tall: { day: M(TALL), base: hx('367634'), k: 0.75 },
};
const BLUES = new Set(['2c64a8', '30488c', '1e4078', '4a70ba', '7ac2e8'].map(hx));
const GREENS = new Set(Object.keys(GRASS).filter((k) => k !== 'f8eabe').map(hx));

/** Ramp class of a tile by its tileset name, or null (tile keeps its own colours). */
export function rampClass(name = '') {
  if (/^(tall_grass)/.test(name)) return 'tall';
  if (/^(i_)?floor_|^x_(platform|station)_floor/.test(name)) return 'floor';
  if (/^i?_?i?wall_(face|upper|top)|^i_wall_/.test(name)) return 'wall';
  if (/^cave_\d/.test(name)) return 'cave';
  if (/^cave_water/.test(name)) return 'cavewater';
  if (/^x_bog/.test(name)) return 'bog';
  const n = name.replace(/^(x_|xs_)/, ''), dark = />?grass_dark/.test(n);
  if (/^grass_dark_\d/.test(n)) return 'darkgrass';
  if (/^(grass|thaw_grass)(_|$)/.test(n)) return 'grass';
  if (/^path(>|_)/.test(n)) return dark ? 'darkpath' : 'path';
  if (/^trail(>|_)/.test(n)) return dark ? 'darktrail' : 'trail';
  if (/^sand(>|_)/.test(n)) return 'sand';
  if (/^(mud|moss)(>|_)/.test(n)) return 'mud';
  if (/^(snow|snowline)(>|_)/.test(n)) return 'snow';
  if (/^(water|x_water|x_sea)(_\d+)?$/.test(name)) return 'water';
  if (/^water>snow/.test(n)) return 'snow';
  if (/^water>path/.test(n)) return 'path';
  if (/^water>trail/.test(n)) return 'trail';
  if (/^water>sand/.test(n)) return 'sand';
  if (/^water>grass/.test(n)) return 'grass';
  return null;
}

/** The same class in a region with its own ground (pure). */
export const regionClass = (map = '', cls) => (cls && /cindervale/.test(map) ? { mud: 'ash', path: 'ashpath' }[cls] || cls : cls);

const mixc = (a, b, k) => { // b + (a - b) * k per channel
  const f = (s) => { const x = (a >> s) & 255, y = (b >> s) & 255; return Math.max(0, Math.min(255, Math.round(y + (x - y) * k))); };
  return (f(16) << 16) | (f(8) << 8) | f(0);
};

/** One colour (int) of class `cls` under `grade` (null / identity = day). */
export function rampColour(cls, key, grade = null) {
  const C = CLASSES[cls]; if (!C) return key;
  if (!grade || grade.identity) return C.day.get(key) ?? key;
  const g = grade.map.get(key); if (g === undefined) return key;
  if (!C.day.has(key)) return g;
  const base = BLUES.has(key) ? hx('2c64a8') : C.mix && GREENS.has(key) ? hx('52983a') : C.base;
  const c = mixc(g, grade.map.get(base) ?? g, C.k); if (!C.mute) return c;
  const L = Math.round(0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255)); return mixc((L << 16) | (L << 8) | L, c, C.mute); // a dark sea is a quiet sea
}

/** Rooms: floors keep 45% and walls 75% of their own contrast around the tile's mean, slightly greyed, so furniture and people lead. */
export const CALM = { floor: 0.45, wall: 0.75 };
export function calmPixels(a, k, grade, lut) {
  let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3]) { r += a[i]; g += a[i + 1]; b += a[i + 2]; n++; }
  if (!n) return a; const m = [r / n, g / n, b / n], graded = grade && !grade.identity && lut, sat = Math.max(...m) - Math.min(...m) > 80 ? 0.45 : 0.95; // loud carpets calm down most
  for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue;
    const c = [0, 1, 2].map((j) => m[j] + (a[i + j] - m[j]) * k), L = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], o = c.map((v) => Math.round(L + (v - L) * sat));
    if (graded) { const q = lut((o[0] << 16) | (o[1] << 8) | o[2]); o[0] = q >> 16; o[1] = (q >> 8) & 255; o[2] = q & 255; }
    a[i] = o[0]; a[i + 1] = o[1]; a[i + 2] = o[2]; }
  return a;
}

/** Recolour RGBA data in place. Pixels off the palette are graded by `lut(r, g, b)` when given. */
/** Dark pools: ripples and weed keep `k` of their distance to the pool's own colour, so the surface lies still behind people. */
const POOL = { cavewater: { base: [52, 92, 142], k: 0.42, is: (r, g, b) => b > r + 14 || Math.min(r, g, b) > 150 }, bog: { base: [44, 72, 70], k: 0.45, is: (r, g, b) => r <= g + 6 || b > g } };
export function poolPixels(a, cls, grade, lut) {
  const p = POOL[cls], graded = grade && !grade.identity && lut;
  for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; let o = [a[i], a[i + 1], a[i + 2]];
    if (p.is(...o)) o = o.map((v, j) => Math.round(p.base[j] + (v - p.base[j]) * p.k));
    if (graded) { const q = lut((o[0] << 16) | (o[1] << 8) | o[2]); o = [q >> 16, (q >> 8) & 255, q & 255]; }
    a[i] = o[0]; a[i + 1] = o[1]; a[i + 2] = o[2]; }
  return a;
}
export function rampPixels(a, cls, grade, lut = null) {
  if (POOL[cls]) return poolPixels(a, cls, grade, lut);
  if (CALM[cls] !== undefined) return calmPixels(a, CALM[cls], grade, lut);
  const memo = new Map(), graded = grade && !grade.identity, C = CLASSES[cls]; // no class = the tile's own colours, only graded
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3]) continue;
    const k = (a[i] << 16) | (a[i + 1] << 8) | a[i + 2];
    let o = memo.get(k);
    if (o === undefined) { o = graded && lut && (!C || C.own || !grade.map.has(k)) ? lut(C?.day.get(k) ?? k) : rampColour(cls, k, grade); memo.set(k, o); }
    a[i] = o >> 16; a[i + 1] = (o >> 8) & 255; a[i + 2] = o & 255;
  }
  return a;
}
