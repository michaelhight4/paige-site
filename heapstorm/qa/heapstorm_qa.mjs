#!/usr/bin/env node
// Heapstorm: No Quarter - automated QA. See README.md. One headless browser, several isolated pages at a time.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { HEAPSTORM_DIR, loadEngine } from './lib/engine.mjs';
import { MockOnline, serveSite } from './lib/server.mjs';
import { card, engineTests, room } from './engine_qa.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const a = process.argv.find(x => x === '--' + k || x.startsWith('--' + k + '=')); return a ? a.split('=')[1] ?? true : d; };
const PORT = +arg('port', 5313), JOBS = +arg('jobs', 4), ONLY = arg('suite', ''), GREP = arg('grep', ''), STRICT = !!arg('strict', false);
const SHOTS = path.join(HERE, 'shots');
const DESK = { width: 1280, height: 800 }, PHONE = { width: 390, height: 844 }, LAND = { width: 844, height: 390 };
const BASE = `http://127.0.0.1:${PORT}/heapstorm/`;

function playwright() {
  for (const dir of [process.env.QA_PLAYWRIGHT_DIR, process.cwd(), HERE, 'C:/cc_heapstorm_swarm/scratch_lane3'].filter(Boolean)) {
    try { return createRequire(path.join(dir, 'x.js'))('playwright'); } catch {}
  }
  console.error('Playwright not found. Install it outside the repo and set QA_PLAYWRIGHT_DIR (see README.md).'); process.exit(2);
}

const tests = [], warnings = [];
const test = (suite, name, fn, weight = 1) => tests.push({ suite, name, fn, weight });
const wait = ms => new Promise(r => setTimeout(r, ms));
let browser;

/** One player on one device. Fails its test on console errors, page errors, 404s or any unexpected outside request. */
class Player {
  static async open(t, { vp = DESK, mode = '2d', save, mock, name = 'Gary', url = BASE, allow } = {}) {
    const p = new Player(); p.t = t; p.errors = []; p.allow = allow;
    const mobile = vp !== DESK;
    p.cx = await browser.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block' });
    t.contexts.push(p.cx); t.players.push(p);
    await p.cx.addInitScript(([s, m, n]) => {
      addEventListener('pointerdown', () => { window.qaDown = performance.now(); }, true);
      addEventListener('pointerup', () => { window.qaHeld = performance.now() - window.qaDown; }, true);
      if (sessionStorage.qaInit) return; sessionStorage.qaInit = 1;
      localStorage.setItem('hs_view_mode', m); localStorage.setItem('hs_name', n); localStorage.setItem('hs_muted', '1');
      if (s) localStorage.setItem('hs_local_game', s);
    }, [save ? JSON.stringify(save) : null, mode, name]);
    await p.cx.route(u => u.hostname !== '127.0.0.1', r => (mock && /\.supabase\.co$/.test(new URL(r.request().url()).hostname) ? mock.route(r) : r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' })));
    await p.cx.routeWebSocket(/^wss?:\/\/(?!127\.0\.0\.1)/, ws => { mock?.socket(ws); });
    await p.newPage(); await p.page.goto(url);
    return p;
  }
  async newPage() {
    const pg = this.page = await this.cx.newPage();
    const bad = s => { if (!this.allow?.test(s)) this.errors.push(s); };
    pg.on('console', m => { if (m.type() === 'error') bad('console: ' + m.text() + ' ' + (m.location()?.url ?? '')); });
    pg.on('pageerror', e => bad('pageerror: ' + e.message));
    pg.on('response', r => { if (r.status() >= 400) bad('http ' + r.status() + ' ' + r.url()); });
  }
  count(sel) { return this.page.locator(sel).count(); }
  text(sel) { return this.page.locator(sel).first().textContent(); }
  see(sel, ms = 8000) { return this.page.waitForSelector(sel, { state: 'visible', timeout: ms }); }
  gone(sel, ms = 8000) { return this.page.waitForFunction(s => !document.querySelector(s), sel, { timeout: ms }); }
  until(fn, a, ms = 10000) { return this.page.waitForFunction(fn, a, { timeout: ms, polling: 50 }); }
  /** null when the element's centre is on screen and on top; otherwise why a real tap would miss. */
  blocked(sel, displayOnly = false) {
    return this.page.evaluate(([s, look]) => {
      const el = document.querySelector(s); if (!el) return 'missing';
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (!r.width || getComputedStyle(el).visibility !== 'visible') return 'invisible';
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return `off screen (${x | 0},${y | 0})`;
      const old = el.style.pointerEvents; if (look) el.style.pointerEvents = 'auto'; // labels ignore taps on purpose
      const h = document.elementFromPoint(x, y); el.style.pointerEvents = old;
      return h && el.contains(h) ? null : 'covered by .' + (h?.className?.baseVal ?? h?.className ?? '?');
    }, [sel, displayOnly]);
  }
  async tap(sel) { // real pointer at the real position: proves the control is reachable
    await this.see(sel);
    let why; for (let i = 0; i < 20 && (why = await this.blocked(sel)); i++) await wait(100);
    assert.equal(why, null, `${sel} cannot be tapped: ${why}`);
    const b = await this.page.locator(sel).first().boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    // The game ignores presses over 450ms. A busy CPU can stretch ours that far, so repeat only those ignored taps.
    for (let i = 0; i < 4; i++) {
      await this.page.evaluate(() => { window.qaHeld = null; return new Promise(r => requestIdleCallback(r, { timeout: 1500 })); });
      await this.page.mouse.click(x, y);
      if (!(await this.page.evaluate(() => window.qaHeld).catch(() => 0) > 452) || await this.blocked(sel)) return; // accepted, or the screen moved on
    }
  }
  async resume(mode) { await this.page.locator('.home-resume-btn').scrollIntoViewIfNeeded(); await this.tap('.home-resume-btn'); await this.see('.app.game'); if (mode === '3d') await this.ready3d(); }
  async ready3d() { await this.until(() => window.Heapstorm3DBridge?.view && document.querySelector('.hs3d-canvas'), null, 40000); await wait(700); }
  async shot(name) { await this.page.screenshot({ path: path.join(SHOTS, name + '.png') }); }
  saved() { return this.page.evaluate(() => JSON.parse(localStorage.getItem('hs_local_game') || 'null')?.room ?? null); }
  async noScroll(label) {
    const o = await this.page.evaluate(() => { const d = document.documentElement; return [d.scrollWidth - innerWidth, d.scrollHeight - innerHeight]; });
    assert.ok(o[0] <= 1 && o[1] <= 1, `${label}: page scrolls by ${o}`);
  }
}
async function local(t, bots, opts = {}, mutate) {
  const r = await room(bots, { mutate });
  const p = await Player.open(t, { ...opts, save: { room: r.room, token: r.token } });
  await p.resume(opts.mode); return p;
}
const freeze = g => { g.current = 0; }; // human to act, so the table holds still
const allPlayable = g => { g.current = 0; g.players[0].hand = [1, 2, 3, 4, 5, 6, 8].map(v => card('number', g.activeColor, v)); };

// ---------------------------------------------------------------- engine
for (const [name, fn] of Object.entries(engineTests)) test('engine', name, fn);
test('engine', 'banned words are absent from every Heapstorm text file', () => {
  const word = c => String.fromCharCode(...c);
  const re = new RegExp(`\\b${word([117, 110, 111])}\\b|${word([110, 111])}[\\s_-]*${word([109, 101, 114, 99, 121])}`, 'i'), hits = [];
  (function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(js|mjs|css|html|md|svg|json|txt)$/.test(f.name) && re.test(fs.readFileSync(p, 'utf8'))) hits.push(path.relative(HEAPSTORM_DIR, p)); } })(HEAPSTORM_DIR);
  assert.deepEqual(hits, []);
});

// ---------------------------------------------------------------- tables
for (const mode of ['2d', '3d']) for (let n = 2; n <= 6; n++)
  test('tables', `${mode} table with ${n} opponents (started from the menu)`, async t => {
    const p = await Player.open(t, { mode });
    await p.tap('.home-primary'); await p.tap(`.bot-seg button:nth-child(${n})`); await p.tap('.panel.home .big.alt');
    await p.see('.app.game'); if (mode === '3d') await p.ready3d();
    assert.equal(await p.count('.seat.opp'), n);
    assert.equal(await p.count('.hs3d-canvas'), mode === '3d' ? 1 : 0);
    if (mode === '3d') {
      const s = await p.page.evaluate(() => Heapstorm3DBridge.readState().players.length); assert.equal(s, n + 1);
      await p.until(k => document.querySelectorAll('.hs3d-badge').length >= k, n);
    } else for (let i = 0; i < n; i++) {
      const box = await p.page.locator('.seat.opp').nth(i).boundingBox();
      assert.ok(box.x >= -2 && box.y >= -2 && box.x + box.width <= DESK.width + 2 && box.y + box.height <= DESK.height + 2, 'opponent ' + i + ' is off screen');
    }
    assert.ok(await p.count('.hand .hcard') >= 1);
    await p.noScroll('table'); await p.shot(`table_${mode}_${n}opp`);
  }, mode === '3d' ? 2 : 1);

test('tables', '3D: tapping a hand card plays it', async t => {
  const p = await local(t, 3, { mode: '3d' }, allPlayable);
  await p.page.mouse.click(640, 740); await p.until(() => document.querySelectorAll('.hand .hcard').length === 6);
}, 2);
test('tables', '3D: tapping the deck draws', async t => {
  const p = await local(t, 3, { mode: '3d' }, g => { freeze(g); const c = ['teal', 'coral'].find(x => x !== g.activeColor); g.discard = [card('number', g.activeColor, 9)]; g.players[0].hand = [card('number', c, 1), card('number', c, 2)]; });
  await p.page.mouse.click(583, 440); await p.until(() => /Gary drew \d+ card/.test(document.querySelector('.logbody').textContent));
}, 2);

// ---------------------------------------------------------------- prompts that decide whether a turn can finish
for (const mode of ['2d', '3d']) for (const [dn, vp] of [['desktop', DESK], ['phone', PHONE], ['landscape', LAND]]) {
  const w = mode === '3d' ? 2 : 1;
  test('prompts', `${mode} ${dn}: draw stack total and optional Take +N`, async t => {
    const p = await local(t, 3, { mode, vp }, g => { freeze(g); g.pendingDraw = 6; g.pendingMin = 2; g.players[0].hand = [card('draw4', 'coral'), card('number', 'teal', 3)]; });
    await p.gone('.your-turn-pop', 4000).catch(() => {});
    assert.equal(await p.blocked('.stack.fire', true), null, 'stack total: ' + await p.blocked('.stack.fire', true));
    assert.match(await p.text('.stack.fire'), /\+6/);
    assert.equal(await p.page.evaluate(() => { const a = document.querySelector(".take-btn").getBoundingClientRect(), b = document.querySelector(".arena .status").getBoundingClientRect(); return a.bottom > b.top && a.right > b.left && a.left < b.right; }), false, "status line overlaps Take +N");
    await p.shot(`stack_${mode}_${dn}`);
    await p.tap('.take-btn'); await p.gone('.stack.fire');
    assert.equal((await p.saved()).game.players[0].hand.length, 8);
  }, w);
  test('prompts', `${mode} ${dn}: 7 hand-swap picker completes the turn`, async t => {
    const p = await local(t, 3, { mode, vp }, g => { freeze(g); g.phase = 'chooseSwap'; });
    await p.see('.spp-pick'); await p.shot(`swap_${mode}_${dn}`);
    await p.tap('.spp-pick'); await p.gone('.swap-pick-prompt');
    assert.notEqual((await p.saved()).game.phase, 'chooseSwap');
  }, w);
  test('prompts', `${mode} ${dn}: round end panel shows wins and deals the next hand`, async t => {
    const p = await local(t, 2, { mode, vp }, (g, r) => { freeze(g); g.pendingDraw = 0; r.seats[0].roundWins = 1; r.seats[0].score = 120; g.players[0].hand = [card('number', g.activeColor, 5)]; g.players[0].calledLast = true; });
    await p.page.evaluate(() => { const el = document.querySelector('.hand .hcard'), r = el.getBoundingClientRect(); for (const k of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(k, { bubbles: true, clientX: r.left + 9, clientY: r.top + 9, button: 0 })); });
    await p.see('.endpanel'); await wait(2800); await p.shot(`end_${mode}_${dn}`);
    assert.match(await p.text('.endpanel .score-row.winner'), /2 rounds.*1 game/);
    await p.tap('.endpanel .big'); await p.gone('.endpanel');
    assert.equal((await p.saved()).handNumber, 2);
  }, w);
}
test('prompts', 'an opponent facing a stack: total stays visible to everyone in 2D and 3D', async t => {
  for (const mode of ['2d', '3d']) {
    const p = await local(t, 2, { mode }, g => { g.current = 1; g.pendingDraw = 10; g.pendingMin = 10; });
    if (mode === '2d') assert.match(await p.text('.stack.fire'), /\+10/); // 3D load may outlast the bot's turn
    await p.until(() => /takes the stack|\+\d/.test(document.querySelector('.logbody')?.textContent ?? ''));
    await p.cx.close();
  }
}, 2);

// ---------------------------------------------------------------- emotes, host background, disposal
for (const mode of ['2d', '3d']) for (const [dn, vp] of [['desktop', DESK], ['phone', PHONE]])
  test('features', `${mode} ${dn}: emote button, picker and bubbles`, async t => {
    const p = await local(t, 3, { mode, vp }, freeze);
    await p.tap('.emote-open'); await p.see('.emote-panel'); await p.shot(`emotes_${mode}_${dn}`);
    await p.tap('.emote-btn');
    if (mode === '2d') await p.see('.me-seat .emote-bubble'); else {
      await p.until(() => [...document.querySelectorAll('.hs3d-emote-local')].some(e => e.textContent && e.offsetParent));
      await p.page.evaluate(() => Heapstorm3DBridge.showEmote(document.querySelector('.seat.opp').dataset.seat, 'emoji', '🔥'));
      await p.until(() => [...document.querySelectorAll('.hs3d-emote:not(.hs3d-emote-local)')].some(e => e.textContent.includes('🔥') && getComputedStyle(e).display !== 'none'));
    }
    await p.shot(`emote_bubble_${mode}_${dn}`);
  }, mode === '3d' ? 2 : 1);

for (const mode of ['2d', '3d'])
  test('features', `${mode}: host background picker applies a skin and clears it`, async t => {
    const p = await local(t, 3, { mode }, freeze);
    await p.tap('.hs-hbg-btn'); await p.see('.hs-hbg-panel');
    const id = await p.page.evaluate(() => [...document.querySelectorAll('.hs-hbg-skin')].map(b => b.dataset.skin).find(s => !['classic-green', 'chasing-rgb'].includes(s)));
    await p.page.locator(`.hs-hbg-skin[data-skin="${id}"]`).click();
    await p.until(s => window.HSHostBg.current()?.skin === s && document.querySelector('.hs-host-skin-' + s), id);
    await p.page.locator('.hs-hbg-close').click(); await wait(mode === '3d' ? 1500 : 300); await p.shot(`hostbg_${mode}`);
    await p.tap('.hs-hbg-btn'); await p.page.locator('[data-hs="clear"]').click();
    await p.until(s => !window.HSHostBg.current() && !document.querySelector('.hs-host-skin-' + s), id);
  }, mode === '3d' ? 2 : 1);

for (const [dn, vp] of [['desktop', DESK], ['phone 390x844', PHONE]])
  test('features', `${dn}: switching to 2D disposes WebGL, even mid-load`, async t => {
    const p = await local(t, 3, { mode: '3d', vp }, freeze);
    const clean = () => p.page.evaluate(() => [document.querySelectorAll('.hs3d-canvas').length, document.querySelectorAll('.hs3d-overlay,.hs3d-host').length, +document.documentElement.classList.contains('hs3d-on'), +!!Heapstorm3DBridge.view]);
    assert.equal(await p.count('.hs3d-canvas'), 1);
    await p.tap('.hs3d-toggle'); await wait(500); assert.deepEqual(await clean(), [0, 0, 0, 0]);
    await p.shot('disposed_' + dn.split(' ')[0]);
    await p.tap('.hs3d-toggle'); await wait(120); await p.tap('.hs3d-toggle'); await wait(3500); // back out while loading
    assert.deepEqual(await clean(), [0, 0, 0, 0], 'left over after a cancelled load');
    await p.tap('.hs3d-toggle'); await p.ready3d(); assert.equal(await p.count('.hs3d-canvas'), 1);
  }, 2);

for (const mode of ['2d', '3d'])
  test('features', `${mode} phone: rotation keeps one no-scroll screen`, async t => {
    const p = await local(t, 4, { mode, vp: PHONE }, allPlayable);
    for (const [n, vp] of [['portrait', PHONE], ['landscape', LAND], ['back', PHONE]]) {
      await p.page.setViewportSize(vp); await wait(900); await p.noScroll(n); await p.shot(`rotate_${mode}_${n}`);
      if (mode === '3d') { const c = await p.page.locator('.hs3d-canvas').boundingBox(); assert.ok(Math.abs(c.width - vp.width) < 2 && c.y + c.height <= vp.height + 1, `${n}: canvas ${JSON.stringify(c)}`); }
      else for (const s of ['.me-seat', '.hand .hcard', '.pile.deck3d', '.discard .pop', '.emote-open']) assert.equal(await p.blocked(s), null, `${n}: ${s} ${await p.blocked(s)}`);
      const quit = await p.blocked('.hud-nav button[aria-label="Quit"]');
      if (quit) warnings.push(`${mode} ${n}: Quit button ${quit} (HUD is crowded by the add-on buttons)`);
    }
  }, mode === '3d' ? 2 : 1);

test('features', 'STORM call plays the lightning once, then clears', async t => {
  const p = await local(t, 2, {}, g => { freeze(g); g.players[0].hand = [card('number', g.activeColor, 1), card('number', 'teal', 2)]; });
  await p.page.evaluate(() => { window.qaStorm = []; addEventListener('hs-storm-vfx', e => qaStorm.push(e.detail.who)); });
  await p.tap('.quickacts .call'); await p.see('#hs-storm-vfx.on'); await wait(350); await p.shot('storm_vfx');
  assert.match(await p.text('.hsv-who'), /Gary CALLED STORM/i);
  await p.until(() => !document.querySelector('#hs-storm-vfx.on'), null, 7000);
  assert.deepEqual(await p.page.evaluate(() => qaStorm), ['Gary']);
});
test('features', 'press-and-hold inspects a card without playing it; a short tap plays', async t => {
  const p = await local(t, 2, {}, allPlayable);
  const b = await p.page.locator('.hand .hcard').first().boundingBox();
  await p.page.mouse.move(b.x + 20, b.y + 40); await p.page.mouse.down(); await p.see('.inspector'); await p.page.mouse.up(); await wait(200);
  assert.equal(await p.count('.hand .hcard'), 7);
  await p.page.keyboard.press('Escape'); await p.gone('.inspector'); await wait(100);
  await p.page.mouse.click(b.x + 20, b.y + 40); await p.until(() => document.querySelectorAll('.hand .hcard').length === 6);
});
test('features', 'Store keeps sleeve and wedge descriptions visible; wording rules', async t => {
  const p = await Player.open(t); await p.tap('.home-store-card'); await p.see('.store-modal');
  const seen = [];
  for (const tab of ['Card Sleeves', 'Table Wedges']) {
    await p.page.locator('.store-tabs button', { hasText: tab }).click(); await wait(300);
    const d = await p.page.evaluate(() => [...document.querySelectorAll('.store-grid .store-item')].map(i => { const e = i.querySelector('.store-desc'); return !!e && !!e.textContent.trim() && e.offsetHeight > 0 && getComputedStyle(e).visibility === 'visible'; }));
    assert.ok(d.length > 5 && d.every(Boolean), `${tab}: ${d.filter(x => !x).length} of ${d.length} descriptions hidden`);
    seen.push(await p.page.locator('.store-modal').innerText()); await p.shot('store_' + tab.split(' ')[1].toLowerCase());
  }
  const lines = [...new Set(seen.join('\n').split('\n').filter(l => /\b3D\b/i.test(l)))];
  if (lines.length) warnings.push('Store text contains a forbidden "3D" label: ' + JSON.stringify(lines));
  assert.ok(!/quaternius/i.test(await p.page.locator('body').innerText()), 'artist credit shown in the UI');
});

// ---------------------------------------------------------------- pacing + local persistence
test('pacing', 'bot turns are spaced out and followable (Normal speed)', async t => {
  const p = await local(t, 4, {}, g => {
    g.players[0].out = true; g.players[0].hand = []; g.current = 1;
    // a roulette reveal rightly pauses play for up to ~12s, so keep it out of this timing sample
    for (const c of [...g.drawPile, ...g.players.flatMap(p => p.hand)]) if (c.kind === 'wildRoulette') Object.assign(c, { kind: 'number', color: 'teal', value: 4 });
  });
  await p.page.evaluate(() => { window.qaT = []; let v; setInterval(() => { const g = JSON.parse(localStorage.getItem('hs_local_game') || 'null')?.room?.game; if (g && g.version !== v) { v = g.version; qaT.push([performance.now(), g.current]); } }, 20); });
  await wait(16000);
  const at = (await p.page.evaluate(() => qaT)).map(x => x[0]).slice(1), gaps = at.slice(1).map((x, i) => Math.round(x - at[i]));
  assert.ok(gaps.length >= 4, 'bots stalled: ' + gaps);
  assert.ok(gaps.every(g => g >= 600) && gaps.sort((a, b) => a - b)[gaps.length >> 1] >= 1400, 'too fast: ' + gaps);
});
test('pacing', 'refreshing mid-hand resumes the same hand; Quit really ends it', async t => {
  const p = await local(t, 3, {}, freeze);
  const hand = () => p.page.evaluate(() => [...document.querySelectorAll('.hand .hcard')].map(c => c.dataset.card).sort());
  const before = await hand(); await p.page.reload(); await p.resume();
  assert.deepEqual(await hand(), before); assert.equal(await p.count('.seat.opp'), 3);
  await p.page.evaluate(() => { const r = JSON.parse(localStorage.hs_local_game); r.room.game.current = 1; localStorage.hs_local_game = JSON.stringify(r); });
  await p.page.reload(); await p.resume(); await wait(1480); // quit right as a bot acts
  await p.tap('.hud-nav button[aria-label="Quit"]'); await wait(2500);
  assert.equal(await p.count('.app.game'), 0, 'game came back after Quit'); assert.equal(await p.saved(), null);
});
test('pacing', '"Your turn" popup clears even when you act straight away', async t => {
  const p = await local(t, 3, {}, g => { freeze(g); g.players[0].hand = [card('number', g.activeColor, 7), card('number', 'teal', 1), card('number', 'teal', 2)]; });
  await p.tap('.hand .hcard[aria-label$=" 7"]'); await p.see('.swap-pick-prompt'); await wait(2300);
  const pop = await p.page.evaluate(() => [...document.querySelectorAll('body *')].filter(e => !e.children.length && /^YOUR TURN!?$/i.test(e.textContent.trim()) && e.offsetParent).length);
  assert.equal(pop, 0, 'popup is stuck');
});

// ---------------------------------------------------------------- online, against the in-memory room API
async function table(t, { humans = 2, bots = 1, mutate, opts = {} } = {}) {
  const mock = new MockOnline(engine), names = ['Gary', 'Ana', 'Raj'], ps = [];
  for (let i = 0; i < humans; i++) {
    const p = await Player.open(t, { mock, name: names[i], url: i ? BASE + '?room=' + ps[0].code : BASE, ...opts });
    if (!i) { await p.tap('.home-mode'); await p.tap('.panel.home button.big:not(.alt)'); } else await p.tap('.panel.home button.big.alt');
    await p.see('.panel.lobby');
    Object.assign(p, await p.page.evaluate(() => { const code = localStorage.hs_room; return { code, token: localStorage['hs_token_' + code] }; }));
    ps.push(p);
  }
  const code = ps[0].code, api = (op, b = {}) => mock.engine.api(mock.store(), { method: 'POST', path: `/rooms/${code}/${op}`, body: { token: ps[0].token, ...b }, query: {} });
  for (let i = 0; i < bots; i++) await api('bots');
  await api('start');
  const live = mock.rooms.get(code); mutate?.(live.game, live); live.rev++; mock.dbChange(code);
  for (const p of ps) await p.see('.app.game');
  await wait(400); mock.log.length = 0;
  return { mock, ps, code, api, get room() { return mock.rooms.get(code); } };
}
const handOf = p => p.page.evaluate(() => [...document.querySelectorAll('.hand .hcard')].map(c => c.dataset.card).sort());
const OUTAGE = /503|mock outage/;

test('online', 'refresh mid-hand goes straight back to the same seat and cards', async t => {
  const o = await table(t, { mutate: freeze }), [p] = o.ps, before = await handOf(p), ids = o.room.seats.map(s => s.id);
  await p.page.reload(); await p.see('.app.game', 5000);
  assert.deepEqual(await handOf(p), before); assert.deepEqual(o.room.seats.map(s => s.id), ids);
  assert.equal(o.room.spectators.length, 0); await p.shot('online_after_refresh');
});
test('online', 'refresh during an outage keeps retrying, then resyncs', async t => {
  const o = await table(t, { mutate: freeze, opts: { allow: OUTAGE } }), [p] = o.ps, before = await handOf(p);
  o.mock.failWhen = x => /\/me$/.test(x); await p.page.reload(); await wait(1500);
  assert.match(await p.page.locator('body').innerText(), /Reconnecting to room/);
  o.mock.failWhen = null; await p.see('.app.game', 8000); assert.deepEqual(await handOf(p), before);
});
test('online', 'a stale link still offers the Join form', async t => {
  const mock = new MockOnline(engine), p = await Player.open(t, { mock, allow: /400|404/ });
  await p.page.evaluate(() => { localStorage.hs_token_ABCDE = 'old'; }); await p.page.goto(BASE + '?room=ABCDE'); await wait(1200);
  assert.equal(await p.blocked('.panel.home button.big.alt'), null); assert.ok(!/Reconnecting/.test(await p.page.locator('body').innerText()));
});
test('online', 'an old duplicate connection dropping does not hand your seat to a bot', async t => {
  const o = await table(t, { mutate: freeze }), guest = o.room.seats[1].id;
  o.mock.ghost(o.code, guest, 300); await wait(11800);
  assert.equal(o.mock.log.filter(l => /disconnect/.test(l.op)).length, 0); assert.equal(o.room.seats[1].bot, false);
});
test('online', 'host drops: a sub plays on, no stuck turn; host returns to the same seat', async t => {
  const o = await table(t, { mutate: g => { g.current = 0; } }), [host, guest] = o.ps, seat = o.room.seats[0].id, v = o.room.game.version;
  await host.page.close(); await guest.see('.bot-sub-badge', 14000); await guest.shot('online_bot_sub');
  for (let i = 0; i < 60 && o.room.game.version === v; i++) await wait(100);
  assert.ok(o.room.game.version > v, 'turn is stuck after the host left');
  await host.newPage(); await host.page.goto(BASE + '?room=' + o.code); await host.see('.app.game');
  for (let i = 0; i < 60 && o.room.seats[0].botSub; i++) await wait(100);
  assert.equal(o.room.seats[0].botSub, false, 'seat was not reclaimed'); assert.equal(o.room.seats[0].id, seat);
  assert.equal(o.room.seats.length, 3); assert.equal(o.room.spectators.length, 0);
  await wait(500); assert.equal(await host.page.evaluate(() => document.querySelector('.me-seat')?.dataset.seat), seat);
});
test('online', 'several clients never double-speed the bots', async t => {
  const o = await table(t, { humans: 3, bots: 3, mutate: g => { for (const i of [0, 1, 2]) { g.players[i].out = true; g.players[i].hand = []; } g.current = 3; for (const c of [...g.drawPile, ...g.players.flatMap(p => p.hand)]) if (c.kind === 'wildRoulette') Object.assign(c, { kind: 'number', color: 'teal', value: 4 }); } });
  await wait(14000);
  const at = o.mock.log.filter(l => l.op === 'tick').map(l => l.at), gaps = at.slice(1).map((x, i) => x - at[i]);
  assert.ok(gaps.length >= 4, 'bots stalled: ' + gaps); assert.ok(Math.min(...gaps) >= 600, 'bot turns too close together: ' + gaps);
});
test('online', 'a late, out-of-date poll cannot roll the table back', async t => {
  const o = await table(t, { mutate: g => { allPlayable(g); g.direction = 1; } }), [p] = o.ps;
  let held; await p.page.route(/\/me\?token/, async r => { if (held) return r.fallback(); held = r; const res = await o.mock.handle('GET', `/rooms/${o.code}/me`, { token: p.token }, {}); setTimeout(() => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(res) }), 1500); });
  await p.page.evaluate(() => dispatchEvent(new Event('online'))); for (let i = 0; i < 20 && !held; i++) await wait(50); assert.ok(held, 'no resync on reconnect');
  await p.page.evaluate(() => { window.qaN = []; setInterval(() => qaN.push(document.querySelectorAll('.hand .hcard').length), 20); });
  await p.tap('.hand .hcard'); await p.until(() => document.querySelectorAll('.hand .hcard').length === 6);
  await wait(2000); const n = await p.page.evaluate(() => qaN); assert.ok(!n.slice(n.indexOf(6)).includes(7), 'old state flashed back');
});
test('online', 'coming back to the tab or network resyncs immediately', async t => {
  const o = await table(t, { mutate: freeze }), [p] = o.ps;
  for (const ev of ['online', 'visibilitychange']) {
    o.mock.log.length = 0; const at = Date.now(); await p.page.evaluate(e => (e === 'online' ? window : document).dispatchEvent(new Event(e)), ev); await wait(500);
    assert.ok(o.mock.log.some(l => l.op === 'me' && l.body && l.at - at < 450), 'no resync after ' + ev);
  }
});
test('online', 'host table background and emotes reach the other player', async t => {
  const o = await table(t, { mutate: freeze }), [host, guest] = o.ps;
  await host.tap('.hs-hbg-btn'); const id = await host.page.evaluate(() => [...document.querySelectorAll('.hs-hbg-skin')].map(b => b.dataset.skin).find(s => !['classic-green', 'chasing-rgb'].includes(s)));
  await host.page.locator(`.hs-hbg-skin[data-skin="${id}"]`).click(); await guest.until(s => document.querySelector('.hs-host-skin-' + s), id);
  assert.equal(await guest.count('.hs-hbg-btn'), 0, 'guest sees the host control'); await host.page.locator('.hs-hbg-close').click();
  await host.tap('.emote-open'); await host.tap('.emote-btn'); await guest.see('.seat.opp .emote-bubble'); await guest.shot('online_guest');
});

// ---------------------------------------------------------------- runner
const engine = loadEngine();
fs.mkdirSync(SHOTS, { recursive: true });
const picked = tests.filter(t => (!ONLY || ONLY.split(',').includes(t.suite)) && (!GREP || t.name.includes(GREP)));
if (!picked.length) { console.error('No tests match. Suites: ' + [...new Set(tests.map(t => t.suite))].join(', ')); process.exit(2); }
const t0 = Date.now(); let server;
if (picked.some(t => t.suite !== 'engine')) {
  server = await serveSite(PORT);
  browser = await playwright().chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] });
}
const results = [];
async function run(t) {
  const ctx = { contexts: [], players: [] }, s = Date.now(); let err = null, tm;
  const failShot = 'FAIL_' + t.name.replace(/\W+/g, '_').slice(0, 60); fs.rmSync(path.join(SHOTS, failShot + '.png'), { force: true });
  try {
    await Promise.race([t.fn(ctx), new Promise((_, no) => { tm = setTimeout(() => no(new Error('timed out after 60s')), 60000); })]);
    const errors = ctx.players.flatMap(p => p.errors); assert.equal(errors.length, 0, 'console/page errors:\n' + errors.slice(0, 5).join('\n'));
  } catch (e) { err = e; await ctx.players.at(-1)?.shot(failShot).catch(() => {}); }
  clearTimeout(tm); await Promise.all(ctx.contexts.map(c => c.close().catch(() => {})));
  results.push({ suite: t.suite, name: t.name, ok: !err });
  console.log(`${err ? 'FAIL' : 'PASS'}  [${t.suite}] ${t.name} (${((Date.now() - s) / 1000).toFixed(1)}s)${err ? '\n      ' + String(err.message).split('\n').slice(0, 6).join('\n      ') : ''}`);
}
// weighted pool: software-rendered 3D pages count double
await new Promise(done => {
  const queue = [...picked]; let load = 0, live = 0;
  const pump = () => {
    if (!queue.length && !live) return done();
    for (let i = 0; i < queue.length && load < JOBS;) {
      if (live && load + queue[i].weight > JOBS) { i++; continue; }
      const [t] = queue.splice(i, 1); load += t.weight; live++;
      run(t).then(() => { load -= t.weight; live--; pump(); });
    }
  };
  pump();
});
await browser?.close(); server?.close();
const failed = results.filter(r => !r.ok), warn = [...new Set(warnings)];
for (const w of warn) console.log('WARN  ' + w);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed, ${warn.length} warnings in ${((Date.now() - t0) / 1000).toFixed(0)}s  (screenshots: heapstorm/qa/shots)`);
process.exit(failed.length || (STRICT && warn.length) ? 1 : 0);
