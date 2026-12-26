// rules-blackjack.js — Blackjack rules, side-bet paytables and round engine (vault note 02).
// Pure logic, no DOM. The 3D scene and UI call into BlackjackRound; Node tests import it directly.
//
// Table rules: 6-deck shoe, dealer stands on soft 17, blackjack pays 3:2, insurance pays 2:1,
// dealer peeks on Ace and 10-value upcards, split same rank only, resplit to 4 hands,
// split aces get one card each and cannot be resplit, double after split allowed, no surrender.

import { MIN_BET, MAX_BET, settleBet } from './economy.js';

export const SUITS = ['S', 'H', 'D', 'C'];
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const DECKS = 6;
export const MAX_SPLIT_HANDS = 4;
export const SIDE_BETS = ['triple', 'bust', 'lucky7'];

export function card(rank, suit) { return { rank, suit }; }
export function cardId(c) { return c.rank + c.suit; }
export function isRed(c) { return c.suit === 'H' || c.suit === 'D'; }
export function rankValue(rank) {
  if (rank === 'A') return 11;
  if (rank === 'K' || rank === 'Q' || rank === 'J' || rank === '10') return 10;
  return Number(rank);
}
export function isTenValue(c) { return rankValue(c.rank) === 10; }

export function handValue(cards) {
  let total = 0, aces = 0;
  for (const c of cards) { total += rankValue(c.rank); if (c.rank === 'A') aces++; }
  let soft = aces > 0;
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  if (aces === 0) soft = false;
  return { total, soft };
}

export function isNatural(hand) {
  return hand.cards.length === 2 && !hand.fromSplit && handValue(hand.cards).total === 21;
}

export function buildShoe(decks = DECKS) {
  const shoe = [];
  for (let d = 0; d < decks; d++) for (const s of SUITS) for (const r of RANKS) shoe.push(card(r, s));
  return shoe;
}

export function shuffle(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class Shoe {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.forced = []; // test hook: cards dealt first, in order
    this.reset();
  }
  reset() {
    this.cards = shuffle(buildShoe(), this.rng);
    this.cutIndex = Math.floor(this.cards.length * 0.75);
    this.dealt = 0;
    this.cutSeen = false;
  }
  draw() {
    let c;
    if (this.forced.length) c = this.forced.shift();
    else {
      if (this.dealt >= this.cards.length) this.reset();
      c = this.cards[this.dealt++];
      if (this.dealt >= this.cutIndex) this.cutSeen = true;
    }
    return { ...c };
  }
  // Reshuffle after the hand in which the cut card appeared.
  endHand() { if (this.cutSeen) this.reset(); }
}

// ---------- Bet validation (per bet, 100..1000) ----------
export function validateBetAmount(amount, { min = MIN_BET, max = MAX_BET } = {}) {
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, reason: 'Place a bet first.' };
  if (amount < min) return { ok: false, reason: 'Minimum bet is ' + min + '.' };
  if (amount > max) return { ok: false, reason: 'Maximum is ' + max.toLocaleString() + ' per bet.' };
  return { ok: true, reason: '' };
}

// Adding a chip to a spot: the spot total may not pass the per-bet max.
export function canAddChip(current, chip, max = MAX_BET) {
  return current + chip <= max;
}

// ---------- Side-bet paytables (profit multipliers, "X to 1") ----------
export const TRIPLE_MATCH_PAYS = {
  straightFlush: 9, threeOfAKind: 9, straight: 9, flush: 9,
  suitedPair: 25, coloredPair: 12, mixedPair: 6,
};
export const TRIPLE_MATCH_LABELS = {
  straightFlush: 'Straight Flush', threeOfAKind: 'Three of a Kind', straight: 'Straight', flush: 'Flush',
  suitedPair: 'Suited Pair', coloredPair: 'Colored Pair', mixedPair: 'Mixed Pair',
};
export const DEALER_BUST_PAYS = { 3: 1, 4: 2, 5: 9, 6: 50, 7: 100 };
export const LUCKY7_PAYS = { one: 2, two: 25, three: 200, threeSuited: 500 };

function straightRankIndex(rank) { return RANKS.indexOf(rank); } // A=0 ... K=12

function isThreeStraight(cards) {
  const idx = cards.map(c => straightRankIndex(c.rank)).sort((a, b) => a - b);
  if (new Set(idx).size !== 3) return false;
  if (idx[2] - idx[0] === 2 && idx[1] - idx[0] === 1) return true;
  // A-Q-K (ace high)
  return idx[0] === 0 && idx[1] === 11 && idx[2] === 12;
}

// Triple Match: player's first two cards + dealer upcard.
export function evalTripleMatch(p1, p2, up) {
  const three = [p1, p2, up];
  const candidates = [];
  const sameSuit = three.every(c => c.suit === three[0].suit);
  const trips = three.every(c => c.rank === three[0].rank);
  const straight = isThreeStraight(three);
  if (straight && sameSuit) candidates.push('straightFlush');
  if (trips) candidates.push('threeOfAKind');
  if (straight && !sameSuit) candidates.push('straight');
  if (sameSuit && !straight) candidates.push('flush');
  if (p1.rank === p2.rank) {
    if (p1.suit === p2.suit) candidates.push('suitedPair');
    else if (isRed(p1) === isRed(p2)) candidates.push('coloredPair');
    else candidates.push('mixedPair');
  }
  if (!candidates.length) return { win: false, key: null, label: 'No win', multiplier: 0 };
  // Highest single result only.
  candidates.sort((a, b) => TRIPLE_MATCH_PAYS[b] - TRIPLE_MATCH_PAYS[a]);
  const key = candidates[0];
  return { win: true, key, label: TRIPLE_MATCH_LABELS[key], multiplier: TRIPLE_MATCH_PAYS[key] };
}

// Dealer Bust: pays only if the dealer busts; pay depends on dealer's card count.
export function evalDealerBust(dealerCards) {
  const bust = handValue(dealerCards).total > 21;
  if (!bust) return { win: false, key: null, label: 'Dealer did not bust', multiplier: 0, cards: dealerCards.length };
  const n = dealerCards.length;
  const mult = n >= 7 ? DEALER_BUST_PAYS[7] : (DEALER_BUST_PAYS[n] || 0);
  if (!mult) return { win: false, key: null, label: 'Dealer did not bust', multiplier: 0, cards: n };
  return { win: true, key: String(n), label: 'Dealer busts with ' + n + ' cards', multiplier: mult, cards: n };
}

// Lucky 7s: count 7s among player's first two cards + dealer upcard.
export function evalLucky7s(p1, p2, up) {
  const three = [p1, p2, up];
  const sevens = three.filter(c => c.rank === '7');
  if (sevens.length === 0) return { win: false, key: null, label: 'No 7s', multiplier: 0 };
  if (sevens.length === 1) return { win: true, key: 'one', label: 'One 7', multiplier: LUCKY7_PAYS.one };
  if (sevens.length === 2) return { win: true, key: 'two', label: 'Two 7s', multiplier: LUCKY7_PAYS.two };
  if (sevens.every(c => c.suit === sevens[0].suit)) return { win: true, key: 'threeSuited', label: 'Three suited 7s', multiplier: LUCKY7_PAYS.threeSuited };
  return { win: true, key: 'three', label: 'Three 7s', multiplier: LUCKY7_PAYS.three };
}

// ---------- Round engine ----------
// Seats: index 0 is the local human. Other seats are AI tablemates (their chips never touch career stats).
// Phases: 'betting' -> 'insurance' -> 'player' -> 'dealer' -> 'settled'

let handSeq = 1;
function newHand(bet, cards, fromSplit = false, splitAces = false) {
  return { id: handSeq++, bet, cards, fromSplit, splitAces, doubled: false, stood: false, done: false, result: null };
}

export class BlackjackRound {
  constructor({ shoe = new Shoe(), seats = 3 } = {}) {
    this.shoe = shoe;
    this.seatCount = seats;
    this.phase = 'betting';
    this.resetBets();
  }

  resetBets() {
    this.seats = [];
    for (let i = 0; i < this.seatCount; i++) {
      this.seats.push({ index: i, isHuman: i === 0, bets: { main: 0, triple: 0, bust: 0, lucky7: 0 }, hands: [], insurance: 0, insuranceDecided: false, settlements: [], roundNet: 0, active: false });
    }
    this.dealer = [];
    this.dealerHoleRevealed = false;
    this.activeSeat = -1;
    this.activeHand = -1;
    this.phase = 'betting';
    this.events = [];
  }

  seat(i = 0) { return this.seats[i]; }

  // Deal. seatBets: array of bet objects per seat ({main, triple, bust, lucky7}).
  deal(seatBets) {
    this.resetBets();
    seatBets.forEach((b, i) => { if (b && b.main > 0) { this.seats[i].bets = { main: b.main, triple: b.triple || 0, bust: b.bust || 0, lucky7: b.lucky7 || 0 }; this.seats[i].active = true; } });
    const active = this.seats.filter(s => s.active);
    // Two rounds, player cards face up, dealer upcard then hole card.
    for (let r = 0; r < 2; r++) {
      for (const s of active) s.hands[0] ? s.hands[0].cards.push(this.shoe.draw()) : (s.hands[0] = newHand(s.bets.main, [this.shoe.draw()]));
      this.dealer.push(this.shoe.draw());
    }
    this.dealerHoleRevealed = false;
    this.snapshotInitial();
    const up = this.dealer[0];
    if (up.rank === 'A' && this.seats[0].active) {
      this.phase = 'insurance';
      return { phase: this.phase, dealerUp: up };
    }
    return this.afterInsurance();
  }

  dealerHasBlackjack() { return this.dealer.length === 2 && handValue(this.dealer).total === 21; }

  maxInsurance(seatIndex = 0) { return Math.floor(this.seats[seatIndex].bets.main / 2); }

  // amount 0 = decline. Insurance stake must be > 0 and <= half the main bet.
  takeInsurance(amount, seatIndex = 0) {
    if (this.phase !== 'insurance') return { ok: false, reason: 'Insurance is not offered now.' };
    const max = this.maxInsurance(seatIndex);
    if (amount < 0 || amount > max) return { ok: false, reason: 'Insurance can be up to half your main bet (' + max + ').' };
    this.seats[seatIndex].insurance = amount;
    this.seats[seatIndex].insuranceDecided = true;
    return { ok: true, ...this.afterInsurance() };
  }

  afterInsurance() {
    const up = this.dealer[0];
    const peek = up.rank === 'A' || isTenValue(up);
    if (peek && this.dealerHasBlackjack()) {
      this.dealerHoleRevealed = true;
      this.events.push('dealerBlackjack');
      return { phase: this.finishDealer(), dealerBlackjack: true };
    }
    // Naturals stand automatically.
    for (const s of this.seats) if (s.active && isNatural(s.hands[0])) { s.hands[0].done = true; s.hands[0].stood = true; }
    return this.nextTurn(-1, -1);
  }

  currentHand() {
    if (this.phase !== 'player') return null;
    return this.seats[this.activeSeat].hands[this.activeHand];
  }

  nextTurn(seatIdx, handIdx) {
    // advance to next unfinished hand after (seatIdx, handIdx), seats in order
    let s = seatIdx < 0 ? 0 : seatIdx;
    let h = handIdx + 1;
    for (; s < this.seats.length; s++) {
      const seat = this.seats[s];
      if (seat.active) {
        for (; h < seat.hands.length; h++) {
          const hand = seat.hands[h];
          if (!hand.done) {
            this.phase = 'player';
            this.activeSeat = s;
            this.activeHand = h;
            return { phase: 'player', seat: s, hand: h };
          }
        }
      }
      h = 0;
    }
    this.activeSeat = -1;
    this.activeHand = -1;
    return { phase: this.playDealer() };
  }

  legalActions(seatIdx = this.activeSeat, handIdx = this.activeHand, stack = Infinity) {
    const none = { hit: false, stand: false, double: false, split: false, doubleNeedsBorrow: false, splitNeedsBorrow: false };
    if (this.phase !== 'player' || seatIdx !== this.activeSeat || handIdx !== this.activeHand) return none;
    const seat = this.seats[seatIdx];
    const hand = seat.hands[handIdx];
    const two = hand.cards.length === 2;
    const canDoubleCards = two && !hand.splitAces;
    const canSplitCards = two && hand.cards[0].rank === hand.cards[1].rank && seat.hands.length < MAX_SPLIT_HANDS && !(hand.splitAces);
    const dblCost = hand.bet, splCost = hand.bet;
    return {
      hit: !hand.splitAces,
      stand: true,
      double: canDoubleCards && stack >= dblCost,
      split: canSplitCards && stack >= splCost,
      doubleAvailableByCards: canDoubleCards,
      splitAvailableByCards: canSplitCards,
      doubleNeedsBorrow: canDoubleCards && stack < dblCost,
      splitNeedsBorrow: canSplitCards && stack < splCost,
      doubleCost: dblCost,
      splitCost: splCost,
    };
  }

  hit() {
    const hand = this.currentHand();
    if (!hand || hand.splitAces) return { ok: false };
    hand.cards.push(this.shoe.draw());
    const v = handValue(hand.cards).total;
    if (v >= 21) { hand.done = true; return { ok: true, bust: v > 21, ...this.nextTurn(this.activeSeat, this.activeHand) }; }
    return { ok: true, phase: 'player' };
  }

  stand() {
    const hand = this.currentHand();
    if (!hand) return { ok: false };
    hand.done = true; hand.stood = true;
    return { ok: true, ...this.nextTurn(this.activeSeat, this.activeHand) };
  }

  // Caller must already have removed hand.bet from the stack.
  double() {
    const hand = this.currentHand();
    if (!hand || hand.cards.length !== 2 || hand.splitAces) return { ok: false };
    hand.doubled = true;
    hand.bet += hand.bet;
    hand.cards.push(this.shoe.draw());
    hand.done = true;
    return { ok: true, bust: handValue(hand.cards).total > 21, ...this.nextTurn(this.activeSeat, this.activeHand) };
  }

  // Caller must already have removed the split bet (original hand bet) from the stack.
  split() {
    const seat = this.seats[this.activeSeat];
    const hand = this.currentHand();
    if (!hand || hand.cards.length !== 2 || hand.cards[0].rank !== hand.cards[1].rank) return { ok: false };
    if (seat.hands.length >= MAX_SPLIT_HANDS || hand.splitAces) return { ok: false };
    const aces = hand.cards[0].rank === 'A';
    const moved = hand.cards.pop();
    hand.fromSplit = true;
    const nh = newHand(hand.bet, [moved], true, aces);
    if (aces) hand.splitAces = true;
    seat.hands.splice(this.activeHand + 1, 0, nh);
    hand.cards.push(this.shoe.draw());
    nh.cards.push(this.shoe.draw());
    if (aces) { hand.done = true; nh.done = true; }
    else {
      if (handValue(hand.cards).total === 21) hand.done = true;
      if (handValue(nh.cards).total === 21) nh.done = true;
    }
    if (!hand.done) return { ok: true, phase: 'player' };
    return { ok: true, ...this.nextTurn(this.activeSeat, this.activeHand) };
  }

  anyDealerBustBet() { return this.seats.some(s => s.active && s.bets.bust > 0); }
  allPlayerHandsBusted() {
    return this.seats.filter(s => s.active).every(s => s.hands.every(h => handValue(h.cards).total > 21));
  }

  playDealer() {
    this.dealerHoleRevealed = true;
    const allBust = this.allPlayerHandsBusted();
    const anyNatural = this.seats.some(s => s.active && isNatural(s.hands[0]));
    // Dealer draws unless every player hand busted, except when a Dealer Bust side bet is live.
    const skip = allBust && !anyNatural && !this.anyDealerBustBet();
    if (!skip) {
      while (true) {
        const v = handValue(this.dealer);
        if (v.total >= 17) break; // stands on hard and soft 17+
        this.dealer.push(this.shoe.draw());
      }
    }
    return this.finishDealer();
  }

  finishDealer() {
    this.dealerHoleRevealed = true;
    this.phase = 'settled';
    for (const s of this.seats) if (s.active) this.settleSeat(s);
    this.shoe.endHand();
    return 'settled';
  }

  settleSeat(s) {
    const out = [];
    const dealerBJ = this.dealerHasBlackjack();
    const dv = handValue(this.dealer).total;
    const dealerBust = dv > 21;
    // 1. Insurance
    if (s.insurance > 0) {
      const r = dealerBJ ? settleBet(s.insurance, 'win', 2) : settleBet(s.insurance, 'lose');
      out.push({ type: 'insurance', label: 'Insurance', ...r });
    }
    // 2. Main hands (doubles and splits included in hand.bet)
    s.hands.forEach((h, i) => {
      const pv = handValue(h.cards).total;
      const nat = isNatural(h);
      let r, label;
      if (pv > 21) { r = settleBet(h.bet, 'lose'); label = 'Bust'; }
      else if (nat && dealerBJ) { r = settleBet(h.bet, 'push'); label = 'Push'; }
      else if (nat) { r = settleBet(h.bet, 'win', 1.5); label = 'Blackjack'; }
      else if (dealerBJ) { r = settleBet(h.bet, 'lose'); label = 'Dealer Blackjack'; }
      else if (dealerBust) { r = settleBet(h.bet, 'win', 1); label = 'Dealer Busts'; }
      else if (pv > dv) { r = settleBet(h.bet, 'win', 1); label = 'Win'; }
      else if (pv < dv) { r = settleBet(h.bet, 'lose'); label = 'Lose'; }
      else { r = settleBet(h.bet, 'push'); label = 'Push'; }
      h.result = { ...r, label };
      out.push({ type: 'main', handIndex: i, label, doubled: h.doubled, ...r });
    });
    const p1 = s.hands[0].cards[0], p2 = s.hands[0].cards[1], up = this.dealer[0];
    // Note: after a split, hands[0].cards[0] is the first original card; the second original card moved to the new hand.
    const first = s.initialCards || [p1, p2];
    // 3. Triple Match
    if (s.bets.triple > 0) {
      const e = evalTripleMatch(first[0], first[1], up);
      const r = e.win ? settleBet(s.bets.triple, 'win', e.multiplier) : settleBet(s.bets.triple, 'lose');
      out.push({ type: 'triple', label: 'Triple Match: ' + e.label, eval: e, ...r });
    }
    // 4. Lucky 7s
    if (s.bets.lucky7 > 0) {
      const e = evalLucky7s(first[0], first[1], up);
      const r = e.win ? settleBet(s.bets.lucky7, 'win', e.multiplier) : settleBet(s.bets.lucky7, 'lose');
      out.push({ type: 'lucky7', label: 'Lucky 7s: ' + e.label, eval: e, ...r });
    }
    // 5. Dealer Bust
    if (s.bets.bust > 0) {
      const e = evalDealerBust(this.dealer);
      const r = e.win ? settleBet(s.bets.bust, 'win', e.multiplier) : settleBet(s.bets.bust, 'lose');
      out.push({ type: 'bust', label: 'Dealer Bust: ' + e.label, eval: e, ...r });
    }
    s.settlements = out;
    s.roundNet = out.reduce((a, b) => a + b.profit, 0);
    return out;
  }

  // Remember the original two cards before any split moves them.
  snapshotInitial() {
    for (const s of this.seats) if (s.active) s.initialCards = [s.hands[0].cards[0], s.hands[0].cards[1]];
  }
}
