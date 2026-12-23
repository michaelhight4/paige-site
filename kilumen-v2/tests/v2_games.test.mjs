// Kilumen V2 (lane 2): sound of the {town} Games, the derby, storm battles and people nearby. Pure rules, plus real event logic.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { V2GamesFx, between, eventCues, meetCues, podiumCues } from '../src/fx/v2_games_fx.js';
import { EVENTS } from '../src/sports/town_events.js'; import { tug } from '../src/sports/tug.js';
import { OLY_ANIM, animPlan } from '../src/sports/olympics_anim.js'; import { podiumPlan } from '../src/sports/olympics_podium.js';
import { makeSfx } from '../src/sports/hype.js'; import { CUES, BEDS } from '../src/audio/v2/sfx_bank.js';
import { soundscapeFor, surroundings } from '../src/audio/v2/scape.js'; import { renderSong, SONGS } from '../src/audio/v2/songs.js';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

/** Plays an event with seeded random input and collects its cues. */
function playEvent(ev, seed = 1) {
  let a = seed; const r = () => (a = (a * 16807) % 2147483647) / 2147483647, st = { agility: 60, focus: 60, power: 60, stamina: 60, speed: 60 }, s = ev.create('t' + seed, st, 3, [st, st, st], 0.5), n = {}; let snap = null;
  for (let i = 0; i < 60 * 70 && !s.done; i++) { const hit = r() < 0.06, k = ['left', 'right', 'up', 'down', 'tap'][Math.floor(r() * 5)], inp = { hold: { left: r() < 0.5 && i % 90 < 45, right: i % 90 >= 45 } }; if (hit) inp[k] = true; ev.step(s, 1 / 60, inp); const o = eventCues(ev.id, s, snap); snap = o.snap; for (const [c] of o.cues) n[c] = (n[c] || 0) + 1; }
  return { n, s };
}
test('every town event has sound for its own actions, for mistakes, for the start and the finish', () => {
  const must = { garden_hop: ['hop', 'land_water'], tide_run: ['hop', 'land_water'], signal_relay: ['relay_lamp', 'game_bad'], ice_slide: ['ice_scrape'], lantern_catch: ['game_good'], forge_push: ['heave'], tug_of_war: ['heave', 'race_whoosh'] };
  for (const ev of [...EVENTS, tug]) { const all = {}; for (const seed of [1, 7, 23]) { const { n, s } = playEvent(ev, seed); assert.ok(s.done, ev.id); assert.equal(n.race_go, 1, ev.id); assert.equal(n.race_tape, 1, ev.id); Object.assign(all, n); }
    for (const c of Object.keys(all)) assert.ok(CUES[c], `${ev.id} -> ${c}`); for (const c of must[ev.id]) assert.ok(all[c], `${ev.id} never played ${c}`); }
});
test('Signal Relay: each lamp has its own note, and a repeated lamp sounds twice', () => {
  const s = { phase: 'show', ph: -0.05, showRate: 0.5, seq: [2, 2, 0], lit: 2, score: 0, miss: 0, pos: 0, left: 50, done: false }; let p = eventCues('signal_relay', { ...s, ph: 0.5 }, null).snap; const rates = [];
  for (const ph of [-0.05, -0.3, -0.55, -1.05]) { const o = eventCues('signal_relay', { ...s, ph }, p); p = o.snap; rates.push(...o.cues.map((c) => c[1].rate)); } assert.equal(rates.length, 3); assert.equal(rates[0], rates[1]); assert.notEqual(rates[1], rates[2]);
});
const kilu = (i) => ({ species: 'rillop', level: 10, nickname: 'K' + i }), rows = [90, 80, 70, 60].map((score, i) => ({ who: i === 1 ? 'me' : 'r' + i, name: 'N' + i, kilu: kilu(i), score, place: i + 1, pts: 10 - i }));
test('Games events and podiums: cue sheets are in order, inside the scene, and every cue exists', () => {
  for (const id of Object.keys(OLY_ANIM)) { const plan = animPlan(id, rows), l = meetCues(plan); assert.ok(l.every(([t, c], i) => CUES[c] && t >= 0 && t <= plan.end + 0.01 && (!i || t >= l[i - 1][0])), id); assert.equal(l.filter((x) => x[1] === 'race_count').length, 3); assert.equal(l.filter((x) => x[1] === 'race_tape').length, 1); }
  const plan = podiumPlan({ kind: 'event', id: 'sprint', rows, prev: [], table: rows, n: 1, of: 3 }), l = podiumCues(plan); assert.equal(l.filter((x) => x[1] === 'race_stamp').length, 3); assert.ok(l.every(([t, c]) => CUES[c] && t < plan.win0));
});
test('skipping to the end plays the finish once instead of everything at once', () => {
  const plan = animPlan('sprint', rows), l = meetCues(plan); assert.deepEqual(between(l, 0.5, plan.end).map((x) => x[1]), ['race_tape', 'crowd_roar']); assert.ok(between(l, 1.1, 1.3).some((x) => x[1] === 'race_go'));
  const seen = [], G = new V2GamesFx({ audio: () => ({ sfx: (id) => seen.push(id) }), jingle: (id) => seen.push(id) }); G.show('meet', plan, 0.02); G.show('meet', plan, plan.end); G.show('meet', plan, plan.end); assert.deepEqual(seen, ['race_count', 'race_tape', 'crowd_roar']);
});
test('watched races: every sound name plays an existing cue (they were all silent)', () => {
  const seen = [], G = new V2GamesFx({ audio: () => ({ sfx: (id) => seen.push(id), tension: (v) => seen.push('tension' + v) }), jingle: (id) => seen.push(id) }); globalThis.kilumen = { fx: { games: G } };
  try { const s = makeSfx(null); for (const k of ['thud', 'go', 'tick', 'slash', 'stamp', 'cheer', 'gasp', 'roar', 'whoosh', 'hop', 'fanfare', 'record', 'coin']) { const n = seen.length; s[k](); assert.equal(seen.length, n + 1, k); assert.ok(CUES[seen.at(-1)], k); } s.cheer(); assert.equal(seen.filter((x) => x === 'crowd_cheer').length, 1); s.music(1.18); assert.equal(seen.at(-1), 'tension1'); s.music(1); assert.equal(seen.at(-1), 'tension0'); } finally { delete globalThis.kilumen; }
  assert.doesNotMatch(read('src/sports/hype.js') + read('src/sports/index.js'), /sfxOut|musicRate|new \(window\.AudioContext/);
});
test('the stands: loud after a cheer, calmer later, silent when the screen closes', () => {
  const G = new V2GamesFx({ audio: () => null, jingle() {} }), doc = { up: true, querySelector() { return this.up ? {} : null; } }; let now = 10; G._now = () => now; assert.equal(G.level(doc), 0); G.cue('crowd_roar'); assert.equal(G.level(doc), 1); now += 4; const v = G.level(doc); assert.ok(v > 0.4 && v < 0.7); doc.up = false; assert.equal(G.level(doc), null); doc.up = true; assert.equal(G.level(doc), 0);
  assert.ok(soundscapeFor({ map: 'route1', games: 1 }).beds.crowd > soundscapeFor({ map: 'route1', games: 0 }).beds.crowd); assert.ok(!soundscapeFor({ map: 'route1', games: 0 }).life.length);
});
test('people nearby: a square murmurs, one passer-by does not, night is quieter', () => {
  const S = (o) => soundscapeFor({ map: 'saltmere', ...o }).beds.murmur || 0; assert.equal(S({ people: 0.7 }), 0); assert.ok(S({ people: 3 }) > 0.5); assert.ok(S({ people: 3, phase: 'night' }) < S({ people: 3 })); assert.ok(S({ people: 3, weather: 'rain' }) < S({ people: 3 }));
  assert.ok(soundscapeFor({ map: 'house_1f', people: 4 }).beds.murmur > 0); assert.ok(!soundscapeFor({ map: 'greystone_b1', people: 4 }).beds.murmur); assert.ok(BEDS.murmur && BEDS.crowd);
  const map = { width: 9, height: 9, code: () => 0, tile: () => 0 }, near = surroundings({ map, player: { x: 4, y: 4 }, npcs: { list: [{ x: 4, y: 5 }, { x: 5, y: 4 }] } }), far = surroundings({ map, player: { x: 4, y: 4 }, npcs: { list: [{ x: 40, y: 5 }] } }); assert.ok(near.people > 1.5); assert.equal(far.people, 0);
});
test('storm battles: rain under them, and thunder either from the bolt on screen or on its own', () => {
  const S = (o) => soundscapeFor({ map: 'mirefen', busy: true, ...o }); assert.ok(S({ weather: 'storm', bolts: true }).beds.rain); assert.deepEqual(S({ weather: 'storm', bolts: true }).life, []); assert.equal(S({ weather: 'storm' }).life[0][0], 'thunder'); assert.ok(!S({ weather: 'fair' }).beds.rain); assert.match(read('src/region56/weather_lite.js'), /games\?\.thunder/);
});
test('the Games song: final-stretch layer has the same length, so it can come in on any beat', () => { const o = renderSong('games', 11025); assert.equal(o.tension.L.length, o.main.L.length); assert.equal(o.main.L.length, Math.round(SONGS.games.bars * 4 * 60 / 132 * 11025)); });
test('the Aurelith Games screen only uses names it has', () => { const s = read('src/sports/town_ui.js'), a = s.indexOf('function majorIntro'), b = s.indexOf('function majorRoundCard'); assert.doesNotMatch(s.slice(a, b), /\bev\./); });

test('Games buttons: a real click sounds, a click the drag guard swallowed is silent, disabled buttons are silent', async () => {
  const on = {}, heard = [], fx = new V2GamesFx({ audio: () => null }); fx.cue = (id) => heard.push(id);
  fx.listen({ addEventListener: (k, f) => { on[k] = f; } });
  const btn = (a, disabled = false) => ({ disabled, dataset: { a }, getAttribute: () => null, closest(s) { return s === '.pad' ? null : this; } });
  const click = (b, defaultPrevented) => on.click({ target: b, defaultPrevented });
  click(btn('go'), false); click(btn('back'), false); click(btn('go'), true); click(btn('go', true), false);
  await new Promise((r) => setTimeout(r, 15));
  assert.deepEqual(heard, ['select', 'back']);
});
