// main.js — Card Lounge controller. Wires the lobby, the Blackjack Classic table, the 3D scene and the HUD.
// Rules: rules-blackjack.js · Economy: economy.js · Storage: profile-store.js · Rendering: scene-3d.js
import { LoungeScene, seatSpots, texToWorld } from './scene-3d.js';
import { BlackjackRound, Shoe, handValue, isNatural, validateBetAmount, canAddChip, SIDE_BETS } from './rules-blackjack.js';
import { ClassicSession, MIN_BET, MAX_BET, maxBorrow } from './economy.js';
import { loadProfile, saveProfile, loadStats, saveStats, FELTS, CARD_BACKS, CHARACTERS } from './profile-store.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString();
const num = (n) => n.toLocaleString();
const sleep = (ms) => new Promise(r => setTimeout(r, window.__clFast ? Math.min(ms, 30) : ms));

const SPOT_NAMES = { main: 'Main', triple: 'Triple Match', lucky7: 'Lucky 7s', bust: 'Dealer Bust' };
const SPOT_TIPS = {
  main: 'Main bet: 100–1,000. Beat the dealer without going over 21.',
  triple: 'Triple Match: your first 2 cards + dealer upcard. Straight flush / trips / straight / flush 9:1, suited pair 25:1, colored pair 12:1, mixed pair 6:1.',
  lucky7: 'Lucky 7s: count 7s in your first 2 cards + dealer upcard. One 7 = 2:1, two 7s = 25:1, three 7s = 200:1, three suited 7s = 500:1.',
  bust: 'Dealer Bust: pays only if the dealer busts. 3 cards 1:1, 4 cards 2:1, 5 cards 9:1, 6 cards 50:1, 7+ cards 100:1.',
};

const profile = loadProfile();
const session = new ClassicSession(loadStats('blackjack'));
const shoe = new Shoe();
const round = new BlackjackRound({ shoe, seats: 3 });

let scene = null;
let bets = { main: 0, triple: 0, bust: 0, lucky7: 0 };
let lastBets = null;
let selectedChip = 100;
let uiPhase = 'lobby'; // lobby | betting | dealing | insurance | player | dealer | settled
let aiBets = [];
let pendingBorrowFor = null;
const log = [];

// ---------------- Lobby ----------------
$('play-bj-classic').addEventListener('click', () => joinTable());
$('btn-lobby').addEventListener('click', () => leaveTable());

async function joinTable() {
  $('lobby').classList.add('hidden');
  $('hud').classList.remove('hidden');
  if (!scene) {
    scene = new LoungeScene($('stage'));
    scene.onSpotClick = (spot) => onSpot(spot);
    window.__scene = scene;
  }
  scene.setFeltTheme(FELTS.find(f => f.id === profile.felt));
  scene.setCardBack(CARD_BACKS.find(b => b.id === profile.cardBack));
  await scene.loadCharacters(profile.character);
  // Fresh buy-in every time you join a Classic table.
  session.career = loadStats('blackjack');
  session.join();
  startBetting(true);
}

function leaveTable() {
  // Leaving mid-hand auto-stands every unfinished hand, then settles, before the stack is discarded.
  if (round.phase === 'insurance') round.takeInsurance(0);
  let guard = 0;
  while (round.phase === 'player' && guard++ < 20) {
    if (round.activeSeat === 0) round.stand(); else aiPlayStep();
  }
  if (round.phase === 'settled' && uiPhase !== 'settled' && uiPhase !== 'betting') applySettlement();
  session.leave();
  $('hud').classList.add('hidden');
  $('lobby').classList.remove('hidden');
  uiPhase = 'lobby';
}

// ---------------- Betting ----------------
function startBetting() {
  round.resetBets();
  bets = { main: 0, triple: 0, bust: 0, lucky7: 0 };
  uiPhase = 'betting';
  scene.clearCards(); scene.clearChips();
  scene.setGlow('betting');
  show('betbar'); hide('actionbar'); hide('insurance'); hide('nextbar');
  $('badges').innerHTML = '';
  setStep('Step 1 of 3 — Place your bet');
  callout('PLACE YOUR BETS', '', 1600);
  updateBetUI();
  updateStats();
}

function committed() { return bets.main + bets.triple + bets.bust + bets.lucky7; }

function onSpot(spot) {
  if (uiPhase !== 'betting') return;
  addChipToSpot(spot, selectedChip);
}

function addChipToSpot(spot, chip) {
  if (uiPhase !== 'betting') return { ok: false };
  if (spot !== 'main' && bets.main === 0) return fail('Place your main bet first. Side bets need a main bet.');
  if (!canAddChip(bets[spot], chip)) return fail(SPOT_NAMES[spot] + ' max is ' + num(MAX_BET) + ' per bet.');
  if (session.stack < chip) {
    if (session.maxBorrow() > 0) { openBorrow('You need ' + num(chip) + ' chips for that.'); }
    return fail('Not enough chips. Borrow up to ' + num(session.maxBorrow()) + ' for free.');
  }
  session.placeStake(chip);
  bets[spot] += chip;
  updateBetUI(); updateStats();
  return { ok: true };
}

function fail(msg) { setPrompt(msg, true); return { ok: false, reason: msg }; }

function clearBets() {
  if (uiPhase !== 'betting') return;
  session.refundStake(committed());
  bets = { main: 0, triple: 0, bust: 0, lucky7: 0 };
  updateBetUI(); updateStats();
}

function rebet() {
  if (uiPhase !== 'betting' || !lastBets) return;
  clearBets();
  for (const spot of ['main', 'triple', 'lucky7', 'bust']) {
    let left = lastBets[spot];
    while (left >= 100) { const chip = left >= 1000 ? 1000 : left >= 500 ? 500 : 100; if (!addChipToSpot(spot, chip).ok) break; left -= chip; }
  }
}

function updateBetUI() {
  for (const spot of ['main', 'triple', 'lucky7', 'bust']) {
    document.querySelector('[data-amt="' + spot + '"]').textContent = num(bets[spot]);
  }
  const v = validateBetAmount(bets.main);
  $('btn-deal').disabled = !(uiPhase === 'betting' && v.ok);
  $('btn-rebet').disabled = !lastBets;
  document.querySelectorAll('.chip').forEach(c => c.classList.toggle('selected', Number(c.dataset.chip) === selectedChip));
  renderBetChips();
  if (uiPhase === 'betting') {
    scene.setGlow(bets.main > 0 ? 'main-done' : 'betting');
    if (bets.main === 0) setPrompt('Click a chip, then click the glowing MAIN circle to bet 100–1,000');
    else if (!v.ok) setPrompt(v.reason);
    else setPrompt('Main bet ' + num(bets.main) + '. Side spots are optional. Press Deal when ready.');
  }
}

function renderBetChips() {
  scene.clearChips();
  const spots = seatSpots(0);
  for (const spot of ['main', 'triple', 'lucky7', 'bust']) if (bets[spot]) scene.addChipStack(bets[spot], spots[spot].world.x, spots[spot].world.z);
  if (uiPhase !== 'betting') {
    // show chips on the hands during play
    round.seats.forEach((s, i) => {
      if (!s.active) return;
      const sp = seatSpots(i);
      if (i !== 0) scene.addChipStack(s.bets.main, sp.main.world.x, sp.main.world.z);
      for (const side of SIDE_BETS) if (s.bets[side]) scene.addChipStack(s.bets[side], sp[side].world.x, sp[side].world.z);
      if (i === 0) {
        scene.addChipStack(s.bets.main, sp.main.world.x, sp.main.world.z);
        s.hands.forEach((h, hi) => {
          if (hi > 0) { const p = handCardAnchor(i, hi, s.hands.length); scene.addChipStack(s.hands[0].bet, p.x + 0.55, p.z + 0.1); }
          if (h.doubled) { const p = handCardAnchor(i, hi, s.hands.length); scene.addChipStack(h.bet / 2, p.x - 0.55, p.z + 0.1); }
        });
        if (s.insurance) { const p = texToWorld(1500, 560); scene.addChipStack(s.insurance, p.x, p.z); }
      }
    });
  }
}

document.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { selectedChip = Number(c.dataset.chip); updateBetUI(); }));
document.querySelectorAll('.spot-btn').forEach(b => {
  b.addEventListener('click', () => { hideTip(); onSpot(b.dataset.spot); });
  b.addEventListener('mouseenter', (e) => showTip(SPOT_TIPS[b.dataset.spot], e));
  b.addEventListener('mouseleave', hideTip);
});
$('btn-clear').addEventListener('click', clearBets);
$('btn-rebet').addEventListener('click', rebet);
$('btn-deal').addEventListener('click', () => deal());

// ---------------- Deal ----------------
function aiBetFor(i) {
  const main = [100, 200, 300, 500][Math.floor(Math.random() * 4)];
  return { main, triple: 0, bust: 0, lucky7: 0 };
}

async function deal() {
  if (uiPhase !== 'betting') return;
  const v = validateBetAmount(bets.main);
  if (!v.ok) return fail(v.reason);
  lastBets = { ...bets };
  uiPhase = 'dealing';
  scene.setGlow('off');
  hide('betbar');
  setPrompt('');
  setStep('Step 2 of 3 — Cards are dealt');
  aiBets = [null, aiBetFor(1), aiBetFor(2)];
  const res = round.deal([{ ...bets }, aiBets[1], aiBets[2]]);
  renderBetChips();
  await animateDeal();
  if (res.phase === 'insurance') {
    uiPhase = 'insurance';
    show('insurance');
    const max = round.maxInsurance(0);
    $('ins-amt').textContent = '(' + num(max) + ')';
    callout('DEALER SHOWS ACE!', '', 2200);
    setStep('Insurance? Pays 2:1 if the dealer has Blackjack');
    renderBadges();
    return;
  }
  await continueAfterDeal(res);
}

async function animateDeal() {
  scene.clearCards();
  // Reveal cards in dealing order with a short delay.
  const seq = [];
  for (let r = 0; r < 2; r++) {
    round.seats.forEach((s, i) => { if (s.active) seq.push({ seat: i, idx: r }); });
    seq.push({ dealer: true, idx: r });
  }
  for (let k = 1; k <= seq.length; k++) {
    renderCards(k, seq);
    await sleep(140);
  }
  renderCards();
  renderBadges();
}

async function continueAfterDeal(res) {
  hide('insurance');
  if (res.dealerBlackjack) {
    callout('DEALER HAS BLACKJACK', 'lose', 2000);
    renderCards(); renderBadges();
    await sleep(900);
    return settleAndShow();
  }
  if (res.phase === 'player') return beginTurn();
  if (res.phase === 'settled') { renderCards(); return settleAndShow(); }
}

$('ins-take').addEventListener('click', async () => {
  if (uiPhase !== 'insurance') return;
  const amt = round.maxInsurance(0);
  if (session.stack < amt) {
    if (session.maxBorrow() >= amt - session.stack) openBorrow('Borrow to take insurance, or choose No Insurance.');
    else return fail('Not enough chips for insurance.');
    if (session.stack < amt) return;
  }
  session.placeStake(amt);
  const r = round.takeInsurance(amt);
  renderBetChips(); updateStats();
  await continueAfterDeal(r);
});
$('ins-decline').addEventListener('click', async () => {
  if (uiPhase !== 'insurance') return;
  const r = round.takeInsurance(0);
  await continueAfterDeal(r);
});

// ---------------- Turns ----------------
async function beginTurn() {
  if (round.phase !== 'player') return dealerFinish();
  if (round.activeSeat !== 0) {
    uiPhase = 'dealer';
    hide('actionbar');
    setStep('Tablemates are playing');
    await sleep(500);
    while (round.phase === 'player' && round.activeSeat !== 0) { aiPlayStep(); renderCards(); renderBadges(); await sleep(550); }
    if (round.phase === 'player') return beginTurn();
    return dealerFinish();
  }
  uiPhase = 'player';
  show('actionbar');
  callout(round.seats[0].hands.length > 1 ? 'HAND ' + (round.activeHand + 1) + ' — YOUR TURN' : 'YOUR TURN', '', 1200);
  setStep('Step 2 of 3 — Hit, Stand' + (round.legalActions(undefined, undefined, session.stack).doubleAvailableByCards ? ', Double' : '') + (round.legalActions(undefined, undefined, session.stack).splitAvailableByCards ? ' or Split' : ''));
  updateActions();
  renderCards(); renderBadges();
}

// Basic strategy-ish AI for tablemates. Their chips never touch the human's stats.
function aiPlayStep() {
  const hand = round.currentHand();
  if (!hand) return;
  const v = handValue(hand.cards);
  if (v.total < 17 || (v.soft && v.total === 17 && false)) round.hit();
  else round.stand();
}

function updateActions() {
  const la = round.legalActions(undefined, undefined, session.stack);
  const hand = round.currentHand();
  $('act-hit').disabled = !la.hit;
  $('act-stand').disabled = !la.stand;
  const dbl = $('act-double'), spl = $('act-split');
  dbl.classList.toggle('hidden-act', !la.doubleAvailableByCards);
  spl.classList.toggle('hidden-act', !la.splitAvailableByCards);
  dbl.disabled = !(la.double || la.doubleNeedsBorrow);
  spl.disabled = !(la.split || la.splitNeedsBorrow);
  $('double-help').textContent = la.doubleNeedsBorrow ? (session.maxBorrow() >= la.doubleCost - session.stack ? 'Borrow to double' : 'Not enough chips') : '2x bet, 1 card';
  if (la.doubleNeedsBorrow && session.maxBorrow() < la.doubleCost - session.stack) dbl.disabled = true;
  $('split-help').textContent = la.splitNeedsBorrow ? (session.maxBorrow() >= la.splitCost - session.stack ? 'Borrow to split' : 'Not enough chips') : 'Play 2 hands (+' + num(la.splitCost || 0) + ')';
  if (la.splitNeedsBorrow && session.maxBorrow() < la.splitCost - session.stack) spl.disabled = true;
  if (hand) $('stand-help').textContent = 'Keep ' + handValue(hand.cards).total;
  setPrompt(handHint(hand, la));
}

function handHint(hand, la) {
  if (!hand) return '';
  if (la.splitAvailableByCards) return 'You have a pair — Split plays them as two separate hands, each with its own bet.';
  if (la.doubleAvailableByCards) {
    const v = handValue(hand.cards);
    if (!v.soft && (v.total === 10 || v.total === 11)) return 'Strong total for Double: double your bet and take exactly one card.';
  }
  const v = handValue(hand.cards);
  if (v.total <= 11) return 'You cannot bust with a Hit on ' + v.total + '.';
  return '';
}

async function afterPlayerAction(r) {
  renderCards(); renderBetChips(); renderBadges(); updateStats();
  const hand = round.seats[0].hands.find(h => handValue(h.cards).total > 21 && !h.bustShown);
  if (hand) { hand.bustShown = true; callout('BUST!', 'lose', 1300); await sleep(700); }
  if (round.phase === 'player') return beginTurn();
  hide('actionbar');
  return dealerFinish();
}

$('act-hit').addEventListener('click', () => { if (uiPhase === 'player' && round.activeSeat === 0) afterPlayerAction(round.hit()); });
$('act-stand').addEventListener('click', () => { if (uiPhase === 'player' && round.activeSeat === 0) afterPlayerAction(round.stand()); });
$('act-double').addEventListener('click', () => {
  if (uiPhase !== 'player' || round.activeSeat !== 0) return;
  const hand = round.currentHand();
  if (session.stack < hand.bet) { openBorrow('Borrow ' + num(hand.bet - session.stack) + ' to double.', 'double'); return; }
  session.placeStake(hand.bet);
  afterPlayerAction(round.double());
});
$('act-split').addEventListener('click', () => {
  if (uiPhase !== 'player' || round.activeSeat !== 0) return;
  const hand = round.currentHand();
  if (session.stack < hand.bet) { openBorrow('Borrow ' + num(hand.bet - session.stack) + ' to split.', 'split'); return; }
  session.placeStake(hand.bet);
  callout('SPLIT!', '', 1100);
  afterPlayerAction(round.split());
});

async function dealerFinish() {
  uiPhase = 'dealer';
  hide('actionbar');
  setStep('Step 3 of 3 — Dealer plays');
  setPrompt('');
  // Dealer drawing already happened inside the engine; reveal card by card.
  const total = round.dealer.length;
  for (let k = 2; k <= total; k++) { renderCards(undefined, undefined, k); await sleep(450); }
  renderCards(); renderBadges();
  await sleep(300);
  settleAndShow();
}

// ---------------- Settlement ----------------
function applySettlement() {
  const s = round.seats[0];
  for (const r of s.settlements) session.recordSettlement(r);
  session.recordRound(s.roundNet);
  saveStats(session.career, 'blackjack');
  log.push({ settlements: s.settlements.map(x => ({ type: x.type, label: x.label, stake: x.stake, profit: x.profit })), roundNet: s.roundNet, stack: session.stack, sessionNet: session.session.netProfitLoss, careerNet: session.career.netProfitLoss });
}

function settleAndShow() {
  uiPhase = 'settled';
  applySettlement();
  hide('actionbar'); hide('insurance');
  show('nextbar');
  setStep('Step 3 of 3 — Hand settled');
  const s = round.seats[0];
  const main = s.settlements.filter(x => x.type === 'main');
  let text, cls;
  const dv = handValue(round.dealer).total;
  if (main.length === 1 && main[0].label === 'Blackjack') { text = 'BLACKJACK! ' + fmt(main[0].profit); cls = 'win'; }
  else if (main.every(m => m.label === 'Bust')) { text = 'BUST! ' + fmt(s.roundNet); cls = 'lose'; }
  else if (s.roundNet > 0) { text = (dv > 21 ? 'DEALER BUSTS! ' : 'YOU WIN! ') + fmt(s.roundNet); cls = 'win'; }
  else if (s.roundNet < 0) { text = (round.dealerHasBlackjack() ? 'DEALER BLACKJACK ' : 'DEALER WINS ') + fmt(s.roundNet); cls = 'lose'; }
  else { text = 'PUSH'; cls = 'push'; }
  callout(text, cls, 6000);
  const sides = s.settlements.filter(x => x.type !== 'main');
  const handBits = main.length > 1 ? main.map((m, i) => 'Hand ' + (i + 1) + ': ' + m.label + ' ' + fmt(m.profit)).join('  ·  ') + '   ·   ' : '';
  setPrompt(handBits + (sides.length ? sides.map(x => x.label + ' ' + fmt(x.profit)).join('  ·  ') + '   ·   ' : '') + 'Round net ' + fmt(s.roundNet));
  renderCards(); renderBadges(); renderBetChips();
  updateStats();
}

$('btn-next').addEventListener('click', () => { if (uiPhase === 'settled') startBetting(); });

// ---------------- Rendering ----------------
function handCardAnchor(seatIdx, handIdx, handCount) {
  const sp = seatSpots(seatIdx);
  const f = sp.frame;
  // cards sit toward the dealer from the side spots
  const ly = 330; // toward the dealer along the frame's up axis
  const spread = handCount > 1 ? (handIdx - (handCount - 1) / 2) * (handCount > 2 ? 260 : 420) : 0;
  const px = f.x + f.rx * spread + f.ux * ly;
  const py = f.y + f.ry * spread + f.uy * ly;
  return { ...texToWorld(px, py), rot: -f.rot };
}

function renderCards(limit, seq, dealerLimit) {
  scene.clearCards();
  let shown = 0;
  const allow = () => limit === undefined || shown++ < limit;
  const revealDealer = round.dealerHoleRevealed;
  if (limit !== undefined && seq) {
    for (const item of seq.slice(0, limit)) {
      if (item.dealer) placeDealerCard(item.idx, revealDealer);
      else placeSeatCard(item.seat, 0, item.idx);
    }
    return;
  }
  round.seats.forEach((s, i) => {
    if (!s.active) return;
    s.hands.forEach((h, hi) => h.cards.forEach((c, ci) => placeSeatCard(i, hi, ci, h, s.hands.length)));
  });
  round.dealer.forEach((c, di) => { if (dealerLimit === undefined || di < dealerLimit) placeDealerCard(di, revealDealer); });
}

function placeSeatCard(seatIdx, handIdx, cardIdx, hand, handCount) {
  const s = round.seats[seatIdx];
  hand = hand || s.hands[handIdx];
  handCount = handCount || s.hands.length;
  const a = handCardAnchor(seatIdx, handIdx, handCount);
  const off = (cardIdx - (hand.cards.length - 1) / 2) * 0.2;
  scene.addCard(hand.cards[cardIdx], a.x + off, a.z - cardIdx * 0.05, cardIdx, a.rot, false);
}

function placeDealerCard(di, reveal) {
  const p = texToWorld(1500, 470);
  const n = reveal ? round.dealer.length : 2;
  const off = (di - (n - 1) / 2) * 0.42;
  scene.addCard(round.dealer[di], p.x + off, p.z, di, 0, di === 1 && !reveal);
}

function badgeText(hand) {
  const v = handValue(hand.cards);
  if (v.total > 21) return ['Bust', 'bust'];
  if (isNatural(hand)) return ['Blackjack! 21', 'bj'];
  if (hand.cards.length === 2 && hand.cards[0].rank === hand.cards[1].rank && !hand.fromSplit) return ['Pair of ' + hand.cards[0].rank + 's — Split Ready!', ''];
  if (v.soft && v.total < 21) return ['Soft ' + v.total + ' (' + (v.total - 10) + ' / ' + v.total + ')', ''];
  return ['Hard ' + v.total, ''];
}

function renderBadges() {
  const box = $('badges');
  box.innerHTML = '';
  if (uiPhase === 'betting' || uiPhase === 'lobby') return;
  round.seats.forEach((s, i) => {
    if (!s.active) return;
    s.hands.forEach((h, hi) => {
      const a = handCardAnchor(i, hi, s.hands.length);
      const p = scene.project(a.x, 0.05, a.z + 0.66); // badge sits on the player side of the cards, clear of the center rules text
      const [txt, cls] = badgeText(h);
      const el = document.createElement('div');
      el.className = 'badge ' + cls + (round.phase === 'player' && round.activeSeat === i && round.activeHand === hi ? ' active' : '');
      const res = h.result && uiPhase === 'settled' ? h.result.label : '';
      el.textContent = (s.hands.length > 1 ? 'H' + (hi + 1) + ': ' : '') + txt + (res && res !== txt ? ' · ' + res : '');
      let bx = p.x, by = p.y - 6;
      if (i === 0 && s.hands.length > 1) {
        // split hands: badge below its own hand, toward the player, clear of the cards
        const outward = (hi - (s.hands.length - 1) / 2) * 1.3;
        const above = scene.project(a.x + outward, 0.05, a.z - 0.58);
        bx = above.x; by = above.y - 4;
      } else if (i === 0 && s.hands.length === 1) {
        // local player's single hand: badge sits to the left of the cards, clear of cards and center rules text
        const side = scene.project(a.x - 2.05, 0.05, a.z);
        bx = side.x; by = side.y + 12;
      }
      el.style.left = bx + 'px'; el.style.top = by + 'px';
      el.dataset.testid = 'badge-' + i + '-' + hi;
      box.appendChild(el);
    });
  });
  if (round.dealer.length) {
    const p0 = texToWorld(1500, 470);
    const p = scene.project(p0.x, 0.05, p0.z - 0.62);
    const el = document.createElement('div');
    el.className = 'badge dealer';
    if (round.dealerHoleRevealed) { const v = handValue(round.dealer); el.textContent = 'Dealer ' + v.total + (v.total > 21 ? ' · Bust' : ''); }
    else el.textContent = 'Dealer shows ' + (round.dealer[0].rank === 'A' ? 'Ace' : round.dealer[0].rank);
    el.style.left = p.x + 'px'; el.style.top = (p.y - 6) + 'px';
    el.dataset.testid = 'badge-dealer';
    box.appendChild(el);
  }
}
window.addEventListener('resize', () => setTimeout(renderBadges, 50));

// ---------------- HUD helpers ----------------
let calloutTimer = null;
function callout(text, cls = '', ms = 1800) {
  const el = $('callout');
  el.textContent = text;
  el.className = 'callout show ' + cls;
  clearTimeout(calloutTimer);
  calloutTimer = setTimeout(() => el.classList.remove('show'), window.__clFast ? Math.max(ms, 1500) : ms);
}
function setPrompt(text, isError = false) { const p = $('prompt'); p.textContent = text || ''; p.style.color = isError ? '#ffb3b3' : ''; }
function setStep(text) { $('step-banner').textContent = text; }
function show(id) { $(id).classList.remove('hidden'); }
function hide(id) { $(id).classList.add('hidden'); }

function updateStats() {
  $('stat-stack').textContent = num(session.stack);
  for (const [id, v] of [['stat-session', session.session.netProfitLoss], ['stat-career', session.career.netProfitLoss]]) {
    $(id).textContent = fmt(v); $(id).className = v > 0 ? 'pos' : v < 0 ? 'neg' : '';
  }
  const c = session.career;
  $('stat-wlp').textContent = c.handsWon + ' / ' + c.handsLost + ' / ' + c.handsPushed;
  const mb = session.maxBorrow();
  $('btn-borrow').disabled = mb <= 0 || uiPhase === 'lobby';
  $('borrow-hint').textContent = mb > 0 ? 'Free borrow up to ' + num(mb) : 'Borrow locked at 10,000+';
}

// ---------------- Borrow ----------------
function openBorrow(reason = '', then = null) {
  pendingBorrowFor = then;
  const mb = session.maxBorrow();
  $('borrow-info').textContent = (reason ? reason + ' ' : '') + 'Your stack is ' + num(session.stack) + '. You can borrow up to ' + num(mb) + '.';
  $('borrow-amount').value = mb > 0 ? Math.min(mb, 1000) : 0;
  $('borrow-amount').max = mb;
  $('borrow-error').textContent = mb > 0 ? '' : 'Borrowing is locked while your stack is 10,000 or more.';
  $('borrow-confirm').disabled = mb <= 0;
  show('borrow-modal');
}
$('btn-borrow').addEventListener('click', () => openBorrow());
$('borrow-cancel').addEventListener('click', () => hide('borrow-modal'));
$('borrow-max').addEventListener('click', () => { $('borrow-amount').value = session.maxBorrow(); });
$('borrow-confirm').addEventListener('click', () => {
  const amt = Number($('borrow-amount').value);
  const r = session.borrow(amt);
  if (!r.ok) { $('borrow-error').textContent = r.reason; return; }
  hide('borrow-modal');
  updateStats(); updateBetUI();
  if (uiPhase === 'player') updateActions();
  setPrompt('Borrowed ' + num(r.borrowed) + '. Net P/L unchanged.');
  const then = pendingBorrowFor; pendingBorrowFor = null;
  if (then === 'double' && uiPhase === 'player') $('act-double').click();
  if (then === 'split' && uiPhase === 'player') $('act-split').click();
});

// ---------------- Guide & cosmetics ----------------
$('btn-guide').addEventListener('click', () => show('guide-modal'));
$('guide-close').addEventListener('click', () => hide('guide-modal'));
$('btn-cosmetics').addEventListener('click', () => { buildCosmetics(); show('cosmetics-modal'); });
$('cosmetics-close').addEventListener('click', () => hide('cosmetics-modal'));

function buildCosmetics() {
  const fill = (id, list, key, onPick) => {
    const row = $(id); row.innerHTML = '';
    for (const item of list) {
      const b = document.createElement('button');
      b.className = 'opt' + (profile[key] === item.id ? ' sel' : '');
      b.textContent = item.name;
      b.addEventListener('click', () => { profile[key] = item.id; saveProfile(profile); onPick(item); buildCosmetics(); });
      row.appendChild(b);
    }
  };
  fill('opt-felt', FELTS, 'felt', (f) => scene && scene.setFeltTheme(f));
  fill('opt-back', CARD_BACKS, 'cardBack', (b) => { if (scene) { scene.setCardBack(b); renderCards(); } });
  fill('opt-char', CHARACTERS, 'character', (c) => scene && scene.loadCharacters(c.id));
}

function showTip(text, e) { const t = $('tooltip'); t.textContent = text; t.classList.remove('hidden'); t.style.left = Math.min(e.clientX + 12, window.innerWidth - 280) + 'px'; t.style.top = Math.max(8, e.clientY - 70) + 'px'; }
function hideTip() { $('tooltip').classList.add('hidden'); }

// ---------------- Test / debug API ----------------
window.__cl = {
  session, round, shoe,
  get bets() { return { ...bets }; },
  get phase() { return uiPhase; },
  get log() { return log; },
  forceNext(cards) { shoe.forced.push(...cards.map(([rank, suit]) => ({ rank, suit }))); },
  join: joinTable,
  addChip: addChipToSpot,
  deal,
  state() {
    return {
      phase: uiPhase, enginePhase: round.phase, stack: session.stack, bets: { ...bets },
      sessionNet: session.session.netProfitLoss, careerNet: session.career.netProfitLoss,
      career: { ...session.career }, maxBorrow: session.maxBorrow(),
      dealer: round.dealer.map(c => c.rank + c.suit), dealerHoleRevealed: round.dealerHoleRevealed,
      seats: round.seats.map(s => ({ active: s.active, bets: s.bets, hands: s.hands.map(h => ({ cards: h.cards.map(c => c.rank + c.suit), bet: h.bet, done: h.done })), settlements: s.settlements, roundNet: s.roundNet })),
      activeSeat: round.activeSeat, activeHand: round.activeHand,
    };
  },
};
