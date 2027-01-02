// Auto tournaments: the runner behind POST /cron/auto-tournaments.
//
// The tournament database (hst_* in Heapstorm-Unity tools/tournaments, migration 20270108000100_hst_auto_tournaments.sql)
// owns every tournament, entry, result and coin. This runner only decides the things that need the game:
//   * when the next slot is (every 6 hours on the hour, UTC) and when its sign-up opens,
//   * which bots take the empty seats at the start,
//   * who wins a bot-against-bot match, by playing it out with the same bot that plays in online rooms.
// pg_cron on the tournament database calls it every minute. Calling it twice in a row is harmless.
import { PACK_CARDS, type Rules } from './engine.ts';
import { newGame } from './engine.ts';
import type { Difficulty } from './bot.ts';
import type { GameMode } from './blast.ts';
import { BOT_NAMES, DEFAULT_SETTINGS, runBots, type Room, type Seat, type Store } from './rooms.ts';

/** Gary's payout for the auto tournament winner. The database pays it; this copy is for the runner's report and tests. */
export const AUTO_COINS_BEAT_PLAYER = 10;
export const AUTO_COINS_BOT_TABLE = 5;
export const AUTO_EVERY_HOURS = 6;

export interface AutoConfig {
  enabled: boolean; every_hours: number; signup_minutes: number; seats: number; match_minutes: number;
  name: string; rule_options: string[]; platforms: string[];
}
export interface AutoBot { name: string; level: Difficulty }
export interface BotSide { entry: string; name: string; level: Difficulty }
export interface BotMatch { id: string; tournament_id: string; round: number; rule_options: string[]; a: BotSide; b: BotSide }
export interface OpenTournament { id: string; starts_at: string; max_players: number; players: string[] }
export interface AutoState { config: AutoConfig; open: OpenTournament[]; bot_matches: BotMatch[] }

// ---------------- schedule ----------------

const HOUR_MS = 3_600_000;

/** The first slot strictly after `now`: on the hour, every `everyHours` hours counted from 00:00 UTC. */
export function nextSlot(now: Date, everyHours = AUTO_EVERY_HOURS): Date {
  if (!Number.isInteger(everyHours) || everyHours < 1 || 24 % everyHours !== 0) throw new Error('every_hours must divide 24');
  const step = everyHours * HOUR_MS;
  return new Date(Math.floor(now.getTime() / step) * step + step);
}

/** Sign-up for a slot opens this long before it starts. */
export function signupOpensAt(startsAt: Date, signupMinutes: number): Date {
  return new Date(startsAt.getTime() - signupMinutes * 60_000);
}

export const isDue = (startsAt: string | Date, now: Date) => new Date(startsAt).getTime() <= now.getTime();

// ---------------- bots ----------------

/** Names for tournament bots: the online-room bots first, then more of the same weather. */
export const TOURNAMENT_BOT_NAMES = [
  ...BOT_NAMES,
  'Bot Squall', 'Bot Hail', 'Bot Zephyr', 'Bot Monsoon', 'Bot Sleet', 'Bot Cyclone', 'Bot Flurry', 'Bot Tempest', 'Bot Nimbus', 'Bot Breeze', 'Bot Sirocco',
];
/** Seat by seat the bots go normal, hard, normal, easy, so a full table is a fair mix. */
const LEVELS: Difficulty[] = ['normal', 'hard', 'normal', 'easy'];

/** Bots for `count` empty seats. Never reuses a name already at the table (any case). */
export function pickBots(taken: string[], count: number, rand: () => number = Math.random): AutoBot[] {
  if (count <= 0) return [];
  const used = new Set(taken.map(n => n.trim().toLowerCase()));
  const pool = TOURNAMENT_BOT_NAMES.filter(n => !used.has(n.toLowerCase()));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const out: AutoBot[] = [];
  for (let i = 0; out.length < count; i++) {
    let name = pool[i];
    if (!name) { let k = out.length + 1; while (used.has(('bot ' + k).toLowerCase())) k++; name = 'Bot ' + k; }
    used.add(name.toLowerCase());
    out.push({ name, level: LEVELS[out.length % LEVELS.length] });
  }
  return out;
}

// ---------------- bot against bot ----------------

const RULE_KEYS = ['stacking', 'sevenZero', 'mercy', 'hellNah', 'aaronCard', 'rosaCard', 'targetDraw2', 'garyCard', 'carlieCard', 'neilsCard', 'doubleWilds', 'doubleColourCards'] as const;

/** A tournament's rule options as engine rules, the same way the app sets up a tournament table. */
export function rulesFromOptions(options: string[]): { rules: Rules; mode: GameMode } {
  const on = new Set(options ?? []);
  const rules = { stormToken: false, reverseDraw8: false, tenAgain: false, wildDiscardAll: false, finalBlow: false, brink: false } as Rules;
  for (const k of RULE_KEYS) (rules as unknown as Record<string, boolean>)[k] = on.has(k);
  if (on.has('doubleDownPack')) for (const k of PACK_CARDS.doubleDown) (rules as unknown as Record<string, boolean>)[k] = true;
  return { rules, mode: on.has('blast') ? 'blast' : 'classic' };
}

function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const quietStore: Store = {
  async load() { return null; }, async exists() { return false; }, async save() { return true; },
  async leaderboard() { return null; }, async saveLeaderboard() {},
};

/**
 * Plays one hand between two bots with the online-room bot (runBots / botDecide) and says who won.
 * The same match id always plays out the same way.
 */
export async function simulateBotMatch(a: AutoBot, b: AutoBot, options: string[], seedText: string, maxTurns = 5000): Promise<{ winner: 'a' | 'b'; score: string; turns: number }> {
  const { rules, mode } = rulesFromOptions(options);
  const seat = (id: string, bot: AutoBot, n: number): Seat => ({ id, name: bot.name, playerKey: 'bot:' + id, tokenHash: '', seat: n, score: 0, wins: 0, bot: true });
  const room: Room = {
    code: 'AUTO', hostId: 'a', status: 'playing', handNumber: 1, seats: [seat('a', a, 0), seat('b', b, 1)], spectators: [],
    game: newGame([{ id: 'a', name: a.name }, { id: 'b', name: b.name }], seedOf(seedText), undefined, rules, mode),
    settings: { ...DEFAULT_SETTINGS }, lastHandScore: 0, recordedHand: 0, matchWinner: null, handResult: null, botTick: 0,
    ...(mode === 'blast' ? { mode } : {}),
  };
  const g = room.game!;
  let turns = 0;
  while (g.phase !== 'finished' && turns < maxTurns) {
    const who = g.players[g.current]?.id === 'b' ? b : a;
    room.settings.botDifficulty = who.level;
    const acted = await runBots(quietStore, room, 12);
    turns++;
    if (acted === 0) break;
  }
  if (g.phase === 'finished' && (g.winner === 'a' || g.winner === 'b')) {
    const left = g.players.find(p => p.id !== g.winner)!.hand.length;
    return { winner: g.winner, score: `Won, ${left} card${left === 1 ? '' : 's'} left`, turns };
  }
  // A hand that somehow never ends goes to the smaller hand (a on a tie).
  const [pa, pb] = g.players;
  return { winner: pb.hand.length < pa.hand.length ? 'b' : 'a', score: 'Fewer cards', turns };
}

// ---------------- payout ----------------

export type DecidedBy = 'played' | 'one_report' | 'no_show' | 'bots' | 'staff' | null;
export interface WinRecord { opponentBot: boolean; decidedBy: DecidedBy }
export type PrizeWhy = 'beat_player' | 'bot_table' | 'bot_won';

/**
 * The auto tournament winner's coins: 10 for beating at least one real player in a result both sides agreed on
 * (or staff entered), otherwise 5. A bot winner gets nothing. Mirrors hst_auto_prize in the database.
 */
export function autoPrize(winnerIsBot: boolean, wins: WinRecord[]): { coins: number; why: PrizeWhy } {
  if (winnerIsBot) return { coins: 0, why: 'bot_won' };
  const beat = wins.some(w => !w.opponentBot && (w.decidedBy === 'played' || w.decidedBy === 'staff' || w.decidedBy === null));
  return beat ? { coins: AUTO_COINS_BEAT_PLAYER, why: 'beat_player' } : { coins: AUTO_COINS_BOT_TABLE, why: 'bot_table' };
}

/** The line the result screens show. */
export function prizeLine(coins: number, why: string): string {
  if (coins <= 0) return 'No coins this time';
  return why === 'bot_table' ? `+${coins} coins (bot table)` : `+${coins} coins`;
}

// ---------------- runner ----------------

export interface AutoApi {
  state(now: Date): Promise<AutoState>;
  create(startsAt: Date, now: Date): Promise<string | null>;
  start(tournament: string, bots: AutoBot[], now: Date): Promise<{ status: string; players?: number; bots?: number }>;
  reportBots(match: string, winner: 'a' | 'b', score: string, now: Date): Promise<unknown>;
  sweep(now: Date): Promise<unknown>;
}

export interface TickReport {
  enabled: boolean; created: string | null; next_slot: string | null;
  started: { id: string; status: string; bots: number }[];
  bot_matches: { id: string; winner: string; score: string }[];
  errors: string[];
}

/** One pass: start what is due, make sure the next slot exists, settle what the database can, play bot matches. */
export async function runAutoTick(api: AutoApi, now = new Date(), rand: () => number = Math.random, maxBotMatches = 60): Promise<TickReport> {
  const report: TickReport = { enabled: true, created: null, next_slot: null, started: [], bot_matches: [], errors: [] };
  const note = (what: string, e: unknown) => report.errors.push(what + ': ' + ((e as Error)?.message ?? String(e)));
  let st = await api.state(now);
  report.enabled = st.config.enabled;

  for (const t of st.open.filter(t => isDue(t.starts_at, now))) {
    try {
      const bots = pickBots(t.players, t.max_players - t.players.length, rand);
      const r = await api.start(t.id, bots, now);
      report.started.push({ id: t.id, status: r.status, bots: r.bots ?? 0 });
    } catch (e) { note('start ' + t.id, e); }
  }

  if (st.config.enabled) {
    const slot = nextSlot(now, st.config.every_hours);
    report.next_slot = slot.toISOString();
    try { report.created = await api.create(slot, now); } catch (e) { note('create', e); }
  }

  try { await api.sweep(now); } catch (e) { note('sweep', e); }

  // Bot matches open up as earlier rounds finish, so keep going until none are left.
  const seen = new Set<string>();
  while (report.bot_matches.length < maxBotMatches) {
    st = await api.state(now);
    const todo = st.bot_matches.filter(m => !seen.has(m.id));
    if (!todo.length) break;
    for (const m of todo) {
      seen.add(m.id);
      try {
        const r = await simulateBotMatch(m.a, m.b, m.rule_options, m.id);
        await api.reportBots(m.id, r.winner, r.score, now);
        report.bot_matches.push({ id: m.id, winner: r.winner === 'a' ? m.a.name : m.b.name, score: r.score });
      } catch (e) { note('bot match ' + m.id, e); }
    }
  }
  return report;
}

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<unknown>;

/** The runner's calls, over the tournament database's RPC (service role). */
export function rpcAutoApi(rpc: Rpc): AutoApi {
  return {
    state: now => rpc('hst_auto_state', { p_now: now.toISOString() }) as Promise<AutoState>,
    create: (startsAt, now) => rpc('hst_auto_create', { p_starts_at: startsAt.toISOString(), p_now: now.toISOString() }) as Promise<string | null>,
    start: (id, bots, now) => rpc('hst_auto_start', { p_tournament: id, p_bots: bots, p_now: now.toISOString() }) as Promise<{ status: string; bots?: number }>,
    reportBots: (match, winner, score, now) => rpc('hst_auto_report_bots', { p_match: match, p_winner: winner, p_score: score, p_now: now.toISOString() }),
    sweep: now => rpc('hst_auto_sweep', { p_now: now.toISOString() }),
  };
}

/** Constant-time check of the x-cron-secret header. An unset secret refuses everything. */
export function cronSecretOk(expected: string | undefined, got: string | null): boolean {
  if (!expected || !got || got.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
