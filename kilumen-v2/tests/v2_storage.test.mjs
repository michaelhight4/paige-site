// Kilumen V2 UX: storage moves, save copies, the panel cursor, pad buttons, key names.
import test from 'node:test';
import assert from 'node:assert/strict';
const V = '?v=v0.2.115-alpha';
const { storedView, storedElements, swapWithTeam, moveToBox, sortBox, release } = await import('../src/systems/storage_ops.js' + V);
const { packSave, unpackSave, CONTROLS } = await import('../src/ui/help_screens.js' + V);
const { nearest } = await import('../src/ui/overlay_nav.js' + V);
const K = await import('../src/rtb/keys.js' + V);

const cr = (species, level, o = {}) => ({ uid: species + level, species, level, hp: 10, ...o });
function sysOf(team, ...boxes) {
  const bag = { got: [], add(id, n = 1) { if (this.full) return { ok: false, reason: 'full' }; this.got.push(id); return { ok: true, added: n }; } };
  return { bag, party: { list: team, changed: 0, _changed() { this.changed++; } },
    archive: { cfg: { archiveBoxSize: 3 }, boxes, box(i) { return (this.boxes[i] ||= []); }, take(b, s) { return this.box(b).splice(s, 1)[0] || null; } } };
}

test('trade places works with a full team and keeps both creatures', () => {
  const s = sysOf([cr('nibbin', 5), cr('capling', 6)], [cr('brimtoad', 9)]);
  assert.equal(swapWithTeam(s, 1, 0, 0).ok, true);
  assert.deepEqual([s.party.list[1].species, s.archive.box(0)[0].species], ['brimtoad', 'capling']); assert.equal(s.party.changed, 1);
});
test('the last creature able to battle stays: no swap for a fainted one, no release', () => {
  const s = sysOf([cr('nibbin', 5), cr('capling', 6, { hp: 0 })], [cr('brimtoad', 9, { hp: 0 })]);
  assert.equal(swapWithTeam(s, 0, 0, 0).reason, 'last_one'); assert.equal(release(s, { team: 0 }).reason, 'last_one');
  assert.equal(s.party.list.length, 2); assert.equal(release(s, { team: 1 }).ok, true);
});
test('move to another box: a full box changes nothing', () => {
  const s = sysOf([cr('nibbin', 5)], [cr('capling', 1)], [cr('capling', 2), cr('capling', 3), cr('capling', 4)]);
  assert.equal(moveToBox(s, 0, 0, 1).reason, 'box_full'); assert.equal(moveToBox(s, 0, 0, 0).reason, 'same'); assert.equal(s.archive.box(0).length, 1);
  assert.equal(moveToBox(s, 0, 0, 2).ok, true); assert.equal(s.archive.box(2)[0].level, 1); assert.equal(moveToBox(s, 0, 5, 2).reason, 'none');
});
test('let go: locked creatures stay, a held item returns to the pack', () => {
  const s = sysOf([cr('nibbin', 5)], [cr('capling', 1, { locked: true }), cr('capling', 2, { held: 'small_salve' })]);
  assert.equal(release(s, { box: 0, slot: 0 }).reason, 'locked');
  assert.equal(release(s, { box: 0, slot: 1 }).ok, true); assert.deepEqual(s.bag.got, ['small_salve']); assert.equal(s.archive.box(0).length, 1);
});
test('filter by element spans every box and keeps real positions', () => {
  const s = sysOf([], [cr('brimtoad', 1), cr('capling', 2)], [cr('capling', 3)]), els = storedElements(s.archive, ['grass', 'water', 'fire', 'earth']);
  assert.ok(els.includes('grass')); assert.deepEqual(storedView(s.archive, 0, 'grass').map((e) => [e.box, e.slot]), [[0, 1], [1, 0]]);
});
test('sort by level and by kind', () => {
  const s = sysOf([], [cr('b', 1), cr('a', 5), cr('b', 9)]), idx = (k) => 'ab'.indexOf(k);
  sortBox(s.archive, 0, 'level', idx); assert.deepEqual(s.archive.box(0).map((c) => c.level), [9, 5, 1]);
  sortBox(s.archive, 0, 'kind', idx); assert.deepEqual(s.archive.box(0).map((c) => c.level), [5, 9, 1]);
});
test('save copies: round trip, and anything that is not a V2 save is refused', () => {
  const raw = JSON.stringify({ a: 1, b: ['x'] }), yes = () => true;
  assert.deepEqual(unpackSave(packSave(raw, 2), yes), { ok: true, raw });
  for (const bad of ['', '{', 'null', '[]', raw, JSON.stringify({ game: 'kilumen', save: {} }), JSON.stringify({ game: 'kilumen-v2', save: 'x' })]) assert.equal(unpackSave(bad, yes).ok, false, bad);
  assert.match(unpackSave(packSave(raw, 1), () => false).why, /damaged/); assert.equal(unpackSave(packSave('{}', 1)).ok, false);
});
test('panel cursor goes to the nearest button in that direction, or stays', () => {
  const b = (x, y) => ({ x, y, width: 10, height: 10 }), all = [b(0, 0), b(20, 0), b(0, 20), b(60, 22)];
  assert.equal(nearest(all[0], all, 'right'), 1); assert.equal(nearest(all[0], all, 'down'), 2); assert.equal(nearest(all[2], all, 'right'), 3); assert.equal(nearest(all[0], all, 'up'), -1);
});
test('real-time battle pad buttons never share a job', () => {
  const l = [...Object.values(K.PAD_FACE), ...K.PAD_SKILL_BUTTONS, K.PAD_DODGE, K.PAD_CRYSTAL, K.PAD_LEAVE, K.PAD_TEAM]; assert.equal(new Set(l).size, l.length);
});
test('Controls lists every group with a keyboard or mouse way to do each thing', () => {
  for (const [h, rows] of CONTROLS) { assert.ok(h); for (const [what, k, m] of rows) assert.ok(k || m, what); }
});
