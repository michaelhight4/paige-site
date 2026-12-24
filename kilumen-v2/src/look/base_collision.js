// Kilumen V2 look: base-only collision (pure). Gary: "we can walk behind stuff and its collision only takes up the base squares
// needed." V1 blocked every square a picture covered. Here the back rows of roofs and the upper square of tall props become
// walkable; the grounded base squares stay solid. A square is only opened when that cannot join two areas V1 kept apart, so no
// story gate, puzzle or one-way ledge can be walked around.
import { Col, WALKABLE } from '../overworld/constants.js?v=v0.2.115-alpha';

/** Tall indoor / street pieces whose upper square is only height, never depth (tables and beds are real depth: not here). */
export const TALL_TOP = /(plant_tall\w*|coat_rack\w*|plant_palm\w*|floor_lamp\w*|goods|shelf|bookcase\w*|bookshelf\w*|cupboard\w*|filing|cooler|pillar|lm_big_tree|lm_clock_tower|x_station_pillar)_(\d+)_(\d+)$/;
const SKIP_MAP = /(hall_int|arena|^fin_|greystone|_cave|lighthouse|stadium_int)/;
const SKIP_BUILDING = /^(cave_entrance|lighthouse|x_city_gate|x_city_stadium|x_city_spire|camp|club_front)/;
const partOf = (n) => /^(.*)_(\d+)_(\d+)$/.exec(n || '');

/** Whole objects on the decoration + overlay layers: [{name, x, y, w, h, t}] (x, y = top-left square; t = a tile of it). */
export function multiTileObjects(map, byId) {
  const objs = new Map();
  for (const layer of ['decoration', 'overlay']) for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const t = byId.get(map.tile(layer, x, y)), m = t && partOf(t.name); if (!m) continue;
    const flip = m[1] === 'hd_cargoship', r = +m[flip ? 3 : 2], c = +m[flip ? 2 : 3], k = m[1] + '|' + (x - c) + ',' + (y - r); let o = objs.get(k);
    if (!o) objs.set(k, o = { name: m[1], x: x - c, y: y - r, w: 1, h: 1, t, cells: [] });
    o.w = Math.max(o.w, c + 1); o.h = Math.max(o.h, r + 1); o.cells.push({ x, y, r, c, layer, id: t.id });
  }
  return [...objs.values()];
}

/** Rows (from the top) of a building that are only roof seen from above: at least 3 rows of footprint always stay solid. */
export function roofRows(o) { return o.t.category !== 'building' || o.w < 3 || o.h < 4 || SKIP_BUILDING.test(o.name) ? 0 : Math.min(2, o.h - 3); }

/** Squares that may open: [{x, y, group}]. */
export function overhangCells(map, byId) {
  const out = [];
  if (SKIP_MAP.test(map.name)) return out;
  for (const o of multiTileObjects(map, byId)) {
    const rows = TALL_TOP.test(o.name + '_0_0') ? o.h - 1 : roofRows(o); if (!rows) continue;
    for (const c of o.cells) if (c.r < rows && map.code(c.x, c.y) === Col.BLOCK) out.push({ x: c.x, y: c.y, group: o });
  }
  for (let y = 0; y < map.height - 1; y++) for (let x = 0; x < map.width; x++) { // lone tree tops over open ground
    if (map.code(x, y) === Col.BLOCK && /^(tree|treed|snowpine|gh_tree)_top$/.test(byId.get(map.tile('overlay', x, y))?.name || '') && !map.tile('decoration', x, y)) out.push({ x, y, group: 'tree' + x + ',' + y });
  }
  return out;
}

/** Label every walkable square with its connected area (ledges, water, gates and walls all separate). */
export function areas(map) {
  const id = new Int32Array(map.width * map.height).fill(-1); let n = 0;
  for (let i = 0; i < id.length; i++) {
    if (id[i] >= 0 || !WALKABLE.has(map.code(i % map.width, (i / map.width) | 0))) continue;
    const q = [i]; id[i] = n;
    while (q.length) { const k = q.pop(), x = k % map.width, y = (k / map.width) | 0;
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (!map.inBounds(a, b)) continue; const j = b * map.width + a; if (id[j] < 0 && WALKABLE.has(map.code(a, b))) { id[j] = n; q.push(j); } } }
    n++;
  }
  return id;
}

/** Open the overhang squares of a map in place. Returns the opened squares. */
export function applyBaseCollision(map, byId) {
  const cand = overhangCells(map, byId); if (!cand.length) return [];
  const used = new Set(); for (const l of [map.warps, map.signs, map.items, map.npcs, map.json?.interact_spots || []]) for (const e of l) used.add(e.x + ',' + e.y);
  for (const g of map.storyGates) for (const c of g.cells || []) used.add(c.x + ',' + c.y);
  const area = areas(map), W = map.width, key = (c) => c.y * W + c.x, open = new Map(cand.filter((c) => !used.has(c.x + ',' + c.y) && c.x > 0 && c.y > 0 && c.x < W - 1 && c.y < map.height - 1).map((c) => [key(c), c]));
  const seen = new Set(), done = [];
  for (const k0 of open.keys()) { // each connected patch of candidates may touch at most one existing area
    if (seen.has(k0)) continue;
    const patch = [k0], touch = new Set(); seen.add(k0);
    for (let i = 0; i < patch.length; i++) { const x = patch[i] % W, y = (patch[i] / W) | 0;
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const j = b * W + a, c = map.code(a, b);
        if (open.has(j)) { if (!seen.has(j)) { seen.add(j); patch.push(j); } } else if (area[j] >= 0) touch.add(area[j]); else if (c !== Col.BLOCK && c !== Col.WATER && c !== Col.DEEP_WATER) touch.add('special' + j); } }
    if (touch.size !== 1 || typeof [...touch][0] === 'string') continue; // sealed off, or it would join two areas
    for (const k of patch) { const x = k % W, y = (k / W) | 0; map.layers.collision[y][x] = Col.WALK; done.push({ x, y }); }
  }
  return done;
}
