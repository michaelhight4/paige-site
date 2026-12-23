// Kilumen V2 lane 1: open sea, tide lanes, piers, boats and the land past the map edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const { seaKind, pondKind, bareSides, cutWater, tideLanes, laneWidth, drawLane } = await import('../src/look/sea.js');
const { rampPixels, rampClass } = await import('../src/look/ramps.js');
const { hasBeyond, groundBeyond, MARGIN } = await import('../src/look/beyond.js');
const { skinNames } = await import('../src/look/skins.js');
const { placeTrees } = await import('../src/look/stage.js');
const { multiTileObjects } = await import('../src/look/base_collision.js');
const DIR = 'art/world/overworld/', J = (p) => JSON.parse(fs.readFileSync(DIR + p, 'utf8'));
const byId = new Map(J('tileset.json').tiles.map((t) => [t.id, t])), furn = J('v2/furniture.json'), skins = J('v2/skins.json');
const load = (n) => { const j = J(`maps/${n}.json`), inBounds = (x, y) => x >= 0 && y >= 0 && x < j.width && y < j.height; return { name: n, json: j, width: j.width, height: j.height, inBounds, layers: j.layers, tile: (l, x, y) => (inBounds(x, y) ? j.layers[l]?.[y]?.[x] || 0 : 0), code: (x, y) => (inBounds(x, y) ? j.layers.collision[y][x] : 1) }; };

test('sea squares are told from ponds, bogs and land', () => {
  assert.equal(seaKind('water_1'), 'open'); assert.equal(seaKind('water>sand_1000_1001_w1'), 'shore');
  for (const n of ['cave_water_1', 'x_bog_1', 'path>water_1000_0000', 'grass_1', 'waterfall']) assert.equal(seaKind(n), '', n);
});
test('a shore tile keeps its land and a foam lip, open water is cut away', () => {
  const S = 16, a = new Uint8ClampedArray(S * S * 4); for (let p = 0; p < S * S; p++) a.set(p % S < 4 ? [224, 203, 154, 255] : [0x2c, 0x64, 0xa8, 255], p * 4);
  cutWater(a, S, 4); const al = (x) => a[(5 * S + x) * 4 + 3]; assert.equal(al(0), 255); assert.equal(al(7), 255); assert.equal(al(8), 0); assert.equal(al(15), 0);
});
test('tide lanes: every current square is in exactly one straight lane, ends run out in a point', () => {
  for (const n of ['gullhaven_sea', 'lanternport', 'route_coast', 'tidewater_coast']) { const c = load(n).json.currents, L = tideLanes(c); assert.equal(L.reduce((s, l) => s + l.n, 0), Object.keys(c).length, n); }
  assert.equal(laneWidth(0, 640), 0); assert.equal(laneWidth(640, 640), 0); assert.equal(laneWidth(320, 640), 26);
});
test('tide lane picture: same frame twice when reduced, moves otherwise, never leaves its own squares', () => {
  const lane = { x: 2, y: 3, n: 6, dir: 'right' }, shot = (ms, still) => { const r = []; drawLane({ canvas: { width: 1280, height: 720 }, fillRect: (...q) => r.push(q) }, { zoom: 1, cam: { x: 0, y: 0 }, ms }, lane, still); return r; };
  assert.deepEqual(shot(100, true), shot(900, true)); assert.notDeepEqual(shot(100, false), shot(900, false));
  for (const ms of [0, 333, 777, 1500]) for (const [x, y, w, h] of shot(ms, false)) assert.ok(x >= 128 && x + w <= 128 + 6 * 64 + 8 && y >= 192 - 2 && y + h <= 256 + 2, `${x},${y},${w},${h}`);
});
test('piers join their neighbours and get an edge only over water; every picture exists', () => {
  for (const n of ['tidewater_coast', 'lanternport', 'mirefen_bog']) { const m = load(n); let seen = 0;
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) for (const l of ['ground', 'decoration']) { const t = byId.get(m.tile(l, x, y)); if (!/^(bridge_dock|x_boardwalk_[hv])$/.test(t?.name || '')) continue; const s = skinNames(m, byId, t.name, x, y); assert.ok(s.every((q) => skins[q]), s.join()); seen++; }
    assert.ok(seen > 5, n); }
});
test('boats fill whole squares and only grow upward; the cargo ship is one 3 x 4 piece', () => {
  for (const [n, w] of [['hd_rowboat_red', 64], ['hd_rowboat_teal', 64], ['hd_fishboat_1', 64], ['hd_cargoship', 192], ['hd_crane_base', 64], ['hd_buoy_flag', 64]]) assert.equal(furn[n].w, w, n);
  const ships = multiTileObjects(load('tidewater_coast'), byId).filter((o) => o.name === 'hd_cargoship'); assert.equal(ships.length, 2); for (const s of ships) assert.deepEqual([s.w, s.h, s.cells.length], [3, 4, 12]);
});
test('the land goes on past the edge of outdoor maps and natural caves, rooms stay as they were', () => {
  for (const n of ['brookhollow', 'route1', 'thornwood', 'r9_cloudline', 'tidewater_cave_int']) assert.ok(hasBeyond(n), n);
  for (const n of ['house_1f', 'fernwick_hall_int', 'aurelith_arena', 'shop_int']) assert.ok(!hasBeyond(n), n);
  const m = load('fernwick'), road = byId.get(groundBeyond(m, byId, -5, 16)).name; assert.match(road, /^path/);
  for (let y = -MARGIN.y; y < m.height + MARGIN.y; y++) for (let x = -MARGIN.x; x < 0; x++) assert.ok(byId.get(groundBeyond(m, byId, x, y)), `${x},${y}`);
  const out = placeTrees(m, byId).filter((t) => t.out); assert.ok(out.length > 300); assert.ok(out.every((t) => !m.inBounds(t.x, t.y)));
  assert.ok(!out.some((t) => t.x < 0 && t.y === 16), 'no tree on the road that runs out');
});
test('nothing visible hides behind a tree: a low shrub grows in front of chests, people and signs', () => {
  const T = J('v2/trees.json').sprites; for (const n of ['leaf_low0', 'dark_low0', 'snow_low0']) assert.ok(T[n].h <= 56 && T[n].w <= 64, n);
  for (const f of fs.readdirSync(DIR + 'maps').filter((q) => q.endsWith('.json'))) { const m = load(f.slice(0, -5)), low = new Map(placeTrees(m, byId).filter((t) => !t.out).map((t) => [t.x + ',' + t.y, t]));
    for (const o of [...(m.json.items || []), ...(m.json.npcs || []), ...(m.json.signs || [])]) { if (o.hidden || o.kind === 'hint') continue; const t = low.get(o.x + ',' + (o.y + 1)); if (t && t.kind !== 'grand') assert.ok(t.low, `${m.name} ${o.id} ${o.x},${o.y}`); } }
});
test('ponds share the calm water in their own colours; specks and weed painted on the old water go, land stays', () => {
  assert.deepEqual(pondKind('cave_water_2'), ['open', 'cavesea']); assert.deepEqual(pondKind('x_bog>mud_0001_0011'), ['shore', 'bogsea']); assert.deepEqual(pondKind('fp_pool_c'), ['open', 'water']); assert.equal(pondKind('water_1'), null);
  const S = 32, a = new Uint8ClampedArray(S * S * 4); for (let p = 0; p < S * S; p++) { const x = p % S, y = (p - x) / S; a.set(x < 6 ? [224, 203, 154, 255] : x > 18 && x < 23 && y > 12 && y < 17 ? [250, 252, 255, 255] : [0x2c, 0x64, 0xa8, 255], p * 4); }
  cutWater(a, S, 4); assert.equal(a[(14 * S + 20) * 4 + 3], 0); assert.equal(a[(14 * S + 3) * 4 + 3], 255);
});
test('every water tile has a colour for every hour: a grade never meets a missing class', () => {
  const grade = { identity: false, map: new Map(), lut: 1 }, lut = (k) => k; for (const t of byId.values()) { if (!seaKind(t.name) && !pondKind(t.name)) continue; const px = new Uint8ClampedArray([44, 100, 168, 255, 250, 252, 255, 255]); assert.doesNotThrow(() => rampPixels(px, rampClass(t.name), grade, lut), t.name); }
});
test('open water beside bare land gets a bank on exactly those sides', () => {
  const m = load('tidewater_coast'); assert.equal(bareSides(m, byId, 12, 31), 1 | 2 | 8); assert.equal(bareSides(m, byId, 12, 32), 8); assert.equal(bareSides(m, byId, 13, 32), 1 | 2); assert.equal(bareSides(load('gullhaven_sea'), byId, 20, 24), 0);
});
