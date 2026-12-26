// Kilumen V2 look: open water. One calm, slowly moving picture (art/world/overworld/v2/water.png, tools/v2_look/build_water.py) lies under
// every sea square, so a harbour full of blocked squares and a swimmable bay are the same sea. Shore tiles keep their land and foam lip;
// only their water is cut out. Piers and quays lay a cool shadow on the water below them. Tide lanes are drawn as moving water
// (called from src/overworld/current.js, which keeps the rules). Picture only: collision, riding and fishing stay as they were.
import { TILE, DELTA } from '../overworld/constants.js?v=v0.2.115-alpha';
import { rampColour } from './ramps.js?v=v0.2.115-alpha';
import { rampTile, tileClass } from './tiles.js?v=v0.2.115-alpha';
import { variantTile, familyOf, DEEP } from '../overworld/water_depth.js?v=v0.2.115-alpha';

const FRAMES = 8, FRAME_MS = 260, SEA = /^(x_)?(water|sea)(_\d+)?$/, SHORE = /^(x_|xs_)?water>/, mod = (n, k) => ((n % k) + k) % k;
export const PIER = /^(bridge_dock|bridge_h|x_boardwalk_[hv]|x_ropebridge_[lr](_top|_bottom)?)$/;
/** 'open' (all water), 'shore' (land with a water edge) or '' (pure). */
export const seaKind = (name = '') => (SEA.test(name) ? 'open' : SHORE.test(name) ? 'shore' : '');
/** Ponds that are not the sea (pure): [kind, colour class] of cave pools, the bog and the plaza pool; null for everything else. */
export function pondKind(name = '') {
  if (/^cave_water/.test(name)) return [name.includes('>') ? 'shore' : 'open', 'cavesea'];
  if (/^x_bog/.test(name)) return [name.includes('>') ? 'shore' : 'open', 'bogsea'];
  return /^fp_pool_/.test(name) ? [name === 'fp_pool_c' ? 'open' : 'shore', 'water'] : null;
}
const BLUE = new Set([0x2c64a8, 0x30488c, 0x1e4078, 0x4a70ba, 0x7ac2e8]), SPECK = 0xccc6c2; // colours of a shore tile's water after the deep remap
const MURK = new Set([0x18382c, 0x1a1226, 0x3e3a48, 0x29252b]), DIM = new Set([...BLUE, 0x1a1226]); // the same for the bog and for cave pools

/** Cut the water out of a shore tile, keeping `lip` px of foam along the land (pure, RGBA in place). */
export function cutWater(a, S, lip = 4, water = BLUE) {
  const key = (i) => (a[i] << 16) | (a[i + 1] << 8) | a[i + 2], land = new Uint8Array(S * S), near = new Uint8Array(S * S);
  for (let p = 0; p < S * S; p++) { const k = key(p * 4); land[p] = a[p * 4 + 3] && !water.has(k) && k !== SPECK ? 1 : 0; }
  const seen = new Uint8Array(S * S); // glints and weed painted on the old water are small islands: they go with it (bog banks always have brown earth, weed never)
  for (let p = 0; p < S * S; p++) { if (!land[p] || seen[p]) continue; const q = [p]; seen[p] = 1; let rim = false;
    for (let i = 0; i < q.length; i++) { const x = q[i] % S, y = (q[i] - x) / S; if (!x || !y || x === S - 1 || y === S - 1) rim = true;
      for (const [u, v] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { const n = v * S + u; if (u >= 0 && v >= 0 && u < S && v < S && land[n] && !seen[n]) { seen[n] = 1; q.push(n); } } }
    if (q.length < (rim ? 60 : 90) || (water === MURK && !q.some((n) => a[n * 4] > a[n * 4 + 1] + 14))) for (const n of q) land[n] = 0; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (land[y * S + x]) for (let v = Math.max(0, y - lip); v <= Math.min(S - 1, y + lip); v++) for (let u = Math.max(0, x - lip); u <= Math.min(S - 1, x + lip); u++) near[v * S + u] = 1;
  for (let p = 0; p < S * S; p++) if (!near[p]) a[p * 4 + 3] = 0;
  return a;
}
const ICY = [[0x5f, 0x7c, 0xa8], [0x9f, 0xb6, 0xd2], [0xd3, 0xe0, 0xee]], cuts = new WeakMap(); // sheet -> Map(cell -> canvas)
/** Banks in the snow are ice, not sand (pure, RGBA in place): warm earth colours become three cold steps. */
export function iceBank(a) { for (let i = 0; i < a.length; i += 4) if (a[i + 3] && a[i] > a[i + 2] + 16) { const l = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11, c = ICY[l < 110 ? 0 : l < 175 ? 1 : 2]; a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; } return a; }
function cutTile(img, sx, sy, fam, icy) {
  let m = cuts.get(img); if (!m) cuts.set(img, m = new Map()); const k = sx + ',' + sy; let c = m.get(k); if (c) return c;
  const s = variantTile(img, sx, sy, TILE, fam, DEEP, 0); if (!s) return null;
  c = document.createElement('canvas'); c.width = c.height = TILE; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(s, 0, 0); const d = g.getImageData(0, 0, TILE, TILE); cutWater(d.data, TILE, fam === 'sea' ? 4 : 3, fam === 'bog' ? MURK : fam === 'cave' ? DIM : BLUE); if (icy) iceBank(d.data); g.putImageData(d, 0, 0); m.set(k, c); return c;
}
const nameAt = (m, byId, l, x, y) => (m.inBounds(x, y) ? byId.get(m.tile(l, x, y))?.name || '' : '');
/** Sides of an open water square that meet land without a shore tile (pure): 1 north, 2 east, 4 south, 8 west. */
export function bareSides(m, byId, x, y) {
  const land = (a, b) => { const n = nameAt(m, byId, 'ground', a, b); return n && !seaKind(n) && !/water|bridge|boardwalk|^x_city/.test(n) && !/bridge|boardwalk/.test(nameAt(m, byId, 'decoration', a, b)); };
  return (land(x, y - 1) ? 1 : 0) | (land(x + 1, y) ? 2 : 0) | (land(x, y + 1) ? 4 : 0) | (land(x - 1, y) ? 8 : 0);
}
/** Draw one ground square of sea. false = not a sea square, the caller draws it. */
export function drawSea(ctx, v, t, idx, x, y) {
  const img = v.stage?.wimg, [kind, cls] = (img && (t._v2sea ??= pondKind(t.name) || [seaKind(t.name), 'water'])) || []; if (!kind) return false;
  const z = v.zoom, X = (x * TILE - v.cam.x) * z, Y = (y * TILE - v.cam.y) * z, D = TILE * z, f = Math.floor((v.ms || 0) / FRAME_MS) % FRAMES;
  const put = (c) => ctx.drawImage(c, 0, 0, TILE, TILE, X, Y, D, D);
  put(rampTile(img, f * 256 + mod(x, 4) * TILE, mod(y, 4) * TILE, cls, v.grade));
  if (kind === 'shore') { const ts = v.tileset1x || v.tileset, c = cutTile(ts.images.get(t.sheet), (idx % ts.columns) * TILE, Math.floor(idx / ts.columns) * TILE, familyOf(t.name), t.name.includes('>snow')); if (c) put(rampTile(c, 0, 0, tileClass(t), v.grade)); }
  const bog = cls === 'bogsea', h = bog && kind === 'open' ? ((x * 73856093) ^ (y * 19349663)) >>> 3 : 4, wd = h % 5 < 2 && v.stage.skins?.[`weed_${h % 7 % 4}`]; // still rafts of duckweed
  if (wd) ctx.drawImage(v.grade && !v.grade.identity && v.gradeImage ? v.gradeImage(v.stage.simg, v.grade, 'map') : v.stage.simg, wd[0], wd[1], TILE, TILE, X, Y, D, D);
  const m = v.map, byId = v.tileset.byId; // a pier to the north keeps the sun off the water at its feet
  if (m._v2pierRev !== (m._v2rev || 0)) { m._v2pierRev = m._v2rev || 0; m._v2pier = new Map(); }
  const k = y * 4096 + x; let p = m._v2pier.get(k); if (p === undefined) { const is = (a, b) => PIER.test(nameAt(m, byId, 'ground', a, b)) || PIER.test(nameAt(m, byId, 'decoration', a, b)); m._v2pier.set(k, p = is(x, y) ? 0 : (is(x, y - 1) ? 1 : 0) | (is(x - 1, y) ? 2 : 0) | (is(x - 1, y - 1) ? 4 : 0) | (is(x + 1, y - 1) ? 8 : 0)); }
  if (kind === 'open' && cls === 'water') { // a low earth bank with a foam line where land has no shore tile of its own
    let b = m._v2pier.get(-1 - k); if (b === undefined) m._v2pier.set(-1 - k, b = bareSides(m, byId, x, y));
    if (b) for (let i = 0; i < TILE; i += 4) for (let s = 0; s < 4; s++) { if (!(b >> s & 1)) continue; const w = Math.round(Math.sin(i * 0.2 + s * 2) * 1.6 + Math.sin(i * 0.49) * 1.2) + (s === 0 ? 8 : 5);
      for (const [o, t, c] of [[0, w, rampColour('trail', 0x87604d, v.grade)], [w, 2, rampColour('trail', 0x6a442e, v.grade)], [w + 2, 2, rampColour('water', 0x7ac2e8, v.grade)]]) { ctx.fillStyle = '#' + c.toString(16).padStart(6, '0'); const j = s === 0 || s === 3 ? o : TILE - o - t; if (s & 1) ctx.fillRect(X + j * z, Y + i * z, t * z, 4 * z); else ctx.fillRect(X + i * z, Y + j * z, 4 * z, t * z); } }
  }
  if (p) { const q = (a, i, j, w, h) => { ctx.fillStyle = `rgba(${bog ? '10,24,30' : '14,24,62'},${a})`; ctx.fillRect(X + i * z, Y + j * z, w * z, h * z); };
    if (p & 1) { const i = p & 6 ? 0 : 8; q(0.4, i, 0, TILE - i, 30); q(0.22, i + (i ? 4 : 0), 30, TILE - i - (i ? 4 : 0), 7); } // the deck's shade on the water
    if (p & 2) { const j = p & 1 ? 37 : p & 4 ? 0 : 12; q(0.26, 0, j, 12, TILE - j); q(0.14, 12, j, 5, TILE - j); } // beside it
    else if ((p & 4) && !(p & 1)) { q(0.4, 0, 0, 10, 30); q(0.22, 0, 30, 6, 7); }
    if (p & 1) { const f = v.stage.skins?.[`pier_front_${bog ? 'bog_' : ''}${(p & 4 ? 0 : 1) | (p & 8 ? 0 : 2)}`]; // front beam and pilings hang below the deck square, so the deck itself is planks to its last pixel
      if (f) ctx.drawImage(v.grade && !v.grade.identity && v.gradeImage ? v.gradeImage(v.stage.simg, v.grade, 'map') : v.stage.simg, f[0], f[1], TILE, TILE, X, Y, D, D); } }
  return true;
}

/** Tide lanes of a map (pure): currents joined into straight runs [{x, y, n, dir}], x/y = the upstream square. */
export function tideLanes(currents) {
  const out = [], done = new Set();
  for (const [k, dir] of Object.entries(currents || {})) {
    const d = DELTA[dir]; if (!d || done.has(k)) continue; let [x, y] = k.split(',').map(Number);
    while (currents[(x - d.x) + ',' + (y - d.y)] === dir) { x -= d.x; y -= d.y; }
    let n = 0; while (currents[(x + d.x * n) + ',' + (y + d.y * n)] === dir) { done.add((x + d.x * n) + ',' + (y + d.y * n)); n++; }
    out.push({ x, y, n, dir });
  }
  return out;
}
const wave = (s) => Math.round(Math.sin(s * 0.045) * 2 + Math.sin(s * 0.021 + 2) * 2), ease = (u) => u * u * (3 - 2 * u);
/** Half width of the lane `s` px from its start (pure): both ends run out in a point, the sides wander a little. */
export const laneWidth = (s, len) => { const e = Math.min(1, Math.max(0, Math.min(s, len - s) / 56)); return Math.round((26 * ease(e)) / 2) * 2; };
/** A rushing lane: darker water, bow-shaped crests and thin streaks that run downstream; still picture under reduced motion. */
export function drawLane(ctx, v, lane, still) {
  const z = v.zoom, d = DELTA[lane.dir], h = !!d.x, sg = h ? d.x : d.y, len = lane.n * TILE, ms = still ? 0 : v.ms || 0;
  const ox = ((lane.x + (sg < 0 && h ? 1 : 0)) * TILE - v.cam.x), oy = ((lane.y + (sg < 0 && !h ? 1 : 0)) * TILE - v.cam.y), W = ctx.canvas.width / z, H = ctx.canvas.height / z;
  const x1 = ox + (h ? sg * len : TILE), y1 = oy + (h ? TILE : sg * len); if (Math.max(ox, x1) < 0 || Math.min(ox, x1) > W || Math.max(oy, y1) < 0 || Math.min(oy, y1) > H) return;
  const lo = h ? (sg > 0 ? -ox : ox - W) : (sg > 0 ? -oy : oy - H), hi = lo + (h ? W : H); // visible part of the lane, along the flow
  const R = (s, q, a, b, c) => { ctx.fillStyle = c; const A = (sg > 0 ? s : -s - a); if (h) ctx.fillRect((ox + A) * z, (oy + 32 + q) * z, a * z, b * z); else ctx.fillRect((ox + 32 + q) * z, (oy + A) * z, b * z, a * z); }; // s along the flow, q across it
  const hex = (k, a) => { const c = rampColour('water', k, v.grade); return `rgba(${c >> 16},${(c >> 8) & 255},${c & 255},${a})`; };
  const deep = hex(0x30488c, 0.55), core = hex(0x1e4078, 0.6), light = hex(0x7ac2e8, 0.75), foam = hex(0xccc6c2, 0.95);
  const from = Math.max(0, Math.floor(lo / 4) * 4), to = Math.min(len, hi + 4);
  for (let s = from; s < to; s += 4) { const w = laneWidth(s, len), o = wave(s); if (w < 2) continue; R(s, o - w, 4, w * 2, deep); if (w > 10) R(s, o - w + 6, 4, w * 2 - 12, core); }
  const run = Math.floor(ms / 16) * 1.6; // px travelled: about a square and a half a second
  for (let i = 0; i < Math.ceil(len / 64); i++) { // crests: an arrow of foam bent by the flow, points downstream
    const s0 = mod(i * 64 + 32 + run, len); if (s0 < lo - 40 || s0 > hi + 40) continue; const w = laneWidth(s0, len) - 8; if (w < 6) continue;
    for (let q = 0; q <= w; q += 2) { const back = Math.round((q * q) / 26), s = Math.round((s0 - back) / 2) * 2; if (s < 0) break; const o = wave(s), c = q < w * 0.65 ? foam : light, l = q < 6 ? 8 : 6; R(s, o + q, l, 2, c); if (q) R(s, o - q - 2, l, 2, c); }
  }
  for (let i = 0; i < Math.ceil(len / 26); i++) { // streaks
    const s = mod(i * 79 + run * (1.15 + (i % 3) * 0.12), len), q = ((i * 37) % 44) - 22, l = 14 + ((i * 13) % 16); if (s < lo - 40 || s > hi + 40 || Math.abs(q) > laneWidth(s, len) - 4 || s + l > len) continue;
    R(Math.round(s / 2) * 2, wave(s) + Math.round(q / 2) * 2, l, 2, light); }
}
