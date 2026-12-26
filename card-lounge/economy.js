// economy.js — Card Lounge Classic economy and career stats (vault note 01).
// Pure logic, no DOM. Used by the browser game and by the Node test suite.
//
// Locked rules (Gary):
//  - Fresh Classic buy-in each time you join a table: 10,000.
//  - Free borrow anytime: maxBorrow = max(0, 10000 - stack). Never borrow at >= 10,000,
//    never borrow an amount that pushes the stack above 10,000. Only wins go above 10,000.
//  - Net Profit/Loss = sum of (chips won - chips lost) on every settled bet.
//    Buy-ins, borrows and leftover stack never change Net P/L.

export const CLASSIC_BUY_IN = 10000;
export const BORROW_CAP = 10000;
export const MIN_BET = 100;
export const MAX_BET = 1000;
export const CHIP_VALUES = [100, 500, 1000];

export function maxBorrow(stack) {
  return Math.max(0, BORROW_CAP - stack);
}

// Returns { ok, stack, borrowed, maxBorrow, reason }
export function borrow(stack, amount) {
  const max = maxBorrow(stack);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, stack, borrowed: 0, maxBorrow: max, reason: 'Enter a borrow amount above 0.' };
  }
  if (max <= 0) {
    return { ok: false, stack, borrowed: 0, maxBorrow: 0, reason: 'Borrowing is locked while your stack is 10,000 or more.' };
  }
  if (amount > max) {
    return { ok: false, stack, borrowed: 0, maxBorrow: max, reason: 'You can borrow up to ' + max.toLocaleString() + '.' };
  }
  const next = stack + amount;
  if (next > BORROW_CAP) { // safety net; unreachable when amount <= max
    return { ok: false, stack, borrowed: 0, maxBorrow: max, reason: 'A borrow cannot take your stack above 10,000.' };
  }
  return { ok: true, stack: next, borrowed: amount, maxBorrow: maxBorrow(next), reason: '' };
}

export function emptyStats() {
  return { netProfitLoss: 0, handsWon: 0, handsLost: 0, handsPushed: 0, roundsPlayed: 0 };
}

// A settled bet: { stake, returned, profit, outcome }
//   returned = chips handed back to the stack (stake + profit on a win, stake on a push, 0 on a loss)
//   profit   = returned - stake  (this is the Net P/L delta for the bet)
export function settleBet(stake, kind, multiplier = 1) {
  // kind: 'win' | 'lose' | 'push'
  if (kind === 'win') {
    const profit = Math.round(stake * multiplier);
    return { stake, returned: stake + profit, profit, outcome: 'win' };
  }
  if (kind === 'push') return { stake, returned: stake, profit: 0, outcome: 'push' };
  return { stake, returned: 0, profit: -stake, outcome: 'lose' };
}

export class ClassicSession {
  constructor(stats = emptyStats()) {
    this.career = { ...emptyStats(), ...stats };
    this.join();
  }

  // Fresh buy-in every time the player joins a Classic table. Buy-in never touches Net P/L.
  join() {
    this.stack = CLASSIC_BUY_IN;
    this.session = emptyStats();
    this.sessionBorrowed = 0;
    this.inPlay = 0; // chips currently committed to unsettled bets
  }

  // Leaving discards the session stack. Nothing is added to Net P/L.
  leave() {
    this.stack = 0;
    this.inPlay = 0;
  }

  maxBorrow() { return maxBorrow(this.stack); }

  borrow(amount) {
    const r = borrow(this.stack, amount);
    if (r.ok) {
      this.stack = r.stack;
      this.sessionBorrowed += r.borrowed;
    }
    return r;
  }

  canAfford(amount) { return this.stack >= amount; }

  // Move chips from the stack onto the table as a bet. Not a loss until the bet settles.
  placeStake(amount) {
    if (amount > this.stack) return false;
    this.stack -= amount;
    this.inPlay += amount;
    return true;
  }

  // Return an uncommitted bet (e.g. clearing bets before the deal). No stat change.
  refundStake(amount) {
    this.stack += amount;
    this.inPlay -= amount;
  }

  // Record one settled bet. stake was already removed from the stack by placeStake.
  recordSettlement(result) {
    this.stack += result.returned;
    this.inPlay -= result.stake;
    this.session.netProfitLoss += result.profit;
    this.career.netProfitLoss += result.profit;
    return result.profit;
  }

  // One round result. W/L/P follows the MAIN hand outcome vs the dealer, never the combined net:
  // a main-hand win stays a Win even when losing side bets pull the round net negative.
  // Net P/L itself is recorded per settled bet in recordSettlement and includes side bets.
  recordRound(roundNet, settlements) {
    const basis = settlements ? mainHandSummary(settlements).profit : roundNet;
    const key = basis > 0 ? 'handsWon' : basis < 0 ? 'handsLost' : 'handsPushed';
    this.session[key] += 1;
    this.career[key] += 1;
    this.session.roundsPlayed += 1;
    this.career.roundsPlayed += 1;
    return key;
  }
}

const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-US');

// Main-hand result only (splits included). Side bets and insurance are excluded.
export function mainHandSummary(settlements) {
  const main = (settlements || []).filter(x => x.type === 'main');
  const profit = main.reduce((a, b) => a + b.profit, 0);
  return { main, profit, outcome: profit > 0 ? 'win' : profit < 0 ? 'loss' : 'push' };
}

// Center callout headline, based on the main hand vs the dealer.
// Never says DEALER WINS when the player beat the dealer on the main hand.
export function settlementHeadline(settlements, roundNet, info = {}) {
  const { main, profit, outcome } = mainHandSummary(settlements);
  const sidesDiffer = roundNet !== profit;
  const bj = main.length === 1 && main[0].label === 'Blackjack';
  if (outcome === 'win') {
    if (sidesDiffer) return { text: (bj ? 'BLACKJACK' : 'YOU WIN MAIN') + ' (' + signed(profit) + ') · Net ' + signed(roundNet), cls: 'win' };
    if (bj) return { text: 'BLACKJACK!', cls: 'win' };
    return { text: (info.dealerBust ? 'DEALER BUSTS! ' : 'YOU WIN! ') + signed(profit), cls: 'win' };
  }
  if (outcome === 'loss') {
    if (main.length && main.every(m => m.label === 'Bust') && !sidesDiffer) return { text: 'BUST!', cls: 'lose' };
    const who = info.dealerBlackjack ? 'DEALER BLACKJACK' : 'DEALER WINS';
    if (sidesDiffer) return { text: who + ' MAIN (' + signed(profit) + ') · Net ' + signed(roundNet), cls: 'lose' };
    return { text: who + ' ' + signed(profit), cls: 'lose' };
  }
  if (sidesDiffer) return { text: 'PUSH · Net ' + signed(roundNet), cls: 'push' };
  return { text: 'PUSH', cls: 'push' };
}

// Bottom breakdown line. Always names the main-hand payout explicitly.
export function settlementBreakdown(settlements, roundNet) {
  const main = (settlements || []).filter(x => x.type === 'main');
  const sides = (settlements || []).filter(x => x.type !== 'main');
  const bits = [];
  if (main.length === 1) bits.push('Main: ' + main[0].label + ' ' + signed(main[0].profit));
  else main.forEach((m, i) => bits.push('Hand ' + (i + 1) + ': ' + m.label + ' ' + signed(m.profit)));
  for (const x of sides) bits.push(x.label + ' ' + signed(x.profit));
  bits.push('Round net ' + signed(roundNet));
  return bits.join('  ·  ');
}
