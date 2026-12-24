// V2 look: raised ground, tile skins, view scale, colour rules. Pure parts only (no canvas).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { indexTileset } from '../src/overworld/tileset.js';
import { GameMap } from '../src/overworld/map.js';
import { placeTerrain, isTerrain, groundStyle } from '../src/look/cliffs.js';
import { skinNames } from '../src/look/skins.js';
import { flames } from '../src/look/alive.js';
import { rampColour, CLASSES, poolPixels } from '../src/look/ramps.js';

const D = new URL('../art/world/overworld/', import.meta.url), read = (p) => JSON.parse(readFileSync(new URL(p, D)));
const base = read('tileset.json'), { byId } = indexTileset({ ...base, tiles: [...base.tiles, ...['ix2', 'hallanim', 'hallart', 'arena'].flatMap((k) => read(`tileset_${k}.json`).tiles)] });
const cliffs = read('v2/cliffs.json'), skins = read('v2/skins.json');
const maps = readdirSync(new URL('maps/', D)).filter((f) => f.endsWith('.json')).map((f) => read('maps/' + f)).filter((m) => m.layers?.collision).map((m) => new GameMap(m).attachTileset(byId));

test('every ledge, cliff and stair square has a kit picture and stays in its own squares', () => {
  let n = 0;
  for (const m of maps) {
    const P = placeTerrain(m, byId), cover = new Set();
    for (const p of P) { n++; assert.ok(cliffs[p.key], `${m.name} ${p.x},${p.y}: ${p.key}`); assert.equal(p.X % 64, 0); assert.equal(p.Y % 64, 0); assert.ok(cliffs[p.key].h <= p.rows * 64 + 10, 'only a foot shadow may touch the next square'); for (let r = 0; r < p.rows; r++) cover.add(p.x + ',' + (p.y + r)); }
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (isTerrain(byId.get(m.tile('decoration', x, y))?.name)) assert.ok(cover.has(x + ',' + y), `${m.name} ${x},${y} not drawn`);
  }
  assert.ok(n > 400);
});

test('every skinned tile finds its pictures', () => {
  let n = 0;
  for (const m of maps) for (const l of ['ground', 'decoration', 'overlay']) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
    const t = byId.get(m.tile(l, x, y)), k = t && skinNames(m, byId, t.name, x, y); if (!k) continue;
    for (const s of k) assert.ok(skins[s], `${m.name} ${x},${y} ${t.name}: ${s}`); n++;
  }
  assert.ok(n > 5000);
});

test('no tile sheet changed without rebuilding its webp twin (tools/v2_look/sync_webp.py)', () => {
  const sums = read('v2/webp_sync.json'); assert.ok(Object.keys(sums).length > 15);
  for (const [f, h] of Object.entries(sums)) assert.equal(createHash('sha1').update(readFileSync(new URL(f, D))).digest('hex'), h, f);
});

test('ledge style follows the ground', () => {
  assert.equal(groundStyle('xs_snow_2'), 'snow'); assert.equal(groundStyle('cave_1'), 'cave'); assert.equal(groundStyle('grass_0'), 'grass'); assert.equal(groundStyle('x_city_pave_1'), 'city');
});

test('no pure black or white in the V2 day colours; calm pools keep less contrast', () => {
  for (const [k, c] of Object.entries(CLASSES)) for (const key of c.day.keys()) { const v = rampColour(k, key), ch = [v >> 16, (v >> 8) & 255, v & 255]; assert.ok(Math.max(...ch) > 24 && Math.min(...ch) < 252, `${k} ${v.toString(16)}`); }
  const px = Uint8ClampedArray.from([20, 40, 120, 255, 200, 220, 250, 255]), was = px[4] - px[0]; poolPixels(px, 'cavewater', null, null); assert.ok(px[4] - px[0] < was * 0.6);
});

test('hearth flames stay inside the fire box and stand still at ms 0', () => {
  assert.deepEqual(flames(0), flames(0)); for (let ms = 0; ms < 9000; ms += 110) for (const [x, h, lean] of flames(ms)) { assert.ok(h > 8 && h <= 48); assert.ok(x - 9 + Math.min(0, lean) >= 34 && x + 9 + Math.max(0, lean) <= 94); }
});
