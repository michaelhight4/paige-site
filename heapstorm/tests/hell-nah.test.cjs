// Run: node heapstorm/tests/hell-nah.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const src = html.match(/src="\/heapstorm\/(assets\/index-[^"?]+)/)[1];
const bundle = fs.readFileSync(path.join(__dirname, '..', src), 'utf8');

const colorCtx = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../colors.js'), 'utf8'), { window: colorCtx });
const win = { HS_COLORS: colorCtx.HS_COLORS };
const deckStart = bundle.indexOf('const Ea=window.HS_COLORS.order');
const deckEnd = bundle.indexOf('function Co(a)', deckStart);
assert(deckStart >= 0 && deckEnd > deckStart);
const buildDeck = vm.runInNewContext(bundle.slice(deckStart, deckEnd) + ';qv', { window: win });
for (const gen of [0, 1]) {
  for (const enabled of [false, true]) {
    const deck = buildDeck(gen, { hellNah: enabled });
    assert.equal(deck.filter(c => c.kind === 'hellNah').length, enabled ? 3 : 0);
    assert.equal(deck.length, enabled ? 195 : 192);
    assert.equal(new Set(deck.map(c => c.id)).size, deck.length);
  }
}
assert.equal(buildDeck().filter(c => c.kind === 'hellNah').length, 0);
for (const doubleWilds of [false, true]) for (const doubleColourCards of [false, true]) {
  const deck = buildDeck(0, { hellNah: true, doubleWilds, doubleColourCards });
  assert.equal(deck.filter(c => c.kind === 'hellNah').length, doubleWilds ? 6 : 3);
  assert.equal(deck.length, 160 * (doubleColourCards ? 2 : 1) + 35 * (doubleWilds ? 2 : 1));
  assert.equal(new Set(deck.map(c => c.id)).size, deck.length);
}

(async () => {
  const start = bundle.indexOf('const gt=async');
  const end = bundle.indexOf(',ol=S=>{l(S),localStorage.setItem("hs_name",S)}', start);
  assert(start >= 0 && end > start);
  const events = [], errors = [];
  const gt = vm.runInNewContext(bundle.slice(start, end) + ';gt', {
    Za: { current: false }, rn: () => {}, sn: e => errors.push(e.message), W: 'local', mt: () => {}
  });
  let release;
  const first = gt(() => new Promise(r => { release = () => { events.push('settings'); r({}); }; }), 'settings');
  const second = gt(async () => { events.push('start'); return {}; }, 'start');
  const duplicate = gt(async () => { events.push('duplicate start'); return {}; }, 'start');
  await new Promise(r => setImmediate(r));
  release();
  await Promise.all([first, second, duplicate]);
  assert.deepEqual(events, ['settings', 'start']);

  let fail;
  const bad = gt(() => new Promise((_, reject) => { fail = () => reject(new Error('save failed')); }), 'settings');
  const blocked = gt(async () => { events.push('unexpected start'); return {}; }, 'start');
  await new Promise(r => setImmediate(r));
  fail();
  await Promise.all([bad, blocked]);
  assert.deepEqual(events, ['settings', 'start']);
  assert.equal(errors[0], 'save failed');

  await gt(async () => { events.push('retry'); return {}; }, 'start');
  assert.deepEqual(events, ['settings', 'start', 'retry']);
  console.log('Frontend Hell Nah deck and settings queue tests passed.');
})().catch(e => { console.error(e); process.exit(1); });
