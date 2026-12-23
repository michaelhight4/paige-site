// Kilumen V2 creature cries, menu / feeding / phone sounds (lane 2). Pure modules, no browser.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { CALLS, CHIRPS, cryFor } from '../src/audio/v2/cry.js';
import { CUES } from '../src/audio/v2/sfx_bank.js';
import { CRY_ON, FEED_CUES, logCues, menuCues } from '../src/fx/v2_dispatch.js';
import { SPECIES, speciesById } from '../src/ui/data.js';
import { addMeritPoints, realMerit } from '../src/side/merit.js';
const plan = (s, o) => cryFor(s, { byId: speciesById, pos: s.line == null || s.stage != null ? 0 : SPECIES.filter((x) => x.line === s.line).indexOf(s), ...o }), shape = (p) => p.notes.map((n) => n.off).join();

test('every species has a short, valid cry cut only from the approved recording', () => {
  for (const s of SPECIES) for (const mood of ['call', 'faint']) { const p = plan(s, { mood }); assert.ok(p.notes.length && p.len > 0.08 && p.len < 1.3, `${s.id} ${mood} ${p.len}`);
    for (const [i, n] of p.notes.entries()) { assert.ok(Object.values(CHIRPS).some(([a, d]) => a === n.off && d === n.dur), s.id); assert.ok(n.rate > 0.5 && n.rate < 1.8, `${s.id} rate ${n.rate}`); if (i) assert.ok(n.at > p.notes[i - 1].at, s.id); } }
  for (const [a, d] of Object.values(CHIRPS)) assert.ok(a + d <= 0.3171); assert.ok(CALLS.length >= 5);
});
test('a family shares its call and grown forms sing lower; families differ; a faint is lower and duller', () => {
  const by = (id) => plan(speciesById(id)), kids = [['tumbloam', 'burrowmane', 'bastonox'], ['cindrip', 'emberlunx', 'forgeharrow'], ['rillop', 'brookhorn', 'tidemarrow']];
  for (const f of kids) { const p = f.map(by); assert.equal(new Set(p.map(shape)).size, 1, f[0]); assert.ok(p[0].notes[0].rate > p[1].notes[0].rate && p[1].notes[0].rate > p[2].notes[0].rate, f[0]); }
  let fam = 0; for (const s of SPECIES) if (s.prevo && speciesById(s.prevo).line === s.line) { fam++; assert.equal(shape(plan(s)), shape(plan(speciesById(s.prevo))), s.id); } assert.ok(fam >= 60);
  assert.ok(new Set(SPECIES.map((s) => JSON.stringify(plan(s).notes))).size > 100); const c = by('rillop'), f = plan(speciesById('rillop'), { mood: 'faint' }); assert.ok(f.notes[0].rate < c.notes[0].rate && f.lp < c.lp);
  assert.deepEqual(by('rillop'), by('rillop')); assert.ok(cryFor(null).notes.length);
});
test('Team, Pack, Storage, feeding, phone and shut gates: each result has a cue that exists', () => {
  const M = (w, r) => menuCues(w, r)[0]?.[0]; assert.equal(M('use', { ok: true, hp: 20 }), 'heal_mon'); assert.equal(M('use', { ok: true, cured: true }), 'cure'); assert.equal(M('use', { ok: false }), 'error'); assert.equal(M('store', { ok: false }), 'error'); assert.equal(M('skill', { result: 'known' }), 'error');
  for (const w of ['use', 'store', 'fetch', 'lead', 'hold', 'take']) assert.ok(CUES[M(w, { ok: true })], w); assert.equal(M('skill', { result: 'swapped' }), 'skill_new'); for (const c of Object.values(FEED_CUES)) assert.ok(CUES[c], c);
  for (const e of [{ type: 'contactPing' }, { type: 'contactAdded' }, { type: 'hall_gate_hint' }, { type: 'quest', step: 'told' }]) { const l = logCues(e); assert.ok(l.length && l.every(([c]) => CUES[c]), e.type); } assert.deepEqual(logCues({ type: 'quest', step: 'x' }), []);
  const src = fs.readFileSync(new URL('../src/feeds/feed_view.js', import.meta.url), 'utf8'); for (const m of src.matchAll(/feedSfx\('(\w+)'\)/g)) assert.ok(FEED_CUES[m[1]], m[1]);
  assert.deepEqual(Object.keys(CRY_ON), ['sendout', 'faint']);
});
test('merit points are logged on the real merit path too, so they are heard', async () => {
  await realMerit; const scene = { log: [], tick: 1, systems: { state: {} } }; assert.equal(addMeritPoints(scene, 5, 'test'), 5); assert.deepEqual(scene.log.map((e) => [e.type, e.n]), [['merit', 5]]); assert.equal(logCues(scene.log[0])[0][0], 'game_good');
});
test('capture: the trainer keeps his share of the screen at every PC size, in whole pixels', async () => {
  const { trainerHeight } = await import('../src/ui/capture_fx.js'); for (const h of [720, 800, 1080, 1440, 2160]) { const t = trainerHeight(h); assert.equal(t % 96, 0); assert.ok(t / h > 0.35 && t / h < 0.45, `${h}: ${t}`); }
});
test('podium: the fanfare flash is gone with Reduce flashing', async () => {
  const P = await import('../src/sports/olympics_podium.js'), m = new Map(); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const flashes = () => { let n = 0; const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'fillRect' ? (x, y, w, h) => { if (o.fillStyle === '#fff3b0' && w >= P.PW && h >= P.PH) n++; } : k === 'measureText' ? () => ({ width: 10 }) : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
    P.drawPodiumPixels(g, P.podiumPlan({ kind: 'event', id: 'sprint', rows: [], table: [] }), P.landT() + 0.05, {}, {}); return n; };
  try { assert.equal(flashes(), 1); m.set('kilumen.reduceFlashing', '1'); assert.equal(flashes(), 0); } finally { delete globalThis.localStorage; }
});
