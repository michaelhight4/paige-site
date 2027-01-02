// Run: deno test -A heapstorm/tests/palette.test.ts
// One colour set: every colour button's label, CSS colour and the colour the rules engine acts on must agree.
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { COLORS, COLOR_TABLE, colorName, normalizeColor, type Color } from '../../supabase/functions/heapstorm-api/colors.ts';
import { apply, newGame, type Action, type Card, type GameState, type Rules } from '../../supabase/functions/heapstorm-api/engine.ts';
import { handle, normalize, type Room, type Store } from '../../supabase/functions/heapstorm-api/rooms.ts';

const root = new URL('../', import.meta.url);
const read = (p: string) => Deno.readTextFileSync(new URL(p, root));

const GARY = { red: ['Red', '#e53935'], blue: ['Blue', '#1e88e5'], green: ['Green', '#2e9e4f'], yellow: ['Yellow', '#f4b400'] } as const;

// ---------- client table (colors.js) ----------
type ClientColors = {
  order: string[]; table: Record<string, { id: string; name: string; hex: string; ink: string; text: string; suit: string }>;
  normalize(v: unknown): unknown; normalizeDeep<T>(v: T): T; relabelLegacyText(s: string): string; name(id: string): string; hex(id: string): string; text(id: string): string;
};
const cssVars: Record<string, string> = {};
const clientWin: { HS_COLORS?: ClientColors } = {};
new Function('window', 'document', read('colors.js'))(clientWin, { documentElement: { style: { setProperty: (k: string, v: string) => { cssVars[k] = v; } } } });
const HSC = clientWin.HS_COLORS!;

// ---------- the two colour pickers the player sees ----------
type Pressed = { label: string; cssHex: string; color: string };

// Pack prompts (expansions.js): Pick & Dump colour and next colour buttons.
function overlayButtons(type: 'dumpColor' | 'nextColor'): Pressed[] {
  const src = read('expansions.js');
  const m = src.match(/ {2}function btn\([\s\S]*?\r?\n {2}function colorButtons\(type\) \{[\s\S]*?\r?\n {2}\}\r?\n/);
  assert(m, 'colorButtons not found in expansions.js');
  type FakeButton = { className: string; textContent: string; type: string; click?: () => void; addEventListener(ev: string, fn: () => void): void };
  const el = (_tag: string, cls: string, text: string): FakeButton => ({ className: cls, textContent: text, type: '', addEventListener(_ev, fn) { this.click = fn; } });
  const sent: Action[] = [];
  const colorButtons = new Function('el', 'send', 'HSC', m[0] + '\nreturn colorButtons;')(el, (a: Action) => sent.push(a), HSC) as (t: string) => FakeButton[];
  const css = read('expansions.css').replace(/\/\*[\s\S]*?\*\//g, '');
  return colorButtons(type).map(b => {
    const cls = b.className.replace('hsx-btn', '').trim();
    const rule = css.match(new RegExp('\\.hsx-btn\\.' + cls + '\\s*\\{[^}]*--hsc:\\s*var\\(--hs-([a-z]+)\\)'));
    assert(rule, 'no CSS colour rule for .hsx-btn.' + cls);
    b.click!();
    const a = sent.pop() as { type: string; color: string };
    assertEquals(a.type, type);
    assertEquals(cls, a.color, 'button class is the colour it sends');
    return { label: b.textContent, cssHex: cssVars['--hs-' + rule[1]], color: a.color };
  });
}

// Colour wheel (built bundle): used for Colour Roulette and for choosing a Wild colour.
const bundleSrc = (() => {
  const html = read('index.html');
  return read(html.match(/src="\/heapstorm\/(assets\/index-[^"?]+)/)![1]);
})();
function wheelButtons(): Pressed[] {
  const veStart = bundleSrc.indexOf('const Ve=');
  const veEnd = bundleSrc.indexOf(';function Jx(', veStart);
  const tvStart = bundleSrc.indexOf('function tv(');
  const tvEnd = bundleSrc.indexOf('function ub(', tvStart);
  assert(veStart >= 0 && veEnd > veStart && tvStart >= 0 && tvEnd > tvStart, 'colour wheel not found in bundle');
  type Node = { type: string; props: Record<string, unknown> };
  const jsx = (type: string, props: Record<string, unknown>): Node => ({ type, props });
  const picks: string[] = [];
  const tv = new Function('window', 'f', 'Ea', bundleSrc.slice(veStart, veEnd) + ';' + bundleSrc.slice(tvStart, tvEnd) + ';return tv;')(clientWin, { jsx, jsxs: jsx }, HSC.order);
  const tree = tv({ title: 'Pick', onPick: (c: string) => picks.push(c) }) as Node;
  const svg = (tree.props.children as Node[])[1];
  const wedges = (svg.props.children as [Node[]])[0];
  return wedges.map(w => {
    const [path, , labelText] = w.props.children as Node[];
    assertEquals(labelText.props.children, w.props['aria-label']);
    (w.props.onClick as () => void)();
    return { label: String(w.props['aria-label']), cssHex: String(path.props.fill), color: picks.pop()! };
  });
}

function assertMatches(p: Pressed) {
  assert((COLORS as readonly string[]).includes(p.color), 'sent colour is a current id: ' + p.color);
  const c = COLOR_TABLE[p.color as Color];
  assertEquals(p.label, c.name, 'label matches the colour sent');
  assertEquals(p.cssHex, c.hex, 'drawn colour matches the colour sent');
}

// ---------- engine helpers ----------
const players = (n: number) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i }));
let uid = 0;
const card = (kind: Card['kind'], color: Card['color'], value?: number): Card => ({ id: kind + '-' + (uid++), kind, color, ...(value !== undefined ? { value } : {}) });
function game(rules: Partial<Rules>): GameState {
  const s = newGame(players(3), 7, undefined, rules);
  s.phase = 'playing'; s.pendingDraw = 0; s.pendingMin = 0; s.mustPlay = null;
  if (s.tokens) for (const t of Object.values(s.tokens)) (t as { side?: string }).side = 'secondWind';
  return s;
}
const twoOfEach = () => COLORS.flatMap(c => [card('number', c, 3), card('number', c, 4)]);

// ---------- tests ----------
Deno.test('one colour table: four colours, Gary\'s names and codes, same on server and browser', () => {
  assertEquals([...COLORS].sort(), Object.keys(GARY).sort());
  for (const id of COLORS) {
    assertEquals([COLOR_TABLE[id].name, COLOR_TABLE[id].hex], [...GARY[id]]);
    assertEquals(HSC.table[id], { ...COLOR_TABLE[id] });
    assertEquals(cssVars['--hs-' + id], GARY[id][1]);
    assertEquals(colorName(id), GARY[id][0]);
  }
  assertEquals(HSC.order, [...COLORS]);
  assertEquals(Object.keys(HSC.table).length, 4);
});

Deno.test('Pick & Dump: button label, CSS colour and dumped colour all match', () => {
  const buttons = overlayButtons('dumpColor');
  assertEquals(buttons.map(b => b.label), ['Red', 'Blue', 'Green', 'Yellow']);
  for (const b of buttons) {
    assertMatches(b);
    const s = game({ wildDiscardAll: true });
    const me = s.players[s.current];
    const dump = card('wildDiscardAll', null);
    me.hand = [dump, ...twoOfEach()];
    apply(s, me.id, { type: 'play', cardId: dump.id });
    assertEquals(s.phase, 'chooseDumpColor');
    const before = me.hand.slice();
    apply(s, me.id, { type: 'dumpColor', color: b.color as Color });
    const dumped = before.filter(c => !me.hand.includes(c));
    assertEquals(dumped.length, 2);
    for (const c of dumped) assertEquals(c.color, b.color, b.label + ' button dumped ' + c.color);
    assert(me.hand.every(c => c.color !== b.color));
    assertEquals(s.log.at(-1), me.name + ' dumped 2 ' + b.label + ' card(s)');
  }
});

Deno.test('next colour after Pick & Dump: button label, CSS colour and new active colour all match', () => {
  for (const b of overlayButtons('nextColor')) {
    assertMatches(b);
    const s = game({ wildDiscardAll: true });
    const me = s.players[s.current];
    const dump = card('wildDiscardAll', null);
    me.hand = [dump, ...twoOfEach()];
    apply(s, me.id, { type: 'play', cardId: dump.id });
    const other = COLORS.find(c => c !== b.color)!;
    apply(s, me.id, { type: 'dumpColor', color: other });
    assertEquals(s.phase, 'chooseNextColor');
    apply(s, me.id, { type: 'nextColor', color: b.color as Color });
    assertEquals(s.activeColor, b.color);
  }
});

Deno.test('Colour Roulette wheel: wedge label, drawn colour and named colour all match', () => {
  assert(bundleSrc.includes('onPick:S=>Xt({type:"rouletteColor",color:S})'), 'roulette wheel sends the picked id');
  const wedges = wheelButtons();
  assertEquals(wedges.length, 4);
  for (const w of wedges) {
    assertMatches(w);
    const s = game({});
    const me = s.players[s.current];
    const roulette = card('wildRoulette', null);
    me.hand = [roulette, card('number', 'red', 1), card('number', 'blue', 2)];
    apply(s, me.id, { type: 'play', cardId: roulette.id });
    assertEquals(s.phase, 'rouletteColor');
    const victim = s.players[s.current];
    s.drawPile.push(card('number', w.color as Color, 5));
    apply(s, victim.id, { type: 'rouletteColor', color: w.color as Color });
    assertEquals(s.activeColor, w.color);
    assertEquals(s.rouletteReveal?.color, w.color);
    assertEquals(s.rouletteReveal?.cards.at(-1)?.color, w.color);
    assert(s.log.some(l => l.startsWith(victim.name + ' named ' + w.label + ' and flipped')));
  }
});

Deno.test('Wild colour choice wheel: wedge label, drawn colour and new active colour all match', () => {
  assert(bundleSrc.includes('Xt({type:"play",cardId:E.id,color:S})'), 'wild wheel sends the picked id');
  for (const w of wheelButtons()) {
    assertMatches(w);
    const s = game({});
    const me = s.players[s.current];
    const wild = card('wildDraw6', null);
    me.hand = [wild, card('number', 'red', 1), card('number', 'blue', 2)];
    apply(s, me.id, { type: 'play', cardId: wild.id, color: w.color as Color });
    assertEquals(s.activeColor, w.color);
  }
});

// ---------- older app builds and stored rooms ----------
function memoryStore(): Store & { rooms: Map<string, Room> } {
  const rooms = new Map<string, Room>();
  return {
    rooms,
    async load(code) { const r = rooms.get(code); return r ? structuredClone(r) : null; },
    async exists(code) { return rooms.has(code); },
    async save(room) { rooms.set(room.code, structuredClone(room)); return true; },
    async leaderboard() { return null; },
    async saveLeaderboard() {},
  };
}
async function startedRoom() {
  const store = memoryStore();
  const host = await handle(store, { method: 'POST', path: '/rooms', query: {}, body: { name: 'Host', clientId: 'client-host-01' } }) as { room: { code: string }; token: string };
  const code = host.room.code;
  const guest = await handle(store, { method: 'POST', path: '/rooms/' + code + '/join', query: {}, body: { name: 'Amber', clientId: 'client-guest-01' } }) as { token: string };
  await handle(store, { method: 'POST', path: '/rooms/' + code + '/start', query: {}, body: { token: host.token } });
  const room = store.rooms.get(code)!;
  const hostSeat = room.seats[0].id;
  return { store, code, hostToken: host.token, guestToken: guest.token, hostSeat };
}

Deno.test('legacy ids are accepted on input and mapped to the current ids', () => {
  const legacy: Record<string, string> = { coral: 'red', teal: 'blue', violet: 'green', amber: 'yellow' };
  for (const [old, now] of Object.entries(legacy)) {
    assertEquals(normalizeColor(old), now);
    assertEquals(normalizeColor(old.toUpperCase()), now);
    assertEquals(HSC.normalize(old), now);
  }
  for (const id of COLORS) { assertEquals(normalizeColor(id), id); assertEquals(normalizeColor(GARY[id][0]), id); }
  assertEquals(normalizeColor('purple'), 'purple');
  assertEquals(normalizeColor('constructor'), 'constructor');
  assertEquals(normalizeColor(null), null);
});

Deno.test('an older app sending a legacy colour id plays the right colour, and the server answers with current ids', async () => {
  const { store, code, hostToken, hostSeat } = await startedRoom();
  const room = store.rooms.get(code)!;
  const g = room.game!;
  g.current = g.players.findIndex(p => p.id === hostSeat);
  g.phase = 'playing'; g.pendingDraw = 0; g.pendingMin = 0; g.mustPlay = null;
  const wild = card('wildDraw6', null);
  g.players[g.current].hand.push(wild);
  const snap = await handle(store, { method: 'POST', path: '/rooms/' + code + '/action', query: {}, body: { token: hostToken, action: { type: 'play', cardId: wild.id, color: 'teal' } } }) as { view: { activeColor: string } };
  assertEquals(store.rooms.get(code)!.game!.activeColor, 'blue');
  assertEquals(snap.view.activeColor, 'blue');
  await assertBad(() => handle(store, { method: 'POST', path: '/rooms/' + code + '/action', query: {}, body: { token: hostToken, action: { type: 'play', cardId: 'x', color: 'purple' } } }));
});
async function assertBad(fn: () => Promise<unknown>) {
  let threw = false;
  try { await fn(); } catch { threw = true; }
  assert(threw, 'a colour outside the table is rejected');
}

Deno.test('a room stored with legacy ids loads with current ids and readable log lines', async () => {
  const { store, code, guestToken } = await startedRoom();
  const room = store.rooms.get(code)!;
  const g = room.game as unknown as Record<string, unknown> & GameState;
  const toLegacy: Record<string, string> = { red: 'coral', blue: 'teal', green: 'violet', yellow: 'amber' };
  const legacyCard = (c: Card) => ({ ...c, color: c.color ? toLegacy[c.color] : null });
  for (const p of g.players) p.hand = p.hand.map(legacyCard) as Card[];
  g.discard = g.discard.map(legacyCard) as Card[];
  g.drawPile = g.drawPile.map(legacyCard) as Card[];
  (g as { activeColor: string }).activeColor = 'violet';
  g.log.push('Host named teal and flipped 2 card(s)', 'Amber played amber Skip');
  const before = JSON.stringify(room.game);
  assert(/"coral"|"teal"|"violet"|"amber"/.test(before));

  const loaded = normalize(structuredClone(room));
  const after = JSON.stringify(loaded.game);
  assert(!/"(coral|teal|violet|amber)"/.test(after), 'no legacy ids survive loading');
  assertEquals(loaded.game!.activeColor, 'green');
  assertEquals(loaded.game!.log.slice(-2), ['Host named Blue and flipped 2 card(s)', 'Amber played Yellow Skip']);

  const view = await handle(store, { method: 'GET', path: '/rooms/' + code + '/me', query: { token: guestToken }, body: {} }) as { view: { activeColor: string }; hand: Card[] };
  assertEquals(view.view.activeColor, 'green');
  assert(view.hand.length > 0);
  for (const c of view.hand) assert(c.color === null || (COLORS as readonly string[]).includes(c.color));
});

Deno.test('browser copy maps legacy ids in saved games and server replies', () => {
  const snap = HSC.normalizeDeep({ game: { activeColor: 'amber', top: { color: 'coral' }, hand: [{ color: 'teal' }, { color: null }], neilColor: 'violet', log: ['P1 named teal'] } });
  assertEquals(snap.game.activeColor, 'yellow');
  assertEquals(snap.game.top.color, 'red');
  assertEquals(snap.game.hand.map(c => c.color), ['blue', null]);
  assertEquals(snap.game.neilColor, 'green');
  assertEquals(HSC.relabelLegacyText(snap.game.log[0]), 'P1 named Blue');
  assertEquals(HSC.relabelLegacyText('Amber played Red 5'), 'Amber played Red 5');
});

// ---------- nothing else may name the old palette ----------
Deno.test('old palette ids and card-colour stand-in codes appear only in the legacy normalisers', () => {
  const OLD_IDS = /\b(coral|teal|violet|amber)\b/gi;
  // Every code that stood in for a card colour somewhere in the web client (pack prompts, table rim).
  const OLD_CODES = /#(9b6bff|ff6f59|14b8a6|f4654a|8b5cf6|f5a623|ef4444|facc15|22c55e|38bdf8)\b/gi;
  const LEGACY_LINE = /LEGACY_IDS(: Record<string, Color>)? = \{ coral: 'red', teal: 'blue', violet: 'green', amber: 'yellow' \}/;
  // Shop cosmetics named after materials, not card colours. Their ids are tied to saved purchases and model files.
  const COSMETIC = /Coral Kraken|Abyssal sea teal|Cyber Teal|cybernetic teal|gilded amber|golden-amber|violet[-_]wraith|Violet Wraith/i;
  const skipDir = /[\/](vendor|tests|cards|quaternius|models3d|node_modules)[\/]$/;
  const files: URL[] = [];
  const walk = (dir: URL) => {
    for (const e of Deno.readDirSync(dir)) {
      const u = new URL(e.name + (e.isDirectory ? '/' : ''), dir);
      if (e.isDirectory) { if (!skipDir.test(decodeURIComponent(u.pathname))) walk(u); }
      else if (/\.(js|mjs|cjs|ts|css|html)$/.test(e.name)) files.push(u);
    }
  };
  walk(root);
  walk(new URL('../supabase/functions/heapstorm-api/', root));
  const hits: string[] = [];
  for (const f of files) {
    const text = Deno.readTextFileSync(f);
    for (const m of [...text.matchAll(OLD_IDS), ...text.matchAll(OLD_CODES)]) {
      const i = m.index!;
      const line = text.slice(text.lastIndexOf('\n', i) + 1, (text.indexOf('\n', i) + 1 || text.length + 1) - 1);
      const near = text.slice(Math.max(0, i - 40), i + 40);
      if (LEGACY_LINE.test(line) || COSMETIC.test(near)) continue;
      hits.push(decodeURIComponent(f.pathname) + ' @' + i + ' ' + m[0] + ' :: ' + near.replace(/\s+/g, ' '));
    }
  }
  assertEquals(hits, []);
});
