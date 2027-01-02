// Heapstorm room logic (authoritative). Storage-agnostic: runs inside the Supabase Edge Function (production)
// and inside the local Express dev server / tests. Hidden hands live only in the stored Room and are only
// returned to the seat that owns them.
import {
  newGame, apply, publicView, handScore, RuleError, COLORS,
  type GameState, type Action, type Rules,
} from './engine.ts';
import { botDecide, botShouldCall, type Difficulty } from './bot.ts';
import { isColor, normalizeColorsDeep, relabelLegacyText } from './colors.ts';
import { type GameMode } from './blast.ts';
import { blastBotAction } from './blast.ts';
import { clientInfo, configPayload, DEFAULT_MIN_APP_VERSION, needsUpdate, UPDATE_REQUIRED, UPDATE_REQUIRED_MESSAGE, type AppVersions } from './version.ts';
import { awardGameWin, buyItem, defaultProfile, equipItem, normalizeProfile, ONLINE_WIN_REWARD, randomBotCosmetics, StoreError, type PlayerProfile } from './store.ts';

export type WinMode = 'single' | 'points';
export interface Settings {
  winMode: WinMode; stacking: boolean; sevenZero: boolean; mercy: boolean; hellNah: boolean; aaronCard?: boolean; rosaCard?: boolean; botDifficulty: Difficulty;
  // Expansion packs (per-card switches; pack switches in the lobby set these together)
  targetDraw2?: boolean; garyCard?: boolean; carlieCard?: boolean; neilsCard?: boolean;
  stormToken?: boolean; reverseDraw8?: boolean; tenAgain?: boolean; wildDiscardAll?: boolean; finalBlow?: boolean; brink?: boolean;
  doubleWilds?: boolean; doubleColourCards?: boolean;
}
export const DEFAULT_SETTINGS: Settings = {
  winMode: 'single', stacking: true, sevenZero: true, mercy: true, hellNah: false, aaronCard: false, rosaCard: false, botDifficulty: 'normal',
  targetDraw2: true, garyCard: false, carlieCard: false, neilsCard: false,
  stormToken: false, reverseDraw8: false, tenAgain: false, wildDiscardAll: false, finalBlow: false, brink: false,
};
const PACK_KEYS = ['targetDraw2', 'garyCard', 'carlieCard', 'neilsCard', 'stormToken', 'reverseDraw8', 'tenAgain', 'wildDiscardAll', 'finalBlow', 'brink'] as const;
export const MAX_SEATS = 10;
export const MAX_TABLETOPS = 4;
const TABLETOP_STALE_MS = 90_000; // a tabletop that stopped polling for 90 s frees its slot
export const DISCONNECT_GRACE_MS = 8_000; // minimum silence before a presence-leave disconnect converts a seat
export const HUMAN_STALE_MS = 35_000;     // server-side fallback: silent human auto-swaps to bot after 35 s
const HUMAN_HEARTBEAT_WRITE_MS = 10_000;  // throttle seenAt writes on /me polls
const LOBBY_HEARTBEAT_WRITE_MS = 20_000;  // throttle seenAt writes while waiting in a lobby
export const TARGET_SCORE = 1000;

export interface Seat {
  id: string; name: string; playerKey: string; tokenHash: string; seat: number; score: number; wins: number;
  roundWins?: number; gameWins?: number; sleeveId?: string; wedgeId?: string; bot?: boolean; botSub?: boolean; spectator?: boolean; joinedAt?: number; seenAt?: number;
}
export interface Room {
  code: string; hostId: string; status: 'lobby' | 'playing' | 'finished'; handNumber: number;
  seats: Seat[];            // seated players (in the current/next hand)
  spectators: Seat[];       // joined mid-hand, dealt in next hand
  game: GameState | null;
  settings: Settings;
  lastHandScore: number;
  recordedHand: number;
  matchWinner: string | null;
  handResult: { hand: number; winner: string; points: number; storeReward?: number } | null;
  botTick: number;          // bumps whenever bots act (clients animate / poll)
  rev?: number;
  touched?: number;
  sameRoom?: boolean;       // Same Room mode: shared Table Screen + hand-only phone controllers
  tableTokenHash?: string;  // hash of the secret token that authorizes a linked Table Screen
  tabletops?: Tabletop[];   // linked Tabletop / TV devices (up to MAX_TABLETOPS), server-side only
  hostTableBg?: HostTableBg | null; // host-chosen table background image shown to everyone (separate from personal wedges)
  isPublic?: boolean;       // COD-441: true = listed in the Public Lobbies browser (new rooms default public; older rooms without the flag stay unlisted)
  kicked?: KickedPlayer[];  // COD-441: players the host removed; they cannot rejoin this room
  closed?: boolean;         // true once an empty/abandoned lobby has been closed
  mode?: GameMode;          // COD-460: 'blast' = card launcher mode; absent = classic
}
export interface KickedPlayer { id: string; playerKey: string; tokenHash: string; name: string; at: number }
export const PUBLIC_LOBBY_STALE_MS = 30 * 60_000; // a public lobby nobody touched for 30 min is hidden from the browser
export const PUBLIC_LOBBY_IDLE_MS = 90_000;       // a public lobby with no human /me heartbeat for 90 s is treated as abandoned and auto-closed
export interface PublicLobby { code: string; hostName: string; players: number; maxPlayers: number; sameRoom: boolean; mode: GameMode }
export interface Tabletop { id: string; tokenHash: string; linkedAt: number; seenAt: number }
export interface HostTableBg { url?: string; skin?: string; fit: 'cover' | 'center'; by?: string; at?: number }
export const HOST_BG_MAX_CHARS = 400_000; // ~300 KB image as a data URL
export const HOST_BG_SKINS = ['classic-green', 'animal-cheetah', 'animal-cheetah-pink', 'animal-cheetah-charcoal', 'animal-leopard', 'animal-leopard-pink', 'animal-leopard-charcoal', 'animal-tiger', 'animal-tiger-pink', 'animal-tiger-charcoal', 'animal-zebra', 'animal-zebra-pink', 'animal-zebra-charcoal', 'animal-cowhide', 'animal-cowhide-pink', 'animal-cowhide-charcoal', 'animal-giraffe', 'animal-giraffe-pink', 'animal-giraffe-charcoal', 'chasing-rgb'];
const HOST_BG_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/]+={0,2}$/;

/** Validate a host table background payload: a built-in skin id or an uploaded image. null clears it. */
export function sanitizeHostBg(v: unknown, by: string): HostTableBg | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'object') throw new HttpError(400, 'Bad background');
  const o = v as Record<string, unknown>;
  const fit = o.fit === 'center' ? 'center' : 'cover';
  if (typeof o.skin === 'string' && o.skin) {
    if (!HOST_BG_SKINS.includes(o.skin)) throw new HttpError(400, 'Unknown table skin');
    if (o.skin === 'classic-green') return null; // Classic Green Felt = off (everyone's own look)
    return { skin: o.skin, fit: 'cover', by, at: Date.now() };
  }
  const url = typeof o.url === 'string' ? o.url : '';
  if (!url) return null;
  if (url.length > HOST_BG_MAX_CHARS) throw new HttpError(413, 'Background image is too large');
  if (!HOST_BG_RE.test(url)) throw new HttpError(400, 'Background must be a PNG, JPEG or WebP image');
  return { url, fit, by, at: Date.now() };
}

export class HttpError extends Error {
  status: number; code?: string; detail?: Record<string, unknown>;
  constructor(status: number, msg: string, code?: string, detail?: Record<string, unknown>) { super(msg); this.status = status; this.code = code; this.detail = detail; }
}

const enc = new TextEncoder();
export async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}
export const playerKeyFor = (clientId: string) => sha256('heapstorm:' + clientId).then(h => h.slice(0, 32));
function randomToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomCode(): string {
  const b = crypto.getRandomValues(new Uint8Array(5));
  return Array.from(b, x => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
}
export const cleanName = (n: unknown) => String(n ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24) || 'Player';
const cleanCode = (c: unknown) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

export interface Store {
  /** Load a room (null if missing). */
  load(code: string): Promise<Room | null>;
  exists(code: string): Promise<boolean>;
  /** Persist. If expectRev is given, only write if the stored rev still equals it; return false on conflict. */
  save(room: Room, expectRev: number | null): Promise<boolean>;
  leaderboard(key: string): Promise<{ wins: number; points: number; games_played: number; knockouts: number } | null>;
  saveLeaderboard(row: Record<string, unknown>): Promise<void>;
  loadProfile?(key: string): Promise<PlayerProfile | null>;
  /** COD-441: rooms whose cg_rooms.status is 'lobby' (candidates for the Public Lobbies browser). */
  listLobbyCodes?(): Promise<string[]>;
  saveProfile?(key: string, name: string, profile: PlayerProfile): Promise<void>;
  winReward?: number;
  /** Minimum and latest app versions for online play. Missing means the built-in default. */
  appVersions?(): AppVersions | Promise<AppVersions>;
}

async function versionsOf(store: Store): Promise<AppVersions> {
  return store.appVersions ? await store.appVersions() : { min: DEFAULT_MIN_APP_VERSION, latest: DEFAULT_MIN_APP_VERSION };
}

/** Stops an out-of-date app before it creates, browses or joins a room. The browser game always passes. */
async function requireCurrentApp(store: Store, req: Req): Promise<void> {
  const versions = await versionsOf(store);
  const client = clientInfo(req.body, req.query, req.headers);
  if (needsUpdate(client, versions)) {
    throw new HttpError(426, UPDATE_REQUIRED_MESSAGE, UPDATE_REQUIRED, { min_app_version: versions.min, latest_app_version: versions.latest });
  }
}

export function normalize(room: Room): Room {
  room.spectators ??= [];
  room.settings = { ...DEFAULT_SETTINGS, ...(room.settings ?? {}) };
  room.matchWinner ??= null;
  room.handResult ??= null;
  room.botTick ??= 0;
  room.tabletops ??= [];
  room.kicked ??= [];
  if (room.tableTokenHash && !room.tabletops.some(t => t.tokenHash === room.tableTokenHash)) room.tabletops.push({ id: crypto.randomUUID(), tokenHash: room.tableTokenHash, linkedAt: Date.now(), seenAt: Date.now() });
  delete room.tableTokenHash;
  for (const s of [...room.seats, ...room.spectators]) { s.bot ??= false; s.botSub ??= false; s.roundWins ??= 0; s.gameWins ??= s.wins ?? 0; s.sleeveId ??= 'classic'; s.wedgeId ??= 'slate'; s.seenAt ??= s.joinedAt ?? Date.now(); }
  for (const s of room.seats) s.spectator = false;
  // Rooms stored before the palette change hold legacy colour ids.
  if (room.game) { normalizeColorsDeep(room.game); if (Array.isArray(room.game.log)) room.game.log = room.game.log.map(relabelLegacyText); }
  return room;
}

export const modeOf = (room: Room): GameMode => (room.mode === 'blast' ? 'blast' : 'classic');
const cleanMode = (v: unknown): GameMode | null => (v === 'blast' ? 'blast' : v === 'classic' ? 'classic' : null);
const rulesOfSettings = (st: Settings): Rules => ({
  stacking: st.stacking, sevenZero: st.sevenZero, mercy: st.mercy, hellNah: !!st.hellNah, aaronCard: !!st.aaronCard, rosaCard: !!st.rosaCard,
  targetDraw2: st.targetDraw2 !== false, garyCard: !!st.garyCard, carlieCard: !!st.carlieCard, neilsCard: !!st.neilsCard,
  ...(st.doubleWilds === true ? { doubleWilds: true } : {}), ...(st.doubleColourCards === true ? { doubleColourCards: true } : {}),
  stormToken: !!st.stormToken, reverseDraw8: !!st.reverseDraw8, tenAgain: !!st.tenAgain, wildDiscardAll: !!st.wildDiscardAll, finalBlow: !!st.finalBlow, brink: !!st.brink,
});
const isBotId = (room: Room) => (id: string) => !!room.seats.find(s => s.id === id)?.bot;

async function newSeat(name: string, clientId: string, seatNo: number, bot = false, cosmetics?: { sleeveId: string; wedgeId: string }) {
  const token = randomToken();
  const c = cosmetics ?? (bot ? randomBotCosmetics(seatNo + Math.floor(Math.random() * 7)) : { sleeveId: 'classic', wedgeId: 'slate' });
  const seat: Seat = {
    id: crypto.randomUUID(), name, playerKey: bot ? 'bot:' + crypto.randomUUID() : await playerKeyFor(clientId),
    tokenHash: await sha256(token), seat: seatNo, score: 0, wins: 0, roundWins: 0, gameWins: 0,
    sleeveId: c.sleeveId, wedgeId: c.wedgeId, bot, botSub: false, spectator: false, joinedAt: Date.now(), seenAt: Date.now(),
  };
  return { token, seat };
}

async function auth(room: Room, token: unknown): Promise<Seat> {
  const h = await sha256(String(token ?? ''));
  const seat = [...room.seats, ...room.spectators].find(s => s.tokenHash === h);
  if (!seat) throw new HttpError(403, 'Unknown player token for this room');
  return seat;
}

export function snapshot(room: Room, seat: Seat | null) {
  const g = room.game;
  const spectating = !!seat?.spectator;
  const inGame = !!seat && !!g && g.players.some(p => p.id === seat.id);
  return {
    room: {
      code: room.code, status: room.status, hostId: room.hostId, handNumber: room.handNumber, lastHandScore: room.lastHandScore,
      settings: room.settings, matchWinner: room.matchWinner, handResult: room.handResult, botTick: room.botTick, rev: room.rev ?? 0,
      sameRoom: !!room.sameRoom,
      hostTableBg: room.hostTableBg ?? null,
      isPublic: room.isPublic === true,
      mode: modeOf(room),
      tabletops: room.tabletops?.length ?? 0, maxTabletops: MAX_TABLETOPS, maxPlayers: MAX_SEATS,
    },
    seats: room.seats.map(s => ({ id: s.id, name: s.name, seat: s.seat, score: s.score, wins: s.gameWins ?? s.wins, roundWins: s.roundWins ?? 0, gameWins: s.gameWins ?? s.wins, sleeveId: s.sleeveId ?? 'classic', wedgeId: s.wedgeId ?? 'slate', bot: !!s.bot, botSub: !!s.botSub })),
    spectators: room.spectators.map(s => ({ id: s.id, name: s.name })),
    view: g ? publicView(g) : null,
    you: seat?.id ?? null,
    spectating: spectating || (!!seat && !!g && room.status !== 'lobby' && !inGame),
    hand: seat && g && inGame ? g.players.find(p => p.id === seat.id)?.hand ?? [] : [],
  };
}

/** Table Screen view: the public snapshot (seat = null => hand is always empty) plus table-only hints. */
export function tableSnapshot(room: Room) {
  const snap = snapshot(room, null);
  return { ...snap, hand: [], table: true as const, tableLinked: (room.tabletops?.length ?? 0) > 0 };
}

async function authTable(room: Room, tok: unknown): Promise<void> {
  if (!room.sameRoom) throw new HttpError(403, 'This room is not a Same Room game');
  const t = String(tok ?? '');
  const h = t ? await sha256(t) : '';
  const slot = h ? (room.tabletops ?? []).find(x => x.tokenHash === h) : undefined;
  if (!slot) throw new HttpError(403, 'Invalid table token');
  slot.seenAt = Date.now();
}

function pruneTabletops(room: Room) {
  const now = Date.now();
  room.tabletops = (room.tabletops ?? []).filter(t => now - (t.seenAt ?? t.linkedAt) < TABLETOP_STALE_MS);
}

/** Link a new tabletop device; returns its own token. */
async function addTabletop(room: Room): Promise<string> {
  pruneTabletops(room);
  if ((room.tabletops ?? []).length >= MAX_TABLETOPS) throw new HttpError(409, 'All ' + MAX_TABLETOPS + ' Tabletop Device slots are in use');
  const token = randomToken();
  room.tabletops!.push({ id: crypto.randomUUID(), tokenHash: await sha256(token), linkedAt: Date.now(), seenAt: Date.now() });
  return token;
}

function seatSpectators(room: Room) {
  // deal queued spectators in; if the table is full, bots give up their seats first
  while (room.spectators.length > 0) {
    if (room.seats.length >= MAX_SEATS) {
      const bi = [...room.seats].reverse().find(s => s.bot && s.id !== room.hostId);
      if (!bi) break;
      room.seats = room.seats.filter(s => s !== bi);
    }
    const sp = room.spectators.shift()!;
    sp.spectator = false;
    room.seats.push(sp);
  }
  room.seats.forEach((s, i) => { s.seat = i; });
}

function transferHostIfNeeded(room: Room) {
  const curHost = room.seats.find(s => s.id === room.hostId && !s.bot);
  if (curHost) return;
  const nextHost = [...room.seats].filter(s => !s.bot).sort((a, b) => a.seat - b.seat)[0]
    ?? room.spectators.find(s => !s.bot);
  if (nextHost) room.hostId = nextHost.id;
}

function closeRoom(room: Room) {
  room.status = 'finished';
  room.isPublic = false;
  room.closed = true;
  room.seats = [];
  room.spectators = [];
}

function closeRoomIfEmpty(room: Room): boolean {
  if (room.status === 'playing') return false;
  const hasHuman = room.seats.some(s => !s.bot) || room.spectators.some(s => !s.bot);
  if (hasHuman) return false;
  closeRoom(room);
  return true;
}

function convertSeatToBotSub(room: Room, seat: Seat, reason: 'left' | 'disconnected'): boolean {
  if (seat.bot) return false;
  seat.bot = true;
  seat.botSub = true;
  if (room.game) {
    const msg = seat.name + (reason === 'left' ? ' left — Bot (Sub) took over!' : ' disconnected — Bot (Sub) took over!');
    room.game.log.push(msg);
    if (room.game.log.length > 60) room.game.log.splice(0, room.game.log.length - 60);
  }
  transferHostIfNeeded(room);
  return true;
}

function reclaimBotSub(room: Room, seat: Seat, now: number): boolean {
  if (!seat.botSub) return false;
  seat.bot = false;
  seat.botSub = false;
  seat.seenAt = now;
  if (room.game) {
    room.game.log.push(seat.name + ' reconnected and reclaimed their seat!');
    if (room.game.log.length > 60) room.game.log.splice(0, room.game.log.length - 60);
  }
  transferHostIfNeeded(room);
  return true;
}

function sweepStaleHumans(room: Room, excludeSeatId: string | null, now: number): boolean {
  if (room.status !== 'playing' || !room.game || room.game.phase === 'finished') return false;
  let changed = false;
  for (const s of room.seats) {
    if (s.bot || s.id === excludeSeatId) continue;
    const last = s.seenAt ?? s.joinedAt ?? now;
    if (now - last >= HUMAN_STALE_MS) {
      if (convertSeatToBotSub(room, s, 'disconnected')) changed = true;
    }
  }
  return changed;
}

function startHand(room: Room) {
  seatSpectators(room);
  if (room.seats.length < 2) throw new HttpError(400, 'Need at least 2 players (add a bot or invite a friend)');
  room.handNumber += 1;
  room.status = 'playing';
  room.matchWinner = null;
  room.handResult = null;
  const now = Date.now();
  for (const s of room.seats) { if (!s.bot) s.seenAt = now; }
  room.game = newGame(room.seats.map(s => ({ id: s.id, name: s.name })), undefined, undefined, rulesOfSettings(room.settings), modeOf(room));
  room.game.current = (room.handNumber - 1) % room.seats.length;
}

async function recordHand(store: Store, room: Room) {
  const g = room.game; if (!g?.winner || room.recordedHand === room.handNumber) return;
  room.recordedHand = room.handNumber;
  const pts = handScore(g); room.lastHandScore = pts;
  room.handResult = { hand: room.handNumber, winner: g.winner, points: pts };
  let gameWinnerId: string | null = null;
  for (const s of room.seats) {
    const win = s.id === g.winner;
    if (win) {
      s.roundWins = (s.roundWins ?? 0) + 1;
      s.score += pts;
      const wonGame = room.settings.winMode === 'single' || s.score >= TARGET_SCORE;
      if (wonGame) {
        s.gameWins = (s.gameWins ?? s.wins ?? 0) + 1;
        s.wins = s.gameWins;
        if (room.settings.winMode === 'points') gameWinnerId = s.id;
      }
    }
  }
  if (gameWinnerId) room.matchWinner = gameWinnerId;
  const gameEnded = room.settings.winMode === 'single' || !!gameWinnerId;
  const reward = store.winReward ?? ONLINE_WIN_REWARD;
  if (gameEnded) room.handResult.storeReward = reward;
  for (const s of room.seats) {
    if (s.bot) continue;
    const win = s.id === g.winner;
    const wonGame = room.settings.winMode === 'single' ? win : s.id === gameWinnerId;
    const kos = g.knockouts.filter(k => k.by === s.id).length;
    const cur = await store.leaderboard(s.playerKey);
    await store.saveLeaderboard({
      player_key: s.playerKey, display_name: s.name,
      wins: (cur?.wins ?? 0) + (wonGame ? 1 : 0),
      points: Number(cur?.points ?? 0) + (win ? pts : 0),
      games_played: (cur?.games_played ?? 0) + (gameEnded ? 1 : 0),
      knockouts: (cur?.knockouts ?? 0) + kos,
      updated_at: new Date().toISOString(),
    });
    if (wonGame && store.loadProfile && store.saveProfile) {
      const prof = normalizeProfile(await store.loadProfile(s.playerKey));
      await store.saveProfile(s.playerKey, s.name, awardGameWin(prof, reward));
    }
  }
}

/** Let bots call STORM!, catch, and take their turns. Returns number of bot actions performed. */
export async function runBots(store: Store, room: Room, maxActions = 12): Promise<number> {
  const g = room.game;
  if (!g || room.status !== 'playing') return 0;
  const isBot = isBotId(room);
  const diff = room.settings.botDifficulty;
  let n = 0;
  while (n < maxActions && g.phase !== 'finished') {
    // STORM! calls by bots holding 1-2 cards
    const caller = g.players.find(p => isBot(p.id) && botShouldCall(g, p.id, diff));
    if (caller) { apply(g, caller.id, { type: 'callLast' }); n++; continue; }
    // a bot that just played a draw card may Overcharge before the next player acts
    const offerId = g.overchargeOffer?.playerId;
    if (offerId && isBot(offerId) && g.players[g.current]?.id !== offerId) {
      let oa = botDecide(g, offerId, diff);
      if (oa.type !== 'overcharge' && oa.type !== 'passOvercharge') oa = { type: 'passOvercharge' };
      try { apply(g, offerId, oa); } catch { apply(g, offerId, { type: 'passOvercharge' }); }
      n++;
      break;
    }
    const cur = g.players[s_current(g)];
    if (!cur || !isBot(cur.id)) {
      // a bot may still catch someone out of turn
      if (g.lastCallWindow) {
        const catcher = g.players.find(p => isBot(p.id) && p.id !== g.lastCallWindow && !p.out);
        if (catcher && diff !== 'easy') {
          const t = g.players.find(p => p.id === g.lastCallWindow);
          if (t && t.hand.length === 1 && !t.calledLast) { apply(g, catcher.id, { type: 'catch', targetId: t.id }); n++; continue; }
        }
      }
      break;
    }
    let a = botDecide(g, cur.id, diff);
    if (g.mode === 'blast') a = blastBotAction(g, cur.id, a);
    // bots announce STORM! before playing down to one card
    if (a.type === 'play' && cur.hand.length === 2 && !cur.calledLast && diff !== 'easy') { apply(g, cur.id, { type: 'callLast' }); n++; continue; }
    try { apply(g, cur.id, a); } catch (e) {
      // safety net: never let a bot wedge the table
      if (!(e instanceof RuleError)) throw e;
      let fallback: Action | null = null;
      if (g.mode === 'blast' && g.phase === 'chooseDuel') { const t = g.players.find(p => !p.out && p.id !== cur.id); if (t) fallback = { type: 'duelTarget', targetId: t.id }; }
      else if (g.mode === 'blast' && g.phase === 'duelPress') fallback = { type: 'launcher', button: 'red' };
      else if (g.phase === 'chooseSwap') { const t = g.players.find(p => !p.out && p.id !== cur.id); if (t) fallback = { type: 'swap', targetId: t.id }; }
      else if (g.phase === 'chooseTargetDraw2') { const t = g.players.find(p => !p.out && p.id !== cur.id); if (t) fallback = { type: 'targetDraw2', targetId: t.id }; }
      else if (g.phase === 'rouletteColor') fallback = { type: 'rouletteColor', color: COLORS[0] };
      else if (g.phase === 'garyFlip') fallback = { type: 'garyFlip' };
      else if (g.phase === 'chooseDumpColor') fallback = { type: 'dumpColor', color: COLORS[0] };
      else if (g.phase === 'chooseNextColor') fallback = { type: 'nextColor', color: COLORS[0] };
      else if (g.phase === 'chooseNeilTarget') fallback = { type: 'neilTarget', targetId: cur.id };
      else if (g.mustPlay) fallback = { type: 'play', cardId: g.mustPlay, color: COLORS[0] };
      else if (!g.mustPlay) fallback = g.mode === 'blast' ? { type: 'launcher' } : { type: 'draw' };
      if (!fallback) throw e;
      apply(g, cur.id, fallback);
    }
    n++;
    break; // one bot turn per request, so every phone sees each bot play (clients call /tick)
  }
  if (n > 0) room.botTick += n;
  if (g.phase === 'finished' && room.status === 'playing') { room.status = 'finished'; await recordHand(store, room); }
  return n;
}
const s_current = (g: GameState) => g.current;

const isKickedKey = (room: Room, key: string) => (room.kicked ?? []).some(k => k.playerKey === key);
const isKickedToken = async (room: Room, token: unknown) => {
  if (!room.kicked?.length || !token) return false;
  const h = await sha256(String(token));
  return room.kicked.some(k => k.tokenHash === h);
};
const KICKED_MSG = 'You were removed from the lobby by the host';

/**
 * COD-441: host removes a seat (or spectator) in the lobby or mid-match.
 * The player is taken out of the seat list and the turn order, their cards go to setAside
 * (they come back on the next fresh-deck shuffle, same as knocked-out hands), and if it was
 * their turn the turn moves on to the next player in the direction of play.
 */
export function kickFromRoom(room: Room, targetId: string): Seat {
  const target = room.seats.find(s => s.id === targetId) ?? room.spectators.find(s => s.id === targetId);
  if (!target) throw new HttpError(404, 'That player is not in this room');
  if (target.id === room.hostId) throw new HttpError(400, 'The host cannot kick themselves');
  if (!target.bot || target.botSub) {
    room.kicked ??= [];
    room.kicked.push({ id: target.id, playerKey: target.playerKey, tokenHash: target.tokenHash, name: target.name, at: Date.now() });
  }
  if (room.spectators.includes(target)) {
    room.spectators = room.spectators.filter(s => s !== target);
    return target;
  }
  room.seats = room.seats.filter(s => s !== target);
  room.seats.forEach((s, i) => { s.seat = i; });
  const g = room.game;
  if (room.status === 'playing' && g && g.phase !== 'finished') {
    const idx = g.players.findIndex(p => p.id === target.id);
    if (idx >= 0) {
      const gone = g.players[idx];
      const wasCurrent = g.current === idx;
      const currentId = g.players[g.current]?.id;
      g.setAside.push(...gone.hand);
      gone.hand = [];
      g.players.splice(idx, 1);
      if (g.lastCallWindow === target.id) g.lastCallWindow = null;
      if (g.stackBy === target.id) g.stackBy = null;
      g.log.push(gone.name + ' was removed by the host');
      if (g.log.length > 60) g.log.splice(0, g.log.length - 60);
      const alive = g.players.filter(p => !p.out);
      if (g.players.length === 0 || alive.length <= 1) {
        const winner = alive[0] ?? g.players[0];
        if (winner) { g.winner = winner.id; g.log.push(winner.name + ' wins (last one standing)'); }
        g.phase = 'finished'; g.pendingDraw = 0; g.pendingMin = 0; g.mustPlay = null;
        g.rouletteBy = null;
      } else if (wasCurrent) {
        // prompts that belonged to the removed player (7-swap pick, roulette colour, drawn card to play)
        if (g.phase === 'chooseSwap' || g.phase === 'chooseTargetDraw2' || g.phase === 'rouletteColor' || g.phase === 'garyFlip') g.phase = 'playing';
        if (g.phase === 'chooseDumpColor' || g.phase === 'chooseNextColor' || g.phase === 'chooseNeilTarget') { g.phase = 'playing'; g.current = (g.current + g.direction + g.players.length) % g.players.length; }
      if (g.mode === 'blast' && g.blast && (g.phase === 'chooseDuel' || g.phase === 'duelPress')) { g.phase = 'playing'; g.blast.duel = null; }
        g.mustPlay = null;
        g.rouletteBy = null;
        // next player in the direction of play now sits where the removed player was (dir +1),
        // or just before it (dir -1)
        let next = g.direction === 1 ? idx : idx - 1;
        next = (next + g.players.length) % g.players.length;
        let guard = 0;
        while (g.players[next].out && guard++ <= g.players.length) next = (next + g.direction + g.players.length) % g.players.length;
        g.current = next;
      } else {
        g.current = Math.max(0, g.players.findIndex(p => p.id === currentId));
      }
      if (g.mode === 'blast' && g.blast?.duel && (g.blast.duel.by === target.id || g.blast.duel.target === target.id) && (g.phase === 'chooseDuel' || g.phase === 'duelPress')) {
        g.phase = 'playing'; g.blast.duel = null;
        if (g.players[g.current]?.out) {
          let k = g.current; let guard = 0;
          while (g.players[k].out && guard++ <= g.players.length) k = (k + g.direction + g.players.length) % g.players.length;
          g.current = k;
        }
      }
      g.version++;
    }
  }
  return target;
}

function sanitizeSettings(input: unknown, prev: Settings): Settings {
  const o = (input ?? {}) as Record<string, unknown>;
  const b = (k: keyof Settings) => (typeof o[k] === 'boolean' ? (o[k] as boolean) : (prev[k] as boolean));
  return {
    winMode: o.winMode === 'points' || o.winMode === 'single' ? o.winMode : prev.winMode,
    stacking: b('stacking'), sevenZero: b('sevenZero'), mercy: b('mercy'), hellNah: b('hellNah'), aaronCard: typeof o.aaronCard === 'boolean' ? o.aaronCard : !!prev.aaronCard, rosaCard: typeof o.rosaCard === 'boolean' ? o.rosaCard : !!prev.rosaCard,
    botDifficulty: o.botDifficulty === 'easy' || o.botDifficulty === 'normal' || o.botDifficulty === 'hard' ? o.botDifficulty : prev.botDifficulty,
    ...packSettings(o, prev),
  };
}
function packSettings(o: Record<string, unknown>, prev: Settings): Partial<Settings> {
  const out: Record<string, boolean> = {};
  for (const k of PACK_KEYS) {
    const fallback = k === 'targetDraw2' ? prev.targetDraw2 !== false : !!(prev as unknown as Record<string, unknown>)[k];
    out[k] = typeof o[k] === 'boolean' ? (o[k] as boolean) : fallback;
  }
  // Keep old lobbies unchanged unless a Deck Size option is explicitly set.
  for (const k of ['doubleWilds', 'doubleColourCards'] as const) {
    if (typeof o[k] === 'boolean') out[k] = o[k] as boolean;
    else if (typeof prev[k] === 'boolean') out[k] = prev[k] as boolean;
  }
  return out as Partial<Settings>;
}

export const BOT_NAMES = ['Bot Bolt', 'Bot Drizzle', 'Bot Gale', 'Bot Misty', 'Bot Thunder'];

export interface Req { method: string; path: string; query: Record<string, string>; body: Record<string, unknown>; headers?: Record<string, string> }

/** Route one API request. Path is like /rooms/ABCDE/join (the /api prefix is stripped by the caller). */
export async function handle(store: Store, req: Req): Promise<unknown> {
  const parts = req.path.replace(/^\/+|\/+$/g, '').split('/');
  const body = req.body ?? {};
  if (parts[0] === 'leaderboard' && req.method === 'GET') return null; // served by caller directly
  if ((parts[0] === 'config' || parts[0] === 'health') && parts.length === 1 && req.method === 'GET') {
    return configPayload(await versionsOf(store), clientInfo(req.body, req.query, req.headers));
  }

  if (parts[0] === 'profile' && req.method === 'GET') {
    const clientId = String(req.query.clientId ?? ''); if (clientId.length < 8) throw new HttpError(400, 'clientId required');
    const key = await playerKeyFor(clientId);
    const loaded = store.loadProfile ? await store.loadProfile(key) : null;
    return { profile: normalizeProfile(loaded) };
  }
  if (parts[0] === 'store' && (parts[1] === 'buy' || parts[1] === 'equip') && req.method === 'POST') {
    const clientId = String(body.clientId ?? ''); if (clientId.length < 8) throw new HttpError(400, 'clientId required');
    const itemId = String(body.itemId ?? '');
    const key = await playerKeyFor(clientId);
    const cur = normalizeProfile(store.loadProfile ? await store.loadProfile(key) : defaultProfile());
    let next: PlayerProfile;
    try { next = parts[1] === 'buy' ? buyItem(cur, itemId) : equipItem(cur, itemId); }
    catch (e) { if (e instanceof StoreError) throw new HttpError(400, e.message); throw e; }
    if (store.saveProfile) await store.saveProfile(key, cleanName(body.name), next);
    const roomCode = cleanCode(body.roomCode);
    let snap: unknown = undefined;
    if (roomCode.length === 5 && body.token) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const loaded = await store.load(roomCode);
        if (!loaded) break;
        const room = normalize(loaded);
        const expectRev = room.rev ?? 0;
        const seat = await auth(room, body.token).catch(() => null);
        if (!seat) break;
        seat.sleeveId = next.sleeveId;
        seat.wedgeId = next.wedgeId;
        room.rev = expectRev + 1;
        room.touched = Date.now();
        if (await store.save(room, expectRev)) { snap = snapshot(room, seat); break; }
      }
    }
    return { profile: next, ...(snap ? { snapshot: snap } : {}) };
  }

  if (parts[0] !== 'rooms') throw new HttpError(404, 'Not found');

  if (parts.length === 1 && req.method === 'POST') {
    await requireCurrentApp(store, req);
    const clientId = String(body.clientId ?? ''); if (clientId.length < 8) throw new HttpError(400, 'clientId required');
    let code = '';
    for (let i = 0; i < 20; i++) { code = randomCode(); if (!(await store.exists(code))) break; }
    const key = await playerKeyFor(clientId);
    const prof = normalizeProfile(store.loadProfile ? await store.loadProfile(key) : null);
    const { token, seat } = await newSeat(cleanName(body.name), clientId, 0, false, { sleeveId: prof.sleeveId, wedgeId: prof.wedgeId });
    const room: Room = {
      code, hostId: seat.id, status: 'lobby', handNumber: 0, seats: [seat], spectators: [], game: null,
      settings: sanitizeSettings(body.settings, DEFAULT_SETTINGS), lastHandScore: 0, recordedHand: 0, matchWinner: null, handResult: null, botTick: 0, rev: 0,
    };
    let tableToken: string | undefined;
    room.tabletops = [];
    if (body.sameRoom === true) { room.sameRoom = true; }
    room.isPublic = body.isPublic !== false;
    if (cleanMode(body.mode) === 'blast') room.mode = 'blast';
    room.kicked = []; // tabletop slots are taken when a tabletop device actually links
    if (!(await store.save(room, null))) throw new HttpError(500, 'Could not create the room, try again');
    return { code, token, ...(tableToken ? { tableToken } : {}), ...snapshot(room, seat) };
  }

  if (parts[1] === 'public' && parts.length === 2 && req.method === 'GET') {
    await requireCurrentApp(store, req);
    const out: PublicLobby[] = [];
    const codes = store.listLobbyCodes ? await store.listLobbyCodes() : [];
    const now = Date.now();
    for (const c of codes) {
      const loaded = await store.load(c).catch(() => null);
      if (!loaded) continue;
      const room = normalize(loaded);
      if (room.closed === true || room.isPublic !== true || room.status !== 'lobby') continue;
      const activeHumans = room.seats.filter(s => !s.bot && (now - (s.seenAt ?? s.joinedAt ?? 0)) <= PUBLIC_LOBBY_IDLE_MS);
      if (activeHumans.length === 0 || now - (room.touched ?? now) > PUBLIC_LOBBY_STALE_MS) {
        const expectRev = room.rev ?? 0;
        closeRoom(room);
        room.rev = expectRev + 1;
        room.touched = now;
        await store.save(room, expectRev).catch(() => {});
        continue;
      }
      const full = room.seats.length >= MAX_SEATS && !room.seats.some(s => s.bot);
      if (full) continue;
      const host = room.seats.find(s => s.id === room.hostId);
      out.push({ code: room.code, hostName: host?.name ?? 'Host', players: room.seats.length, maxPlayers: MAX_SEATS, sameRoom: !!room.sameRoom, mode: modeOf(room) });
      if (out.length >= 40) break;
    }
    return { lobbies: out };
  }

  const code = cleanCode(parts[1]);
  if (code.length !== 5) throw new HttpError(400, 'Room codes are 5 characters');
  const op = parts[2] ?? '';

  // optimistic concurrency: reload + retry if another request wrote first
  for (let attempt = 0; attempt < 6; attempt++) {
    const loaded = await store.load(code);
    if (!loaded) throw new HttpError(404, 'No room with that code');
    const room = normalize(loaded);
    const expectRev = room.rev ?? 0;

    if (op === 'me' && req.method === 'GET') {
      if (room.closed === true) throw new HttpError(404, 'No room with that code');
      if (await isKickedToken(room, req.query.token)) throw new HttpError(403, 'Unknown player: ' + KICKED_MSG);
      const meSeat = await auth(room, req.query.token);
      const now = Date.now();
      let dirty = false;
      if (reclaimBotSub(room, meSeat, now)) dirty = true;
      else if (!meSeat.bot && room.status === 'playing' && now - (meSeat.seenAt ?? 0) >= HUMAN_HEARTBEAT_WRITE_MS) {
        meSeat.seenAt = now;
        dirty = true;
      } else if (!meSeat.bot && room.status === 'lobby' && now - (meSeat.seenAt ?? 0) >= LOBBY_HEARTBEAT_WRITE_MS) {
        meSeat.seenAt = now;
        dirty = true;
      }
      if (sweepStaleHumans(room, meSeat.id, now)) {
        dirty = true;
        const curId = room.game?.players[room.game.current]?.id;
        if (curId && room.seats.find(s => s.id === curId)?.bot) await runBots(store, room, 1);
      }
      if (dirty) {
        room.rev = expectRev + 1;
        room.touched = now;
        await store.save(room, expectRev);
      }
      return snapshot(room, meSeat);
    }
    if (op === 'table') {
      const sub = parts[3] ?? '';
      if (sub === 'join' && req.method === 'POST') {
        // host (or any seated player in a Same Room lobby) links a Table Screen; issues a fresh table token
        const who = await auth(room, body.token);
        if (who.id !== room.hostId) throw new HttpError(403, 'Only the host can link a Table Screen');
        room.sameRoom = true;
        const tableToken = await addTabletop(room);
        room.rev = expectRev + 1; room.touched = Date.now();
        if (await store.save(room, expectRev)) return { code: room.code, tableToken, ...tableSnapshot(room) };
        continue;
      }
      if (sub === 'claim' && req.method === 'POST') {
        // Tabletop device joins by room code (Join Room -> Tabletop Device). Only Same Room games allow this.
        if (!room.sameRoom) throw new HttpError(403, 'This room is not a Same Room game. Ask the host to start a Same Room game or link a Table Screen.');
        // a device that already holds a valid token keeps its slot
        const prev = String(body.tableToken ?? '');
        const prevHash = prev ? await sha256(prev) : '';
        const mine = prevHash ? (room.tabletops ?? []).find(t => t.tokenHash === prevHash) : undefined;
        let tableToken: string;
        if (mine) { mine.seenAt = Date.now(); tableToken = prev; }
        else tableToken = await addTabletop(room);
        room.rev = expectRev + 1; room.touched = Date.now();
        if (await store.save(room, expectRev)) return { code: room.code, tableToken, ...tableSnapshot(room) };
        continue;
      }
      if (sub === 'leave' && req.method === 'POST') {
        if (!room.sameRoom) throw new HttpError(403, 'This room is not a Same Room game');
        const h = await sha256(String(body.tableToken ?? ''));
        room.tabletops = (room.tabletops ?? []).filter(t => t.tokenHash !== h);
        room.rev = expectRev + 1; room.touched = Date.now();
        if (await store.save(room, expectRev)) return { ok: true, tabletops: room.tabletops.length };
        continue;
      }
      if (sub === '' && req.method === 'GET') {
        await authTable(room, req.query.tableToken);
        const now = Date.now();
        if (sweepStaleHumans(room, null, now)) {
          const curId = room.game?.players[room.game.current]?.id;
          if (curId && room.seats.find(s => s.id === curId)?.bot) await runBots(store, room, 1);
          room.rev = expectRev + 1; room.touched = now;
          await store.save(room, expectRev);
        }
        return tableSnapshot(room);
      }
      if (sub === 'disconnect' && req.method === 'POST') {
        await authTable(room, body.tableToken);
        const targetId = String(body.targetSeatId ?? '');
        const target = room.seats.find(s => s.id === targetId && !s.bot);
        const now = Date.now();
        if (target && room.status === 'playing' && now - (target.seenAt ?? target.joinedAt ?? 0) >= DISCONNECT_GRACE_MS) {
          if (convertSeatToBotSub(room, target, 'disconnected')) {
            const curId = room.game?.players[room.game.current]?.id;
            if (curId === target.id) await runBots(store, room, 1);
            room.rev = expectRev + 1; room.touched = now;
            if (await store.save(room, expectRev)) return tableSnapshot(room);
            continue;
          }
        }
        return tableSnapshot(room);
      }
      if ((sub === 'draw' || sub === 'start' || sub === 'tick') && req.method === 'POST') {
        await authTable(room, body.tableToken);
        if (sub === 'draw') {
          if (!room.game || room.status !== 'playing') throw new HttpError(409, 'No hand in progress');
          const g = room.game;
          const cur = g.players[g.current];
          const curSeat = cur ? room.seats.find(s => s.id === cur.id) : undefined;
          if (!cur || !curSeat) throw new HttpError(409, 'Nobody is taking a turn');
          if (curSeat.bot) throw new HttpError(409, 'A bot is taking its turn');
          if (g.phase !== 'playing') throw new HttpError(409, 'The current player has a choice to make on their phone');
          if (g.mustPlay) throw new HttpError(409, 'The current player must play or keep the card they drew');
          const backup = structuredClone(room.game);
          try { apply(room.game, cur.id, { type: 'draw' }); } catch (e) { room.game = backup; throw e; }
        } else if (sub === 'start') {
          if (room.status === 'playing') throw new HttpError(409, 'Already playing');
          if (room.matchWinner && body.newMatch !== true && room.settings.winMode === 'points') throw new HttpError(409, 'The match is over. Start a new match.');
          if (body.newMatch === true || room.status === 'lobby' || room.matchWinner) { for (const s of [...room.seats, ...room.spectators]) { s.score = 0; } }
          startHand(room);
        }
        if (sub === 'tick') await runBots(store, room);
        if (room.game?.phase === 'finished' && room.status === 'playing') { room.status = 'finished'; await recordHand(store, room); }
        room.rev = expectRev + 1; room.touched = Date.now();
        if (await store.save(room, expectRev)) return tableSnapshot(room);
        continue;
      }
      throw new HttpError(404, 'Not found');
    }
    if (op === 'public' && req.method === 'GET') return snapshot(room, null);

    let result: (seat: Seat | null, extra?: Record<string, unknown>) => unknown;
    let seat: Seat | null = null;
    let extra: Record<string, unknown> = {};

    if (op === 'join' && req.method === 'POST') {
      await requireCurrentApp(store, req);
      if (room.closed === true) throw new HttpError(404, 'This lobby has closed');
      const clientId = String(body.clientId ?? ''); if (clientId.length < 8) throw new HttpError(400, 'clientId required');
      const key = await playerKeyFor(clientId);
      if (isKickedKey(room, key)) throw new HttpError(403, 'You cannot rejoin this lobby');
      const prof = normalizeProfile(store.loadProfile ? await store.loadProfile(key) : null);
      const existing = [...room.seats, ...room.spectators].find(s => (!s.bot || s.botSub) && s.playerKey === key);
      if (existing) { // same device rejoining: re-issue a token and reclaim the seat
        const token = randomToken(); existing.tokenHash = await sha256(token);
        if (body.name) existing.name = cleanName(body.name);
        existing.sleeveId = prof.sleeveId; existing.wedgeId = prof.wedgeId;
        existing.seenAt = Date.now();
        reclaimBotSub(room, existing, Date.now());
        extra = { token }; seat = existing;
      } else if (room.status === 'lobby') {
        if (room.seats.length >= MAX_SEATS) {
          const bi = [...room.seats].reverse().find(s => s.bot);
          if (!bi) throw new HttpError(409, 'Room is full (10 players)');
          room.seats = room.seats.filter(s => s !== bi);
        }
        const ns = await newSeat(cleanName(body.name), clientId, room.seats.length, false, { sleeveId: prof.sleeveId, wedgeId: prof.wedgeId });
        room.seats.push(ns.seat); room.seats.forEach((s, i) => { s.seat = i; });
        extra = { token: ns.token }; seat = ns.seat;
      } else {
        // mid-hand join: watch as a spectator, dealt in automatically next hand
        if (room.spectators.length >= 8) throw new HttpError(409, 'Too many spectators in this room');
        const ns = await newSeat(cleanName(body.name), clientId, 99, false, { sleeveId: prof.sleeveId, wedgeId: prof.wedgeId });
        ns.seat.spectator = true;
        room.spectators.push(ns.seat);
        extra = { token: ns.token, joinedAsSpectator: true }; seat = ns.seat;
      }
      result = (s, x) => ({ code: room.code, ...(x ?? {}), ...snapshot(room, s) });
    } else {
      if (op === 'leave' && req.method === 'POST' && room.closed === true) return { ok: true, closed: true };
      if (await isKickedToken(room, body.token)) throw new HttpError(403, 'Unknown player: ' + KICKED_MSG);
      seat = await auth(room, body.token);
      if (op !== 'leave' && !(op === 'disconnect' && !body.targetSeatId)) {
        seat.seenAt = Date.now();
        if (seat.botSub) reclaimBotSub(room, seat, Date.now());
      }
      const isHost = seat.id === room.hostId;
      if (op === 'kick' && req.method === 'POST') {
        if (!isHost) throw new HttpError(403, 'Only the host can kick players');
        const targetId = String(body.targetSeatId ?? '');
        if (targetId === seat.id) throw new HttpError(400, 'The host cannot kick themselves');
        kickFromRoom(room, targetId);
        if (room.game?.phase === 'finished' && room.status === 'playing') { room.status = 'finished'; await recordHand(store, room); }
        else if (room.status === 'playing' && room.game) {
          const curId = room.game.players[room.game.current]?.id;
          if (curId && room.seats.find(s => s.id === curId)?.bot) await runBots(store, room, 1);
        }
      } else if (op === 'visibility' && req.method === 'POST') {
        if (!isHost) throw new HttpError(403, 'Only the host can change lobby visibility');
        if (typeof body.isPublic !== 'boolean') throw new HttpError(400, 'isPublic must be true or false');
        room.isPublic = body.isPublic;
      } else if (op === 'mode' && req.method === 'POST') {
        // COD-460: host picks Classic or Blast Mode while waiting in the lobby
        if (!isHost) throw new HttpError(403, 'Only the host can change the game mode');
        if (room.status !== 'lobby') throw new HttpError(409, 'The game mode can only be changed in the lobby');
        const m = cleanMode(body.mode);
        if (!m) throw new HttpError(400, 'mode must be classic or blast');
        if (m === 'blast') room.mode = 'blast'; else delete room.mode;
      } else if (op === 'launcher' && req.method === 'POST') {
        if (!room.game || room.status !== 'playing') throw new HttpError(409, 'No hand in progress');
        if (modeOf(room) !== 'blast') throw new HttpError(409, 'The card launcher is only used in Blast Mode');
        if (seat.spectator || !room.game.players.some(p => p.id === seat!.id)) throw new HttpError(403, 'You are spectating. You will be dealt in next hand.');
        const button = body.button === 'red' ? 'red' : body.button === 'yellow' ? 'yellow' : undefined;
        if (body.button !== undefined && !button) throw new HttpError(400, 'button must be yellow or red');
        const backup = structuredClone(room.game);
        try { apply(room.game, seat.id, { type: 'launcher', button }); } catch (e) { room.game = backup; throw e; }
        if (room.game.phase === 'finished') { room.status = 'finished'; await recordHand(store, room); }
        const curId = room.game.players[room.game.current]?.id;
        if (curId && room.seats.find(s => s.id === curId)?.bot) await runBots(store, room, 1);
      } else if (op === 'hostbg' && req.method === 'POST') {
        // Host Table Background: room-wide override set by the host only; never touches any player's personal wedge/profile
        if (!isHost) throw new HttpError(403, 'Only the host can change the room table background');
        room.hostTableBg = sanitizeHostBg(body.hostTableBg, seat.id);
      } else if (op === 'settings' && req.method === 'POST') {
        if (!isHost) throw new HttpError(403, 'Only the host can change settings');
        if (room.status === 'playing') throw new HttpError(409, 'Settings can be changed between hands');
        room.settings = sanitizeSettings(body.settings, room.settings);
        const m = cleanMode((body as Record<string, unknown>).mode ?? (body.settings as Record<string, unknown> | undefined)?.mode);
        if (m && room.status === 'lobby') { if (m === 'blast') room.mode = 'blast'; else delete room.mode; }
      } else if (op === 'bots' && req.method === 'POST') {
        if (!isHost) throw new HttpError(403, 'Only the host can add bots');
        if (room.status === 'playing') throw new HttpError(409, 'Bots can be added between hands');
        if (body.remove) {
          const id = String(body.remove);
          if (!room.seats.find(s => s.id === id)?.bot) throw new HttpError(400, 'That seat is not a bot');
          room.seats = room.seats.filter(s => s.id !== id);
          room.seats.forEach((s, i) => { s.seat = i; });
        } else {
          if (room.seats.length >= MAX_SEATS) throw new HttpError(409, 'Room is full (10 players)');
          const used = new Set(room.seats.map(s => s.name));
          const name = BOT_NAMES.find(n => !used.has(n)) ?? 'Bot ' + (room.seats.length + 1);
          const ns = await newSeat(name, '', room.seats.length, true);
          room.seats.push(ns.seat);
        }
      } else if (op === 'start' && req.method === 'POST') {
        if (!isHost) throw new HttpError(403, 'Only the host can deal');
        if (room.status === 'playing') throw new HttpError(409, 'Already playing');
        if (room.matchWinner && body.newMatch !== true && room.settings.winMode === 'points') throw new HttpError(409, 'The match is over. Start a new match.');
        if (body.newMatch === true || room.status === 'lobby' || room.matchWinner) { for (const s of [...room.seats, ...room.spectators]) { s.score = 0; } }
        startHand(room);
      } else if (op === 'newmatch' && req.method === 'POST') {
        if (!isHost) throw new HttpError(403, 'Only the host can start a new match');
        for (const s of [...room.seats, ...room.spectators]) { s.score = 0; }
        room.matchWinner = null; room.status = 'lobby'; room.game = null; room.handResult = null;
        seatSpectators(room);
      } else if (op === 'lobby' && req.method === 'POST') {
        if (!isHost) throw new HttpError(403, 'Only the host can return to the lobby');
        if (room.status === 'playing') throw new HttpError(409, 'Finish the hand first');
        room.status = 'lobby'; room.game = null; room.matchWinner = null; seatSpectators(room);
      } else if (op === 'leave' && req.method === 'POST') {
        if (room.spectators.includes(seat)) room.spectators = room.spectators.filter(s => s !== seat);
        else if (room.status !== 'playing') {
          room.seats = room.seats.filter(s => s !== seat);
          room.seats.forEach((s, i) => { s.seat = i; });
          transferHostIfNeeded(room);
        } else {
          // Mid-game leave: convert seat into an active Bot (Sub), transfer host if needed, and immediately kick turn if theirs
          if (convertSeatToBotSub(room, seat, 'left')) {
            const curId = room.game?.players[room.game.current]?.id;
            if (curId === seat.id) await runBots(store, room, 1);
          }
        }
        closeRoomIfEmpty(room);
        room.rev = expectRev + 1;
        room.touched = Date.now();
        if (await store.save(room, expectRev)) return { ok: true, closed: !!room.closed };
        continue;
      } else if (op === 'disconnect' && req.method === 'POST') {
        const now = Date.now();
        const targetId = body.targetSeatId ? String(body.targetSeatId) : seat.id;
        const target = room.seats.find(s => s.id === targetId && !s.bot);
        let converted = false;
        if (target && room.status === 'playing' && room.game && room.game.phase !== 'finished') {
          const isSelf = target.id === seat.id;
          const silentMs = now - (target.seenAt ?? target.joinedAt ?? 0);
          if (isSelf || silentMs >= DISCONNECT_GRACE_MS) {
            if (convertSeatToBotSub(room, target, 'disconnected')) {
              converted = true;
              const curId = room.game.players[room.game.current]?.id;
              if (curId === target.id) await runBots(store, room, 1);
            }
          }
        }
        if (!converted) return snapshot(room, seat);
      } else if (op === 'action' && req.method === 'POST') {
        if (!room.game || room.status !== 'playing') throw new HttpError(409, 'No hand in progress');
        if (seat.spectator || !room.game.players.some(p => p.id === seat!.id)) throw new HttpError(403, 'You are spectating. You will be dealt in next hand.');
        const a = body.action as Action;
        if (!a || typeof a.type !== 'string') throw new HttpError(400, 'Missing action');
        normalizeColorsDeep(a); // older clients send legacy colour ids
        if ('color' in a && a.color !== undefined && !isColor(a.color)) throw new HttpError(400, 'Bad colour');
        const backup = structuredClone(room.game);
        try {
          apply(room.game, seat.id, a);
        } catch (e) {
          room.game = backup;
          // Idempotent simultaneous catch: if another player just caught the target (or the
          // catch window just closed), return the fresh room snapshot instead of a 400 error
          // so the second catcher immediately resyncs without getting a stale UI or error toast.
          if (a.type === 'catch' && e instanceof RuleError && e.message === 'Nothing to catch') {
            return snapshot(room, seat);
          }
          throw e;
        }
        if (room.game.phase === 'finished') { room.status = 'finished'; await recordHand(store, room); }
      } else if (op === 'tick' && req.method === 'POST') {
        // nudge: lets any seated client push bots along (e.g. after a dropped request) and sweep stale players
        sweepStaleHumans(room, seat.id, Date.now());
        await runBots(store, room);
      } else throw new HttpError(404, 'Not found');
      result = (s) => snapshot(room, s);
    }
    room.rev = expectRev + 1;
    room.touched = Date.now();
    if (await store.save(room, expectRev)) return result(seat, extra);
  }
  throw new HttpError(409, 'Room is busy, please try again');
}
