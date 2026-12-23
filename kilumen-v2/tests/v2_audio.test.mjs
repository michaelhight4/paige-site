// Kilumen V2 audio (lane 2): the SFX bank, songs, soundscape rules and terrain mapping. Pure modules, no browser.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { CATS, CUES, BEDS, HIT_ELEMENTS, hitCue, castCue, renderCue, renderBed } from '../src/audio/v2/sfx_bank.js';
import { BACKING, SONGS, halfBars, parseChord, parseLead, renderBacking, renderSong, v2SourceFor } from '../src/audio/v2/songs.js';
import { lufs, peak, burstRms } from '../src/audio/v2/synth.js';
import { terrainOf, soundscapeFor, isIndoorName, placeOf } from '../src/audio/v2/scape.js';
import { DRAFT_MUSIC, SFX, audioSettings, musicTrackIds, trackFor } from '../src/audio/audio.js';
import { ELEMENTS } from '../src/battle/data/elements.js';
import { isIndoor } from '../src/overworld/clock.js';
const RATE = 22050, dB = (x) => 20 * Math.log10(x);

test('every V1 sound id has a V2 cue (the shared Kilu cry stays the approved file)', () => {
  for (const id of Object.keys(SFX)) if (id !== 'kilu_cry') assert.ok(CUES[id], id);
  assert.equal(CUES.kilu_cry, undefined);
});
test('every battle element has its own hit and cast cue', () => {
  for (const el of ELEMENTS) { assert.ok(HIT_ELEMENTS.includes(el), el); assert.equal(hitCue(el), 'hit_' + el); assert.ok(CUES[castCue(el)], el); }
  assert.equal(hitCue('nope'), 'hit_normal'); assert.equal(castCue(undefined), 'cast_normal');
});
test('every cue variant renders: finite, audible, no clipping, silent ends, repeatable', () => {
  for (const [id, c] of Object.entries(CUES)) { assert.ok(CATS[c.cat], id);
    for (let v = 0; v < c.n; v++) { const o = renderCue(id, v, RATE), p = peak(o.L, o.R);
      assert.ok(Number.isFinite(p) && o.L.every(Number.isFinite), `${id} finite`); assert.ok(p > 0.003 && p <= 0.9, `${id}/${v} peak ${p}`); assert.ok(Math.abs(o.L.at(-1)) < 0.002, `${id} ends in a click`); assert.ok(o.L.length / RATE < 5, `${id} too long`); } }
  assert.deepEqual(renderCue('crit', 0, RATE).L.slice(500, 520), renderCue('crit', 0, RATE).L.slice(500, 520));
});
test('balance: steps sit under UI, UI under hits, crit is the loudest hit', () => {
  const lv = (id) => { const o = renderCue(id, 0, RATE); return dB(burstRms(o.L, o.R, RATE)); };
  assert.ok(lv('step_grass') < lv('select') && lv('select') < lv('hit_fire') && lv('hit_fire') < lv('crit')); assert.ok(lv('hit_weak') < lv('hit_normal') && lv('hit_strong') > lv('hit_weak'));
});
test('ambience beds loop without a seam', () => { for (const id of Object.keys(BEDS)) { const o = renderBed(id, RATE), n = o.L.length; let mx = 0; for (let i = 1; i < n; i++) mx = Math.max(mx, Math.abs(o.L[i] - o.L[i - 1])); assert.ok(Math.abs(o.L[0] - o.L[n - 1]) <= mx * 1.05 + 1e-4, id); } });
test('approved identity: town F 100, route D 132, battle Am 152; the approved recordings stay the lead', () => {
  assert.deepEqual([BACKING.town.bpm, BACKING.route.bpm, BACKING.battle.bpm], [100, 132, 152]); assert.equal(BACKING.town.ch.split(' ')[0], 'F'); assert.equal(BACKING.route.ch.split(' ')[0], 'D');
  for (const [id, loop] of Object.entries(DRAFT_MUSIC)) assert.equal(v2SourceFor(id, DRAFT_MUSIC).loop, loop);
  for (const [id, S] of Object.entries(SONGS)) assert.equal(S.bpm, id === 'games' ? 132 : 100); assert.equal(SONGS.games.ch.split(' ')[0], 'D'); // the Games song belongs to the Trail family
});
test('songs are well formed and every track id resolves to a real source', () => {
  for (const [id, S] of Object.entries(SONGS)) { assert.equal(parseLead(S.lead).eighths, S.bars * 8, id); assert.equal(halfBars(S.ch).length, S.bars * 2, id); halfBars(S.ch).forEach(parseChord); }
  for (const [id, B] of Object.entries(BACKING)) if (B.ch) assert.equal(B.ch.split(' ').length, B.beats / 2, id);
  const layout = JSON.parse(fs.readFileSync(new URL('../art/world/overworld/world_layout.json', import.meta.url)));
  for (const id of [...musicTrackIds(layout), 'battle']) { const s = v2SourceFor(id, DRAFT_MUSIC); assert.ok(s.loop ? BACKING[s.loop] : SONGS[s.song], id); }
});
test('stems match the lead length and sit under it; songs hit the loudness target', () => {
  const n = Math.round(28.8 * RATE), b = renderBacking('town', n, RATE); for (const s of Object.values(b)) { assert.equal(s.L.length, n); assert.ok(lufs(s.L, s.R, RATE) < -24); }
  assert.ok(renderBacking('battle', RATE * 4, RATE).tension); const o = renderSong('hearth', RATE); assert.ok(Math.abs(lufs(o.main.L, o.main.R, RATE) + 17.5) < 0.7);
});
test('footstep terrain from tile names', () => {
  const T = (g, d = '', e) => terrainOf(g, d, e);
  assert.equal(T('grass_3'), 'grass'); assert.equal(T('path_1'), 'path'); assert.equal(T('path>grass_0110_1111_w2'), 'path'); assert.equal(T('water>grass_0001'), 'grass'); assert.equal(T('sand>grass_1100'), 'sand');
  assert.equal(T('x_snow_2'), 'snow'); assert.equal(T('x_ice_0'), 'ice'); assert.equal(T('i_floor_oak_1', '', { indoor: true }), 'wood'); assert.equal(T('i_floor_carpet_red'), 'carpet'); assert.equal(T('i_floor_marble'), 'stone'); assert.equal(T('i_floor_metal'), 'metal');
  assert.equal(T('grass_1', 'bridge_h'), 'bridge'); assert.equal(T('x_city_plaza_1'), 'stone'); assert.equal(T('x_bog_1'), 'mud'); assert.equal(T('grass_1', '', { water: true }), 'water'); assert.equal(T('', '', { indoor: true }), 'wood'); assert.equal(T('x_icehall_floor'), 'stone');
});
test('soundscape follows place, clock and weather', () => {
  const S = (o) => soundscapeFor(o), life = (o) => S(o).life.map((x) => x[0]);
  assert.ok(life({ map: 'route1', phase: 'day', trees: 0.2 }).includes('bird_a')); assert.ok(S({ map: 'route1', phase: 'night' }).beds.crickets > 0); assert.ok(!life({ map: 'route1', phase: 'night' }).includes('bird_a'));
  assert.equal(S({ map: 'greystone_b1' }).space, 'cave'); assert.equal(S({ map: 'house_1f' }).space, 'room'); assert.ok(!S({ map: 'house_1f' }).beds.leaves); assert.ok(S({ map: 'tidewater_coast', water: 0.3 }).beds.surf > 0.5); assert.ok(S({ map: 'route1', weather: 'rain' }).beds.rain === 1);
  for (const m of ['house_1f', 'route1', 'heal_brookhollow', 'shop_int', 'brookhollow', 'lab_x']) assert.equal(isIndoorName(m), isIndoor(m), m);
  for (const o of [{ map: 'route1' }, { map: 'mirefen', phase: 'night', water: 0.2 }, { map: 'cindervale_caldera' }, { map: 'x', weather: 'storm' }]) { const s = S(o); for (const b of Object.keys(s.beds)) assert.ok(BEDS[b], b); for (const [c] of s.life) assert.ok(CUES[c], c); }
});
test('places come from the real map tiles: rooms sound like rooms, caves like caves, snowfields like snow', () => {
  const W = new URL('../art/world/overworld/', import.meta.url), byId = new Map();
  for (const f of fs.readdirSync(W)) if (/^tileset.*\.json$/.test(f)) for (const t of JSON.parse(fs.readFileSync(new URL(f, W))).tiles || []) if (t.name && !byId.has(t.id)) byId.set(t.id, t);
  const P = {}; for (const f of fs.readdirSync(new URL('maps/', W))) { if (!f.endsWith('.json')) continue; const j = JSON.parse(fs.readFileSync(new URL('maps/' + f, W))); if (j.layers) P[f.slice(0, -5)] = placeOf({ name: f.slice(0, -5), layers: j.layers, _byId: byId }); }
  assert.ok(Object.keys(P).length > 150);
  for (const n of ['shop_lanternport', 'shop_cindervale', 'shop_cairnfold', 'aurelith_arena', 'aurelith_arena_room_5', 'lanternport_lighthouse_f2', 'fin_lab1_now_f1', 'house_int_a', 'saltmere_hall_int']) { assert.ok(P[n].indoor, n); const s = soundscapeFor({ map: n, place: P[n], trees: 0.3 }); assert.ok(!s.beds.wind && !s.life.length, n); }
  for (const n of ['route1', 'brookhollow', 'gullhaven', 'gullhaven_sea', 'aurelith_galleria_roof', 'cindervale', 'r9_cloudway', 'fin_lab1_now']) assert.ok(!P[n].indoor && !P[n].cave, n);
  for (const n of ['r9_cloudway', 'r9_cloudline', 'fin_lab1_now', 'frostspire']) assert.ok(P[n].snow, n); assert.ok(!P.route1.snow); assert.ok(P.aurelith_cave_e.cave && !P.aurelith_cave_e.indoor);
  const T = (map, zone = 'aurelith') => trackFor({ map, zone, phase: 'day', place: P[map] });
  assert.equal(T('aurelith_cave_e'), 'cave'); assert.equal(T('shop_lanternport'), 'interior'); assert.equal(T('aurelith_arena_room_1'), 'hall'); assert.equal(T('saltmere_hall_int'), 'hall'); assert.equal(T('aurelith'), 'aurelith.day'); assert.equal(T('house_int_a'), trackFor({ map: 'house_int_a' }));
  assert.equal(placeOf(null).indoor, false);
});
test('settings: ambience volume has a default, is clamped and saved like the others', () => { assert.equal(audioSettings({}, null).settings.ambience, 0.7); assert.equal(audioSettings({}, { ambience: 3 }).settings.ambience, 1); });
