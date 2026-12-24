// Kilumen V2 (lane 2): riding on water, sliding hall floors, sinking slabs, the Masters' battle layer and entrance. Pure modules, no browser.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { isBoss, slideCue, logCues } from '../src/fx/v2_dispatch.js';
import { V2WorldFx } from '../src/fx/v2_world_fx.js';
import { CUES } from '../src/audio/v2/sfx_bank.js';
import { renderBacking } from '../src/audio/v2/songs.js';
import { V2Engine } from '../src/audio/v2/engine.js';
import { lufs } from '../src/audio/v2/synth.js';

/** Walk 10 squares the way movement.js does (one step per square, dist keeps counting) and collect what is heard. */
function walk({ code = 0, gliding = false, chain = false, tile = '' } = {}) {
  const cues = [], map = { name: 'route1', code: () => code, tile: () => 1, _byId: new Map([[1, { name: tile }]]) }, p = { x: 5, y: 5, tx: 6, ty: 5, t: 0, dur: 8, dist: 0, moving: false, state: 'idle', facing: 'right', stepMode: 'run', gliding, pixel: () => ({ px: p.dist, py: 320 }) };
  const w = new V2WorldFx({ map, player: p, progression: { hallV2: { chaining: () => chain } } }, { audio: () => ({ sfx: (id) => cues.push(id) }) }); w.pr = { density: 1 }; w.player(p);
  p.moving = true; p.state = 'step'; for (let i = 0; i < 80; i++) { p.dist += 8; p.t = (p.t + 1) % 8; w.player(p); } return { cues, w };
}
test('riding on water: gliding sounds and a wake, never a footstep', () => {
  const r = walk({ code: 3, gliding: true }); assert.ok(r.cues.includes('glide') && !r.cues.some((c) => c.startsWith('step_')), r.cues.join()); assert.ok(r.cues.length <= 6, 'calm: ' + r.cues.length);
  const foam = r.w.L.under.list.filter((q) => q.shape === 'px'); assert.ok(foam.length > 20); assert.ok(foam.filter((q) => q.vx < 0).length > foam.length * 0.9, 'riding right leaves the wake on the left'); assert.ok(walk({ code: 0 }).cues.every((c) => c.startsWith('step_')));
});
test('a hall floor that carries you scrapes instead of stepping', () => {
  for (const [tile, cue] of [['x_ice_0', 'ice_scrape'], ['ha_push_up__floor_tile', 'push_tile']]) { const r = walk({ chain: true, tile }); assert.ok(r.cues.length && r.cues.every((c) => c === cue), tile + ': ' + r.cues.join()); }
  assert.equal(slideCue('wood'), 'push_tile');
});
test('a sinking slab groans and bubbles', () => { const cues = [], w = new V2WorldFx({}, { audio: () => ({ sfx: (id) => cues.push(id) }) }); w.sink(5, 7); assert.deepEqual(cues, ['sink']); assert.ok(w.L.under.count > 8); });
test('Masters, their rematches, Ron\'s last match, the last arena room and the Guardian get the big fight; nobody else on any map does', () => {
  const M = JSON.parse(fs.readFileSync(new URL('../data/masters.json', import.meta.url))); assert.ok(isBoss({ id: 'x', masterRematch: true }) && !isBoss(null) && !isBoss({}));
  const W = new URL('../art/world/overworld/maps/', import.meta.url), got = []; for (const f of fs.readdirSync(W)) if (f.endsWith('.json')) for (const n of JSON.parse(fs.readFileSync(new URL(f, W))).npcs || []) if (isBoss(n)) got.push(n.id);
  assert.equal(got.filter((i) => /master/.test(i)).length, M.halls.length, got.join()); assert.equal(got.length, M.halls.length + 2, got.join()); assert.ok(isBoss({ id: 'fin_ondravel_p2' })); assert.ok(!isBoss({ id: 'gullhaven_harbour_master' }) && !isBoss({ id: 'helper_1' }));
});
test('the Masters\' layer is as long as the approved battle loop, quieter than it, and off unless asked for', () => {
  const n = 22050 * 25, b = renderBacking('battle', n, 22050); assert.equal(b.boss.L.length, n); const l = lufs(b.boss.L, b.boss.R, 22050); assert.ok(l < -20 && l > -26, 'level ' + l); assert.ok(!renderBacking('town', 22050 * 5, 22050).boss);
  const e = { boss: 0 }; let seen = 0; V2Engine.prototype.setBoss.call(e, true, { refresh: () => seen++ }); assert.deepEqual([e.boss, seen], [1, 1]); V2Engine.prototype.setBoss.call(e, false, null); assert.equal(e.boss, 0);
});
test('new objectives and a crystal top-up are heard, other messages are not', () => {
  assert.equal(logCues({ type: 'toast', text: 'New objective: Go home' })[0][0], 'task_new'); assert.deepEqual(logCues({ type: 'toast', text: 'No riding here.' }), []); assert.equal(logCues({ type: 'crystalResupply', count: 5 })[0][0], 'pickup');
  for (const id of ['glide', 'push_tile', 'sink', 'encounter_master']) assert.ok(CUES[id], id);
});
