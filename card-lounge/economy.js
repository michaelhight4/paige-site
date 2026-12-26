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

  // One round result, from the combined net of every bet settled in that round.
  recordRound(roundNet) {
    const key = roundNet > 0 ? 'handsWon' : roundNet < 0 ? 'handsLost' : 'handsPushed';
    this.session[key] += 1;
    this.career[key] += 1;
    this.session.roundsPlayed += 1;
    this.career.roundsPlayed += 1;
    return key;
  }
}
