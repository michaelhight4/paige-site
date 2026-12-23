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
const furn = JSON.parse(fs.readFileSync(dir + 'v2/furniture.json')), byId = new Map();
for (const f of ['tileset', 'tileset_ix2']) for (const t of JSON.parse(fs.readFileSync(dir + f + '.json')).tiles) if (!byId.has(t.id)) byId.set(t.id, t);
const maps = fs.readdirSync(dir + 'maps').filter((f) => f.endsWith('.json')).map((f) => ({ f, j: JSON.parse(fs.readFileSync(dir + 'maps/' + f)) })).filter(({ j }) => j.layers?.collision);
function* pieces() {
  for (const { f, j } of maps) {
    const m = new GameMap(structuredClone(j)); m.attachTileset(byId); const wall = (x, y) => /wall/.test(byId.get(m.tile('ground', x, y))?.name || '');
    const list = multiTileObjects(m, byId).filter((o) => furn[o.name]);
    for (const layer of ['decoration', 'overlay']) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { const n = byId.get(m.tile(layer, x, y))?.name; if (furn[n]) list.push({ name: n, x, y, w: 1, h: 1, cells: [{ x, y }] }); }
    for (const o of list) if (!furn[o.name].flat && !furn[o.name].hang) yield { f, m, o, wall };
  }
}
test('no floor-standing piece has its base in the wall row', () => {
  let n = 0;
  for (const { f, m, o, wall } of pieces()) { n++; if (f === 'greystone_seam.json' && o.name === 'crystal') continue; /* story: the seam grows out of the rock wall */ const y = o.y + o.h - 1; for (let x = o.x; x < o.x + o.w; x++) assert.ok(!(wall(x, y) && y + 1 < m.height && !wall(x, y + 1)), `${f}: ${o.name} at ${x},${y} stands in the wall`); }
  assert.ok(n > 500, String(n));
});
test('every piece is anchored to its squares: never wider than its footprint, base line inside the base square, base square solid', () => {
  for (const { f, m, o, wall } of pieces()) {
    const p = placeFurniture(o, furn, wall);
    assert.ok(p.X >= o.x * TILE && p.X + p.s.w <= (o.x + o.w) * TILE, `${f}: ${o.name} bleeds sideways`);
    assert.ok(p.foot <= (o.y + o.h) * TILE && p.foot > (o.y + o.h - 1) * TILE, `${f}: ${o.name} base line`);
    const door = (x) => o.name === 'cave_entrance' && x === o.x + 1 && m.warps.some((q) => q.x === x && q.y === o.y + o.h - 1); // the way in
    for (let x = o.x; x < o.x + o.w; x++) if (m.inBounds(x, o.y + o.h - 1) && !door(x)) assert.ok(!WALKABLE.has(m.code(x, o.y + o.h - 1)), `${f}: ${o.name} at ${x},${o.y + o.h - 1} can be walked through`);
  }
});
