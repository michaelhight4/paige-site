// Kilumen V2 FX (lane 2): dispatch rules, element recipes, particle engine, settings, transition and hooks. Pure modules, no browser.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { ELEMENTS } from '../src/battle/data/elements.js';
import { ELEMENT_FX, COMMON_FX, fxFor } from '../src/fx/v2_elements.js';
import { BITMAPS, Particles, edgeCells, keyline } from '../src/fx/v2_particles.js';
import { battleCues, rtbCues, logCues, passageCue, isShopName, hitFeel, panOf, DUCK_FOR } from '../src/fx/v2_dispatch.js';
import { STEP_FX, V2WorldFx, ambientFor, footfalls, tintFor } from '../src/fx/v2_world_fx.js';
import { wipeAmount } from '../src/fx/v2_wipe.js';
import { fxPrefs, optionRows, setReduceFlashing, setShakeEnabled } from '../src/fx/v2_settings.js';
import { hook } from '../src/fx/v2_fx.js';
import { V2BattleFx, FLASH_GAP } from '../src/fx/v2_battle_fx.js';
import { V2EvoFx, evoStage, signature } from '../src/fx/v2_evo_fx.js';
import { CUES } from '../src/audio/v2/sfx_bank.js';
import { TERRAINS } from '../src/audio/v2/scape.js';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const BEATS = ['sendout', 'recall', 'cast', 'hit', 'hurt', 'miss', 'fail', 'immune', 'status', 'cant', 'cure', 'boost', 'heal', 'item', 'faint', 'xp', 'levelup', 'retreat', 'win', 'lowhp'];

test('every element has its own hit + cast recipe, distinct from every other, drawn from known shapes', () => {
  const seen = new Set();
  for (const el of ELEMENTS) { const f = ELEMENT_FX[el]; assert.ok(f?.hit.length && f.cast.length, el); const sig = JSON.stringify(f.hit); assert.ok(!seen.has(sig), el); seen.add(sig); }
  for (const l of [...Object.values(ELEMENT_FX).flatMap((f) => [...f.hit, ...f.cast]), ...Object.values(COMMON_FX).flat(), ...Object.values(STEP_FX).filter(Boolean)]) { assert.ok(BITMAPS[l.shape] || ['px', 'ring', 'streak', 'bolt'].includes(l.shape), l.shape); assert.equal(l.pal.length, 3); l.pal.forEach((c) => assert.match(c, /^#[0-9a-f]{6}$/i)); }
  assert.equal(fxFor('nope'), ELEMENT_FX.normal);
});
test('every battle beat plays cues that exist, panned to its side', () => {
  for (const b of BEATS) for (const o of [{ s: 'p1', el: 'fire', ok: true, won: true, up: true, status: 'drowsy' }, { s: 'p2', el: 'sea', crit: true, eff: 1, status: 'scorched' }, { s: 'p2', eff: -1 }]) { const c = battleCues(b, o); assert.ok(c.length, b); for (const [id] of c) assert.ok(CUES[id], `${b} -> ${id}`); }
  for (const el of ELEMENTS) assert.equal(battleCues('hit', { s: 'p2', el })[0][0], 'hit_' + el);
  assert.deepEqual(battleCues('hit', { el: 'fire', crit: true, eff: 1 }).map((c) => c[0]), ['hit_fire', 'crit', 'hit_strong']);
  assert.ok(panOf('p1') < 0 && panOf('p2') > 0); assert.deepEqual(battleCues('unknown'), []); for (const id of Object.keys(DUCK_FOR)) assert.ok(CUES[id], id);
});
test('real-time battles: cues exist for every event type that makes a sound', () => {
  for (const type of ['cast', 'hit', 'dodge', 'fizzle', 'splash', 'heal', 'boost', 'status', 'overuse', 'faint', 'sendOut', 'swap', 'recall', 'foeItem', 'xp', 'levelup', 'crystalCast', 'crystalHit', 'crystalMiss', 'pulse', 'caught', 'breakFree']) { const c = rtbCues({ type, el: 'wind', n: 3, mult: 1, who: { side: 'foe' } }); assert.ok(c.length, type); for (const [id] of c) assert.ok(CUES[id], id); }
  assert.equal(rtbCues({ type: 'hit', mult: 0 })[0][0], 'immune'); assert.deepEqual(rtbCues({ type: 'telegraph' }), []);
});
test('hit feel: hit-stop and shake follow the timing table and scale with strength', () => {
  const F = 1000 / 60, a = hitFeel({ lost: 3, max: 40 }), b = hitFeel({ lost: 20, max: 40 }), c = hitFeel({ lost: 20, max: 40, crit: true }), w = hitFeel({ lost: 3, max: 40, eff: -1 });
  assert.ok(a.stop >= 3 * F - 1 && a.stop <= 4 * F + 1); assert.ok(b.stop >= 6 * F - 1 && b.stop <= 8 * F + 1); assert.ok(c.stop >= 10 * F - 1 && c.stop <= 250);
  assert.ok(w.shake.px < a.shake.px && a.shake.px < b.shake.px && b.shake.px < c.shake.px); assert.ok(a.shake.ms >= 100 && a.shake.ms <= 150 && c.shake.ms <= 350); for (const f of [a, b, c, w]) assert.ok(Number.isInteger(f.shake.px));
  const r = hitFeel({ lost: 20, max: 40, crit: true }, { shake: false, reduced: true }); assert.equal(r.shake.px, 0); assert.ok(r.stop <= 50); assert.ok(Number.isFinite(hitFeel({}).stop));
});
test('particles: capped, deterministic, finite, freeze holds them, and they all end', () => {
  const run = () => { const P = new Particles({ max: 300, seed: 4 }); for (const el of ELEMENTS) for (const l of ELEMENT_FX[el].hit) P.emit(100, 100, l); assert.ok(P.count <= 300); for (let i = 0; i < 12; i++) P.step(1 / 60); return P; };
  const a = run(), b = run(); assert.deepEqual(a.list.map((p) => [p.x, p.y]), b.list.map((p) => [p.x, p.y])); assert.ok(a.list.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  const x = a.list.map((p) => p.x); a.freeze(0.1); a.freeze(0.05); a.step(0.05); assert.deepEqual(a.list.map((p) => p.x), x); a.step(0.06); assert.notDeepEqual(a.list.map((p) => p.x), x); for (let i = 0; i < 200; i++) a.step(1 / 60); assert.equal(a.count, 0);
});
test('keyline: battle shapes get a one-pixel outline that contrasts with their own colour', () => {
  assert.equal(edgeCells(['#']).length, 4); assert.equal(keyline(['#18382c', '#4ea03e', '#b8dc62']), '#18382c'); assert.equal(keyline(['#0e0a1c', '#3a2a5a', '#7a5aa8']), '#7a5aa8');
  for (const size of [1, 2, 3]) { const P = new Particles(), seen = []; P.add({ shape: 'spark', x: 20, y: 20, size, outline: true, pal: ['#000001', '#888888', '#ffffff'], life: 1 }); let col; P.draw({ set fillStyle(v) { col = v; }, set globalAlpha(v) {}, fillRect: (x, y, w, h) => seen.push([col, x, y, w, h]) });
    const box = (c) => { const q = seen.filter((r) => r[0] === c); return [Math.min(...q.map((r) => r[1])), Math.max(...q.map((r) => r[1] + r[3]))]; }, o = box('#000001'), i = box('#ffffff'); assert.deepEqual([i[0] - o[0], o[1] - i[1]], [1, 1], 'size ' + size); }
});
test('every element shows its own shape at the moment the hit-stop holds (0.07 s)', () => {
  for (const el of ELEMENTS) { const P = new Particles({ seed: 21 }); for (const l of ELEMENT_FX[el].hit) P.emit(0, 0, l); P.step(0.07); assert.ok(P.list.filter((p) => p.t > 0 && Math.hypot(p.x, p.y) < 34).length >= 4, el); }
});
test('particles draw in whole pixels only', () => {
  const P = new Particles(); for (const f of Object.values(ELEMENT_FX)) for (const l of f.hit) P.emit(50.3, 40.7, l); P.step(0.1); let n = 0;
  P.draw({ set fillStyle(v) {}, set globalAlpha(v) {}, fillRect: (...a) => { n++; assert.ok(a.every(Number.isInteger), a.join()); } }, { z: 3 }); assert.ok(n > 100);
});
test('footsteps: every terrain is mapped, and strides count distance, not time', () => {
  for (const t of TERRAINS) { assert.ok(t in STEP_FX, t); assert.ok(CUES['step_' + t], t); }
  let n = 0; for (let d = 0; d < 640; d += 4) n += footfalls(d, d + 4, 64); assert.equal(n, 10); assert.equal(footfalls(600, 4, 64), 0); assert.equal(footfalls(0, 200, 64), 3);
});
test('landing dust clears the character: it spreads past a 64 px body within a few frames', () => {
  const map = { name: 'route1', code: () => 0, tile: () => 0, _byId: new Map() }, w = new V2WorldFx({ map }, { audio: () => null }); w.pr = { density: 1 }; w.land(0, 0, 1, 1);
  for (let i = 0; i < 8; i++) for (const k in w.L) w.L[k].step(1 / 60); const xs = [...w.L.under.list, ...w.L.over.list].map((p) => p.x); assert.ok(Math.min(...xs) < -32 && Math.max(...xs) > 32, `${Math.min(...xs)}..${Math.max(...xs)}`);
});
test('landing in water: splash cue and a spreading ring; on land neither', () => {
  const run = (code) => { const cues = [], map = { name: 'route1', code: () => code, tile: () => 0, _byId: new Map() }, w = new V2WorldFx({ map }, { audio: () => ({ sfx: (id) => cues.push(id) }) }); w.pr = { density: 1 }; w.land(100, 100, 1, 1); return { cues, rings: w.L.under.list.filter((p) => p.shape === 'ring').length }; };
  const wet = run(3), dry = run(0); assert.ok(wet.cues.includes('land_water') && wet.rings >= 1); assert.ok(dry.cues.includes('land') && dry.rings === 0);
});
test('found items, prize money and shop doors have their own sound', () => {
  assert.equal(logCues({ type: 'pickup', kind: 'item' })[0][0], 'pickup'); assert.equal(logCues({ type: 'pickup', kind: 'money' })[0][0], 'coin'); assert.equal(logCues({ type: 'pickup', kind: 'full' })[0][0], 'error'); assert.deepEqual(logCues({ type: 'pickup', kind: 'empty' }), []);
  assert.equal(logCues({ type: 'prize', amount: 40 })[0][0], 'coin'); assert.deepEqual(logCues({ type: 'prize', amount: 0 }), []); assert.deepEqual(logCues({ type: 'step' }), []);
  const G = (tile, o) => passageCue({ tile, ...o }); assert.equal(G('house_a|grass'), 'door'); assert.equal(G('door_mat|floor_wood'), 'door'); assert.equal(G('x_city_hotel|x_city_pave'), 'door'); assert.equal(G('|i_stairs_up_stone'), 'stairs'); assert.equal(G('stairs_up|floor_wood'), 'stairs'); assert.equal(G('|cave_stairs'), 'stairs'); assert.equal(G('cave_entrance|grass', { toCave: true }), 'warp'); assert.equal(G('|cave'), 'warp'); assert.equal(G('|water>sand_w1'), 'warp'); assert.equal(G('|wl_exit_navy', { warpKind: 'door' }), 'door');
  assert.ok(isShopName('shop_int') && isShopName('shop_lanternport') && !isShopName('house_int_a'));
});
test('no silent cues: every sound the game asks for exists, and every sound in the bank is asked for somewhere', () => {
  const files = fs.readdirSync(new URL('../src/', import.meta.url), { recursive: true }).map(String).filter((f) => f.endsWith('.js') && !/sfx_bank|audio[\\/]audio\.js|battle[\\/]engine\.js/.test(f)), src = files.map((f) => read('src/' + f.replaceAll('\\', '/'))).join('\n').replace(/^\s*\/\/.*$/gm, '').replace(/const PREWARM = .*/, '');
  for (const m of src.matchAll(/\bsfx(?:\?\.)?\(\s*'(\w+)'\s*[,)]/g)) assert.ok(CUES[m[1]] || m[1] === 'kilu_cry', 'asked for but missing: ' + m[1]);
  for (const id of Object.keys(CUES)) if (!/^(hit|cast|step)_|^cap_pulse\d$/.test(id) && !new RegExp("['\"`]" + id + "['\"`]").test(src)) assert.fail('never played: ' + id);
});
test('ambience particles match the place and thin out under reduced motion', () => {
  const K = (o) => ambientFor(o).map((a) => a.kind); assert.deepEqual(K({ map: 'route1', flowers: 3 }), ['petal', 'leaf']); assert.deepEqual(K({ map: 'route1', phase: 'night' }), ['firefly']); assert.deepEqual(K({ map: 'frostspire' }), ['flake']); assert.deepEqual(K({ map: 'cindervale_caldera' }), ['ember']); assert.deepEqual(K({ map: 'house_1f' }), ['mote']); assert.deepEqual(K({ map: 'greystone_b1' }), ['glint']); assert.deepEqual(K({ map: 'shop_lanternport', place: { indoor: true } }), ['mote']); assert.deepEqual(K({ map: 'r9_cloudway', place: { snow: true } }), ['flake']); assert.deepEqual(K({ map: 'route1', wet: true }), []);
  assert.ok(ambientFor({ map: 'frostspire', reduced: true })[0].want < ambientFor({ map: 'frostspire' })[0].want / 2); assert.equal(tintFor('day'), null); assert.match(tintFor('night')('#ffffff'), /^rgb\(/);
});
test('settings: reduced motion, reduce flashing and screen shake each switch off their effect', () => {
  const m = new Map(); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
  try { assert.deepEqual(fxPrefs({}), { reduced: false, flash: true, shake: true, density: 1 }); setReduceFlashing(true); assert.equal(m.get('kilumen.reduceFlashing'), '1'); assert.equal(fxPrefs({}).flash, false); assert.equal(fxPrefs({}).shake, true); setShakeEnabled(false); assert.equal(fxPrefs({}).shake, false); setShakeEnabled(true); setReduceFlashing(false);
    const r = fxPrefs({ life: { reducedMotion: true } }); assert.ok(r.reduced && !r.flash && !r.shake && r.density < 1); const rows = optionRows(); assert.deepEqual(rows.map((x) => x[0]), ['Screen shake', 'Reduce flashing']); rows[0][2](); assert.equal(optionRows()[0][1], 'Off'); } finally { delete globalThis.localStorage; }
});
test('transition: starts empty, ends fully covered, no holes', () => { for (let p = 0; p <= 1; p += 0.05) { assert.equal(wipeAmount(p, 0), 0); assert.ok(wipeAmount(p, 1) >= 1); } });
test('hooks keep results, wrap once, and never let an effect error reach the game', () => {
  const o = { f(a) { return a + 1; } }; let seen = 0; const w = console.warn; console.warn = () => {}; try { assert.ok(hook(o, 'f', { after: () => { seen++; throw new Error('x'); } })); assert.equal(o.f(1), 2); assert.equal(seen, 1); assert.equal(hook(o, 'f', {}), false); assert.equal(hook(o, 'g', {}), false); } finally { console.warn = w; }
});
test('the battle screen sends every beat, and the V1 path stays as a fallback', () => {
  const s = read('src/battle/ui_sd.js'); for (const b of ['sendout', 'cast', 'hit', 'hurt', 'miss', 'fail', 'immune', 'status', 'cant', 'cure', 'boost', 'heal', 'item', 'faint', 'xp', 'levelup', 'retreat', 'win']) assert.match(s, new RegExp(`V\\('${b}'`), b); assert.match(s, /else \{ const fl = document\.createElement\('div'\); fl\.className = 'b-flash'/); assert.match(read('src/main.js'), /fx\/v2_fx\.js\?v=/);
  for (const f of fs.readdirSync(new URL('../src/fx/', import.meta.url))) for (const m of read('src/fx/' + f).matchAll(/from '(\.[^']+)'/g)) assert.match(m[1], /\?v=v0\.2\.115-alpha$/, f);
});
test('a fast multi-hit never flashes more than three times a second', () => {
  assert.ok(FLASH_GAP >= 334); let n = 0; const img = { classList: { add: () => n++, remove() {} } }, B = new V2BattleFx({}); B.root = { querySelector: () => img }; B.prefs = () => ({ flash: true });
  B.flash('p1'); B.flash('p1'); B.flash('p2'); assert.equal(n, 1); B._flashAt -= FLASH_GAP; B.flash('p2'); assert.equal(n, 2);
});
test('a second jingle keeps the music down for its own full length', async () => {
  let up = 0; const B = new V2BattleFx({ audio: () => ({ duck() {}, unduck: () => up++ }) }); const w = (ms) => new Promise((r) => setTimeout(r, ms));
  B.duck('levelup', 200); await w(120); B.duck('levelup', 200); await w(120); assert.equal(up, 0); await w(130); assert.equal(up, 1);
});
test('dust clouds thin out as they age', () => {
  const P = new Particles({ seed: 2 }), size = (age) => { P.clear(); P.emit(20, 20, { ...STEP_FX.path, n: 1, sp: 0, life: 1 }); P.list[0].t = age; let c = 0; P.draw({ set fillStyle(v) {}, fillRect: () => c++ }); return c; };
  assert.ok(size(0.1) > size(0.5) && size(0.5) > size(0.9));
});
test('evolution: every stage has a sound, particles come in the new form\'s element, reduced motion is sound only', () => {
  const cue = (n, o) => evoStage(n, 0, o).cues.map((c) => c[0]); assert.deepEqual(['evo_veins_hold', 'evo_reveal_front', 'evo_ring_burst', 'evo_cancel'].map((n) => cue(n)[0]), ['evolve_pulse', 'evolve_reveal', 'evolve_done', 'evolve_stop']); for (const id of ['evolve_start', 'evolve_pulse', 'evolve_reveal', 'evolve_done', 'evolve_stop']) assert.ok(CUES[id], id);
  assert.ok(evoStage('evo_veins_hold', 0, { loop: 2 }).cues[0][1].rate > evoStage('evo_veins_hold', 0, { loop: 0 }).cues[0][1].rate); assert.deepEqual(evoStage('evo_reveal_front', 3).cues, []); assert.deepEqual(evoStage('evo_reduced_motion', 0).layers, []);
  assert.notDeepEqual(signature('fire'), signature('water')); for (const el of ELEMENTS) { assert.ok(BITMAPS[signature(el).shape], el); const P = new Particles(); for (const [n, f] of [['evo_veins_grow', 10], ['evo_veins_hold', 2], ['evo_reveal_front', 10], ['evo_ring_burst', 5], ['evo_cancel', 6]]) for (let i = 0; i < f; i++) for (const l of evoStage(n, i, { el, R: 60 }).layers) P.emit(0, 0, l); assert.ok(P.count > 100 && P.dropped === 0 && P.list.every((p) => Number.isFinite(p.life + p.size)), el); }
});
test('evolution: the jingle plays once and the music always comes back', () => {
  const j = [], d = [], E = new V2EvoFx({ audio: () => ({ sfx() {}, duck: (id) => d.push('down ' + id), unduck: (id) => d.push('up ' + id) }), jingle: (id) => j.push(id) });
  E.begin(); for (let i = 0; i < 5; i++) E.stage('evo_ring_burst', i); E.end(); assert.deepEqual(j, ['evolve_done']); assert.ok(E.jingled); assert.deepEqual(d, ['down v2_evo', 'up v2_evo']); E.begin(); assert.equal(E.jingled, false);
});
test('capture bursts happen at the crystal, once: the battle\'s later beat is dropped, and still works on its own', () => {
  const at = [], B = new V2BattleFx({}); B._ensure = () => true; B.root = { isConnected: true, classList: { toggle() {} } }; B.emit = (s, l, o) => at.push(o?.at ?? null); B.prefs = () => ({ reduced: false });
  B.on('caught', { s: 'p2', x: 10, y: 20 }); B.on('caught', { s: 'p2' }); assert.deepEqual(at, [{ x: 10, y: 20 }]); B._capAt -= 4000; B.on('breakout', { s: 'p2' }); assert.equal(at.length, 2);
  const src = read('src/ui/fx_art.js'); for (const b of ['absorb', 'caught', 'breakout', 'reform']) assert.match(src, new RegExp("v2\\('" + b + "'"), b);
});
test('world events that report themselves have a sound: boulders, plates, gates, tides, pay', () => {
  const ids = (e) => logCues(e).map((c) => c[0]); assert.deepEqual(ids({ type: 'boulder' }), ['boulder']); assert.deepEqual(ids({ type: 'puzzle', solved: false }), ['plate']); assert.deepEqual(ids({ type: 'puzzle', solved: true }), ['plate', 'gate']);
  assert.deepEqual(ids({ type: 'hall_gate_news', opened: null, closed: 1 }), ['gate_shut']); assert.deepEqual(ids({ type: 'hall_gate_news', opened: [1, 2], closed: 1 }), []); assert.deepEqual(ids({ type: 'dailyBonus', amount: 50 }), ['coin']); assert.deepEqual(ids({ type: 'merit', n: 0 }), []);
});
const summit = async (store, f) => { // the story effects on a fake clock: every animation frame is 16 ms later
  const keep = [globalThis.localStorage, globalThis.requestAnimationFrame, performance.now]; let now = 0; const cues = [], scene = { fx2: { sfx: (id, o) => cues.push([id, o]) }, camFocus: { x: 10, y: 10 }, flags: new Set(), map: { json: {} } };
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem() {} }; performance.now = () => now; globalThis.requestAnimationFrame = (k) => setImmediate(() => k(now += 16));
  try { const { makeSummitFx } = await import('../src/region9/summit_fx.js'); const fx = makeSummitFx(scene); let top = 0; const base = fx.tween; void base; Object.defineProperty(fx, 'flash', { get: () => fx._f || 0, set: (v) => { fx._f = v; top = Math.max(top, v); } }); await f(fx, scene); return { cues: cues.map((c) => c[0]), top, last: fx.flash, ms: now }; } finally { [globalThis.localStorage, globalThis.requestAnimationFrame, performance.now] = keep; }
};
test('story flashes and quakes follow the options, and are still heard', async () => {
  const full = await summit({}, (fx) => fx.flashOut('200,160,255', 140, 700, 'guardian')); assert.ok(full.top > 0.95 && full.last === 0); assert.deepEqual(full.cues, ['guardian']);
  const calm = await summit({ 'kilumen.reduceFlashing': '1' }, (fx) => fx.flashOut('200,160,255', 140, 700, 'guardian')); assert.ok(calm.top <= 0.3 && calm.ms > 1000); assert.deepEqual(calm.cues, ['guardian']);
  const fade = await summit({ 'kilumen.reduceFlashing': '1' }, (fx) => fx.flashOut('232,228,244', 1400, 2400)); assert.ok(fade.top > 0.95, 'a slow fade is not a flash');
  const still = await summit({ 'kilumen.screenShake': '0' }, async (fx, s) => { const c = s.camFocus; await fx.shake(500, 9); assert.equal(s.camFocus, c); }); assert.deepEqual(still.cues, ['quake']); assert.equal(still.ms, 0);
});
test('real-time battles: never more than three white flashes a second, none when they are off, whole-pixel shake', async () => {
  const src = read('src/rtb/view.js'); assert.match(src, /Math\.round\(\(Math\.random\(\) - 0\.5\) \* this\.shake\)/); const { RtView } = await import('../src/rtb/view.js'), v = Object.create(RtView.prototype), keep = globalThis.localStorage, store = {}; Object.assign(v, { scene: {}, t: 1, shake: 0 }); globalThis.localStorage = { getItem: (k) => store[k] ?? null };
  try { assert.equal(v.flashOk(), true); v.t += 0.1; assert.equal(v.flashOk(), false); v.t += 0.3; assert.equal(v.flashOk(), true); store['kilumen.reduceFlashing'] = '1'; v.t += 1; assert.equal(v.flashOk(), false); v.kick(6); assert.equal(v.shake, 6); v.shake = 0; store['kilumen.screenShake'] = '0'; v.kick(6); assert.equal(v.shake, 0); } finally { globalThis.localStorage = keep; }
  assert.doesNotMatch(read('src/rtb/switch.js').split('/* V2')[1].split('@')[0].split('`')[0], /#fff/);
});
test('the summit camera shows the towering Guardian\'s face on every screen size, inside the map', async () => {
  const { makeSummitFx } = await import('../src/region9/summit_fx.js'), scene = { flags: new Set(), map: { name: 'fin_lab1_now', json: { ondravel: { x: 12, y: 7 } } }, zoom: 2, canvas: { height: 800 } }, fx = makeSummitFx(scene);
  fx.active = true; fx.row = 1; assert.equal(fx.centre().y, 512 - 128, 'still small before the flash'); fx.grown = true; for (const [h, z] of [[720, 2], [800, 2], [1080, 2], [1440, 3]]) { scene.canvas.height = h; scene.zoom = z; assert.equal(fx.centre().y - h / z / 2, 0, h + ': the view starts at the top of the map'); }
  scene.canvas.height = 1300; assert.equal((scene.zoom = 2, fx.centre().y), 512 - 288);
});
