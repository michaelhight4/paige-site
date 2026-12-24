// Kilumen V2: tight per-prop sub-tile collision + tall-prop overlap audit over every shipped map.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const V = '?v=v0.2.115-alpha', root = fileURLToPath(new URL('../', import.meta.url));
const { GameMap } = await import('../src/overworld/map.js' + V);
const { TILE, Col, DELTA } = await import('../src/overworld/constants.js' + V);
const { applyBaseCollision } = await import('../src/look/base_collision.js' + V);
const { buildPropColliders, makePropQuery, standingPieces } = await import('../src/look/prop_colliders.js' + V);
const { GridMover } = await import('../src/overworld/movement.js' + V);
const { ROD_RACK, ROD_DROP } = await import('../src/look/stage.js' + V);
const dir = root + 'art/world/overworld/', byId = new Map();
for (const f of fs.readdirSync(dir).filter((n) => /^tileset.*\.json$/.test(n))) for (const t of JSON.parse(fs.readFileSync(dir + f)).tiles || []) if (!byId.has(t.id)) byId.set(t.id, t);
const furn = JSON.parse(fs.readFileSync(dir + 'v2/furniture.json'));
const files = fs.readdirSync(dir + 'maps').filter((f) => f.endsWith('.json'));
const load = (f) => { const j = JSON.parse(fs.readFileSync(dir + 'maps/' + f)); if (!j.layers?.collision) return null; const m = new GameMap(structuredClone(j)); m.attachTileset(byId); applyBaseCollision(m, byId); const model = buildPropColliders(m, byId, furn); return { f, j, m, model, q: makePropQuery(m, model) }; };
const all = files.map(load).filter(Boolean);

function worldFor(h, props = true) {
  const w = { query: (a, b, d, mode) => h.m.query(a, b, d, mode) };
  if (props) w.props = { ...h.q, inBounds: (a, b) => h.m.inBounds(a, b), nearProp: () => false };
  return w;
}
function hold(mv, world, dir, ticks) { for (let i = 0; i < ticks; i++) mv.tick({ dir }, world); for (let i = 0; i < 30; i++) mv.tick({ dir: null }, world); return mv; }

test('the audit covers all 181 maps and every relaxed square is a blocked square owned by a standing prop or tree', () => {
  assert.equal(all.length, 181);
  let relaxed = 0;
  for (const { f, m, model } of all) for (const k of model.relaxed) { const [x, y] = k.split(',').map(Number); assert.equal(m.code(x, y), Col.BLOCK, f + ' ' + k); relaxed++; }
  assert.ok(relaxed > 1000, 'relaxed ' + relaxed);
});

test('kept architecture squares stay solid for the feet box at their centre', () => {
  for (const { f, m, model, q } of all) for (const k of model.kept) { const [x, y] = k.split(',').map(Number); if (m.code(x, y) === Col.BLOCK) assert.ok(q.blocked(x * TILE, y * TILE), f + ' kept ' + k); }
});

test('tight bases: narrow props get a base rectangle far smaller than their full-tile stamp', () => {
  const narrow = /^(sign|lamp|x_city_lamp|plant|i_plant_\w+|i_log_stool|tl_mailbox)$/; let checked = 0;
  for (const { model } of all) for (const p of model.pieces) if (!p.full && narrow.test(p.name)) { checked++; assert.ok(p.rect.x1 - p.rect.x0 <= 40, p.name + ' base ' + (p.rect.x1 - p.rect.x0)); }
  assert.ok(checked > 100, 'checked ' + checked);
});

test('house 1F: the player walks right up to the basket / rod-rack column and stops at the tight base, closer than the old full-tile stop', () => {
  const h = all.find((a) => a.f === 'house_1f_v2.json');
  const mv = hold(new GridMover({ x: 9, y: 7, facing: 'right' }), worldFor(h), 'right', 120), p = mv.pixel();
  assert.ok(p.px > 640 + 8, 'px ' + p.px);
  assert.ok(!h.q.blocked(p.px, p.py), 'ended overlapping');
  const old = hold(new GridMover({ x: 9, y: 7, facing: 'right' }), worldFor(h, false), 'right', 120);
  assert.equal(old.pixel().px, 640);
});

test('house 1F: standing right next to the basket, the faced square is still the basket square (interaction reach)', () => {
  const h = all.find((a) => a.f === 'house_1f_v2.json');
  const mv = hold(new GridMover({ x: 9, y: 7, facing: 'right' }), worldFor(h), 'right', 120);
  assert.equal(mv.x + DELTA.right.x, 11); assert.equal(mv.y, 7);
});

test('squeezing: beside narrow props the player can stand inside the prop square that full-tile collision blocked', () => {
  let spots = 0, relaxed = 0;
  for (const { m, model, q } of all) for (const k of model.relaxed) {
    relaxed++; const [x, y] = k.split(',').map(Number);
    for (const [dx, dy] of [[0, -24], [0, 24], [-24, 0], [24, 0]]) if (!q.blocked(x * TILE + dx, y * TILE + dy)) { spots++; break; }
  }
  assert.ok(spots > 500, 'standable spots inside prop squares: ' + spots + ' of ' + relaxed);
});

test('walking away from a prop re-centres the player on the grid', () => {
  const h = all.find((a) => a.f === 'house_1f_v2.json');
  const mv = new GridMover({ x: 9, y: 7, facing: 'right' }), w = worldFor(h);
  hold(mv, w, 'right', 120); hold(mv, w, 'left', 80);
  assert.equal(mv.ox, 0); assert.equal(mv.oy, 0);
  const p = mv.pixel(); assert.equal(p.px, mv.x * TILE); assert.equal(p.py, mv.y * TILE);
});

test('tall props keep base-only collision: no relaxed square is an upper row of a multi-row piece, so Y-sorted walk-behind is unchanged', () => {
  for (const { f, model } of all) for (const p of model.pieces) if (!p.tree && p.h > 1) for (const c of p.cells) if (c.y < p.y + p.h - 1) assert.ok(!model.relaxed.has(c.x + ',' + c.y), f + ' upper row relaxed');
});

test('no rod rack is drawn across furniture standing in the row above it, on any map', () => {
  let checked = 0;
  for (const { f, m } of all) {
    const ps = standingPieces(m, byId, furn);
    for (const r of ps) if (ROD_RACK.test(r.name)) {
      const top = r.Y + ROD_DROP;
      for (const b of ps) if (b !== r && b.y + b.h === r.y && b.x < r.x + r.w && r.x < b.x + b.w) { checked++; assert.ok(top >= b.Y + b.s.h - 2, f + ': ' + r.name + ' top ' + top + ' crosses ' + b.name); }
    }
  }
  assert.ok(checked >= 2, 'checked ' + checked);
});
