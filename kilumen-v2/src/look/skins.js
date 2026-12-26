// Kilumen V2 look: tile skins. Tall grass and cave rock keep their map tiles (encounters, collision, sway and walk-through shake all work
// as before) but are drawn from art/world/overworld/v2/skins.png, picked from the neighbours so a patch ends in whole tufts and a rock
// mass gets a lit rim where it meets open floor. Masters' halls get real stone walls (lit cap, coursed face), ponds calm ice, snow a soft edge. Art: tools/v2_look/build_skins.py.
const TALL = /^(tall_grass|x_tall_snow|x_tall_swamp|cave_fern)(_front|_tips)?_[01]{2,4}_v\d$/, KIND = { tall_grass: 'grass', x_tall_snow: 'snow', x_tall_swamp: 'swamp', cave_fern: 'fern' };
const HALL = /^(iwall_(top|(face|upper)_hall)|x_icehall_iwall_(top|face|upper))$/, ICE = /^(x_|xs_)ice(_\d|>)/, THAW = /^x_(thaw_grass|snowline)_/, SNOWY = /^((xs_)?snow_\d|(path|water|x_snowline)>?.*snow)/;
const HALLS = [[/^fernwick_hall/, 'moss'], [/^saltmere_hall/, 'blue'], [/^revival_hall/, 'violet'], [/^mirefen_hall/, 'teal'], [/^cindervale_hall/, 'ember'], [/^tidewater_hall/, 'sea'], [/^frostspire_hall/, 'ice'], [/_hall_int$|lighthouse|_lab1_/, 'slate']];
/** Stone of a masters' hall (pure): one of the HALLS kinds in build_skins.py, or null for every other map. */
export const hallStone = (name = '') => HALLS.find(([re]) => re.test(name))?.[1] || null;
const PIER = /^(bridge_dock|bridge_h|x_boardwalk_[hv]|x_ropebridge_[lr](_top|_bottom)?)$/, SEA = /^(x_)?(water|sea)(_\d+)?$|^(x_|xs_)?water>|^x_bog|^cave_water/;
const MORE = /^(ar_cloud|i_lava|i_rail_[hv]|bridge_dock|bridge_h|x_boardwalk_[hv]|x_ropebridge_[lr](_top|_bottom)?|fallen_log_[tmb])$/, CAVE = /^cavewall_(top|side|face)/, mod = (n, k) => ((n % k) + k) % k;

/** Skin pictures of one square (pure): [name, ...] drawn in order, or null when the tile keeps its own art. */
export function skinNames(m, byId, name, x, y) {
  const t = TALL.exec(name);
  if (t) {
    const at = (a, b) => m.inBounds(a, b) && (byId.get(m.tile('decoration', a, b))?.name || '').startsWith(t[1] + '_'), gy = t[2] === '_tips' ? y + 1 : y; // tips belong to the patch below
    const kd = t[1] === 'tall_grass' && /cindervale/.test(m.name) ? 'ember' : KIND[t[1]]; // sun-dried grass between the forges
    const e = 'mlro'[(at(x - 1, gy) ? 0 : 1) + (at(x + 1, gy) ? 0 : 2)], pos = `${mod(x, 4)}${mod(gy, 2)}`;
    return [t[2] === '_tips' ? `${kd}_tips_${e}_${pos}` : `${kd}${t[2] || '_back'}_${e}${at(x, y + 1) ? 0 : 1}_${pos}`];
  }
  const D = (a, b, re) => !m.inBounds(a, b) || re.test(byId.get(m.tile('decoration', a, b))?.name || ''), mask = (re) => (D(x, y - 1, re) ? 0 : 1) | (D(x + 1, y, re) ? 0 : 2) | (D(x, y + 1, re) ? 0 : 4) | (D(x - 1, y, re) ? 0 : 8);
  if (name === 'ar_cloud') return [`cloud_${mask(/^ar_cloud$/)}_${mod(x, 4)}${mod(y, 2)}`];
  if (name === 'i_lava') { const k = mask(/^i_lava|^cave_entrance/); return [`lava_${mod(x, 4)}${mod(y, 4)}`, ...(k ? [`lava_rim_${k}`] : [])]; }
  if (/^i_rail_[hv]$/.test(name)) return [name.slice(2)];
  if (name.startsWith('fallen_log_')) return [name.slice(7)];
  const at = (a, b) => (m.inBounds(a, b) ? byId.get(m.tile('ground', a, b))?.name || '' : null), sides = (f) => (f(x, y - 1) ? 1 : 0) | (f(x + 1, y) ? 2 : 0) | (f(x, y + 1) ? 4 : 0) | (f(x - 1, y) ? 8 : 0);
  if (PIER.test(name)) { // neighbouring deck squares join; a side over open water gets its edge
    const wet = (a, b) => { const n = at(a, b), d = m.inBounds(a, b) ? byId.get(m.tile('decoration', a, b))?.name || '' : ''; return !!n && SEA.test(n) && !/bridge|boardwalk/.test(d); }, rope = name.startsWith('x_rope'), snow = rope ? sides((a, b) => { const n = at(a, b); return !!n && b === y && SNOWY.test(n) && !wet(a, b) && !/ropebridge/.test(m.inBounds(a, b) ? byId.get(m.tile('decoration', a, b))?.name || '' : ''); }) : 0, k = sides(wet) | snow; // a bridge in the snow: timber edge, drifts creep over it on the banks
    return [`pier_${mod(x, 4)}${mod(y, 2)}`, ...(k ? [`pier_edge_${k}`] : []), ...(snow ? [`drift_${snow}`] : [])];
  }
  if (HALL.test(name)) {
    const st = hallStone(m.name); if (!st) return null; const open = (a, b) => { const n = at(a, b); return n !== null && n !== '' && !HALL.test(n); };
    if (open(x, y + 1)) return [`hall_${st}_face_${'mlro'[(open(x - 1, y) ? 1 : 0) + (open(x + 1, y) ? 2 : 0)]}_${mod(x, 4)}`];
    const k = sides(open); return [`hall_${st}_top_${mod(x, 4)}${mod(y, 2)}`, ...(k ? [`hall_${st}_rim_${k}`] : [])];
  }
  const ice = ICE.test(name);
  if (ice || THAW.test(name)) { // snow drifts over the edge of ponds and thawed grass
    const snow = (a, b) => { const n = at(a, b); return !!n && SNOWY.test(n) && !ICE.test(n) && !THAW.test(n); }, k = sides(snow), out = [`${ice ? 'ice' : 'thaw'}_${mod(x, 4)}${mod(y, 4)}`];
    if (ice) { const f = sides((a, b) => { const n = at(a, b); return !!n && !ICE.test(n) && !snow(a, b); }); if (f) out.push(`ice_rim_${f}`); }
    if (k) out.push(`drift_${k}`); [[-1, -1, 9], [1, -1, 3], [1, 1, 6], [-1, 1, 12]].forEach(([a, b, s], i) => { if (!(k & s) && snow(x + a, y + b)) out.push(`drift_c${i}`); });
    return out;
  }
  if (!CAVE.test(name)) return null;
  const G = (a, b) => (m.inBounds(a, b) ? byId.get(m.tile('ground', a, b))?.name || '' : 'cavewall_top'), wall = (a, b) => CAVE.test(G(a, b)) || !G(a, b), face = (a, b) => /^cavewall_face/.test(G(a, b));
  if (face(x, y) || name.startsWith('cavewall_face')) { const up = face(x, y - 1), down = face(x, y + 1); return [up || down ? `cave_face2_${mod(x, 4)}${up ? 1 : 0}` : `cave_face1_${mod(x, 4)}0`]; }
  const open = (a, b) => !wall(a, b), rim = (open(x, y - 1) ? 1 : 0) | (open(x + 1, y) || face(x + 1, y) ? 2 : 0) | (open(x - 1, y) || face(x - 1, y) ? 8 : 0);
  const out = [`cave_top_${mod(x, 4)}${mod(y, 4)}`]; if (rim) out.push(`cave_rim_${rim}`); return out;
}
/** Cached sheet squares for a tile: [[sx, sy], ...] or null. */
export function skinOf(st, m, byId, t, x, y) {
  if (!st.skins || (t._v2skin ??= TALL.test(t.name) || CAVE.test(t.name) || MORE.test(t.name) || HALL.test(t.name) || ICE.test(t.name) || THAW.test(t.name)) === false) return null;
  const rev = m._v2rev || 0; if (!m._v2skins || m._v2skinRev !== rev) { m._v2skins = new Map(); m._v2skinRev = rev; }
  const k = t.id * 1e6 + (x + 50) * 1000 + y + 50; let r = m._v2skins.get(k); // edge fill draws a little outside the map too
  if (r === undefined) { const n = skinNames(m, byId, t.name, x, y)?.map((q) => st.skins[q]); m._v2skins.set(k, r = n && n.every(Boolean) ? n : null); }
  return r;
}
