// Kilumen V2 look: tile skins. Tall grass and cave rock keep their map tiles (encounters, collision, sway and walk-through shake all work
// as before) but are drawn from art/world/overworld/v2/skins.png, picked from the neighbours so a patch ends in whole tufts and a rock
// mass gets a lit rim where it meets open floor. Art: tools/v2_look/build_skins.py.
const TALL = /^(tall_grass|x_tall_snow|x_tall_swamp|cave_fern)(_front|_tips)?_[01]{2,4}_v\d$/, KIND = { tall_grass: 'grass', x_tall_snow: 'snow', x_tall_swamp: 'swamp', cave_fern: 'fern' };
const MORE = /^(ar_cloud|i_lava|i_rail_[hv])$/, CAVE = /^cavewall_(top|side|face)/, mod = (n, k) => ((n % k) + k) % k;

/** Skin pictures of one square (pure): [name, ...] drawn in order, or null when the tile keeps its own art. */
export function skinNames(m, byId, name, x, y) {
  const t = TALL.exec(name);
  if (t) {
    const at = (a, b) => m.inBounds(a, b) && (byId.get(m.tile('decoration', a, b))?.name || '').startsWith(t[1] + '_'), gy = t[2] === '_tips' ? y + 1 : y; // tips belong to the patch below
    const e = 'mlro'[(at(x - 1, gy) ? 0 : 1) + (at(x + 1, gy) ? 0 : 2)], pos = `${mod(x, 4)}${mod(gy, 2)}`;
    return [t[2] === '_tips' ? `${KIND[t[1]]}_tips_${e}_${pos}` : `${KIND[t[1]]}${t[2] || '_back'}_${e}${at(x, y + 1) ? 0 : 1}_${pos}`];
  }
  const D = (a, b, re) => !m.inBounds(a, b) || re.test(byId.get(m.tile('decoration', a, b))?.name || ''), mask = (re) => (D(x, y - 1, re) ? 0 : 1) | (D(x + 1, y, re) ? 0 : 2) | (D(x, y + 1, re) ? 0 : 4) | (D(x - 1, y, re) ? 0 : 8);
  if (name === 'ar_cloud') return [`cloud_${mask(/^ar_cloud$/)}_${mod(x, 4)}${mod(y, 2)}`];
  if (name === 'i_lava') { const k = mask(/^i_lava|^cave_entrance/); return [`lava_${mod(x, 4)}${mod(y, 4)}`, ...(k ? [`lava_rim_${k}`] : [])]; }
  if (/^i_rail_[hv]$/.test(name)) return [name.slice(2)];
  if (!CAVE.test(name)) return null;
  const G = (a, b) => (m.inBounds(a, b) ? byId.get(m.tile('ground', a, b))?.name || '' : 'cavewall_top'), wall = (a, b) => CAVE.test(G(a, b)) || !G(a, b), face = (a, b) => /^cavewall_face/.test(G(a, b));
  if (face(x, y) || name.startsWith('cavewall_face')) { const up = face(x, y - 1), down = face(x, y + 1); return [up || down ? `cave_face2_${mod(x, 4)}${up ? 1 : 0}` : `cave_face1_${mod(x, 4)}0`]; }
  const open = (a, b) => !wall(a, b), rim = (open(x, y - 1) ? 1 : 0) | (open(x + 1, y) || face(x + 1, y) ? 2 : 0) | (open(x - 1, y) || face(x - 1, y) ? 8 : 0);
  const out = [`cave_top_${mod(x, 4)}${mod(y, 4)}`]; if (rim) out.push(`cave_rim_${rim}`); return out;
}
/** Cached sheet squares for a tile: [[sx, sy], ...] or null. */
export function skinOf(st, m, byId, t, x, y) {
  if (!st.skins || (t._v2skin ??= TALL.test(t.name) || CAVE.test(t.name) || MORE.test(t.name)) === false) return null;
  const rev = m._v2rev || 0; if (!m._v2skins || m._v2skinRev !== rev) { m._v2skins = new Map(); m._v2skinRev = rev; }
  const k = t.id * 1e6 + (x + 50) * 1000 + y + 50; let r = m._v2skins.get(k); // edge fill draws a little outside the map too
  if (r === undefined) { const n = skinNames(m, byId, t.name, x, y)?.map((q) => st.skins[q]); m._v2skins.set(k, r = n && n.every(Boolean) ? n : null); }
  return r;
}
