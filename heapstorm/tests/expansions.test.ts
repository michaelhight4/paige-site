// Run: deno test --allow-read heapstorm/tests/expansions.test.ts
import { assert, assertEquals, assertThrows } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { apply, buildDeck, newGame, type Card, type GameState, type Rules } from '../../supabase/functions/heapstorm-api/engine.ts';
import { handle, type Room, type Store } from '../../supabase/functions/heapstorm-api/rooms.ts';

const players = (n: number) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i }));
const count = (deck: Card[], kind: string) => deck.filter(c => c.kind === kind).length;

function game(rules: Partial<Rules>, n = 3, mode?: 'blast'): GameState {
  return newGame(players(n), 7, undefined, rules, mode);
}
function card(kind: Card['kind'], color: Card['color'], value?: number, id = kind + '-' + Math.random().toString(36).slice(2, 7)): Card {
  return { id, kind, color, ...(value !== undefined ? { value } : {}) };
}
function setTurn(s: GameState, id: string) {
  s.current = s.players.findIndex(p => p.id === id);
  s.phase = 'playing';
  s.pendingDraw = 0;
  s.pendingMin = 0;
}

Deno.test('deck counts per pack combination', () => {
  assertEquals(buildDeck().length, 192);
  assertEquals(buildDeck(0, {}).length, 192);
  assertEquals(buildDeck(0, { targetDraw2: false }).length, 184);
  const pack1: Partial<Rules> = { stormToken: true, reverseDraw8: true, tenAgain: true, wildDiscardAll: true, finalBlow: true, brink: true };
  const d1 = buildDeck(0, pack1);
  assertEquals(d1.length, 216);
  assertEquals(count(d1, 'reverseDraw8'), 4);
  assertEquals(count(d1, 'tenAgain'), 8);
  assertEquals(count(d1, 'wildDiscardAll'), 8);
  assertEquals(count(d1, 'finalBlow'), 2);
  assertEquals(count(d1, 'brink'), 2);
  assertEquals(count(d1, 'targetDraw2'), 8);

  assertEquals(count(buildDeck(0, { hellNah: true }), 'hellNah'), 3);
  const friendsOld: Partial<Rules> = { hellNah: true, aaronCard: true, rosaCard: true };
  assertEquals(buildDeck(0, friendsOld).length, 199);
  assertEquals(buildDeck(0, { ...pack1, ...friendsOld }).length, 223);

  assertEquals(buildDeck(0, { garyCard: true }).length, 196);
  assertEquals(buildDeck(0, { carlieCard: true }).length, 194);
  assertEquals(buildDeck(0, { neilsCard: true }).length, 195);

  const allFriends: Partial<Rules> = { ...friendsOld, garyCard: true, carlieCard: true, neilsCard: true };
  assertEquals(buildDeck(0, allFriends).length, 208);
  assertEquals(buildDeck(0, { ...pack1, ...allFriends }).length, 232);
  assertEquals(buildDeck(0, { ...pack1, ...allFriends, targetDraw2: false }).length, 224);
  assertEquals(new Set(buildDeck(0, { ...pack1, ...allFriends }).map(c => c.id)).size, 232);
});

Deno.test('Storm Token is once per hand', () => {
  const s = game({ stormToken: true });
  assert(s.tokens);
  assertEquals(Object.keys(s.tokens!).length, 3);
  const me = s.players[s.current];
  apply(s, me.id, { type: 'pickTokenSide', side: 'secondWind' });
  assertEquals(s.tokens![me.id].side, 'secondWind');
  assertThrows(() => apply(s, me.id, { type: 'pickTokenSide', side: 'overcharge' }));
  me.hand = [card('number', 'teal', 1), card('number', 'coral', 2), card('skip', 'amber'), card('wildRoulette', null)];
  apply(s, me.id, { type: 'useToken' });
  assertEquals(s.tokens![me.id].used, true);
  assertEquals(me.hand.length, 7);
  assertThrows(() => apply(s, me.id, { type: 'useToken' }));
  const plain = game({});
  assertEquals(plain.tokens, undefined);
});

Deno.test('Overcharge doubles the played draw card and raises the stacking minimum', () => {
  const s = game({ stormToken: true, stacking: true }, 3);
  const me = s.players[0];
  setTurn(s, me.id);
  s.activeColor = 'teal';
  s.discard = [card('number', 'teal', 5)];
  const d2 = card('draw2', 'teal', undefined, 'd2');
  me.hand = [d2, card('number', 'coral', 3), card('number', 'amber', 4)];
  apply(s, me.id, { type: 'pickTokenSide', side: 'overcharge' });
  apply(s, me.id, { type: 'play', cardId: d2.id });
  assertEquals(s.pendingDraw, 2);
  assert(s.overchargeOffer && s.overchargeOffer.playerId === me.id);
  apply(s, me.id, { type: 'overcharge' });
  assertEquals(s.pendingDraw, 4);
  assertEquals(s.pendingMin, 4);
  assertEquals(s.tokens![me.id].used, true);
  assertEquals(s.packEvent?.kind, 'overcharge');

  // stacking an existing +2: only the newly played card's own value is doubled
  const s2 = game({ stormToken: true, stacking: true }, 3);
  const a = s2.players[0];
  setTurn(s2, a.id);
  s2.activeColor = 'teal';
  s2.discard = [card('number', 'teal', 5)];
  s2.pendingDraw = 2;
  s2.pendingMin = 2;
  const d4 = card('draw4', 'teal', undefined, 'd4');
  a.hand = [d4, card('number', 'coral', 1)];
  apply(s2, a.id, { type: 'play', cardId: d4.id });
  assertEquals(s2.pendingDraw, 6);
  apply(s2, a.id, { type: 'overcharge' });
  assertEquals(s2.pendingDraw, 10); // 6 + 4, not 12
  assertEquals(s2.pendingMin, 8);
  assertThrows(() => apply(s2, a.id, { type: 'overcharge' }));
});

Deno.test('2-player Wild Reverse +8 bounces back to the player who played it', () => {
  const s = game({ reverseDraw8: true }, 2);
  const me = s.players[0];
  setTurn(s, me.id);
  s.direction = 1;
  const r8 = card('reverseDraw8', null, undefined, 'r8');
  me.hand = [r8, card('number', 'teal', 2)];
  apply(s, me.id, { type: 'play', cardId: r8.id, color: 'coral' });
  assertEquals(s.pendingDraw, 8);
  assertEquals(s.pendingMin, 8);
  assertEquals(s.players[s.current].id, me.id);
  assertEquals(s.direction, -1);
  assertEquals(s.packEvent?.kind, 'reverseDraw8');
});

Deno.test('Wild Brink fills every hand up to 24', () => {
  const s = game({ brink: true }, 3);
  const me = s.players[0];
  setTurn(s, me.id);
  const brink = card('brink', null, undefined, 'brink');
  me.hand = [brink, card('number', 'teal', 1)];
  s.players[1].hand = Array.from({ length: 20 }, (_, i) => card('number', 'coral', i % 10));
  s.players[2].hand = Array.from({ length: 24 }, (_, i) => card('number', 'amber', i % 10));
  s.drawPile = Array.from({ length: 80 }, (_, i) => card('number', 'violet', i % 10, 'draw' + i));
  apply(s, me.id, { type: 'play', cardId: brink.id, color: 'teal' });
  assertEquals(s.players[0].hand.length, 24);
  assertEquals(s.players[1].hand.length, 24);
  assertEquals(s.players[2].hand.length, 24);
  assertEquals(s.packEvent?.kind, 'brink');
});

Deno.test('Gary Card flips past coloured action cards until a wild, keeps them, and loses the turn', () => {
  const s = game({ garyCard: true }, 3);
  const me = s.players[0];
  setTurn(s, me.id);
  const gary = card('garyCard', null, undefined, 'gary');
  me.hand = [gary, card('number', 'teal', 3)];
  apply(s, me.id, { type: 'play', cardId: gary.id, color: 'teal' });
  assertEquals(s.phase, 'garyFlip');
  const target = s.players[s.current];
  assert(target.id !== me.id);
  const before = target.hand.length;
  // draw pile pops from the end: numbers, a coloured +2 and skip (no stop), then a wild
  s.drawPile = [card('wildDraw6', null, undefined, 'w6'), card('skip', 'coral', undefined, 'skip1'), card('draw2', 'teal', undefined, 'd2'), card('number', 'amber', 4, 'n2'), card('number', 'teal', 8, 'n1')];
  apply(s, target.id, { type: 'garyFlip' });
  assertEquals(target.hand.length, before + 5);
  assertEquals(s.garyReveal?.cards.length, 5);
  assertEquals(s.garyReveal?.cards.at(-1)?.kind, 'wildDraw6');
  assertEquals(s.phase, 'playing');
  assert(s.players[s.current].id !== target.id);
});

Deno.test('Gary Card refills an empty draw pile with a fresh deck, like roulette', () => {
  const s = game({ garyCard: true }, 3);
  const me = s.players[0];
  setTurn(s, me.id);
  const gary = card('garyCard', null, undefined, 'gary');
  me.hand = [gary, card('number', 'teal', 3)];
  apply(s, me.id, { type: 'play', cardId: gary.id, color: 'violet' });
  const target = s.players[s.current];
  const before = target.hand.length;
  s.drawPile = [];
  const discardBefore = s.discard.length;
  apply(s, target.id, { type: 'garyFlip' });
  assert(target.hand.length > before);
  assert(s.garyReveal && s.garyReveal.cards.length >= 1);
  assert((s.deckGen ?? 0) >= 1);
  assertEquals(s.discard.length, discardBefore); // discard is not recycled
  const last = s.garyReveal!.cards.at(-1)!;
  assert(last.kind !== 'number' || s.garyReveal!.cards.length >= 20 || target.hand.length >= 25);
});

Deno.test("Tristen's Card can reject a Gary Card", () => {
  const s = game({ garyCard: true, hellNah: true }, 3);
  const me = s.players[0];
  setTurn(s, me.id);
  const gary = card('garyCard', null, undefined, 'gary');
  me.hand = [gary, card('number', 'teal', 3)];
  apply(s, me.id, { type: 'play', cardId: gary.id, color: 'teal' });
  const target = s.players[s.current];
  const hn = card('hellNah', null, undefined, 'hn');
  target.hand = [hn, card('number', 'coral', 2), card('number', 'amber', 5)];
  const before = target.hand.length;
  apply(s, target.id, { type: 'play', cardId: hn.id });
  assertEquals(target.hand.length, before - 1);
  assertEquals(s.phase, 'playing');
  assert(s.players[s.current].id !== target.id);
});

Deno.test('Carlie Card discards the rest of the hand, draws 1, and calls STORM', () => {
  const s = game({ carlieCard: true }, 3);
  const me = s.players[0];
  setTurn(s, me.id);
  const carlie = card('carlieCard', null, undefined, 'carlie');
  me.hand = [carlie, card('number', 'teal', 1), card('skip', 'coral'), card('wildDraw6', null), card('number', 'amber', 9)];
  s.drawPile = [card('number', 'violet', 6, 'drawn')];
  apply(s, me.id, { type: 'play', cardId: carlie.id, color: 'coral' });
  assertEquals(me.hand.length, 1);
  assertEquals(me.hand[0].id, 'drawn');
  assertEquals(me.calledLast, true);
  assert(s.lastCallWindow !== me.id);
  assertEquals(s.packEvent?.kind, 'carlieCard');
  assert(s.players[s.current].id !== me.id);

  const win = game({ carlieCard: true }, 3);
  const w = win.players[0];
  setTurn(win, w.id);
  const last = card('carlieCard', null, undefined, 'last');
  w.hand = [last];
  apply(win, w.id, { type: 'play', cardId: last.id, color: 'teal' });
  assertEquals(win.winner, w.id);
  assertEquals(w.hand.length, 0);
});

Deno.test("Neil's Card recolours coloured cards and keeps normal turn order", () => {
  const s = game({ neilsCard: true }, 3);
  const me = s.players[0];
  setTurn(s, me.id);
  s.direction = 1;
  const neil = card('neilsCard', null, undefined, 'neil');
  me.hand = [neil, card('number', 'teal', 2)];
  const target = s.players[2];
  target.hand = [
    card('number', 'coral', 7, 'c7'),
    card('skip', 'amber', undefined, 'sk'),
    card('draw2', 'teal', undefined, 'd2'),
    card('wildDraw6', null, undefined, 'w'),
  ];
  const nextId = s.players[1].id;
  apply(s, me.id, { type: 'play', cardId: neil.id, color: 'violet' });
  assertEquals(s.phase, 'chooseNeilTarget');
  apply(s, me.id, { type: 'neilTarget', targetId: target.id });
  assertEquals(s.activeColor, 'violet');
  assertEquals(target.hand.find(c => c.id === 'c7')?.color, 'violet');
  assertEquals(target.hand.find(c => c.id === 'c7')?.value, 7);
  assertEquals(target.hand.find(c => c.id === 'sk')?.color, 'violet');
  assertEquals(target.hand.find(c => c.id === 'sk')?.kind, 'skip');
  assertEquals(target.hand.find(c => c.id === 'd2')?.color, 'violet');
  assertEquals(target.hand.find(c => c.id === 'w')?.color, null);
  assertEquals(s.players[s.current].id, nextId); // continues normally, does not jump to the target
  assertEquals(s.recolorEvent?.targetId, target.id);
  assertEquals(s.recolorEvent?.color, 'violet');
});

function memoryStore(): Store {
  const rooms = new Map<string, Room>();
  return {
    async load(code) { const r = rooms.get(code); return r ? structuredClone(r) : null; },
    async exists(code) { return rooms.has(code); },
    async save(room) { rooms.set(room.code, structuredClone(room)); return true; },
    async leaderboard() { return null; },
    async saveLeaderboard() {},
  };
}

Deno.test('pack settings are host-only and old lobbies stay at 192', async () => {
  const store = memoryStore();
  const created = await handle(store, { method: 'POST', path: '/rooms', query: {}, body: { name: 'Host', clientId: 'client-host-01' } }) as { room: { code: string; settings: Record<string, unknown> }; token: string };
  const code = created.room.code;
  assertEquals(created.room.settings.targetDraw2 ?? true, true);
  assert(!created.room.settings.stormToken);
  assert(!created.room.settings.garyCard);

  const joined = await handle(store, { method: 'POST', path: '/rooms/' + code + '/join', query: {}, body: { name: 'Guest', clientId: 'client-guest-01' } }) as { token: string };
  await assertRejects(() => handle(store, { method: 'POST', path: '/rooms/' + code + '/settings', query: {}, body: { token: joined.token, settings: { stormToken: true, reverseDraw8: true } } }));

  const updated = await handle(store, { method: 'POST', path: '/rooms/' + code + '/settings', query: {}, body: { token: created.token, settings: { stormToken: true, reverseDraw8: true, tenAgain: true, wildDiscardAll: true, finalBlow: true, brink: true, garyCard: true } } }) as { room: { settings: Record<string, boolean> } };
  assertEquals(updated.room.settings.stormToken, true);
  assertEquals(updated.room.settings.garyCard, true);
  assertEquals(updated.room.settings.targetDraw2, true);

  const guestView = await handle(store, { method: 'GET', path: '/rooms/' + code + '/me', query: { token: joined.token }, body: {} }) as { room: { settings: Record<string, boolean> } };
  assertEquals(guestView.room.settings.stormToken, true);
  assertEquals(guestView.room.settings.garyCard, true);

  // a later settings write that omits pack keys keeps them
  const kept = await handle(store, { method: 'POST', path: '/rooms/' + code + '/settings', query: {}, body: { token: created.token, settings: { hellNah: true } } }) as { room: { settings: Record<string, boolean> } };
  assertEquals(kept.room.settings.stormToken, true);
  assertEquals(kept.room.settings.garyCard, true);
  assertEquals(kept.room.settings.hellNah, true);
});


Deno.test('Deck Size doubles the selected cards and changes the wild share', () => {
  const packs: Partial<Rules> = Object.fromEntries(
    ['stormToken','reverseDraw8','tenAgain','wildDiscardAll','finalBlow','brink','hellNah','aaronCard','rosaCard','targetDraw2','garyCard','carlieCard','neilsCard'].map(k => [k, true])
  ) as Partial<Rules>;
  const cases: { name: string; rules: Partial<Rules>; coloured: number; wild: number }[] = [
    { name: 'packs off', rules: {}, coloured: 160, wild: 32 },
    { name: 'packs on', rules: packs, coloured: 168, wild: 64 },
  ];
  const signature = (c: Card) => c.kind + ':' + c.color + ':' + (c.value ?? '');
  const tally = (deck: Card[]) => {
    const out: Record<string, number> = {};
    for (const c of deck) out[signature(c)] = (out[signature(c)] ?? 0) + 1;
    return out;
  };
  for (const base of cases) {
    const original = buildDeck(0, base.rules);
    for (const doubleWilds of [false, true]) for (const doubleColourCards of [false, true]) {
      const rules = { ...base.rules, doubleWilds, doubleColourCards };
      const wild = base.wild * (doubleWilds ? 2 : 1);
      const coloured = base.coloured * (doubleColourCards ? 2 : 1);
      const deck = buildDeck(0, rules);
      assertEquals(deck.length, wild + coloured, base.name);
      assertEquals(deck.filter(c => c.color === null).length, wild);
      assertEquals(deck.filter(c => c.color !== null).length, coloured);
      assertEquals(deck.filter(c => c.color === null).length / deck.length, wild / (wild + coloured));
      assertEquals(new Set(deck.map(c => c.id)).size, deck.length);
      const expected: Record<string, number> = {};
      for (const [k, n] of Object.entries(tally(original))) {
        const factor = k.includes(':null:') ? (doubleWilds ? 2 : 1) : (doubleColourCards ? 2 : 1);
        expected[k] = n * factor;
      }
      assertEquals(tally(deck), expected);
      assertEquals(count(deck, 'hellNah'), base.rules.hellNah ? (doubleWilds ? 6 : 3) : 0);
      const refill = buildDeck(1, rules);
      assertEquals(tally(refill), expected);
      assert(refill.every(c => c.id.startsWith('d1_')));
      const s = game(rules);
      assertEquals(s.drawPile.length + s.discard.length + s.players.reduce((n, p) => n + p.hand.length, 0), deck.length);
    }
    assertEquals(buildDeck(0, { ...base.rules, doubleWilds: false, doubleColourCards: false }), original);
  }
});

Deno.test('Deck Size settings are host-only, preserved, and off for old lobbies', async () => {
  const store = memoryStore();
  const created = await handle(store, { method: 'POST', path: '/rooms', query: {}, body: { name: 'Host', clientId: 'client-host-01' } }) as { room: { code: string; settings: Record<string, unknown> }; token: string };
  const code = created.room.code;
  assertEquals(created.room.settings.doubleWilds, undefined);
  assertEquals(created.room.settings.doubleColourCards, undefined);
  const joined = await handle(store, { method: 'POST', path: '/rooms/' + code + '/join', query: {}, body: { name: 'Guest', clientId: 'client-guest-01' } }) as { token: string };
  await assertRejects(() => handle(store, { method: 'POST', path: '/rooms/' + code + '/settings', query: {}, body: { token: joined.token, settings: { doubleWilds: true } } }));
  await handle(store, { method: 'POST', path: '/rooms/' + code + '/settings', query: {}, body: { token: created.token, settings: { doubleWilds: true, doubleColourCards: true } } });
  await handle(store, { method: 'POST', path: '/rooms/' + code + '/settings', query: {}, body: { token: created.token, settings: { stacking: false, doubleWilds: 'yes' } } });
  const guest = await handle(store, { method: 'GET', path: '/rooms/' + code + '/me', query: { token: joined.token }, body: {} }) as { room: { settings: Record<string, unknown> } };
  assertEquals(guest.room.settings.doubleWilds, true);
  assertEquals(guest.room.settings.doubleColourCards, true);
  await handle(store, { method: 'POST', path: '/rooms/' + code + '/start', query: {}, body: { token: created.token } });
  const room = (await store.load(code))!;
  const g = room.game!;
  assertEquals(g.drawPile.length + g.discard.length + g.players.reduce((n, p) => n + p.hand.length, 0), 384);

  const old = await handle(store, { method: 'POST', path: '/rooms', query: {}, body: { name: 'Old', clientId: 'client-old-01' } }) as { room: { code: string }; token: string };
  await handle(store, { method: 'POST', path: '/rooms/' + old.room.code + '/join', query: {}, body: { name: 'Guest', clientId: 'client-guest-02' } });
  await handle(store, { method: 'POST', path: '/rooms/' + old.room.code + '/start', query: {}, body: { token: old.token } });
  const og = (await store.load(old.room.code))!.game!;
  assertEquals(og.drawPile.length + og.discard.length + og.players.reduce((n, p) => n + p.hand.length, 0), 192);
});

async function assertRejects(fn: () => Promise<unknown>) {
  let failed = false;
  try { await fn(); } catch { failed = true; }
  assert(failed, 'expected rejection');
}
