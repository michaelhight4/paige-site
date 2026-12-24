// Rules + bot-AI checks against the engine that ships in the bundle. No browser needed: node heapstorm/qa/engine_qa.mjs
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { loadEngine } from './lib/engine.mjs';

const e = loadEngine();
const COLORS = ['teal', 'coral', 'violet', 'amber'];
let uid = 0;
export const card = (kind, color = null, value) => ({ id: 'qa' + ++uid, kind, color, ...(value === undefined ? {} : { value }) });

function game(n, setup) {
  const g = e.newGame(Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i })));
  g.current = 0; g.direction = 1; g.activeColor = 'coral'; g.discard = [card('number', 'coral', 5)];
  for (const p of g.players) p.hand = [1, 2, 3].map(v => card('number', 'teal', v));
  setup?.(g);
  return g;
}
const cur = g => g.players[g.current].id;

/** Local-room driver, same code path as "Play vs Bots". */
export async function room(bots, { mutate, settings } = {}) {
  let r = null;
  const s = { exists: async () => false, load: async () => r && structuredClone(r), save: async a => ((r = structuredClone(a)), true), leaderboard: async () => null, saveLeaderboard: async () => {} };
  const c = await e.api(s, { method: 'POST', path: '/rooms', body: { name: 'Gary', clientId: 'qa-client-1' }, query: {} });
  const post = (op, b = {}) => e.api(s, { method: 'POST', path: `/rooms/${c.code}/${op}`, body: { token: c.token, ...b }, query: {} });
  for (let i = 0; i < bots; i++) await post('bots');
  if (settings) await post('settings', { settings });
  await post('start');
  mutate?.(r.game, r);
  return { get room() { return r; }, token: c.token, post };
}

export const engineTests = {
  'draw stack: a player holding a counter may still take the draw': () => {
    const g = game(3, g => { g.pendingDraw = 6; g.pendingMin = 2; g.players[0].hand.push(card('draw4', 'coral')); });
    e.act(g, 'p0', { type: 'draw' });
    assert.equal(g.players[0].hand.length, 10); assert.equal(g.pendingDraw, 0); assert.equal(cur(g), 'p1');
  },
  'draw stack: counters add up and lower draws are refused': () => {
    const c4 = card('draw4', 'teal'), c2 = card('draw2', 'coral');
    const g = game(3, g => { g.pendingDraw = 4; g.pendingMin = 4; g.players[0].hand.push(c4, c2); });
    assert.throws(() => e.act(g, 'p0', { type: 'play', cardId: c2.id }));
    e.act(g, 'p0', { type: 'play', cardId: c4.id });
    assert.equal(g.pendingDraw, 8); assert.equal(cur(g), 'p1');
  },
  'Reverse on a draw stack bounces it to the previous player': () => {
    const r = card('reverse', 'coral');
    const g = game(4, g => { g.current = 1; g.pendingDraw = 6; g.pendingMin = 2; g.players[1].hand.push(r); });
    e.act(g, 'p1', { type: 'play', cardId: r.id });
    assert.equal(cur(g), 'p0'); assert.equal(g.pendingDraw, 6);
  },
  'Reverse on a draw stack bounces both ways with 2 players': () => {
    const a = card('reverse', 'coral'), b = card('reverse', 'coral');
    const g = game(2, g => { g.pendingDraw = 4; g.pendingMin = 4; g.players[0].hand.push(a); g.players[1].hand.push(b); });
    e.act(g, 'p0', { type: 'play', cardId: a.id }); assert.equal(cur(g), 'p1');
    e.act(g, 'p1', { type: 'play', cardId: b.id }); assert.equal(cur(g), 'p0'); assert.equal(g.pendingDraw, 4);
  },
  '0 rotates every hand, 7 asks for a swap': () => {
    const z = card('number', 'coral', 0), s = card('number', 'coral', 7);
    let g = game(3, g => g.players[0].hand.push(z)); const before = g.players.map(p => p.hand);
    e.act(g, 'p0', { type: 'play', cardId: z.id });
    assert.equal(g.players[1].hand, before[0]); assert.equal(g.players[2].hand, before[1]);
    g = game(3, g => g.players[0].hand.push(s)); e.act(g, 'p0', { type: 'play', cardId: s.id });
    assert.equal(g.phase, 'chooseSwap'); assert.equal(cur(g), 'p0');
  },
  'roulette never flips more than 20 cards': () => {
    const g = game(3, g => { g.phase = 'rouletteColor'; g.players[0].hand = [card('number', 'teal', 1)]; g.drawPile = Array.from({ length: 40 }, () => card('number', 'teal', 3)); });
    e.act(g, 'p0', { type: 'rouletteColor', color: 'coral' });
    assert.equal(g.rouletteReveal.cards.length, 20); assert.equal(g.rouletteReveal.hit, false);
    assert.equal(g.players[0].out, false); assert.equal(cur(g), 'p1'); assert.equal(g.phase, 'playing');
  },
  'STORM: uncalled last card can be caught for +2, called cannot': () => {
    const mk = () => { const c = card('number', 'coral', 3); return [game(3, g => { g.players[0].hand = [c, card('number', 'teal', 9)]; }), c]; };
    let [g, c] = mk(); e.act(g, 'p0', { type: 'play', cardId: c.id }); e.act(g, 'p2', { type: 'catch', targetId: 'p0' });
    assert.equal(g.players[0].hand.length, 3);
    [g, c] = mk(); e.act(g, 'p0', { type: 'callLast' }); e.act(g, 'p0', { type: 'play', cardId: c.id });
    assert.throws(() => e.act(g, 'p2', { type: 'catch', targetId: 'p0' }));
  },
  'empty draw pile is replaced by a full new deck with unique ids': () => {
    const g = game(2, g => { g.drawPile = []; g.pendingDraw = 2; g.pendingMin = 2; });
    e.act(g, 'p0', { type: 'draw' });
    assert.equal(g.drawPile.length, e.buildDeck().length - 2);
    const ids = [...g.drawPile, ...g.players.flatMap(p => p.hand)].map(c => c.id);
    assert.equal(new Set(ids).size, ids.length);
  },
  'live shuffles use crypto randomness, not the seeded generator': () => {
    const real = crypto.getRandomValues.bind(crypto); let calls = 0;
    crypto.getRandomValues = a => (calls++, real(a));
    try { e.newGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]); } finally { delete crypto.getRandomValues; }
    assert.ok(calls >= e.buildDeck().length - 1, 'only ' + calls + ' crypto draws');
  },
  '240 full bot games: always legal, never stuck, one turn per tick': async () => {
    for (let n = 0; n < 240; n++) {
      const level = ['easy', 'normal', 'hard'][n % 3];
      const r = await room(1 + (n % 6), { settings: { botDifficulty: level } });
      r.room.seats[0].bot = true;
      let ticks = 0;
      while (r.room.status === 'playing') {
        const was = r.room.game, i = was.players.findIndex(p => p.id === cur(was)), move = structuredClone(was);
        const m = e.botMove(move, was.players[i].id, level);
        if (m.type === 'play') assert.ok(e.canPlay(was, was.players[i].hand.find(c => c.id === m.cardId)), 'illegal bot card');
        await r.post('tick');
        const now = r.room.game;
        assert.notEqual(now.version, was.version, 'bot turn stuck in ' + was.phase);
        const acts = now.log.slice(was.log.length).filter(l => / played | drew \d+ card| takes the stack/.test(l)).length;
        assert.ok(acts <= 1, 'bots took ' + acts + ' actions in one tick');
        assert.ok((now.rouletteReveal?.cards.length ?? 0) <= 20);
        assert.ok(++ticks < 3000, 'game never ended');
      }
    }
  },
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let bad = 0;
  for (const [name, fn] of Object.entries(engineTests)) {
    try { await fn(); console.log('PASS  ' + name); } catch (x) { bad++; console.log('FAIL  ' + name + '\n      ' + x.message); }
  }
  console.log(`\n${Object.keys(engineTests).length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
}
