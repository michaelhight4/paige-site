// Heapstorm AI: picks a legal action for a bot from the full game state (server/local only; never shipped secrets to clients).
import {
  COLORS, canPlay, drawValue, isWild, nextIndex, rng, rulesOf,
  type Action, type Card, type Color, type GameState, isAction,
} from './engine.ts';
import { canOvercharge, canSecondWind, tokenOf } from './engine.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';

const counts = (hand: Card[]) => { const m: Record<Color, number> = { teal: 0, coral: 0, violet: 0, amber: 0 }; for (const c of hand) if (c.color) m[c.color]++; return m; };
export function bestColor(hand: Card[], r?: () => number): Color {
  const m = counts(hand); let best: Color = COLORS[0];
  for (const c of COLORS) if (m[c] > m[best]) best = c;
  if (r && COLORS.every(c => m[c] === m[best] === false)) best = COLORS[Math.floor(r() * 4)];
  return best;
}

/** Whose turn-ish decision is pending for this bot? Returns the bot id that must act, or null if a human must act. */
export function botToAct(s: GameState, isBot: (id: string) => boolean): string | null {
  if (s.phase === 'finished') return null;
  const cur = s.players[s.current];
  if (cur && !cur.out && isBot(cur.id)) return cur.id;
  return null;
}

function pickTarget(s: GameState, meId: string, diff: Difficulty): string | undefined {
  const opts = s.players.filter(p => !p.out && p.id !== meId);
  if (!opts.length) return undefined;
  if (diff === 'easy') return opts[Math.floor(rng(s) * opts.length)].id;
  return opts.reduce((a, b) => (b.hand.length < a.hand.length ? b : a)).id;
}

function playAction(s: GameState, card: Card, hand: Card[], meId: string, diff: Difficulty): Action {
  if (card.kind === 'hellNah') return { type: 'play', cardId: card.id };
  if (card.kind === 'neilsCard') {
    // pick the colour the target holds most of? No: pick OUR best colour so the recoloured hand can't easily follow,
    // unless we target ourselves, where our best colour is exactly right too.
    const rest = hand.filter(c => c.id !== card.id);
    const color = bestColor(rest);
    const tid = neilTarget(s, meId, color);
    return { type: 'play', cardId: card.id, color, targetId: tid };
  }
  if (card.kind === 'wildDiscardAll') return { type: 'play', cardId: card.id };
  if (card.kind === 'targetDraw2' || card.kind === 'aaronCard') {
    const tid = pickTarget(s, meId, diff);
    return tid ? { type: 'play', cardId: card.id, targetId: tid } : { type: 'play', cardId: card.id };
  }
  if (card.kind === 'handReset') return { type: 'play', cardId: card.id, color: COLORS[Math.floor(rng(s) * COLORS.length)] };
  if (isWild(card) && card.kind !== 'wildRoulette') return { type: 'play', cardId: card.id, color: bestColor(hand.filter(c => c.id !== card.id)) };
  return { type: 'play', cardId: card.id };
}

function neilTarget(s: GameState, meId: string, color: Color): string {
  // recolour the opponent closest to winning, unless our own hand gains more by matching our colour
  const me = s.players.find(p => p.id === meId)!;
  const opps = s.players.filter(p => !p.out && p.id !== meId);
  if (!opps.length) return meId;
  const t = opps.reduce((a, b) => (b.hand.length < a.hand.length ? b : a));
  const myOff = me.hand.filter(c => c.color !== null && c.color !== color).length;
  const myOn = me.hand.filter(c => c.color === color).length;
  if (myOff >= 3 && myOn <= 1 && t.hand.length > 3) return meId;
  return t.id;
}

/** Score a candidate card: higher = play sooner. */
function score(s: GameState, me: { id: string; hand: Card[] }, c: Card, diff: Difficulty): number {
  const nxt = s.players[nextIndex(s, s.current)];
  const threat = nxt && nxt.hand.length <= 2 ? 1 : 0;
  const dv = drawValue(c);
  if (s.pendingDraw > 0) return 100 + dv; // stack, keep the biggest for later -> prefer smallest qualifying
  let v = 0;
  if (c.kind === 'discardAll') v = 60 + 5 * me.hand.filter(x => x.color === c.color && x.id !== c.id).length;
  else if (c.kind === 'universalDump') {
    // Smart Universal Dump: great when it empties MY hand; never hand an opponent the round by emptying theirs.
    const rest = me.hand.filter(x => x.id !== c.id);
    const myDrop = rest.filter(x => x.color === c.color).length;
    const opps = s.players.filter(p => !p.out && p.id !== me.id);
    if (rest.length - myDrop === 0) v = 500;
    else if (opps.some(p => p.hand.length > 0 && p.hand.every(x => x.color === c.color))) v = -100;
    else {
      const oppDrop = opps.reduce((n, p) => n + p.hand.filter(x => x.color === c.color).length, 0);
      const oppThreat = opps.some(p => p.hand.length <= 2) ? 8 : 0;
      v = 18 + oppDrop * 7 + myDrop * 4 + oppThreat - (diff === 'easy' ? 6 : 0);
    }
  }
  else if (c.kind === 'targetDraw2') {
    const anyThreat = s.players.some(p => !p.out && p.id !== me.id && p.hand.length <= 2) ? 1 : 0;
    v = 44 + anyThreat * 32;
  }
  else if (dv > 0) v = 40 + dv * 2 + threat * 30 - (isWild(c) ? 15 : 0);
  else if (c.kind === 'skipAll') v = 45 + threat * 10;
  else if (c.kind === 'skip' || c.kind === 'reverse') v = 30 + threat * 20;
  else if (c.kind === 'colorSwap') {
    // Color Swap scrambles every coloured card: useful when we hold little of the active colour or an opponent is close to winning.
    const mine = me.hand.filter(x => x.id !== c.id);
    const matchActive = mine.filter(x => x.color === s.activeColor).length;
    v = 22 + (matchActive === 0 ? 14 : 0) + threat * 12 + (mine.length <= 2 ? 10 : 0);
  }
  else if (c.kind === 'handReset') {
    // Storm Reset: love it with a huge hand (especially near 25-card knockout), avoid throwing away a small hand.
    const restLen = me.hand.length - 1;
    if (restLen <= 2) v = -200;
    else if (restLen <= 5) v = -50;
    else if (restLen <= 7) v = 10;
    else v = 75 + (restLen - 8) * 6 + (restLen >= 16 ? 40 : 0);
  }
  else if (c.kind === 'wildRoulette' || c.kind === 'garyCard') v = 35 + threat * 25;
  else if (c.kind === 'reverseDraw8') v = 48 + threat * 30 - 10;
  else if (c.kind === 'tenAgain') v = 34;
  else if (c.kind === 'wildDiscardAll') {
    const rest = me.hand.filter(x => x.id !== c.id);
    const best = Math.max(0, ...(['teal', 'coral', 'violet', 'amber'] as Color[]).map(col => rest.filter(x => x.color === col).length));
    v = rest.length - best === 0 && rest.length > 0 ? 500 : 20 + best * 9;
  }
  else if (c.kind === 'finalBlow') {
    const acts = me.hand.filter(x => x.id !== c.id && isAction(x)).length;
    v = 25 + acts * 6 + (acts >= 7 ? 60 : 0);
  }
  else if (c.kind === 'brink') {
    const opps = s.players.filter(p => !p.out && p.id !== me.id);
    const lowOpp = opps.some(p => p.hand.length <= 3);
    v = lowOpp ? 70 : me.hand.length >= 16 ? 5 : 15;
  }
  else if (c.kind === 'carlieCard') {
    const rest = me.hand.length - 1;
    v = rest >= 6 ? 80 : rest >= 4 ? 50 : rest >= 2 ? 15 : -20;
  }
  else if (c.kind === 'neilsCard') v = 24 + threat * 10;
  else if (c.kind === 'number' && c.value === 7 && rulesOf(s).sevenZero) {
    const min = Math.min(...s.players.filter(p => !p.out && p.id !== me.id).map(p => p.hand.length));
    v = me.hand.length >= min + 3 ? 55 : 8;
  } else if (c.kind === 'number' && c.value === 0 && rulesOf(s).sevenZero) v = 15;
  else if (isWild(c)) v = 5;
  else v = 20 + (c.value ?? 0) / 10; // dump high numbers first
  // prefer playing a colour we hold lots of
  if (c.color) v += counts(me.hand)[c.color];
  if (diff === 'hard' && me.hand.length <= 3 && isWild(c)) v += 5;
  return v;
}

/** Decide the bot's action. Always returns a legal action for the bot's current situation (or a STORM! call). */
export function botDecide(s: GameState, botId: string, diff: Difficulty = 'normal'): Action {
  const me = s.players.find(p => p.id === botId)!;
  const r = () => rng(s);
  // Overcharge right after we played a draw card, if it makes the stack hurt
  if (canOvercharge(s, botId) && s.overchargeOffer && s.players[s.current]?.id !== botId) {
    const added = s.overchargeOffer.added;
    if (diff === 'easy' ? r() < 0.5 : added >= 2) return { type: 'overcharge' };
    return { type: 'passOvercharge' };
  }
  if (s.phase === 'garyFlip') {
    const hn = rulesOf(s).hellNah ? me.hand.find(c => c.kind === 'hellNah') : undefined;
    if (hn) return { type: 'play', cardId: hn.id };
    return { type: 'garyFlip' };
  }
  if (s.phase === 'chooseDumpColor') {
    const cols: Color[] = ['teal', 'coral', 'violet', 'amber'];
    const best = cols.reduce((a, b) => (me.hand.filter(c => c.color === b).length > me.hand.filter(c => c.color === a).length ? b : a));
    return { type: 'dumpColor', color: best };
  }
  if (s.phase === 'chooseNextColor') return { type: 'nextColor', color: bestColor(me.hand) };
  if (s.phase === 'chooseNeilTarget') {
    const col = s.neilColor ?? s.activeColor;
    return { type: 'neilTarget', targetId: neilTarget(s, botId, col) };
  }
  // Second Wind: rescue a big hand or cancel a heavy stack
  if (canSecondWind(s, botId)) {
    const danger = me.hand.length >= 18 || (s.pendingDraw >= 6 && me.hand.length + s.pendingDraw >= 22) || (s.pendingDraw >= 10);
    const bigHand = me.hand.length >= 14 && s.pendingDraw === 0 && diff !== 'easy';
    if (danger || bigHand) return { type: 'useToken' };
  }
  if (s.phase === 'chooseSwap') {
    const opts = s.players.filter(p => !p.out && p.id !== me.id);
    if (diff === 'easy') return { type: 'swap', targetId: opts[Math.floor(r() * opts.length)].id };
    const t = opts.reduce((a, b) => (b.hand.length < a.hand.length ? b : a));
    return { type: 'swap', targetId: t.id };
  }
  if (s.phase === 'chooseTargetDraw2') {
    const tid = pickTarget(s, me.id, diff)!;
    return { type: 'targetDraw2', targetId: tid };
  }
  if (s.phase === 'rouletteColor') {
    const hn = rulesOf(s).hellNah ? me.hand.find(c => c.kind === 'hellNah') : undefined;
    if (hn) return { type: 'play', cardId: hn.id };
    return { type: 'rouletteColor', color: bestColor(me.hand) };
  }

  // catch a human/bot that forgot to call STORM! (easy bots sometimes miss it)
  if (s.lastCallWindow && s.lastCallWindow !== me.id && (diff !== 'easy' || r() < 0.4)) {
    const t = s.players.find(p => p.id === s.lastCallWindow);
    if (t && t.hand.length === 1 && !t.calledLast) return { type: 'catch', targetId: t.id };
  }
  let playable = me.hand.filter(c => (!s.mustPlay || s.mustPlay === c.id) && canPlay(s, c));
  if (playable.length === 0) return { type: 'draw' };
  if (diff === 'easy') {
    if (r() < 0.35) { const c = playable[Math.floor(r() * playable.length)]; return playAction(s, c, me.hand, me.id, diff); }
  }
  if (s.pendingDraw > 0) {
    // Bounce back with Reverse, or negate big stacks with Hell Nah, else smallest qualifying draw card
    const rank = (c: Card) => (c.kind === 'reverse' ? 0 : c.kind === 'hellNah' ? (s.pendingDraw >= 4 ? 1 : 25) : c.kind === 'aaronCard' ? 2 : 10 + drawValue(c) * 2 + (isWild(c) ? 1 : 0));
    playable = [...playable].sort((a, b) => rank(a) - rank(b));
  }
  else playable = [...playable].sort((a, b) => score(s, me, b, diff) - score(s, me, a, diff));
  return playAction(s, playable[0], me.hand, me.id, diff);
}

/** Should the bot call STORM! now (1 or 2 cards, not yet called)? */
export function botShouldCall(s: GameState, botId: string, diff: Difficulty = 'normal'): boolean {
  const me = s.players.find(p => p.id === botId);
  if (!me || me.out || s.phase === 'finished' || me.calledLast) return false;
  if (me.hand.length === 0 || me.hand.length > 2) return false;
  if (diff === 'easy') return rng(s) < 0.6;
  return true;
}
