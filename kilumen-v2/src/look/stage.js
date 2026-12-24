// Kilumen V2 look: the depth stage. Turns the flat tile layers into standing objects with a base line (baseFootY):
//  - trees are drawn from the V2 tree sheet (art/world/overworld/v2/trees.png) instead of the one-tile wallpaper trees. A big crown
//    may lean over a neighbour square only when that square is solid; next to open ground a tree stays inside its own column.
//  - one sun (top left): every standing object throws a cool shadow to the lower right plus a tight contact shadow at its base.
//    They are baked once per map on a 2 px grid and tinted by the time-of-day grade.
//  - walk-behind: anyone whose feet are above an object's base line is covered by it; a soft cool silhouette shows the player.
import { TILE, WALKABLE } from '../overworld/constants.js?v=v0.2.115-alpha';
import { isIndoor, isCovered } from '../overworld/clock.js?v=v0.2.115-alpha';
import { loadImage, loadJson } from '../overworld/assets.js?v=v0.2.115-alpha';
import { canopyOffset } from '../overworld/wind.js?v=v0.2.115-alpha';
import { gradeImage, lutLookup } from '../overworld/palette.js?v=v0.2.115-alpha';
import { lampLevel } from '../overworld/nightfx.js?v=v0.2.115-alpha';
import { MARGIN, hasBeyond, decoBeyond } from './beyond.js?v=v0.2.115-alpha';
import { drawAlive, isAlive } from './alive.js?v=v0.2.115-alpha';
import { isTerrain, placeTerrain, groundStyle } from './cliffs.js?v=v0.2.115-alpha';
import { multiTileObjects, roofRows, TALL_TOP } from './base_collision.js?v=v0.2.115-alpha';

const BASE = { tree_base: 'leaf', gh_tree_base: 'palm', gh_tree_base_inner: 'palm', treed_base: 'dark', snowpine_base: 'snow' };
const TOPS = /^(tree_top|treed_top|snowpine_top|gh_tree_top)$/, PINE2 = /^x_pine_snow(_small)?_(\d)_(\d)$/;
/** Regions with their own forest (pure): Cindervale's trees glow like its forges, Mirefen stands in one dark wood. The map tiles stay the same. */
export const regionKind = (map = '', kind) => (kind === 'leaf' ? (/cindervale/.test(map) ? 'ember' : /^mirefen/.test(map) ? 'dark' : kind) : kind);
/** A pine below the snow line carries no snow (pure): green ground under it. */
export const pineKind = (ground = '') => (/^(x_thaw_)?grass/.test(ground) ? 'pine' : 'snow');
export const isTreeTile = (n = '') => n in BASE || TOPS.test(n) || PINE2.test(n) || /^lm_big_tree_/.test(n);
/** Solid decoration that lies flat or is part of the terrain: no thrown shadow. */
const FLAT = /(ledge|cliff|track|bridge|boardwalk|rail|reeds_water|_mat|^mat_|barrier|tall_|fern|^gate_|plate_|stairs|crystal_grass|thicket|dock|pool|crop|garden_patch|cave_entrance|net$|ar_cloud|lava)/;
export const SUN = Object.freeze({ dx: 0.5, dy: 0.26, core: 0.2, rim: 0.12, ao: 0.3 }); // shadow offset per px of height, alphas

const OLD_LAB = /^(wl_(console|tank|jars|growth_\d)|wlk_i_(?!chair|railing|pillar|crates))/;
const SKYLINE = /^aurelith_galleria_roof$/;
const LIGHT = { day: '255,238,196', morning: '255,226,190', dawn: '255,214,190', evening: '255,188,130', dusk: '255,188,130', night: '150,186,240' };
const windowsOf = (m, N) => { const out = []; for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (/^window_.*_t$/.test(N('decoration', x, y)) || /wall_upper_win/.test(N('ground', x, y))) out.push([x, y]); return out; };
const floorBelow = (m, face, x, y) => { for (let k = y; k < Math.min(m.height, y + 4); k++) if (!face(x, k)) return k; return 0; };
const hash = (x, y, s = 0) => { let h = (Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(s + 7, 1274126177)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t;
/** Smooth value noise: neighbouring trees share a hue, so a forest reads as groves. */
const grove = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y; return lerp(lerp(hash(X, Y, 9), hash(X + 1, Y, 9), u), lerp(hash(X, Y + 1, 9), hash(X + 1, Y + 1, 9), u), v); };

const pickOf = (x, y) => Math.min(0.999, grove(x / 4.5, y / 3.5) * 0.75 + hash(x, y, 2) * 0.25);
/** Squares right in front of a chest, a person or a sign that players must see (secret items stay secret). */
const inFrontOf = (map) => { const s = new Set(), j = map.json || map.def || {}; for (const o of [...(j.items || []), ...(j.npcs || []), ...(j.signs || [])]) if (!o.hidden && o.kind !== 'hint') s.add(o.x + ',' + (o.y + 1)); return s; };
/** Trees of a map (pure): [{x, y, big, kind, pick, dx, dy, foot, cols}]. foot = baseFootY in native px. */
export function placeTrees(map, byId) {
  const out = [], solid = (x, y) => !map.inBounds(x, y) || (!WALKABLE.has(map.code(x, y)) && map.code(x, y) === 1), front = inFrontOf(map);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const n = byId.get(map.tile('decoration', x, y))?.name; if (!n) continue;
    const p2 = PINE2.exec(n); let kind = regionKind(map.name, BASE[n]), cols = 1;
    if (p2) { if (+p2[2] !== 1 || +p2[3] !== 0) continue; kind = 'snow'; cols = p2[1] ? 1 : 2; }
    if (kind === 'snow') kind = pineKind(byId.get(map.tile('ground', x, y))?.name);
    if (n === 'lm_big_tree_1_0') { kind = 'grand'; cols = 2; } // landmark oak (V1 showed water tiles here)
    if (!kind) continue;
    if (p2 && cols === 2 && (front.has(x + ',' + y) || front.has(x + 1 + ',' + y))) { for (const a of [x, x + 1]) out.push({ x: a, y, cols: 1, kind, big: false, low: true, pick: pickOf(a, y), dx: 0, dy: 0, foot: (y + 1) * TILE }); continue; } // a wide pine becomes two low ones
    const room = [-1, cols].every((d) => solid(x + d, y) && solid(x + d, y - 1)), deep = room && solid(x, y + 1) && solid(x, y - 1);
    const low = cols === 1 && front.has(x + ',' + y), side = front.has(x - 1 + ',' + y) || front.has(x + 1 + ',' + y); // something visible stands right behind: a shrub, and no wide crown beside it
    const big = !low && !(side && cols === 1) && (cols === 2 || (room && hash(x, y, 1) < (deep ? 0.6 : 0.4)));
    if (kind === 'palm' && solid(x, y + 1) && hash(x, y, 11) < 0.72) kind = 'leaf'; // palms line the beach, round-leaved jungle fills in behind them
    out.push({ x, y, cols, kind, big, low, pick: pickOf(x, y),
      dx: deep && cols === 1 && !low && !side ? Math.round((hash(x, y, 3) - 0.5) * 14) : 0, dy: deep ? -Math.round(hash(x, y, 4) * 12) : 0, foot: (y + 1) * TILE });
  }
  if (hasBeyond(map.name)) for (let y = -MARGIN.y; y < map.height + MARGIN.y; y++) for (let x = -MARGIN.x; x < map.width + MARGIN.x; x++) { // the forest goes on past the edge
    if (map.inBounds(x, y)) { x = map.width - 1; continue; }
    const n = decoBeyond(map, byId, x, y), snow = PINE2.test(n); let kind = regionKind(map.name, BASE[n]) || (snow || TOPS.test(n) ? 'snow' : ''); if (!kind || kind === 'snow' && hash(x, y, 8) < 0.45) continue;
    const same = [-1, 1].every((d) => { const q = decoBeyond(map, byId, x + d, y); return q in BASE || PINE2.test(q); }), big = same && kind !== 'snow' && hash(x, y, 1) < 0.6;
    if (kind === 'palm' && hash(x, y, 11) < 0.72) kind = 'leaf';
    out.push({ x, y, cols: 1, kind, big, out: true, pick: pickOf(x, y), dx: same ? Math.round((hash(x, y, 3) - 0.5) * 14) : 0, dy: same ? -Math.round(hash(x, y, 4) * 12) : 0, foot: (y + 1) * TILE });
  }
  return out;
}

/** Plain floor of a room that has a carpet patch in it (0 = the whole room is carpeted). */
const carpetFloor = (m, id) => { const seen = (m._v2floor ||= new Map()); if (!seen.has(id)) { const n = new Map(); for (let y = 3; y < m.height; y++) for (let x = 0; x < m.width; x++) { const i = m.tile('ground', x, y); n.set(i, (n.get(i) || 0) + 1); } const c = n.get(id) || 0; n.delete(id); const top = [...n].sort((a, b) => b[1] - a[1])[0]; seen.set(id, top && top[1] > c * 0.8 ? top[0] : 0); } return seen.get(id); };
const HEDGE = /^bush$/, SEE_THROUGH = /^(i_)?(hold)?plate_|^(i_)?gate_|^crystal_barrier_|^door_mat|^ha_.*gate_(open|closed)$|^x_city_stadium_/, WALLISH = /wall/, partOf = (n) => { const m = /^(.*)_(\d+)_(\d+)$/.exec(n || ''); return m ? m[1] : n; };
/** Stones in a long row and fences that run away from the viewer get a joined picture (pure): sprite name or ''. */
export function joinedName(m, byId, n, x, y) {
  const at = (a, b) => (m.inBounds(a, b) ? byId.get(m.tile('decoration', a, b))?.name || '' : '');
  if (n === 'fence_h' || n === 'x_city_rail_fence') { const v = at(x, y - 1) === n || at(x, y + 1) === n; return v && at(x - 1, y) !== n && at(x + 1, y) !== n ? n + '~side' : ''; }
  if (!/^(rock|x_frozen_rock|cave_rock)$/.test(n)) return ''; let a = x, b = x; while (at(a - 1, y) === n) a--; while (at(b + 1, y) === n) b++; if (b - a < 3) return '';
  const gate = (q) => /^(i_)?(crystal_|gate_)/.test(at(q, y)) || !m.inBounds(q, y) || /pine|tree/.test(at(q, y)), l = x > a || gate(x - 1), r = x < b || gate(x + 1), snow = n === 'x_frozen_rock' || /snow|ice/.test(byId.get(m.tile('ground', x, y))?.name || '');
  return `rockrow${snow ? '_snow' : n === 'cave_rock' ? '_cave' : ''}_${l && r ? 'm' : r ? 'l' : l ? 'r' : 'o'}${((x % 4) + 4) % 4}`;
}
/** Pieces that belong to the terrain or a puzzle: they keep the middle of their square even beside a wall. */
const LOOSE = /chair|stool|rock|^crystal$|barrier|gate|cave_entrance|stairs|bush|tree|fence|lamp$|pillar/;
/** Depth (px) of a piece pushed against the back wall: its base line lies this far in front of the skirting board. */
/** Single-row wall-hung decor drawn from map tiles or furniture.json (clocks, paintings, photos, corkboards, posters, boards, signs, nets). */
export const WALL_DECOR = /^(kit_clock|kit_wall_art|kit_photos|kit_cork|i_poster_|i_notice_board|i_net$|club_missing_marta|club_note_slot|club_poster_|x_sign_restricted)/;
/** Eye-level hanging band clearances on a 2-row indoor wall (128 px): clear of upper trim (>=16 px) and baseboard (>=24 px above floor). */
export const WALL_TOP_CLEAR = 16, WALL_BOT_CLEAR = 24, WALL_EYE_CENTER = 58;
/** Visible vertical pixel bounds [top, bot] inside a 64x64 tile for tile-drawn wall-hung decor. */
export const WALL_DECOR_BOUNDS = {
  kit_clock3_worn_brown_0_0: [5, 51],
  kit_wall_art_worn_teal_0_0: [2, 54],
  kit_photos_worn_teal_0_0: [2, 61],
  kit_cork3_worn_brown_0_0: [7, 54],
  i_poster_care: [6, 60],
  i_poster_join: [6, 60],
  i_poster_safety: [6, 60],
  i_poster_trail: [8, 56],
  i_notice_board_0_0: [6, 58],
  i_notice_board_0_1: [6, 58],
  i_net: [6, 57],
  club_missing_marta: [8, 59],
  club_note_slot: [18, 24],
  club_poster_firefly: [6, 59],
  club_poster_names: [4, 62],
  club_poster_notes: [6, 59],
  club_poster_stage: [6, 59],
  x_sign_restricted_0_0: [5, 57],
  x_sign_restricted_0_1: [5, 57],
};
/** True when a ground tile name is an indoor wall face row (excludes cave walls and upper wall cap/top trim rows). */
export const isWallFace = (n = '') => WALLISH.test(n) && !n.includes('cavewall') && !/wall_cap|wall_top/i.test(n);
/** Compute eye-level target top Y (in native px) for a wall-hung item of visible height artH on a 2-row wall [yTop..yBot]. */
export function eyeLevelTop(artH, yTop, yBot, belowBlocked = false) {
  const wallTopY = yTop * TILE, floorY = (yBot + 1) * TILE;
  const minTop = wallTopY + WALL_TOP_CLEAR;
  const maxTop = floorY - WALL_BOT_CLEAR - artH;
  if (maxTop < minTop) return Math.round((wallTopY + floorY - artH) / 2);
  const desired = belowBlocked ? wallTopY + 18 : Math.round(wallTopY + WALL_EYE_CENTER - artH / 2);
  return Math.max(minTop, Math.min(maxTop, desired));
}
/** Pixel shift [dx, dy] for a tile-drawn wall-hung decor item on an indoor 2-row wall (pure, null if not applicable). */
export function wallDecorOffset(m, byId, x, y) {
  const n = byId.get(m.tile('decoration', x, y))?.name || '';
  if (!WALL_DECOR.test(n)) return null;
  const wf = (a, b) => m.inBounds(a, b) && isWallFace(byId.get(m.tile('ground', a, b))?.name || '');
  if (!wf(x, y)) return null;
  let yTop = y, yBot = y;
  while (wf(x, yTop - 1)) yTop--;
  while (wf(x, yBot + 1)) yBot++;
  if (yBot - yTop < 1) return null;
  const [topLocal, botLocal] = WALL_DECOR_BOUNDS[n] || [6, 58];
  const artH = botLocal - topLocal;
  const below = y < yBot ? (byId.get(m.tile('decoration', x, y + 1))?.name || '') : '';
  const belowBlocked = Boolean(below && !WALL_DECOR.test(below));
  const targetTop = eyeLevelTop(artH, yTop, yBot, belowBlocked);
  const dy = targetTop - (y * TILE + topLocal);
  return dy ? [0, dy] : null;
}
/** Fishing-rod racks are drawn this many px lower so the rod tips never clip the furniture standing in the row above. */
export const ROD_RACK = /(^|_)(fishing_)?rods(_|$)|rods_worn/, ROD_DROP = 16;
export const SNUG = 30;
/** Where one piece of furniture stands (pure): sprite name, left edge and base line in native px.
 *  room = {width} of an indoor map: a piece beside a wall is pushed flush against it. Its squares, collision and sort line do not change.
 *  back = y of the wall line behind it (0 = stands free), side = -1 / 1 when it touches the left / right wall. */
export function placeFurniture(o, furn, isWall, style = '', room = null, wallFace = null) {
  let name = o.name; const f = furn[name], low = furn[name + '~low'];
  if (f.wall && low && !isWall(o.x, o.y + o.h - 2)) name += '~low'; // a kitchen block away from the wall has no hanging cupboard
  if (furn[name + '~hang'] && isWall(o.x, o.y + o.h - 1)) name += '~hang'; // the same thing on the wall itself has no legs
  if (style && furn[`${name}~${style}`]) name += '~' + style; // a cave mouth wears the ground it stands on
  const s = furn[name], r = { name, s, X: o.x * TILE + (o.w * TILE - s.w) / 2, foot: (o.y + o.h) * TILE - (s.flat || s.hang ? Math.max(0, (o.h * TILE - s.h) / 2) : 5), back: 0, side: 0 };
  if (room && s.hang) {
    const wf = wallFace || isWall;
    if (wf(o.x, o.y)) {
      let yTop = o.y, yBot = o.y + o.h - 1;
      while (wf(o.x, yTop - 1)) yTop--;
      while (wf(o.x, yBot + 1)) yBot++;
      if (yBot - yTop >= 1) r.foot = eyeLevelTop(s.h, yTop, yBot, false) + s.h;
    }
    return r;
  }
  if (!room || s.flat || s.hang || LOOSE.test(name)) return r;
  let y0 = o.y, y1 = o.y + o.h - 1; while (y0 < y1 && isWall(o.x, y0)) y0++; // first floor row it stands on
  const cols = Array.from({ length: o.w }, (_, i) => o.x + i), rows = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i);
  if (rows.some((y) => cols.some((x) => isWall(x, y)))) return r;
  if (cols.every((x) => isWall(x, y0 - 1))) { r.back = y0 * TILE; r.foot = Math.min(r.foot, rows.length > 1 ? r.back - 10 + s.h : r.back + Math.min(SNUG, s.h - 8)); if (r.foot <= y1 * TILE) r.foot = y1 * TILE + 1; }
  const wall = (x) => x < 0 || x >= room.width || rows.every((y) => isWall(x, y)), L = wall(o.x - 1), R = wall(o.x + o.w);
  if (L !== R) { r.side = L ? -1 : 1; r.X = L ? o.x * TILE - s.v[0] : (o.x + o.w) * TILE - s.v[1]; }
  return r;
}

export class Stage {
  constructor() { this.enabled = true; this.trees = null; this.meta = null; this.cache = new Map(); this._sil = new WeakMap(); this._tmp = null; }
  async load(dir) {
    try { const [img, meta] = await Promise.all([loadImage(dir + 'trees.png'), loadJson(dir + 'trees.json')]);
      this.meta = {}; for (const s of Object.values(meta.sprites)) (this.meta[s.kind] ||= []).push(s); this.trees = img;
    } catch (e) { console.warn('V2 stage: tree art missing, using map tiles', e.message); }
    try { const [img, meta] = await Promise.all([loadImage(dir + 'furniture.png'), loadJson(dir + 'furniture.json')]); this.furn = meta; this.fimg = img; } catch (e) { console.warn('V2 stage: furniture art missing, using map tiles', e.message); }
    try { const [img, meta] = await Promise.all([loadImage(dir + 'cliffs.png'), loadJson(dir + 'cliffs.json')]); this.cliffs = meta; this.cimg = img; } catch (e) { console.warn('V2 stage: cliff art missing, using map tiles', e.message); }
    try { const [img, meta] = await Promise.all([loadImage(dir + 'skins.png'), loadJson(dir + 'skins.json')]); this.skins = meta; this.simg = img; } catch (e) { console.warn('V2 stage: tile skins missing, using map tiles', e.message); }
    try { this.wimg = await loadImage(dir + 'water.png'); } catch (e) { console.warn('V2 stage: open water missing, using map tiles', e.message); }
    return this;
  }
  /** Ledge, cliff or stair square drawn from the cliff kit. */
  terrain(t) { return !!this.cliffs && !!t && (t._v2land ??= isTerrain(t.name)); }
  furnName(t) { return !this.furn || !t ? null : (t._v2furn ??= this.furn[t.name] ? t.name : this.furn[partOf(t.name)] ? partOf(t.name) : ''); }
  get ready() { return this.enabled && !!this.trees; }
  /** Does the stage draw this tile itself? */
  owns(t) { return this.ready && !!t && (t.name === 'x_city_tree_top' && !!this.furn || (t._v2tree ??= isTreeTile(t.name)) || !!this.furnName(t) || this.terrain(t)); }
  /** Ground tile to draw instead (the woven rug that V1 baked into the floor is a real rug here). */
  floorId(t, map) {
    if (this.furn && (t.name === 'floor_carpet' || t.name === 'rug')) return carpetFloor(map, t.id) || t.id;
    return this.furn && /^kit_rug_worn_purple_on_floor(\d+)/.test(t.name) ? +/floor(\d+)/.exec(t.name)[1] : t.id; }

  /** Floor to lay under a see-through ground tile (plates, crystal gates, door mats stand in the ground layer and used to show black). */
  underId(map, byId, t, x, y) {
    if (!SEE_THROUGH.test(t.name)) return 0;
    for (const [a, b] of [[0, 1], [0, -1], [-1, 0], [1, 0], [0, 2], [0, -2]]) { const id = map.inBounds(x + a, y + b) && map.tile('ground', x + a, y + b), n = id && byId.get(id)?.name; if (n && !WALLISH.test(n) && !SEE_THROUGH.test(n)) return id; }
    return 0; }

  scene(v) {
    const m = v.map, sig = (m._v2rev || 0) + '|' + (isIndoor(m.name) ? v.phase : '') + '|' + (v.tileset1x || v.tileset).url; let e = this.cache.get(m);
    if (e && e.sig === sig) return e;
    const byId = v.tileset.byId, objs = [], at = new Map();
    for (const t of placeTrees(m, byId)) {
      const set = this.meta[t.kind + (t.low ? '_low' : t.big ? '_l' : '_s')] || this.meta[t.kind + '_s'], s = set[Math.floor(t.pick * set.length)];
      objs.push({ tree: true, t, s, X: t.x * TILE + (t.cols * TILE - s.w) / 2 + t.dx, Y: t.foot - s.h - 3 + t.dy, w: s.w, h: s.h, foot: t.foot });
    }
    const all = multiTileObjects(m, byId).filter((o) => !isTreeTile(o.cells[0] && byId.get(o.cells[0].id)?.name)), multi = all.filter((o) => !this.furnName(o.t) && !this.terrain(o.t)), wall = (x, y) => { const n = m.inBounds(x, y) && byId.get(m.tile('ground', x, y))?.name || ''; return WALLISH.test(n) && !n.includes('cavewall'); }, wallFace = (x, y) => m.inBounds(x, y) && isWallFace(byId.get(m.tile('ground', x, y))?.name || ''), room = isIndoor(m.name) ? m : null;
    const pieces = all.filter((o) => this.furnName(o.t) && !this.furn[this.furnName(o.t)].flat);
    if (this.furn) {
      for (const layer of ['decoration', 'overlay']) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { const t = byId.get(m.tile(layer, x, y)); if (t && this.furn[t.name] && partOf(t.name) === t.name) pieces.push({ name: (layer === 'decoration' && joinedName(m, byId, t.name, x, y)) || t.name, x, y, w: 1, h: 1, t, cells: [] }); }
      for (let i = pieces.length - 1; i >= 0; i--) if (HEDGE.test(pieces[i].t?.name) && isTreeTile(byId.get(m.tile('decoration', pieces[i].x, pieces[i].y + 1))?.name)) pieces.splice(i, 1); // swallowed by the crown in front
      const done = new Set(); // rugs of any size: one connected patch of the same rug = one rug
      for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { const of = (a, b) => { const t = byId.get(m.tile('decoration', a, b)), n = this.furnName(t); return n && this.furn[n].flat && partOf(t.name) !== t.name ? n : ''; }, n = of(x, y); if (!n || done.has(x + ',' + y)) continue;
        let w = 1, h = 1; while (of(x + w, y) === n && !done.has(x + w + ',' + y)) w++; while (of(x, y + h) === n && !done.has(x + ',' + (y + h))) h++;
        for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) done.add(x + a + ',' + (y + b)); pieces.push({ name: n, x, y, w, h, cells: [], rug: true }); }
      const rug = new Map(); for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { const n = byId.get(m.tile('ground', x, y))?.name; if (n?.startsWith('kit_rug_worn_purple')) { const k = /_(\d)_(\d)$/.exec(n); rug.set((x - +k[2]) + ',' + (y - +k[1]), { name: 'kit_rug_worn_purple', x: x - +k[2], y: y - +k[1], w: 3, h: 3, cells: [], rug: true }); } }
      for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { const id = m.tile('ground', x, y), is = (a, b) => m.inBounds(a, b) && m.tile('ground', a, b) === id && byId.get(id)?.name?.match(/^(floor_carpet|rug)$/) && !done.has('c' + a + ',' + b); if (!is(x, y) || !carpetFloor(m, id)) continue; // V1's flat carpet squares: one woven rug
        let w = 1, h = 1; while (is(x + w, y)) w++; while (is(x, y + h)) h++; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) done.add('c' + (x + a) + ',' + (y + b)); pieces.push({ name: 'i_rug_violet', x, y, w, h, cells: [], rug: true }); }
      pieces.push(...rug.values());
    }
    for (const o of pieces) { const n = placeFurniture(o, this.furn, wall, o.name === 'cave_entrance' ? groundStyle(byId.get(m.tile('ground', o.x + 1, Math.min(m.height - 1, o.y + o.h)))?.name) : '', room, wallFace), b = o.rug ? { furn: true, o, s: n.s, X: o.x * TILE, Y: o.y * TILE, w: o.w * TILE, h: o.h * TILE } : { furn: true, o, s: n.s, X: n.X, Y: n.foot - n.s.h, w: n.s.w, h: n.s.h }; Object.assign(b, { foot: (o.y + o.h) * TILE, at: n.foot, back: n.back, side: n.side }); if (o.cells.length > 1) b.foot = (o.y + o.h) * TILE; objs.push(b); }
    for (const o of multi) { const rows = roofRows(o) || (TALL_TOP.test(o.name + '_0_0') ? o.h - 1 : 0);
      if (rows) objs.push({ o, X: o.x * TILE, Y: o.y * TILE, w: o.w * TILE, h: o.h * TILE, foot: (o.y + o.h) * TILE }); }
    for (const b of objs) for (let cy = Math.floor(b.Y / TILE); cy * TILE < b.Y + b.h; cy++) for (let cx = Math.floor(b.X / TILE); cx * TILE < b.X + b.w; cx++) { const k = cx + ',' + cy; let l = at.get(k); if (!l) at.set(k, l = []); l.push(b); }
    m._v2tall = new Set(objs.filter((b) => (b.back && b.h >= 96) || b.s?.hang).flatMap((b) => Array.from({ length: b.o.w }, (_, i) => b.o.x + i))); // wall columns behind tall furniture or wall-hung decor (tiles.js blindWall)
    if (room) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (wallFace(x, y) && WALL_DECOR.test(byId.get(m.tile('decoration', x, y))?.name || '')) m._v2tall.add(x);
    const furn = objs.filter((b) => b.furn), flats = furn.filter((b) => b.s.flat), hang = furn.filter((b) => b.s.hang), stand = furn.filter((b) => !b.s.flat && !b.s.hang).sort((p, q) => p.foot - q.foot);
    for (const b of flats) for (const l of at.values()) { const i = l.indexOf(b); if (i >= 0) l.splice(i, 1); } // rugs never cover anyone
    const rows = new Map(); for (const b of objs) if (b.tree) { const r = b.t.y; if (!rows.has(r)) rows.set(r, []); rows.get(r).push(b); }
    e = { sig, objs, land: this.cliffs ? placeTerrain(m, byId) : [], at, rows, multi, flats, hang, stand, shadow: null, tint: null };
    this.cache.set(m, e); if (this.cache.size > 3) { const [k, o] = this.cache.entries().next().value; if (o.shadow) o.shadow.width = o.shadow.height = 0; this.cache.delete(k); }
    return e;
  }

  /** Rod racks are drawn ROD_DROP px lower than their anchor (their base line stays put for sorting, shadows and the anchor tests). */
  rodShift(b) { return b.furn && ROD_RACK.test(b.s === b.o && '' || b.name || b.o?.name || '') ? ROD_DROP : 0; }
  fsheet(v) { return v.grade && !v.grade.identity ? gradeImage(this.fimg, v.grade, 'map') : this.fimg; }
  /** A rug sheet picture is 3x3 squares: corners and borders are kept, the plain field repeats, the medallion sits in the middle. */
  _rug(ctx, b, cam, img) {
    const { s } = b, X = b.X - cam.x, Y = b.Y - cam.y, W = b.w, H = b.h, C = Math.min(40, W / 2, H / 2), d = (sx, sy, sw, sh, x, y, w, h) => ctx.drawImage(img, s.x + sx, s.y + sy, sw, sh, X + x, Y + y, w, h);
    const span = (n) => { const o = []; for (let i = C; i < n - C; i += 20) o.push([i, Math.min(20, n - C - i)]); return o; }, xs = span(W), ys = span(H);
    for (const [y, h] of ys) for (const [x, w] of xs) d(C, C, w, h, x, y, w, h);
    for (const [x, w] of xs) { d(C, 0, w, C, x, 0, w, C); d(C, 192 - C, w, C, x, H - C, w, C); }
    for (const [y, h] of ys) { d(0, C, C, h, 0, y, C, h); d(192 - C, C, C, h, W - C, y, C, h); }
    d(0, 0, C, C, 0, 0, C, C); d(192 - C, 0, C, C, W - C, 0, C, C); d(0, 192 - C, C, C, 0, H - C, C, C); d(192 - C, 192 - C, C, C, W - C, H - C, C, C);
    if (Math.min(W, H) >= 128) d(60, 60, 72, 72, W / 2 - 36, H / 2 - 36, 72, 72);
  }
  _furn(ctx, b, cam, img, v = null) { if (b.o.rug) { this._rug(ctx, b, cam, img); return; } ctx.drawImage(img, b.s.x, b.s.y, b.s.w, b.s.h, b.X - cam.x, b.Y - cam.y + this.rodShift(b), b.s.w, b.s.h);
    if (b.s.lit && img !== this.fimg && v && lampLevel(v.minute ?? 0)) for (const [x, y, w, h] of b.s.lit) ctx.drawImage(this.fimg, b.s.x + x, b.s.y + y, w, h, b.X - cam.x + x, b.Y - cam.y + y, w, h); } // lamp glass keeps its own light
  /** A visiting piece that is not in the map (the scheduled merchant ship): drawn here, then sorted against people like any furniture. */
  drawGuest(ctx, v, name, x, y, w, h) {
    const s = this.furn[name], foot = Math.round((y + h) * TILE), q = this.still?.() ? 0 : Math.round(Math.sin((v.ms || 0) / 1100)), b = (this.guest = { furn: true, map: v.map, o: { name, w, h }, s, X: Math.round(x * TILE + (w * TILE - s.w) / 2), Y: foot - 5 - s.h + q, w: s.w, h: s.h, foot });
    ctx.globalAlpha = 0.24; ctx.drawImage(this.tinted(this.fimg, '#121834'), s.x, s.y, s.w, s.h, b.X - v.cam.x + 12, b.Y - v.cam.y + 7, s.w, s.h); ctx.globalAlpha = 1; this._furn(ctx, b, v.cam, this.fsheet(v), v);
  }
  /** Raised ground in view: ledges, cliffs, stairs (under everything that stands). */
  drawTerrain(ctx, v) {
    if (!this.ready || !this.cliffs) return;
    const e = this.scene(v), img = v.grade && !v.grade.identity ? gradeImage(this.cimg, v.grade, 'map') : this.cimg, W = ctx.canvas.width, H = ctx.canvas.height;
    for (const p of e.land) { const s = this.cliffs[p.key], x = p.X - v.cam.x, y = p.Y - v.cam.y; if (s && x > -TILE && x < W && y > -s.h && y < H) ctx.drawImage(img, s.x + p.col * TILE, s.y, TILE, s.h, x, y, TILE, s.h); }
  }
  /** Furniture in view: rugs, then the room's contact shadows, then standing pieces back to front. */
  drawFurniture(ctx, v) {
    if (!this.ready || !this.furn) return;
    const e = this.scene(v), img = this.fsheet(v), W = ctx.canvas.width, H = ctx.canvas.height, vis = (b) => b.X + b.w > v.cam.x && b.X < v.cam.x + W && b.Y + b.h > v.cam.y && b.Y < v.cam.y + H;
    for (const b of e.flats) if (vis(b)) this._furn(ctx, b, v.cam, img);
    if (isIndoor(v.map.name)) { this._sideWalls(ctx, v); e.room ||= this._room(v, e); ctx.drawImage(e.room, -v.cam.x, -v.cam.y); }
    for (const b of e.hang) if (vis(b)) { ctx.fillStyle = 'rgba(18,24,52,0.24)'; ctx.fillRect(b.X - v.cam.x + b.s.b[0] + 3, b.Y - v.cam.y + 5, b.s.b[1] - b.s.b[0], b.h - 2); this._furn(ctx, b, v.cam, img); } // thin wall shadow
    this.plots?.(ctx, v);
    for (const b of e.stand) if (vis(b)) { if (b.s.afloat) { const q = this.still?.() ? 0 : Math.round(Math.sin((v.ms || 0) / 820 + b.X * 0.7)); this._furn(ctx, b, { x: v.cam.x, y: v.cam.y - q }, img, v); continue; } this._furn(ctx, b, v.cam, img, v); if (isAlive(b.o.name)) drawAlive(ctx, b, b.X - v.cam.x, b.Y - v.cam.y, this.still?.() ? 0 : v.ms || 0); }
  }
  /** Rooms end at the map edge: a thin wall top on the left and right shows what the furniture there leans against. */
  _sideWalls(ctx, v) {
    const m = v.map, byId = v.tileset.byId, C = v.cam, T = 10, W = m.width * TILE, R = (x, y, w, h, c) => { ctx.fillStyle = this.hex(v, c); ctx.fillRect(x - C.x, y - C.y, w, h); };
    if (C.x >= 0 && C.x + ctx.canvas.width <= W) return;
    for (const l of [true, false]) for (let y = Math.max(0, Math.floor(C.y / TILE)); y < m.height && y * TILE < C.y + ctx.canvas.height; y++) {
      if (!byId.get(m.tile('ground', l ? 0 : m.width - 1, y))) continue; const x = l ? -T : W, Y = y * TILE;
      R(x, Y, T, TILE, '#5c4a58'); R(l ? x : x + T - 2, Y, 2, TILE, '#3a2e44'); R(l ? -3 : W + 1, Y, 2, TILE, l ? '#9a8078' : '#7c6668'); R(l ? -1 : W, Y, 1, TILE, '#3a2e44'); // wall top, outer edge, lit inner edge, seam
    }
  }
  /** Indoor planes: skirting board on every wall face, a soft dark strip where wall meets floor, contact + cast shadow per piece, window light. */
  _room(v, e) {
    const m = v.map, byId = v.tileset.byId, c = document.createElement('canvas'); c.width = m.width * TILE; c.height = m.height * TILE; const g = c.getContext('2d'), N = (l, x, y) => byId.get(m.tile(l, x, y))?.name || '';
    const face = (x, y) => WALLISH.test(N('ground', x, y)) && !/cavewall/.test(N('ground', x, y)), sh = (a) => `rgba(18,24,52,${a})`;
    for (let y = 0; y < m.height - 1; y++) for (let x = 0; x < m.width; x++) {
      if (!face(x, y) || face(x, y + 1) || !N('ground', x, y + 1)) continue;
      const X = x * TILE, Y = (y + 1) * TILE, door = /door|lift|stairs/.test(N('decoration', x, y));
      if (!door) { g.fillStyle = 'rgba(255,240,208,0.42)'; g.fillRect(X, Y - 11, TILE, 2); g.fillStyle = sh(0.22); g.fillRect(X, Y - 9, TILE, 7); g.fillStyle = sh(0.62); g.fillRect(X, Y - 2, TILE, 2); } // skirting board
      for (const [d, h, a] of [[0, 3, 0.4], [3, 4, 0.27], [7, 5, 0.17], [12, 7, 0.09]]) { g.fillStyle = sh(a); g.fillRect(X, Y + d, TILE, h); } // where wall meets floor
    }
    for (let y = 0; y < m.height; y++) for (let x = 1; x < m.width; x++) if (face(x - 1, y) && !face(x, y) && N('ground', x, y)) // a wall on the left keeps the light off the floor beside it
      for (const [d, w, a] of [[0, 4, 0.3], [4, 6, 0.18], [10, 8, 0.09]]) { const top = face(x - 1, y - 1) || !m.inBounds(x, y - 1) ? 0 : d; g.fillStyle = sh(a); g.fillRect(x * TILE + d, y * TILE + top, w, TILE - top); }
    const lay = document.createElement('canvas'); lay.width = c.width; lay.height = c.height; const q = lay.getContext('2d'); q.fillStyle = '#000';
    for (const b of e.stand) { const x0 = b.X + b.s.b[0] + 1, x1 = b.X + b.s.b[1], y = b.at; q.beginPath(); q.moveTo(x0, y); q.lineTo(x1, y); q.lineTo(x1 + 11, y + 6); q.lineTo(x1 + 11, y - 12); q.lineTo(x1, y - 22); q.lineTo(x0, y - 22); q.fill(); q.fillRect(x0 + 6, y, x1 - x0, 5); }
    q.globalCompositeOperation = 'source-in'; q.fillStyle = 'rgb(18,24,52)'; q.fillRect(0, 0, lay.width, lay.height); g.globalAlpha = 0.27; g.drawImage(lay, 0, 0); g.globalAlpha = 1;
    for (const b of e.stand) { g.fillStyle = sh(0.42); g.fillRect(b.X + b.s.b[0] + 1, b.at - 1, b.s.b[1] - b.s.b[0] - 1, 3); } // tight contact line
    for (const b of e.stand) if (/sofa|couch/.test(b.o.name)) { // grounded floor shadow under couches: soft pool in front of and under the base
      const x0 = b.X + b.s.b[0] - 2, x1 = b.X + b.s.b[1] + 4, y = b.at;
      for (const [inset, dy, hh, a] of [[0, -2, 9, 0.16], [3, -1, 7, 0.2], [6, 0, 5, 0.24]]) { g.fillStyle = sh(a); g.fillRect(x0 + inset, y + dy, x1 - x0 - inset * 2, hh); }
    }
    for (const b of e.stand) if (b.back) { g.save(); g.beginPath(); g.rect(b.X, 0, b.w + 12, b.back - 1); g.clip(); g.globalAlpha = 0.24; g.drawImage(this.tinted(this.fimg, '#121834'), b.s.x, b.s.y, b.s.w, b.s.h, b.X + 6, b.Y + 3, b.w, b.h); g.restore(); } // soft shadow on the wall behind
    for (const b of e.stand) if (b.side) { const x = b.side < 0 ? b.X + b.s.v[0] : b.X + b.s.v[1], h = Math.min(b.h, 40); for (const [d, a] of [[3, 0.3], [7, 0.16]]) { g.fillStyle = sh(a); g.fillRect(b.side < 0 ? x : x - d, b.at - h, d, h + 4); } } // and where it touches the side wall
    for (const [x, y] of windowsOf(m, N)) { // daylight falls in a slanted pane on the floor and a faint shaft down the wall
      const X = x * TILE + 12, F = floorBelow(m, face, x, y) * TILE; if (!F) continue; const col = LIGHT[v.phase] || LIGHT.day;
      for (const [i, a] of [[0, 1], [6, 0.7]]) { g.fillStyle = `rgba(${col},${0.13 * a})`; g.beginPath(); g.moveTo(X + 16 - i, F + 6); g.lineTo(X + 56 + i, F + 6); g.lineTo(X + 88 + i, F + 74 + i); g.lineTo(X + 40 - i, F + 74 + i); g.fill(); }
      g.fillStyle = `rgba(${col},0.07)`; g.beginPath(); g.moveTo(X, F - 60); g.lineTo(X + 40, F - 60); g.lineTo(X + 56, F + 6); g.lineTo(X + 16, F + 6); g.fill();
    }
    lay.width = lay.height = 0; return c;
  }

  /** Light on a building, cut to its own outline: warm top of the roof, cool band under the eave, cooler right side, grounded base. */
  _facade(v, o) {
    const ts = v.tileset1x || v.tileset, S = ts.size, w = o.w * TILE, h = o.h * TILE, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    for (const q of o.cells) { const t = ts.byId.get(q.id), im = t && ts.images.get(t.sheet); if (im) g.drawImage(im, (t.index % ts.columns) * S, Math.floor(t.index / ts.columns) * S, S, S, (q.x - o.x) * TILE, (q.y - o.y) * TILE, TILE, TILE); }
    const l = document.createElement('canvas'); l.width = w; l.height = h; const k = l.getContext('2d'), cool = (a) => `rgba(18,24,52,${a})`, eave = /^x_city_|office|hq|tower|lighthouse/.test(o.name) ? 0 : (roofRows(o) || 0) * TILE; // flat roofs have no eave
    const fill = (x0, y0, x1, y1, stops, X, Y, W, H) => { const G = k.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, s]) => G.addColorStop(p, s)); k.fillStyle = G; k.fillRect(X, Y, W, H); };
    if (eave) { fill(0, 0, 0, eave, [[0, 'rgba(255,232,180,0.2)'], [0.45, 'rgba(255,232,180,0.05)'], [0.55, cool(0)], [1, cool(0.12)]], 0, 0, w, eave); fill(0, eave, 0, eave + 34, [[0, cool(0.3)], [0.35, cool(0.16)], [1, cool(0)]], 0, eave, w, 34); }
    fill(0, h - 40, 0, h, [[0, cool(0)], [0.75, cool(0.13)], [1, cool(0.3)]], 0, h - 40, w, 40); fill(w * 0.62, 0, w, 0, [[0, cool(0)], [1, cool(0.13)]], 0, eave, w, h - eave);
    k.globalCompositeOperation = 'destination-in'; k.drawImage(c, 0, 0); c.width = c.height = 0; return l;
  }
  /** Far air: the top of an outdoor view is a touch cooler and paler, the near edge a touch deeper, like a camera tilted at the ground. */
  drawAir(ctx, v) {
    if (!this.ready || isCovered(v.map.name)) return;
    const W = ctx.canvas.width, H = ctx.canvas.height, k = W + 'x' + H;
    if (this._airK !== k) { this._airK = k; const g = (this._air = ctx.createLinearGradient(0, 0, 0, H)); g.addColorStop(0, 'rgba(176,204,236,0.13)'); g.addColorStop(0.3, 'rgba(176,204,236,0)'); g.addColorStop(0.8, 'rgba(24,26,62,0)'); g.addColorStop(1, 'rgba(24,26,62,0.09)'); }
    ctx.fillStyle = this._air; ctx.fillRect(0, 0, W, H);
  }
  drawFacades(ctx, v) {
    if (!this.ready || isIndoor(v.map.name)) return;
    const W = ctx.canvas.width, H = ctx.canvas.height;
    for (const o of this.scene(v).multi) { if (o.t.category !== 'building' || o.w < 3 || o.h < 3) continue; const x = o.x * TILE - v.cam.x, y = o.y * TILE - v.cam.y; if (x > W || y > H || x + o.w * TILE < 0 || y + o.h * TILE < 0) continue; ctx.drawImage(o._lit ||= this._facade(v, o), x, y); }
  }

  /** The city far below a roof terrace, and the edge of the building it stands on. false = not such a map. */
  drawSkyline(ctx, v, x0, y0, x1, y1) {
    const m = v.map; if (!SKYLINE.test(m.name) || !this.skins?.roofs_00) return false;
    const img = v.grade && !v.grade.identity ? gradeImage(this.simg, v.grade, 'map') : this.simg, z = v.zoom, D = TILE * z, R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect((x - v.cam.x) * z, (y - v.cam.y) * z, w * z, h * z); }, W = m.width * TILE, H = m.height * TILE, q = (n) => ((n % 4) + 4) % 4;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!m.inBounds(x, y)) { const s = this.skins[`roofs_${q(x)}${q(y)}`]; ctx.drawImage(img, s[0], s[1], TILE, TILE, (x * TILE - v.cam.x) * z, (y * TILE - v.cam.y) * z, D, D); }
    const lit = lampLevel(v.minute ?? 0); if (lit) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!m.inBounds(x, y)) for (let i = 0; i < 5; i++) if (hash(x, y, 200 + i) < 0.7) { const a = x * TILE + Math.floor(hash(x, y, 210 + i) * 14) * 4 + 4, b = y * TILE + Math.floor(hash(x, y, 220 + i) * 14) * 4 + 4; R(a - 3, b - 3, 10, 10, `rgba(255,190,96,${0.16 * lit})`); R(a, b, 4, 4, `rgba(255,214,130,${0.85 * lit})`); } // lit windows and street lamps down there
    for (let i = 0; i < 4; i++) R(W + 8, 24 + i * 8, 12 + (3 - i) * 14, H + 40 - i * 8, 'rgba(18,24,52,0.13)'); // the tower's own shade on the streets
    R(-8, -8, W + 16, 8, this.hex(v, '#d8cdb8')); R(-8, -8, 8, H + 16, this.hex(v, '#d8cdb8')); R(W, -8, 8, H + 16, this.hex(v, '#a89c98')); R(-8, H, W + 16, 8, this.hex(v, '#efe2c6')); // coping
    R(-8, H + 8, W + 16, 74, this.hex(v, '#8f8794')); R(-8, H + 8, W + 16, 6, this.hex(v, '#5a5470')); for (let x = 12; x < W - 20; x += 32) { R(x, H + 26, 20, 38, this.hex(v, '#565676')); R(x + 2, H + 28, 16, 34, this.hex(v, '#7a9cb8')); R(x + 2, H + 28, 5, 34, this.hex(v, '#9cbccc')); } R(-8, H + 78, W + 16, 4, this.hex(v, '#5a5470'));
    return true;
  }

  /** Tile-drawn lab equipment of the old laboratories (no picture of its own in the kit): px to push it against its wall, [dx, dy]. */
  nudge(m, byId, x, y) {
    const n = byId.get(m.tile('decoration', x, y))?.name || '';
    if (WALL_DECOR.test(n)) { const k = y * 4096 + x, c = (m._v2nudge ||= new Map()); if (c.has(k)) return c.get(k); const r = wallDecorOffset(m, byId, x, y); c.set(k, r); return r; }
    if (!OLD_LAB.test(n)) return null; const k = y * 4096 + x, c = (m._v2nudge ||= new Map()); if (c.has(k)) return c.get(k);
    const wall = (a, b) => /wall/.test(byId.get(m.tile('ground', a, b))?.name || ''), p = /_(\d)_(\d)$/.exec(n), bed = /bed/.test(n), head = p ? y - +p[/^wl_tank/.test(n) ? 2 : 1] : y; // (tanks are numbered column_row) first row it stands on
    const dy = !wall(x, head) && wall(x, head - 1) ? (bed ? -10 : -28) : 0, dx = !/console|plant/.test(n) || wall(x, y) ? 0 : wall(x - 1, y) && !wall(x + 1, y) ? -5 : wall(x + 1, y) && !wall(x - 1, y) ? 5 : 0, r = dx || dy ? [dx, dy] : null; c.set(k, r); return r;
  }
  sheet(v) { return v.grade && !v.grade.identity ? gradeImage(this.trees, v.grade, 'map') : this.trees; }

  drawTree(ctx, v, b, cam, img) {
    const { s } = b, X = b.X - cam.x, Y = b.Y - cam.y, o = v.wind?.on ? canopyOffset(b.t.x, b.t.y, v.wind.s, v.wind.k) : 0;
    if (!o) { ctx.drawImage(img, s.x, s.y, s.w, s.h, X, Y, s.w, s.h); return; }
    const a = Math.round(s.h * 0.34), c = Math.round(s.h * 0.62), h = o > 0 ? Math.ceil(o / 2) : Math.floor(o / 2); // crown leans, trunk stands still
    ctx.drawImage(img, s.x, s.y, s.w, a, X + o, Y, s.w, a);
    ctx.drawImage(img, s.x, s.y + a, s.w, c - a, X + h, Y + a, s.w, c - a);
    ctx.drawImage(img, s.x, s.y + c, s.w, s.h - c, X, Y + c, s.w, s.h - c);
  }

  /** All trees in view, back to front (static pass, before the characters). */
  drawTrees(ctx, v, y0, y1) {
    if (!this.ready) return;
    const e = this.scene(v), img = this.sheet(v), W = ctx.canvas.width;
    for (let y = y0; y <= y1 + 2; y++) for (const b of e.rows.get(y) || []) if (b.X + b.w > v.cam.x && b.X < v.cam.x + W) this.drawTree(ctx, v, b, v.cam, img);
  }

  /** Redraw what stands in front of an actor over it, then its silhouette where it is hidden (player only). */
  cover(r, v, a) {
    if (!this.ready || a._swim) return;
    const e = this.scene(v), w = a.w || TILE, h = a.h || 96, x0 = a.px + (TILE - w) / 2, y0 = a.py + TILE - h, hit = new Set();
    for (let cy = Math.floor(y0 / TILE); cy * TILE < y0 + h; cy++) for (let cx = Math.floor(x0 / TILE); cx * TILE < x0 + w; cx++) for (const b of e.at.get(cx + ',' + cy) || []) if (b.foot > a.feet + 1) hit.add(b);
    const gu = this.guest; if (gu && gu.map === v.map && gu.foot > a.feet + 1 && gu.X < x0 + w && gu.X + gu.w > x0 && gu.Y < y0 + h && gu.Y + gu.h > y0) hit.add(gu);
    if (!hit.size) return;
    const t = (this._tmp ||= document.createElement('canvas')); if (t.width !== w || t.height !== h) { t.width = w; t.height = h; } const g = t.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false; g.clearRect(0, 0, w, h);
    const cam = { x: x0, y: y0 }, img = this.sheet(v), keep = r.ctx;
    for (const b of [...hit].sort((p, q) => p.foot - q.foot)) {
      if (b.tree) { this.drawTree(g, v, b, cam, img); continue; }
      if (b.furn) { this._furn(g, b, cam, this.fsheet(v), v); continue; }
      r.ctx = g; try { for (const c of b.o.cells) if (Math.abs(c.x * TILE - x0) < TILE + w && c.y * TILE < y0 + h && (c.y + 1) * TILE > y0) r.tile({ ...v, cam, zoom: 1 }, v.map.tile(c.layer, c.x, c.y), c.x, c.y); if (b.o._lit) g.drawImage(b.o._lit, b.X - x0, b.Y - y0); } finally { r.ctx = keep; }
    }
    const z = v.zoom, X = (x0 - v.cam.x) * z, Y = (y0 - v.cam.y) * z;
    keep.drawImage(t, 0, 0, w, h, X, Y, w * z, h * z);
    if (!a.player || !a.img) return;
    g.globalCompositeOperation = 'source-in'; const k = a.sheetScale || 1;
    g.drawImage(this.tinted(a.img), a.col * w * k, a.row * h * k, w * k, h * k, 0, -(a.lift || 0), w, h);
    keep.globalAlpha = 0.5; keep.drawImage(t, 0, 0, w, h, X, Y, w * z, h * z); keep.globalAlpha = 1;
  }

  /** Flat cool copy of a sprite sheet (silhouettes and thrown shadows). */
  tinted(img, colour = '#2a3170') {
    let m = this._sil.get(img); if (!m) this._sil.set(img, m = {}); if (m[colour]) return m[colour];
    const c = document.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height; const g = c.getContext('2d');
    g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); return (m[colour] = c);
  }

  // ---- shadows ----------------------------------------------------------------------------------------------------
  _bake(v, e) {
    const m = v.map, byId = v.tileset.byId, ts = v.tileset1x || v.tileset, S = ts.size, mg = hasBeyond(m.name) ? [MARGIN.x * TILE / 2, MARGIN.y * TILE / 2] : [0, 0], w = (m.width * TILE) / 2 + mg[0] * 2, h = (m.height * TILE) / 2 + mg[1] * 2; e.shOff = mg;
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
    const [M, g] = mk(), [A, a] = mk(), [out, o] = mk(); g.fillStyle = a.fillStyle = '#000'; const home = () => g.setTransform(1, 0, 0, 1, mg[0], mg[1]); home(); a.setTransform(1, 0, 0, 1, mg[0], mg[1]);
    const cast = (img, sx, sy, sw, sh, X, foot, dw, dh, k = 1) => { // picture laid on the ground: height -> right and down
      g.setTransform(0.5, 0, -SUN.dx * k * 0.5, -SUN.dy * k * 0.5, (X + SUN.dx * k * dh) / 2 + mg[0], (foot + SUN.dy * k * dh) / 2 + mg[1]); g.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh); home(); };
    const pad = (cx, y, rw, rh) => { for (let i = -rh; i <= rh; i += 2) { const q = Math.round((rw * Math.sqrt(1 - (i / (rh + 1)) ** 2)) / 2) * 2; a.fillRect((cx - q) / 2, (y + i) / 2, q, 1); } };
    const seen = new Set();
    for (const b of e.objs) if (b.tree) { if (b.t.out && decoBeyond(m, byId, b.t.x, b.t.y + 1) && decoBeyond(m, byId, b.t.x + 1, b.t.y) && b.t.kind !== 'snow') continue; const below = m.code(b.t.x, b.t.y + 1), right = m.code(b.t.x + b.t.cols, b.t.y), under = isTreeTile(byId.get(m.tile('decoration', b.t.x, b.t.y + 1))?.name) && isTreeTile(byId.get(m.tile('decoration', b.t.x + b.t.cols, b.t.y))?.name);
      if (under && below === 1 && right === 1) continue; // deep in the forest: never seen
      cast(this.trees, b.s.x, b.s.y, b.s.w, b.s.h, b.X, b.foot - 5, b.w, b.h, 0.62); pad(b.X + b.w / 2 + 2, b.foot - 5, b.big ? 18 : 13, 4); }
    for (const b of e.stand) { // outdoor props: their own silhouette laid on the ground
      if (b.s.ghost) continue; if (b.s.afloat) { const d = Math.min(12, 5 + b.o.h * 2); g.drawImage(this.fimg, b.s.x, b.s.y, b.s.w, b.s.h, (b.X + d) / 2, (b.Y + d * 0.6) / 2, b.w / 2, b.h / 2); continue; } // hulls: the shade lies on the water beside them
      cast(this.fimg, b.s.x, b.s.y, b.s.w, b.s.h, b.X, b.at - 2, b.w, b.h, 0.72); const c = (b.s.b[0] + b.s.b[1]) / 2, half = (b.s.b[1] - b.s.b[0]) / 2; if (half < 30) pad(b.X + c + 2, b.at - 1, half + 3, 3); else a.fillRect((b.X + b.s.b[0]) / 2, b.at / 2 - 1, half, 2);
    }
    for (const b of e.multi) { // buildings and big props: a solid block swept away from the sun
      for (const c of b.cells) seen.add(c.x + ',' + c.y);
      if (b.t.walkable !== false && b.t.collision === 'walk' || FLAT.test(b.name) || !b.cells.some((c) => m.code(c.x, c.y) === 1)) continue;
      const house = b.t.category === 'building' && b.w >= 3 && b.h >= 3;
      if (!house) { for (const c of b.cells) { const t = ts.byId.get(c.id), im = t && ts.images.get(t.sheet); if (im) cast(im, (t.index % ts.columns) * S, Math.floor(t.index / ts.columns) * S, S, S, c.x * TILE + SUN.dx * 0.62 * (b.h - 1 - c.r) * TILE, (b.y + b.h) * TILE - 4 + SUN.dy * 0.62 * (b.h - 1 - c.r) * TILE, TILE, TILE, 0.62); } continue; }
      const H = Math.min(116, b.h * TILE * 0.36), D = Math.min(b.h - 2, 3) * TILE * 0.72, x0 = (b.x * TILE + 6) / 2, x1 = ((b.x + b.w) * TILE - 6) / 2, y1 = ((b.y + b.h) * TILE - 2) / 2, yb = y1 - D / 2, qx = (H * SUN.dx) / 2, qy = (H * SUN.dy) / 2;
      for (let i = 0; i <= qx; i++) { const f = i / qx; g.fillRect(Math.round(x0 + i), Math.round(yb + qy * f), Math.round(x1 - x0), Math.round(y1 - yb)); }
      a.fillRect(x0 - 1, y1 - 2, x1 - x0 + 3, 5); a.fillRect(x1, yb, 3, y1 - yb + 2);
    }
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { // single-square props
      const id = m.tile('decoration', x, y), t = id && ts.byId.get(id); if (!t || seen.has(x + ',' + y) || isTreeTile(t.name) || this.furnName(t) || this.terrain(t) || FLAT.test(t.name) || t.collision === 'walk' || m.code(x, y) === 0) continue;
      const im = ts.images.get(t.sheet); if (!im) continue; const wide = /fence|hedge|bench|planter|stall/.test(t.name);
      cast(im, (t.index % ts.columns) * S, Math.floor(t.index / ts.columns) * S, S, S, x * TILE, (y + 1) * TILE - (wide ? 6 : 5), TILE, TILE, 0.8); if (!wide) pad(x * TILE + 34, (y + 1) * TILE - 5, /lamp|sign|lantern/.test(t.name) ? 8 : 20, 3);
    }
    o.globalAlpha = SUN.rim; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { o.globalCompositeOperation = 'source-over'; o.globalAlpha = SUN.rim / 2.4; o.drawImage(M, i, j); }
    o.globalAlpha = SUN.core; o.drawImage(M, 0, 0); o.globalAlpha = SUN.ao; o.drawImage(A, 0, 0); o.globalAlpha = 1;
    for (const c of [M, A]) c.width = c.height = 0;
    return out;
  }

  /** Ground life on plain grass (picture only, never solid): tufts, clover and tiny blooms gather in drifts, open lawn stays open. */
  _scatter(v) {
    const m = v.map, byId = v.tileset.byId, list = [];
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
      const n = byId.get(m.tile('ground', x, y))?.name || ''; const dry = /^sand_\d$/.test(n) ? 10 : /^mud_\d$/.test(n) && regionKind(m.name, 'leaf') === 'ember' ? 20 : /^cave_\d$/.test(n) ? 30 : 0; // shells, fallen leaves, pebbles
      if (dry && !m.tile('decoration', x, y) && m.code(x, y) === 0) { for (let i = 0; i < 2; i++) if (hash(x, y, 80 + i) < 0.09 + 0.16 * Math.max(0, grove(x / 3 + 70, y / 2.4 + 31) - 0.4)) list.push({ x: x * TILE + 8 + Math.floor(hash(x, y, 90 + i) * 46), y: y * TILE + 14 + Math.floor(hash(x, y, 100 + i) * 44), k: dry + Math.floor(hash(x, y, 110 + i) * 4) }); continue; }
      if (!/^grass(_\d+|_dark_\d+)?$/.test(n) || m.tile('decoration', x, y) || m.code(x, y) !== 0) continue;
      const g = grove(x / 3.2 + 40, y / 2.6 + 9), dark = n.includes('dark'); if (g < 0.34) continue;
      for (let i = 0; i < 3; i++) { const h = hash(x, y, 20 + i); if (h < (g - 0.3) * 1.5) list.push({ x: x * TILE + 6 + Math.floor(hash(x, y, 30 + i) * 50), y: y * TILE + 12 + Math.floor(hash(x, y, 40 + i) * 46), k: g > 0.62 && hash(x, y, 50 + i) < 0.3 ? 2 + Math.floor(hash(x, y, 60 + i) * 3) : hash(x, y, 70 + i) < 0.75 ? 0 : 1, dark }); }
    }
    return list.sort((p, q) => p.y - q.y);
  }
  drawScatter(ctx, v) {
    if (!this.ready || isIndoor(v.map.name)) return;
    const e = this.scene(v); e.scatter ||= this._scatter(v); const X = v.cam.x, Y = v.cam.y, W = ctx.canvas.width, H = ctx.canvas.height, R = (x, y, w, h, c) => { ctx.fillStyle = this.hex(v, c); ctx.fillRect(x, y, w, h); };
    for (const s of e.scatter) { const x = s.x - X, y = s.y - Y; if (x < -12 || y < -12 || x > W + 12 || y > H + 12) continue;
      const lo = s.dark ? '#3a6c48' : '#4c8446', hi = s.dark ? '#7ab466' : '#a8d070';
      if (s.k >= 10) { const q = s.k % 10, p = Math.floor(s.k / 10);
        if (p === 1 && q === 0) { R(x - 4, y, 9, 2, '#b79a70'); R(x - 4, y - 4, 8, 4, '#f0dfc4'); R(x - 2, y - 6, 4, 2, '#f6ead6'); R(x - 2, y - 4, 1, 4, '#d3a890'); R(x + 1, y - 4, 1, 4, '#d3a890'); } // shell
        else if (p === 1 && q === 1) { R(x - 6, y - 2, 13, 3, '#c98a62'); R(x - 1, y - 7, 3, 6, '#c98a62'); R(x - 3, y, 7, 3, '#c98a62'); R(x - 5, y + 2, 3, 3, '#a86a50'); R(x + 3, y + 2, 3, 3, '#a86a50'); R(x - 5, y - 2, 6, 1, '#ecc094'); R(x - 1, y - 7, 1, 7, '#ecc094'); R(x - 1, y - 1, 2, 2, '#ecc094'); } // starfish
        else if (p === 1 && q === 2) { R(x - 9, y + 1, 19, 2, '#b79a70'); R(x - 9, y - 2, 18, 3, '#a98a6c'); R(x - 8, y - 3, 14, 2, '#cdb292'); R(x + 3, y - 6, 2, 4, '#a98a6c'); } // driftwood
        else if (p === 2 && q < 3) { const c = ['#c86e40', '#d8a050', '#a64c3c'][q]; R(x - 3, y - 1, 7, 2, '#5a4048'); R(x - 3, y - 3, 6, 2, c); R(x - 1, y - 4, 3, 1, c); R(x + 6, y - 6, 4, 2, c); } // leaves
        else { const [lo, md, hi] = p === 1 ? ['#a58a66', '#c4ab86', '#e6d4a8'] : p === 2 ? ['#54454c', '#8a7470', '#a8928a'] : ['#50485f', '#8f889c', '#b8b0bc']; R(x - 5, y, 11, 2, lo); R(x - 5, y - 4, 10, 4, md); R(x - 4, y - 6, 8, 2, md); R(x - 4, y - 5, 5, 2, hi); if (q & 1) { R(x + 8, y + 3, 6, 1, lo); R(x + 8, y, 6, 3, md); R(x + 8, y, 3, 1, hi); } } // pebbles
      } else if (s.k === 0) { R(x - 5, y - 4, 2, 5, lo); R(x - 3, y - 7, 2, 8, hi); R(x, y - 9, 2, 10, lo); R(x + 1, y - 9, 1, 6, hi); R(x + 3, y - 6, 2, 7, hi); R(x + 5, y - 3, 2, 4, lo); } // tuft
      else if (s.k === 1) { R(x - 5, y - 2, 4, 3, lo); R(x - 1, y - 5, 4, 3, hi); R(x + 2, y - 1, 4, 3, lo); R(x - 5, y - 2, 2, 1, hi); R(x + 2, y - 1, 2, 1, hi); } // clover
      else { const c = ['#f3ead2', '#f0cf6a', '#c9aee8'][s.k - 2]; R(x, y - 3, 1, 5, lo); R(x - 2, y - 6, 5, 3, c); R(x - 1, y - 7, 3, 5, c); R(x, y - 5, 1, 1, '#d99a48'); } // bloom
    }
  }

  /** Thrown + contact shadows, right after the ground layer. */
  drawShadows(ctx, v) {
    if (!this.ready || isIndoor(v.map.name)) return;
    const e = this.scene(v); if (!e.shadow) e.shadow = this._bake(v, e);
    const night = v.grade?.name?.startsWith('night'), col = night ? 'rgb(10,12,44)' : 'rgb(18,24,52)', z = v.zoom, W = ctx.canvas.width / z, H = ctx.canvas.height / z;
    if (e.tint !== col) { const g = e.shadow.getContext('2d'); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, e.shadow.width, e.shadow.height); e.tint = col; }
    const cx = Math.floor(v.cam.x / 2) * 2, cy = Math.floor(v.cam.y / 2) * 2;
    ctx.globalAlpha = night ? 0.7 : 1; ctx.drawImage(e.shadow, cx / 2 + e.shOff[0], cy / 2 + e.shOff[1], W / 2 + 2, H / 2 + 2, (cx - v.cam.x) * z, (cy - v.cam.y) * z, (W + 4) * z, (H + 4) * z); ctx.globalAlpha = 1;
  }

  /** One actor: tight contact shadow + its own picture thrown to the lower right. */
  actorShadow(ctx, v, a) {
    if (!this.ready || !a.img) return;
    if (!isIndoor(v.map.name)) for (const b of this.scene(v).at.get(Math.floor((a.px + TILE / 2) / TILE) + ',' + Math.floor((a.py + TILE - 6) / TILE)) || []) if (b.foot > a.feet + 1) return; // behind a roof or crown: its shadow is hidden too
    const z = v.zoom, w = a.w || TILE, h = a.h || 96, k = a.sheetScale || 1, X = (a.px - v.cam.x) * z, foot = (a.py + TILE - 6 - v.cam.y) * z, out = !isIndoor(v.map.name), L = out ? 0.6 : 0.34, up = a.lift || 0;
    const S = this.tinted(a.img, '#121834');
    ctx.save(); ctx.globalAlpha = out && !v.grade?.name?.startsWith('night') ? 0.3 : 0.2;
    ctx.setTransform(1, 0, -SUN.dx * L, -SUN.dy * L, X + ((TILE - w) / 2) * z + SUN.dx * L * h * z + up * z * 0.4, foot + SUN.dy * L * h * z);
    ctx.drawImage(S, a.col * w * k, a.row * h * k, w * k, h * k, 0, 0, w * z, h * z); ctx.restore();
    ctx.fillStyle = 'rgba(18,24,52,0.36)'; const r = Math.round((h <= 64 ? 12 : 14) - up * 0.3);
    for (const [i, q] of [[-2, 0.7], [-1, 0.95], [0, 1], [1, 0.95], [2, 0.7]]) ctx.fillRect(X + (TILE / 2 + 1 - Math.round(r * q)) * z, foot + i * z * 1 + z, Math.round(r * q) * 2 * z, z);
  }

  /** A hex colour under the current time-of-day grade (for props drawn by other modules with rectangles). */
  hex(v, c) {
    const g = v.grade; if (!g || g.identity || !g.lut) return c; const m = (g._hex ||= new Map()); let o = m.get(c); if (o) return o;
    const n = parseInt(c.slice(1), 16), q = lutLookup(g.lut, n >> 16, (n >> 8) & 255, n & 255); m.set(c, o = '#' + q.toString(16).padStart(6, '0')); return o;
  }
  /** Contact and thrown shadow of a one-square box prop drawn by another module. */
  propShadow(ctx, v, x, y) { const z = v.zoom, X = (x * TILE - v.cam.x) * z, Y = ((y + 1) * TILE - v.cam.y) * z; ctx.fillStyle = 'rgba(18,24,52,0.26)'; ctx.beginPath(); ctx.moveTo(X + 6 * z, Y); ctx.lineTo(X + 60 * z, Y - 22 * z); ctx.lineTo(X + 74 * z, Y - 14 * z); ctx.lineTo(X + 74 * z, Y + 6 * z); ctx.lineTo(X + 18 * z, Y + 6 * z); ctx.fill(); }
  /** Design aid (scene.gridfx.on = true; tools/v2_look/shots.mjs --grid): tile squares, solid squares tinted, each character's square and foot point. */
  drawGrid(ctx, v) {
    const z = v.zoom, D = TILE * z, W = ctx.canvas.width, H = ctx.canvas.height, m = v.map; ctx.save();
    for (let y = Math.floor(v.cam.y / TILE); y * TILE < v.cam.y + H / z; y++) for (let x = Math.floor(v.cam.x / TILE); x * TILE < v.cam.x + W / z; x++) {
      if (!m.inBounds(x, y)) continue; const X = (x * TILE - v.cam.x) * z, Y = (y * TILE - v.cam.y) * z, c = m.code(x, y);
      if (c) { ctx.fillStyle = c === 1 ? 'rgba(220,60,80,0.22)' : c === 3 || c === 11 ? 'rgba(60,140,240,0.18)' : 'rgba(250,200,60,0.24)'; ctx.fillRect(X + 1, Y + 1, D - 1, D - 1); }
      ctx.fillStyle = 'rgba(255,255,255,0.34)'; ctx.fillRect(X, Y, D, 1); ctx.fillRect(X, Y, 1, D);
    }
    for (const a of v.actors) { const X = (a.px - v.cam.x) * z, Y = (a.py - v.cam.y) * z; ctx.strokeStyle = a.player ? '#7ff0b0' : '#ffe08a'; ctx.lineWidth = 2; ctx.strokeRect(X + 2, Y + 2, D - 4, D - 4); ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(X + D / 2 - 3, Y + D * 0.92 - 3, 6, 6); }
    ctx.restore();
  }
}
