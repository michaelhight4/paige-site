// Run: deno test -A heapstorm/tests/auto-tournaments.test.ts
import { assert, assertEquals, assertNotEquals, assertThrows } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  AUTO_COINS_BEAT_PLAYER, AUTO_COINS_BOT_TABLE, autoPrize, cronSecretOk, isDue, nextSlot, pickBots, prizeLine, rpcAutoApi,
  rulesFromOptions, runAutoTick, signupOpensAt, simulateBotMatch, TOURNAMENT_BOT_NAMES,
  type AutoApi, type AutoBot, type AutoConfig, type BotMatch, type OpenTournament,
} from '../../supabase/functions/heapstorm-api/autotourney.ts';

const at = (iso: string) => new Date(iso);
const seeded = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

// ---------------- scheduling ----------------

Deno.test('a new auto tournament every 6 hours, on the hour in UTC', () => {
  assertEquals(nextSlot(at('2027-01-02T05:59:59Z')).toISOString(), '2027-01-02T06:00:00.000Z');
  assertEquals(nextSlot(at('2027-01-02T06:00:00Z')).toISOString(), '2027-01-02T12:00:00.000Z'); // a slot that has started is not next
  assertEquals(nextSlot(at('2027-01-02T12:00:01Z')).toISOString(), '2027-01-02T18:00:00.000Z');
  assertEquals(nextSlot(at('2027-01-02T23:30:00Z')).toISOString(), '2027-01-03T00:00:00.000Z');
  const slots = new Set<string>();
  for (let h = 0; h < 48; h++) slots.add(nextSlot(at(`2027-01-0${3 + Math.floor(h / 24)}T${String(h % 24).padStart(2, '0')}:17:00Z`)).toISOString().slice(11, 16));
  assertEquals([...slots].sort(), ['00:00', '06:00', '12:00', '18:00']);
});

Deno.test('other intervals still divide the day; a bad interval is refused', () => {
  assertEquals(nextSlot(at('2027-01-02T05:10:00Z'), 4).toISOString(), '2027-01-02T08:00:00.000Z');
  assertEquals(nextSlot(at('2027-01-02T05:10:00Z'), 1).toISOString(), '2027-01-02T06:00:00.000Z');
  assertThrows(() => nextSlot(at('2027-01-02T05:10:00Z'), 5));
  assertThrows(() => nextSlot(at('2027-01-02T05:10:00Z'), 0));
});

Deno.test('sign-up opens the set number of minutes before the start', () => {
  const start = at('2027-01-02T18:00:00Z');
  assertEquals(signupOpensAt(start, 360).toISOString(), '2027-01-02T12:00:00.000Z');
  assertEquals(signupOpensAt(start, 60).toISOString(), '2027-01-02T17:00:00.000Z');
  assert(isDue('2027-01-02T18:00:00Z', at('2027-01-02T18:00:00Z')));
  assert(!isDue('2027-01-02T18:00:00Z', at('2027-01-02T17:59:59Z')));
});

// ---------------- bot fill ----------------

Deno.test('bots fill exactly the empty seats with different names', () => {
  const bots = pickBots(['Gary'], 7, seeded(1));
  assertEquals(bots.length, 7);
  assertEquals(new Set(bots.map(b => b.name)).size, 7);
  for (const b of bots) assert(TOURNAMENT_BOT_NAMES.includes(b.name), b.name);
  assertEquals(pickBots(['Gary'], 0).length, 0);
  assertEquals(pickBots([], -2).length, 0);
});

Deno.test('a bot never takes a name already at the table, in any case', () => {
  const taken = ['bot bolt', 'BOT GALE', 'Bot Misty'];
  for (let s = 1; s < 30; s++) {
    const names = pickBots(taken, 7, seeded(s)).map(b => b.name.toLowerCase());
    for (const t of taken) assert(!names.includes(t.toLowerCase()), t);
  }
});

Deno.test('a 16-seat table with one player still gets 15 distinct bots', () => {
  const bots = pickBots(['Solo'], 15, seeded(7));
  assertEquals(bots.length, 15);
  assertEquals(new Set(bots.map(b => b.name.toLowerCase())).size, 15);
  const many = pickBots([], 20, seeded(3)); // more than the name list: numbered names fill the rest
  assertEquals(new Set(many.map(b => b.name)).size, 20);
});

Deno.test('bot levels are a mix, led by normal and hard', () => {
  const levels = pickBots([], 8, seeded(2)).map(b => b.level);
  assertEquals(levels, ['normal', 'hard', 'normal', 'easy', 'normal', 'hard', 'normal', 'easy']);
});

// ---------------- bot against bot ----------------

Deno.test('tournament rule options set up the same rules as the app table', () => {
  const { rules, mode } = rulesFromOptions(['stacking', 'sevenZero', 'mercy', 'targetDraw2']);
  assertEquals(mode, 'classic');
  assertEquals([rules.stacking, rules.sevenZero, rules.mercy, rules.targetDraw2, rules.hellNah, rules.reverseDraw8], [true, true, true, true, false, false]);
  const dd = rulesFromOptions(['doubleDownPack', 'blast']);
  assertEquals(dd.mode, 'blast');
  assertEquals([dd.rules.stormToken, dd.rules.reverseDraw8, dd.rules.brink, dd.rules.targetDraw2], [true, true, true, false]);
});

Deno.test('the game bot plays a bot match to the end, the same way every time for one match', async () => {
  const a: AutoBot = { name: 'Bot Gale', level: 'hard' }, b: AutoBot = { name: 'Bot Hail', level: 'easy' };
  const wins = { a: 0, b: 0 };
  for (let i = 0; i < 12; i++) {
    const r = await simulateBotMatch(a, b, ['stacking', 'sevenZero', 'mercy', 'targetDraw2'], 'match-' + i);
    assert(r.winner === 'a' || r.winner === 'b');
    assertNotEquals(r.score, 'Fewer cards', 'hand ' + i + ' should finish');
    wins[r.winner]++;
    const again = await simulateBotMatch(a, b, ['stacking', 'sevenZero', 'mercy', 'targetDraw2'], 'match-' + i);
    assertEquals(again, r);
  }
  assertEquals(wins.a + wins.b, 12);
});

Deno.test('bot matches finish with the expansion packs and blast on', async () => {
  const opts = ['stacking', 'sevenZero', 'mercy', 'targetDraw2', 'hellNah', 'aaronCard', 'garyCard', 'doubleDownPack', 'blast'];
  for (let i = 0; i < 4; i++) {
    const r = await simulateBotMatch({ name: 'Bot Sleet', level: 'normal' }, { name: 'Bot Flurry', level: 'normal' }, opts, 'packs-' + i);
    assert(r.winner === 'a' || r.winner === 'b');
  }
});

// ---------------- payout ----------------

Deno.test('the winner gets 10 coins for beating a real player', () => {
  assertEquals(autoPrize(false, [{ opponentBot: true, decidedBy: 'played' }, { opponentBot: false, decidedBy: 'played' }]), { coins: 10, why: 'beat_player' });
  assertEquals(autoPrize(false, [{ opponentBot: false, decidedBy: 'staff' }]), { coins: AUTO_COINS_BEAT_PLAYER, why: 'beat_player' });
});

Deno.test('the winner gets 5 coins when every opponent was a bot', () => {
  assertEquals(autoPrize(false, [{ opponentBot: true, decidedBy: 'played' }, { opponentBot: true, decidedBy: 'played' }, { opponentBot: true, decidedBy: 'no_show' }]),
    { coins: 5, why: 'bot_table' });
  assertEquals(autoPrize(false, []), { coins: AUTO_COINS_BOT_TABLE, why: 'bot_table' });
});

Deno.test('a win over a player that was never confirmed pays like a bot table', () => {
  assertEquals(autoPrize(false, [{ opponentBot: false, decidedBy: 'one_report' }, { opponentBot: true, decidedBy: 'played' }]).coins, 5);
  assertEquals(autoPrize(false, [{ opponentBot: false, decidedBy: 'no_show' }]).coins, 5);
});

Deno.test('bots never get coins', () => {
  assertEquals(autoPrize(true, [{ opponentBot: false, decidedBy: 'played' }]), { coins: 0, why: 'bot_won' });
});

Deno.test('result lines say the coins and why', () => {
  assertEquals(prizeLine(10, 'beat_player'), '+10 coins');
  assertEquals(prizeLine(5, 'bot_table'), '+5 coins (bot table)');
  assertEquals(prizeLine(0, ''), 'No coins this time');
});

// ---------------- the runner ----------------

const CONFIG: AutoConfig = { enabled: true, every_hours: 6, signup_minutes: 360, seats: 8, match_minutes: 25, name: 'Storm Cup', rule_options: ['stacking', 'sevenZero', 'mercy', 'targetDraw2'], platforms: ['android'] };

// An in-memory tournament database with the same contract as the hst_auto_* functions.
function fakeDb(config = CONFIG) {
  const tournaments = new Map<string, { id: string; starts_at: string; status: string; max_players: number; players: string[]; bots: AutoBot[] }>();
  let botMatches: BotMatch[] = [];
  const calls: string[] = [];
  const reported: { id: string; winner: string }[] = [];
  const api: AutoApi = {
    async state() {
      calls.push('state');
      const open: OpenTournament[] = [...tournaments.values()].filter(t => t.status === 'open').map(t => ({ id: t.id, starts_at: t.starts_at, max_players: t.max_players, players: [...t.players] }));
      return { config, open, bot_matches: botMatches };
    },
    async create(startsAt, now) {
      calls.push('create ' + startsAt.toISOString());
      assert(startsAt > now);
      const id = 'T' + startsAt.toISOString();
      if (!tournaments.has(id)) tournaments.set(id, { id, starts_at: startsAt.toISOString(), status: 'open', max_players: config.seats, players: [], bots: [] });
      return id;
    },
    async start(id, bots) {
      calls.push('start ' + id);
      const t = tournaments.get(id)!;
      if (!t.players.length) { t.status = 'cancelled'; return { status: 'cancelled', bots: 0 }; }
      assertEquals(bots.length, t.max_players - t.players.length);
      t.bots = bots; t.status = 'live';
      // Two bot-against-bot matches in round 1; their winners meet in round 2 once both are in.
      botMatches = [
        { id: 'm1', tournament_id: id, round: 1, rule_options: config.rule_options, a: { entry: 'e1', ...bots[0] }, b: { entry: 'e2', ...bots[1] } },
        { id: 'm2', tournament_id: id, round: 1, rule_options: config.rule_options, a: { entry: 'e3', ...bots[2] }, b: { entry: 'e4', ...bots[3] } },
      ];
      return { status: 'live', players: t.players.length, bots: bots.length };
    },
    async reportBots(match, winner) {
      calls.push('report ' + match);
      const m = botMatches.find(x => x.id === match)!;
      reported.push({ id: match, winner: winner === 'a' ? m.a.name : m.b.name });
      botMatches = botMatches.filter(x => x.id !== match);
      if (reported.length === 2) {
        const w = (id: string) => { const r = reported.find(x => x.id === id)!; return { entry: 'w' + id, name: r.winner, level: 'normal' as const }; };
        botMatches.push({ id: 'm5', tournament_id: m.tournament_id, round: 2, rule_options: config.rule_options, a: w('m1'), b: w('m2') });
      }
      return null;
    },
    async sweep() { calls.push('sweep'); return []; },
  };
  return { api, tournaments, calls, reported };
}

Deno.test('the runner makes the next slot once, however often it runs', async () => {
  const db = fakeDb();
  const now = at('2027-01-02T07:15:00Z');
  const r1 = await runAutoTick(db.api, now, seeded(1));
  const r2 = await runAutoTick(db.api, new Date(now.getTime() + 60_000), seeded(1));
  assertEquals(r1.next_slot, '2027-01-02T12:00:00.000Z');
  assertEquals(r1.created, r2.created);
  assertEquals(db.tournaments.size, 1);
  assertEquals(r1.errors, []);
});

Deno.test('at the start one real player gets seven bots, and the bot matches are played out', async () => {
  const db = fakeDb();
  await runAutoTick(db.api, at('2027-01-02T07:15:00Z'));
  const t = db.tournaments.get('T2027-01-02T12:00:00.000Z')!;
  t.players.push('Bot Thunder'); // a real player who picked a bot's name
  const r = await runAutoTick(db.api, at('2027-01-02T12:00:30Z'), seeded(4));
  assertEquals(r.started, [{ id: t.id, status: 'live', bots: 7 }]);
  assertEquals(t.bots.length, 7);
  assert(!t.bots.some(b => b.name.toLowerCase() === 'bot thunder'));
  assertEquals(r.bot_matches.map(m => m.id), ['m1', 'm2', 'm5']); // round 2 is played as soon as round 1 is in
  assertEquals(r.next_slot, '2027-01-02T18:00:00.000Z');
  assert(db.tournaments.has('T2027-01-02T18:00:00.000Z'));
  assertEquals(r.errors, []);
});

Deno.test('a slot nobody signed up for is cancelled, and a slot not yet due is left alone', async () => {
  const db = fakeDb();
  await runAutoTick(db.api, at('2027-01-02T07:15:00Z'));
  const early = await runAutoTick(db.api, at('2027-01-02T11:59:00Z'));
  assertEquals(early.started, []);
  const r = await runAutoTick(db.api, at('2027-01-02T12:00:10Z'));
  assertEquals(r.started, [{ id: 'T2027-01-02T12:00:00.000Z', status: 'cancelled', bots: 0 }]);
});

Deno.test('turning auto tournaments off stops new slots', async () => {
  const db = fakeDb({ ...CONFIG, enabled: false });
  const r = await runAutoTick(db.api, at('2027-01-02T07:15:00Z'));
  assertEquals(r.enabled, false);
  assertEquals(r.created, null);
  assertEquals(db.tournaments.size, 0);
});

Deno.test('one failing step does not stop the rest of the pass', async () => {
  const db = fakeDb();
  const api: AutoApi = { ...db.api, create: () => Promise.reject(new Error('database busy')) };
  const r = await runAutoTick(api, at('2027-01-02T07:15:00Z'));
  assertEquals(r.errors, ['create: database busy']);
  assert(db.calls.includes('sweep'));
});

Deno.test('the runner calls the database functions with the right arguments', async () => {
  const seen: [string, Record<string, unknown>][] = [];
  const api = rpcAutoApi(async (fn, args) => { seen.push([fn, args]); return fn === 'hst_auto_state' ? { config: CONFIG, open: [], bot_matches: [] } : 'id'; });
  await runAutoTick(api, at('2027-01-02T07:15:00Z'));
  assertEquals(seen.map(s => s[0]), ['hst_auto_state', 'hst_auto_create', 'hst_auto_sweep', 'hst_auto_state']);
  assertEquals(seen[1][1], { p_starts_at: '2027-01-02T12:00:00.000Z', p_now: '2027-01-02T07:15:00.000Z' });
});

Deno.test('the cron endpoint needs the exact secret', () => {
  assert(cronSecretOk('s3cret-value', 's3cret-value'));
  assert(!cronSecretOk('s3cret-value', 's3cret-valuE'));
  assert(!cronSecretOk('s3cret-value', null));
  assert(!cronSecretOk(undefined, ''));
  assert(!cronSecretOk('', ''));
});
