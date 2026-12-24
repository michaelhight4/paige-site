// V2 look: furniture stands on whole floor squares in front of the wall, inside its own footprint.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const V = '?v=v0.2.115-alpha', root = fileURLToPath(new URL('../', import.meta.url)), dir = root + 'art/world/overworld/';
const { GameMap } = await import('../src/overworld/map.js' + V);
const { TILE, WALKABLE } = await import('../src/overworld/constants.js' + V);
const { multiTileObjects } = await import('../src/look/base_collision.js' + V);
const { placeFurniture } = await import('../src/look/stage.js' + V);
const { isIndoor } = await import('../src/overworld/clock.js' + V);
const furn = JSON.parse(fs.readFileSync(dir + 'v2/furniture.json')), byId = new Map();
for (const f of ['tileset', 'tileset_ix2']) for (const t of JSON.parse(fs.readFileSync(dir + f + '.json')).tiles) if (!byId.has(t.id)) byId.set(t.id, t);
const maps = fs.readdirSync(dir + 'maps').filter((f) => f.endsWith('.json')).map((f) => ({ f, j: JSON.parse(fs.readFileSync(dir + 'maps/' + f)) })).filter(({ j }) => j.layers?.collision);
function* pieces() {
  for (const { f, j } of maps) {
    const m = new GameMap(structuredClone(j)); m.attachTileset(byId); const wall = (x, y) => /wall/.test(byId.get(m.tile('ground', x, y))?.name || '');
    const list = multiTileObjects(m, byId).filter((o) => furn[o.name]);
    for (const layer of ['decoration', 'overlay']) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { const n = byId.get(m.tile(layer, x, y))?.name; if (furn[n]) list.push({ name: n, x, y, w: 1, h: 1, cells: [{ x, y }] }); }
    for (const o of list) if (!furn[o.name].flat && !furn[o.name].hang && !(furn[o.name + '~hang'] && wall(o.x, o.y))) yield { f, m, o, wall };
  }
}
test('no floor-standing piece has its base in the wall row', () => {
  let n = 0;
  for (const { f, m, o, wall } of pieces()) { n++; if (f === 'greystone_seam.json' && o.name === 'crystal') continue; /* story: the seam grows out of the rock wall */ const y = o.y + o.h - 1; for (let x = o.x; x < o.x + o.w; x++) assert.ok(!(wall(x, y) && y + 1 < m.height && !wall(x, y + 1)), `${f}: ${o.name} at ${x},${y} stands in the wall`); }
  assert.ok(n > 500, String(n));
});
test('every piece is anchored to its squares: never wider than its footprint, base line inside the base square, base square solid', () => {
  for (const { f, m, o, wall } of pieces()) {
    const p = placeFurniture(o, furn, wall, '', isIndoor(m.name) ? m : null), v = p.s.v;
    assert.ok(p.X + v[0] >= o.x * TILE && p.X + v[1] <= (o.x + o.w) * TILE, `${f}: ${o.name} bleeds sideways`);
    assert.ok(p.foot <= (o.y + o.h) * TILE && p.foot > (o.y + o.h - 1) * TILE, `${f}: ${o.name} base line`);
    const door = (x) => o.name === 'cave_entrance' && x === o.x + 1 && m.warps.some((q) => q.x === x && q.y === o.y + o.h - 1); // the way in
    for (let x = o.x; x < o.x + o.w; x++) if (m.inBounds(x, o.y + o.h - 1) && !door(x)) assert.ok(!WALKABLE.has(m.code(x, o.y + o.h - 1)), `${f}: ${o.name} at ${x},${o.y + o.h - 1} can be walked through`);
  }
});

test('indoors, a piece beside a wall touches it: no floor strip behind it, no gap to the side wall', () => {
  const LOOSE = /rock|^crystal$|barrier|gate|cave_entrance|stairs|bush|tree|fence|lamp$|pillar|chair|stool/; let back = 0, side = 0;
  for (const { f, m, o, wall } of pieces()) {
    if (!isIndoor(m.name) || LOOSE.test(o.name)) continue;
    const solid = (x, y) => { const n = byId.get(m.tile('ground', x, y))?.name || ''; return n.includes('wall') && !n.includes('cavewall'); }, p = placeFurniture(o, furn, solid, '', m);
    let y0 = o.y; while (y0 < o.y + o.h - 1 && solid(o.x, y0)) y0++; const cols = Array.from({ length: o.w }, (_, i) => o.x + i);
    if (cols.every((x) => solid(x, y0 - 1)) && !solid(o.x, y0)) { back++; const line = y0 * TILE; assert.equal(p.back, line, `${f}: ${o.name} ${o.x},${y0}`); assert.ok(p.foot - p.s.h <= line - 6, `${f}: ${o.name} ${o.x},${y0} leaves floor showing behind it`); assert.ok(p.foot > line, `${f}: ${o.name} base stands on the floor`);
      if (o.y + o.h - y0 === 1) assert.ok(p.foot <= line + 30, `${f}: ${o.name} ${o.x},${y0} stands ${p.foot - line} px off the wall`); else assert.match(o.name, /bed/, `${f}: ${o.name} ${o.x},${y0} stands a whole square off the wall`); }
    if (p.side) { side++; assert.equal(p.side < 0 ? p.X + p.s.v[0] : p.X + p.s.v[1], (p.side < 0 ? o.x : o.x + o.w) * TILE, `${f}: ${o.name} ${o.x},${o.y} side gap`); }
    if ((o.x === 0) !== (o.x + o.w === m.width)) assert.ok(p.side, `${f}: ${o.name} ${o.x},${o.y} at the room's edge is not flush`);
  }
  assert.ok(back > 150 && side > 80, `${back} ${side}`);
});
