// V2 look: base-only collision and tree placement, checked over every shipped map.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const V = '?v=v0.2.115-alpha', root = fileURLToPath(new URL('../', import.meta.url));
const { GameMap } = await import('../src/overworld/map.js' + V);
const { WALKABLE } = await import('../src/overworld/constants.js' + V);
const { applyBaseCollision, areas, overhangCells } = await import('../src/look/base_collision.js' + V);
const { placeTrees } = await import('../src/look/stage.js' + V);
const dir = root + 'art/world/overworld/', byId = new Map();
for (const f of fs.readdirSync(dir + '').filter((n) => /^tileset.*\.json$/.test(n))) for (const t of JSON.parse(fs.readFileSync(dir + '/' + f)).tiles || []) byId.set(t.id, t);
const maps = fs.readdirSync(dir + 'maps').filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(dir + 'maps/' + f))).filter((j) => j.layers?.collision);
const load = (j) => { const m = new GameMap(structuredClone(j)); m.attachTileset(byId); return m; };

test('opening roof squares never joins two areas, never seals or strands one, and never touches warps, signs, items or people', () => {
  let opened = 0;
  for (const j of maps) {
    const m = load(j), before = areas(m), done = applyBaseCollision(m, byId); if (!done.length) continue;
    opened += done.length; const after = areas(m), to = new Map(), from = new Map();
    before.forEach((a, i) => { if (a < 0) return; assert.ok(after[i] >= 0, j.name); if (to.has(a)) assert.equal(to.get(a), after[i], j.name); to.set(a, after[i]); if (from.has(after[i])) assert.equal(from.get(after[i]), a, `${j.name}: two areas joined`); from.set(after[i], a); });
    for (const c of done) assert.ok(from.has(after[c.y * m.width + c.x]), `${j.name} ${c.x},${c.y} is unreachable`);
    const spots = new Set([...m.warps, ...m.signs, ...m.items, ...m.npcs].map((e) => e.x + ',' + e.y));
    for (const c of done) assert.ok(!spots.has(c.x + ',' + c.y), `${j.name} ${c.x},${c.y}`);
  }
  assert.ok(opened > 200, `opened ${opened}`);
});

test('buildings keep at least their three grounded rows solid', () => {
  for (const j of maps) { const m = load(j); for (const c of overhangCells(m, byId)) if (c.group.w >= 3 && c.group.t?.category === 'building') assert.ok(c.y < c.group.y + c.group.h - 3 + 0, `${j.name} ${c.group.name}`); }
});

test('a tree beside open ground stays inside its own column', () => {
  for (const j of maps) { const m = load(j); for (const t of placeTrees(m, byId)) if (t.big && t.cols === 1) for (const d of [-1, 1]) if (m.inBounds(t.x + d, t.y)) assert.ok(!WALKABLE.has(m.code(t.x + d, t.y)), `${j.name} ${t.x},${t.y}`); }
});
