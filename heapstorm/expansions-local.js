// blast.ts
var BLAST_NAMES = {
  draw2: "Blast 2",
  targetDraw2: "Target Blast 2",
  draw4: "Blast 4",
  wildRevDraw4: "Reverse Blast 4",
  wildDraw6: "Wild Blast 6",
  wildDraw10: "Wild Overdrive",
  wildRoulette: "Wild Duel",
  hellNah: "Tristen's Card",
  aaronCard: "Aaron's Card",
  rosaCard: "Rosa Yerk's Card",
  reverseDraw8: "Reverse Blast 8"
};
var YELLOW_PRESSES = {
  draw2: 2,
  targetDraw2: 2,
  draw4: 4,
  wildRevDraw4: 4,
  rosaCard: 10,
  wildDraw6: 6,
  reverseDraw8: 8
};
var isRedCard = (c) => c.kind === "wildDraw10";
var isDuelCard = (c) => c.kind === "wildRoulette" || c.kind === "garyCard";
var isBlast = (s) => s.mode === "blast";
function blastOf(s) {
  if (!s.blast) s.blast = {
    pendingButton: null,
    redLeft: 0,
    duel: null,
    seq: 0,
    lastBlast: null
  };
  return s.blast;
}
function roll(s) {
  if (s.deterministic === false && typeof crypto !== "undefined" && crypto.getRandomValues) {
    const b = new Uint32Array(1);
    crypto.getRandomValues(b);
    return b[0] / 4294967296;
  }
  return rng(s);
}
function pick(table, r) {
  let acc = 0;
  for (const [p, n] of table) {
    acc += p;
    if (r < acc) return n;
  }
  return table[table.length - 1][1];
}
function rollYellow(s) {
  return pick([
    [
      0.35,
      0
    ],
    [
      0.25,
      1
    ],
    [
      0.2,
      2
    ],
    [
      0.12,
      3
    ],
    [
      0.04,
      4
    ],
    [
      0.04,
      5
    ]
  ], roll(s));
}
function rollRed(s) {
  const t = [
    [
      0.1,
      0
    ]
  ];
  for (const n of [
    4,
    5,
    6
  ]) t.push([
    0.3 / 3,
    n
  ]);
  for (const n of [
    7,
    8,
    9
  ]) t.push([
    0.4 / 3,
    n
  ]);
  for (const n of [
    10,
    11,
    12
  ]) t.push([
    0.2 / 3,
    n
  ]);
  return pick(t, roll(s));
}
function refill(s) {
  if (s.drawPile.length > 0) return true;
  const gen = (s.deckGen ?? 0) + 1;
  s.deckGen = gen;
  const deck = buildDeck(gen, s.rules);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(roll(s) * (i + 1));
    [deck[i], deck[j]] = [
      deck[j],
      deck[i]
    ];
  }
  s.drawPile = deck;
  s.log.push("Fresh deck shuffled in!");
  return s.drawPile.length > 0;
}
function drawOne(s, p) {
  if (!refill(s)) return null;
  const c = s.drawPile.pop();
  p.hand.push(c);
  if (p.hand.length > 1) p.calledLast = false;
  return c;
}
function finish(s, winnerId, why) {
  s.winner = winnerId;
  s.phase = "finished";
  s.pendingDraw = 0;
  s.pendingMin = 0;
  s.mustPlay = null;
  const b = blastOf(s);
  b.pendingButton = null;
  b.redLeft = 0;
  b.duel = null;
  s.log.push(pname(s, winnerId) + " wins (" + why + ")");
}
var pname = (s, id) => s.players.find((p) => p.id === id)?.name ?? "?";
function mercyCheck(s, p, by) {
  if (p.out || p.hand.length < MERCY_LIMIT || !rulesOf(s).mercy) return false;
  p.out = true;
  s.setAside.push(...p.hand);
  p.hand = [];
  s.knockouts.push({
    victim: p.id,
    by
  });
  s.log.push(p.name + " hit " + MERCY_LIMIT + " cards and is KNOCKED OUT");
  if (s.lastCallWindow === p.id) s.lastCallWindow = null;
  const alive = activePlayers(s);
  if (alive.length === 1) finish(s, alive[0].id, "last one standing");
  return true;
}
var isOver = (s) => s.phase === "finished";
function advanceIfCurrentOut(s) {
  if (!isOver(s) && s.players[s.current]?.out) s.current = nextIndex(s, s.current);
}
function clearPending(s) {
  s.pendingDraw = 0;
  s.pendingMin = 0;
  s.stackBy = null;
  const b = blastOf(s);
  b.pendingButton = null;
  b.redLeft = 0;
}
function record(s, button, p, count, remaining, reason, ko) {
  const b = blastOf(s);
  b.seq += 1;
  b.lastBlast = {
    id: b.seq,
    button,
    by: p.id,
    byName: p.name,
    targetSeat: s.players.indexOf(p),
    count,
    remainingPresses: remaining,
    safe: count === 0,
    reason,
    ko,
    at: Date.now()
  };
}
function remainingPresses(s) {
  const b = blastOf(s);
  if (b.duel && (b.duel.stage === "target" || b.duel.stage === "challenger")) return 1;
  if (s.pendingDraw <= 0) return 0;
  return b.pendingButton === "red" ? b.redLeft : s.pendingDraw;
}
function forcedButton(s) {
  if (!isBlast(s) || isOver(s)) return null;
  const b = blastOf(s);
  if (s.phase === "duelPress") return "red";
  if (s.phase !== "playing") return null;
  if (s.pendingDraw > 0) return b.pendingButton ?? "yellow";
  return null;
}
function canStackBlast(s, c) {
  if (c.kind === "aaronCard") return !!rulesOf(s).aaronCard && s.phase === "playing" && s.pendingDraw > 0;
  if (c.kind === "hellNah") return true;
  if (!rulesOf(s).stacking) return false;
  const b = blastOf(s);
  if (isDuelCard(c)) return false;
  if (b.pendingButton === "red") return isRedCard(c);
  if (isRedCard(c)) return true;
  if (drawValue(c) > 0 && drawValue(c) >= s.pendingMin) return true;
  return c.kind === "reverse" && c.color === s.activeColor;
}
function blastCanPlayPending(s, c) {
  return canStackBlast(s, c);
}
function afterBlastCardPlayed(s, me, card, targetId) {
  const b = blastOf(s);
  const nActive = activePlayers(s).length;
  if (isDuelCard(card)) {
    const t = targetId ? s.players.find((p) => p.id === targetId) : void 0;
    if (targetId && (!t || t.out || t.id === me.id)) throw new RuleError("Pick another player to duel");
    b.duel = {
      by: me.id,
      target: t ? t.id : null,
      stage: t ? "target" : "pick"
    };
    if (t) {
      s.phase = "duelPress";
      s.current = s.players.indexOf(t);
      s.log.push(me.name + " challenges " + t.name + " to a WILD DUEL! Both press Red Overdrive!");
    } else {
      s.phase = "chooseDuel";
      s.log.push(me.name + " played Wild Duel: pick an opponent to duel");
    }
    return true;
  }
  if (isRedCard(card)) {
    if (s.pendingDraw > 0 && b.pendingButton === "red") b.redLeft += 1;
    else {
      b.redLeft = 1;
    }
    b.pendingButton = "red";
    s.pendingDraw += 10;
    s.pendingMin = 10;
    s.stackBy = me.id;
    s.log.push(me.name + " armed the RED OVERDRIVE (" + b.redLeft + " red press" + (b.redLeft === 1 ? "" : "es") + ")");
    s.current = nextIndex(s, s.current);
    return true;
  }
  const presses = YELLOW_PRESSES[card.kind] ?? 0;
  if (presses > 0) {
    if (card.kind === "wildRevDraw4" || card.kind === "rosaCard" || card.kind === "reverseDraw8") s.direction = s.direction * -1;
    b.pendingButton = "yellow";
    b.redLeft = 0;
    s.pendingDraw += presses;
    s.pendingMin = presses;
    s.stackBy = me.id;
    if (!((card.kind === "wildRevDraw4" || card.kind === "rosaCard" || card.kind === "reverseDraw8") && nActive === 2)) s.current = nextIndex(s, s.current);
    return true;
  }
  return false;
}
function chooseDuelTarget(s, me, targetId) {
  const b = blastOf(s);
  if (s.phase !== "chooseDuel" || !b.duel) throw new RuleError("No duel to set up");
  const t = s.players.find((p) => p.id === targetId);
  if (!t || t.out || t.id === me.id) throw new RuleError("Pick another player to duel");
  b.duel.target = t.id;
  b.duel.stage = "target";
  s.phase = "duelPress";
  s.current = s.players.indexOf(t);
  s.log.push(me.name + " challenges " + t.name + " to a WILD DUEL! Both press Red Overdrive!");
}
function pressLauncher(s, me, button) {
  const b = blastOf(s);
  if (s.mustPlay) throw new RuleError("You must play the card you drew");
  if (s.phase === "duelPress" && b.duel) {
    if (button && button !== "red") throw new RuleError("Press the Red Overdrive button for the duel");
    const d = b.duel;
    const count2 = rollRed(s);
    for (let i = 0; i < count2; i++) if (!drawOne(s, me)) break;
    const by = d.by;
    s.log.push(me.name + (count2 === 0 ? " hit a LUCKY JAM on the Red Overdrive: 0 cards!" : " fired the Red Overdrive in the duel: +" + count2));
    const ko2 = mercyCheck(s, me, by === me.id ? null : by);
    record(s, "red", me, count2, 0, "duel", ko2);
    if (isOver(s)) {
      s.version++;
      return;
    }
    const challenger = s.players.find((p) => p.id === d.by);
    if (d.stage === "target" && challenger && !challenger.out && challenger.id !== me.id) {
      d.stage = "challenger";
      s.current = s.players.indexOf(challenger);
      s.version++;
      return;
    }
    b.duel = null;
    s.phase = "playing";
    const ci = challenger ? s.players.indexOf(challenger) : s.current;
    s.current = challenger && !challenger.out ? nextIndex(s, ci) : nextIndex(s, s.current);
    advanceIfCurrentOut(s);
    s.version++;
    return;
  }
  if (s.phase !== "playing") throw new RuleError("Not now");
  if (s.pendingDraw > 0) {
    const need = b.pendingButton ?? "yellow";
    if (button && button !== need) throw new RuleError(need === "red" ? "Press the Red Overdrive button" : "Press the Yellow Hit button");
    const by = s.stackBy ?? null;
    if (need === "red") {
      const count3 = rollRed(s);
      for (let i = 0; i < count3; i++) if (!drawOne(s, me)) break;
      b.redLeft = Math.max(0, b.redLeft - 1);
      s.log.push(me.name + (count3 === 0 ? " hit a LUCKY JAM on the Red Overdrive: 0 cards!" : " fired the Red Overdrive: +" + count3) + (b.redLeft > 0 ? " (" + b.redLeft + " red left)" : ""));
      const ko3 = mercyCheck(s, me, by);
      if (b.redLeft <= 0 || ko3) clearPending(s);
      record(s, "red", me, count3, b.redLeft, "overdrive", ko3);
      if (!isOver(s) && (b.redLeft <= 0 || ko3 || me.out)) s.current = nextIndex(s, s.current);
      advanceIfCurrentOut(s);
      s.version++;
      return;
    }
    const count2 = rollYellow(s);
    for (let i = 0; i < count2; i++) if (!drawOne(s, me)) break;
    s.pendingDraw = Math.max(0, s.pendingDraw - 1);
    s.log.push(me.name + (count2 === 0 ? " pressed Yellow: SAFE click!" : " pressed Yellow: BLASTED +" + count2 + "!") + (s.pendingDraw > 0 && !me.out ? " (" + s.pendingDraw + " press" + (s.pendingDraw === 1 ? "" : "es") + " left)" : ""));
    const ko2 = mercyCheck(s, me, by);
    const left = s.pendingDraw;
    if (left <= 0 || ko2) clearPending(s);
    record(s, "yellow", me, count2, ko2 ? 0 : left, "stack", ko2);
    if (!isOver(s) && (left <= 0 || ko2 || me.out)) s.current = nextIndex(s, s.current);
    advanceIfCurrentOut(s);
    s.version++;
    return;
  }
  if (button && button !== "yellow") throw new RuleError("Use the Yellow Hit button");
  const count = rollYellow(s);
  const got = [];
  for (let i = 0; i < count; i++) {
    const c = drawOne(s, me);
    if (c) got.push(c);
  }
  s.log.push(me.name + (count === 0 ? " pressed Yellow: SAFE! No cards, turn passes." : " pressed Yellow and got " + got.length + " card" + (got.length === 1 ? "" : "s")));
  const ko = mercyCheck(s, me, null);
  record(s, "yellow", me, got.length, 0, "voluntary", ko);
  if (ko) {
    if (!isOver(s)) s.current = nextIndex(s, s.current);
  } else {
    const playable = got.find((c) => canPlay(s, c));
    if (playable) s.mustPlay = playable.id;
    else s.current = nextIndex(s, s.current);
  }
  advanceIfCurrentOut(s);
  s.version++;
}
function blastView(s) {
  const b = blastOf(s);
  const cur = s.players[s.current];
  return {
    forcedButton: forcedButton(s),
    remainingPresses: remainingPresses(s),
    pendingButton: s.pendingDraw > 0 ? b.pendingButton ?? "yellow" : null,
    redLeft: b.redLeft,
    duel: b.duel ? {
      by: b.duel.by,
      target: b.duel.target,
      stage: b.duel.stage
    } : null,
    turnPlayer: cur?.id ?? null,
    lastBlast: b.lastBlast
  };
}
function blastBotAction(s, botId, a) {
  if (!isBlast(s)) return a;
  const me = s.players.find((p) => p.id === botId);
  if (!me) return a;
  if (s.phase === "chooseDuel") {
    const opts = s.players.filter((p) => !p.out && p.id !== me.id);
    if (!opts.length) return a;
    const t = opts.reduce((x, y) => y.hand.length < x.hand.length ? y : x);
    return {
      type: "duelTarget",
      targetId: t.id
    };
  }
  if (s.phase === "duelPress") {
    const hn = rulesOf(s).hellNah ? me.hand.find((c) => c.kind === "hellNah") : void 0;
    if (hn) return {
      type: "play",
      cardId: hn.id
    };
    return {
      type: "launcher",
      button: "red"
    };
  }
  if (a.type === "catch" || a.type === "callLast") return a;
  if (s.phase === "playing" && s.pendingDraw > 0) {
    if (a.type === "play") {
      const c = me.hand.find((x) => x.id === a.cardId);
      if (c && canPlay(s, c)) return a;
    }
    return {
      type: "launcher",
      button: forcedButton(s) ?? "yellow"
    };
  }
  if (a.type === "draw") return {
    type: "launcher",
    button: "yellow"
  };
  if (a.type === "play" && isDuelCard(me.hand.find((c) => c.id === a.cardId) ?? {
    id: "",
    kind: "number",
    color: null
  })) {
    const opts = s.players.filter((p) => !p.out && p.id !== me.id);
    if (opts.length) {
      const t = opts.reduce((x, y) => y.hand.length < x.hand.length ? y : x);
      return {
        ...a,
        targetId: t.id
      };
    }
  }
  return a;
}

// colors.ts (the browser reads the same table from colors.js)
var HSC = globalThis.HS_COLORS;
var COLORS = HSC.order;
var isColor = HSC.isColor;
var colorName = (c) => c ? HSC.name(c) : "";
var normalizeColorsDeep = HSC.normalizeDeep;
var relabelLegacyText = HSC.relabelLegacyText;

// engine.ts
var MERCY_LIMIT = 25;
var ROULETTE_DRAW_LIMIT = 20;
var DEFAULT_RULES = {
  stacking: true,
  sevenZero: true,
  mercy: true,
  hellNah: false,
  aaronCard: false,
  rosaCard: false,
  targetDraw2: true,
  garyCard: false,
  carlieCard: false,
  neilsCard: false,
  stormToken: false,
  reverseDraw8: false,
  tenAgain: false,
  wildDiscardAll: false,
  finalBlow: false,
  brink: false
};
var rulesOf = (s) => ({
  ...DEFAULT_RULES,
  ...s.rules ?? {}
});
var DRAW_VALUE = {
  draw2: 2,
  targetDraw2: 2,
  draw4: 4,
  wildRevDraw4: 4,
  rosaCard: 10,
  wildDraw6: 6,
  wildDraw10: 10,
  reverseDraw8: 8
};
var BRINK_HAND = 24;
var FINAL_BLOW_BIG = 7;
var isWild = (c) => c.color === null;
var isAction = (c) => c.kind !== "number";
var drawValue = (c) => DRAW_VALUE[c.kind] ?? 0;
function cardPoints(c) {
  if (c.kind === "number") return c.value ?? 0;
  return isWild(c) ? 50 : 20;
}
function buildDeck(gen = 0, rules) {
  const deck = [];
  let n = 0;
  const pre = gen > 0 ? "d" + gen + "_" : "";
  const add = (kind, color, value) => deck.push({
    id: pre + "c" + n++,
    kind,
    color,
    ...value !== void 0 ? {
      value
    } : {}
  });
  for (const color of COLORS) {
    for (let v = 0; v <= 9; v++) {
      add("number", color, v);
      add("number", color, v);
    }
    for (const k of [
      "skip",
      "reverse",
      "draw2",
      "discardAll"
    ]) for (let i = 0; i < 3; i++) add(k, color);
    for (const k of [
      "draw4",
      "skipAll",
      "universalDump"
    ]) for (let i = 0; i < 2; i++) add(k, color);
    if (rules?.targetDraw2 !== false) for (let i = 0; i < 2; i++) add("targetDraw2", color);
    if (rules?.tenAgain) for (let i = 0; i < 2; i++) add("tenAgain", color, 10);
  }
  for (let i = 0; i < 8; i++) {
    add("wildRevDraw4", null);
    add("wildRoulette", null);
  }
  for (let i = 0; i < 4; i++) {
    add("wildDraw6", null);
    add("wildDraw10", null);
    add("colorSwap", null);
    add("handReset", null);
  }
  if (rules?.hellNah) for (let i = 0; i < 3; i++) add("hellNah", null);
  if (rules?.aaronCard) for (let i = 0; i < 3; i++) add("aaronCard", null);
  if (rules?.rosaCard) add("rosaCard", null);
  if (rules?.garyCard) for (let i = 0; i < 4; i++) add("garyCard", null);
  if (rules?.carlieCard) for (let i = 0; i < 2; i++) add("carlieCard", null);
  if (rules?.neilsCard) for (let i = 0; i < 3; i++) add("neilsCard", null);
  if (rules?.reverseDraw8) for (let i = 0; i < 4; i++) add("reverseDraw8", null);
  if (rules?.wildDiscardAll) for (let i = 0; i < 8; i++) add("wildDiscardAll", null);
  if (rules?.finalBlow) for (let i = 0; i < 2; i++) add("finalBlow", null);
  if (rules?.brink) for (let i = 0; i < 2; i++) add("brink", null);
  if (rules?.doubleWilds === true || rules?.doubleColourCards === true) {
    const original = deck.slice();
    for (const c of original) {
      if (c.color === null ? rules?.doubleWilds === true : rules?.doubleColourCards === true) add(c.kind, c.color, c.value);
    }
  }
  return deck;
}
function rng(state) {
  let t = state.seed = state.seed + 1831565813 | 0;
  t = Math.imul(t ^ t >>> 15, t | 1);
  t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function cryptoRandomInt(max) {
  if (max <= 1) return 0;
  const buf = new Uint32Array(1);
  const limit = Math.floor(4294967296 / max) * max;
  for (; ; ) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % max;
  }
}
function cryptoSeed() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] & 2147483647 || 1;
}
function shuffle(arr, s) {
  const useCrypto = s.deterministic === false && typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function";
  for (let i = arr.length - 1; i > 0; i--) {
    const j = useCrypto ? cryptoRandomInt(i + 1) : Math.floor(rng(s) * (i + 1));
    [arr[i], arr[j]] = [
      arr[j],
      arr[i]
    ];
  }
  return arr;
}
var RuleError = class extends Error {
};
function newGame(players, seed, deck, rules, mode) {
  if (players.length < 2 || players.length > 10) throw new RuleError("Need 2-10 players");
  const s = {
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      hand: [],
      out: false,
      calledLast: false
    })),
    drawPile: [],
    discard: [],
    setAside: [],
    current: 0,
    direction: 1,
    activeColor: COLORS[0],
    pendingDraw: 0,
    pendingMin: 0,
    phase: "playing",
    mustPlay: null,
    lastCallWindow: null,
    knockouts: [],
    winner: null,
    log: [],
    version: 0,
    seed: seed !== void 0 ? seed : cryptoSeed(),
    deterministic: seed !== void 0,
    rules: {
      ...DEFAULT_RULES,
      ...rules ?? {}
    }
  };
  if (mode === "blast") {
    s.mode = "blast";
    s.blast = {
      pendingButton: null,
      redLeft: 0,
      duel: null,
      seq: 0,
      lastBlast: null
    };
  }
  s.drawPile = deck ? [
    ...deck
  ] : shuffle(buildDeck(0, s.rules), s);
  for (let r = 0; r < 7; r++) for (const p of s.players) p.hand.push(s.drawPile.pop());
  let top2 = s.drawPile.pop();
  while (isAction(top2)) {
    s.drawPile.unshift(top2);
    top2 = s.drawPile.pop();
  }
  s.discard.push(top2);
  s.activeColor = top2.color;
  s.log.push("First card: " + describe(top2));
  if (s.rules?.stormToken) {
    s.tokens = {};
    for (const p of s.players) s.tokens[p.id] = {
      side: null,
      used: false
    };
    s.log.push("Storm Tokens are in play: each player has one token for this hand");
  }
  return s;
}
function packEvent(s, e) {
  s.packSeq = (s.packSeq ?? 0) + 1;
  s.packEvent = {
    id: s.packSeq,
    ...e
  };
}
var tokenOf = (s, id) => s.rules?.stormToken && s.tokens ? s.tokens[id] ?? null : null;
function canOvercharge(s, id) {
  const t = tokenOf(s, id);
  if (!t || t.used || t.side === "secondWind") return false;
  return !!s.overchargeOffer && s.overchargeOffer.playerId === id && s.phase !== "finished" && s.pendingDraw > 0;
}
function canSecondWind(s, id) {
  const t = tokenOf(s, id);
  if (!t || t.used || t.side === "overcharge") return false;
  const me = s.players.find((p) => p.id === id);
  if (!me || me.out || s.players[s.current]?.id !== id) return false;
  if (s.mustPlay) return false;
  return s.phase === "playing" || s.phase === "rouletteColor" || s.phase === "garyFlip" || s.phase === "duelPress" && isBlast(s);
}
function describe(c) {
  const names = {
    number: "",
    skip: "Skip",
    reverse: "Reverse",
    draw2: "Draw 2",
    targetDraw2: "Target Draw 2",
    draw4: "Draw 4",
    discardAll: "Discard All",
    universalDump: "Match-Wide Dump",
    skipAll: "Skip Everyone",
    wildRevDraw4: "Wild Reverse Draw 4",
    wildDraw6: "Wild Draw 6",
    wildDraw10: "Wild Draw 10",
    wildRoulette: "Wild Colour Roulette",
    colorSwap: "Color Swap",
    handReset: "Storm Reset",
    hellNah: "Tristen's Card",
    aaronCard: "Aaron's Card",
    rosaCard: "Rosa Yerk's Card",
    reverseDraw8: "Wild Reverse +8",
    tenAgain: "10 Again",
    wildDiscardAll: "Wild Pick-a-Colour Dump",
    finalBlow: "Wild Final Blow",
    brink: "Wild Brink",
    garyCard: "Gary Card",
    carlieCard: "Carlie Card",
    neilsCard: "Neil's Card"
  };
  if (c.kind === "number") return colorName(c.color) + " " + c.value;
  return (c.color ? colorName(c.color) + " " : "") + names[c.kind];
}
function describeFor(s, c) {
  if (isBlast(s) && BLAST_NAMES[c.kind]) return (c.color ? colorName(c.color) + " " : "") + BLAST_NAMES[c.kind];
  return describe(c);
}
var isOver2 = (s) => s.phase === "finished";
var activePlayers = (s) => s.players.filter((p) => !p.out);
var top = (s) => s.discard[s.discard.length - 1];
function nextIndex(s, from, steps = 1) {
  let i = from;
  for (let k = 0; k < steps; k++) {
    let guard = 0;
    do {
      i = (i + s.direction + s.players.length) % s.players.length;
    } while (s.players[i].out && ++guard <= s.players.length);
  }
  return i;
}
function canPlay(s, c) {
  if (c.kind === "rosaCard" && !rulesOf(s).rosaCard) return false;
  if (c.kind === "aaronCard") return !!rulesOf(s).aaronCard && s.phase === "playing" && s.pendingDraw > 0;
  if (c.kind === "hellNah") return s.pendingDraw > 0 || rulesOf(s).hellNah && (s.phase === "rouletteColor" || s.phase === "garyFlip" || isBlast(s) && s.phase === "duelPress");
  if (c.kind === "targetDraw2" && rulesOf(s).targetDraw2 === false) return false;
  if (s.phase === "garyFlip" || s.phase === "chooseDumpColor" || s.phase === "chooseNextColor") return false;
  if (s.pendingDraw > 0 && isBlast(s)) return blastCanPlayPending(s, c);
  if (s.pendingDraw > 0) {
    if (!rulesOf(s).stacking) return false;
    if (drawValue(c) > 0 && drawValue(c) >= s.pendingMin) return true;
    return c.kind === "reverse" && c.color === s.activeColor;
  }
  if (isWild(c)) return true;
  const t = top(s);
  if (c.color === s.activeColor) return true;
  if (c.kind === "number" || c.kind === "tenAgain") return (t.kind === "number" || t.kind === "tenAgain") && t.value === c.value;
  return c.kind === t.kind;
}
function refill2(s) {
  if (s.drawPile.length > 0) return true;
  const gen = (s.deckGen ?? 0) + 1;
  s.deckGen = gen;
  s.drawPile = shuffle(buildDeck(gen, s.rules), s);
  s.log.push("Fresh deck shuffled in!");
  return s.drawPile.length > 0;
}
function drawOne2(s, p) {
  if (!refill2(s)) return null;
  const c = s.drawPile.pop();
  p.hand.push(c);
  if (p.hand.length > 1) p.calledLast = false;
  return c;
}
function mercyCheck2(s, p, by) {
  if (p.out || p.hand.length < MERCY_LIMIT || !rulesOf(s).mercy) return false;
  p.out = true;
  s.setAside.push(...p.hand);
  p.hand = [];
  s.knockouts.push({
    victim: p.id,
    by
  });
  s.log.push(p.name + " hit " + MERCY_LIMIT + " cards and is KNOCKED OUT");
  if (s.lastCallWindow === p.id) s.lastCallWindow = null;
  const alive = activePlayers(s);
  if (alive.length === 1) finish2(s, alive[0].id, "last one standing");
  return true;
}
function finish2(s, winnerId, why) {
  s.winner = winnerId;
  s.phase = "finished";
  s.pendingDraw = 0;
  s.pendingMin = 0;
  s.mustPlay = null;
  s.log.push(pname2(s, winnerId) + " wins (" + why + ")");
}
var pname2 = (s, id) => s.players.find((p) => p.id === id)?.name ?? "?";
function handScore(s) {
  if (!s.winner) return 0;
  let pts = 0;
  for (const p of s.players) if (p.id !== s.winner && !p.out) for (const c of p.hand) pts += cardPoints(c);
  return pts + 250 * s.knockouts.length;
}
function apply(s, playerId, a) {
  if (s.phase === "finished") throw new RuleError("Hand is over");
  const me = s.players.find((p) => p.id === playerId);
  if (!me) throw new RuleError("Not in this game");
  if (a.type === "callLast") {
    if (me.out || me.hand.length > 2) throw new RuleError("You can only call with 1 or 2 cards");
    me.calledLast = true;
    s.log.push(me.name + " calls STORM!");
    if (s.lastCallWindow === me.id) s.lastCallWindow = null;
    s.version++;
    return s;
  }
  if (a.type === "catch") {
    const t = s.players.find((p) => p.id === a.targetId);
    if (!t || t.id === me.id) throw new RuleError("Bad target");
    if (s.lastCallWindow !== t.id || t.hand.length !== 1 || t.calledLast) throw new RuleError("Nothing to catch");
    s.lastCallWindow = null;
    for (let i = 0; i < 2; i++) drawOne2(s, t);
    s.log.push(me.name + " caught " + t.name + " without a STORM! call: +2");
    mercyCheck2(s, t, me.id);
    if (!isOver2(s) && s.players[s.current]?.out) s.current = nextIndex(s, s.current);
    s.version++;
    return s;
  }
  if (a.type === "pickTokenSide") {
    const t = tokenOf(s, me.id);
    if (!t) throw new RuleError("Storm Tokens are not in play");
    if (t.used) throw new RuleError("Your Storm Token is already used");
    if (a.side !== "secondWind" && a.side !== "overcharge") throw new RuleError("Pick a token side");
    if (t.side && t.side !== a.side) throw new RuleError("Your token side is locked for this hand");
    t.side = a.side;
    if (a.side === "secondWind" && s.overchargeOffer?.playerId === me.id) s.overchargeOffer = null;
    s.version++;
    return s;
  }
  if (a.type === "overcharge") {
    if (!canOvercharge(s, me.id)) throw new RuleError("Overcharge is not available now");
    doOvercharge(s, me);
    s.version++;
    return s;
  }
  if (a.type === "passOvercharge") {
    if (!s.overchargeOffer || s.overchargeOffer.playerId !== me.id) throw new RuleError("Nothing to pass");
    s.overchargeOffer = null;
    s.version++;
    return s;
  }
  if (a.type === "useToken") {
    if (s.players[s.current]?.id !== me.id) throw new RuleError("Not your turn");
    if (!canSecondWind(s, me.id)) throw new RuleError("Second Wind is not available now");
    doSecondWind(s, me);
    s.version++;
    return s;
  }
  const cur = s.players[s.current];
  if (cur.id !== playerId) throw new RuleError("Not your turn");
  if (s.overchargeOffer && (s.overchargeOffer.playerId !== me.id || s.phase !== "chooseTargetDraw2")) s.overchargeOffer = null;
  if (s.lastCallWindow && s.lastCallWindow !== me.id) s.lastCallWindow = null;
  if (isBlast(s) && s.phase === "chooseDuel") {
    if (a.type !== "duelTarget") throw new RuleError("Pick an opponent to duel");
    chooseDuelTarget(s, me, a.targetId);
    s.version++;
    return s;
  }
  if (isBlast(s) && s.phase === "duelPress") {
    if (a.type === "play") {
      const hi = me.hand.findIndex((c) => c.id === a.cardId);
      if (hi >= 0 && me.hand[hi].kind === "hellNah") {
        if (!rulesOf(s).hellNah) throw new RuleError("Tristen's Card is disabled for this match");
        const hn = me.hand.splice(hi, 1)[0];
        s.discard.push(hn);
        s.mustPlay = null;
        s.phase = "playing";
        if (s.blast) s.blast.duel = null;
        s.log.push(me.name + " played Tristen's Card! Negated the Wild Duel and loses their turn!");
        if (me.hand.length === 1) s.lastCallWindow = me.calledLast ? null : me.id;
        if (me.hand.length === 0) {
          finish2(s, me.id, "emptied their hand");
          s.version++;
          return s;
        }
        s.current = nextIndex(s, s.current);
        s.version++;
        return s;
      }
    }
    if (a.type !== "launcher" && a.type !== "draw") throw new RuleError("Press the Red Overdrive button");
    pressLauncher(s, me, a.type === "launcher" ? a.button : "red");
    return s;
  }
  if (isBlast(s) && (a.type === "launcher" || a.type === "draw" && s.phase === "playing")) {
    if (s.lastCallWindow && s.lastCallWindow !== me.id) s.lastCallWindow = null;
    pressLauncher(s, me, a.type === "launcher" ? a.button : void 0);
    return s;
  }
  if (a.type === "launcher" || a.type === "duelTarget") throw new RuleError("The card launcher is only used in Blast Mode");
  if (s.phase === "garyFlip") {
    if (a.type === "play") {
      const hi = me.hand.findIndex((c) => c.id === a.cardId);
      if (hi >= 0 && me.hand[hi].kind === "hellNah") {
        if (!rulesOf(s).hellNah) throw new RuleError("Tristen's Card is disabled for this match");
        const hn = me.hand.splice(hi, 1)[0];
        s.discard.push(hn);
        s.mustPlay = null;
        s.phase = "playing";
        s.garyBy = null;
        s.log.push(me.name + " played Tristen's Card! Rejected the Gary Card and loses their turn!");
        loseTurnAfter(s, me);
        s.version++;
        return s;
      }
    }
    if (a.type !== "garyFlip" && a.type !== "draw") throw new RuleError("Flip cards for the Gary Card");
    resolveGaryFlip(s, me);
    s.version++;
    return s;
  }
  if (s.phase === "chooseDumpColor") {
    if (a.type !== "dumpColor" || !COLORS.includes(a.color)) throw new RuleError("Pick a colour to dump");
    const col = a.color;
    const same = me.hand.filter((c) => c.color === col);
    me.hand = me.hand.filter((c) => c.color !== col);
    s.discard.splice(Math.max(0, s.discard.length - 1), 0, ...same);
    s.log.push(me.name + " dumped " + same.length + " " + colorName(col) + " card(s)");
    packEvent(s, {
      kind: "wildDiscardAll",
      playerId: me.id,
      playerName: me.name,
      amount: same.length,
      detail: col
    });
    if (me.hand.length === 0) {
      finish2(s, me.id, "emptied their hand");
      s.version++;
      return s;
    }
    if (me.hand.length === 1) s.lastCallWindow = me.calledLast ? null : me.id;
    else s.lastCallWindow = null;
    s.phase = "chooseNextColor";
    s.version++;
    return s;
  }
  if (s.phase === "chooseNextColor") {
    if (a.type !== "nextColor" || !COLORS.includes(a.color)) throw new RuleError("Pick the colour that continues play");
    s.activeColor = a.color;
    s.phase = "playing";
    s.current = nextIndex(s, s.current);
    s.version++;
    return s;
  }
  if (s.phase === "chooseNeilTarget") {
    if (a.type !== "neilTarget") throw new RuleError("Pick a player for Neil's Card");
    const t = s.players.find((p) => p.id === a.targetId);
    if (!t || t.out) throw new RuleError("Bad target");
    s.phase = "playing";
    applyNeil(s, me, t);
    s.current = nextIndex(s, s.current);
    s.version++;
    return s;
  }
  if (s.phase === "chooseSwap") {
    if (a.type !== "swap") throw new RuleError("Choose a player to swap hands with");
    const t = s.players.find((p) => p.id === a.targetId);
    if (!t || t.out || t.id === me.id) throw new RuleError("Bad swap target");
    [me.hand, t.hand] = [
      t.hand,
      me.hand
    ];
    me.calledLast = false;
    t.calledLast = false;
    s.log.push(me.name + " swapped hands with " + t.name);
    s.phase = "playing";
    afterHandChange(s);
    if (!isOver2(s)) s.current = nextIndex(s, s.current);
    s.version++;
    return s;
  }
  if (s.phase === "chooseTargetDraw2") {
    if (a.type !== "targetDraw2") throw new RuleError("Choose a player for Target +2");
    const t = s.players.find((p) => p.id === a.targetId);
    if (!t || t.out || t.id === me.id) throw new RuleError("Bad target");
    s.phase = "playing";
    s.current = s.players.indexOf(t);
    if (s.overchargeOffer && s.overchargeOffer.playerId === me.id && s.discard.length) {
      const last = s.discard[s.discard.length - 1];
      if (last.kind === "targetDraw2") offerOvercharge(s, me, last, 2);
    }
    s.log.push(me.name + " targeted " + t.name + " with +" + s.pendingDraw + "!");
    s.version++;
    return s;
  }
  if (s.phase === "rouletteColor") {
    if (a.type === "play") {
      const hi = me.hand.findIndex((c) => c.id === a.cardId);
      if (hi >= 0 && me.hand[hi].kind === "hellNah") {
        if (!rulesOf(s).hellNah) throw new RuleError("Tristen's Card is disabled for this match");
        const hn = me.hand.splice(hi, 1)[0];
        s.discard.push(hn);
        s.mustPlay = null;
        s.phase = "playing";
        s.rouletteBy = null;
        s.rouletteReveal = null;
        s.log.push(me.name + " played Tristen's Card! Negated the Colour Roulette and loses their turn!");
        if (me.hand.length === 1) s.lastCallWindow = me.calledLast ? null : me.id;
        if (me.hand.length === 0) {
          finish2(s, me.id, "emptied their hand");
          s.version++;
          return s;
        }
        s.current = nextIndex(s, s.current);
        s.version++;
        return s;
      }
    }
    if (a.type !== "rouletteColor") throw new RuleError("Name a colour for the roulette");
    s.activeColor = a.color;
    const flippedCards = [];
    let hit = false;
    for (; ; ) {
      const c = drawOne2(s, me);
      if (!c) break;
      flippedCards.push(c);
      if (c.color === a.color) {
        hit = true;
        break;
      }
      if (flippedCards.length >= ROULETTE_DRAW_LIMIT || me.hand.length >= MERCY_LIMIT) break;
    }
    s.log.push(me.name + " named " + colorName(a.color) + " and flipped " + flippedCards.length + " card(s)");
    s.phase = "playing";
    const out = mercyCheck2(s, me, rouletteBy(s));
    s.rouletteReveal = {
      id: s.version + 1,
      playerId: me.id,
      playerName: me.name,
      color: a.color,
      cards: flippedCards,
      hit,
      ko: out
    };
    if (!isOver2(s)) s.current = nextIndex(s, s.current);
    s.version++;
    return s;
  }
  if (a.type === "draw") {
    if (s.mustPlay) throw new RuleError("You must play the card you drew");
    if (s.pendingDraw > 0) {
      const n = s.pendingDraw;
      const by = s.stackBy ?? null;
      for (let i = 0; i < n; i++) if (!drawOne2(s, me)) break;
      s.log.push(me.name + " takes the stack: +" + n);
      s.pendingDraw = 0;
      s.pendingMin = 0;
      s.stackBy = null;
      mercyCheck2(s, me, by);
      if (!isOver2(s)) s.current = nextIndex(s, s.current);
      s.version++;
      return s;
    }
    let drawn = 0;
    let found = null;
    for (; ; ) {
      const c = drawOne2(s, me);
      if (!c) break;
      drawn++;
      if (canPlay(s, c)) {
        found = c;
        break;
      }
      if (me.hand.length >= MERCY_LIMIT) break;
    }
    s.log.push(me.name + " drew " + drawn + " card(s)");
    if (mercyCheck2(s, me, null)) {
      if (!isOver2(s)) s.current = nextIndex(s, s.current);
    } else if (found) s.mustPlay = found.id;
    else s.current = nextIndex(s, s.current);
    s.version++;
    return s;
  }
  if (a.type !== "play") throw new RuleError("Unexpected action");
  const ci = me.hand.findIndex((c) => c.id === a.cardId);
  if (ci < 0) throw new RuleError("Card not in hand");
  if (s.mustPlay && s.mustPlay !== a.cardId) throw new RuleError("You must play the card you drew");
  const card = me.hand[ci];
  if (!canPlay(s, card)) throw new RuleError("That card cannot be played now");
  if (isWild(card) && card.kind !== "wildRoulette" && card.kind !== "hellNah" && card.kind !== "aaronCard" && card.kind !== "wildDiscardAll" && !a.color) throw new RuleError("Pick a colour");
  if (card.kind === "neilsCard" && a.targetId) {
    const nt = s.players.find((p) => p.id === a.targetId);
    if (!nt || nt.out) throw new RuleError("Bad target");
  }
  if ((card.kind === "targetDraw2" || card.kind === "aaronCard") && a.targetId) {
    const tt = s.players.find((p) => p.id === a.targetId);
    if (!tt || tt.out || tt.id === me.id) throw new RuleError("Bad target");
  }
  if (isBlast(s) && isDuelCard(card) && s.pendingDraw > 0) throw new RuleError("Wild Duel cannot be stacked on a blast");
  if (isBlast(s) && isDuelCard(card) && a.targetId) {
    const dt = s.players.find((p) => p.id === a.targetId);
    if (!dt || dt.out || dt.id === me.id) throw new RuleError("Pick another player to duel");
  }
  me.hand.splice(ci, 1);
  s.discard.push(card);
  s.mustPlay = null;
  s.log.push(me.name + " played " + describeFor(s, card));
  if (card.color) s.activeColor = card.color;
  else if (a.color && card.kind !== "aaronCard") s.activeColor = a.color;
  if (card.kind === "discardAll") {
    const same = me.hand.filter((c) => c.color === card.color);
    me.hand = me.hand.filter((c) => c.color !== card.color);
    s.discard.splice(s.discard.length - 1, 0, ...same);
    if (same.length) s.log.push(me.name + " discarded " + same.length + " more " + colorName(card.color) + " card(s)");
  }
  if (card.kind === "universalDump" && card.color) {
    const col = card.color;
    const dumped = [];
    const emptied = [];
    for (const p of s.players) {
      if (p.out) continue;
      const same = p.hand.filter((c) => c.color === col);
      if (!same.length) continue;
      p.hand = p.hand.filter((c) => c.color !== col);
      dumped.push(...same);
      if (p.hand.length === 0) emptied.push(p.id);
      else if (p.hand.length > 1) p.calledLast = false;
    }
    s.discard.splice(s.discard.length - 1, 0, ...dumped);
    s.log.push("MATCH-WIDE DUMP! Everyone drops " + colorName(col) + "! (" + dumped.length + " card" + (dumped.length === 1 ? "" : "s") + ")");
    if (emptied.length) {
      let win = emptied.includes(me.id) ? me.id : null;
      if (!win) {
        let i = s.current;
        for (let k = 0; k < s.players.length && !win; k++) {
          i = nextIndex(s, i);
          if (emptied.includes(s.players[i].id)) win = s.players[i].id;
        }
      }
      if (win) {
        finish2(s, win, "Match-Wide Dump emptied their hand");
        s.version++;
        return s;
      }
    }
  }
  if (card.kind === "colorSwap") {
    let scrambled = 0;
    for (const p of s.players) {
      if (p.out) continue;
      for (const c of p.hand) {
        if (c.color === null) continue;
        c.color = COLORS[Math.floor(rng(s) * COLORS.length)];
        scrambled++;
      }
    }
    s.log.push("COLOR SWAP! All hands scrambled! (" + scrambled + " card" + (scrambled === 1 ? "" : "s") + ")");
  }
  if (card.kind === "handReset") {
    const dropped = me.hand.splice(0);
    if (dropped.length) s.discard.splice(s.discard.length - 1, 0, ...dropped);
    me.calledLast = false;
    let drew = 0;
    for (let i = 0; i < 7; i++) if (drawOne2(s, me)) drew++;
    s.log.push(me.name + " triggered STORM RESET! Discarded " + dropped.length + " and drew " + drew);
  }
  if (me.hand.length === 1) s.lastCallWindow = me.calledLast ? null : me.id;
  if (me.hand.length === 0) {
    finish2(s, me.id, "emptied their hand");
    s.version++;
    return s;
  }
  if (card.kind === "carlieCard") {
    const dropped = me.hand.splice(0);
    if (dropped.length) s.discard.splice(s.discard.length - 1, 0, ...dropped);
    const got = drawOne2(s, me);
    me.calledLast = true;
    if (s.lastCallWindow === me.id) s.lastCallWindow = null;
    s.log.push(me.name + " played Carlie Card! Dropped " + dropped.length + " card(s), drew " + (got ? 1 : 0) + " and called STORM!");
    packEvent(s, {
      kind: "carlieCard",
      playerId: me.id,
      playerName: me.name,
      amount: dropped.length
    });
    mercyCheck2(s, me, null);
    if (!isOver2(s)) s.current = nextIndex(s, s.current);
    s.version++;
    return s;
  }
  const nActive = activePlayers(s).length;
  const dv = drawValue(card);
  switch (card.kind) {
    case "number":
      if (card.value === 7 && rulesOf(s).sevenZero) {
        s.phase = "chooseSwap";
        s.version++;
        return s;
      }
      if (card.value === 0 && rulesOf(s).sevenZero) rotateHands(s);
      s.current = nextIndex(s, s.current);
      break;
    case "skip":
      s.current = nextIndex(s, s.current, 2);
      break;
    case "skipAll":
      break;
    case "reverse":
      s.direction = s.direction * -1;
      if (s.pendingDraw > 0) {
        s.stackBy = me.id;
        s.current = nextIndex(s, s.current);
        s.log.push(me.name + " reversed the +" + s.pendingDraw + " stack back!");
      } else if (nActive > 2) {
        s.current = nextIndex(s, s.current);
      }
      break;
    case "wildRoulette":
      if (isBlast(s)) {
        afterBlastCardPlayed(s, me, card, a.targetId);
        break;
      }
      s.current = nextIndex(s, s.current);
      s.phase = "rouletteColor";
      s.rouletteBy = me.id;
      break;
    case "neilsCard": {
      const col = a.color ?? s.activeColor;
      s.activeColor = col;
      s.neilColor = col;
      const t = a.targetId ? s.players.find((p) => p.id === a.targetId && !p.out) : void 0;
      if (t) {
        applyNeil(s, me, t);
        s.current = nextIndex(s, s.current);
        break;
      }
      s.phase = "chooseNeilTarget";
      s.version++;
      return s;
    }
    case "garyCard":
      if (isBlast(s)) {
        afterBlastCardPlayed(s, me, card, a.targetId);
        break;
      }
      s.current = nextIndex(s, s.current);
      s.phase = "garyFlip";
      s.garyBy = me.id;
      s.log.push(pname2(s, s.players[s.current].id) + " must flip until a wild card!");
      break;
    case "tenAgain":
      packEvent(s, {
        kind: "tenAgain",
        playerId: me.id,
        playerName: me.name
      });
      s.log.push(me.name + " plays again!");
      break;
    // same player goes again
    case "wildDiscardAll":
      s.phase = "chooseDumpColor";
      s.dumpBy = me.id;
      s.version++;
      return s;
    case "finalBlow": {
      const acts = me.hand.filter((c) => isAction(c));
      const big = acts.length >= FINAL_BLOW_BIG;
      s.handReveal = {
        id: s.version + 1,
        playerId: me.id,
        playerName: me.name,
        cards: me.hand.map((c) => ({
          ...c
        })),
        actionCount: acts.length,
        big
      };
      const nxt = s.players[nextIndex(s, s.current)];
      if (big) {
        for (let i = 0; i < MERCY_LIMIT; i++) if (!drawOne2(s, nxt)) break;
        for (const p of s.players) if (!p.out && p.id !== me.id && p.id !== nxt.id) {
          for (let i = 0; i < 5; i++) if (!drawOne2(s, p)) break;
        }
        s.log.push("FINAL BLOW! " + me.name + " revealed " + acts.length + " action/wild cards: " + nxt.name + " draws " + MERCY_LIMIT + ", everyone else draws 5");
      } else {
        for (let i = 0; i < acts.length; i++) if (!drawOne2(s, nxt)) break;
        s.log.push("FINAL BLOW! " + me.name + " revealed " + acts.length + " action/wild cards: " + nxt.name + " draws " + acts.length);
      }
      packEvent(s, {
        kind: "finalBlow",
        playerId: me.id,
        playerName: me.name,
        targetName: nxt.name,
        amount: big ? MERCY_LIMIT : acts.length,
        detail: big ? "big" : void 0
      });
      mercyCheck2(s, nxt, me.id);
      for (const p of s.players) if (p.id !== nxt.id && p.id !== me.id) mercyCheck2(s, p, me.id);
      if (!isOver2(s)) s.current = nextIndex(s, s.current);
      if (!isOver2(s) && s.players[s.current]?.out) s.current = nextIndex(s, s.current);
      break;
    }
    case "brink": {
      let drawn = 0;
      let i = s.current;
      for (let k = 0; k < s.players.length; k++) {
        const p = s.players[i];
        if (!p.out) while (p.hand.length < BRINK_HAND) {
          if (!drawOne2(s, p)) break;
          drawn++;
        }
        i = (i + s.direction + s.players.length) % s.players.length;
      }
      s.log.push("WILD BRINK! Everyone draws up to " + BRINK_HAND + " cards (" + drawn + " drawn)");
      packEvent(s, {
        kind: "brink",
        playerId: me.id,
        playerName: me.name,
        amount: drawn
      });
      for (const p of s.players) if (p.hand.length === 1) p.calledLast = false;
      s.current = nextIndex(s, s.current);
      break;
    }
    case "discardAll":
    case "universalDump":
    case "colorSwap":
    case "handReset":
      s.current = nextIndex(s, s.current);
      break;
    case "hellNah": {
      const negated = s.pendingDraw;
      s.pendingDraw = 0;
      s.pendingMin = 0;
      s.stackBy = null;
      if (isBlast(s) && s.blast) {
        s.blast.pendingButton = null;
        s.blast.redLeft = 0;
        s.blast.duel = null;
      }
      s.log.push(me.name + " played Tristen's Card! Negated +" + negated + " and loses their turn!");
      s.current = nextIndex(s, s.current);
      break;
    }
    case "aaronCard": {
      const before = s.pendingDraw;
      s.pendingDraw *= 2;
      s.stackBy = me.id;
      if (isBlast(s) && s.blast && s.blast.pendingButton === "red") s.blast.redLeft *= 2;
      s.log.push(me.name + " played Aaron's Card! Doubled +" + before + " to +" + s.pendingDraw + "!");
      const opps = s.players.filter((p) => !p.out && p.id !== me.id);
      const t = opps.length === 1 ? opps[0] : a.targetId ? opps.find((p) => p.id === a.targetId) : void 0;
      if (t) {
        s.current = s.players.indexOf(t);
        s.log.push(me.name + " targeted " + t.name + " with +" + s.pendingDraw + "!");
      } else {
        s.phase = "chooseTargetDraw2";
        s.version++;
        return s;
      }
      break;
    }
    case "targetDraw2": {
      if (isBlast(s)) {
        const b = s.blast ?? (s.blast = {
          pendingButton: null,
          redLeft: 0,
          duel: null,
          seq: 0,
          lastBlast: null
        });
        b.pendingButton = "yellow";
        b.redLeft = 0;
      }
      s.pendingDraw += 2;
      s.pendingMin = 2;
      s.stackBy = me.id;
      const opps = s.players.filter((p) => !p.out && p.id !== me.id);
      offerOvercharge(s, me, card, 2);
      if (opps.length === 1) {
        s.current = s.players.indexOf(opps[0]);
        s.log.push(me.name + " targeted " + opps[0].name + " with +" + s.pendingDraw + "!");
      } else if (a.targetId) {
        const t = s.players.find((p) => p.id === a.targetId);
        s.current = s.players.indexOf(t);
        s.log.push(me.name + " targeted " + t.name + " with +" + s.pendingDraw + "!");
      } else {
        s.phase = "chooseTargetDraw2";
        s.version++;
        return s;
      }
      break;
    }
    default:
      if (isBlast(s) && afterBlastCardPlayed(s, me, card)) {
        offerOvercharge(s, me, card, dv);
        break;
      }
      if (card.kind === "wildRevDraw4" || card.kind === "rosaCard" || card.kind === "reverseDraw8") s.direction = s.direction * -1;
      s.pendingDraw += dv;
      s.pendingMin = dv;
      s.stackBy = me.id;
      if (!((card.kind === "wildRevDraw4" || card.kind === "rosaCard" || card.kind === "reverseDraw8") && nActive === 2)) s.current = nextIndex(s, s.current);
      if (card.kind === "reverseDraw8") packEvent(s, {
        kind: "reverseDraw8",
        playerId: me.id,
        playerName: me.name,
        targetName: s.players[s.current]?.name,
        amount: s.pendingDraw
      });
      offerOvercharge(s, me, card, dv);
  }
  s.version++;
  return s;
}
var OVERCHARGE_KINDS = [
  "draw2",
  "targetDraw2",
  "draw4",
  "wildRevDraw4",
  "rosaCard",
  "wildDraw6",
  "wildDraw10",
  "reverseDraw8"
];
function offerOvercharge(s, me, card, dv) {
  s.overchargeOffer = null;
  const t = tokenOf(s, me.id);
  if (!t || t.used || t.side === "secondWind") return;
  if (!OVERCHARGE_KINDS.includes(card.kind) || dv <= 0) return;
  if (isBlast(s) && card.kind === "wildDraw10") return;
  if (s.pendingDraw <= 0) return;
  const presses = isBlast(s) ? s.blast?.pendingButton === "yellow" ? dv : void 0 : void 0;
  s.overchargeOffer = {
    playerId: me.id,
    added: dv,
    ...presses ? {
      presses
    } : {}
  };
}
function applyNeil(s, me, t) {
  const col = s.neilColor ?? s.activeColor;
  s.neilColor = null;
  s.activeColor = col;
  const ids = [];
  for (const c of t.hand) if (c.color !== null && c.color !== col) {
    c.color = col;
    ids.push(c.id);
  }
  const total = t.hand.filter((c) => c.color !== null).length;
  s.log.push(me.name + " played Neil's Card! " + (t.id === me.id ? "Their own" : t.name + "'s") + " coloured cards are now " + colorName(col) + " (" + total + ")");
  s.packSeq = (s.packSeq ?? 0) + 1;
  s.recolorEvent = {
    id: s.packSeq,
    byId: me.id,
    byName: me.name,
    targetId: t.id,
    targetName: t.name,
    color: col,
    count: total,
    cardIds: t.hand.filter((c) => c.color !== null).map((c) => c.id)
  };
  packEvent(s, {
    kind: "neilsCard",
    playerId: me.id,
    playerName: me.name,
    targetName: t.name,
    amount: total,
    detail: col
  });
}
function loseTurnAfter(s, me) {
  if (me.hand.length === 1) s.lastCallWindow = me.calledLast ? null : me.id;
  if (me.hand.length === 0) {
    finish2(s, me.id, "emptied their hand");
    return;
  }
  s.current = nextIndex(s, s.current);
}
function doSecondWind(s, me) {
  const t = s.tokens[me.id];
  t.used = true;
  t.side = "secondWind";
  const dropped = me.hand.splice(0);
  s.discard.splice(0, 0, ...dropped);
  me.calledLast = false;
  const hadStack = s.pendingDraw;
  s.pendingDraw = 0;
  s.pendingMin = 0;
  s.stackBy = null;
  if (s.blast) {
    s.blast.pendingButton = null;
    s.blast.redLeft = 0;
    s.blast.duel = null;
  }
  if (s.phase === "rouletteColor") {
    s.rouletteBy = null;
  }
  if (s.phase === "garyFlip") {
    s.garyBy = null;
  }
  s.phase = "playing";
  s.rouletteReveal = null;
  let drew = 0;
  for (let i = 0; i < 7; i++) if (drawOne2(s, me)) drew++;
  s.overchargeOffer = null;
  s.log.push(me.name + " used SECOND WIND! Dropped " + dropped.length + " card(s), drew " + drew + " fresh" + (hadStack > 0 ? " and cancelled the +" + hadStack : "") + "!");
  packEvent(s, {
    kind: "secondWind",
    playerId: me.id,
    playerName: me.name,
    amount: drew,
    before: dropped.length,
    detail: hadStack > 0 ? "cancelled +" + hadStack : void 0
  });
  if (s.lastCallWindow === me.id) s.lastCallWindow = null;
  if (!isOver2(s)) s.current = nextIndex(s, s.current);
}
function doOvercharge(s, me) {
  const t = s.tokens[me.id];
  const offer = s.overchargeOffer;
  t.used = true;
  t.side = "overcharge";
  const before = s.pendingDraw;
  s.pendingDraw += offer.added;
  s.pendingMin = offer.added * 2;
  if (isBlast(s) && s.blast && offer.presses) {
    if (s.blast.pendingButton === "red") s.blast.redLeft += offer.presses;
  }
  s.overchargeOffer = null;
  const victim = s.players[s.current];
  s.log.push(me.name + " OVERCHARGED! +" + offer.added + " becomes +" + offer.added * 2 + " (stack +" + before + " -> +" + s.pendingDraw + ")");
  packEvent(s, {
    kind: "overcharge",
    playerId: me.id,
    playerName: me.name,
    targetName: victim && victim.id !== me.id ? victim.name : void 0,
    before,
    after: s.pendingDraw,
    amount: offer.added * 2
  });
}
function resolveGaryFlip(s, me) {
  const flipped = [];
  let hit = false;
  for (; ; ) {
    const c = drawOne2(s, me);
    if (!c) break;
    flipped.push(c);
    if (isWild(c)) {
      hit = true;
      break;
    }
    if (flipped.length >= ROULETTE_DRAW_LIMIT || me.hand.length >= MERCY_LIMIT) break;
  }
  s.log.push(me.name + " flipped " + flipped.length + " card(s) for the Gary Card" + (hit ? " until a wild card came up" : ""));
  s.phase = "playing";
  const by = s.garyBy ?? null;
  s.garyBy = null;
  const out = mercyCheck2(s, me, by);
  s.garyReveal = {
    id: s.version + 1,
    playerId: me.id,
    playerName: me.name,
    color: s.activeColor,
    cards: flipped,
    hit,
    ko: out
  };
  packEvent(s, {
    kind: "garyCard",
    playerId: by ?? me.id,
    playerName: pname2(s, by ?? me.id),
    targetName: me.name,
    amount: flipped.length
  });
  if (!isOver2(s)) s.current = nextIndex(s, s.current);
}
function rouletteBy(s) {
  const b = s.rouletteBy ?? null;
  s.rouletteBy = null;
  return b;
}
function rotateHands(s) {
  const alive = s.players.map((p, i) => ({
    p,
    i
  })).filter((x) => !x.p.out);
  const hands = alive.map((x) => x.p.hand);
  alive.forEach((x, k) => {
    const from = (k - s.direction + alive.length) % alive.length;
    x.p.hand = hands[from];
    x.p.calledLast = false;
  });
  s.log.push("Everyone passes their hand " + (s.direction === 1 ? "forward" : "backward"));
  afterHandChange(s);
}
function afterHandChange(s) {
  s.lastCallWindow = null;
}
function publicView(s) {
  return {
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      handCount: p.hand.length,
      out: p.out,
      calledLast: p.calledLast
    })),
    current: s.players[s.current]?.id ?? null,
    direction: s.direction,
    top: top(s),
    activeColor: s.activeColor,
    pendingDraw: s.pendingDraw,
    pendingMin: s.pendingMin,
    phase: s.phase,
    mustPlay: s.mustPlay,
    lastCallWindow: s.lastCallWindow,
    winner: s.winner,
    drawCount: s.drawPile.length,
    discardCount: s.discard.length,
    knockouts: s.knockouts,
    log: s.log.slice(-12),
    version: s.version,
    rouletteReveal: s.rouletteReveal ?? null,
    tokens: s.tokens ?? null,
    overchargeOffer: s.overchargeOffer ? {
      playerId: s.overchargeOffer.playerId,
      added: s.overchargeOffer.added
    } : null,
    packEvent: s.packEvent ?? null,
    garyReveal: s.garyReveal ?? null,
    recolorEvent: s.recolorEvent ?? null,
    handReveal: s.handReveal ?? null,
    ...isBlast(s) ? {
      mode: "blast",
      blast: blastView(s)
    } : {}
  };
}

// bot.ts
var counts = (hand) => {
  const m = Object.fromEntries(COLORS.map((col) => [col, 0]));
  for (const c of hand) if (c.color) m[c.color]++;
  return m;
};
function bestColor(hand, r) {
  const m = counts(hand);
  let best = COLORS[0];
  for (const c of COLORS) if (m[c] > m[best]) best = c;
  if (r && COLORS.every((c) => m[c] === m[best] === false)) best = COLORS[Math.floor(r() * 4)];
  return best;
}
function pickTarget(s, meId, diff) {
  const opts = s.players.filter((p) => !p.out && p.id !== meId);
  if (!opts.length) return void 0;
  if (diff === "easy") return opts[Math.floor(rng(s) * opts.length)].id;
  return opts.reduce((a, b) => b.hand.length < a.hand.length ? b : a).id;
}
function playAction(s, card, hand, meId, diff) {
  if (card.kind === "hellNah") return {
    type: "play",
    cardId: card.id
  };
  if (card.kind === "neilsCard") {
    const rest = hand.filter((c) => c.id !== card.id);
    const color = bestColor(rest);
    const tid = neilTarget(s, meId, color);
    return {
      type: "play",
      cardId: card.id,
      color,
      targetId: tid
    };
  }
  if (card.kind === "wildDiscardAll") return {
    type: "play",
    cardId: card.id
  };
  if (card.kind === "targetDraw2" || card.kind === "aaronCard") {
    const tid = pickTarget(s, meId, diff);
    return tid ? {
      type: "play",
      cardId: card.id,
      targetId: tid
    } : {
      type: "play",
      cardId: card.id
    };
  }
  if (card.kind === "handReset") return {
    type: "play",
    cardId: card.id,
    color: COLORS[Math.floor(rng(s) * COLORS.length)]
  };
  if (isWild(card) && card.kind !== "wildRoulette") return {
    type: "play",
    cardId: card.id,
    color: bestColor(hand.filter((c) => c.id !== card.id))
  };
  return {
    type: "play",
    cardId: card.id
  };
}
function neilTarget(s, meId, color) {
  const me = s.players.find((p) => p.id === meId);
  const opps = s.players.filter((p) => !p.out && p.id !== meId);
  if (!opps.length) return meId;
  const t = opps.reduce((a, b) => b.hand.length < a.hand.length ? b : a);
  const myOff = me.hand.filter((c) => c.color !== null && c.color !== color).length;
  const myOn = me.hand.filter((c) => c.color === color).length;
  if (myOff >= 3 && myOn <= 1 && t.hand.length > 3) return meId;
  return t.id;
}
function score(s, me, c, diff) {
  const nxt = s.players[nextIndex(s, s.current)];
  const threat = nxt && nxt.hand.length <= 2 ? 1 : 0;
  const dv = drawValue(c);
  if (s.pendingDraw > 0) return 100 + dv;
  let v = 0;
  if (c.kind === "discardAll") v = 60 + 5 * me.hand.filter((x) => x.color === c.color && x.id !== c.id).length;
  else if (c.kind === "universalDump") {
    const rest = me.hand.filter((x) => x.id !== c.id);
    const myDrop = rest.filter((x) => x.color === c.color).length;
    const opps = s.players.filter((p) => !p.out && p.id !== me.id);
    if (rest.length - myDrop === 0) v = 500;
    else if (opps.some((p) => p.hand.length > 0 && p.hand.every((x) => x.color === c.color))) v = -100;
    else {
      const oppDrop = opps.reduce((n, p) => n + p.hand.filter((x) => x.color === c.color).length, 0);
      const oppThreat = opps.some((p) => p.hand.length <= 2) ? 8 : 0;
      v = 18 + oppDrop * 7 + myDrop * 4 + oppThreat - (diff === "easy" ? 6 : 0);
    }
  } else if (c.kind === "targetDraw2") {
    const anyThreat = s.players.some((p) => !p.out && p.id !== me.id && p.hand.length <= 2) ? 1 : 0;
    v = 44 + anyThreat * 32;
  } else if (dv > 0) v = 40 + dv * 2 + threat * 30 - (isWild(c) ? 15 : 0);
  else if (c.kind === "skipAll") v = 45 + threat * 10;
  else if (c.kind === "skip" || c.kind === "reverse") v = 30 + threat * 20;
  else if (c.kind === "colorSwap") {
    const mine = me.hand.filter((x) => x.id !== c.id);
    const matchActive = mine.filter((x) => x.color === s.activeColor).length;
    v = 22 + (matchActive === 0 ? 14 : 0) + threat * 12 + (mine.length <= 2 ? 10 : 0);
  } else if (c.kind === "handReset") {
    const restLen = me.hand.length - 1;
    if (restLen <= 2) v = -200;
    else if (restLen <= 5) v = -50;
    else if (restLen <= 7) v = 10;
    else v = 75 + (restLen - 8) * 6 + (restLen >= 16 ? 40 : 0);
  } else if (c.kind === "wildRoulette" || c.kind === "garyCard") v = 35 + threat * 25;
  else if (c.kind === "reverseDraw8") v = 48 + threat * 30 - 10;
  else if (c.kind === "tenAgain") v = 34;
  else if (c.kind === "wildDiscardAll") {
    const rest = me.hand.filter((x) => x.id !== c.id);
    const best = Math.max(0, ...COLORS.map((col) => rest.filter((x) => x.color === col).length));
    v = rest.length - best === 0 && rest.length > 0 ? 500 : 20 + best * 9;
  } else if (c.kind === "finalBlow") {
    const acts = me.hand.filter((x) => x.id !== c.id && isAction(x)).length;
    v = 25 + acts * 6 + (acts >= 7 ? 60 : 0);
  } else if (c.kind === "brink") {
    const opps = s.players.filter((p) => !p.out && p.id !== me.id);
    const lowOpp = opps.some((p) => p.hand.length <= 3);
    v = lowOpp ? 70 : me.hand.length >= 16 ? 5 : 15;
  } else if (c.kind === "carlieCard") {
    const rest = me.hand.length - 1;
    v = rest >= 6 ? 80 : rest >= 4 ? 50 : rest >= 2 ? 15 : -20;
  } else if (c.kind === "neilsCard") v = 24 + threat * 10;
  else if (c.kind === "number" && c.value === 7 && rulesOf(s).sevenZero) {
    const min = Math.min(...s.players.filter((p) => !p.out && p.id !== me.id).map((p) => p.hand.length));
    v = me.hand.length >= min + 3 ? 55 : 8;
  } else if (c.kind === "number" && c.value === 0 && rulesOf(s).sevenZero) v = 15;
  else if (isWild(c)) v = 5;
  else v = 20 + (c.value ?? 0) / 10;
  if (c.color) v += counts(me.hand)[c.color];
  if (diff === "hard" && me.hand.length <= 3 && isWild(c)) v += 5;
  return v;
}
function botDecide(s, botId, diff = "normal") {
  const me = s.players.find((p) => p.id === botId);
  const r = () => rng(s);
  if (canOvercharge(s, botId) && s.overchargeOffer && s.players[s.current]?.id !== botId) {
    const added = s.overchargeOffer.added;
    if (diff === "easy" ? r() < 0.5 : added >= 2) return {
      type: "overcharge"
    };
    return {
      type: "passOvercharge"
    };
  }
  if (s.phase === "garyFlip") {
    const hn = rulesOf(s).hellNah ? me.hand.find((c) => c.kind === "hellNah") : void 0;
    if (hn) return {
      type: "play",
      cardId: hn.id
    };
    return {
      type: "garyFlip"
    };
  }
  if (s.phase === "chooseDumpColor") {
    const cols = [...COLORS];
    const best = cols.reduce((a, b) => me.hand.filter((c) => c.color === b).length > me.hand.filter((c) => c.color === a).length ? b : a);
    return {
      type: "dumpColor",
      color: best
    };
  }
  if (s.phase === "chooseNextColor") return {
    type: "nextColor",
    color: bestColor(me.hand)
  };
  if (s.phase === "chooseNeilTarget") {
    const col = s.neilColor ?? s.activeColor;
    return {
      type: "neilTarget",
      targetId: neilTarget(s, botId, col)
    };
  }
  if (canSecondWind(s, botId)) {
    const danger = me.hand.length >= 18 || s.pendingDraw >= 6 && me.hand.length + s.pendingDraw >= 22 || s.pendingDraw >= 10;
    const bigHand = me.hand.length >= 14 && s.pendingDraw === 0 && diff !== "easy";
    if (danger || bigHand) return {
      type: "useToken"
    };
  }
  if (s.phase === "chooseSwap") {
    const opts = s.players.filter((p) => !p.out && p.id !== me.id);
    if (diff === "easy") return {
      type: "swap",
      targetId: opts[Math.floor(r() * opts.length)].id
    };
    const t = opts.reduce((a, b) => b.hand.length < a.hand.length ? b : a);
    return {
      type: "swap",
      targetId: t.id
    };
  }
  if (s.phase === "chooseTargetDraw2") {
    const tid = pickTarget(s, me.id, diff);
    return {
      type: "targetDraw2",
      targetId: tid
    };
  }
  if (s.phase === "rouletteColor") {
    const hn = rulesOf(s).hellNah ? me.hand.find((c) => c.kind === "hellNah") : void 0;
    if (hn) return {
      type: "play",
      cardId: hn.id
    };
    return {
      type: "rouletteColor",
      color: bestColor(me.hand)
    };
  }
  if (s.lastCallWindow && s.lastCallWindow !== me.id && (diff !== "easy" || r() < 0.4)) {
    const t = s.players.find((p) => p.id === s.lastCallWindow);
    if (t && t.hand.length === 1 && !t.calledLast) return {
      type: "catch",
      targetId: t.id
    };
  }
  let playable = me.hand.filter((c) => (!s.mustPlay || s.mustPlay === c.id) && canPlay(s, c));
  if (playable.length === 0) return {
    type: "draw"
  };
  if (diff === "easy") {
    if (r() < 0.35) {
      const c = playable[Math.floor(r() * playable.length)];
      return playAction(s, c, me.hand, me.id, diff);
    }
  }
  if (s.pendingDraw > 0) {
    const rank = (c) => c.kind === "reverse" ? 0 : c.kind === "hellNah" ? s.pendingDraw >= 4 ? 1 : 25 : c.kind === "aaronCard" ? 2 : 10 + drawValue(c) * 2 + (isWild(c) ? 1 : 0);
    playable = [
      ...playable
    ].sort((a, b) => rank(a) - rank(b));
  } else playable = [
    ...playable
  ].sort((a, b) => score(s, me, b, diff) - score(s, me, a, diff));
  return playAction(s, playable[0], me.hand, me.id, diff);
}
function botShouldCall(s, botId, diff = "normal") {
  const me = s.players.find((p) => p.id === botId);
  if (!me || me.out || s.phase === "finished" || me.calledLast) return false;
  if (me.hand.length === 0 || me.hand.length > 2) return false;
  if (diff === "easy") return rng(s) < 0.6;
  return true;
}

// store.ts
var STARTER_POINTS = 50;
var ONLINE_WIN_REWARD = 100;
var SLEEVES = [
  {
    id: "classic",
    kind: "sleeve",
    tier: "starter",
    name: "Classic Storm",
    price: 0,
    desc: "The 4-colour Layered Storm Waves emblem on a deep navy back.",
    accent: "#9fb4d8"
  },
  {
    id: "arcane",
    kind: "sleeve",
    tier: "fantasy",
    name: "Arcane Sigil",
    price: 100,
    desc: "Deep indigo rune mandala with cyan & gold filigree.",
    accent: "#4de8ff"
  },
  {
    id: "dragonscale",
    kind: "sleeve",
    tier: "fantasy",
    name: "Obsidian Dragonscale",
    price: 150,
    desc: "Forged black scales, molten veins & dragon eye crest.",
    accent: "#ff6a33"
  },
  {
    id: "knight",
    kind: "sleeve",
    tier: "fantasy",
    name: "Gilded Knight Crest",
    price: 150,
    desc: "Royal crimson banner with gold heraldic shield & blades.",
    accent: "#f5c542"
  },
  {
    id: "astrolabe",
    kind: "sleeve",
    tier: "fantasy",
    name: "Celestial Astrolabe",
    price: 200,
    desc: "Midnight star chart with golden orbital rings.",
    accent: "#b794f6"
  },
  {
    id: "kraken",
    kind: "sleeve",
    tier: "fantasy",
    name: "Coral Kraken",
    price: 200,
    desc: "Abyssal sea teal with gilded tentacles & pearl compass.",
    accent: "#2fd4bf"
  },
  {
    id: "sunfire",
    kind: "sleeve",
    tier: "fantasy",
    name: "Sunfire Pyramid",
    price: 250,
    desc: "Desert obsidian pyramid crowned with radiant solar rays.",
    accent: "#ffb830"
  },
  {
    id: "q-cardback",
    kind: "sleeve",
    tier: "fantasy",
    name: "Royal Emerald Crest",
    price: 100,
    desc: "Gilded crimson crest with an emerald gem centerpiece.",
    accent: "#36d977"
  },
  {
    id: "q-lightning",
    kind: "sleeve",
    tier: "fantasy",
    name: "Stormcaller",
    price: 150,
    desc: "Wizard summoning a jagged thunderbolt from storm clouds.",
    accent: "#6ecbff"
  },
  {
    id: "q-book",
    kind: "sleeve",
    tier: "fantasy",
    name: "Forbidden Grimoire",
    price: 175,
    desc: "Arcane spellbook bound with glowing emerald sigil ribbons.",
    accent: "#7ce84b"
  },
  {
    id: "q-bloodring",
    kind: "sleeve",
    tier: "fantasy",
    name: "Crimson Signet",
    price: 200,
    desc: "Forged golden battle ring over a deep scarlet crest.",
    accent: "#e54238"
  },
  {
    id: "q-mimic",
    kind: "sleeve",
    tier: "fantasy",
    name: "Cursed Mimic",
    price: 225,
    desc: "Grinning dungeon mimic chest overflowing with gold loot.",
    accent: "#f29f38"
  }
];
var WEDGES = [
  {
    id: "slate",
    kind: "wedge",
    tier: "starter",
    name: "Slate Storm",
    price: 0,
    desc: "Classic dark tabletop felt.",
    accent: "#3d4c6e"
  },
  {
    id: "crimson",
    kind: "wedge",
    tier: "tint",
    name: "Crimson Ember",
    price: 50,
    desc: "Deep crimson velvet glow.",
    accent: "#d93848"
  },
  {
    id: "indigo",
    kind: "wedge",
    tier: "tint",
    name: "Royal Indigo",
    price: 50,
    desc: "Rich royal indigo felt.",
    accent: "#5b5ce6"
  },
  {
    id: "emerald",
    kind: "wedge",
    tier: "tint",
    name: "Emerald Grove",
    price: 50,
    desc: "Lush emerald table felt.",
    accent: "#1ea86a"
  },
  {
    id: "solar",
    kind: "wedge",
    tier: "tint",
    name: "Solar Gold",
    price: 75,
    desc: "Warm gilded amber radiance.",
    accent: "#e5a024"
  },
  {
    id: "cyber",
    kind: "wedge",
    tier: "tint",
    name: "Cyber Teal",
    price: 75,
    desc: "Neon-edged cybernetic teal.",
    accent: "#00c8c8"
  },
  {
    id: "underwater",
    kind: "wedge",
    tier: "scenic",
    name: "Underwater",
    price: 150,
    desc: "Deep ocean caustics & gently rising bubbles.",
    accent: "#17b5c9"
  },
  {
    id: "desert",
    kind: "wedge",
    tier: "scenic",
    name: "Desert Temple",
    price: 175,
    desc: "Warm sandstone masonry with golden geometric trim.",
    accent: "#e6a245"
  },
  {
    id: "volcanic",
    kind: "wedge",
    tier: "scenic",
    name: "Volcanic Forge",
    price: 200,
    desc: "Cracked basalt with glowing magma veins & embers.",
    accent: "#ff5226"
  },
  {
    id: "void",
    kind: "wedge",
    tier: "scenic",
    name: "Starlit Void",
    price: 250,
    desc: "Deep nebula cosmos with twinkling constellations.",
    accent: "#9d7dff"
  },
  {
    id: "forest",
    kind: "wedge",
    tier: "scenic",
    name: "Enchanted Forest",
    price: 300,
    desc: "Mossy woodland canopy with drifting golden fireflies.",
    accent: "#58c964"
  },
  {
    id: "q-belltowers",
    kind: "wedge",
    tier: "scenic",
    name: "Starlit Belltowers",
    price: 175,
    desc: "Fantasy castle towers under a starry night sky.",
    accent: "#63b86b"
  },
  {
    id: "q-treasure",
    kind: "wedge",
    tier: "scenic",
    name: "Abyssal Treasure",
    price: 200,
    desc: "Sunken golden chest guarded by kraken tentacles.",
    accent: "#28a9e0"
  },
  {
    id: "q-cult",
    kind: "wedge",
    tier: "scenic",
    name: "Monolith Shrine",
    price: 225,
    desc: "Desert monolith lit by night-sky beams.",
    accent: "#d9a45b"
  },
  {
    id: "q-seamonster",
    kind: "wedge",
    tier: "scenic",
    name: "Kraken Bay",
    price: 250,
    desc: "Shipwreck cove with a rising sea monster.",
    accent: "#2cd4c4"
  },
  {
    id: "animal-cheetah",
    kind: "wedge",
    tier: "animal",
    name: "Cheetah",
    price: 0,
    desc: "Warm golden-amber felt with solid dark cheetah spots.",
    accent: "#d9a13b"
  },
  {
    id: "animal-leopard",
    kind: "wedge",
    tier: "animal",
    name: "Leopard",
    price: 0,
    desc: "Golden-tan felt with rich dark leopard rosettes.",
    accent: "#c8923a"
  },
  {
    id: "animal-tiger",
    kind: "wedge",
    tier: "animal",
    name: "Tiger",
    price: 0,
    desc: "Deep burnt orange felt with bold dark tiger stripes.",
    accent: "#e0762a"
  },
  {
    id: "animal-zebra",
    kind: "wedge",
    tier: "animal",
    name: "Zebra",
    price: 0,
    desc: "Charcoal and cream zebra stripes under a soft felt vignette.",
    accent: "#d8d3c8"
  },
  {
    id: "animal-cowhide",
    kind: "wedge",
    tier: "animal",
    name: "Cowhide",
    price: 0,
    desc: "Playful black-and-cream cowhide patches. Moo!",
    accent: "#e9e2d0"
  },
  {
    id: "chasing-rgb",
    kind: "wedge",
    tier: "rgb",
    name: "Chasing RGB",
    price: 0,
    desc: "Obsidian gaming-desk felt with a rainbow glow chasing around the oval rail.",
    accent: "#ff3df0"
  },
  {
    id: "animal-giraffe",
    kind: "wedge",
    tier: "animal",
    name: "Giraffe",
    price: 0,
    desc: "Sandy gold felt with warm brown giraffe patches.",
    accent: "#d8a64a"
  }
];
var CATALOG = [
  ...SLEEVES,
  ...WEDGES
];
var itemById = (id) => CATALOG.find((x) => x.id === id);
function defaultProfile() {
  return {
    points: STARTER_POINTS,
    owned: [
      "classic",
      "slate"
    ],
    sleeveId: "classic",
    wedgeId: "slate"
  };
}
function normalizeProfile(p) {
  const base = defaultProfile();
  if (!p) return base;
  const ownedSet = /* @__PURE__ */ new Set([
    "classic",
    "slate",
    "animal-cheetah",
    "animal-leopard",
    "animal-tiger",
    "animal-zebra",
    "animal-cowhide",
    "animal-giraffe",
    "chasing-rgb",
    ...Array.isArray(p.owned) ? p.owned : []
  ]);
  const sleeveId = typeof p.sleeveId === "string" && ownedSet.has(p.sleeveId) && itemById(p.sleeveId)?.kind === "sleeve" ? p.sleeveId : "classic";
  const wedgeId = typeof p.wedgeId === "string" && ownedSet.has(p.wedgeId) && itemById(p.wedgeId)?.kind === "wedge" ? p.wedgeId : "slate";
  return {
    points: Math.max(0, Math.floor(Number(p.points ?? base.points) || 0)),
    owned: Array.from(ownedSet),
    sleeveId,
    wedgeId
  };
}
var StoreError = class extends Error {
};
function buyItem(profile, itemId) {
  const item = itemById(itemId);
  if (!item) throw new StoreError("Unknown store item");
  const p = normalizeProfile(profile);
  if (p.owned.includes(item.id)) throw new StoreError("Already owned");
  if (p.points < item.price) throw new StoreError("Not enough Storm Points (" + p.points + " / " + item.price + ")");
  const next = {
    points: p.points - item.price,
    owned: [
      ...p.owned,
      item.id
    ],
    sleeveId: item.kind === "sleeve" ? item.id : p.sleeveId,
    wedgeId: item.kind === "wedge" ? item.id : p.wedgeId
  };
  return next;
}
function equipItem(profile, itemId) {
  const item = itemById(itemId);
  if (!item) throw new StoreError("Unknown store item");
  const p = normalizeProfile(profile);
  if (!p.owned.includes(item.id)) throw new StoreError("You do not own that item yet");
  return {
    ...p,
    sleeveId: item.kind === "sleeve" ? item.id : p.sleeveId,
    wedgeId: item.kind === "wedge" ? item.id : p.wedgeId
  };
}
function awardGameWin(profile, amount = ONLINE_WIN_REWARD) {
  const p = normalizeProfile(profile);
  return {
    ...p,
    points: p.points + Math.max(0, Math.floor(amount))
  };
}
function randomBotCosmetics(seedIdx) {
  const s = SLEEVES[(seedIdx * 3 + 1) % SLEEVES.length];
  const w = WEDGES[(seedIdx * 5 + 2) % WEDGES.length];
  return {
    sleeveId: s.id,
    wedgeId: w.id
  };
}

// rooms.ts
var DEFAULT_SETTINGS = {
  winMode: "single",
  stacking: true,
  sevenZero: true,
  mercy: true,
  hellNah: false,
  aaronCard: false,
  rosaCard: false,
  botDifficulty: "normal",
  targetDraw2: true,
  garyCard: false,
  carlieCard: false,
  neilsCard: false,
  stormToken: false,
  reverseDraw8: false,
  tenAgain: false,
  wildDiscardAll: false,
  finalBlow: false,
  brink: false
};
var PACK_KEYS = [
  "targetDraw2",
  "garyCard",
  "carlieCard",
  "neilsCard",
  "stormToken",
  "reverseDraw8",
  "tenAgain",
  "wildDiscardAll",
  "finalBlow",
  "brink"
];
var MAX_SEATS = 10;
var MAX_TABLETOPS = 4;
var TABLETOP_STALE_MS = 9e4;
var DISCONNECT_GRACE_MS = 8e3;
var HUMAN_STALE_MS = 35e3;
var HUMAN_HEARTBEAT_WRITE_MS = 1e4;
var LOBBY_HEARTBEAT_WRITE_MS = 2e4;
var TARGET_SCORE = 1e3;
var PUBLIC_LOBBY_STALE_MS = 30 * 6e4;
var PUBLIC_LOBBY_IDLE_MS = 9e4;
var HOST_BG_MAX_CHARS = 4e5;
var HOST_BG_SKINS = [
  "classic-green",
  "animal-cheetah",
  "animal-cheetah-pink",
  "animal-cheetah-charcoal",
  "animal-leopard",
  "animal-leopard-pink",
  "animal-leopard-charcoal",
  "animal-tiger",
  "animal-tiger-pink",
  "animal-tiger-charcoal",
  "animal-zebra",
  "animal-zebra-pink",
  "animal-zebra-charcoal",
  "animal-cowhide",
  "animal-cowhide-pink",
  "animal-cowhide-charcoal",
  "animal-giraffe",
  "animal-giraffe-pink",
  "animal-giraffe-charcoal",
  "chasing-rgb"
];
var HOST_BG_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/]+={0,2}$/;
function sanitizeHostBg(v, by) {
  if (v === null || v === void 0) return null;
  if (typeof v !== "object") throw new HttpError(400, "Bad background");
  const o = v;
  const fit = o.fit === "center" ? "center" : "cover";
  if (typeof o.skin === "string" && o.skin) {
    if (!HOST_BG_SKINS.includes(o.skin)) throw new HttpError(400, "Unknown table skin");
    if (o.skin === "classic-green") return null;
    return {
      skin: o.skin,
      fit: "cover",
      by,
      at: Date.now()
    };
  }
  const url = typeof o.url === "string" ? o.url : "";
  if (!url) return null;
  if (url.length > HOST_BG_MAX_CHARS) throw new HttpError(413, "Background image is too large");
  if (!HOST_BG_RE.test(url)) throw new HttpError(400, "Background must be a PNG, JPEG or WebP image");
  return {
    url,
    fit,
    by,
    at: Date.now()
  };
}
var HttpError = class extends Error {
  status;
  constructor(status, msg) {
    super(msg);
    this.status = status;
  }
};
var enc = new TextEncoder();
async function sha256(s) {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
var playerKeyFor = (clientId) => sha256("heapstorm:" + clientId).then((h) => h.slice(0, 32));
function randomToken() {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
var CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomCode() {
  const b = crypto.getRandomValues(new Uint8Array(5));
  return Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join("");
}
var cleanName = (n) => String(n ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 24) || "Player";
var cleanCode = (c) => String(c ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
function normalize(room) {
  room.spectators ??= [];
  room.settings = {
    ...DEFAULT_SETTINGS,
    ...room.settings ?? {}
  };
  room.matchWinner ??= null;
  room.handResult ??= null;
  room.botTick ??= 0;
  room.tabletops ??= [];
  room.kicked ??= [];
  if (room.tableTokenHash && !room.tabletops.some((t) => t.tokenHash === room.tableTokenHash)) room.tabletops.push({
    id: crypto.randomUUID(),
    tokenHash: room.tableTokenHash,
    linkedAt: Date.now(),
    seenAt: Date.now()
  });
  delete room.tableTokenHash;
  for (const s of [
    ...room.seats,
    ...room.spectators
  ]) {
    s.bot ??= false;
    s.botSub ??= false;
    s.roundWins ??= 0;
    s.gameWins ??= s.wins ?? 0;
    s.sleeveId ??= "classic";
    s.wedgeId ??= "slate";
    s.seenAt ??= s.joinedAt ?? Date.now();
  }
  for (const s of room.seats) s.spectator = false;
  if (room.game) {
    normalizeColorsDeep(room.game);
    if (Array.isArray(room.game.log)) room.game.log = room.game.log.map(relabelLegacyText);
  }
  return room;
}
var modeOf = (room) => room.mode === "blast" ? "blast" : "classic";
var cleanMode = (v) => v === "blast" ? "blast" : v === "classic" ? "classic" : null;
var rulesOfSettings = (st) => ({
  stacking: st.stacking,
  sevenZero: st.sevenZero,
  mercy: st.mercy,
  hellNah: !!st.hellNah,
  aaronCard: !!st.aaronCard,
  rosaCard: !!st.rosaCard,
  targetDraw2: st.targetDraw2 !== false,
  garyCard: !!st.garyCard,
  carlieCard: !!st.carlieCard,
  neilsCard: !!st.neilsCard,
  ...st.doubleWilds === true ? { doubleWilds: true } : {},
  ...st.doubleColourCards === true ? { doubleColourCards: true } : {},
  stormToken: !!st.stormToken,
  reverseDraw8: !!st.reverseDraw8,
  tenAgain: !!st.tenAgain,
  wildDiscardAll: !!st.wildDiscardAll,
  finalBlow: !!st.finalBlow,
  brink: !!st.brink
});
var isBotId = (room) => (id) => !!room.seats.find((s) => s.id === id)?.bot;
async function newSeat(name, clientId, seatNo, bot = false, cosmetics) {
  const token = randomToken();
  const c = cosmetics ?? (bot ? randomBotCosmetics(seatNo + Math.floor(Math.random() * 7)) : {
    sleeveId: "classic",
    wedgeId: "slate"
  });
  const seat = {
    id: crypto.randomUUID(),
    name,
    playerKey: bot ? "bot:" + crypto.randomUUID() : await playerKeyFor(clientId),
    tokenHash: await sha256(token),
    seat: seatNo,
    score: 0,
    wins: 0,
    roundWins: 0,
    gameWins: 0,
    sleeveId: c.sleeveId,
    wedgeId: c.wedgeId,
    bot,
    botSub: false,
    spectator: false,
    joinedAt: Date.now(),
    seenAt: Date.now()
  };
  return {
    token,
    seat
  };
}
async function auth(room, token) {
  const h = await sha256(String(token ?? ""));
  const seat = [
    ...room.seats,
    ...room.spectators
  ].find((s) => s.tokenHash === h);
  if (!seat) throw new HttpError(403, "Unknown player token for this room");
  return seat;
}
function snapshot(room, seat) {
  const g = room.game;
  const spectating = !!seat?.spectator;
  const inGame = !!seat && !!g && g.players.some((p) => p.id === seat.id);
  return {
    room: {
      code: room.code,
      status: room.status,
      hostId: room.hostId,
      handNumber: room.handNumber,
      lastHandScore: room.lastHandScore,
      settings: room.settings,
      matchWinner: room.matchWinner,
      handResult: room.handResult,
      botTick: room.botTick,
      rev: room.rev ?? 0,
      sameRoom: !!room.sameRoom,
      hostTableBg: room.hostTableBg ?? null,
      isPublic: room.isPublic === true,
      mode: modeOf(room),
      tabletops: room.tabletops?.length ?? 0,
      maxTabletops: MAX_TABLETOPS,
      maxPlayers: MAX_SEATS
    },
    seats: room.seats.map((s) => ({
      id: s.id,
      name: s.name,
      seat: s.seat,
      score: s.score,
      wins: s.gameWins ?? s.wins,
      roundWins: s.roundWins ?? 0,
      gameWins: s.gameWins ?? s.wins,
      sleeveId: s.sleeveId ?? "classic",
      wedgeId: s.wedgeId ?? "slate",
      bot: !!s.bot,
      botSub: !!s.botSub
    })),
    spectators: room.spectators.map((s) => ({
      id: s.id,
      name: s.name
    })),
    view: g ? publicView(g) : null,
    you: seat?.id ?? null,
    spectating: spectating || !!seat && !!g && room.status !== "lobby" && !inGame,
    hand: seat && g && inGame ? g.players.find((p) => p.id === seat.id)?.hand ?? [] : []
  };
}
function tableSnapshot(room) {
  const snap = snapshot(room, null);
  return {
    ...snap,
    hand: [],
    table: true,
    tableLinked: (room.tabletops?.length ?? 0) > 0
  };
}
async function authTable(room, tok) {
  if (!room.sameRoom) throw new HttpError(403, "This room is not a Same Room game");
  const t = String(tok ?? "");
  const h = t ? await sha256(t) : "";
  const slot = h ? (room.tabletops ?? []).find((x) => x.tokenHash === h) : void 0;
  if (!slot) throw new HttpError(403, "Invalid table token");
  slot.seenAt = Date.now();
}
function pruneTabletops(room) {
  const now = Date.now();
  room.tabletops = (room.tabletops ?? []).filter((t) => now - (t.seenAt ?? t.linkedAt) < TABLETOP_STALE_MS);
}
async function addTabletop(room) {
  pruneTabletops(room);
  if ((room.tabletops ?? []).length >= MAX_TABLETOPS) throw new HttpError(409, "All " + MAX_TABLETOPS + " Tabletop Device slots are in use");
  const token = randomToken();
  room.tabletops.push({
    id: crypto.randomUUID(),
    tokenHash: await sha256(token),
    linkedAt: Date.now(),
    seenAt: Date.now()
  });
  return token;
}
function seatSpectators(room) {
  while (room.spectators.length > 0) {
    if (room.seats.length >= MAX_SEATS) {
      const bi = [
        ...room.seats
      ].reverse().find((s) => s.bot && s.id !== room.hostId);
      if (!bi) break;
      room.seats = room.seats.filter((s) => s !== bi);
    }
    const sp = room.spectators.shift();
    sp.spectator = false;
    room.seats.push(sp);
  }
  room.seats.forEach((s, i) => {
    s.seat = i;
  });
}
function transferHostIfNeeded(room) {
  const curHost = room.seats.find((s) => s.id === room.hostId && !s.bot);
  if (curHost) return;
  const nextHost = [
    ...room.seats
  ].filter((s) => !s.bot).sort((a, b) => a.seat - b.seat)[0] ?? room.spectators.find((s) => !s.bot);
  if (nextHost) room.hostId = nextHost.id;
}
function closeRoom(room) {
  room.status = "finished";
  room.isPublic = false;
  room.closed = true;
  room.seats = [];
  room.spectators = [];
}
function closeRoomIfEmpty(room) {
  if (room.status === "playing") return false;
  const hasHuman = room.seats.some((s) => !s.bot) || room.spectators.some((s) => !s.bot);
  if (hasHuman) return false;
  closeRoom(room);
  return true;
}
function convertSeatToBotSub(room, seat, reason) {
  if (seat.bot) return false;
  seat.bot = true;
  seat.botSub = true;
  if (room.game) {
    const msg = seat.name + (reason === "left" ? " left \u2014 Bot (Sub) took over!" : " disconnected \u2014 Bot (Sub) took over!");
    room.game.log.push(msg);
    if (room.game.log.length > 60) room.game.log.splice(0, room.game.log.length - 60);
  }
  transferHostIfNeeded(room);
  return true;
}
function reclaimBotSub(room, seat, now) {
  if (!seat.botSub) return false;
  seat.bot = false;
  seat.botSub = false;
  seat.seenAt = now;
  if (room.game) {
    room.game.log.push(seat.name + " reconnected and reclaimed their seat!");
    if (room.game.log.length > 60) room.game.log.splice(0, room.game.log.length - 60);
  }
  transferHostIfNeeded(room);
  return true;
}
function sweepStaleHumans(room, excludeSeatId, now) {
  if (room.status !== "playing" || !room.game || room.game.phase === "finished") return false;
  let changed = false;
  for (const s of room.seats) {
    if (s.bot || s.id === excludeSeatId) continue;
    const last = s.seenAt ?? s.joinedAt ?? now;
    if (now - last >= HUMAN_STALE_MS) {
      if (convertSeatToBotSub(room, s, "disconnected")) changed = true;
    }
  }
  return changed;
}
function startHand(room) {
  seatSpectators(room);
  if (room.seats.length < 2) throw new HttpError(400, "Need at least 2 players (add a bot or invite a friend)");
  room.handNumber += 1;
  room.status = "playing";
  room.matchWinner = null;
  room.handResult = null;
  const now = Date.now();
  for (const s of room.seats) {
    if (!s.bot) s.seenAt = now;
  }
  room.game = newGame(room.seats.map((s) => ({
    id: s.id,
    name: s.name
  })), void 0, void 0, rulesOfSettings(room.settings), modeOf(room));
  room.game.current = (room.handNumber - 1) % room.seats.length;
}
async function recordHand(store, room) {
  const g = room.game;
  if (!g?.winner || room.recordedHand === room.handNumber) return;
  room.recordedHand = room.handNumber;
  const pts = handScore(g);
  room.lastHandScore = pts;
  room.handResult = {
    hand: room.handNumber,
    winner: g.winner,
    points: pts
  };
  let gameWinnerId = null;
  for (const s of room.seats) {
    const win = s.id === g.winner;
    if (win) {
      s.roundWins = (s.roundWins ?? 0) + 1;
      s.score += pts;
      const wonGame = room.settings.winMode === "single" || s.score >= TARGET_SCORE;
      if (wonGame) {
        s.gameWins = (s.gameWins ?? s.wins ?? 0) + 1;
        s.wins = s.gameWins;
        if (room.settings.winMode === "points") gameWinnerId = s.id;
      }
    }
  }
  if (gameWinnerId) room.matchWinner = gameWinnerId;
  const gameEnded = room.settings.winMode === "single" || !!gameWinnerId;
  const reward = store.winReward ?? ONLINE_WIN_REWARD;
  if (gameEnded) room.handResult.storeReward = reward;
  for (const s of room.seats) {
    if (s.bot) continue;
    const win = s.id === g.winner;
    const wonGame = room.settings.winMode === "single" ? win : s.id === gameWinnerId;
    const kos = g.knockouts.filter((k) => k.by === s.id).length;
    const cur = await store.leaderboard(s.playerKey);
    await store.saveLeaderboard({
      player_key: s.playerKey,
      display_name: s.name,
      wins: (cur?.wins ?? 0) + (wonGame ? 1 : 0),
      points: Number(cur?.points ?? 0) + (win ? pts : 0),
      games_played: (cur?.games_played ?? 0) + (gameEnded ? 1 : 0),
      knockouts: (cur?.knockouts ?? 0) + kos,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (wonGame && store.loadProfile && store.saveProfile) {
      const prof = normalizeProfile(await store.loadProfile(s.playerKey));
      await store.saveProfile(s.playerKey, s.name, awardGameWin(prof, reward));
    }
  }
}
async function runBots(store, room, maxActions = 12) {
  const g = room.game;
  if (!g || room.status !== "playing") return 0;
  const isBot = isBotId(room);
  const diff = room.settings.botDifficulty;
  let n = 0;
  while (n < maxActions && g.phase !== "finished") {
    const caller = g.players.find((p) => isBot(p.id) && botShouldCall(g, p.id, diff));
    if (caller) {
      apply(g, caller.id, {
        type: "callLast"
      });
      n++;
      continue;
    }
    const offerId = g.overchargeOffer?.playerId;
    if (offerId && isBot(offerId) && g.players[g.current]?.id !== offerId) {
      let oa = botDecide(g, offerId, diff);
      if (oa.type !== "overcharge" && oa.type !== "passOvercharge") oa = {
        type: "passOvercharge"
      };
      try {
        apply(g, offerId, oa);
      } catch {
        apply(g, offerId, {
          type: "passOvercharge"
        });
      }
      n++;
      break;
    }
    const cur = g.players[s_current(g)];
    if (!cur || !isBot(cur.id)) {
      if (g.lastCallWindow) {
        const catcher = g.players.find((p) => isBot(p.id) && p.id !== g.lastCallWindow && !p.out);
        if (catcher && diff !== "easy") {
          const t = g.players.find((p) => p.id === g.lastCallWindow);
          if (t && t.hand.length === 1 && !t.calledLast) {
            apply(g, catcher.id, {
              type: "catch",
              targetId: t.id
            });
            n++;
            continue;
          }
        }
      }
      break;
    }
    let a = botDecide(g, cur.id, diff);
    if (g.mode === "blast") a = blastBotAction(g, cur.id, a);
    if (a.type === "play" && cur.hand.length === 2 && !cur.calledLast && diff !== "easy") {
      apply(g, cur.id, {
        type: "callLast"
      });
      n++;
      continue;
    }
    try {
      apply(g, cur.id, a);
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
      let fallback = null;
      if (g.mode === "blast" && g.phase === "chooseDuel") {
        const t = g.players.find((p) => !p.out && p.id !== cur.id);
        if (t) fallback = {
          type: "duelTarget",
          targetId: t.id
        };
      } else if (g.mode === "blast" && g.phase === "duelPress") fallback = {
        type: "launcher",
        button: "red"
      };
      else if (g.phase === "chooseSwap") {
        const t = g.players.find((p) => !p.out && p.id !== cur.id);
        if (t) fallback = {
          type: "swap",
          targetId: t.id
        };
      } else if (g.phase === "chooseTargetDraw2") {
        const t = g.players.find((p) => !p.out && p.id !== cur.id);
        if (t) fallback = {
          type: "targetDraw2",
          targetId: t.id
        };
      } else if (g.phase === "rouletteColor") fallback = {
        type: "rouletteColor",
        color: COLORS[0]
      };
      else if (g.phase === "garyFlip") fallback = {
        type: "garyFlip"
      };
      else if (g.phase === "chooseDumpColor") fallback = {
        type: "dumpColor",
        color: COLORS[0]
      };
      else if (g.phase === "chooseNextColor") fallback = {
        type: "nextColor",
        color: COLORS[0]
      };
      else if (g.phase === "chooseNeilTarget") fallback = {
        type: "neilTarget",
        targetId: cur.id
      };
      else if (g.mustPlay) fallback = {
        type: "play",
        cardId: g.mustPlay,
        color: COLORS[0]
      };
      else if (!g.mustPlay) fallback = g.mode === "blast" ? {
        type: "launcher"
      } : {
        type: "draw"
      };
      if (!fallback) throw e;
      apply(g, cur.id, fallback);
    }
    n++;
    break;
  }
  if (n > 0) room.botTick += n;
  if (g.phase === "finished" && room.status === "playing") {
    room.status = "finished";
    await recordHand(store, room);
  }
  return n;
}
var s_current = (g) => g.current;
var isKickedKey = (room, key) => (room.kicked ?? []).some((k) => k.playerKey === key);
var isKickedToken = async (room, token) => {
  if (!room.kicked?.length || !token) return false;
  const h = await sha256(String(token));
  return room.kicked.some((k) => k.tokenHash === h);
};
var KICKED_MSG = "You were removed from the lobby by the host";
function kickFromRoom(room, targetId) {
  const target = room.seats.find((s) => s.id === targetId) ?? room.spectators.find((s) => s.id === targetId);
  if (!target) throw new HttpError(404, "That player is not in this room");
  if (target.id === room.hostId) throw new HttpError(400, "The host cannot kick themselves");
  if (!target.bot || target.botSub) {
    room.kicked ??= [];
    room.kicked.push({
      id: target.id,
      playerKey: target.playerKey,
      tokenHash: target.tokenHash,
      name: target.name,
      at: Date.now()
    });
  }
  if (room.spectators.includes(target)) {
    room.spectators = room.spectators.filter((s) => s !== target);
    return target;
  }
  room.seats = room.seats.filter((s) => s !== target);
  room.seats.forEach((s, i) => {
    s.seat = i;
  });
  const g = room.game;
  if (room.status === "playing" && g && g.phase !== "finished") {
    const idx = g.players.findIndex((p) => p.id === target.id);
    if (idx >= 0) {
      const gone = g.players[idx];
      const wasCurrent = g.current === idx;
      const currentId = g.players[g.current]?.id;
      g.setAside.push(...gone.hand);
      gone.hand = [];
      g.players.splice(idx, 1);
      if (g.lastCallWindow === target.id) g.lastCallWindow = null;
      if (g.stackBy === target.id) g.stackBy = null;
      g.log.push(gone.name + " was removed by the host");
      if (g.log.length > 60) g.log.splice(0, g.log.length - 60);
      const alive = g.players.filter((p) => !p.out);
      if (g.players.length === 0 || alive.length <= 1) {
        const winner = alive[0] ?? g.players[0];
        if (winner) {
          g.winner = winner.id;
          g.log.push(winner.name + " wins (last one standing)");
        }
        g.phase = "finished";
        g.pendingDraw = 0;
        g.pendingMin = 0;
        g.mustPlay = null;
        g.rouletteBy = null;
      } else if (wasCurrent) {
        if (g.phase === "chooseSwap" || g.phase === "chooseTargetDraw2" || g.phase === "rouletteColor" || g.phase === "garyFlip") g.phase = "playing";
        if (g.phase === "chooseDumpColor" || g.phase === "chooseNextColor" || g.phase === "chooseNeilTarget") {
          g.phase = "playing";
          g.current = (g.current + g.direction + g.players.length) % g.players.length;
        }
        if (g.mode === "blast" && g.blast && (g.phase === "chooseDuel" || g.phase === "duelPress")) {
          g.phase = "playing";
          g.blast.duel = null;
        }
        g.mustPlay = null;
        g.rouletteBy = null;
        let next = g.direction === 1 ? idx : idx - 1;
        next = (next + g.players.length) % g.players.length;
        let guard = 0;
        while (g.players[next].out && guard++ <= g.players.length) next = (next + g.direction + g.players.length) % g.players.length;
        g.current = next;
      } else {
        g.current = Math.max(0, g.players.findIndex((p) => p.id === currentId));
      }
      if (g.mode === "blast" && g.blast?.duel && (g.blast.duel.by === target.id || g.blast.duel.target === target.id) && (g.phase === "chooseDuel" || g.phase === "duelPress")) {
        g.phase = "playing";
        g.blast.duel = null;
        if (g.players[g.current]?.out) {
          let k = g.current;
          let guard = 0;
          while (g.players[k].out && guard++ <= g.players.length) k = (k + g.direction + g.players.length) % g.players.length;
          g.current = k;
        }
      }
      g.version++;
    }
  }
  return target;
}
function sanitizeSettings(input, prev) {
  const o = input ?? {};
  const b = (k) => typeof o[k] === "boolean" ? o[k] : prev[k];
  return {
    winMode: o.winMode === "points" || o.winMode === "single" ? o.winMode : prev.winMode,
    stacking: b("stacking"),
    sevenZero: b("sevenZero"),
    mercy: b("mercy"),
    hellNah: b("hellNah"),
    aaronCard: typeof o.aaronCard === "boolean" ? o.aaronCard : !!prev.aaronCard,
    rosaCard: typeof o.rosaCard === "boolean" ? o.rosaCard : !!prev.rosaCard,
    botDifficulty: o.botDifficulty === "easy" || o.botDifficulty === "normal" || o.botDifficulty === "hard" ? o.botDifficulty : prev.botDifficulty,
    ...packSettings(o, prev)
  };
}
function packSettings(o, prev) {
  const out = {};
  for (const k of PACK_KEYS) {
    const fallback = k === "targetDraw2" ? prev.targetDraw2 !== false : !!prev[k];
    out[k] = typeof o[k] === "boolean" ? o[k] : fallback;
  }
  for (const k of ["doubleWilds", "doubleColourCards"]) {
    if (typeof o[k] === "boolean") out[k] = o[k];
    else if (typeof prev[k] === "boolean") out[k] = prev[k];
  }
  return out;
}
var BOT_NAMES = [
  "Bot Bolt",
  "Bot Drizzle",
  "Bot Gale",
  "Bot Misty",
  "Bot Thunder"
];
async function handle(store, req) {
  const parts = req.path.replace(/^\/+|\/+$/g, "").split("/");
  const body = req.body ?? {};
  if (parts[0] === "leaderboard" && req.method === "GET") return null;
  if (parts[0] === "profile" && req.method === "GET") {
    const clientId = String(req.query.clientId ?? "");
    if (clientId.length < 8) throw new HttpError(400, "clientId required");
    const key = await playerKeyFor(clientId);
    const loaded = store.loadProfile ? await store.loadProfile(key) : null;
    return {
      profile: normalizeProfile(loaded)
    };
  }
  if (parts[0] === "store" && (parts[1] === "buy" || parts[1] === "equip") && req.method === "POST") {
    const clientId = String(body.clientId ?? "");
    if (clientId.length < 8) throw new HttpError(400, "clientId required");
    const itemId = String(body.itemId ?? "");
    const key = await playerKeyFor(clientId);
    const cur = normalizeProfile(store.loadProfile ? await store.loadProfile(key) : defaultProfile());
    let next;
    try {
      next = parts[1] === "buy" ? buyItem(cur, itemId) : equipItem(cur, itemId);
    } catch (e) {
      if (e instanceof StoreError) throw new HttpError(400, e.message);
      throw e;
    }
    if (store.saveProfile) await store.saveProfile(key, cleanName(body.name), next);
    const roomCode = cleanCode(body.roomCode);
    let snap = void 0;
    if (roomCode.length === 5 && body.token) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const loaded = await store.load(roomCode);
        if (!loaded) break;
        const room = normalize(loaded);
        const expectRev = room.rev ?? 0;
        const seat = await auth(room, body.token).catch(() => null);
        if (!seat) break;
        seat.sleeveId = next.sleeveId;
        seat.wedgeId = next.wedgeId;
        room.rev = expectRev + 1;
        room.touched = Date.now();
        if (await store.save(room, expectRev)) {
          snap = snapshot(room, seat);
          break;
        }
      }
    }
    return {
      profile: next,
      ...snap ? {
        snapshot: snap
      } : {}
    };
  }
  if (parts[0] !== "rooms") throw new HttpError(404, "Not found");
  if (parts.length === 1 && req.method === "POST") {
    const clientId = String(body.clientId ?? "");
    if (clientId.length < 8) throw new HttpError(400, "clientId required");
    let code2 = "";
    for (let i = 0; i < 20; i++) {
      code2 = randomCode();
      if (!await store.exists(code2)) break;
    }
    const key = await playerKeyFor(clientId);
    const prof = normalizeProfile(store.loadProfile ? await store.loadProfile(key) : null);
    const { token, seat } = await newSeat(cleanName(body.name), clientId, 0, false, {
      sleeveId: prof.sleeveId,
      wedgeId: prof.wedgeId
    });
    const room = {
      code: code2,
      hostId: seat.id,
      status: "lobby",
      handNumber: 0,
      seats: [
        seat
      ],
      spectators: [],
      game: null,
      settings: sanitizeSettings(body.settings, DEFAULT_SETTINGS),
      lastHandScore: 0,
      recordedHand: 0,
      matchWinner: null,
      handResult: null,
      botTick: 0,
      rev: 0
    };
    let tableToken;
    room.tabletops = [];
    if (body.sameRoom === true) {
      room.sameRoom = true;
    }
    room.isPublic = body.isPublic !== false;
    if (cleanMode(body.mode) === "blast") room.mode = "blast";
    room.kicked = [];
    if (!await store.save(room, null)) throw new HttpError(500, "Could not create the room, try again");
    return {
      code: code2,
      token,
      ...tableToken ? {
        tableToken
      } : {},
      ...snapshot(room, seat)
    };
  }
  if (parts[1] === "public" && parts.length === 2 && req.method === "GET") {
    const out = [];
    const codes = store.listLobbyCodes ? await store.listLobbyCodes() : [];
    const now = Date.now();
    for (const c of codes) {
      const loaded = await store.load(c).catch(() => null);
      if (!loaded) continue;
      const room = normalize(loaded);
      if (room.closed === true || room.isPublic !== true || room.status !== "lobby") continue;
      const activeHumans = room.seats.filter((s) => !s.bot && now - (s.seenAt ?? s.joinedAt ?? 0) <= PUBLIC_LOBBY_IDLE_MS);
      if (activeHumans.length === 0 || now - (room.touched ?? now) > PUBLIC_LOBBY_STALE_MS) {
        const expectRev = room.rev ?? 0;
        closeRoom(room);
        room.rev = expectRev + 1;
        room.touched = now;
        await store.save(room, expectRev).catch(() => {
        });
        continue;
      }
      const full = room.seats.length >= MAX_SEATS && !room.seats.some((s) => s.bot);
      if (full) continue;
      const host = room.seats.find((s) => s.id === room.hostId);
      out.push({
        code: room.code,
        hostName: host?.name ?? "Host",
        players: room.seats.length,
        maxPlayers: MAX_SEATS,
        sameRoom: !!room.sameRoom,
        mode: modeOf(room)
      });
      if (out.length >= 40) break;
    }
    return {
      lobbies: out
    };
  }
  const code = cleanCode(parts[1]);
  if (code.length !== 5) throw new HttpError(400, "Room codes are 5 characters");
  const op = parts[2] ?? "";
  for (let attempt = 0; attempt < 6; attempt++) {
    const loaded = await store.load(code);
    if (!loaded) throw new HttpError(404, "No room with that code");
    const room = normalize(loaded);
    const expectRev = room.rev ?? 0;
    if (op === "me" && req.method === "GET") {
      if (room.closed === true) throw new HttpError(404, "No room with that code");
      if (await isKickedToken(room, req.query.token)) throw new HttpError(403, "Unknown player: " + KICKED_MSG);
      const meSeat = await auth(room, req.query.token);
      const now = Date.now();
      let dirty = false;
      if (reclaimBotSub(room, meSeat, now)) dirty = true;
      else if (!meSeat.bot && room.status === "playing" && now - (meSeat.seenAt ?? 0) >= HUMAN_HEARTBEAT_WRITE_MS) {
        meSeat.seenAt = now;
        dirty = true;
      } else if (!meSeat.bot && room.status === "lobby" && now - (meSeat.seenAt ?? 0) >= LOBBY_HEARTBEAT_WRITE_MS) {
        meSeat.seenAt = now;
        dirty = true;
      }
      if (sweepStaleHumans(room, meSeat.id, now)) {
        dirty = true;
        const curId = room.game?.players[room.game.current]?.id;
        if (curId && room.seats.find((s) => s.id === curId)?.bot) await runBots(store, room, 1);
      }
      if (dirty) {
        room.rev = expectRev + 1;
        room.touched = now;
        await store.save(room, expectRev);
      }
      return snapshot(room, meSeat);
    }
    if (op === "table") {
      const sub = parts[3] ?? "";
      if (sub === "join" && req.method === "POST") {
        const who = await auth(room, body.token);
        if (who.id !== room.hostId) throw new HttpError(403, "Only the host can link a Table Screen");
        room.sameRoom = true;
        const tableToken = await addTabletop(room);
        room.rev = expectRev + 1;
        room.touched = Date.now();
        if (await store.save(room, expectRev)) return {
          code: room.code,
          tableToken,
          ...tableSnapshot(room)
        };
        continue;
      }
      if (sub === "claim" && req.method === "POST") {
        if (!room.sameRoom) throw new HttpError(403, "This room is not a Same Room game. Ask the host to start a Same Room game or link a Table Screen.");
        const prev = String(body.tableToken ?? "");
        const prevHash = prev ? await sha256(prev) : "";
        const mine = prevHash ? (room.tabletops ?? []).find((t) => t.tokenHash === prevHash) : void 0;
        let tableToken;
        if (mine) {
          mine.seenAt = Date.now();
          tableToken = prev;
        } else tableToken = await addTabletop(room);
        room.rev = expectRev + 1;
        room.touched = Date.now();
        if (await store.save(room, expectRev)) return {
          code: room.code,
          tableToken,
          ...tableSnapshot(room)
        };
        continue;
      }
      if (sub === "leave" && req.method === "POST") {
        if (!room.sameRoom) throw new HttpError(403, "This room is not a Same Room game");
        const h = await sha256(String(body.tableToken ?? ""));
        room.tabletops = (room.tabletops ?? []).filter((t) => t.tokenHash !== h);
        room.rev = expectRev + 1;
        room.touched = Date.now();
        if (await store.save(room, expectRev)) return {
          ok: true,
          tabletops: room.tabletops.length
        };
        continue;
      }
      if (sub === "" && req.method === "GET") {
        await authTable(room, req.query.tableToken);
        const now = Date.now();
        if (sweepStaleHumans(room, null, now)) {
          const curId = room.game?.players[room.game.current]?.id;
          if (curId && room.seats.find((s) => s.id === curId)?.bot) await runBots(store, room, 1);
          room.rev = expectRev + 1;
          room.touched = now;
          await store.save(room, expectRev);
        }
        return tableSnapshot(room);
      }
      if (sub === "disconnect" && req.method === "POST") {
        await authTable(room, body.tableToken);
        const targetId = String(body.targetSeatId ?? "");
        const target = room.seats.find((s) => s.id === targetId && !s.bot);
        const now = Date.now();
        if (target && room.status === "playing" && now - (target.seenAt ?? target.joinedAt ?? 0) >= DISCONNECT_GRACE_MS) {
          if (convertSeatToBotSub(room, target, "disconnected")) {
            const curId = room.game?.players[room.game.current]?.id;
            if (curId === target.id) await runBots(store, room, 1);
            room.rev = expectRev + 1;
            room.touched = now;
            if (await store.save(room, expectRev)) return tableSnapshot(room);
            continue;
          }
        }
        return tableSnapshot(room);
      }
      if ((sub === "draw" || sub === "start" || sub === "tick") && req.method === "POST") {
        await authTable(room, body.tableToken);
        if (sub === "draw") {
          if (!room.game || room.status !== "playing") throw new HttpError(409, "No hand in progress");
          const g = room.game;
          const cur = g.players[g.current];
          const curSeat = cur ? room.seats.find((s) => s.id === cur.id) : void 0;
          if (!cur || !curSeat) throw new HttpError(409, "Nobody is taking a turn");
          if (curSeat.bot) throw new HttpError(409, "A bot is taking its turn");
          if (g.phase !== "playing") throw new HttpError(409, "The current player has a choice to make on their phone");
          if (g.mustPlay) throw new HttpError(409, "The current player must play or keep the card they drew");
          const backup = structuredClone(room.game);
          try {
            apply(room.game, cur.id, {
              type: "draw"
            });
          } catch (e) {
            room.game = backup;
            throw e;
          }
        } else if (sub === "start") {
          if (room.status === "playing") throw new HttpError(409, "Already playing");
          if (room.matchWinner && body.newMatch !== true && room.settings.winMode === "points") throw new HttpError(409, "The match is over. Start a new match.");
          if (body.newMatch === true || room.status === "lobby" || room.matchWinner) {
            for (const s of [
              ...room.seats,
              ...room.spectators
            ]) {
              s.score = 0;
            }
          }
          startHand(room);
        }
        if (sub === "tick") await runBots(store, room);
        if (room.game?.phase === "finished" && room.status === "playing") {
          room.status = "finished";
          await recordHand(store, room);
        }
        room.rev = expectRev + 1;
        room.touched = Date.now();
        if (await store.save(room, expectRev)) return tableSnapshot(room);
        continue;
      }
      throw new HttpError(404, "Not found");
    }
    if (op === "public" && req.method === "GET") return snapshot(room, null);
    let result;
    let seat = null;
    let extra = {};
    if (op === "join" && req.method === "POST") {
      if (room.closed === true) throw new HttpError(404, "This lobby has closed");
      const clientId = String(body.clientId ?? "");
      if (clientId.length < 8) throw new HttpError(400, "clientId required");
      const key = await playerKeyFor(clientId);
      if (isKickedKey(room, key)) throw new HttpError(403, "You cannot rejoin this lobby");
      const prof = normalizeProfile(store.loadProfile ? await store.loadProfile(key) : null);
      const existing = [
        ...room.seats,
        ...room.spectators
      ].find((s) => (!s.bot || s.botSub) && s.playerKey === key);
      if (existing) {
        const token = randomToken();
        existing.tokenHash = await sha256(token);
        if (body.name) existing.name = cleanName(body.name);
        existing.sleeveId = prof.sleeveId;
        existing.wedgeId = prof.wedgeId;
        existing.seenAt = Date.now();
        reclaimBotSub(room, existing, Date.now());
        extra = {
          token
        };
        seat = existing;
      } else if (room.status === "lobby") {
        if (room.seats.length >= MAX_SEATS) {
          const bi = [
            ...room.seats
          ].reverse().find((s) => s.bot);
          if (!bi) throw new HttpError(409, "Room is full (10 players)");
          room.seats = room.seats.filter((s) => s !== bi);
        }
        const ns = await newSeat(cleanName(body.name), clientId, room.seats.length, false, {
          sleeveId: prof.sleeveId,
          wedgeId: prof.wedgeId
        });
        room.seats.push(ns.seat);
        room.seats.forEach((s, i) => {
          s.seat = i;
        });
        extra = {
          token: ns.token
        };
        seat = ns.seat;
      } else {
        if (room.spectators.length >= 8) throw new HttpError(409, "Too many spectators in this room");
        const ns = await newSeat(cleanName(body.name), clientId, 99, false, {
          sleeveId: prof.sleeveId,
          wedgeId: prof.wedgeId
        });
        ns.seat.spectator = true;
        room.spectators.push(ns.seat);
        extra = {
          token: ns.token,
          joinedAsSpectator: true
        };
        seat = ns.seat;
      }
      result = (s, x) => ({
        code: room.code,
        ...x ?? {},
        ...snapshot(room, s)
      });
    } else {
      if (op === "leave" && req.method === "POST" && room.closed === true) return {
        ok: true,
        closed: true
      };
      if (await isKickedToken(room, body.token)) throw new HttpError(403, "Unknown player: " + KICKED_MSG);
      seat = await auth(room, body.token);
      if (op !== "leave" && !(op === "disconnect" && !body.targetSeatId)) {
        seat.seenAt = Date.now();
        if (seat.botSub) reclaimBotSub(room, seat, Date.now());
      }
      const isHost = seat.id === room.hostId;
      if (op === "kick" && req.method === "POST") {
        if (!isHost) throw new HttpError(403, "Only the host can kick players");
        const targetId = String(body.targetSeatId ?? "");
        if (targetId === seat.id) throw new HttpError(400, "The host cannot kick themselves");
        kickFromRoom(room, targetId);
        if (room.game?.phase === "finished" && room.status === "playing") {
          room.status = "finished";
          await recordHand(store, room);
        } else if (room.status === "playing" && room.game) {
          const curId = room.game.players[room.game.current]?.id;
          if (curId && room.seats.find((s) => s.id === curId)?.bot) await runBots(store, room, 1);
        }
      } else if (op === "visibility" && req.method === "POST") {
        if (!isHost) throw new HttpError(403, "Only the host can change lobby visibility");
        if (typeof body.isPublic !== "boolean") throw new HttpError(400, "isPublic must be true or false");
        room.isPublic = body.isPublic;
      } else if (op === "mode" && req.method === "POST") {
        if (!isHost) throw new HttpError(403, "Only the host can change the game mode");
        if (room.status !== "lobby") throw new HttpError(409, "The game mode can only be changed in the lobby");
        const m = cleanMode(body.mode);
        if (!m) throw new HttpError(400, "mode must be classic or blast");
        if (m === "blast") room.mode = "blast";
        else delete room.mode;
      } else if (op === "launcher" && req.method === "POST") {
        if (!room.game || room.status !== "playing") throw new HttpError(409, "No hand in progress");
        if (modeOf(room) !== "blast") throw new HttpError(409, "The card launcher is only used in Blast Mode");
        if (seat.spectator || !room.game.players.some((p) => p.id === seat.id)) throw new HttpError(403, "You are spectating. You will be dealt in next hand.");
        const button = body.button === "red" ? "red" : body.button === "yellow" ? "yellow" : void 0;
        if (body.button !== void 0 && !button) throw new HttpError(400, "button must be yellow or red");
        const backup = structuredClone(room.game);
        try {
          apply(room.game, seat.id, {
            type: "launcher",
            button
          });
        } catch (e) {
          room.game = backup;
          throw e;
        }
        if (room.game.phase === "finished") {
          room.status = "finished";
          await recordHand(store, room);
        }
        const curId = room.game.players[room.game.current]?.id;
        if (curId && room.seats.find((s) => s.id === curId)?.bot) await runBots(store, room, 1);
      } else if (op === "hostbg" && req.method === "POST") {
        if (!isHost) throw new HttpError(403, "Only the host can change the room table background");
        room.hostTableBg = sanitizeHostBg(body.hostTableBg, seat.id);
      } else if (op === "settings" && req.method === "POST") {
        if (!isHost) throw new HttpError(403, "Only the host can change settings");
        if (room.status === "playing") throw new HttpError(409, "Settings can be changed between hands");
        room.settings = sanitizeSettings(body.settings, room.settings);
        const m = cleanMode(body.mode ?? body.settings?.mode);
        if (m && room.status === "lobby") {
          if (m === "blast") room.mode = "blast";
          else delete room.mode;
        }
      } else if (op === "bots" && req.method === "POST") {
        if (!isHost) throw new HttpError(403, "Only the host can add bots");
        if (room.status === "playing") throw new HttpError(409, "Bots can be added between hands");
        if (body.remove) {
          const id = String(body.remove);
          if (!room.seats.find((s) => s.id === id)?.bot) throw new HttpError(400, "That seat is not a bot");
          room.seats = room.seats.filter((s) => s.id !== id);
          room.seats.forEach((s, i) => {
            s.seat = i;
          });
        } else {
          if (room.seats.length >= MAX_SEATS) throw new HttpError(409, "Room is full (10 players)");
          const used = new Set(room.seats.map((s) => s.name));
          const name = BOT_NAMES.find((n) => !used.has(n)) ?? "Bot " + (room.seats.length + 1);
          const ns = await newSeat(name, "", room.seats.length, true);
          room.seats.push(ns.seat);
        }
      } else if (op === "start" && req.method === "POST") {
        if (!isHost) throw new HttpError(403, "Only the host can deal");
        if (room.status === "playing") throw new HttpError(409, "Already playing");
        if (room.matchWinner && body.newMatch !== true && room.settings.winMode === "points") throw new HttpError(409, "The match is over. Start a new match.");
        if (body.newMatch === true || room.status === "lobby" || room.matchWinner) {
          for (const s of [
            ...room.seats,
            ...room.spectators
          ]) {
            s.score = 0;
          }
        }
        startHand(room);
      } else if (op === "newmatch" && req.method === "POST") {
        if (!isHost) throw new HttpError(403, "Only the host can start a new match");
        for (const s of [
          ...room.seats,
          ...room.spectators
        ]) {
          s.score = 0;
        }
        room.matchWinner = null;
        room.status = "lobby";
        room.game = null;
        room.handResult = null;
        seatSpectators(room);
      } else if (op === "lobby" && req.method === "POST") {
        if (!isHost) throw new HttpError(403, "Only the host can return to the lobby");
        if (room.status === "playing") throw new HttpError(409, "Finish the hand first");
        room.status = "lobby";
        room.game = null;
        room.matchWinner = null;
        seatSpectators(room);
      } else if (op === "leave" && req.method === "POST") {
        if (room.spectators.includes(seat)) room.spectators = room.spectators.filter((s) => s !== seat);
        else if (room.status !== "playing") {
          room.seats = room.seats.filter((s) => s !== seat);
          room.seats.forEach((s, i) => {
            s.seat = i;
          });
          transferHostIfNeeded(room);
        } else {
          if (convertSeatToBotSub(room, seat, "left")) {
            const curId = room.game?.players[room.game.current]?.id;
            if (curId === seat.id) await runBots(store, room, 1);
          }
        }
        closeRoomIfEmpty(room);
        room.rev = expectRev + 1;
        room.touched = Date.now();
        if (await store.save(room, expectRev)) return {
          ok: true,
          closed: !!room.closed
        };
        continue;
      } else if (op === "disconnect" && req.method === "POST") {
        const now = Date.now();
        const targetId = body.targetSeatId ? String(body.targetSeatId) : seat.id;
        const target = room.seats.find((s) => s.id === targetId && !s.bot);
        let converted = false;
        if (target && room.status === "playing" && room.game && room.game.phase !== "finished") {
          const isSelf = target.id === seat.id;
          const silentMs = now - (target.seenAt ?? target.joinedAt ?? 0);
          if (isSelf || silentMs >= DISCONNECT_GRACE_MS) {
            if (convertSeatToBotSub(room, target, "disconnected")) {
              converted = true;
              const curId = room.game.players[room.game.current]?.id;
              if (curId === target.id) await runBots(store, room, 1);
            }
          }
        }
        if (!converted) return snapshot(room, seat);
      } else if (op === "action" && req.method === "POST") {
        if (!room.game || room.status !== "playing") throw new HttpError(409, "No hand in progress");
        if (seat.spectator || !room.game.players.some((p) => p.id === seat.id)) throw new HttpError(403, "You are spectating. You will be dealt in next hand.");
        const a = body.action;
        if (!a || typeof a.type !== "string") throw new HttpError(400, "Missing action");
        normalizeColorsDeep(a);
        if ("color" in a && a.color !== void 0 && !isColor(a.color)) throw new HttpError(400, "Bad colour");
        const backup = structuredClone(room.game);
        try {
          apply(room.game, seat.id, a);
        } catch (e) {
          room.game = backup;
          if (a.type === "catch" && e instanceof RuleError && e.message === "Nothing to catch") {
            return snapshot(room, seat);
          }
          throw e;
        }
        if (room.game.phase === "finished") {
          room.status = "finished";
          await recordHand(store, room);
        }
      } else if (op === "tick" && req.method === "POST") {
        sweepStaleHumans(room, seat.id, Date.now());
        await runBots(store, room);
      } else throw new HttpError(404, "Not found");
      result = (s) => snapshot(room, s);
    }
    room.rev = expectRev + 1;
    room.touched = Date.now();
    if (await store.save(room, expectRev)) return result(seat, extra);
  }
  throw new HttpError(409, "Room is busy, please try again");
}
export {
  HttpError,
  handle
};

if (typeof window !== "undefined") window.__hsLocalRooms = handle;

if (typeof window !== "undefined") {
  window.__hsDeckStats = function (settings) {
    const deck = buildDeck(0, settings || {});
    const wild = deck.filter(c => c.color === null).length;
    return { total: deck.length, wild, coloured: deck.length - wild, wildPercent: wild * 100 / deck.length };
  };
}
