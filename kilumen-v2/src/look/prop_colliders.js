// Kilumen V2: tight per-prop sub-tile collision (pure). Gary (Dec 23, 2026): "the actual grid is too large, so some of the
// props take up a square that's massive compared to them ... you can't even get close to the props or get through certain areas."
// The tile grid stays as it is. A blocked square whose only solid content is a standing prop (furniture, lamp, sign, rock,
// tree trunk base...) stops being a full-tile wall for the player: the prop gets a tight rectangle around its grounded base
// (furniture.json "b" span, BASE_DEPTH px deep, ending at its base line) and the player's feet box is tested against it in
// native pixels. Walls, water, cliffs, buildings, counters, fences, gates, NPCs and puzzle pieces stay full-tile.
import { TILE, Col, WALKABLE } from '../overworld/constants.js?v=v0.2.115-alpha';
import { isIndoor } from '../overworld/clock.js?v=v0.2.115-alpha';
import { multiTileObjects } from './base_collision.js?v=v0.2.115-alpha';
import { placeFurniture, placeTrees, joinedName, isTreeTile } from './stage.js?v=v0.2.115-alpha';

/** Player feet box (native px) relative to the player's tile origin: centred, at the ground line. */
export const FEET = Object.freeze({ w: 20, top: 52, bottom: 63 });
/** Depth of a prop's grounded base (native px), measured up from its base line. */
export const BASE_DEPTH = 14;
const WALLISH = /wall/, LOOSE = /chair|stool|rock|^crystal$|barrier|gate|cave_entrance|stairs|bush|tree|fence|lamp$|pillar/;
const partOf = (n) => { const m = /^(.*)_(\d+)_(\d+)$/.exec(n || ''); return m ? m[1] : n; };
/** Pieces that keep their full-tile collision: architecture, counters, fences, gates, cave mouths, ships, puzzle rocks. */
export const KEEP_FULL = /(^|_)(counter|fence|rail|hedge|gate|barrier|stall|pillar|spire|entrance|building|house|cargoship|fishboat|crane|kcounter|kitchen|fridge|boulder|crystal_barrier)|wall|roof/i;

const overlaps = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Standing furniture as the stage places it: [{name, x, y, w, h, X, Y, foot, s}]. */
export function standingPieces(map, byId, furn) {
  const furnName = (t) => !t ? '' : (furn[t.name] ? t.name : furn[partOf(t.name)] ? partOf(t.name) : '');
  const all = multiTileObjects(map, byId).filter((o) => !isTreeTile(o.cells[0] && byId.get(o.cells[0].id)?.name));
  const pieces = all.filter((o) => furnName(o.t) && !furn[furnName(o.t)].flat).map((o) => ({ ...o, name: furnName(o.t) }));
  for (const layer of ['decoration', 'overlay']) for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const t = byId.get(map.tile(layer, x, y)); if (t && furn[t.name] && partOf(t.name) === t.name) pieces.push({ name: (layer === 'decoration' && joinedName(map, byId, t.name, x, y)) || t.name, x, y, w: 1, h: 1, t, cells: [] });
  }
  const wall = (x, y) => { const n = map.inBounds(x, y) && byId.get(map.tile('ground', x, y))?.name || ''; return WALLISH.test(n) && !n.includes('cavewall'); };
  const room = isIndoor(map.name) ? map : null, out = [];
  for (const o of pieces) {
    const n = placeFurniture(o, furn, wall, '', room, null), s = n.s; if (s.flat || s.hang) continue;
    out.push({ name: n.name, base: o.name, x: o.x, y: o.y, w: o.w, h: o.h, cells: o.cells, X: n.X, Y: n.foot - s.h, at: n.foot, foot: (o.y + o.h) * TILE, s });
  }
  return out;
}

/** Build the prop collision model of a map: { rects, relaxed:Set("x,y"), kept:Set, pieces }. relaxed = blocked squares only props occupy. */
export function buildPropColliders(map, byId, furn) {
  const rects = [], relaxed = new Set(), kept = new Set(), pieces = [];
  if (!furn) return { rects, relaxed, kept, pieces };
  const N = (l, x, y) => (map.inBounds(x, y) && byId.get(map.tile(l, x, y))?.name) || '';
  const owner = new Map();
  const add = (x, y, v) => { const k = x + ',' + y; if (!owner.has(k)) owner.set(k, []); owner.get(k).push(v); };
  const used = new Set(); for (const l of [map.warps, map.signs, map.items]) for (const e of l || []) used.add(e.x + ',' + e.y);
  for (const g of map.storyGates || []) for (const c of g.cells || []) used.add(c.x + ',' + c.y);

  for (const p of standingPieces(map, byId, furn)) {
    const s = p.s, base = p.base || p.name;
    const full = KEEP_FULL.test(base) || KEEP_FULL.test(p.name) || p.w >= 3 || p.h >= 3;
    const b = s.b || [0, s.w];
    const rect = { x0: p.X + b[0], x1: p.X + b[1], y1: p.at + 1, y0: p.at + 1 - BASE_DEPTH, name: p.name, tx: p.x, ty: p.y + p.h - 1 };
    const cells = p.cells.length ? p.cells.map((c) => [c.x, c.y]) : [[p.x, p.y]];
    pieces.push({ ...p, rect, full });
    if (!full) rects.push(rect);
    for (const [x, y] of cells) {
      const bottomRow = y === p.y + p.h - 1;
      add(x, y, full || !bottomRow ? { kind: 'keep' } : { kind: 'prop' }); // upper rows of tall pieces keep whatever base_collision decided
    }
  }
  for (const t of placeTrees(map, byId)) {
    if (t.out) continue;
    const cx = t.x * TILE + (t.cols * TILE) / 2 + (t.dx || 0), half = t.big ? 14 : 11;
    const rect = { x0: cx - half, x1: cx + half, y1: t.foot + 1, y0: t.foot + 1 - BASE_DEPTH, name: 'tree_' + t.kind, tx: t.x, ty: t.y };
    rects.push(rect); pieces.push({ name: rect.name, x: t.x, y: t.y, w: t.cols, h: 1, rect, full: false, tree: true });
    for (let x = t.x; x < t.x + t.cols; x++) add(x, t.y, { kind: 'prop' });
  }

  for (const [k, list] of owner) {
    const [x, y] = k.split(',').map(Number);
    if (map.code(x, y) !== Col.BLOCK) continue;
    if (list.some((v) => v.kind === 'keep')) { kept.add(k); continue; }
    if (!list.some((v) => v.kind === 'prop')) continue;
    if (used.has(k)) { kept.add(k); continue; }
    const g = N('ground', x, y);
    if (WALLISH.test(g) || /water|sea|lava|cliff|ledge/.test(g)) { kept.add(k); continue; }
    relaxed.add(k);
  }
  return { rects, relaxed, kept, pieces };
}

/** Feet box of a player whose sprite origin is (vx, vy) in native px. */
export const feetBox = (vx, vy) => ({ x0: vx + (TILE - FEET.w) / 2, x1: vx + (TILE + FEET.w) / 2, y0: vy + FEET.top, y1: vy + FEET.bottom });

/** Pixel collision query for the player. model = buildPropColliders(...); opts.npcAt(x, y) adds solid actors. */
export function makePropQuery(map, model, opts = {}) {
  const relaxed = model.relaxed, grid = new Map();
  for (const r of model.rects) for (let y = Math.floor(r.y0 / TILE) - 1; y <= Math.floor(r.y1 / TILE) + 1; y++) for (let x = Math.floor(r.x0 / TILE) - 1; x <= Math.floor(r.x1 / TILE) + 1; x++) { const k = x + ',' + y; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(r); }
  const tileSolid = (x, y, mode) => {
    if (!map.inBounds(x, y)) return true;
    if (opts.npcAt?.(x, y)) return true;
    if (relaxed.has(x + ',' + y)) return false;
    const c = map.code(x, y);
    if (WALKABLE.has(c) || (mode === 'bike' && c === Col.BIKE_ONLY)) return false;
    return true;
  };
  const blocked = (vx, vy, mode = 'walk') => {
    const f = feetBox(vx, vy), seen = new Set();
    const ys = [], xs = [];
    for (let y = Math.floor(f.y0 / TILE); y <= Math.floor((f.y1 - 0.01) / TILE); y++) ys.push(y);
    for (let x = Math.floor(f.x0 / TILE); x <= Math.floor((f.x1 - 0.01) / TILE); x++) xs.push(x);
    for (const y of ys) for (const x of xs) if (tileSolid(x, y, mode)) return true;
    for (const y of ys) for (const x of xs) for (const r of grid.get(x + ',' + y) || []) { if (seen.has(r)) continue; seen.add(r); if (overlaps(f, r)) return true; }
    return false;
  };
  return { blocked, tileSolid, relaxed };
}
