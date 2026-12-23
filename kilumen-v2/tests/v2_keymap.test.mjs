// Kilumen V2: the player's own keys (src/platform/keymap.js). Always a swap, never a lost or doubled key, one layer for every listener.
import test from 'node:test'; import assert from 'node:assert/strict';
import { ACTIONS, bind, reset, label, keyFor, cleanMap, onKey, listen, deviceText } from '../src/platform/keymap.js';
const press = (code, o = {}) => { const e = { type: 'keydown', code, key: code, target: null, stopped: false, preventDefault() {}, stopImmediatePropagation() { this.stopped = true; }, ...o }; onKey(e); return e; };
test('a free key takes over the action and the old key goes quiet', () => { reset(); assert.deepEqual(bind('KeyF', 'KeyJ'), { ok: true, swapped: null });
  const e = press('KeyJ'); assert.equal(e.code, 'KeyF'); assert.equal(e.key, 'f'); assert.equal(press('KeyF').code, 'Unidentified'); assert.equal(press('KeyJ', { type: 'keyup' }).code, 'KeyF'); assert.equal(label('KeyF'), 'J'); });
test('a key in use changes places, twice over, and every action keeps one key of its own', () => { reset(); assert.equal(bind('KeyF', 'KeyE').swapped, 'KeyE'); assert.equal(keyFor('KeyE'), 'KeyF'); assert.equal(press('KeyE').code, 'KeyF'); assert.equal(press('KeyF').code, 'KeyE');
  bind('KeyW', 'KeyE'); bind('ShiftLeft', 'KeyF'); const all = ACTIONS.map((a) => keyFor(a[0])); assert.equal(new Set(all).size, all.length);
  bind('KeyF', 'KeyF'); bind('KeyE', 'KeyE'); bind('KeyW', 'KeyW'); bind('ShiftLeft', 'ShiftLeft'); const b = ACTIONS.map((a) => keyFor(a[0])); assert.deepEqual(b, ACTIONS.map((a) => a[0])); });
test('fixed keys, typing and browser shortcuts are left alone', () => { reset(); for (const k of ['Enter', 'Escape', 'ArrowUp', 'Space', 'KeyF1', 'Digit1', 'F3']) assert.equal(bind('KeyF', k).ok, false, k);
  bind('KeyF', 'KeyJ'); assert.equal(press('KeyJ', { ctrlKey: true }).code, 'KeyJ'); const input = { closest: (s) => /input/.test(s) }; assert.equal(press('KeyJ', { target: input }).code, 'KeyJ'); });
test('listening takes exactly one press, keyup included', () => { reset(); let got = 0; listen((c) => { got = c; }); assert.ok(press('KeyL', { repeat: true }).stopped); assert.equal(got, 0); assert.ok(press('KeyL').stopped); assert.equal(got, 'KeyL'); assert.ok(press('KeyL', { type: 'keyup' }).stopped); assert.ok(!press('KeyL').stopped);
  listen((c) => { got = c; }); press('Escape'); assert.equal(got, null); press('Escape', { type: 'keyup' }); });
test('a damaged stored map is cleaned', () => { assert.deepEqual(cleanMap({ KeyF: 'KeyJ', KeyE: 'KeyJ', KeyQ: 'Enter', Nope: 'KeyP' }), { KeyF: 'KeyJ' }); assert.deepEqual(cleanMap({ KeyF: 'KeyE' }), {}); assert.deepEqual(cleanMap(null), {}); });
test('gamepad wording reads with the own key on a keyboard', () => { reset(); assert.equal(deviceText('Press A on a crystal.', 'keyboard'), 'Press F on a crystal.'); assert.equal(deviceText('Press A on a crystal.', 'controller'), 'Press A on a crystal.'); assert.equal(deviceText('A plan.', null), 'A plan.'); });
