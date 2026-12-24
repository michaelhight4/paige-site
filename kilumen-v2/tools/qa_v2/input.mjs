// Plays the menus and panels with a pretend gamepad and with the keyboard: node tools/qa_v2/input.mjs <outDir> [session name]   (KV2_PW set).
// Storage moves, name entry, save copy out and back in, tabs, town event / feeding / rail panels, the Menu button on foot, the crystal tab.
import path from 'node:path'; import fs from 'node:fs'; import { start, sleep } from './harness.mjs'; import { seed } from './rich.mjs';
const out = path.resolve(process.argv[2] || 'shots/v2_ux'), h = await start(); let bad = 0, n = 0;
const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, VIEW: 8, MENU: 9, L3: 10, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const only = process.argv[3] ? new RegExp(process.argv[3]) : null;
const session = async (name, opts, body) => {
  if (only && !only.test(name)) return;
  const g = await h.open(1280, 800, { lead: [{ species: 'nibbin', level: 24 }], ...opts });
  const ok = (what, v, more = '') => { n++; if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', `${name}: ${what}`, v ? '' : more); };
  await g.ev(() => { const p = window.__pad = { index: 0, id: 'qa', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [p, null, null, null] }); });
  // every press waits for real game steps, not for a fixed time, so a slow PC cannot merge or drop presses
  await g.ev(() => { const s = kilumen.scene, o = s.step; window.__n = 0; s.step = (...a) => { window.__n++; return o.apply(s, a); }; });
  const steps = () => g.ev(() => new Promise((r) => { const n = window.__n; let f = 0; const go = () => (++f >= 3 && (window.__n >= n + 3 || f > 40) ? r() : requestAnimationFrame(go)); go(); })).catch((e) => { if (!/navigation|destroyed/.test(e.message)) throw e; }); // the page restarts after a save copy is loaded
  const pad = async (...ks) => { for (const k of ks) { await g.ev((i) => { __pad.buttons[i].pressed = true; }, B[k]); await steps(); await g.ev((i) => { __pad.buttons[i].pressed = false; }, B[k]); await steps(); await sleep(60); } };
  const key = async (...ks) => { for (const k of ks) { await g.page.keyboard.down(k); await steps(); await g.page.keyboard.up(k); await steps(); await sleep(60); } };
  const top = () => g.ev(() => kilumen.ui.top?.scr || null), modal = () => g.ev(() => !!kilumen.ui.modal), reset = () => g.ev(() => { kilumen.scene.dialog?.dismiss?.(); kilumen.ui.closeAll(); });
  const pick = async (dev, text) => { await g.page.waitForFunction(() => document.querySelector('.ui-modal [data-m].sel'), null, { timeout: 4000 }).catch(() => {}); for (let i = 0; i < 14; i++) { const t = await g.ev(() => [...document.querySelectorAll('.ui-modal [data-m]')].find((e) => e.classList.contains('sel'))?.textContent); if (t === text) { await (dev === 'pad' ? pad('A') : key('f')); return true; } await (dev === 'pad' ? pad('DOWN') : key('ArrowDown')); } return false; };
  try { await body({ g, ok, pad, key, top, modal, reset, pick }); } catch (e) { ok('ran to the end', false, e.message.slice(0, 300)); await g.shot(path.join(out, `input_fail_${name}.png`)); }
  ok('no page errors', !g.errors.length, g.errors.slice(0, 3).join(' | ')); await g.ctx.close();
};
const ready = async (g) => { await g.page.waitForFunction(() => kilumen.qolc && kilumen.sports && kilumen.feeds && kilumen.rail, null, { timeout: 20000 }); await g.warp('brookhollow', 21, 20); await g.ev(seed); await sleep(500); for (let i = 0; i < 30 && (await g.ev(() => !!(kilumen.scene.dialog?.active || kilumen.scene.busy))); i++) { await g.page.keyboard.press('f'); await sleep(120); } await g.ev(() => kilumen.ui.closeAll()); await sleep(200); }; // a town greeting must not take the first presses
const team = (g) => g.ev(() => kilumen.scene.party.map((c) => c.uid)), box = (g, b = 0) => g.ev((b) => kilumen.scene.systems.archive.box(b).map((c) => c.uid), b);

const storage = (dev) => async ({ g, ok, pad, key, pick, top, modal }) => {
  await ready(g); const go = (...d) => (dev === 'pad' ? pad(...d) : key(...d.map((k) => ({ UP: 'ArrowUp', DOWN: 'ArrowDown', LEFT: 'ArrowLeft', RIGHT: 'ArrowRight', A: 'f', B: 'x', LB: 'q', RB: 'e' }[k]))));
  const sel = () => g.ev(() => kilumen.ui.top.sel), t0 = await team(g), b0 = await box(g);
  await g.ev(() => kilumen.ui.open('qolc_storage')); await sleep(400);
  await go('DOWN', 'A'); ok('drop off', await pick(dev, 'Drop off')); await sleep(300); let t = await team(g), b = await box(g);
  ok('creature left the team for the box', t.length === 5 && b.length === b0.length + 1 && b.at(-1) === t0[1], JSON.stringify([t.length, b.length]));
  await go('UP', 'UP', 'RIGHT'); ok('right goes from the team to the box', await sel() === 9, await sel()); await go('A'); await pick(dev, 'Pick up'); await sleep(300); t = await team(g); ok('pick up', t.length === 6 && t[5] === b0[0]);
  await go('A'); await pick(dev, 'Trade places with a teammate'); await sleep(350); await go('A'); await sleep(300); const t2 = await team(g), b2 = await box(g); ok('trade places', t2[0] === b0[1] && b2[0] === t[0], JSON.stringify([t2[0], b0[1], b2[0], t[0]]));
  await go('A'); await pick(dev, 'Move to another box'); await sleep(350); await go('A'); await sleep(300); ok('move to box 2', (await box(g, 1)).includes(t[0]));
  const n1 = (await box(g)).length; await go('A'); await pick(dev, 'Let it go'); await sleep(350); await go('A'); await sleep(300); ok('let go: the first answer keeps it', (await box(g)).length === n1);
  await go('A'); await pick(dev, 'Let it go'); await sleep(350); await go('DOWN', 'A'); await sleep(300); ok('let go', (await box(g)).length === n1 - 1);
  await go('RB'); const name = () => g.ev(() => document.querySelector('.st-name b').textContent); ok('next box', /2/.test(await name()), await name()); await go('LB'); ok('previous box', /1/.test(await name()), await name());
  await go('A'); await go('B'); ok('back closes the question only', !(await modal()) && (await top()) === 'qolc_storage'); await go('B'); ok('back leaves Storage', (await top()) !== 'qolc_storage');
};
const names = async ({ g, ok, pad, key, top, modal, pick }) => {
  await ready(g); const nick = () => g.ev(() => kilumen.scene.party[0].nickname), openName = async () => { await key('f'); await pick('key', 'Rename'); await sleep(350); };
  await g.ev(() => kilumen.ui.open('sys_party')); await sleep(400); await openName(); ok('name box opens', await g.ev(() => !!document.querySelector('.ne input'))); await g.shot(path.join(out, 'input_name.png'));
  await g.page.keyboard.type('Mfx Qe', { delay: 30 }); await sleep(100); ok('letters that are also menu keys are typed', (await g.ev(() => document.querySelector('.ne input')?.value)) === 'Mfx Qe', await g.ev(() => document.querySelector('.ne input')?.value));
  await key('Enter'); await sleep(300); ok('typed name is used', (await nick()) === 'Mfx Qe', await nick()); ok('Team is still open', (await top()) === 'team', await top());
  await openName(); await key('Escape'); await sleep(400); ok('Esc cancels the name only', !(await modal()) && (await top()) === 'team' && (await nick()) === 'Mfx Qe', await top());
  await openName(); for (let i = 0; i < 12; i++) await key('Backspace'); await pad('RIGHT', 'A', 'LEFT', 'A'); ok('pad letters', (await g.ev(() => document.querySelector('.ne input')?.value)) === 'Ba', await g.ev(() => document.querySelector('.ne input')?.value)); await pad('UP', 'RIGHT', 'RIGHT', 'RIGHT', 'A'); await sleep(300); ok('pad Done', (await nick()) === 'Ba', await nick());
};
const saves = async ({ g, ok, key, pick, modal }) => {
  await ready(g); await g.ev(() => { kilumen.scene.store.hold = false; kilumen.scene.saveNow(); }); /* hold: nothing is saved before a choice on the title */ await g.ev(() => kilumen.ui.open('saves')); await sleep(400); await key('f');
  const dl = g.page.waitForEvent('download', { timeout: 8000 }); ok('keep a copy', await pick('key', 'Keep a copy as a file'), await g.ev(() => JSON.stringify([document.querySelector('.ui-stage, #ui')?.innerText?.slice(0, 200), [...document.querySelectorAll('.ui-modal [data-m]')].map((e) => e.textContent), Object.keys(localStorage), kilumen.scene.store.lastError, kilumen.scene.saveLockReason()]))); const d = await dl, f = path.join(out, 'save_copy.json'); fs.mkdirSync(out, { recursive: true }); await d.saveAs(f);
  const o = JSON.parse(fs.readFileSync(f, 'utf8')); ok('the file is a V2 save', o.game === 'kilumen-v2' && !!o.save, d.suggestedFilename());
  const load = async (row, file) => { await g.ev((r) => { kilumen.ui.closeAll(); kilumen.ui.open('saves'); }, row); await sleep(350); for (let i = 0; i < row; i++) await key('ArrowDown'); await key('f'); const fc = g.page.waitForEvent('filechooser', { timeout: 8000 }); await pick('key', 'Load a copy into this slot'); await (await fc).setFiles(file); await sleep(500); };
  const junk = path.join(out, 'junk.json'); fs.writeFileSync(junk, '{"game":"kilumen","save":{}}'); await load(1, junk); ok('another file is refused', !(await modal())); fs.unlinkSync(junk);
  await load(1, f); ok('asks before using it', await modal()); const nav = g.page.waitForNavigation({ timeout: 15000 }); await pick('key', 'Use this save'); await nav; await g.page.waitForFunction(() => window.kilumen?.uiReady, null, { timeout: 60000 }); await sleep(600);
  const r = await g.ev(() => ({ n: kilumen.scene.party?.length, map: kilumen.scene.map?.name, slot: JSON.stringify({ ...localStorage }).includes('kilumenv2::') })); ok('the game restarts from the copy', r.n === 6 && r.map === 'brookhollow', JSON.stringify(r)); fs.unlinkSync(f);
};
const panels = async ({ g, ok, pad, key, top, reset }) => {
  await ready(g); await reset(); await sleep(200);
  await pad('MENU'); await sleep(350); ok('pad Menu opens the menu on foot', (await top()) === 'phone', await g.ev(() => { const s = kilumen.scene, u = kilumen.ui; return JSON.stringify({ top: u.top?.scr, pend: u._pendingOpen, dlg: s.dialog?.active, text: document.querySelector('.dlg, #dialog')?.innerText, busy: s.busy, can: u._canOpen(), prev: u._padPrev, n: window.__n, dt: performance.now() - u._padT }); })); await pad('MENU'); await sleep(300); ok('pad Menu closes it', !(await top()));
  await g.ev(() => kilumen.ui.open('pack')); await sleep(350); const tab = () => g.ev(() => document.querySelector('.ui-tabs .on, .ui-tabs [aria-selected=true], .ui-tabs .sel')?.textContent.trim()), a = await tab(); await pad('RB'); const b = await tab(); await key('q'); ok('RB / Q change the pocket', a !== b && (await tab()) === a, `${a} ${b}`); await reset();
  for (const dev of ['pad', 'key']) {
    const go = (k) => (dev === 'pad' ? pad(k) : key({ RIGHT: 'ArrowRight', DOWN: 'ArrowDown', B: 'Escape', A: 'f' }[k])), cur = () => g.ev(() => document.querySelector('.nav-sel')?.textContent.trim() || null), has = (s) => g.ev((s) => !!document.querySelector(s), s);
    await g.ev(() => { kilumen.sports.town.openEvent('fernwick'); }); await sleep(600); const c1 = await cur(); await go('RIGHT'); const c2 = await cur(); ok(`${dev}: town event cursor moves`, !!c1 && !!c2 && c1 !== c2, `${c1} ${c2}`);
    await go('A'); await sleep(200); ok(`${dev}: picks that creature`, await g.ev(() => document.querySelector('.mon.sel')?.classList.contains('nav-sel'))); await go('B'); await sleep(400); ok(`${dev}: back closes the event`, !(await has('#town-ev .box'))); ok(`${dev}: nothing else opened`, !(await top()), await top());
    await g.ev(() => { kilumen.sports.openVenue(); }); await sleep(600); ok(`${dev}: dash track has a cursor`, !!(await cur())); await go('A'); await sleep(400); ok(`${dev}: Practice opens the creature list`, await has('#sports-ov .mon')); for (let i = 0; i < 3 && (await has('#sports-ov .box')); i++) { await go('B'); await sleep(400); } ok(`${dev}: dash track closes`, !(await has('#sports-ov .box')));
    await g.ev(() => { kilumen.feeds.open(); }); await sleep(600); ok(`${dev}: feeding has a cursor`, !!(await g.ev(() => !!document.querySelector('#feeds-ov .nav-sel')))); await go('RIGHT'); await go('B'); await sleep(500); ok(`${dev}: feeding closes`, !(await has('#feeds-ov')));
    await g.ev(() => { kilumen.rail.openMenu(); }); await sleep(500); await go('DOWN'); await go('B'); await sleep(500); ok(`${dev}: rail list closes`, !(await has('#rail-ov'))); ok(`${dev}: the world takes over again`, !(await g.ev(() => kilumen.scene.dialog?.active || kilumen.scene.busy)) && !(await top()), await top());
    await reset();
  }
};
const battle = async ({ g, ok, pad, top }) => {
  await g.warp('route1', 30, 30); await sleep(500); for (let i = 0; i < 14; i++) { await g.page.keyboard.press('f'); await sleep(50); }
  await g.ev(async () => { const s = kilumen.scene; s.systems.bag.add('dominance_crystal', 5); const C = await import(new URL('src/systems/creature.js?v=v0.2.115-alpha', location.href).href); for (const c of s.party) c.hp = C.maxHp(c); const m = await import(new URL('src/rtb/index.js?v=v0.2.115-alpha', location.href).href); window.__fight = m.openRtBattle(kilumen.ui, s, { species: 'capling', level: 6 }); });
  await g.page.waitForSelector('.rtb-hud', { timeout: 15000 }); await sleep(1500); const open = () => g.ev(() => document.querySelector('.rtb-captab')?.hidden === false);
  for (let i = 0; i < 4 && !(await open()); i++) await pad('VIEW'); ok('View opens the crystals', await open()); await pad('B'); await sleep(400); ok('B closes them', !(await open()));
  await pad('MENU'); ok('a tap on Menu does not leave or open the menu', !(await top()) && await g.ev(() => !!document.querySelector('.rtb-hud')), await top());
  await g.ev(() => { __pad.buttons[9].pressed = true; }); await g.page.waitForFunction(() => !document.querySelector('.rtb-hud'), null, { timeout: 12000 }).catch(() => {}); await sleep(900); ok('holding Menu leaves', !(await g.ev(() => !!document.querySelector('.rtb-hud')))); ok('and does not open the menu', !(await top()), await top()); await g.ev(() => { __pad.buttons[9].pressed = false; });
};
const remap = async ({ g, ok, top }) => { // Options > Change keys, with real key presses
  const k = g.page.keyboard, row = (t) => g.ev((t) => { const l = [...document.querySelectorAll('.ky .ui-row')], e = l.find((x) => x.querySelector('.grow').textContent.startsWith(t)); return +e.dataset.i; }, t), caps = () => g.ev(() => [...document.querySelectorAll('.ky kbd')].map((e) => e.textContent));
  const set = async (t, key) => { await g.ev((i) => { kilumen.ui._select(i); }, await row(t)); await sleep(120); await k.press('Enter'); await sleep(250); const w = (await caps()).includes('Press a key'); await k.press(key); await sleep(250); return w; };
  await g.warp('brookhollow', 21, 20); const quiet = async () => { for (let i = 0, n = 0; i < 60 && n < 6; i++) { const on = await g.ev(() => !!(kilumen.scene.dialog?.active || kilumen.scene.busy)); n = on ? 0 : n + 1; if (on) await k.press('Enter'); await sleep(90); } }; await quiet(); await g.ev(() => kilumen.ui.open('options')); await sleep(400); await g.ev(() => kilumen.ui.open('keys')); await sleep(400);
  ok('waits for a key', await set('Talk', 'j')); ok('J is shown', (await caps())[4] === 'J', (await caps()).join(' ')); await set('Move up', 'i'); await set('Move down', 'k'); await set('Move left', 'e'); const c = await caps(); ok('a used key changes places', c[1] === 'E' && c[10] === 'A', c.join(' '));
  await g.ev(() => { kilumen.ui._select(5); }); await k.press('Enter'); await sleep(200); await k.press('Escape'); await sleep(300); ok('Esc cancels and stays on the screen', (await top()) === 'keys' && (await caps())[5] === 'Shift', (await caps())[5]); await g.shot(path.join(out, 'input_keys.png'));
  ok('hints follow', /J/.test(await g.ev(() => document.querySelector('.ui-hint').textContent))); await k.press('x'); await sleep(350); ok('Back works', (await top()) === 'options', await top()); await g.ev(() => kilumen.ui.closeAll()); await sleep(300); await quiet();
  const pos = () => g.ev(() => { const p = kilumen.scene.state(); return [p.x, p.y]; }), hold = async (key) => { const a = await pos(); await k.down(key); await sleep(700); await k.up(key); await sleep(350); const b = await pos(); return [b[0] - a[0], b[1] - a[1]]; };
  const [, up] = await hold('i'); ok('I walks up', up < 0, up); await g.warp('brookhollow', 21, 20); await quiet(); const [l] = await hold('e'); ok('E walks left', l < 0, l); const w = await hold('w'); ok('W does nothing now', !w[0] && !w[1], w); const s2 = await hold('k'); ok('K walks down', s2[1] > 0, s2);
  await k.press('m'); await sleep(500); ok('M opens the menu', (await top()) === 'phone', await top()); await k.press('j'); await sleep(450); ok('J chooses', (await top()) !== 'phone', await top()); await g.ev(() => kilumen.ui.closeAll());
  await g.page.reload(); await g.page.waitForFunction(() => window.kilumen?.uiReady, null, { timeout: 30000 }); await g.ev(() => { kilumen.ui.closeAll(); kilumen.ui.open('keys'); }); await sleep(400); ok('kept after a reload', (await caps())[4] === 'J'); await g.ev(() => kilumen.ui._select(15)); await k.press('Enter'); await sleep(300); ok('reset', (await caps())[4] === 'F' && (await caps())[0] === 'W', (await caps()).join(' '));
};
const title = async ({ g, ok, pad, top }) => { await sleep(500); ok('starts on the title', (await top()) === 'title', await top()); await pad('MENU'); await sleep(400); ok('pad Start shows the title menu', (await top()) === 'title' && await g.ev(() => !!document.querySelector('.ui-title-menu')), await top()); };
try { await Promise.all([session('storage pad', {}, storage('pad')), session('storage keys', {}, storage('key')), session('names', {}, names), session('saves', {}, saves), session('panels', {}, panels), session('battle', {}, battle), session('keys', {}, remap), session('title', { title: true }, title)]); } finally { await h.close(); }
console.log(`${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
