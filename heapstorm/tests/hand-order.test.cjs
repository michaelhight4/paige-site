// Run: node --test heapstorm/tests/hand-order.test.cjs
// Cards in your hand must not change places during your turn. The hand order code and the card
// press handler are read straight out of the shipped bundle and fed simulated online updates:
// snapshots that arrive late, twice, in a different server order, recoloured, with the playable set
// changing under the hand. A press that starts on one card and ends on another must play nothing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const root = path.join(__dirname, '..');
const bundle = fs.readFileSync(path.join(root, 'assets', 'index-CCs6m37o.js'), 'utf8');

function slice(from, to) {
  const i = bundle.indexOf(from);
  assert.ok(i >= 0, 'missing in bundle: ' + from);
  const j = bundle.indexOf(to, i);
  assert.ok(j > i, 'missing end marker: ' + to);
  return bundle.slice(i, j);
}

// Sort helpers (xT, TT and friends) up to and including the hand order helpers.
const sortSrc = slice('const db="hs_hand_sort"', 'function ET(){');
const order = new Function('window', 'document', 'requestAnimationFrame', 'addEventListener', 'CSS',
  sortSrc + ';return {TT, xT, hsHandOrder, hsHO};');
const colors = { table: { red: 1, blue: 1, green: 1, yellow: 1 } };
const glides = [];
const fakeDoc = { querySelectorAll: () => { glides.push(1); return []; }, querySelector: () => null, elementFromPoint: () => null };
const H = order({ HS_COLORS: colors }, fakeDoc, () => 0, () => {}, { escape: s => s });

// The press handler factory, with its refs stubbed.
const poSrc = slice('Po=(S,E)=>({', '}),$u=') + '})';
const makePo = new Function('oe', 'Xe', 'Y', 'const window = globalThis; return ' + poSrc.slice(3) + ';');

function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const COLS = ['red', 'blue', 'green', 'yellow'];
let nextId = 0;
function card(rnd) {
  const r = rnd();
  if (r < 0.12) return { id: 'd1_c' + (nextId++), kind: 'wildDraw6', color: null, value: null };
  if (r < 0.3) return { id: 'd1_c' + (nextId++), kind: ['skip', 'reverse', 'draw2'][Math.floor(rnd() * 3)], color: COLS[Math.floor(rnd() * 4)], value: null };
  return { id: 'd1_c' + (nextId++), kind: 'number', color: COLS[Math.floor(rnd() * 4)], value: Math.floor(rnd() * 10) };
}

function render(hand, playable, myTurn, key, pressing, mode = 'playable') {
  return H.hsHandOrder(H.TT(hand, playable, mode), hand, myTurn, key, pressing).map(c => c.id);
}

test('the old render order moved cards mid-turn (bug reproduced)', () => {
  const hand = [
    { id: 'c1', kind: 'number', color: 'red', value: 3 },
    { id: 'c2', kind: 'number', color: 'blue', value: 9 },
    { id: 'c3', kind: 'number', color: 'green', value: 2 },
  ];
  const a = H.TT(hand, new Set(['c1']), 'playable').map(c => c.id);
  const b = H.TT(hand, new Set(['c3']), 'playable').map(c => c.id);
  assert.notDeepEqual(a, b, 'playable-first re-sorts whenever the playable set changes');
});

test('simulated online match: order is stable during your turn, new cards go on the end', () => {
  const rnd = mulberry(20270102);
  let breaks = 0, appendBreaks = 0, myTurnRenders = 0, oldMoves = 0;
  for (let game = 0; game < 200; game++) {
    let hand = Array.from({ length: 7 }, () => card(rnd));
    const key = 'ROOM:' + game + ':seat1:playable';
    let myTurn = false, prev = render(hand, new Set(), myTurn, key, false), prevOld = prev;
    const queue = [];
    for (let step = 0; step < 120 && hand.length; step++) {
      // Server side: what happened since the last update.
      const r = rnd();
      if (r < 0.15) myTurn = !myTurn;
      else if (r < 0.35) for (let k = 1 + Math.floor(rnd() * 4); k > 0; k--) hand.push(card(rnd)); // draw / stack hit / Gary flip
      else if (r < 0.45 && hand.length > 1) hand.splice(Math.floor(rnd() * hand.length), 1);       // a play
      else if (r < 0.5) { const c = COLS[Math.floor(rnd() * 4)]; hand = hand.filter(x => x.color !== c || rnd() < 0.5); } // Pick & Dump
      else if (r < 0.55) hand.forEach(x => { if (x.color) x.color = COLS[Math.floor(rnd() * 4)]; }); // Colour Swap
      // The server may send its list in any order, and every object is new.
      const sent = hand.map(x => ({ ...x }));
      if (rnd() < 0.3) sent.reverse();
      const playable = new Set(myTurn ? sent.filter(() => rnd() < 0.4).map(x => x.id) : []);
      queue.push({ sent, playable, myTurn, at: step + Math.floor(rnd() * 3) });
      if (rnd() < 0.25) queue.push({ sent, playable, myTurn, at: step + 2 }); // repeated snapshot
      while (queue.length && queue[0].at <= step) {
        const u = queue.shift();
        const wasMine = H.hsHO.mine;
        const now = render(u.sent, u.playable, u.myTurn, key, false);
        const old = H.TT(u.sent, u.playable, 'playable').map(c => c.id);
        if (u.myTurn && wasMine) {
          myTurnRenders++;
          const kept = prev.filter(id => now.includes(id));
          const keptNow = now.filter(id => prev.includes(id));
          if (kept.join() !== keptNow.join()) breaks++;
          const lastOld = now.reduce((m, id, i) => prev.includes(id) ? i : m, -1);
          const firstNew = now.findIndex(id => !prev.includes(id));
          if (firstNew >= 0 && firstNew < lastOld) appendBreaks++;
          const oldKept = prevOld.filter(id => old.includes(id)), oldKeptNow = old.filter(id => prevOld.includes(id));
          if (oldKept.join() !== oldKeptNow.join()) oldMoves++;
        }
        prev = now; prevOld = old;
      }
    }
  }
  assert.ok(myTurnRenders > 1000, 'enough renders during your turn: ' + myTurnRenders);
  assert.ok(oldMoves > 0, 'the old order would have moved cards ' + oldMoves + ' times');
  assert.equal(breaks, 0, 'cards changed places during your turn');
  assert.equal(appendBreaks, 0, 'a new card went somewhere other than the end');
});

test('sorting happens between turns, at the start of your turn, or when you change the sort', () => {
  const hand = [
    { id: 'a', kind: 'number', color: 'blue', value: 9 },
    { id: 'b', kind: 'number', color: 'red', value: 1 },
  ];
  const key = 'R:1:s:playable';
  assert.deepEqual(render(hand, new Set(), false, key, false), ['b', 'a'], 'between turns: sorted');
  assert.deepEqual(render(hand, new Set(['a']), true, key, false), ['a', 'b'], 'turn start: playable first');
  hand.push({ id: 'c', kind: 'number', color: 'red', value: 0 });
  assert.deepEqual(render(hand, new Set(['b', 'c']), true, key, false), ['a', 'b', 'c'], 'mid-turn: nothing moves, new card on the end');
  assert.deepEqual(render(hand, new Set(['b', 'c']), true, 'R:1:s:color', false), ['c', 'b', 'a'], 'changing the sort re-sorts at once');
  assert.deepEqual(render(hand, new Set(), false, 'R:1:s:color', true), ['c', 'b', 'a'], 'never while a card is pressed');
});

test('a press that ends on a different card plays nothing; the same card plays', () => {
  const oe = { current: null }, Xe = { current: 0 };
  const played = [];
  const A = { id: 'A' }, B = { id: 'B' };
  const poA = makePo(oe, Xe, () => {})(A, () => played.push('A'));
  const poB = makePo(oe, Xe, () => {})(B, () => played.push('B'));
  const ev = { button: 0, clientX: 10, clientY: 10 };
  // Press on A; an update slides B under the finger; release lands on B.
  poA.onPointerDown(ev);
  poB.onPointerUp(ev);
  assert.deepEqual(played, [], 'release on another card must not play it');
  poA.onPointerDown(ev);
  poA.onPointerUp(ev);
  assert.deepEqual(played, ['A'], 'press and release on the same card plays it');
  clearTimeout(oe.current?.timer);
});

test('a tap plays by card id and checks the card is still in the hand', () => {
  assert.match(bundle, /Fi=S=>\{if\(!\(H\?\.hand\?\?\[\]\)\.some\(E=>E\.id===S\.id\)\)return;/);
  assert.match(bundle, /Xt\(\{type:"play",cardId:S\.id\}\)/);
  assert.match(bundle, /wn=hsHandOrder\(TT\(qo,Ls,Qt\),qo,ot,/);
});
