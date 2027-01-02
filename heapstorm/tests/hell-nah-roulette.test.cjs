// Run: node heapstorm/tests/hell-nah-roulette.test.cjs
// Optionally set HEAPSTORM_BACKEND to a directory containing the edge function source.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const src = html.match(/src="\/heapstorm\/(assets\/index-[^"?]+)/)[1];
const bundle = fs.readFileSync(path.join(__dirname, '..', src), 'utf8');
const colorCtx = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../colors.js'), 'utf8'), { window: colorCtx });
const win = { HS_COLORS: colorCtx.HS_COLORS };
const start = bundle.indexOf('const Ea=window.HS_COLORS.order');
const end = bundle.indexOf('const Kv=a=>', start);
assert(start >= 0 && end > start);
const local = vm.runInNewContext(bundle.slice(start, end) + ';({apply:Hi,canPlay:Lf})', { crypto: globalThis.crypto, window: win });

const card = (id, color = 'red') => ({ id, kind: 'number', color, value: 3 });
const plain = x => JSON.parse(JSON.stringify(x));

function fixture({ enabled = true, hasHellNah = true, capped = false, direction = 1, mode = 'classic' } = {}) {
  const players = ['A', 'B', 'C', 'D'].map(id => ({
    id, name: id, hand: [card(id + '1'), card(id + '2')], out: false, calledLast: false
  }));
  players[0].hand.push({ id: 'roulette', kind: 'wildRoulette', color: null });
  if (hasHellNah) players[1].hand.push({ id: 'hn', kind: 'hellNah', color: null });
  const draws = capped
    ? Array.from({ length: 30 }, (_, i) => card('d' + i, 'red'))
    : [card('d0', 'red'), card('d1', 'yellow'), card('d2', 'blue'), card('d3', 'red')];
  const s = {
    players, drawPile: draws.reverse(), discard: [card('top', 'green')], setAside: [],
    current: 0, direction, activeColor: 'green', pendingDraw: 0, pendingMin: 0,
    phase: 'playing', mustPlay: null, lastCallWindow: null, knockouts: [], winner: null,
    log: [], version: 0, seed: 42, deterministic: true,
    rules: { stacking: true, sevenZero: true, mercy: true, hellNah: enabled }
  };
  if (mode === 'blast') {
    s.mode = 'blast';
    s.blast = { pendingButton: null, redLeft: 0, duel: null, seq: 0, lastBlast: null };
  }
  return s;
}

function suite(name, engine, server = false) {
  test(name + ': Hell Nah cancels Roulette, draws nothing, and advances the turn', () => {
    for (const direction of [1, -1]) {
      const s = fixture({ direction });
      const target = direction === 1 ? 1 : 3;
      if (target === 3) {
        s.players[3].hand.push(s.players[1].hand.pop());
      }
      engine.apply(s, 'A', { type: 'play', cardId: 'roulette' });
      assert.equal(s.phase, 'rouletteColor');
      assert.equal(s.current, target);
      const p = s.players[target];
      assert.equal(engine.canPlay(s, p.hand.find(c => c.kind === 'hellNah')), true);
      const pile = plain(s.drawPile);
      engine.apply(s, p.id, { type: 'play', cardId: 'hn' });
      assert.deepEqual(p.hand.map(c => c.id), [p.id + '1', p.id + '2']);
      assert.deepEqual(plain(s.drawPile), pile);
      assert.equal(s.discard.at(-1).id, 'hn');
      assert.equal(s.phase, 'playing');
      assert.equal(s.rouletteBy, null);
      assert.equal(s.rouletteReveal, null);
      assert.equal(s.pendingDraw, 0);
      assert.equal(s.current, (target + direction + 4) % 4);
    }
  });

  for (const hasHellNah of [true, false]) {
    const label = hasHellNah ? 'declines Hell Nah' : 'has no Hell Nah';
    test(name + ': Roulette resolves normally when target ' + label, () => {
      const s = fixture({ hasHellNah });
      engine.apply(s, 'A', { type: 'play', cardId: 'roulette' });
      engine.apply(s, 'B', { type: 'rouletteColor', color: 'blue' });
      assert.deepEqual(plain(s.rouletteReveal.cards.map(c => c.id)), ['d0', 'd1', 'd2']);
      assert.equal(s.rouletteReveal.hit, true);
      assert.equal(s.players[1].hand.length, hasHellNah ? 6 : 5);
      assert.equal(s.phase, 'playing');
      assert.equal(s.current, 2);
    });
  }

  test(name + ': unblocked Roulette stops after 20 cards', () => {
    for (const hasHellNah of [true, false]) {
      const s = fixture({ hasHellNah, capped: true });
      engine.apply(s, 'A', { type: 'play', cardId: 'roulette' });
      engine.apply(s, 'B', { type: 'rouletteColor', color: 'blue' });
      assert.equal(s.rouletteReveal.cards.length, 20);
      assert.equal(s.rouletteReveal.hit, false);
      assert.equal(s.drawPile.length, 10);
      assert.equal(s.phase, 'playing');
      assert.equal(s.current, 2);
    }
  });

  test(name + ': disabled Hell Nah cannot cancel Roulette', () => {
    const s = fixture({ enabled: false });
    engine.apply(s, 'A', { type: 'play', cardId: 'roulette' });
    assert.equal(engine.canPlay(s, s.players[1].hand.find(c => c.id === 'hn')), false);
    assert.throws(() => engine.apply(s, 'B', { type: 'play', cardId: 'hn' }), /disabled/);
    assert.equal(s.phase, 'rouletteColor');
    engine.apply(s, 'B', { type: 'rouletteColor', color: 'blue' });
    assert.equal(s.rouletteReveal.cards.length, 3);
  });

  test(name + ': another player cannot block the target’s Roulette', () => {
    const s = fixture();
    engine.apply(s, 'A', { type: 'play', cardId: 'roulette' });
    assert.throws(() => engine.apply(s, 'C', { type: 'play', cardId: 'hn' }), /Not your turn/);
    assert.equal(s.phase, 'rouletteColor');
  });

  if (server) {
    test(name + ': Hell Nah cancels Blast Mode Wild Duel', () => {
      const s = fixture({ mode: 'blast' });
      engine.apply(s, 'A', { type: 'play', cardId: 'roulette', targetId: 'B' });
      assert.equal(s.phase, 'duelPress');
      const pile = plain(s.drawPile);
      engine.apply(s, 'B', { type: 'play', cardId: 'hn' });
      assert.deepEqual(s.players[1].hand.map(c => c.id), ['B1', 'B2']);
      assert.deepEqual(plain(s.drawPile), pile);
      assert.equal(s.blast.duel, null);
      assert.equal(s.phase, 'playing');
      assert.equal(s.current, 2);
    });
    test(name + ': Blast Mode Wild Duel continues when Hell Nah is declined', () => {
      const s = fixture({ mode: 'blast' });
      engine.apply(s, 'A', { type: 'play', cardId: 'roulette', targetId: 'B' });
      engine.apply(s, 'B', { type: 'launcher', button: 'red' });
      assert.equal(s.blast.duel.stage, 'challenger');
      assert.equal(s.current, 0);
      assert(s.players[1].hand.some(c => c.id === 'hn'));
    });
    test(name + ': disabled Hell Nah cannot cancel Blast Mode Wild Duel', () => {
      const s = fixture({ mode: 'blast', enabled: false });
      engine.apply(s, 'A', { type: 'play', cardId: 'roulette', targetId: 'B' });
      assert.throws(() => engine.apply(s, 'B', { type: 'play', cardId: 'hn' }), /disabled/);
      assert.equal(s.phase, 'duelPress');
    });
  }
}

suite('local', local);

function renderPrompt({ phase = 'rouletteColor', enabled = true, hasHellNah = true, mine = true } = {}) {
  const a = bundle.indexOf('ot&&(P.phase==="rouletteColor"||P.phase==="duelPress")&&(()=>');
  const b = bundle.indexOf(',f.jsxs("div",{className:"bottomseat"', a);
  assert(a >= 0 && b > a);
  const actions = [];
  const jsx = (type, props) => ({ type, props });
  const s = fixture({ enabled, hasHellNah });
  const tree = vm.runInNewContext(bundle.slice(a, b), {
    ot: mine, P: { phase }, H: { hand: s.players[1].hand, room: { settings: { hellNah: enabled } } },
    f: { jsx, jsxs: jsx }, a: fn => ({ onClick: fn }), tv: 'wheel', Xt: action => actions.push(action)
  });
  return { tree, actions };
}

test('UI: shows and dispatches Hell Nah for Roulette and Blast Mode Wild Duel', () => {
  for (const phase of ['rouletteColor', 'duelPress']) {
    const { tree, actions } = renderPrompt({ phase });
    const button = tree.props.children[0];
    assert.equal(button.type, 'button');
    assert.match(button.props.children, /PLAY Tristen's Card/);
    button.props.onClick();
    assert.deepEqual(plain(actions), [{ type: 'play', cardId: 'hn' }]);
  }
  for (const opts of [{ enabled: false }, { hasHellNah: false }]) {
    assert.equal(renderPrompt(opts).tree.props.children[1].type, 'wheel');
    assert(!renderPrompt(opts).tree.props.children[0]);
    assert(!renderPrompt({ ...opts, phase: 'duelPress' }).tree);
  }
  assert(!renderPrompt({ mine: false }).tree);
});

(async () => {
  const dir = process.env.HEAPSTORM_BACKEND || path.join(__dirname, '../../supabase/functions/heapstorm-api');
  if (fs.existsSync(path.join(dir, 'engine.ts'))) {
    const server = await import(pathToFileURL(path.resolve(dir, 'engine.ts')).href);
    suite('server', server, true);
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
