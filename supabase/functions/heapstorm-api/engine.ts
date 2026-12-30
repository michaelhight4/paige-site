import { isBlast, blastCanPlayPending, afterBlastCardPlayed, chooseDuelTarget, pressLauncher, blastView, BLAST_NAMES, isDuelCard, type GameMode, type BlastState } from './blast.ts';
// Heapstorm rules engine (pure, deterministic given an RNG). Server-authoritative.
export const COLORS = ['teal', 'coral', 'violet', 'amber'] as const;
export type Color = (typeof COLORS)[number];
export type Kind =
  | 'number' | 'skip' | 'reverse' | 'draw2' | 'targetDraw2' | 'draw4' | 'discardAll' | 'universalDump' | 'skipAll'
  | 'wildRevDraw4' | 'wildDraw6' | 'wildDraw10' | 'wildRoulette' | 'colorSwap' | 'handReset' | 'hellNah' | 'aaronCard' | 'rosaCard';
export interface Card { id: string; kind: Kind; color: Color | null; value?: number }
export interface PlayerState { id: string; name: string; hand: Card[]; out: boolean; calledLast: boolean }
export type Phase = 'playing' | 'chooseSwap' | 'chooseTargetDraw2' | 'rouletteColor' | 'finished' | 'chooseDuel' | 'duelPress';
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
  | { type: 'duelTarget'; targetId: string };          // COD-460 blast mode: pick the Wild Duel opponent

export const MERCY_LIMIT = 25;
export const ROULETTE_DRAW_LIMIT = 20;
/** House rules. stacking: draw cards may be stacked on draw cards. sevenZero: 7 swaps hands, 0 rotates hands. mercy: 25+ cards knocks you out. */
export interface Rules { stacking: boolean; sevenZero: boolean; mercy: boolean; hellNah: boolean; aaronCard?: boolean; rosaCard?: boolean }
export const DEFAULT_RULES: Rules = { stacking: true, sevenZero: true, mercy: true, hellNah: false, aaronCard: false, rosaCard: false };
export const rulesOf = (s: GameState): Rules => ({ ...DEFAULT_RULES, ...(s.rules ?? {}) });
export const DRAW_VALUE: Partial<Record<Kind, number>> = { draw2: 2, targetDraw2: 2, draw4: 4, wildRevDraw4: 4, rosaCard: 10, wildDraw6: 6, wildDraw10: 10 };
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
    for (const k of ['targetDraw2', 'draw4', 'skipAll', 'universalDump'] as Kind[]) for (let i = 0; i < 2; i++) add(k, color);
  }
  for (let i = 0; i < 8; i++) { add('wildRevDraw4', null); add('wildRoulette', null); }
  for (let i = 0; i < 4; i++) { add('wildDraw6', null); add('wildDraw10', null); add('colorSwap', null); add('handReset', null); }
  if (rules?.hellNah) for (let i = 0; i < 4; i++) add('hellNah', null);
  if (rules?.aaronCard) for (let i = 0; i < 3; i++) add('aaronCard', null);
  if (rules?.rosaCard) add('rosaCard', null);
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
  return s;
}

export function describe(c: Card): string {
  const names: Record<Kind, string> = { number: '', skip: 'Skip', reverse: 'Reverse', draw2: 'Draw 2', targetDraw2: 'Target Draw 2', draw4: 'Draw 4', discardAll: 'Discard All', universalDump: 'Match-Wide Dump', skipAll: 'Skip Everyone', wildRevDraw4: 'Wild Reverse Draw 4', wildDraw6: 'Wild Draw 6', wildDraw10: 'Wild Draw 10', wildRoulette: 'Wild Colour Roulette', colorSwap: 'Color Swap', handReset: 'Storm Reset', hellNah: 'Tristen\'s Card', aaronCard: "Aaron's Card", rosaCard: "Rosa Yerk's Card" };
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
  if (c.kind === 'hellNah') return s.pendingDraw > 0 || (rulesOf(s).hellNah && (s.phase === 'rouletteColor' || (isBlast(s) && s.phase === 'duelPress')));
  if (s.pendingDraw > 0 && isBlast(s)) return blastCanPlayPending(s, c);
  if (s.pendingDraw > 0) {
    if (!rulesOf(s).stacking) return false;
    if (drawValue(c) > 0 && drawValue(c) >= s.pendingMin) return true;
    return c.kind === 'reverse' && c.color === s.activeColor;
  }
  if (isWild(c)) return true;
  const t = top(s);
  if (c.color === s.activeColor) return true;
  if (c.kind === 'number') return t.kind === 'number' && t.value === c.value;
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
  const cur = s.players[s.current];
  if (cur.id !== playerId) throw new RuleError('Not your turn');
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
  if (isWild(card) && card.kind !== 'wildRoulette' && card.kind !== 'hellNah' && card.kind !== 'aaronCard' && !a.color) throw new RuleError('Pick a colour');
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
      if (isBlast(s) && afterBlastCardPlayed(s, me, card)) break;
      if (card.kind === 'wildRevDraw4' || card.kind === 'rosaCard') s.direction = (s.direction * -1) as 1 | -1;
      s.pendingDraw += dv; s.pendingMin = dv; s.stackBy = me.id;
      // with 2 players, Wild Reverse Draw 4 bounces back: the player who played it faces the stack
      if (!((card.kind === 'wildRevDraw4' || card.kind === 'rosaCard') && nActive === 2)) s.current = nextIndex(s, s.current);
  }
  s.version++;
  return s;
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
    ...(isBlast(s) ? { mode: 'blast' as const, blast: blastView(s) } : {}),
  };
}
export type PublicView = ReturnType<typeof publicView>;

