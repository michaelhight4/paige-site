// Kilumen V2 lane 1: regional forests and ground, rock ridges, railings, jetties, roof terrace, shops.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const { placeTrees, regionKind, joinedName } = await import('../src/look/stage.js');
const { regionClass, rampColour, CLASSES } = await import('../src/look/ramps.js');
const { skinNames } = await import('../src/look/skins.js');
const DIR = 'art/world/overworld/', J = (p) => JSON.parse(fs.readFileSync(DIR + p, 'utf8'));
const byId = new Map(J('tileset.json').tiles.map((t) => [t.id, t])), furn = J('v2/furniture.json'), skins = J('v2/skins.json'), trees = J('v2/trees.json').sprites;
const load = (n) => { const j = J(`maps/${n}.json`), inBounds = (x, y) => x >= 0 && y >= 0 && x < j.width && y < j.height; return { name: n, json: j, width: j.width, height: j.height, inBounds, layers: j.layers, tile: (l, x, y) => (inBounds(x, y) ? j.layers[l][y][x] : 0), code: (x, y) => (inBounds(x, y) ? j.layers.collision[y][x] : 1) }; };
const N = (m, l, x, y) => byId.get(m.tile(l, x, y))?.name || '';
const lum = (c) => 0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);

test('Cindervale has an ember forest and Gullhaven palms; every kind has small, large and low pictures no wider than allowed', () => {
  assert.equal(regionKind('cindervale', 'leaf'), 'ember'); assert.equal(regionKind('route1', 'leaf'), 'leaf'); assert.equal(regionKind('cindervale', 'snow'), 'snow');
  for (const k of ['ember', 'palm']) for (const [s, w] of [['_s', 64], ['_l', 96], ['_low', 64]]) { const set = Object.values(trees).filter((t) => t.kind === k + s); assert.ok(set.length >= 2, k + s); assert.ok(set.every((t) => t.w <= w)); }
  assert.ok(placeTrees(load('route_cindervale'), byId).every((t) => t.kind === 'ember')); const g = placeTrees(load('gullhaven_cliffs'), byId); assert.ok(g.some((t) => t.kind === 'palm')); assert.ok(!g.some((t) => t.kind === 'ember'));
});
test('ash ground stays calm: moss flecks sit close to the ground colour, other regions keep their own mud and paths', () => {
  assert.equal(regionClass('cindervale', 'mud'), 'ash'); assert.equal(regionClass('mirefen', 'mud'), 'mud'); assert.equal(regionClass('cindervale', null), null);
  const base = lum(rampColour('ash', 0x6a442e)); for (const v of CLASSES.ash.day.values()) if ((v >> 16) > (v & 255)) assert.ok(Math.abs(lum(v) - base) < 45, v.toString(16));
});
test('sun-dried grass exists for every square of the Cindervale trail', () => {
  const m = load('route_cindervale'); let n = 0; for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) for (const l of ['decoration', 'overlay']) { const q = N(m, l, x, y); if (!/^tall_grass/.test(q)) continue; n++; for (const s of skinNames(m, byId, q, x, y)) { assert.match(s, /^ember/); assert.ok(skins[s], s); } }
  assert.ok(n > 20);
});
test('long rows of stones become one ridge, short ones stay stones; every picture is one square wide', () => {
  const seen = new Set(); for (const n of ['r9_cloudline', 'r9_cloudway', 'r9_echo_cave', 'r9_heart_cave', 'tidewater_coast', 'route1']) { const m = load(n); for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { const q = N(m, 'decoration', x, y), k = joinedName(m, byId, q, x, y); if (k) { assert.equal(furn[k]?.w, 64, k); assert.equal(m.code(x, y), 1, `${n} ${x},${y}`); seen.add(k.split('_').slice(0, -1).join('_')); } } }
  assert.deepEqual([...seen].sort(), ['rockrow', 'rockrow_cave', 'rockrow_snow']);
});
test('no ledge crosses a street, and the jetties of the lagoon are timber over open water', () => {
  const a = load('aurelith'); for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) if (/road|zebra|asphalt/.test(N(a, 'ground', x, y))) assert.ok(!/ledge/.test(N(a, 'decoration', x, y)) && a.code(x, y) !== 2, `${x},${y}`);
  const m = load('gullhaven_lagoon'); let n = 0; for (let y = 9; y < 16; y++) for (let x = 4; x < 28; x++) { const q = N(m, 'ground', x, y); if (q === 'bridge_dock') { n++; assert.equal(m.code(x, y), 0); } else { assert.match(q, /^water(_\d)?$/, `${x},${y} ${q}`); assert.equal(m.code(x, y), 3); } } assert.ok(n > 25);
});
test('roof terrace: side railings, city below, every open square can be reached', () => {
  const m = load('aurelith_galleria_roof'); assert.equal(joinedName(m, byId, 'x_city_rail_fence', 0, 4), 'x_city_rail_fence~side'); assert.equal(joinedName(m, byId, 'x_city_rail_fence', 5, 0), '');
  for (let i = 0; i < 16; i++) assert.ok(skins[`roofs_${i % 4}${i >> 2}`]); assert.ok(furn['x_city_rail_fence~side'].w <= 64);
});
test('open squares of the terrace and of both plain shops hang together', () => {
  for (const [n, x0, y0] of [['aurelith_galleria_roof', 7, 5], ['shop_int', 5, 8], ['shop_cairnfold', 5, 8]]) { const m = load(n), ok = (x, y) => m.inBounds(x, y) && [0, 4].includes(m.code(x, y)), seen = new Set([x0 + ',' + y0]), q = [[x0, y0]]; while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (ok(a, b) && !seen.has(a + ',' + b)) { seen.add(a + ',' + b); q.push([a, b]); } }
    let all = 0; for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (ok(x, y)) all++; assert.equal(seen.size, all, n); }
});
test('double street lamps light their two lanterns and one pool on the ground', () => {
  const l = JSON.parse(fs.readFileSync('src/overworld/nightfx_anchors.json', 'utf8')).tiles.x_city_lamp; assert.equal(l.filter((q) => q.kind === 'lamp_head' && q.y < 0).length, 2); assert.equal(l.filter((q) => q.kind === 'street_lamp').length, 1);
});
test('one wood per region: Mirefen is all dark, pines carry snow only above the snow line, snow bridges are decks', async () => {
  const V = '?v=v0.2.115-alpha', { regionKind, pineKind } = await import('../src/look/stage.js' + V), { iceBank, PIER } = await import('../src/look/sea.js' + V);
  assert.equal(regionKind('mirefen', 'leaf'), 'dark'); assert.equal(regionKind('fernwick', 'leaf'), 'leaf'); assert.equal(regionKind('cindervale', 'leaf'), 'ember');
  assert.equal(pineKind('grass_1'), 'pine'); assert.equal(pineKind('x_thaw_grass_0'), 'pine'); assert.equal(pineKind('xs_snow_2'), 'snow');
  assert.ok(PIER.test('x_ropebridge_l_top')); assert.deepEqual([...iceBank(new Uint8ClampedArray([200, 170, 120, 255, 40, 90, 160, 255]))], [0x9f, 0xb6, 0xd2, 255, 40, 90, 160, 255]);
});
