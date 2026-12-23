// Kilumen V2 (lane 2): sounds of the screens outside the main menu loop: choice boxes, rests, feeder tabs, train list, first screens, credits.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { FEED_CUES, healWatch, logCues, modalCue } from '../src/fx/v2_dispatch.js';
import { hookModal } from '../src/fx/v2_fx.js';
import { CUES } from '../src/audio/v2/sfx_bank.js';
import { SONGS, v2SourceFor } from '../src/audio/v2/songs.js';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('choice boxes: moving, choosing and cancelling are heard, by keys and by mouse, and the answer is unchanged', () => {
  const heard = [], got = [], ui = { modal: null }; hookModal(ui, (id) => heard.push(id)); hookModal(ui, () => assert.fail('hooked twice'));
  const box = () => ({ handle: ({ dir, a, b }) => { if (dir) got.push(dir); if (a) got.push('a'); if (b) got.push('b'); }, pick: (i) => got.push(i), back: () => got.push('x') });
  ui.modal = box(); ui.modal.handle({}); assert.deepEqual(heard, [], 'an idle frame is silent');
  ui.modal.handle({ dir: 'up' }); ui.modal.handle({ a: true }); ui.modal.handle({ b: true }); ui.modal.pick(2); ui.modal.pick(-1); ui.modal.back();
  assert.deepEqual(heard, ['cursor', 'select', 'back', 'select', 'cursor', 'back']); assert.deepEqual(got, ['up', 'a', 'b', 2, -1, 'x']);
  ui.modal = null; assert.equal(ui.modal, null); heard.length = 0; ui.modal = { handle() {}, pick() {}, back() {} }; ui.modal.handle({ a: true }); ui.modal.back(); assert.deepEqual(heard, [], 'the Saving... box takes no input, so it makes no sound');
  for (const q of [{ a: 1 }, { b: 1 }, { dir: 'up' }]) assert.ok(CUES[modalCue('keys', q)]);
});
test('a rest without the machine is heard; one with the machine is heard once', () => {
  const n = healWatch(); assert.equal(n('heal'), true); assert.equal(n('machine'), false); assert.equal(n('heal'), false); assert.equal(n('heal'), true);
  assert.equal(n('machine'), false); assert.equal(n('blackout'), false); assert.equal(n('heal'), true, 'a blackout does not swallow the next rest'); assert.equal(n('step'), false); assert.equal(n(undefined), false);
});
test('the companion joining, and every feeder sound, use cues that exist', () => {
  assert.ok(CUES[logCues({ type: 'open2', step: 'joined' })[0][0]]); assert.deepEqual(logCues({ type: 'open2', step: 'identity' }), []);
  for (const m of read('src/feeds/index.js').matchAll(/feedSfx\('(\w+)'\)/g)) assert.ok(CUES[FEED_CUES[m[1]]], m[1]);
});
test('the credits have their own song, and the music follower keeps it for as long as they roll', () => {
  assert.deepEqual(v2SourceFor('credits'), { song: 'credits' }); assert.equal(SONGS.credits.ch.split(' ')[0], 'F');
  const a = read('src/audio/audio.js'); assert.ok(a.indexOf("'.cr-wrap'") > 0 && a.indexOf("'.cr-wrap'") < a.indexOf('trackFor({ map: scene.map?.name'), 'checked before the map song'); assert.ok(read('src/ui/credits.js').includes("className = 'cr-wrap'"));
});
