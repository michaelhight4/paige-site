// V2: some tile ids exist twice (base tileset and an arena/hall kit). Outdoor maps must get the base art, arena and hall rooms the kit's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexTileset } from '../src/overworld/tileset.js';
import { GameMap } from '../src/overworld/map.js';

const read = (p) => JSON.parse(readFileSync(new URL(`../art/world/overworld/${p}`, import.meta.url)));
const base = read('tileset.json');
const { byId } = indexTileset({ ...base, tiles: [...base.tiles, ...['ix2', 'hallanim', 'hallart', 'arena'].flatMap((k) => read(`tileset_${k}.json`).tiles)] });
const names = (map) => { const m = new GameMap(read(`maps/${map}.json`)).attachTileset(byId).attachTileset(byId), s = new Set(); for (const l of ['ground', 'decoration', 'overlay']) for (const r of m.layers[l] || []) for (const id of r) if (id) s.add(byId.get(id)?.name); return s; };

test('outdoor maps draw their own landmarks', () => {
  const sun = names('sunmeadow_fields'), city = names('aurelith');
  for (const n of ['lm_big_tree_0_0', 'lm_big_tree_0_1', 'lm_big_tree_1_0', 'lm_big_tree_1_1']) assert.ok(sun.has(n), n);
  assert.ok(city.has('x_city_stadium_0_1'));
  for (const s of [sun, city]) assert.ok(![...s].some((n) => /^(ar_|a3_|ha_)/.test(n)));
});

test('arena and hall rooms keep the kit art', () => {
  assert.ok([...names('aurelith_arena_room_1')].some((n) => n.startsWith('a3_water_centre')));
  assert.ok([...names('cindervale_hall_int')].some((n) => n.startsWith('ha_warp_pad')));
});
