// test/blackjack.test.mjs — Card Lounge Step 1 automated rules + economy tests (vault note 09).
// Run: node --test card-lounge/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { ClassicSession, maxBorrow, borrow, settleBet, CLASSIC_BUY_IN } from '../economy.js';
import {
  BlackjackRound, Shoe, card, handValue, validateBetAmount, canAddChip,
  evalTripleMatch, evalDealerBust, evalLucky7s, buildShoe,
} from '../rules-blackjack.js';

const c = (s) => card(s.slice(0, -1), s.slice(-1));

// Deal order for 3 seats: P1, AI1, AI2, D-up, P2, AI2nd, AI2nd, D-hole, then hits.
function rigged(seq) {
  const shoe = new Shoe(() => 0.5);
  shoe.forced.push(...seq.map(c));
  return shoe;
}
function playRound(seq, bets, actions = [], insurance = null) {
  const round = new BlackjackRound({ shoe: rigged(seq), seats: 3 });
  let r = round.deal([{ main: 0, ...bets }, { main: 100 }, { main: 100 }]);
  if (r.phase === 'insurance') r = round.takeInsurance(insurance || 0);
  for (const a of actions) {
    while (round.phase === 'player' && round.activeSeat !== 0) {
      const h = round.currentHand();
      if (handValue(h.cards).total < 17) round.hit(); else round.stand();
    }
    if (round.phase !== 'player') break;
    if (a === 'hit') round.hit();
    else if (a === 'stand') round.stand();
    else if (a === 'double') round.double();
    else if (a === 'split') round.split();
  }
  while (round.phase === 'player') {
    const h = round.currentHand();
    if (round.activeSeat !== 0 && handValue(h.cards).total < 17) round.hit(); else round.stand();
  }
  return round;
}

// ---------------- Economy ----------------
test('fresh Classic buy-in is 10,000 and does not change Net P/L', () => {
  const s = new ClassicSession();
  assert.equal(s.stack, CLASSIC_BUY_IN);
  assert.equal(s.career.netProfitLoss, 0);
});

test('borrow cap edge cases: stack 0, 9500, 10000, 12500/15000', () => {
  assert.equal(maxBorrow(0), 10000);
  assert.equal(maxBorrow(9500), 500);
  assert.equal(maxBorrow(10000), 0);
  assert.equal(maxBorrow(12500), 0);
  assert.equal(maxBorrow(15000), 0);

  assert.equal(borrow(0, 10000).stack, 10000);
  assert.equal(borrow(0, 10001).ok, false);

  const ok500 = borrow(9500, 500);
  assert.equal(ok500.ok, true); assert.equal(ok500.stack, 10000);
  const bad501 = borrow(9500, 501);
  assert.equal(bad501.ok, false); assert.equal(bad501.stack, 9500);
  assert.match(bad501.reason, /up to 500/);

  assert.equal(borrow(10000, 1).ok, false);
  assert.equal(borrow(12500, 1).ok, false);
  assert.equal(borrow(15000, 100).ok, false);
  assert.equal(borrow(15000, 100).stack, 15000);
  assert.equal(borrow(5000, 0).ok, false);
  assert.equal(borrow(5000, -100).ok, false);
});

test('borrow and buy-in never change Net P/L; loss then borrow keeps net', () => {
  const s = new ClassicSession();
  s.placeStake(100);
  s.recordSettlement(settleBet(100, 'lose'));
  assert.equal(s.stack, 9900);
  assert.equal(s.career.netProfitLoss, -100);
  assert.equal(s.borrow(100).ok, true);
  assert.equal(s.stack, 10000);
  assert.equal(s.career.netProfitLoss, -100);
  s.leave();
  s.join();
  assert.equal(s.stack, 10000);
  assert.equal(s.career.netProfitLoss, -100);
});

test('only winning takes stack above 10,000; borrow stays locked there', () => {
  const s = new ClassicSession();
  s.placeStake(1000);
  s.recordSettlement(settleBet(1000, 'win', 1));
  assert.equal(s.stack, 11000);
  assert.equal(s.career.netProfitLoss, 1000);
  assert.equal(s.maxBorrow(), 0);
  assert.equal(s.borrow(500).ok, false);
  assert.equal(s.stack, 11000);
});

// ---------------- Bet limits ----------------
test('bet limits: 99 rejected, 100 ok, 1000 ok, 1001 rejected', () => {
  assert.equal(validateBetAmount(99).ok, false);
  assert.equal(validateBetAmount(100).ok, true);
  assert.equal(validateBetAmount(1000).ok, true);
  assert.equal(validateBetAmount(1001).ok, false);
  assert.equal(canAddChip(500, 500), true);
  assert.equal(canAddChip(1000, 100), false);
  assert.equal(canAddChip(500, 1000), false);
});

test('double on 1,000 adds 1,000 (round total 2,000 allowed) and pays on 2,000', () => {
  // P: 6,5 = 11 -> double draws 9 = 20. Dealer 10, 7 = 17.
  const r = playRound(['6S','2C','3D','10H','5S','4C','4D','7S','9H'], { main: 1000 }, ['double']);
  const h = r.seats[0].hands[0];
  assert.equal(h.doubled, true);
  assert.equal(h.bet, 2000);
  assert.equal(r.seats[0].roundNet, 2000);
});

test('split on 1,000 adds 1,000; one hand wins, one loses -> round net 0, push', () => {
  // P: 10,10. Split -> hand1 gets 9 = 19, hand2 gets 5 = 15. Dealer 9, 8 = 17.
  const r = playRound(['10S','2C','3D','9H','10H','4C','4D','8S','9D','5C'], { main: 1000 }, ['split', 'stand', 'stand']);
  const s = r.seats[0];
  assert.equal(s.hands.length, 2);
  assert.equal(s.hands[0].bet, 1000);
  assert.equal(s.hands[1].bet, 1000);
  const mains = s.settlements.filter(x => x.type === 'main');
  assert.deepEqual(mains.map(m => m.profit).sort(), [-1000, 1000]);
  assert.equal(s.roundNet, 0);
  const sess = new ClassicSession();
  sess.recordRound(s.roundNet);
  assert.equal(sess.career.handsPushed, 1);
});

test('split only same rank: K + Q cannot split; K + K can', () => {
  const open = (seq) => { const r = new BlackjackRound({ shoe: rigged(seq), seats: 3 }); r.deal([{ main: 100 }, { main: 100 }, { main: 100 }]); return r; };
  let r = open(['KS','2C','3D','9H','QH','4C','4D','8S']);
  assert.equal(r.phase, 'player');
  assert.equal(r.legalActions(undefined, undefined, 10000).splitAvailableByCards, false);
  r = open(['KS','2C','3D','9H','KH','4C','4D','8S']);
  assert.equal(r.legalActions(undefined, undefined, 10000).splitAvailableByCards, true);
  // Ten and King are both 10-value but not the same rank.
  r = open(['10S','2C','3D','9H','KH','4C','4D','8S']);
  assert.equal(r.legalActions(undefined, undefined, 10000).splitAvailableByCards, false);
});

test('resplit up to 4 hands', () => {
  // P: 8,8 -> split, each gets 8 again, resplit twice -> 4 hands, then no more splits.
  const r = playRound(['8S','2C','3D','9H','8H','4C','4D','7S', '8D','5S', '8C','6S', '10S','10H','10D','2H'], { main: 100 }, ['split', 'split', 'split']);
  const s = r.seats[0];
  assert.equal(s.hands.length, 4);
  if (r.phase === 'player') assert.equal(r.legalActions(undefined, undefined, 10000).splitAvailableByCards, false);
});

test('split aces get one card each and cannot hit or resplit; 21 after split pays 1:1', () => {
  // P: A,A split -> hand1 gets K (21), hand2 gets 9 (20). Dealer 9, 8 = 17.
  const r = playRound(['AS','2C','3D','9H','AH','4C','4D','8S','KS','9D'], { main: 100 }, ['split']);
  const s = r.seats[0];
  assert.equal(s.hands.length, 2);
  assert.ok(s.hands.every(h => h.cards.length === 2 && h.done));
  const mains = s.settlements.filter(x => x.type === 'main');
  assert.equal(mains[0].profit, 100); // 1:1, not 3:2
  assert.equal(mains[0].label, 'Win');
  assert.equal(mains[1].profit, 100);
});

// ---------------- Payouts ----------------
test('blackjack pays 3:2 (100 -> +150, 1000 -> +1500)', () => {
  for (const [bet, profit] of [[100, 150], [1000, 1500]]) {
    const r = playRound(['AS','2C','3D','9H','KH','4C','4D','8S'], { main: bet });
    assert.equal(r.phase, 'settled');
    assert.equal(r.seats[0].settlements[0].label, 'Blackjack');
    assert.equal(r.seats[0].roundNet, profit);
  }
});

test('dealer peeks on ten-value upcard: dealer blackjack, player loses', () => {
  const r = playRound(['10S','2C','3D','KH','9H','4C','4D','AS'], { main: 100 });
  assert.equal(r.phase, 'settled');
  assert.equal(r.seats[0].roundNet, -100);
});

test('insurance offered only on Ace; pays 2:1; both blackjack = push + insurance win', () => {
  let r = new BlackjackRound({ shoe: rigged(['AS','2C','3D','AH','KH','4C','4D','KS']), seats: 3 });
  let d = r.deal([{ main: 100 }, { main: 100 }, { main: 100 }]);
  assert.equal(d.phase, 'insurance');
  assert.equal(r.maxInsurance(0), 50);
  assert.equal(r.takeInsurance(51).ok, false);
  r.takeInsurance(50);
  const s = r.seats[0];
  const ins = s.settlements.find(x => x.type === 'insurance');
  const main = s.settlements.find(x => x.type === 'main');
  assert.equal(ins.profit, 100);
  assert.equal(main.outcome, 'push');
  assert.equal(s.roundNet, 100);

  r = new BlackjackRound({ shoe: rigged(['10S','2C','3D','9H','8H','4C','4D','8S']), seats: 3 });
  d = r.deal([{ main: 100 }, { main: 100 }, { main: 100 }]);
  assert.notEqual(d.phase, 'insurance');
});

test('insurance loses when dealer has no blackjack; player then plays', () => {
  const r = playRound(['10S','2C','3D','AH','8H','4C','4D','7S'], { main: 200 }, ['stand'], 100);
  const ins = r.seats[0].settlements.find(x => x.type === 'insurance');
  assert.equal(ins.profit, -100);
});

test('dealer stands on soft 17 and hits hard 16', () => {
  let r = playRound(['10S','2C','3D','AS','9H','4C','4D','6S','5H'], { main: 100 }, ['stand']);
  assert.deepEqual(r.dealer.map(x => x.rank), ['A', '6']);
  r = playRound(['10S','2C','3D','10H','9H','4C','4D','6S','5H'], { main: 100 }, ['stand']);
  assert.equal(r.dealer.length, 3); // hit hard 16
  assert.equal(handValue(r.dealer).total, 19);
  // Soft 18 stands too; hard 15 hits.
  r = playRound(['10S','2C','3D','AS','9H','4C','4D','7S','5H'], { main: 100 }, ['stand']);
  assert.equal(r.dealer.length, 2);
});

test('push returns stake, net 0', () => {
  const r = playRound(['10S','2C','3D','9H','8H','4C','4D','9S'], { main: 100 }, ['stand']);
  assert.equal(r.seats[0].settlements[0].outcome, 'push');
  assert.equal(r.seats[0].roundNet, 0);
});

test('natural blackjack beats dealer 21 made with three cards', () => {
  const r = playRound(['AS','2C','3D','5H','KH','4C','4D','6S','KS'], { main: 100 });
  assert.equal(r.seats[0].settlements[0].label, 'Blackjack');
  assert.equal(r.seats[0].roundNet, 150);
});

// ---------------- Side bets ----------------
test('Triple Match three-card pays 9:1 each', () => {
  assert.equal(evalTripleMatch(c('5H'), c('6H'), c('7H')).key, 'straightFlush');
  assert.equal(evalTripleMatch(c('7H'), c('7S'), c('7D')).key, 'threeOfAKind');
  assert.equal(evalTripleMatch(c('5H'), c('6S'), c('7D')).key, 'straight');
  assert.equal(evalTripleMatch(c('QH'), c('KH'), c('AH')).key, 'straightFlush'); // A high
  assert.equal(evalTripleMatch(c('AH'), c('2S'), c('3D')).key, 'straight'); // A low
  assert.equal(evalTripleMatch(c('2H'), c('9H'), c('KH')).key, 'flush');
  for (const k of ['straightFlush', 'threeOfAKind', 'straight', 'flush']) {
    const e = { straightFlush: evalTripleMatch(c('5H'), c('6H'), c('7H')), threeOfAKind: evalTripleMatch(c('7H'), c('7S'), c('7D')), straight: evalTripleMatch(c('5H'), c('6S'), c('7D')), flush: evalTripleMatch(c('2H'), c('9H'), c('KH')) }[k];
    assert.equal(e.multiplier, 9);
  }
  assert.equal(evalTripleMatch(c('KH'), c('AS'), c('2D')).win, false); // K-A-2 not a straight
});

test('Triple Match pair pays: suited 25, colored 12, mixed 6; best one result only', () => {
  assert.equal(evalTripleMatch(c('8H'), c('8H'), c('2S')).multiplier, 25);
  assert.equal(evalTripleMatch(c('8H'), c('8D'), c('2S')).multiplier, 12);
  assert.equal(evalTripleMatch(c('8H'), c('8S'), c('2S')).multiplier, 6);
  // Suited pair 8H 8H + 9H = straight flush 9:1 AND suited pair 25:1 -> pays 25 only
  const e = evalTripleMatch(c('8H'), c('8H'), c('7H'));
  assert.equal(e.multiplier, 25);
  // Mixed pair (6:1) + flush in hearts (9:1) -> best one result, 9:1
  assert.equal(evalTripleMatch(c('4H'), c('8H'), c('KH')).key, 'flush');
  assert.equal(evalTripleMatch(c('4H'), c('8H'), c('KH')).multiplier, 9);
  // Colored pair (12:1) beats a 9:1 three-card result.
  assert.equal(evalTripleMatch(c('8H'), c('8D'), c('8S')).multiplier, 12);
});

test('Dealer Bust pays by card count; no bust loses', () => {
  const mk = (n, bust) => { const cards = []; for (let i = 0; i < n - 1; i++) cards.push(c('2S')); cards.push(bust ? c('KS') : c('3S')); if (bust && n === 2) { cards[0] = c('KS'); } return cards; };
  assert.equal(evalDealerBust([c('10S'), c('6H'), c('KS')]).multiplier, 1);
  assert.equal(evalDealerBust([c('2S'), c('3H'), c('10S'), c('KS')]).multiplier, 2);
  assert.equal(evalDealerBust([c('2S'), c('2H'), c('5S'), c('3S'), c('KS')]).multiplier, 9);
  assert.equal(evalDealerBust([c('2S'), c('2H'), c('2S'), c('2S'), c('4S'), c('KS')]).multiplier, 50);
  assert.equal(evalDealerBust([c('2S'), c('2H'), c('2S'), c('2S'), c('2S'), c('2S'), c('KS')]).multiplier, 100);
  assert.equal(evalDealerBust([c('2S'), c('2H'), c('2S'), c('2S'), c('2S'), c('2S'), c('2S'), c('KS')]).multiplier, 100);
  assert.equal(evalDealerBust([c('10S'), c('9H')]).win, false);
  assert.equal(evalDealerBust([c('AS'), c('KS')]).win, false);
  void mk;
});

test('Lucky 7s pays: one 2:1, two 25:1, three 200:1, three suited 500:1', () => {
  assert.equal(evalLucky7s(c('7H'), c('2S'), c('KD')).multiplier, 2);
  assert.equal(evalLucky7s(c('7H'), c('7S'), c('KD')).multiplier, 25);
  assert.equal(evalLucky7s(c('7H'), c('7S'), c('7D')).multiplier, 200);
  assert.equal(evalLucky7s(c('7H'), c('7H'), c('7H')).multiplier, 500);
  assert.equal(evalLucky7s(c('8H'), c('2S'), c('KD')).win, false);
});

test('side bets settle in a round and count toward Net P/L; dealer finishes for Dealer Bust even if player busts', () => {
  // P: 10, 6 = 16 hit K bust. Side: bust 100. Dealer 10, 6 -> draws K = bust with 3 cards -> 1:1.
  // P: 10,6 = 16, hits K = bust. AI seats draw 9C, 9D on their turns. Dealer 10,6 = 16 draws K = bust with 3 cards.
  const r = playRound(['10S','KC','KD','10H','6H','QC','QD','6S','KS','KH'], { main: 100, bust: 100 }, ['hit']);
  const s = r.seats[0];
  const db = s.settlements.find(x => x.type === 'bust');
  assert.ok(r.dealer.length >= 3, 'dealer played out');
  assert.equal(db.profit, 100);
  assert.equal(s.settlements.find(x => x.type === 'main').profit, -100);
  assert.equal(s.roundNet, 0);
});

test('Lucky 7s + Triple Match settle from initial cards in a round', () => {
  // P: 7H, 7H. Dealer up 7H -> three suited 7s 500:1; Triple Match three of a kind 9:1 vs suited pair 25:1 -> 25.
  const r = playRound(['7H','2C','3D','7H','7H','4C','4D','9S'], { main: 100, lucky7: 100, triple: 100 });
  const s = r.seats[0];
  assert.equal(s.settlements.find(x => x.type === 'lucky7').profit, 50000);
  assert.equal(s.settlements.find(x => x.type === 'triple').profit, 2500);
});

test('6-deck shoe has 312 cards', () => {
  assert.equal(buildShoe().length, 312);
});

// ---------------- Net P/L across a session ----------------
test('hand-by-hand Net P/L: win, loss, push, blackjack, double, split, borrow', () => {
  const sess = new ClassicSession();
  const apply = (r) => { for (const x of r.seats[0].settlements) sess.recordSettlement(x); sess.recordRound(r.seats[0].roundNet); };
  const stake = (n) => sess.placeStake(n);

  // win 100
  stake(100); apply(playRound(['10S','2C','3D','9H','9H','4C','4D','8S'], { main: 100 }, ['stand']));
  assert.equal(sess.career.netProfitLoss, 100);
  // loss 100
  stake(100); apply(playRound(['10S','2C','3D','10H','6H','4C','4D','9S'], { main: 100 }, ['stand']));
  assert.equal(sess.career.netProfitLoss, 0);
  // push
  stake(100); apply(playRound(['10S','2C','3D','9H','8H','4C','4D','9S'], { main: 100 }, ['stand']));
  assert.equal(sess.career.netProfitLoss, 0);
  // blackjack 200
  stake(200); apply(playRound(['AS','2C','3D','9H','KH','4C','4D','8S'], { main: 200 }));
  assert.equal(sess.career.netProfitLoss, 300);
  // double win: 500 + 500
  stake(500); let r = playRound(['6S','2C','3D','10H','5S','4C','4D','7S','9H'], { main: 500 }, ['double']);
  stake(500); apply(r);
  assert.equal(sess.career.netProfitLoss, 1300);
  // lose 1000 then borrow back
  stake(1000); apply(playRound(['10S','2C','3D','10H','6H','4C','4D','9S'], { main: 1000 }, ['stand']));
  assert.equal(sess.career.netProfitLoss, 300);
  const before = sess.stack;
  if (sess.maxBorrow() > 0) sess.borrow(sess.maxBorrow());
  assert.equal(sess.career.netProfitLoss, 300);
  assert.ok(sess.stack >= before);
  assert.equal(sess.career.roundsPlayed, 6);
  assert.equal(sess.career.handsWon + sess.career.handsLost + sess.career.handsPushed, 6);
});

test('main hand WIN + losing side bets -> net negative: headline never says DEALER WINS, W/L/P records a Win, Net P/L is combined net', async () => {
  const { settlementHeadline, settlementBreakdown, mainHandSummary } = await import('../economy.js');
  // P: A,8 = soft 19. Double draws K -> soft 19. Dealer 10,7 = 17. Sides 1,000 each all lose.
  const r = playRound(['AS','2C','3D','10H','8H','4C','4D','7S','KH'], { main: 1000, triple: 1000, lucky7: 1000, bust: 1000 }, ['double']);
  const s = r.seats[0];
  const main = s.settlements.filter(x => x.type === 'main');
  assert.equal(main.length, 1);
  assert.equal(main[0].label, 'Win');
  assert.equal(main[0].profit, 2000);
  assert.equal(s.hands[0].doubled, true);
  assert.equal(handValue(s.hands[0].cards).total, 19);
  assert.equal(handValue(r.dealer).total, 17);
  const sides = s.settlements.filter(x => x.type !== 'main');
  assert.equal(sides.length, 3);
  assert.ok(sides.every(x => x.profit === -1000));
  assert.equal(s.roundNet, -1000);

  const head = settlementHeadline(s.settlements, s.roundNet, { dealerBust: false, dealerBlackjack: false });
  assert.ok(!/DEALER WINS/.test(head.text), head.text);
  assert.equal(head.text, 'YOU WIN MAIN (+2,000) · Net −1,000');
  assert.equal(head.cls, 'win');
  const line = settlementBreakdown(s.settlements, s.roundNet);
  assert.ok(line.startsWith('Main: Win +2,000'), line);
  assert.ok(line.includes('Round net −1,000'), line);

  const sess = new ClassicSession();
  sess.placeStake(4000);
  for (const x of s.settlements) sess.recordSettlement(x);
  sess.recordRound(s.roundNet, s.settlements);
  assert.equal(sess.career.handsWon, 1);
  assert.equal(sess.career.handsLost, 0);
  assert.equal(sess.career.handsPushed, 0);
  assert.equal(sess.career.netProfitLoss, -1000);
  assert.equal(sess.session.netProfitLoss, -1000);
  assert.equal(mainHandSummary(s.settlements).outcome, 'win');

  // Opposite case: main hand loses but winning side bets make the net positive -> still a Loss, no YOU WIN.
  const loseMain = [{ type: 'main', label: 'Lose', profit: -100 }, { type: 'triple', label: 'Triple Match: Flush', profit: 900 }];
  const h2 = settlementHeadline(loseMain, 800, {});
  assert.ok(!/YOU WIN/.test(h2.text), h2.text);
  const s2 = new ClassicSession();
  s2.recordRound(800, loseMain);
  assert.equal(s2.career.handsLost, 1);
  assert.equal(s2.career.handsWon, 0);
});
