import { isBlast, blastCanPlayPending, afterBlastCardPlayed, chooseDuelTarget, pressLauncher, blastView, BLAST_NAMES, isDuelCard, type GameMode, type BlastState } from './blast.ts';
// Heapstorm rules engine (pure, deterministic given an RNG). Server-authoritative.
export const COLORS = ['teal', 'coral', 'violet', 'amber'] as const;
export type Color = (typeof COLORS)[number];
export type Kind =
  | 'number' | 'skip' | 'reverse' | 'draw2' | 'targetDraw2' | 'draw4' | 'discardAll' | 'universalDump' | 'skipAll'
  | 'wildRevDraw4' | 'wildDraw6' | 'wildDraw10' | 'wildRoulette' | 'colorSwap' | 'handReset' | 'hellNah' | 'aaronCard' | 'rosaCard'
  // Double Down Pack
  | 'reverseDraw8' | 'tenAgain' | 'wildDiscardAll' | 'finalBlow' | 'brink'
  // Friends Pack additions
  | 'garyCard' | 'carlieCard' | 'neilsCard';
export interface Card { id: string; kind: Kind; color: Color | null; value?: number }
export interface PlayerState { id: string; name: string; hand: Card[]; out: boolean; calledLast: boolean }
export type Phase = 'playing' | 'chooseSwap' | 'chooseTargetDraw2' | 'rouletteColor' | 'finished' | 'chooseDuel' | 'duelPress'
  | 'garyFlip'        // Gary Card: the target flips until a wild (colourless) card
  | 'chooseDumpColor' // Wild Pick-a-Colour Dump: pick the colour to dump from your hand
  | 'chooseNextColor' // ...then pick the colour that continues play
  | 'chooseNeilTarget'; // Neil's Card: pick whose hand gets recoloured
export type TokenSide = 'secondWind' | 'overcharge';
export interface TokenState { side: TokenSide | null; used: boolean }
export interface PackEvent {
  id: number;
  kind: 'overcharge' | 'secondWind' | 'finalBlow' | 'brink' | 'reverseDraw8' | 'tenAgain' | 'wildDiscardAll' | 'garyCard' | 'carlieCard' | 'neilsCard';
  playerId: string; playerName: string;
  targetName?: string;
  amount?: number; before?: number; after?: number;
  detail?: string;
}
export interface HandReveal { id: number; playerId: string; playerName: string; cards: Card[]; actionCount: number; big: boolean }
export interface RouletteReveal { id: number; playerId: string; playerName: string; color: Color; cards: Card[]; hit: boolean; ko: boolean }
export interface GameState {
  players: PlayerState[];
  drawPile: Card[];
  discard: Card[];          // last element = top
  setAside: Card[];         // knocked-out hands, back in at next reshuffle
  current: number;          // index into players
  direction: 1 | -1;
  activeColor: Color;
  pendingDraw: number;      // stacked penalty waiting on current player
  pendingMin: number;       // value of last draw card in the stack
  phase: Phase;
  mustPlay: string | null;  // card id drawn that must now be played
  lastCallWindow: string | null; // player id who sits on 1 card and can be caught
  knockouts: { victim: string; by: string | null }[];
  winner: string | null;
  log: string[];
  version: number;
  seed: number;
  rules?: Rules;            // house rules chosen by the host (defaults = standard No Quarter)
  stackBy?: string | null;
  rouletteBy?: string | null;
  rouletteReveal?: RouletteReveal | null;
  deckGen?: number;        // how many fresh decks have been shuffled in
  deterministic?: boolean; // true when an explicit seed was passed (tests); false uses unbiased crypto Fisher-Yates
  mode?: GameMode;          // COD-460: 'blast' = two-button card launcher mode (absent/'classic' = classic)
  blast?: BlastState;       // COD-460: launcher state (blast mode only)
  // ---- Expansion packs ----
  tokens?: Record<string, TokenState>;          // Storm Tokens by player id (Double Down Pack)
  overchargeOffer?: { playerId: string; added: number; presses?: number } | null; // last draw card that may still be doubled
  packEvent?: PackEvent | null;                 // latest pack moment, for centre callouts
  packSeq?: number;
  garyBy?: string | null;                       // who played the Gary Card being resolved
  garyReveal?: RouletteReveal | null;           // flipped cards for the Gary Card callout
  handReveal?: HandReveal | null;               // Wild Final Blow hand reveal
  dumpBy?: string | null;
  neilColor?: Color | null;
  recolorEvent?: { id: number; byId: string; byName: string; targetId: string; targetName: string; color: Color; count: number; cardIds: string[] } | null;
}
export type Action =
  | { type: 'play'; cardId: string; color?: Color; targetId?: string }
  | { type: 'draw' }                     // draw-until-playable, or take a pending stack
  | { type: 'swap'; targetId: string }   // after playing a 7
  | { type: 'targetDraw2'; targetId: string } // after playing Targeted +2
  | { type: 'rouletteColor'; color: Color } // victim names a colour
  | { type: 'callLast' }
  | { type: 'catch'; targetId: string }
  | { type: 'launcher'; button?: 'yellow' | 'red' }   // COD-460 blast mode: press the card launcher
  | { type: 'duelTarget'; targetId: string }           // COD-460 blast mode: pick the Wild Duel opponent
  | { type: 'pickTokenSide'; side: TokenSide }         // Storm Token: choose a side (locks for the hand)
  | { type: 'useToken' }                               // Storm Token, Second Wind side
  | { type: 'overcharge' }                             // Storm Token, Overcharge side
  | { type: 'passOvercharge' }                         // decline the Overcharge offer
  | { type: 'garyFlip' }                               // Gary Card target flips
  | { type: 'dumpColor'; color: Color }                // Wild Pick-a-Colour Dump
  | { type: 'nextColor'; color: Color }                // colour that continues play
  | { type: 'neilTarget'; targetId: string };          // Neil's Card target (may be yourself)

export const MERCY_LIMIT = 25;
export const ROULETTE_DRAW_LIMIT = 20;
/** House rules. stacking: draw cards may be stacked on draw cards. sevenZero: 7 swaps hands, 0 rotates hands. mercy: 25+ cards knocks you out. */
export interface Rules {
  stacking: boolean; sevenZero: boolean; mercy: boolean; hellNah: boolean; aaronCard?: boolean; rosaCard?: boolean;
  // Friends Pack: Targeted +2 is ON unless the host turns it off (missing = on, so old rooms keep the 192-card deck)
  targetDraw2?: boolean; garyCard?: boolean; carlieCard?: boolean; neilsCard?: boolean;
  // Double Down Pack (all off by default)
  stormToken?: boolean; reverseDraw8?: boolean; tenAgain?: boolean; wildDiscardAll?: boolean; finalBlow?: boolean; brink?: boolean;
  // Deck Size (both off by default), applied after the active deck is built
  doubleWilds?: boolean; doubleColourCards?: boolean;
}
export const DEFAULT_RULES: Rules = {
  stacking: true, sevenZero: true, mercy: true, hellNah: false, aaronCard: false, rosaCard: false,
  targetDraw2: true, garyCard: false, carlieCard: false, neilsCard: false,
  stormToken: false, reverseDraw8: false, tenAgain: false, wildDiscardAll: false, finalBlow: false, brink: false,
};
export const PACK_CARDS = {
  doubleDown: ['stormToken', 'reverseDraw8', 'tenAgain', 'wildDiscardAll', 'finalBlow', 'brink'],
  friends: ['hellNah', 'aaronCard', 'rosaCard', 'targetDraw2', 'garyCard', 'carlieCard', 'neilsCard'],
} as const;
export const rulesOf = (s: GameState): Rules => ({ ...DEFAULT_RULES, ...(s.rules ?? {}) });
export const DRAW_VALUE: Partial<Record<Kind, number>> = { draw2: 2, targetDraw2: 2, draw4: 4, wildRevDraw4: 4, rosaCard: 10, wildDraw6: 6, wildDraw10: 10, reverseDraw8: 8 };
export const BRINK_HAND = 24;
export const FINAL_BLOW_BIG = 7;
export const isWild = (c: Card) => c.color === null;
export const isAction = (c: Card) => c.kind !== 'number';
export const drawValue = (c: Card) => DRAW_VALUE[c.kind] ?? 0;
export function cardPoints(c: Card): number {
  if (c.kind === 'number') return c.value ?? 0;
  return isWild(c) ? 50 : 20;
}

// 184 cards: 168-card base (per colour 0-9 x2 = 80; Skip, Reverse, Draw 2, Discard All x3 = 48; Draw 4, Skip Everyone x2 = 16;
// wilds: Wild Reverse Draw 4 x8, Wild Colour Roulette x8, Wild Draw 6 x4, Wild Draw 10 x4 = 24)
// plus Heapstorm specials: Match-Wide Dump x8 (2/colour), Color Swap x4 (wild), Storm Reset x4 (wild).
// gen > 0 tags ids of a freshly shuffled-in deck so card ids stay unique across decks (React keys never collide).
export function buildDeck(gen = 0, rules?: Partial<Rules>): Card[] {
  const deck: Card[] = [];
  let n = 0;
  const pre = gen > 0 ? 'd' + gen + '_' : '';
  const add = (kind: Kind, color: Color | null, value?: number) => deck.push({ id: pre + 'c' + (n++), kind, color, ...(value !== undefined ? { value } : {}) });
  for (const color of COLORS) {
    for (let v = 0; v <= 9; v++) { add('number', color, v); add('number', color, v); }
    for (const k of ['skip', 'reverse', 'draw2', 'discardAll'] as Kind[]) for (let i = 0; i < 3; i++) add(k, color);
    for (const k of ['draw4', 'skipAll', 'universalDump'] as Kind[]) for (let i = 0; i < 2; i++) add(k, color);
    if (rules?.targetDraw2 !== false) for (let i = 0; i < 2; i++) add('targetDraw2', color);
    if (rules?.tenAgain) for (let i = 0; i < 2; i++) add('tenAgain', color, 10);
  }
  for (let i = 0; i < 8; i++) { add('wildRevDraw4', null); add('wildRoulette', null); }
  for (let i = 0; i < 4; i++) { add('wildDraw6', null); add('wildDraw10', null); add('colorSwap', null); add('handReset', null); }
  if (rules?.hellNah) for (let i = 0; i < 3; i++) add('hellNah', null);
  if (rules?.aaronCard) for (let i = 0; i < 3; i++) add('aaronCard', null);
  if (rules?.rosaCard) add('rosaCard', null);
  if (rules?.garyCard) for (let i = 0; i < 4; i++) add('garyCard', null);
  if (rules?.carlieCard) for (let i = 0; i < 2; i++) add('carlieCard', null);
  if (rules?.neilsCard) for (let i = 0; i < 3; i++) add('neilsCard', null);
  if (rules?.reverseDraw8) for (let i = 0; i < 4; i++) add('reverseDraw8', null);
  if (rules?.wildDiscardAll) for (let i = 0; i < 8; i++) add('wildDiscardAll', null);
  if (rules?.finalBlow) for (let i = 0; i < 2; i++) add('finalBlow', null);
  if (rules?.brink) for (let i = 0; i < 2; i++) add('brink', null);
  if (rules?.doubleWilds === true || rules?.doubleColourCards === true) {
    const original = deck.slice();
    for (const c of original) {
      if (c.color === null ? rules?.doubleWilds === true : rules?.doubleColourCards === true) add(c.kind, c.color, c.value);
    }
  }
  return deck;
}

export function rng(state: { seed: number }): number { // mulberry32
  let t = (state.seed = (state.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function cryptoRandomInt(max: number): number {
  if (max <= 1) return 0;
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max;
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}
function cryptoSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] & 0x7fffffff) || 1;
}
export function shuffle<T>(arr: T[], s: { seed: number; deterministic?: boolean }): T[] {
  const useCrypto = s.deterministic === false && typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function';
  for (let i = arr.length - 1; i > 0; i--) {
    const j = useCrypto ? cryptoRandomInt(i + 1) : Math.floor(rng(s) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class RuleError extends Error {}

export function newGame(players: { id: string; name: string }[], seed?: number, deck?: Card[], rules?: Partial<Rules>, mode?: GameMode): GameState {
  if (players.length < 2 || players.length > 10) throw new RuleError('Need 2-10 players');
  const s: GameState = {
    players: players.map(p => ({ id: p.id, name: p.name, hand: [], out: false, calledLast: false })),
    drawPile: [], discard: [], setAside: [], current: 0, direction: 1, activeColor: 'teal',
    pendingDraw: 0, pendingMin: 0, phase: 'playing', mustPlay: null, lastCallWindow: null,
    knockouts: [], winner: null, log: [], version: 0, seed: seed !== undefined ? seed : cryptoSeed(),
    deterministic: seed !== undefined,
    rules: { ...DEFAULT_RULES, ...(rules ?? {}) },
  };
  if (mode === 'blast') { s.mode = 'blast'; s.blast = { pendingButton: null, redLeft: 0, duel: null, seq: 0, lastBlast: null }; }
  s.drawPile = deck ? [...deck] : shuffle(buildDeck(0, s.rules), s);
  for (let r = 0; r < 7; r++) for (const p of s.players) p.hand.push(s.drawPile.pop()!);
  // flip; an action card (incl. any wild) is ignored and buried, then flip again
  let top = s.drawPile.pop()!;
  while (isAction(top)) { s.drawPile.unshift(top); top = s.drawPile.pop()!; }
  s.discard.push(top);
  s.activeColor = top.color!;
  s.log.push('First card: ' + describe(top));
  if (s.rules?.stormToken) {
    s.tokens = {};
    for (const p of s.players) s.tokens[p.id] = { side: null, used: false };
    s.log.push('Storm Tokens are in play: each player has one token for this hand');
  }
  return s;
}

export function packEvent(s: GameState, e: Omit<PackEvent, 'id'>) {
  s.packSeq = (s.packSeq ?? 0) + 1;
  s.packEvent = { id: s.packSeq, ...e };
}
export const tokenOf = (s: GameState, id: string): TokenState | null => (s.rules?.stormToken && s.tokens ? s.tokens[id] ?? null : null);
/** Can this player still Overcharge the draw card they just played? */
export function canOvercharge(s: GameState, id: string): boolean {
  const t = tokenOf(s, id);
  if (!t || t.used || t.side === 'secondWind') return false;
  // only while the stack it was offered on is still waiting (a taken or cancelled stack cannot be doubled)
  return !!s.overchargeOffer && s.overchargeOffer.playerId === id && s.phase !== 'finished' && s.pendingDraw > 0;
}
/** Can this player use Second Wind right now? */
export function canSecondWind(s: GameState, id: string): boolean {
  const t = tokenOf(s, id);
  if (!t || t.used || t.side === 'overcharge') return false;
  const me = s.players.find(p => p.id === id);
  if (!me || me.out || s.players[s.current]?.id !== id) return false;
  if (s.mustPlay) return false;
  return s.phase === 'playing' || s.phase === 'rouletteColor' || s.phase === 'garyFlip' || (s.phase === 'duelPress' && isBlast(s));
}

export function describe(c: Card): string {
  const names: Record<Kind, string> = { number: '', skip: 'Skip', reverse: 'Reverse', draw2: 'Draw 2', targetDraw2: 'Target Draw 2', draw4: 'Draw 4', discardAll: 'Discard All', universalDump: 'Match-Wide Dump', skipAll: 'Skip Everyone', wildRevDraw4: 'Wild Reverse Draw 4', wildDraw6: 'Wild Draw 6', wildDraw10: 'Wild Draw 10', wildRoulette: 'Wild Colour Roulette', colorSwap: 'Color Swap', handReset: 'Storm Reset', hellNah: 'Tristen\'s Card', aaronCard: "Aaron's Card", rosaCard: "Rosa Yerk's Card", reverseDraw8: 'Wild Reverse +8', tenAgain: '10 Again', wildDiscardAll: 'Wild Pick-a-Colour Dump', finalBlow: 'Wild Final Blow', brink: 'Wild Brink', garyCard: "Gary Card", carlieCard: 'Carlie Card', neilsCard: "Neil's Card" };
  if (c.kind === 'number') return c.color + ' ' + c.value;
  return (c.color ? c.color + ' ' : '') + names[c.kind];
}

export function describeFor(s: GameState, c: Card): string {
  if (isBlast(s) && BLAST_NAMES[c.kind]) return (c.color ? c.color + ' ' : '') + BLAST_NAMES[c.kind];
  return describe(c);
}

const isOver = (s: GameState) => s.phase === 'finished';
export const activePlayers = (s: GameState) => s.players.filter(p => !p.out);
export const top = (s: GameState) => s.discard[s.discard.length - 1];

export function nextIndex(s: GameState, from: number, steps = 1): number {
  let i = from;
  for (let k = 0; k < steps; k++) {
    let guard = 0;
    do { i = (i + s.direction + s.players.length) % s.players.length; } while (s.players[i].out && ++guard <= s.players.length);
  }
  return i;
}

export function canPlay(s: GameState, c: Card): boolean {
  if (c.kind === 'rosaCard' && !rulesOf(s).rosaCard) return false;
  if (c.kind === 'aaronCard') return !!rulesOf(s).aaronCard && s.phase === 'playing' && s.pendingDraw > 0;
  if (c.kind === 'hellNah') return s.pendingDraw > 0 || (rulesOf(s).hellNah && (s.phase === 'rouletteColor' || s.phase === 'garyFlip' || (isBlast(s) && s.phase === 'duelPress')));
  if (c.kind === 'targetDraw2' && rulesOf(s).targetDraw2 === false) return false;
  if (s.phase === 'garyFlip' || s.phase === 'chooseDumpColor' || s.phase === 'chooseNextColor') return false;
  if (s.pendingDraw > 0 && isBlast(s)) return blastCanPlayPending(s, c);
  if (s.pendingDraw > 0) {
    if (!rulesOf(s).stacking) return false;
    if (drawValue(c) > 0 && drawValue(c) >= s.pendingMin) return true;
    return c.kind === 'reverse' && c.color === s.activeColor;
  }
  if (isWild(c)) return true;
  const t = top(s);
  if (c.color === s.activeColor) return true;
  if (c.kind === 'number' || c.kind === 'tenAgain') return (t.kind === 'number' || t.kind === 'tenAgain') && t.value === c.value;
  return c.kind === t.kind;
}

function refill(s: GameState): boolean {
  if (s.drawPile.length > 0) return true;
  // Draw pile is empty: shuffle in a brand-new full deck (the discard pile is never recycled).
  const gen = (s.deckGen ?? 0) + 1;
  s.deckGen = gen;
  s.drawPile = shuffle(buildDeck(gen, s.rules), s);
  s.log.push('Fresh deck shuffled in!');
  return s.drawPile.length > 0;
}
function drawOne(s: GameState, p: PlayerState): Card | null {
  if (!refill(s)) return null;
  const c = s.drawPile.pop()!;
  p.hand.push(c);
  if (p.hand.length > 1) p.calledLast = false;
  return c;
}
/** returns true if the player got knocked out */
function mercyCheck(s: GameState, p: PlayerState, by: string | null): boolean {
  if (p.out || p.hand.length < MERCY_LIMIT || !rulesOf(s).mercy) return false;
  p.out = true;
  s.setAside.push(...p.hand); p.hand = [];
  s.knockouts.push({ victim: p.id, by });
  s.log.push(p.name + ' hit ' + MERCY_LIMIT + ' cards and is KNOCKED OUT');
  if (s.lastCallWindow === p.id) s.lastCallWindow = null;
  const alive = activePlayers(s);
  if (alive.length === 1) finish(s, alive[0].id, 'last one standing');
  return true;
}
function finish(s: GameState, winnerId: string, why: string) {
  s.winner = winnerId; s.phase = 'finished'; s.pendingDraw = 0; s.pendingMin = 0; s.mustPlay = null;
  s.log.push(pname(s, winnerId) + ' wins (' + why + ')');
}
const pname = (s: GameState, id: string) => s.players.find(p => p.id === id)?.name ?? '?';
const idxOf = (s: GameState, id: string) => s.players.findIndex(p => p.id === id);

/** points the winner scores for this hand: cards left in surviving opponents' hands + 250 per knockout */
export function handScore(s: GameState): number {
  if (!s.winner) return 0;
  let pts = 0;
  for (const p of s.players) if (p.id !== s.winner && !p.out) for (const c of p.hand) pts += cardPoints(c);
  return pts + 250 * s.knockouts.length;
}

export function apply(s: GameState, playerId: string, a: Action): GameState {
  if (s.phase === 'finished') throw new RuleError('Hand is over');
  const me = s.players.find(p => p.id === playerId);
  if (!me) throw new RuleError('Not in this game');
  // out-of-turn actions
  if (a.type === 'callLast') {
    if (me.out || me.hand.length > 2) throw new RuleError('You can only call with 1 or 2 cards');
    me.calledLast = true; s.log.push(me.name + ' calls STORM!');
    if (s.lastCallWindow === me.id) s.lastCallWindow = null;
    s.version++; return s;
  }
  if (a.type === 'catch') {
    const t = s.players.find(p => p.id === a.targetId);
    if (!t || t.id === me.id) throw new RuleError('Bad target');
    if (s.lastCallWindow !== t.id || t.hand.length !== 1 || t.calledLast) throw new RuleError('Nothing to catch');
    s.lastCallWindow = null;
    for (let i = 0; i < 2; i++) drawOne(s, t);
    s.log.push(me.name + ' caught ' + t.name + ' without a STORM! call: +2');
    mercyCheck(s, t, me.id);
    if (!isOver(s) && s.players[s.current]?.out) s.current = nextIndex(s, s.current);
    s.version++; return s;
  }
  // ---- Storm Token: side choice and Overcharge can happen outside the normal turn ----
  if (a.type === 'pickTokenSide') {
    const t = tokenOf(s, me.id);
    if (!t) throw new RuleError('Storm Tokens are not in play');
    if (t.used) throw new RuleError('Your Storm Token is already used');
    if (a.side !== 'secondWind' && a.side !== 'overcharge') throw new RuleError('Pick a token side');
    if (t.side && t.side !== a.side) throw new RuleError('Your token side is locked for this hand');
    t.side = a.side;
    if (a.side === 'secondWind' && s.overchargeOffer?.playerId === me.id) s.overchargeOffer = null;
    s.version++; return s;
  }
  if (a.type === 'overcharge') {
    if (!canOvercharge(s, me.id)) throw new RuleError('Overcharge is not available now');
    doOvercharge(s, me);
    s.version++; return s;
  }
  if (a.type === 'passOvercharge') {
    if (!s.overchargeOffer || s.overchargeOffer.playerId !== me.id) throw new RuleError('Nothing to pass');
    s.overchargeOffer = null;
    s.version++; return s;
  }
  if (a.type === 'useToken') {
    if (s.players[s.current]?.id !== me.id) throw new RuleError('Not your turn');
    if (!canSecondWind(s, me.id)) throw new RuleError('Second Wind is not available now');
    doSecondWind(s, me);
    s.version++; return s;
  }
  const cur = s.players[s.current];
  if (cur.id !== playerId) throw new RuleError('Not your turn');
  // Overcharge is only open right after the draw card: the next turn action closes it. That includes the
  // player who made the offer when the stack bounced straight back to them (2-player Reverse draw cards);
  // otherwise they could double a stack they already took and drop a phantom stack on the next player.
  // The one exception is picking the Target +2 victim, which finishes playing that same card.
  if (s.overchargeOffer && (s.overchargeOffer.playerId !== me.id || s.phase !== 'chooseTargetDraw2')) s.overchargeOffer = null;
  // any turn action by the next player closes the catch window
  if (s.lastCallWindow && s.lastCallWindow !== me.id) s.lastCallWindow = null;

  if (isBlast(s) && s.phase === 'chooseDuel') {
    if (a.type !== 'duelTarget') throw new RuleError('Pick an opponent to duel');
    chooseDuelTarget(s, me, a.targetId);
    s.version++; return s;
  }
  if (isBlast(s) && s.phase === 'duelPress') {
    if (a.type === 'play') {
      const hi = me.hand.findIndex(c => c.id === a.cardId);
      if (hi >= 0 && me.hand[hi].kind === 'hellNah') {
        if (!rulesOf(s).hellNah) throw new RuleError('Tristen\'s Card is disabled for this match');
        const hn = me.hand.splice(hi, 1)[0];
        s.discard.push(hn); s.mustPlay = null;
        s.phase = 'playing'; if (s.blast) s.blast.duel = null;
        s.log.push(me.name + ' played Tristen\'s Card! Negated the Wild Duel and loses their turn!');
        if (me.hand.length === 1) s.lastCallWindow = me.calledLast ? null : me.id;
        if (me.hand.length === 0) { finish(s, me.id, 'emptied their hand'); s.version++; return s; }
        s.current = nextIndex(s, s.current);
        s.version++; return s;
      }
    }
    if (a.type !== 'launcher' && a.type !== 'draw') throw new RuleError('Press the Red Overdrive button');
    pressLauncher(s, me, a.type === 'launcher' ? a.button : 'red');
    return s;
  }
  if (isBlast(s) && (a.type === 'launcher' || (a.type === 'draw' && s.phase === 'playing'))) {
    // In blast mode the draw pile button / Draw action presses the Yellow launcher (or the forced button).
    if (s.lastCallWindow && s.lastCallWindow !== me.id) s.lastCallWindow = null;
    pressLauncher(s, me, a.type === 'launcher' ? a.button : undefined);
    return s;
  }
  if (a.type === 'launcher' || a.type === 'duelTarget') throw new RuleError('The card launcher is only used in Blast Mode');

  if (s.phase === 'garyFlip') {
    if (a.type === 'play') {
      const hi = me.hand.findIndex(c => c.id === a.cardId);
      if (hi >= 0 && me.hand[hi].kind === 'hellNah') {
        if (!rulesOf(s).hellNah) throw new RuleError('Tristen\'s Card is disabled for this match');
        const hn = me.hand.splice(hi, 1)[0];
        s.discard.push(hn); s.mustPlay = null;
        s.phase = 'playing'; s.garyBy = null;
        s.log.push(me.name + ' played Tristen\'s Card! Rejected the Gary Card and loses their turn!');
        loseTurnAfter(s, me);
        s.version++; return s;
      }
    }
    if (a.type !== 'garyFlip' && a.type !== 'draw') throw new RuleError('Flip cards for the Gary Card');
    resolveGaryFlip(s, me);
    s.version++; return s;
  }
  if (s.phase === 'chooseDumpColor') {
    if (a.type !== 'dumpColor' || !COLORS.includes(a.color)) throw new RuleError('Pick a colour to dump');
    const col = a.color;
    const same = me.hand.filter(c => c.color === col);
    me.hand = me.hand.filter(c => c.color !== col);
    s.discard.splice(Math.max(0, s.discard.length - 1), 0, ...same);
    s.log.push(me.name + ' dumped ' + same.length + ' ' + ({ coral: 'red', teal: 'blue', violet: 'green', amber: 'yellow' } as Record<string, string>)[col] + ' card(s)');
    packEvent(s, { kind: 'wildDiscardAll', playerId: me.id, playerName: me.name, amount: same.length, detail: col });
    if (me.hand.length === 0) { finish(s, me.id, 'emptied their hand'); s.version++; return s; }
    if (me.hand.length === 1) s.lastCallWindow = me.calledLast ? null : me.id;
    else s.lastCallWindow = null;
    s.phase = 'chooseNextColor';
    s.version++; return s;
  }
  if (s.phase === 'chooseNextColor') {
    if (a.type !== 'nextColor' || !COLORS.includes(a.color)) throw new RuleError('Pick the colour that continues play');
    s.activeColor = a.color;
    s.phase = 'playing';
    s.current = nextIndex(s, s.current);
    s.version++; return s;
  }

  if (s.phase === 'chooseNeilTarget') {
    if (a.type !== 'neilTarget') throw new RuleError("Pick a player for Neil's Card");
    const t = s.players.find(p => p.id === a.targetId);
    if (!t || t.out) throw new RuleError('Bad target');
    s.phase = 'playing';
    applyNeil(s, me, t);
    s.current = nextIndex(s, s.current);
    s.version++; return s;
  }

  if (s.phase === 'chooseSwap') {
    if (a.type !== 'swap') throw new RuleError('Choose a player to swap hands with');
    const t = s.players.find(p => p.id === a.targetId);
    if (!t || t.out || t.id === me.id) throw new RuleError('Bad swap target');
    [me.hand, t.hand] = [t.hand, me.hand];
    me.calledLast = false; t.calledLast = false;
    s.log.push(me.name + ' swapped hands with ' + t.name);
    s.phase = 'playing';
    afterHandChange(s);
    if (!isOver(s)) s.current = nextIndex(s, s.current);
    s.version++; return s;
  }
  if (s.phase === 'chooseTargetDraw2') {
    if (a.type !== 'targetDraw2') throw new RuleError('Choose a player for Target +2');
    const t = s.players.find(p => p.id === a.targetId);
    if (!t || t.out || t.id === me.id) throw new RuleError('Bad target');
    s.phase = 'playing';
    s.current = s.players.indexOf(t);
    if (s.overchargeOffer && s.overchargeOffer.playerId === me.id && s.discard.length) {
      const last = s.discard[s.discard.length - 1];
      if (last.kind === 'targetDraw2') offerOvercharge(s, me, last, 2);
    }
    s.log.push(me.name + ' targeted ' + t.name + ' with +' + s.pendingDraw + '!');
    s.version++; return s;
  }
  if (s.phase === 'rouletteColor') {
    if (a.type === 'play') {
      const hi = me.hand.findIndex(c => c.id === a.cardId);
      if (hi >= 0 && me.hand[hi].kind === 'hellNah') {
        if (!rulesOf(s).hellNah) throw new RuleError('Tristen\'s Card is disabled for this match');
        const hn = me.hand.splice(hi, 1)[0];
        s.discard.push(hn); s.mustPlay = null;
        s.phase = 'playing'; s.rouletteBy = null; s.rouletteReveal = null;
        s.log.push(me.name + ' played Tristen\'s Card! Negated the Colour Roulette and loses their turn!');
        if (me.hand.length === 1) s.lastCallWindow = me.calledLast ? null : me.id;
        if (me.hand.length === 0) { finish(s, me.id, 'emptied their hand'); s.version++; return s; }
        s.current = nextIndex(s, s.current);
        s.version++; return s;
      }
    }
    if (a.type !== 'rouletteColor') throw new RuleError('Name a colour for the roulette');
    s.activeColor = a.color;
    const flippedCards: Card[] = [];
    let hit = false;
    for (;;) {
      const c = drawOne(s, me);
      if (!c) break;
      flippedCards.push(c);
      if (c.color === a.color) { hit = true; break; }
      if (flippedCards.length >= ROULETTE_DRAW_LIMIT || me.hand.length >= MERCY_LIMIT) break;
    }
    s.log.push(me.name + ' named ' + a.color + ' and flipped ' + flippedCards.length + ' card(s)');
    s.phase = 'playing';
    const out = mercyCheck(s, me, rouletteBy(s));
    s.rouletteReveal = { id: s.version + 1, playerId: me.id, playerName: me.name, color: a.color, cards: flippedCards, hit, ko: out };
    if (!isOver(s)) s.current = nextIndex(s, s.current);
    s.version++; return s;
  }

  if (a.type === 'draw') {
    if (s.mustPlay) throw new RuleError('You must play the card you drew');
    if (s.pendingDraw > 0) {
      const n = s.pendingDraw; const by = s.stackBy ?? null;
      for (let i = 0; i < n; i++) if (!drawOne(s, me)) break;
      s.log.push(me.name + ' takes the stack: +' + n);
      s.pendingDraw = 0; s.pendingMin = 0; s.stackBy = null;
      mercyCheck(s, me, by);
      if (!isOver(s)) s.current = nextIndex(s, s.current);
      s.version++; return s;
    }
    let drawn = 0; let found: Card | null = null;
    for (;;) {
      const c = drawOne(s, me);
      if (!c) break;
      drawn++;
      if (canPlay(s, c)) { found = c; break; }
      if (me.hand.length >= MERCY_LIMIT) break;
    }
    s.log.push(me.name + ' drew ' + drawn + ' card(s)');
    if (mercyCheck(s, me, null)) { if (!isOver(s)) s.current = nextIndex(s, s.current); }
    else if (found) s.mustPlay = found.id;
    else s.current = nextIndex(s, s.current); // deck exhausted
    s.version++; return s;
  }

  if (a.type !== 'play') throw new RuleError('Unexpected action');
  const ci = me.hand.findIndex(c => c.id === a.cardId);
  if (ci < 0) throw new RuleError('Card not in hand');
  if (s.mustPlay && s.mustPlay !== a.cardId) throw new RuleError('You must play the card you drew');
  const card = me.hand[ci];
  if (!canPlay(s, card)) throw new RuleError('That card cannot be played now');
  if (isWild(card) && card.kind !== 'wildRoulette' && card.kind !== 'hellNah' && card.kind !== 'aaronCard' && card.kind !== 'wildDiscardAll' && !a.color) throw new RuleError('Pick a colour');
  if (card.kind === 'neilsCard' && a.targetId) {
    const nt = s.players.find(p => p.id === a.targetId);
    if (!nt || nt.out) throw new RuleError('Bad target');
  }
  if ((card.kind === 'targetDraw2' || card.kind === 'aaronCard') && a.targetId) {
    const tt = s.players.find(p => p.id === a.targetId);
    if (!tt || tt.out || tt.id === me.id) throw new RuleError('Bad target');
  }
  if (isBlast(s) && isDuelCard(card) && s.pendingDraw > 0) throw new RuleError('Wild Duel cannot be stacked on a blast');
  if (isBlast(s) && isDuelCard(card) && a.targetId) {
    const dt = s.players.find(p => p.id === a.targetId);
    if (!dt || dt.out || dt.id === me.id) throw new RuleError('Pick another player to duel');
  }
  me.hand.splice(ci, 1);
  s.discard.push(card);
  s.mustPlay = null;
  s.log.push(me.name + ' played ' + describeFor(s, card));
  if (card.color) s.activeColor = card.color; else if (a.color && card.kind !== 'aaronCard') s.activeColor = a.color;

  if (card.kind === 'discardAll') {
    const same = me.hand.filter(c => c.color === card.color);
    me.hand = me.hand.filter(c => c.color !== card.color);
    s.discard.splice(s.discard.length - 1, 0, ...same); // extra cards go under the Discard All
    if (same.length) s.log.push(me.name + ' discarded ' + same.length + ' more ' + card.color + ' card(s)');
  }
  if (card.kind === 'universalDump' && card.color) {
    // Universal Dump: EVERY player (including the one who played it) drops every card of this colour.
    const col = card.color;
    const dumped: Card[] = [];
    const emptied: string[] = [];
    for (const p of s.players) {
      if (p.out) continue;
      const same = p.hand.filter(c => c.color === col);
      if (!same.length) continue;
      p.hand = p.hand.filter(c => c.color !== col);
      dumped.push(...same);
      if (p.hand.length === 0) emptied.push(p.id);
      else if (p.hand.length > 1) p.calledLast = false;
    }
    s.discard.splice(s.discard.length - 1, 0, ...dumped); // dumped cards go under the Universal Dump
    s.log.push('MATCH-WIDE DUMP! Everyone drops ' + col + '! (' + dumped.length + ' card' + (dumped.length === 1 ? '' : 's') + ')');
    if (emptied.length) {
      let win: string | null = emptied.includes(me.id) ? me.id : null;
      if (!win) {
        let i = s.current;
        for (let k = 0; k < s.players.length && !win; k++) { i = nextIndex(s, i); if (emptied.includes(s.players[i].id)) win = s.players[i].id; }
      }
      if (win) { finish(s, win, 'Match-Wide Dump emptied their hand'); s.version++; return s; }
    }
  }
  if (card.kind === 'colorSwap') {
    // Color Swap: every coloured (non-Wild) card in EVERY hand keeps its rank/kind/value but gets a random colour
    // from the engine's seeded RNG (reproducible). Wild cards are untouched.
    let scrambled = 0;
    for (const p of s.players) {
      if (p.out) continue;
      for (const c of p.hand) {
        if (c.color === null) continue;
        c.color = COLORS[Math.floor(rng(s) * COLORS.length)];
        scrambled++;
      }
    }
    s.log.push('COLOR SWAP! All hands scrambled! (' + scrambled + ' card' + (scrambled === 1 ? '' : 's') + ')');
  }
  if (card.kind === 'handReset') {
    // Storm Reset: discard the rest of your hand underneath Storm Reset and draw 7 new cards.
    const dropped = me.hand.splice(0);
    if (dropped.length) s.discard.splice(s.discard.length - 1, 0, ...dropped);
    me.calledLast = false;
    let drew = 0;
    for (let i = 0; i < 7; i++) if (drawOne(s, me)) drew++;
    s.log.push(me.name + ' triggered STORM RESET! Discarded ' + dropped.length + ' and drew ' + drew);
  }
  if (me.hand.length === 1) s.lastCallWindow = me.calledLast ? null : me.id;
  if (me.hand.length === 0) { finish(s, me.id, 'emptied their hand'); s.version++; return s; }

  if (card.kind === 'carlieCard') {
    // Carlie Card: drop the rest of your hand, draw exactly 1, and STORM! is called for you.
    const dropped = me.hand.splice(0);
    if (dropped.length) s.discard.splice(s.discard.length - 1, 0, ...dropped);
    const got = drawOne(s, me);
    me.calledLast = true;
    if (s.lastCallWindow === me.id) s.lastCallWindow = null;
    s.log.push(me.name + ' played Carlie Card! Dropped ' + dropped.length + ' card(s), drew ' + (got ? 1 : 0) + ' and called STORM!');
    packEvent(s, { kind: 'carlieCard', playerId: me.id, playerName: me.name, amount: dropped.length });
    mercyCheck(s, me, null);
    if (!isOver(s)) s.current = nextIndex(s, s.current);
    s.version++; return s;
  }

  const nActive = activePlayers(s).length;
  const dv = drawValue(card);
  switch (card.kind) {
    case 'number':
      if (card.value === 7 && rulesOf(s).sevenZero) {
        s.phase = 'chooseSwap'; s.version++; return s; // same player picks a target next
      }
      if (card.value === 0 && rulesOf(s).sevenZero) rotateHands(s);
      s.current = nextIndex(s, s.current);
      break;
    case 'skip': s.current = nextIndex(s, s.current, 2); break;
    case 'skipAll': /* everyone else skipped: same player again */ break;
    case 'reverse':
      s.direction = (s.direction * -1) as 1 | -1;
      if (s.pendingDraw > 0) {
        // bounce the active draw stack back to the previous player (including in 2-player play)
        s.stackBy = me.id;
        s.current = nextIndex(s, s.current);
        s.log.push(me.name + ' reversed the +' + s.pendingDraw + ' stack back!');
      } else if (nActive > 2) {
        s.current = nextIndex(s, s.current); // with 2 players it acts as a skip
      }
      break;
    case 'wildRoulette':
      if (isBlast(s)) { afterBlastCardPlayed(s, me, card, a.targetId); break; }
      s.current = nextIndex(s, s.current); s.phase = 'rouletteColor'; s.rouletteBy = me.id;
      break;
    case 'neilsCard': {
      const col = a.color ?? s.activeColor;
      s.activeColor = col;
      s.neilColor = col;
      const t = a.targetId ? s.players.find(p => p.id === a.targetId && !p.out) : undefined;
      if (t) { applyNeil(s, me, t); s.current = nextIndex(s, s.current); break; }
      s.phase = 'chooseNeilTarget';
      s.version++; return s;
    }
    case 'garyCard':
      if (isBlast(s)) { afterBlastCardPlayed(s, me, card, a.targetId); break; }
      s.current = nextIndex(s, s.current); s.phase = 'garyFlip'; s.garyBy = me.id;
      s.log.push(pname(s, s.players[s.current].id) + ' must flip until a wild card!');
      break;
    case 'tenAgain':
      packEvent(s, { kind: 'tenAgain', playerId: me.id, playerName: me.name });
      s.log.push(me.name + ' plays again!');
      break; // same player goes again
    case 'wildDiscardAll':
      s.phase = 'chooseDumpColor'; s.dumpBy = me.id;
      s.version++; return s;
    case 'finalBlow': {
      const acts = me.hand.filter(c => isAction(c));
      const big = acts.length >= FINAL_BLOW_BIG;
      s.handReveal = { id: s.version + 1, playerId: me.id, playerName: me.name, cards: me.hand.map(c => ({ ...c })), actionCount: acts.length, big };
      const nxt = s.players[nextIndex(s, s.current)];
      if (big) {
        for (let i = 0; i < MERCY_LIMIT; i++) if (!drawOne(s, nxt)) break;
        for (const p of s.players) if (!p.out && p.id !== me.id && p.id !== nxt.id) for (let i = 0; i < 5; i++) if (!drawOne(s, p)) break;
        s.log.push('FINAL BLOW! ' + me.name + ' revealed ' + acts.length + ' action/wild cards: ' + nxt.name + ' draws ' + MERCY_LIMIT + ', everyone else draws 5');
      } else {
        for (let i = 0; i < acts.length; i++) if (!drawOne(s, nxt)) break;
        s.log.push('FINAL BLOW! ' + me.name + ' revealed ' + acts.length + ' action/wild cards: ' + nxt.name + ' draws ' + acts.length);
      }
      packEvent(s, { kind: 'finalBlow', playerId: me.id, playerName: me.name, targetName: nxt.name, amount: big ? MERCY_LIMIT : acts.length, detail: big ? 'big' : undefined });
      mercyCheck(s, nxt, me.id);
      for (const p of s.players) if (p.id !== nxt.id && p.id !== me.id) mercyCheck(s, p, me.id);
      if (!isOver(s)) s.current = nextIndex(s, s.current);
      if (!isOver(s) && s.players[s.current]?.out) s.current = nextIndex(s, s.current);
      break;
    }
    case 'brink': {
      let drawn = 0;
      let i = s.current;
      for (let k = 0; k < s.players.length; k++) {
        const p = s.players[i];
        if (!p.out) while (p.hand.length < BRINK_HAND) { if (!drawOne(s, p)) break; drawn++; }
        i = (i + s.direction + s.players.length) % s.players.length;
      }
      s.log.push('WILD BRINK! Everyone draws up to ' + BRINK_HAND + ' cards (' + drawn + ' drawn)');
      packEvent(s, { kind: 'brink', playerId: me.id, playerName: me.name, amount: drawn });
      for (const p of s.players) if (p.hand.length === 1) p.calledLast = false;
      s.current = nextIndex(s, s.current);
      break;
    }
    case 'discardAll':
    case 'universalDump':
    case 'colorSwap':
    case 'handReset':
      s.current = nextIndex(s, s.current);
      break;
    case 'hellNah': {
      const negated = s.pendingDraw;
      s.pendingDraw = 0; s.pendingMin = 0; s.stackBy = null;
      if (isBlast(s) && s.blast) { s.blast.pendingButton = null; s.blast.redLeft = 0; s.blast.duel = null; }
      s.log.push(me.name + ' played Tristen\'s Card! Negated +' + negated + ' and loses their turn!');
      s.current = nextIndex(s, s.current);
      break;
    }
    case 'aaronCard': {
      const before = s.pendingDraw;
      s.pendingDraw *= 2;
      s.stackBy = me.id;
      if (isBlast(s) && s.blast && s.blast.pendingButton === 'red') s.blast.redLeft *= 2;
      s.log.push(me.name + " played Aaron's Card! Doubled +" + before + " to +" + s.pendingDraw + "!");
      const opps = s.players.filter(p => !p.out && p.id !== me.id);
      const t = opps.length === 1 ? opps[0] : a.targetId ? opps.find(p => p.id === a.targetId) : undefined;
      if (t) {
        s.current = s.players.indexOf(t);
        s.log.push(me.name + ' targeted ' + t.name + ' with +' + s.pendingDraw + '!');
      } else {
        s.phase = 'chooseTargetDraw2';
        s.version++; return s;
      }
      break;
    }
    case 'targetDraw2': {
      if (isBlast(s)) {
        const b = s.blast ?? (s.blast = { pendingButton: null, redLeft: 0, duel: null, seq: 0, lastBlast: null });
        b.pendingButton = 'yellow'; b.redLeft = 0;
      }
      s.pendingDraw += 2; s.pendingMin = 2; s.stackBy = me.id;
      const opps = s.players.filter(p => !p.out && p.id !== me.id);
      offerOvercharge(s, me, card, 2);
      if (opps.length === 1) {
        s.current = s.players.indexOf(opps[0]);
        s.log.push(me.name + ' targeted ' + opps[0].name + ' with +' + s.pendingDraw + '!');
      } else if (a.targetId) {
        const t = s.players.find(p => p.id === a.targetId)!;
        s.current = s.players.indexOf(t);
        s.log.push(me.name + ' targeted ' + t.name + ' with +' + s.pendingDraw + '!');
      } else {
        s.phase = 'chooseTargetDraw2';
        s.version++; return s;
      }
      break;
    }
    default: // draw cards: add to the stack and pass it on
      if (isBlast(s) && afterBlastCardPlayed(s, me, card)) { offerOvercharge(s, me, card, dv); break; }
      if (card.kind === 'wildRevDraw4' || card.kind === 'rosaCard' || card.kind === 'reverseDraw8') s.direction = (s.direction * -1) as 1 | -1;
      s.pendingDraw += dv; s.pendingMin = dv; s.stackBy = me.id;
      // with 2 players, reverse draw cards bounce back: the player who played it faces the stack
      if (!((card.kind === 'wildRevDraw4' || card.kind === 'rosaCard' || card.kind === 'reverseDraw8') && nActive === 2)) s.current = nextIndex(s, s.current);
      if (card.kind === 'reverseDraw8') packEvent(s, { kind: 'reverseDraw8', playerId: me.id, playerName: me.name, targetName: s.players[s.current]?.name, amount: s.pendingDraw });
      offerOvercharge(s, me, card, dv);
  }
  s.version++;
  return s;
}

const OVERCHARGE_KINDS: Kind[] = ['draw2', 'targetDraw2', 'draw4', 'wildRevDraw4', 'rosaCard', 'wildDraw6', 'wildDraw10', 'reverseDraw8'];
function offerOvercharge(s: GameState, me: PlayerState, card: Card, dv: number) {
  s.overchargeOffer = null;
  const t = tokenOf(s, me.id);
  if (!t || t.used || t.side === 'secondWind') return;
  if (!OVERCHARGE_KINDS.includes(card.kind) || dv <= 0) return;
  if (isBlast(s) && (card.kind === 'wildDraw10')) return; // [BOT-DECIDED] no Overcharge on Red Overdrive
  if (s.pendingDraw <= 0) return;
  const presses = isBlast(s) ? (s.blast?.pendingButton === 'yellow' ? dv : undefined) : undefined;
  s.overchargeOffer = { playerId: me.id, added: dv, ...(presses ? { presses } : {}) };
}
function applyNeil(s: GameState, me: PlayerState, t: PlayerState) {
  const col = s.neilColor ?? s.activeColor;
  s.neilColor = null;
  s.activeColor = col;
  const ids: string[] = [];
  for (const c of t.hand) if (c.color !== null && c.color !== col) { c.color = col; ids.push(c.id); }
  // cards already that colour still count as recoloured-to for the animation
  const total = t.hand.filter(c => c.color !== null).length;
  s.log.push(me.name + " played Neil's Card! " + (t.id === me.id ? 'Their own' : t.name + "'s") + ' coloured cards are now ' + col + ' (' + total + ')');
  s.packSeq = (s.packSeq ?? 0) + 1;
  s.recolorEvent = { id: s.packSeq, byId: me.id, byName: me.name, targetId: t.id, targetName: t.name, color: col, count: total, cardIds: t.hand.filter(c => c.color !== null).map(c => c.id) };
  packEvent(s, { kind: 'neilsCard', playerId: me.id, playerName: me.name, targetName: t.name, amount: total, detail: col });
}
function loseTurnAfter(s: GameState, me: PlayerState) {
  if (me.hand.length === 1) s.lastCallWindow = me.calledLast ? null : me.id;
  if (me.hand.length === 0) { finish(s, me.id, 'emptied their hand'); return; }
  s.current = nextIndex(s, s.current);
}

function doSecondWind(s: GameState, me: PlayerState) {
  const t = s.tokens![me.id];
  t.used = true; t.side = 'secondWind';
  const dropped = me.hand.splice(0);
  // whole hand goes to the bottom of the discard pile (under everything)
  s.discard.splice(0, 0, ...dropped);
  me.calledLast = false;
  const hadStack = s.pendingDraw;
  s.pendingDraw = 0; s.pendingMin = 0; s.stackBy = null;
  if (s.blast) { s.blast.pendingButton = null; s.blast.redLeft = 0; s.blast.duel = null; }
  if (s.phase === 'rouletteColor') { s.rouletteBy = null; }
  if (s.phase === 'garyFlip') { s.garyBy = null; }
  s.phase = 'playing';
  s.rouletteReveal = null;
  let drew = 0;
  for (let i = 0; i < 7; i++) if (drawOne(s, me)) drew++;
  s.overchargeOffer = null;
  s.log.push(me.name + ' used SECOND WIND! Dropped ' + dropped.length + ' card(s), drew ' + drew + ' fresh' + (hadStack > 0 ? ' and cancelled the +' + hadStack : '') + '!');
  packEvent(s, { kind: 'secondWind', playerId: me.id, playerName: me.name, amount: drew, before: dropped.length, detail: hadStack > 0 ? 'cancelled +' + hadStack : undefined });
  if (s.lastCallWindow === me.id) s.lastCallWindow = null;
  if (!isOver(s)) s.current = nextIndex(s, s.current);
}

function doOvercharge(s: GameState, me: PlayerState) {
  const t = s.tokens![me.id];
  const offer = s.overchargeOffer!;
  t.used = true; t.side = 'overcharge';
  const before = s.pendingDraw;
  s.pendingDraw += offer.added;
  s.pendingMin = offer.added * 2;
  if (isBlast(s) && s.blast && offer.presses) {
    if (s.blast.pendingButton === 'red') s.blast.redLeft += offer.presses;
  }
  s.overchargeOffer = null;
  const victim = s.players[s.current];
  s.log.push(me.name + ' OVERCHARGED! +' + offer.added + ' becomes +' + (offer.added * 2) + ' (stack +' + before + ' -> +' + s.pendingDraw + ')');
  packEvent(s, { kind: 'overcharge', playerId: me.id, playerName: me.name, targetName: victim && victim.id !== me.id ? victim.name : undefined, before, after: s.pendingDraw, amount: offer.added * 2 });
}

function resolveGaryFlip(s: GameState, me: PlayerState) {
  const flipped: Card[] = [];
  let hit = false;
  for (;;) {
    const c = drawOne(s, me);
    if (!c) break;
    flipped.push(c);
    if (isWild(c)) { hit = true; break; } // Gary (Jan 1 2027): only a colourless card stops the flip
    if (flipped.length >= ROULETTE_DRAW_LIMIT || me.hand.length >= MERCY_LIMIT) break;
  }
  s.log.push(me.name + ' flipped ' + flipped.length + ' card(s) for the Gary Card' + (hit ? ' until a wild card came up' : ''));
  s.phase = 'playing';
  const by = s.garyBy ?? null; s.garyBy = null;
  const out = mercyCheck(s, me, by);
  s.garyReveal = { id: s.version + 1, playerId: me.id, playerName: me.name, color: s.activeColor, cards: flipped, hit, ko: out };
  packEvent(s, { kind: 'garyCard', playerId: by ?? me.id, playerName: pname(s, by ?? me.id), targetName: me.name, amount: flipped.length });
  if (!isOver(s)) s.current = nextIndex(s, s.current);
}
function rouletteBy(s: GameState): string | null { const b = s.rouletteBy ?? null; s.rouletteBy = null; return b; }

function rotateHands(s: GameState) {
  const alive = s.players.map((p, i) => ({ p, i })).filter(x => !x.p.out);
  const hands = alive.map(x => x.p.hand);
  // each player passes to the next player in the direction of play
  alive.forEach((x, k) => {
    const from = (k - s.direction + alive.length) % alive.length;
    x.p.hand = hands[from];
    x.p.calledLast = false;
  });
  s.log.push('Everyone passes their hand ' + (s.direction === 1 ? 'forward' : 'backward'));
  afterHandChange(s);
}
function afterHandChange(s: GameState) {
  // an emptied hand can't happen here (the player of 7/0 still holds cards), but a 1-card hand opens a catch window
  s.lastCallWindow = null;
}

/** What one player is allowed to see. Never includes other hands or the draw pile. */
export function publicView(s: GameState) {
  return {
    players: s.players.map(p => ({ id: p.id, name: p.name, handCount: p.hand.length, out: p.out, calledLast: p.calledLast })),
    current: s.players[s.current]?.id ?? null,
    direction: s.direction, top: top(s), activeColor: s.activeColor,
    pendingDraw: s.pendingDraw, pendingMin: s.pendingMin, phase: s.phase, mustPlay: s.mustPlay,
    lastCallWindow: s.lastCallWindow, winner: s.winner, drawCount: s.drawPile.length, discardCount: s.discard.length,
    knockouts: s.knockouts, log: s.log.slice(-12), version: s.version, rouletteReveal: s.rouletteReveal ?? null,
    tokens: s.tokens ?? null,
    overchargeOffer: s.overchargeOffer ? { playerId: s.overchargeOffer.playerId, added: s.overchargeOffer.added } : null,
    packEvent: s.packEvent ?? null,
    garyReveal: s.garyReveal ?? null,
    recolorEvent: s.recolorEvent ?? null,
    handReveal: s.handReveal ?? null,
    ...(isBlast(s) ? { mode: 'blast' as const, blast: blastView(s) } : {}),
  };
}
export type PublicView = ReturnType<typeof publicView>;

