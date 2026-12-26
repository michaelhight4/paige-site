// main.js — Card Lounge controller. Wires the lobby, the Blackjack Classic table, the 3D scene and the HUD.
// Rules: rules-blackjack.js · Economy: economy.js · Storage: profile-store.js · Rendering: scene-3d.js
import { LoungeScene, seatSpots, texToWorld } from './scene-3d.js';
import { LoungeScene2D } from './scene-2d.js';
import { BlackjackRound, Shoe, handValue, isNatural, validateBetAmount, canAddChip, SIDE_BETS } from './rules-blackjack.js';
import { ClassicSession, MIN_BET, MAX_BET, maxBorrow, settlementHeadline, settlementBreakdown } from './economy.js';
import { loadProfile, saveProfile, loadStats, saveStats, FELTS, CARD_BACKS, CHARACTERS } from './profile-store.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString();
const num = (n) => n.toLocaleString();
const sleep = (ms) => new Promise(r => setTimeout(r, window.__clFast ? Math.min(ms, 30) : ms));

const SPOT_NAMES = { main: 'Main', triple: 'Triple Match', lucky7: 'Lucky 7s', bust: 'Dealer Bust' };
const SPOT_TIPS = {
  main: 'Main bet\nBeat the dealer without going over 21: 1:1\nBlackjack: 3:2\nBet 100–1,000',
  triple: 'Triple Match\nYour first 2 cards + dealer upcard\nStraight Flush 9:1\nThree of a Kind 9:1\nStraight 9:1\nFlush 9:1\nSuited Pair 25:1\nColored Pair 12:1\nMixed Pair 6:1',
  lucky7: 'Lucky 7s\nCount 7s in your first 2 cards + dealer upcard\nOne 7: 2:1\nTwo 7s: 25:1\nThree 7s: 200:1\nThree Suited 7s: 500:1',
  bust: 'Dealer Bust\nPays only if the dealer busts\n3 cards: 1:1\n4 cards: 2:1\n5 cards: 9:1\n6 cards: 50:1\n7+ cards: 100:1',
};

const profile = loadProfile();
const session = new ClassicSession(loadStats('blackjack'));
const shoe = new Shoe();
const round = new BlackjackRound({ shoe, seats: 3 });

let scene = null;
let scene3d = null;
let scene2d = null;
let viewMode = profile.viewMode === '2d' ? '2d' : '3d';
let charactersLoadedFor = null;
let bets = { main: 0, triple: 0, bust: 0, lucky7: 0 };
let lastBets = null;
let selectedChip = 100;
let uiPhase = 'lobby'; // lobby | betting | dealing | insurance | player | dealer | settled
let aiBets = [];
let pendingBorrowFor = null;
const log = [];


// ---------------- 2D / 3D view ----------------
function syncViewButtons() {
  for (const m of ['2d', '3d']) {
    const b = $('view-' + m);
    const on = viewMode === m;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  document.body.dataset.view = viewMode;
}

async function ensureCharacters() {
  if (!scene3d || charactersLoadedFor === profile.character) return;
  charactersLoadedFor = profile.character;
  await scene3d.loadCharacters(profile.character);
}

async function ensureView(mode) {
  viewMode = mode === '2d' ? '2d' : '3d';
  if (viewMode === '2d') {
    if (!scene2d) {
      scene2d = new LoungeScene2D($('stage'));
      scene2d.onSpotClick = (spot) => onSpot(spot);
      scene2d.onSpotHover = (spot, e) => onSpotHover(spot, e);
    }
    scene = scene2d;
  } else {
    if (!scene3d) {
      scene3d = new LoungeScene($('stage'));
      scene3d.onSpotClick = (spot) => onSpot(spot);
      scene3d.onSpotHover = (spot, e) => onSpotHover(spot, e);
    }
    scene = scene3d;
  }
  if (scene3d) scene3d.setVisible(viewMode === '3d');
  if (scene2d) scene2d.setVisible(viewMode === '2d');
  window.__scene = scene;
  syncViewButtons();
}

function redrawTable() {
  if (!scene || uiPhase === 'lobby') return;
  scene.setFeltTheme(FELTS.find(f => f.id === profile.felt));
  scene.setCardBack(CARD_BACKS.find(b => b.id === profile.cardBack));
  if (uiPhase === 'betting') {
    scene.clearCards();
    scene.setGlow(bets.main > 0 ? 'main-done' : 'betting');
  } else {
    scene.setGlow('off');
    renderCards();
  }
  renderBetChips();
  renderBadges();
}

async function setViewMode(mode) {
  const next = mode === '2d' ? '2d' : '3d';
  if (next === viewMode && scene) { syncViewButtons(); return; }
  profile.viewMode = next;
  saveProfile(profile);
  await ensureView(next);
  if (next === '3d') await ensureCharacters();
  redrawTable();
}
$('view-2d').addEventListener('click', () => setViewMode('2d'));
$('view-3d').addEventListener('click', () => setViewMode('3d'));
syncViewButtons();

// ---------------- Lobby ----------------
$('play-bj-classic').addEventListener('click', () => joinTable());
$('btn-lobby').addEventListener('click', () => leaveTable());

async function joinTable() {
  $('lobby').classList.add('hidden');
  $('hud').classList.remove('hidden');
  await ensureView(viewMode);
  scene.setFeltTheme(FELTS.find(f => f.id === profile.felt));
  scene.setCardBack(CARD_BACKS.find(b => b.id === profile.cardBack));
  if (viewMode === '3d') await ensureCharacters();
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
  b.addEventListener('mouseenter', (e) => onSpotHover(b.dataset.spot, e));
  b.addEventListener('mouseleave', () => onSpotHover(null));
  b.addEventListener('focus', (e) => onSpotHover(b.dataset.spot, { clientX: b.getBoundingClientRect().left, clientY: b.getBoundingClientRect().top }));
  b.addEventListener('blur', () => onSpotHover(null));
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
  announceHandMoments();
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
  announceHandMoments();
  const hand = round.seats[0].hands.find(h => handValue(h.cards).total > 21 && !h.bustShown);
  if (hand) { hand.bustShown = true; callout('BUST!', 'lose', 1600, true); await sleep(700); }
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
  session.recordRound(s.roundNet, s.settlements);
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
  const dv = handValue(round.dealer).total;
  // Headline follows the main hand vs the dealer, not the combined net (side bets can flip the net).
  const head = settlementHeadline(s.settlements, s.roundNet, { dealerBust: dv > 21, dealerBlackjack: round.dealerHasBlackjack() });
  const hit21 = s.hands.some(h => !isNatural(h) && handValue(h.cards).total === 21);
  if (hit21 && !/^BLACKJACK/.test(head.text) && !/^BUST/.test(head.text)) callout('21!', 'win', 2200, true);
  else callout(head.text, head.cls, 6000, /^BLACKJACK/.test(head.text) || /^BUST!/.test(head.text));
  setPrompt(settlementBreakdown(s.settlements, s.roundNet));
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
  if (v.total > 21) return ['Bust ' + v.total, 'bust'];
  if (isNatural(hand)) return ['Blackjack 21', 'bj'];
  if (v.total === 21) return ['21', 'bj'];
  if (v.soft && v.total < 21) return [(v.total - 10) + ' / ' + v.total, ''];
  return [String(v.total), ''];
}

// Screen box of one hand's cards, so the total badge can sit just to their right.
function handScreenBox(seatIdx, handIdx, handCount, cards) {
  const a = handCardAnchor(seatIdx, handIdx, handCount);
  const rot = a.rot || 0;
  const cs = Math.cos(rot), sn = Math.sin(rot);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  cards.forEach((c, ci) => {
    const off = (ci - (cards.length - 1) / 2) * 0.2;
    const cx = a.x + off, cz = a.z - ci * 0.05;
    for (const lx of [-0.31, 0.31]) for (const lz of [-0.435, 0.435]) {
      const wx = cx + lx * cs + lz * sn;
      const wz = cz - lx * sn + lz * cs;
      const p = scene.project(wx, 0.03, wz);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
  });
  return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

function renderBadges() {
  const box = $('badges');
  box.innerHTML = '';
  if (uiPhase === 'betting' || uiPhase === 'lobby') return;
  round.seats.forEach((s, i) => {
    if (!s.active) return;
    s.hands.forEach((h, hi) => {
      const [txt, cls] = badgeText(h);
      const el = document.createElement('div');
      el.className = 'badge right ' + cls + (round.phase === 'player' && round.activeSeat === i && round.activeHand === hi ? ' active' : '');
      const res = h.result && uiPhase === 'settled' ? h.result.label : '';
      const pair = h.cards.length === 2 && h.cards[0].rank === h.cards[1].rank && !h.fromSplit && uiPhase === 'player' && i === 0;
      el.textContent = (s.hands.length > 1 ? 'H' + (hi + 1) + ' ' : '') + txt + (pair ? ' · Pair' : '') + (res && !txt.includes(res) && res !== 'Win' && res !== 'Lose' ? ' · ' + res : '');
      const b = handScreenBox(i, hi, s.hands.length, h.cards);
      el.style.left = (b.x1 + 8) + 'px';
      el.style.top = b.cy + 'px';
      el.dataset.testid = 'badge-' + i + '-' + hi;
      box.appendChild(el);
    });
  });
  if (round.dealer.length) {
    const p0 = texToWorld(1500, 470);
    const n = round.dealerHoleRevealed ? round.dealer.length : 2;
    const rightX = p0.x + ((n - 1) / 2) * 0.42 + 0.34;
    const p = scene.project(rightX, 0.05, p0.z);
    const el = document.createElement('div');
    el.className = 'badge dealer right';
    if (round.dealerHoleRevealed) { const v = handValue(round.dealer); el.textContent = 'Dealer ' + (v.total > 21 ? 'Bust ' + v.total : v.total); }
    else el.textContent = 'Dealer ' + (round.dealer[0].rank === 'A' ? '11' : ['K','Q','J','10'].includes(round.dealer[0].rank) ? '10' : round.dealer[0].rank);
    el.style.left = (p.x + 8) + 'px';
    el.style.top = p.y + 'px';
    el.dataset.testid = 'badge-dealer';
    box.appendChild(el);
  }
  // Keep badges on screen and off each other.
  requestAnimationFrame(() => {
    const els = [...box.children];
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth - 4) el.style.left = (window.innerWidth - 4 - r.width) + 'px';
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
        const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
        const hit = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        if (!hit) continue;
        const move = els[j];
        const top = parseFloat(move.style.top) || 0;
        move.style.top = (top + (a.bottom - b.top) + 4) + 'px';
      }
    }
  });
}
window.addEventListener('resize', () => setTimeout(renderBadges, 50));


// Big center-screen moments: BUST!, 21!, BLACKJACK!. Auto-fades and never blocks buttons.
function announceHandMoments() {
  const s = round.seats[0];
  if (!s || !s.active || uiPhase === 'betting' || uiPhase === 'lobby') return;
  for (const h of s.hands) {
    const v = handValue(h.cards);
    if (isNatural(h) && !h.bjShown) {
      h.bjShown = true;
      callout('BLACKJACK!', 'win', 1800, true);
      return;
    }
    if (!isNatural(h) && v.total === 21 && !h.twentyOneShown && h.cards.length > 2) {
      h.twentyOneShown = true;
      callout('21!', 'win', 1600, true);
      return;
    }
  }
}

// ---------------- HUD helpers ----------------
let calloutTimer = null;
function callout(text, cls = '', ms = 1800, center = false) {
  const el = $('callout');
  el.textContent = text;
  el.className = 'callout show ' + cls + (center ? ' center' : '');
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
  fill('opt-char', CHARACTERS, 'character', (c) => { charactersLoadedFor = null; if (scene3d) ensureCharacters(); });
}

function showTip(text, e) {
  const t = $('tooltip');
  t.textContent = text;
  t.classList.remove('hidden');
  const w = t.offsetWidth || 260, h = t.offsetHeight || 120;
  let left = e.clientX + 14, top = e.clientY - h - 12;
  if (left + w > window.innerWidth - 8) left = e.clientX - w - 14;
  if (top < 8) top = e.clientY + 16;
  t.style.left = Math.max(8, left) + 'px';
  t.style.top = Math.max(8, top) + 'px';
}
function highlightSpot(spot) {
  for (const sc of [scene3d, scene2d]) if (sc && sc.setHoverSpot) sc.setHoverSpot(spot);
}
function onSpotHover(spot, e) {
  if (!spot || uiPhase !== 'betting') { highlightSpot(null); hideTip(); return; }
  highlightSpot(spot);
  showTip(SPOT_TIPS[spot], e);
}
function hideTip() { $('tooltip').classList.add('hidden'); }

// ---------------- Test / debug API ----------------
window.__cl = {
  session, round, shoe,
  get bets() { return { ...bets }; },
  get phase() { return uiPhase; },
  get viewMode() { return viewMode; },
  setView: setViewMode,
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
