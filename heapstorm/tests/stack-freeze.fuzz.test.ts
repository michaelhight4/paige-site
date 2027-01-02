// Stack / Reverse freeze fuzz test.
// Run: deno test --allow-read heapstorm/tests/stack-freeze.fuzz.test.ts
// Optional: HS_FUZZ_GAMES=5000 deno test --allow-read --allow-env heapstorm/tests/stack-freeze.fuzz.test.ts
//
// Plays thousands of seeded hands through the real room handler (rooms.ts + engine.ts + bot.ts + blast.ts) with
// random house rules and packs. At every human decision it compares the server with the client's own
// playable-card logic, which is read straight out of the shipped bundle (heapstorm/assets/index-*.js) so the
// test always checks what players actually run.
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { apply, canPlay, COLORS, type Action, type Card, type GameState } from '../../supabase/functions/heapstorm-api/engine.ts';
import { handle, type Room, type Store } from '../../supabase/functions/heapstorm-api/rooms.ts';

// ---------------------------------------------------------------- deterministic crypto + clock
let seedState = 1;
function prng(): number { // mulberry32
  let t = (seedState = (seedState + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const realGetRandom = crypto.getRandomValues.bind(crypto);
let uuidN = 0;
function installDeterminism() {
  (crypto as unknown as { getRandomValues: (a: ArrayBufferView) => ArrayBufferView }).getRandomValues = (a: ArrayBufferView) => {
    const u8 = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    for (let i = 0; i < u8.length; i++) u8[i] = Math.floor(prng() * 256);
    return a;
  };
  (crypto as unknown as { randomUUID: () => string }).randomUUID = () => 'u' + (uuidN++).toString(36).padStart(8, '0') + '-0000-4000-8000-000000000000';
}
let clock = 1_800_000_000_000;
const realNow = Date.now;
function installClock() { Date.now = () => clock; }
function restore() { crypto.getRandomValues = realGetRandom as typeof crypto.getRandomValues; Date.now = realNow; }

// ---------------------------------------------------------------- client logic from the shipped bundle
const assetsDir = new URL('../assets/', import.meta.url);
function bundleText(): string {
  for (const e of Deno.readDirSync(assetsDir)) if (/^index-.*\.js$/.test(e.name)) return Deno.readTextFileSync(new URL(e.name, assetsDir));
  throw new Error('no heapstorm/assets/index-*.js bundle');
}
function sliceBalanced(src: string, start: number): string {
  // from src[start] === '{' to its matching '}' (no braces inside strings in these snippets)
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) return src.slice(start, i + 1); }
  }
  throw new Error('unbalanced');
}
type ClientView = ReturnType<typeof viewOf>;
interface ClientLogic {
  playable(H: Snap, ot: boolean): Set<string>;
  drawEnabled(ot: boolean, P: ClientView, lt: boolean, Rt: boolean): boolean;
}
function loadClientLogic(): ClientLogic {
  const src = bundleText();
  const dxM = src.match(/dx=(\{reverseDraw8:8[^}]*\})/) ?? src.match(/dx=(\{[^}]*draw2:2[^}]*\})/);
  if (!dxM) throw new Error('draw value table not found in bundle');
  const dx = new Function('return ' + dxM[1])() as Record<string, number>;
  const $i = (c: Card) => dx[c.kind] ?? 0;
  const mStart = src.indexOf('function mT(');
  if (mStart < 0) throw new Error('mT not found in bundle');
  const body = sliceBalanced(src, src.indexOf('{', mStart));
  const mTsrc = src.slice(mStart, src.indexOf('{', mStart)) + body;
  const mT = new Function('$i', 'return ' + mTsrc)($i);
  const lsStart = src.indexOf('Ls=B.useMemo(()=>');
  const lsEnd = src.indexOf(',[H,ot,P])', lsStart);
  if (lsStart < 0 || lsEnd < 0) throw new Error('Ls playable set not found in bundle');
  const lsExpr = src.slice(lsStart + 'Ls=B.useMemo(()=>'.length, lsEnd);
  const ls = new Function('H', 'ot', 'P', 'mT', 'return ' + lsExpr);
  const giM = src.match(/gi=(ot&&P\.phase==="playing"[^;,]*?);return/);
  if (!giM) throw new Error('draw button rule (gi) not found in bundle');
  const gi = new Function('ot', 'P', 'lt', 'Rt', 'return !!(' + giM[1] + ')');
  return {
    playable: (H, ot) => ls(H, ot, H.view, mT) as Set<string>,
    drawEnabled: (ot, P, lt, Rt) => gi(ot, P, lt, Rt) as boolean,
  };
}

// ---------------------------------------------------------------- store (rev-checked, like the live database)
function memoryStore(): Store & { rooms: Map<string, Room> } {
  const rooms = new Map<string, Room>();
  return {
    rooms,
    load: async (code) => (rooms.has(code) ? structuredClone(rooms.get(code)!) : null),
    exists: async (code) => rooms.has(code),
    save: async (room, expectRev) => {
      const cur = rooms.get(room.code);
      if (expectRev !== null && cur && (cur.rev ?? 0) !== expectRev) return false;
      rooms.set(room.code, structuredClone(room));
      return true;
    },
    leaderboard: async () => null,
    saveLeaderboard: async () => {},
  };
}

// ---------------------------------------------------------------- helpers
interface Snap {
  room: { code: string; status: string; settings: Record<string, unknown>; rev: number; mode: string };
  view: ReturnType<typeof viewOf> | null;
  you: string; spectating: boolean; hand: Card[];
  seats: { id: string; bot: boolean }[];
}
// only for typing: the public view shape the client gets
function viewOf(g: GameState) {
  return {
    current: '' as string | null, phase: g.phase, pendingDraw: g.pendingDraw, pendingMin: g.pendingMin, mustPlay: g.mustPlay,
    activeColor: g.activeColor, top: g.discard[0], players: [] as { id: string; out: boolean; handCount: number }[],
    overchargeOffer: null as { playerId: string; added: number } | null, tokens: null as Record<string, { side: string | null; used: boolean }> | null,
    blast: undefined as undefined | { forcedButton: 'yellow' | 'red' | null },
    lastCallWindow: null as string | null,
  };
}
const req = (method: string, path: string, body: Record<string, unknown> = {}, query: Record<string, string> = {}) => ({ method, path, body, query });
const pick = <T>(a: T[]): T => a[Math.floor(prng() * a.length)];
const chance = (p: number) => prng() < p;

function playActionFor(g: GameState, meId: string, c: Card): Action {
  const opp = g.players.find(p => !p.out && p.id !== meId);
  const a: Action = { type: 'play', cardId: c.id };
  if (c.color === null && c.kind !== 'wildRoulette' && c.kind !== 'hellNah' && c.kind !== 'aaronCard' && c.kind !== 'wildDiscardAll') a.color = pick([...COLORS]);
  if ((c.kind === 'targetDraw2' || c.kind === 'aaronCard') && opp && chance(0.5)) a.targetId = opp.id;
  if (g.mode === 'blast' && (c.kind === 'wildRoulette' || c.kind === 'garyCard') && opp && chance(0.5)) a.targetId = opp.id;
  if (c.kind === 'neilsCard' && chance(0.5)) a.targetId = pick(g.players.filter(p => !p.out)).id;
  return a;
}
function serverAccepts(g: GameState, meId: string, a: Action): boolean {
  // the engine only reads the top of the discard pile, so a trimmed copy answers the same question quickly
  const { discard, setAside, log, ...rest } = g;
  const c = structuredClone({ ...rest, discard: discard.slice(-4), setAside: [], log: [] }) as GameState;
  try { apply(c, meId, a); return true; } catch { return false; }
}

// ---------------------------------------------------------------- findings
interface Finding { kind: string; seed: number; detail: string }
const findings: Finding[] = [];
const counts = new Map<string, number>();
function report(kind: string, seed: number, detail: string) {
  counts.set(kind, (counts.get(kind) ?? 0) + 1);
  if ((counts.get(kind) ?? 0) <= 3) findings.push({ kind, seed, detail });
}
const stateLine = (g: GameState) => `phase=${g.phase} pending=${g.pendingDraw} min=${g.pendingMin} mustPlay=${g.mustPlay} active=${g.activeColor} top=${g.discard[g.discard.length - 1]?.kind}/${g.discard[g.discard.length - 1]?.color} offer=${JSON.stringify(g.overchargeOffer ?? null)} stacking=${g.rules?.stacking} mode=${g.mode ?? 'classic'}`;

const DEBUG = (() => { try { return !!Deno.env.get('HS_FUZZ_DEBUG'); } catch { return false; } })();
// ---------------------------------------------------------------- one game
interface Human { id: string; token: string }
const BOOL_SETTINGS = ['stacking', 'sevenZero', 'mercy', 'hellNah', 'aaronCard', 'rosaCard', 'targetDraw2', 'garyCard', 'carlieCard', 'neilsCard',
  'stormToken', 'reverseDraw8', 'tenAgain', 'wildDiscardAll', 'finalBlow', 'brink', 'doubleWilds', 'doubleColourCards'] as const;

async function playOne(seed: number, logic: ClientLogic, stats: { decisions: number; stackDecisions: number; hands: number }) {
  seedState = seed * 7919 + 17;
  const store = memoryStore();
  const nHumans = 1 + Math.floor(prng() * 3);
  const nBots = Math.max(nHumans === 1 ? 1 : 0, Math.floor(prng() * 4));
  const settings: Record<string, unknown> = { botDifficulty: pick(['easy', 'normal', 'hard']) };
  for (const k of BOOL_SETTINGS) settings[k] = chance(k === 'stacking' ? 0.8 : 0.5);
  if (chance(0.3)) { settings.stacking = true; settings.stormToken = true; settings.reverseDraw8 = true; } // lean on the stack paths
  const blast = chance(0.2);
  const created = await handle(store, req('POST', '/rooms', { name: 'H0', clientId: 'client-' + seed + '-0' })) as { code?: string; room: { code: string }; token: string };
  const code = created.room.code;
  const humans: Human[] = [{ id: '', token: created.token }];
  for (let i = 1; i < nHumans; i++) {
    const j = await handle(store, req('POST', '/rooms/' + code + '/join', { name: 'H' + i, clientId: 'client-' + seed + '-' + i })) as { token: string };
    humans.push({ id: '', token: j.token });
  }
  for (let i = 0; i < nBots; i++) await handle(store, req('POST', '/rooms/' + code + '/bots', { token: humans[0].token }));
  await handle(store, req('POST', '/rooms/' + code + '/settings', { token: humans[0].token, settings, ...(blast ? { mode: 'blast' } : {}) }));
  await handle(store, req('POST', '/rooms/' + code + '/start', { token: humans[0].token }));
  for (const h of humans) h.id = ((await handle(store, req('GET', '/rooms/' + code + '/me', {}, { token: h.token }))) as Snap).you;
  stats.hands++;

  let steps = 0; let idle = 0; let lastRev = -1;
  while (steps++ < 700) { // long mercy-off hands are fine; the cap keeps the run fast
    const room = store.rooms.get(code)!;
    const g = room.game!;
    if (room.status !== 'playing' || g.phase === 'finished') {
      if (room.status === 'playing') report('e:finished-but-room-playing', seed, stateLine(g));
      return;
    }
    clock += 400 + Math.floor(prng() * 3000);
    if (DEBUG && steps % 100 === 0) console.log(`  seed ${seed} step ${steps} hands=${g.players.map(p => (p.out ? 'x' : p.hand.length)).join('/')} ${stateLine(g)} rules=${JSON.stringify(g.rules)}`);
    checkEngineInvariants(g, seed);
    if (g.players.some(p => p.hand.length > 60)) return; // runaway mercy-off hand: nothing new to learn, keep the run fast

    // what each human's client would show
    const snaps = new Map<string, Snap>();
    for (const h of humans) snaps.set(h.id, (await handle(store, req('GET', '/rooms/' + code + '/me', {}, { token: h.token }))) as Snap);
    const g2 = store.rooms.get(code)!.game!; // /me can sweep / run bots
    const cur = g2.players[g2.current];
    const curSeat = store.rooms.get(code)!.seats.find(s => s.id === cur.id)!;

    // out-of-turn Overcharge prompt for a human who just played a draw card
    const offer = g2.overchargeOffer;
    const offerHuman = offer && humans.find(h => h.id === offer.playerId && !store.rooms.get(code)!.seats.find(s => s.id === h.id)?.bot);
    if (offerHuman && offer.playerId !== cur.id && chance(0.5)) {
      const act: Action = chance(0.5) ? { type: 'overcharge' } : { type: 'passOvercharge' };
      const before = { pending: g2.pendingDraw, added: offer.added };
      try {
        await handle(store, req('POST', '/rooms/' + code + '/action', { token: offerHuman.token, action: act }));
        const g3 = store.rooms.get(code)!.game!;
        if (act.type === 'overcharge' && g3.pendingMin !== before.added * 2) report('d:overcharge-pendingMin', seed, `min=${g3.pendingMin} added=${before.added}`);
        if (act.type === 'overcharge' && g3.pendingDraw !== before.pending + before.added) report('d:overcharge-pending', seed, `${before.pending}+${before.added} -> ${g3.pendingDraw}`);
      } catch (e) {
        if (act.type === 'passOvercharge') report('d:overcharge-prompt-rejected', seed, (e as Error).message + ' | ' + stateLine(g2));
      }
      continue;
    }

    if (!curSeat.bot) {
      const h = humans.find(x => x.id === cur.id)!;
      const snap = snaps.get(h.id)!;
      stats.decisions++;
      if (g2.pendingDraw > 0) stats.stackDecisions++;
      await humanTurn(store, code, h, snap, g2, logic, seed);
      idle = 0;
    } else {
      // a bot's turn: the client calls /tick
      await handle(store, req('POST', '/rooms/' + code + '/tick', { token: humans[0].token }));
    }
    const r2 = store.rooms.get(code)!;
    if ((r2.rev ?? 0) === lastRev) { if (++idle > 20) { report('e:dead-state', seed, stateLine(r2.game!) + ' current=' + r2.game!.players[r2.game!.current].id + ' bot=' + !!r2.seats.find(s => s.id === r2.game!.players[r2.game!.current].id)?.bot); return; } }
    else idle = 0;
    lastRev = r2.rev ?? 0;
  }
}

function checkEngineInvariants(g: GameState, seed: number) {
  if (g.pendingDraw > 0 && g.mustPlay) report('c:pendingDraw-and-mustPlay', seed, stateLine(g));
  if (g.players[g.current]?.out) report('c:current-player-out', seed, stateLine(g));
  if (g.mode !== 'blast') {
    if (g.pendingDraw === 0 && g.pendingMin !== 0) report('c:stale-pendingMin', seed, stateLine(g));
    if (g.pendingDraw > 0 && g.pendingMin > g.pendingDraw) report('c:pendingMin-above-stack', seed, stateLine(g));
  }
  if (g.mustPlay) {
    const me = g.players[g.current];
    const c = me.hand.find(x => x.id === g.mustPlay);
    if (!c) report('c:mustPlay-not-in-hand', seed, stateLine(g));
    else if (!canPlay(g, c)) report('c:mustPlay-card-unplayable', seed, stateLine(g) + ' card=' + c.kind + '/' + c.color);
  }
  if (g.overchargeOffer) {
    const t = g.tokens?.[g.overchargeOffer.playerId];
    if (!t || t.used || t.side === 'secondWind') report('d:offer-without-usable-token', seed, stateLine(g));
  }
}

async function humanTurn(store: Store & { rooms: Map<string, Room> }, code: string, h: Human, snap: Snap, g: GameState, logic: ClientLogic, seed: number) {
  const P = snap.view!;
  const ot = !!P && P.current === snap.you && snap.room.status === 'playing' && !snap.spectating;
  const me = g.players[g.current];
  const clientSet = logic.playable(snap, ot);
  const blast = g.mode === 'blast';

  // (a) client playable set vs what the server accepts
  const serverSet = new Set<string>();
  for (const c of me.hand) {
    if (g.phase === 'playing' && g.mustPlay && g.mustPlay !== c.id) continue;
    if (serverAccepts(g, me.id, playActionFor(g, me.id, c))) serverSet.add(c.id);
  }
  for (const id of serverSet) if (!clientSet.has(id)) {
    const c = me.hand.find(x => x.id === id)!;
    report('a:server-allows-client-blocks', seed, c.kind + '/' + c.color + ' | ' + stateLine(g));
  }
  for (const id of clientSet) if (!serverSet.has(id)) {
    const c = me.hand.find(x => x.id === id)!;
    report('a:client-allows-server-blocks', seed, c.kind + '/' + c.color + ' | ' + stateLine(g));
  }

  // (b) the player always has something to do, and the UI shows it
  const options: (() => Action)[] = [];
  for (const c of me.hand) if (clientSet.has(c.id)) options.push(() => playActionFor(g, me.id, c));
  const drawUi = blast ? false : logic.drawEnabled(ot, P, !!snap.spectating, snap.room.status === 'finished');
  const takeUi = !blast && P.pendingDraw > 0 && ot && P.phase === 'playing';
  const serverDraw = !blast && P.phase === 'playing' && serverAccepts(g, me.id, { type: 'draw' });
  if (serverDraw && !drawUi && !takeUi) report('b:server-draw-but-no-button', seed, stateLine(g));
  if ((drawUi || takeUi) && !blast && !serverDraw) report('b:draw-button-but-server-rejects', seed, stateLine(g));
  if (drawUi || takeUi) options.push(() => ({ type: 'draw' }));
  if (blast && P.phase === 'playing' && !P.mustPlay) options.push(() => ({ type: 'launcher', button: P.blast?.forcedButton ?? 'yellow' }) as Action);
  const opps = g.players.filter(p => !p.out && p.id !== me.id);
  switch (P.phase) {
    case 'chooseSwap': options.push(() => ({ type: 'swap', targetId: pick(opps).id })); break;
    case 'chooseTargetDraw2': options.push(() => ({ type: 'targetDraw2', targetId: pick(opps).id })); break;
    case 'rouletteColor': options.push(() => ({ type: 'rouletteColor', color: pick([...COLORS]) })); break;
    case 'garyFlip': options.push(() => ({ type: 'garyFlip' })); break;
    case 'chooseDumpColor': options.push(() => ({ type: 'dumpColor', color: pick([...COLORS]) })); break;
    case 'chooseNextColor': options.push(() => ({ type: 'nextColor', color: pick([...COLORS]) })); break;
    case 'chooseNeilTarget': options.push(() => ({ type: 'neilTarget', targetId: pick(g.players.filter(p => !p.out)).id })); break;
    case 'chooseDuel': options.push(() => ({ type: 'duelTarget', targetId: pick(opps).id })); break;
    case 'duelPress': options.push(() => ({ type: 'launcher', button: 'red' })); break;
  }
  const tok = g.tokens?.[me.id];
  if (tok && !tok.used && !tok.side && chance(0.3)) options.push(() => ({ type: 'pickTokenSide', side: chance(0.5) ? 'overcharge' : 'secondWind' }));
  // the token button only means Second Wind when the engine would take it (otherwise it just shows a hint)
  if (tok && !tok.used && tok.side === 'secondWind' && !g.mustPlay && ['playing', 'rouletteColor', 'garyFlip', 'duelPress'].includes(g.phase) && chance(0.15)) options.push(() => ({ type: 'useToken' }));
  if (options.length === 0) { report('b:no-action-exposed', seed, stateLine(g) + ' hand=' + me.hand.map(c => c.kind + '/' + c.color).join(',')); return; }

  // prefer playing a card on a stack so the stack paths get exercised hard
  let choice = pick(options);
  if (g.pendingDraw > 0 && clientSet.size && chance(0.75)) { const c = me.hand.find(x => clientSet.has(x.id))!; choice = () => playActionFor(g, me.id, c); }
  const act = choice();
  if (me.hand.length === 2 && act.type === 'play' && chance(0.7)) {
    await handle(store, req('POST', '/rooms/' + code + '/action', { token: h.token, action: { type: 'callLast' } }));
  }
  try {
    if (act.type === 'launcher') await handle(store, req('POST', '/rooms/' + code + '/launcher', { token: h.token, button: act.button }));
    else await handle(store, req('POST', '/rooms/' + code + '/action', { token: h.token, action: act }));
  } catch (e) {
    report('a:ui-action-rejected', seed, JSON.stringify(act) + ' -> ' + (e as Error).message + ' | ' + stateLine(g));
    // the real client would toast and stay put; take the stack / draw so the fuzz keeps moving
    try { await handle(store, req('POST', '/rooms/' + code + '/action', { token: h.token, action: { type: 'draw' } })); } catch { /* next loop re-checks */ }
  }
}

Deno.test('stack / reverse freeze fuzz: client playable set matches the server, nobody gets stuck', async () => {
  const logic = loadClientLogic();
  const games = Number((() => { try { return Deno.env.get('HS_FUZZ_GAMES'); } catch { return undefined; } })() ?? 2500);
  const first = Number((() => { try { return Deno.env.get('HS_FUZZ_SEED'); } catch { return undefined; } })() ?? 1);
  installDeterminism(); installClock();
  const stats = { decisions: 0, stackDecisions: 0, hands: 0 };
  try {
    for (let s = first; s < first + games; s++) {
      const t0 = performance.now();
      await playOne(s, logic, stats);
      const ms = performance.now() - t0;
      if (ms > 4000) console.log(`  slow seed ${s}: ${Math.round(ms)} ms`);
    }
  } finally { restore(); }
  console.log(`hands=${stats.hands} human decisions=${stats.decisions} facing a stack=${stats.stackDecisions}`);
  for (const [k, n] of [...counts].sort()) console.log(`  ${k}: ${n}`);
  for (const f of findings) console.log(`  [${f.kind}] seed ${f.seed}: ${f.detail}`);
  assert(stats.stackDecisions > 500, 'fuzz did not reach enough stack decisions');
  assertEquals([...counts.keys()], [], 'stack freeze invariants broken');
});

// ---------------------------------------------------------------- vs-bots store race
// Playing vs bots runs rooms.ts in the browser on top of the bundle's local store. The client fires /tick
// for the bots on a timer while the player acts, so two requests can load the same room and both save.
// The store must refuse the stale save (rev check) so rooms.ts reloads and retries instead of silently
// dropping the player's play, draw or stack answer.
function bundleLocalStore(): Store & { peek(): Room | null } {
  const src = bundleText();
  const at = src.indexOf('async save(a', src.indexOf('const zu={'));
  if (at < 0) throw new Error('local store save() not found in bundle');
  const head = src.slice(at, src.indexOf('{', at));
  const saveSrc = head + sliceBalanced(src, src.indexOf('{', at));
  const make = new Function(`let On=null;const Uu='hs_local_game';let fn='';const localStorage={setItem(){}};
    return {async exists(){return !!On},async load(){return On?JSON.parse(JSON.stringify(On)):null},${saveSrc},
      async leaderboard(){return null},async saveLeaderboard(){},peek(){return On}};`);
  return make() as Store & { peek(): Room | null };
}

Deno.test('vs bots: a bot tick running at the same time never wipes the player\'s action', async () => {
  let lost = 0; let tried = 0;
  for (let seed = 1; seed <= 300; seed++) {
    seedState = seed * 104729 + 3;
    const store = bundleLocalStore();
    const created = await handle(store, req('POST', '/rooms', { name: 'You', clientId: 'client-race-' + seed })) as { room: { code: string }; token: string };
    const code = created.room.code; const tok = created.token;
    for (let i = 0; i < 2; i++) await handle(store, req('POST', '/rooms/' + code + '/bots', { token: tok }));
    await handle(store, req('POST', '/rooms/' + code + '/settings', { token: tok, settings: { botDifficulty: 'easy' } }));
    await handle(store, req('POST', '/rooms/' + code + '/start', { token: tok }));
    // let bots move until it is the player's turn
    for (let i = 0; i < 20; i++) {
      const g = store.peek()!.game!;
      if (g.phase === 'finished') break;
      if (!store.peek()!.seats.find(s => s.id === g.players[g.current].id)!.bot) break;
      await handle(store, req('POST', '/rooms/' + code + '/tick', { token: tok }));
    }
    const room = store.peek()!; const g = room.game!;
    if (g.phase !== 'playing' || room.seats.find(s => s.id === g.players[g.current].id)!.bot) continue;
    const meId = g.players[g.current].id;
    tried++;
    const beforeVersion = g.version; const beforeLog = g.log.length;
    // player presses Draw / Take while the bot timer's /tick is in flight
    await Promise.all([
      handle(store, req('POST', '/rooms/' + code + '/tick', { token: tok })),
      handle(store, req('POST', '/rooms/' + code + '/action', { token: tok, action: { type: 'draw' } })),
    ]);
    const after = store.peek()!.game!;
    const drew = after.log.slice(beforeLog).some(l => /drew \d+ card|takes the stack/.test(l) && l.startsWith(after.players.find(p => p.id === meId)!.name));
    if (after.version === beforeVersion || !drew) lost++;
  }
  console.log(`race cases=${tried} lost player actions=${lost}`);
  assert(tried > 100);
  assertEquals(lost, 0, 'a concurrent bot tick overwrote the player\'s action in the vs-bots store');
});

// ---------------------------------------------------------------- phantom Overcharge stack (the freeze Gary hit)
Deno.test('2 players: taking your own bounced stack closes your Overcharge offer (no phantom stack on the opponent)', async () => {
  const { newGame } = await import('../../supabase/functions/heapstorm-api/engine.ts');
  for (const kind of ['wildRevDraw4', 'reverseDraw8'] as const) {
    const s = newGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 5, undefined, { stormToken: true, reverseDraw8: true });
    s.current = 0;
    s.players[0].hand.push({ id: 'w', kind, color: null });
    apply(s, 'a', { type: 'play', cardId: 'w', color: 'teal' });
    assertEquals(s.players[s.current].id, 'a', 'reverse draw card bounces back in 2-player');
    assertEquals(s.overchargeOffer?.playerId, 'a');
    apply(s, 'a', { type: 'draw' }); // A takes the stack
    assertEquals(s.pendingDraw, 0);
    assertEquals(s.overchargeOffer ?? null, null, 'offer must close once the stack is taken');
    let threw = false;
    try { apply(s, 'a', { type: 'overcharge' }); } catch { threw = true; }
    assert(threw, 'Overcharge after the stack is gone must be refused');
    assertEquals(s.pendingDraw, 0);
    assertEquals(s.pendingMin, 0);
  }
});

Deno.test('Overcharge still works right after the draw card, and Target +2 keeps the offer through the target pick', async () => {
  const { newGame } = await import('../../supabase/functions/heapstorm-api/engine.ts');
  const s = newGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], 9, undefined, { stormToken: true });
  s.current = 0; s.activeColor = 'teal';
  s.players[0].hand.push({ id: 't2', kind: 'targetDraw2', color: 'teal' }, { id: 'd4', kind: 'draw4', color: 'teal' });
  apply(s, 'a', { type: 'play', cardId: 't2' });
  assertEquals(s.phase, 'chooseTargetDraw2');
  apply(s, 'a', { type: 'targetDraw2', targetId: 'c' });
  assertEquals(s.overchargeOffer?.playerId, 'a');
  apply(s, 'a', { type: 'overcharge' });
  assertEquals(s.pendingDraw, 4);
  assertEquals(s.pendingMin, 4);
  // Second Wind side choice drops a live offer instead of leaving a dead prompt
  const s2 = newGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], 9, undefined, { stormToken: true });
  s2.current = 0; s2.activeColor = 'teal';
  s2.players[0].hand.push({ id: 'd2', kind: 'draw2', color: 'teal' });
  apply(s2, 'a', { type: 'play', cardId: 'd2' });
  assertEquals(s2.overchargeOffer?.playerId, 'a');
  apply(s2, 'a', { type: 'pickTokenSide', side: 'secondWind' });
  assertEquals(s2.overchargeOffer ?? null, null);
});
