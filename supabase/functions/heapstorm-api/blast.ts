// Heapstorm Blast Mode (COD-460): two-button card launcher rules. Server-authoritative RNG.
// Only active when a game's mode is 'blast'. Classic games never enter this module's state changes.
// Blast deck = classic deck with the fixed draw cards re-labelled as launcher-press cards:
//   Draw 2 -> Blast 2 (2 yellow) | Draw 4 -> Blast 4 (4 yellow) | Wild Reverse Draw 4 -> Reverse Blast 4 (reverse + 4 yellow)
//   Wild Draw 6 -> Wild Blast 6 (6 yellow) | Wild Draw 10 -> Wild Overdrive (1 red) | Wild Colour Roulette -> Wild Duel (red duel)
import {
  COLORS, MERCY_LIMIT, RuleError, activePlayers, buildDeck, canPlay, drawValue, isWild, nextIndex, rng, rulesOf, top,
  type Action, type Card, type Color, type GameState, type Kind, type PlayerState,
} from './engine.ts';

export type GameMode = 'classic' | 'blast';
export type LauncherButton = 'yellow' | 'red';

export interface BlastState {
  pendingButton: LauncherButton | null; // which button resolves the pending stack
  redLeft: number;                      // red Overdrive presses still owed (red stacks)
  duel: { by: string; target: string | null; stage: 'pick' | 'target' | 'challenger' } | null;
  seq: number;
  lastBlast: LastBlast | null;
}
export interface LastBlast {
  id: number; button: LauncherButton; by: string; byName: string; targetSeat: number;
  count: number; remainingPresses: number; safe: boolean; reason: 'voluntary' | 'stack' | 'overdrive' | 'duel';
  ko: boolean; at: number;
}

export const BLAST_NAMES: Partial<Record<Kind, string>> = {
  draw2: 'Blast 2', targetDraw2: 'Target Blast 2', draw4: 'Blast 4', wildRevDraw4: 'Reverse Blast 4', wildDraw6: 'Wild Blast 6', wildDraw10: 'Wild Overdrive', wildRoulette: 'Wild Duel', hellNah: 'Tristen\'s Card', aaronCard: "Aaron's Card", rosaCard: "Rosa Yerk's Card", reverseDraw8: 'Reverse Blast 8',
};
export const YELLOW_PRESSES: Partial<Record<Kind, number>> = { draw2: 2, targetDraw2: 2, draw4: 4, wildRevDraw4: 4, rosaCard: 10, wildDraw6: 6, reverseDraw8: 8 };
export const isRedCard = (c: Card) => c.kind === 'wildDraw10';
export const isDuelCard = (c: Card) => c.kind === 'wildRoulette' || c.kind === 'garyCard';
export const isBlast = (s: GameState) => s.mode === 'blast';

export function blastOf(s: GameState): BlastState {
  if (!s.blast) s.blast = { pendingButton: null, redLeft: 0, duel: null, seq: 0, lastBlast: null };
  return s.blast;
}

function roll(s: GameState): number {
  if (s.deterministic === false && typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] / 4294967296;
  }
  return rng(s);
}
function pick(table: [number, number][], r: number): number {
  let acc = 0;
  for (const [p, n] of table) { acc += p; if (r < acc) return n; }
  return table[table.length - 1][1];
}
/** Yellow Hit: 35% safe (0), 25% 1, 20% 2, 12% 3, 8% 4-5. */
export function rollYellow(s: GameState): number {
  return pick([[0.35, 0], [0.25, 1], [0.20, 2], [0.12, 3], [0.04, 4], [0.04, 5]], roll(s));
}
/** Red Overdrive: 10% lucky jam (0), 30% 4-6, 40% 7-9, 20% 10-12. */
export function rollRed(s: GameState): number {
  const t: [number, number][] = [[0.10, 0]];
  for (const n of [4, 5, 6]) t.push([0.30 / 3, n]);
  for (const n of [7, 8, 9]) t.push([0.40 / 3, n]);
  for (const n of [10, 11, 12]) t.push([0.20 / 3, n]);
  return pick(t, roll(s));
}

// ---- deck helpers (mirror engine internals) ----
function refill(s: GameState): boolean {
  if (s.drawPile.length > 0) return true;
  const gen = (s.deckGen ?? 0) + 1;
  s.deckGen = gen;
  const deck = buildDeck(gen, s.rules);
  // shuffle with the engine RNG (seeded) — crypto path mirrors engine.shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(roll(s) * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  s.drawPile = deck;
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
function finish(s: GameState, winnerId: string, why: string) {
  s.winner = winnerId; s.phase = 'finished'; s.pendingDraw = 0; s.pendingMin = 0; s.mustPlay = null;
  const b = blastOf(s); b.pendingButton = null; b.redLeft = 0; b.duel = null;
  s.log.push(pname(s, winnerId) + ' wins (' + why + ')');
}
const pname = (s: GameState, id: string) => s.players.find(p => p.id === id)?.name ?? '?';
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
const isOver = (s: GameState) => s.phase === 'finished';
function advanceIfCurrentOut(s: GameState) {
  if (!isOver(s) && s.players[s.current]?.out) s.current = nextIndex(s, s.current);
}
function clearPending(s: GameState) {
  s.pendingDraw = 0; s.pendingMin = 0; s.stackBy = null;
  const b = blastOf(s); b.pendingButton = null; b.redLeft = 0;
}

function record(s: GameState, button: LauncherButton, p: PlayerState, count: number, remaining: number, reason: LastBlast['reason'], ko: boolean) {
  const b = blastOf(s);
  b.seq += 1;
  b.lastBlast = {
    id: b.seq, button, by: p.id, byName: p.name, targetSeat: s.players.indexOf(p),
    count, remainingPresses: remaining, safe: count === 0, reason, ko, at: Date.now(),
  };
}

/** Remaining presses the current player still owes (yellow presses, or red presses). */
export function remainingPresses(s: GameState): number {
  const b = blastOf(s);
  if (b.duel && (b.duel.stage === 'target' || b.duel.stage === 'challenger')) return 1;
  if (s.pendingDraw <= 0) return 0;
  return b.pendingButton === 'red' ? b.redLeft : s.pendingDraw;
}

/** Which launcher button the current player must press now, or null if none is forced. */
export function forcedButton(s: GameState): LauncherButton | null {
  if (!isBlast(s) || isOver(s)) return null;
  const b = blastOf(s);
  if (s.phase === 'duelPress') return 'red';
  if (s.phase !== 'playing') return null;
  if (s.pendingDraw > 0) return b.pendingButton ?? 'yellow';
  return null;
}

/** Can this card be stacked on the pending blast stack? */
export function canStackBlast(s: GameState, c: Card): boolean {
  if (c.kind === 'aaronCard') return !!rulesOf(s).aaronCard && s.phase === 'playing' && s.pendingDraw > 0;
  if (c.kind === 'hellNah') return true;
  if (!rulesOf(s).stacking) return false;
  const b = blastOf(s);
  if (isDuelCard(c)) return false;
  if (b.pendingButton === 'red') return isRedCard(c);
  if (isRedCard(c)) return true; // Overdrive stacks on any yellow stack
  if (drawValue(c) > 0 && drawValue(c) >= s.pendingMin) return true;
  return c.kind === 'reverse' && c.color === s.activeColor;
}

/** Called from canPlay when mode is blast and a stack is pending. */
export function blastCanPlayPending(s: GameState, c: Card): boolean {
  return canStackBlast(s, c);
}

/**
 * Called after a blast/overdrive/duel card is played and its colour applied (engine play path).
 * Returns true when it fully handled turn movement.
 */
export function afterBlastCardPlayed(s: GameState, me: PlayerState, card: Card, targetId?: string): boolean {
  const b = blastOf(s);
  const nActive = activePlayers(s).length;
  if (isDuelCard(card)) {
    const t = targetId ? s.players.find(p => p.id === targetId) : undefined;
    if (targetId && (!t || t.out || t.id === me.id)) throw new RuleError('Pick another player to duel');
    b.duel = { by: me.id, target: t ? t.id : null, stage: t ? 'target' : 'pick' };
    if (t) { s.phase = 'duelPress'; s.current = s.players.indexOf(t); s.log.push(me.name + ' challenges ' + t.name + ' to a WILD DUEL! Both press Red Overdrive!'); }
    else { s.phase = 'chooseDuel'; s.log.push(me.name + ' played Wild Duel: pick an opponent to duel'); }
    return true;
  }
  if (isRedCard(card)) {
    if (s.pendingDraw > 0 && b.pendingButton === 'red') b.redLeft += 1;
    else { b.redLeft = 1; }
    b.pendingButton = 'red';
    s.pendingDraw += 10; s.pendingMin = 10; s.stackBy = me.id;
    s.log.push(me.name + ' armed the RED OVERDRIVE (' + b.redLeft + ' red press' + (b.redLeft === 1 ? '' : 'es') + ')');
    s.current = nextIndex(s, s.current);
    return true;
  }
  const presses = YELLOW_PRESSES[card.kind] ?? 0;
  if (presses > 0) {
    if (card.kind === 'wildRevDraw4' || card.kind === 'rosaCard' || card.kind === 'reverseDraw8') s.direction = (s.direction * -1) as 1 | -1;
    // stacking a yellow card onto a red stack is illegal (canStackBlast), so pending stays yellow here
    b.pendingButton = 'yellow'; b.redLeft = 0;
    s.pendingDraw += presses; s.pendingMin = presses; s.stackBy = me.id;
    if (!((card.kind === 'wildRevDraw4' || card.kind === 'rosaCard' || card.kind === 'reverseDraw8') && nActive === 2)) s.current = nextIndex(s, s.current);
    return true;
  }
  return false;
}

export function chooseDuelTarget(s: GameState, me: PlayerState, targetId: string) {
  const b = blastOf(s);
  if (s.phase !== 'chooseDuel' || !b.duel) throw new RuleError('No duel to set up');
  const t = s.players.find(p => p.id === targetId);
  if (!t || t.out || t.id === me.id) throw new RuleError('Pick another player to duel');
  b.duel.target = t.id; b.duel.stage = 'target';
  s.phase = 'duelPress';
  s.current = s.players.indexOf(t);
  s.log.push(me.name + ' challenges ' + t.name + ' to a WILD DUEL! Both press Red Overdrive!');
}

/** Press a launcher button. button defaults to whatever is required. */
export function pressLauncher(s: GameState, me: PlayerState, button?: LauncherButton) {
  const b = blastOf(s);
  if (s.mustPlay) throw new RuleError('You must play the card you drew');

  // ---- Wild Duel: target presses red, then challenger presses red ----
  if (s.phase === 'duelPress' && b.duel) {
    if (button && button !== 'red') throw new RuleError('Press the Red Overdrive button for the duel');
    const d = b.duel;
    const count = rollRed(s);
    for (let i = 0; i < count; i++) if (!drawOne(s, me)) break;
    const by = d.by;
    s.log.push(me.name + (count === 0 ? ' hit a LUCKY JAM on the Red Overdrive: 0 cards!' : ' fired the Red Overdrive in the duel: +' + count));
    const ko = mercyCheck(s, me, by === me.id ? null : by);
    record(s, 'red', me, count, 0, 'duel', ko);
    if (isOver(s)) { s.version++; return; }
    const challenger = s.players.find(p => p.id === d.by);
    if (d.stage === 'target' && challenger && !challenger.out && challenger.id !== me.id) {
      d.stage = 'challenger';
      s.current = s.players.indexOf(challenger);
      s.version++; return;
    }
    // duel over: play continues after the challenger
    b.duel = null;
    s.phase = 'playing';
    const ci = challenger ? s.players.indexOf(challenger) : s.current;
    s.current = challenger && !challenger.out ? nextIndex(s, ci) : nextIndex(s, s.current);
    advanceIfCurrentOut(s);
    s.version++; return;
  }
  if (s.phase !== 'playing') throw new RuleError('Not now');

  // ---- pending stack ----
  if (s.pendingDraw > 0) {
    const need: LauncherButton = b.pendingButton ?? 'yellow';
    if (button && button !== need) throw new RuleError(need === 'red' ? 'Press the Red Overdrive button' : 'Press the Yellow Hit button');
    const by = s.stackBy ?? null;
    if (need === 'red') {
      const count = rollRed(s);
      for (let i = 0; i < count; i++) if (!drawOne(s, me)) break;
      b.redLeft = Math.max(0, b.redLeft - 1);
      s.log.push(me.name + (count === 0 ? ' hit a LUCKY JAM on the Red Overdrive: 0 cards!' : ' fired the Red Overdrive: +' + count) + (b.redLeft > 0 ? ' (' + b.redLeft + ' red left)' : ''));
      const ko = mercyCheck(s, me, by);
      if (b.redLeft <= 0 || ko) clearPending(s);
      record(s, 'red', me, count, b.redLeft, 'overdrive', ko);
      if (!isOver(s) && (b.redLeft <= 0 || ko || me.out)) s.current = nextIndex(s, s.current);
      advanceIfCurrentOut(s);
      s.version++; return;
    }
    const count = rollYellow(s);
    for (let i = 0; i < count; i++) if (!drawOne(s, me)) break;
    s.pendingDraw = Math.max(0, s.pendingDraw - 1);
    s.log.push(me.name + (count === 0 ? ' pressed Yellow: SAFE click!' : ' pressed Yellow: BLASTED +' + count + '!') + (s.pendingDraw > 0 && !me.out ? ' (' + s.pendingDraw + ' press' + (s.pendingDraw === 1 ? '' : 'es') + ' left)' : ''));
    const ko = mercyCheck(s, me, by);
    const left = s.pendingDraw;
    if (left <= 0 || ko) clearPending(s);
    record(s, 'yellow', me, count, ko ? 0 : left, 'stack', ko);
    if (!isOver(s) && (left <= 0 || ko || me.out)) s.current = nextIndex(s, s.current);
    advanceIfCurrentOut(s);
    s.version++; return;
  }

  // ---- voluntary yellow press instead of drawing ----
  if (button && button !== 'yellow') throw new RuleError('Use the Yellow Hit button');
  const count = rollYellow(s);
  const got: Card[] = [];
  for (let i = 0; i < count; i++) { const c = drawOne(s, me); if (c) got.push(c); }
  s.log.push(me.name + (count === 0 ? ' pressed Yellow: SAFE! No cards, turn passes.' : ' pressed Yellow and got ' + got.length + ' card' + (got.length === 1 ? '' : 's')));
  const ko = mercyCheck(s, me, null);
  record(s, 'yellow', me, got.length, 0, 'voluntary', ko);
  if (ko) { if (!isOver(s)) s.current = nextIndex(s, s.current); }
  else {
    const playable = got.find(c => canPlay(s, c));
    if (playable) s.mustPlay = playable.id;
    else s.current = nextIndex(s, s.current);
  }
  advanceIfCurrentOut(s);
  s.version++;
}

/** Public launcher info for snapshots (blast games only). */
export function blastView(s: GameState) {
  const b = blastOf(s);
  const cur = s.players[s.current];
  return {
    forcedButton: forcedButton(s),
    remainingPresses: remainingPresses(s),
    pendingButton: s.pendingDraw > 0 ? (b.pendingButton ?? 'yellow') : null,
    redLeft: b.redLeft,
    duel: b.duel ? { by: b.duel.by, target: b.duel.target, stage: b.duel.stage } : null,
    turnPlayer: cur?.id ?? null,
    lastBlast: b.lastBlast,
  };
}
export { top };

/**
 * Adjust a bot's chosen action for Blast Mode so bots never stall:
 *  - duel target pick / duel red press
 *  - forced launcher press when nothing can be stacked
 *  - voluntary yellow press instead of drawing
 */
export function blastBotAction(s: GameState, botId: string, a: Action): Action {
  if (!isBlast(s)) return a;
  const me = s.players.find(p => p.id === botId);
  if (!me) return a;
  if (s.phase === 'chooseDuel') {
    const opts = s.players.filter(p => !p.out && p.id !== me.id);
    if (!opts.length) return a;
    // duel the opponent closest to winning
    const t = opts.reduce((x, y) => (y.hand.length < x.hand.length ? y : x));
    return { type: 'duelTarget', targetId: t.id };
  }
  if (s.phase === 'duelPress') {
    const hn = rulesOf(s).hellNah ? me.hand.find(c => c.kind === 'hellNah') : undefined;
    if (hn) return { type: 'play', cardId: hn.id };
    return { type: 'launcher', button: 'red' };
  }
  if (a.type === 'catch' || a.type === 'callLast') return a;
  if (s.phase === 'playing' && s.pendingDraw > 0) {
    if (a.type === 'play') {
      const c = me.hand.find(x => x.id === (a as { cardId: string }).cardId);
      if (c && canPlay(s, c)) return a; // stack
    }
    return { type: 'launcher', button: forcedButton(s) ?? 'yellow' };
  }
  if (a.type === 'draw') return { type: 'launcher', button: 'yellow' };
  if (a.type === 'play' && isDuelCard(me.hand.find(c => c.id === (a as { cardId: string }).cardId) ?? { id: '', kind: 'number', color: null })) {
    const opts = s.players.filter(p => !p.out && p.id !== me.id);
    if (opts.length) {
      const t = opts.reduce((x, y) => (y.hand.length < x.hand.length ? y : x));
      return { ...(a as { type: 'play'; cardId: string; color?: Color }), targetId: t.id };
    }
  }
  return a;
}
