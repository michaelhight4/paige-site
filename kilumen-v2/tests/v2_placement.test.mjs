// Kilumen V2: nobody stands on water. Every person, trainer, sign, item and stand square of every map is on dry, visible ground or planks.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const V = '?v=v0.2.115-alpha', dir = fileURLToPath(new URL('../art/world/overworld/', import.meta.url));
const { GameMap } = await import('../src/overworld/map.js' + V);
const { TILE, WALKABLE, Col } = await import('../src/overworld/constants.js' + V);
const { multiTileObjects } = await import('../src/look/base_collision.js' + V);
const { placeFurniture, WALL_DECOR, WALL_DECOR_BOUNDS, WALL_TOP_CLEAR, WALL_BOT_CLEAR, isWallFace, wallDecorOffset } = await import('../src/look/stage.js' + V);
const { skinNames } = await import('../src/look/skins.js' + V);
const J = (p) => JSON.parse(fs.readFileSync(dir + p)), furn = J('v2/furniture.json'), skins = J('v2/skins.json'), byId = new Map();
for (const f of ['tileset', 'tileset_ix2']) for (const t of J(f + '.json').tiles) if (!byId.has(t.id)) byId.set(t.id, t);
const maps = fs.readdirSync(dir + 'maps').filter((f) => f.endsWith('.json')).map((f) => J('maps/' + f)).filter((j) => j.layers?.collision).map((j) => { const m = new GameMap(structuredClone(j)); m.attachTileset(byId); return { j, m }; });
const N = (m, l, x, y) => byId.get(m.tile(l, x, y))?.name || '';
const WET = /^(x_|xs_)?(water|sea)(_\d+|>|$)|^cave_water|^x_bog(_\d+|>|$)|^fp_pool|^i_lava/, DECK = /bridge|boardwalk|dock/;
/** Water under the feet: a water rule square, or a water picture with no deck over it (a shore square that can be walked is land). */
export const onWater = (m, x, y) => { const c = m.code(x, y), g = N(m, 'ground', x, y); return c === Col.WATER || c === Col.DEEP_WATER || (WET.test(g) && !(g.includes('>') && WALKABLE.has(c)) && !DECK.test(N(m, 'decoration', x, y))); };

test('no person, trainer, sign or item stands on water; swimmers are flagged, sunken finds are hidden', () => {
  let n = 0;
  for (const { j, m } of maps) for (const k of ['npcs', 'signs', 'items', 'trainers', 'npcs_pending_text', 'signs_pending_text']) for (const o of j[k] || []) {
    if (o.x == null || !m.inBounds(o.x, o.y)) continue; n++;
    if (o.swimmer || o.boat) { assert.ok(onWater(m, o.x, o.y), `${j.name} ${o.id}: flagged as a swimmer but on land`); continue; }
    if (k === 'items' && o.hidden) continue; // found while riding the water
    assert.ok(!onWater(m, o.x, o.y), `${j.name} ${k} ${o.id} at ${o.x},${o.y} stands on water (${N(m, 'ground', o.x, o.y)})`);
  }
  assert.ok(n > 300, String(n));
});
test('the square you stand on to use something is never water', () => {
  for (const { j, m } of maps) for (const s of j.interact_spots || []) if (s.stand) assert.ok(!onWater(m, ...s.stand), `${j.name} ${s.id}`);
});
test('no square that can be walked on foot looks like open water', () => {
  for (const { j, m } of maps) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (WALKABLE.has(m.code(x, y))) assert.ok(!onWater(m, x, y), `${j.name} ${x},${y} ${N(m, 'ground', x, y)}`);
});
test('a pier square is planks to its last row: the front face hangs in the water square below', () => {
  let n = 0;
  for (const { m } of maps) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) for (const l of ['ground', 'decoration']) { const t = N(m, l, x, y); if (!/^(bridge_dock|bridge_h|x_boardwalk_[hv])$/.test(t)) continue; n++; for (const s of skinNames(m, byId, t, x, y)) assert.match(s, /^pier_(\d\d|edge_\d+)$/); }
  assert.ok(n > 200, String(n)); for (const k of [0, 1, 2, 3]) for (const b of ['', 'bog_']) assert.ok(skins[`pier_front_${b}${k}`], `${b}${k}`);
});
test('nobody starts out half hidden behind a crane, ship, lamp or statue', () => {
  for (const { j, m } of maps) {
    const list = multiTileObjects(m, byId).filter((o) => furn[o.name]); for (const l of ['decoration', 'overlay']) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { const n = N(m, l, x, y); if (furn[n]) list.push({ name: n, x, y, w: 1, h: 1 }); }
    for (const o of list) { const s = furn[o.name]; if (s.flat || s.hang) continue; const p = placeFurniture(o, furn, () => false);
      for (const q of j.npcs || []) { if (o.y + o.h <= q.y + 1) continue; const X = q.x * TILE + 14, Y = q.y * TILE - 26, w = Math.min(X + 36, p.X + s.v[1]) - Math.max(X, p.X + s.v[0]), h = Math.min(Y + 86, p.foot) - Math.max(Y, p.foot - s.h); if (w > 0 && h > 0) assert.ok((w * h) / (36 * 86) <= 0.15, `${j.name} ${q.id} ${q.x},${q.y} behind ${o.name}`); } }
  }
});
test('feet stay in sight: no crane, ship or statue covers the feet of someone standing behind it', () => {
  for (const { j, m } of maps) for (const o of multiTileObjects(m, byId).filter((o) => /cargoship|crane|statue/.test(o.name) && furn[o.name])) { const s = furn[o.name], p = placeFurniture(o, furn, () => false);
    for (const q of j.npcs || []) { const X = q.x * TILE + 14, Y = (q.y + 1) * TILE - 16; if (p.foot > Y + 14) assert.ok(!(X < p.X + s.v[1] && X + 36 > p.X + s.v[0] && Y < p.foot && Y + 12 > p.foot - s.h), `${j.name} ${q.id} feet behind ${o.name}`); } }
});
test('no tree or bush grows out of water; no cave mouth covers a building', () => {
  for (const { m } of maps) for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { const d = N(m, 'decoration', x, y);
    if (/tree_base$|^bush$/.test(d)) assert.ok(!/^(x_|xs_)?(water|sea)/.test(N(m, 'ground', x, y)), `${m.name} ${x},${y} ${d} in water`);
    if (d === 'cave_entrance_0_1') for (let a = -2; a <= 2; a++) for (let b = -1; b <= 1; b++) assert.ok(!/heal_centre|office|_house_/.test(N(m, 'decoration', x + a, y + b)), `${m.name} cave mouth ${x},${y} on a building`); }
});

test('wall-hung decor sits in the eye-level band: clear of both the baseboard and the upper wall trim in every interior room', () => {
  let checked = 0;
  for (const { j, m } of maps) {
    const wf = (x, y) => m.inBounds(x, y) && isWallFace(N(m, 'ground', x, y));
    const wall = (x, y) => m.inBounds(x, y) && /wall/.test(N(m, 'ground', x, y)) && !N(m, 'ground', x, y).includes('cavewall');
    const colItems = new Map();
    for (let y = 0; y < m.height; y++) {
      for (let x = 0; x < m.width; x++) {
        if (!wf(x, y)) continue;
        const tn = N(m, 'decoration', x, y);
        if (!WALL_DECOR.test(tn)) continue;
        let yTop = y, yBot = y;
        while (wf(x, yTop - 1)) yTop--;
        while (wf(x, yBot + 1)) yBot++;
        if (yBot - yTop < 1) continue;
        const wallTopY = yTop * TILE, floorY = (yBot + 1) * TILE;
        // Check furniture-owned hang item vs tile-drawn wall decor
        const baseName = tn.replace(/_d+_d+$/, '');
        const fKey = furn[tn] ? tn : furn[baseName] ? baseName : '';
        let visTop, visBot;
        if (fKey && (furn[fKey].hang || furn[fKey + '~hang'])) {
          const p = placeFurniture({ name: fKey, x, y, w: 1, h: 1, cells: [] }, furn, wall, '', m, wf);
          visTop = p.foot - p.s.h;
          visBot = p.foot;
        } else {
          const [topLocal, botLocal] = WALL_DECOR_BOUNDS[tn] || [6, 58];
          const off = wallDecorOffset(m, byId, x, y) || [0, 0];
          visTop = y * TILE + topLocal + off[1];
          visBot = y * TILE + botLocal + off[1];
        }
        const topClear = visTop - wallTopY;
        const botClear = floorY - visBot;
        assert.ok(topClear >= WALL_TOP_CLEAR, `${j.name} ${tn} at ${x},${y}: too close to upper wall trim (${topClear}px < ${WALL_TOP_CLEAR}px)`);
        assert.ok(botClear >= WALL_BOT_CLEAR, `${j.name} ${tn} at ${x},${y}: too close to baseboard (${botClear}px < ${WALL_BOT_CLEAR}px)`);
        const ck = x + ':' + yTop;
        const prev = colItems.get(ck);
        if (prev) {
          assert.ok(visTop >= prev.visBot + 4 || prev.visTop >= visBot + 4, `${j.name} col ${x}: ${tn} overlaps ${prev.tn} (${visTop}..${visBot} vs ${prev.visTop}..${prev.visBot})`);
        }
        colItems.set(ck, { tn, visTop, visBot });
        checked++;
      }
    }
  }
  assert.ok(checked >= 60, 'expected >=60 wall-hung decor items checked, got ' + checked);
});
