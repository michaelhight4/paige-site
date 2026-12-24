// V2 look: masters' hall stone, maps with a roof, floor under see-through tiles, blind windows, cave mouths, dressed pocket caves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const V = '?v=v0.2.115-alpha', D = new URL('../art/world/overworld/', import.meta.url), read = (p) => JSON.parse(readFileSync(new URL(p, D)));
const { indexTileset } = await import('../src/overworld/tileset.js' + V), { GameMap } = await import('../src/overworld/map.js' + V), { WALKABLE } = await import('../src/overworld/constants.js' + V);
const { isCovered, isIndoor } = await import('../src/overworld/clock.js' + V), { hallStone, skinNames } = await import('../src/look/skins.js' + V), { blindWall } = await import('../src/look/tiles.js' + V);
const { groundStyle } = await import('../src/look/cliffs.js' + V), stage = await import('../src/look/stage.js' + V), Stage = Object.values(stage).find((c) => c?.prototype?.underId);
const base = read('tileset.json'), { byId } = indexTileset({ ...base, tiles: [...base.tiles, ...['ix2', 'hallanim', 'hallart', 'arena'].flatMap((k) => read(`tileset_${k}.json`).tiles)] });
const skins = read('v2/skins.json'), furn = read('v2/furniture.json');
const maps = readdirSync(new URL('maps/', D)).filter((f) => f.endsWith('.json')).map((f) => read('maps/' + f)).filter((m) => m.layers?.collision).map((m) => new GameMap(m).attachTileset(byId));

test('clouds, rain and sun stay out of rooms and caves, and only there', () => {
  for (const n of ['house_1f', 'shop_x', 'fernwick_hall_int', 'aurelith_cave_e', 'lanternport_grotto', 'r9_echo_cave', 'aurelith_arena']) assert.ok(isCovered(n), n);
  for (const n of ['aurelith', 'cindervale', 'thornwood', 'r9_switchbacks', 'route_east', 'saltmere', 'tidewater_coast']) assert.ok(!isCovered(n), n);
  for (const m of maps) if (isIndoor(m.name)) assert.ok(isCovered(m.name), m.name);
});
test('every hall wall, ice and thaw square finds its skin picture', () => {
  let halls = 0, n = 0;
  for (const m of maps) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
    const t = byId.get(m.tile('ground', x, y)), k = t && skinNames(m, byId, t.name, x, y); if (!k) continue;
    for (const s of k) { n++; if (s.startsWith('hall_')) halls++; assert.ok(skins[s] || skins.names?.[s] || skins.tiles?.[s], `${m.name} ${x},${y}: ${s}`); }
  }
  assert.ok(halls > 500 && n > halls, `${halls}/${n}`); assert.equal(hallStone('aurelith'), null); assert.notEqual(hallStone('fernwick_hall_int'), hallStone('saltmere_hall_int'));
});
test('a see-through ground tile lies on real floor, never on wall or on another see-through tile', () => {
  let n = 0;
  for (const m of maps) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
    const t = byId.get(m.tile('ground', x, y)), id = t && Stage.prototype.underId(m, byId, t, x, y); if (!id) continue;
    n++; const u = byId.get(id); assert.ok(!/wall/.test(u.name), `${m.name} ${x},${y}: ${u.name}`); assert.equal(Stage.prototype.underId(m, byId, u, x, y), 0);
  }
  assert.ok(n > 0);
});
test('house walls keep one window in three, other walls are untouched', () => {
  assert.equal(blindWall('iwall_upper_office', 1, true), 'wall+'); assert.equal(blindWall('iwall_upper_house', 1, true), 'wall+'); const kept = [...Array(30).keys()].filter((x) => !blindWall('iwall_upper_house', x)); assert.equal(kept.length, 10); assert.equal(blindWall('iwall_face_house', 0), null);
});
test('cave mouths: a rock style for the ground in front, 3 squares wide, door is the only way in, nothing left inside the rock', () => {
  let n = 0;
  for (const m of maps) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
    if (byId.get(m.tile('decoration', x, y))?.name !== 'cave_entrance_1_1') continue;
    n++; const st = groundStyle(byId.get(m.tile('ground', x, Math.min(m.height - 1, y + 1)))?.name), s = furn['cave_entrance~' + st] || furn.cave_entrance; assert.ok(s.w <= 192);
    for (const [a, b] of [[-1, 0], [1, 0], [-1, -1], [0, -1], [1, -1]]) { assert.ok(!WALKABLE.has(m.code(x + a, y + b)), `${m.name} ${x + a},${y + b} walkable`); assert.ok(!m.items.some((i) => i.x === x + a && i.y === y + b), `${m.name}: item inside the rock at ${x + a},${y + b}`); }
  }
  assert.ok(n > 50, String(n));
});
test('pocket caves: no two rooms alike, every floor square, exit and person can be reached', () => {
  const seen = new Map(), P = maps.filter((m) => m.json?.v2_dressed && m.json.interior_role === 'pocket_cave'); assert.ok(P.length >= 29, String(P.length));
  for (const m of P) {
    const key = JSON.stringify(m.json.layers.decoration); assert.ok(!seen.has(key), `${m.name} = ${seen.get(key)}`); seen.set(key, m.name);
    const free = new Set(); for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (WALKABLE.has(m.code(x, y))) free.add(x + ',' + y);
    const st = [[...free][0]], got = new Set(st); while (st.length) { const [x, y] = st.pop().split(',').map(Number); for (const k of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`]) if (free.has(k) && !got.has(k)) { got.add(k); st.push(k); } }
    assert.equal(got.size, free.size, m.name); for (const w of m.warps) assert.ok(got.has(w.x + ',' + w.y), `${m.name} warp ${w.x},${w.y}`);
    for (const p of m.npcs) assert.ok([[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => got.has(`${p.x + a},${p.y + b}`)), `${m.name} npc`);
  }
});
