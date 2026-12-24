// Plays the core loop with one device at a time: node tools/qa_v2/loop.mjs [outDir] [key|pad|mouse]   (KV2_PW set).
// Part 1, a new game from the title: slot, difficulty, name, character, first battle, home to the bedroom.
// Part 2, a mid-game team: walk in tall grass, wild battle, weaken, hold up a crystal, team or Storage, heal counter, save, reload, Continue: same HP, energy and team.
// Every press is a real key, mouse click or gamepad button; scripts only set the mid-game team and jump between maps. The mouse session walks with the keyboard. About 80 seconds.
import path from 'node:path'; import { start, sleep } from './harness.mjs';
const out = path.resolve(process.argv[2] || 'shots/v2_ux'), only = process.argv[3], H = {}; let bad = 0, n = 0;
const PAD = { ok: 0, back: 1, menu: 9, up: 12, down: 13, left: 14, right: 15 }, KEY = { ok: 'f', back: 'x', menu: 'Escape', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const DX = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

async function rig(g, dev) {
  await g.ev(() => { const p = window.__pad = { index: 0, id: 'qa', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [p, null, null, null] }); });
  const frames = (k = 4) => g.ev((k) => new Promise((r) => { const go = () => (k-- > 0 ? requestAnimationFrame(go) : r()); go(); }), k);
  const hold = async (a, on) => { if (dev === 'pad') await g.ev(([i, on]) => { __pad.buttons[i].pressed = on; }, [PAD[a], on]); else await g.page.keyboard[on ? 'down' : 'up'](KEY[a]); };
  const press = async (a) => {
    if (dev === 'mouse' && a === 'ok') { await g.page.mouse.click(640, 700, { delay: 60 }); return frames(); } // the dialogue and message boxes sit at the bottom
    if (dev === 'mouse' && a === 'back') { await g.page.mouse.click(640, 400, { button: 'right' }); return frames(); }
    await hold(a, true); await frames(); await hold(a, false); await frames();
  };
  /** Put the cursor on the entry with this text and press it, the way a player would. */
  const choose = async (text, sel = '.ui-modal [data-m], #ui [data-i], [data-i]') => {
    const q = () => g.ev(([text, sel]) => { const live = [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility?.() && e.getClientRects().length), m = live.filter((e) => e.closest('.ui-modal')), L = m.length ? m : live, box = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
      const t = L.find((e) => e.textContent.replace(/\s+/g, ' ').trim().startsWith(text)), c = L.find((e) => e.classList.contains('sel') || e.classList.contains('nav-sel')); return { t: t && box(t), c: c && box(c), same: !!t && t === c, all: L.slice(0, 9).map((e) => e.textContent.trim().slice(0, 18)) }; }, [text, sel]);
    let s; for (let i = 0; i < 50 && !(s = await q()).t; i++) await sleep(100);
    if (!s.t) throw new Error(`"${text}" is not on screen: ${s.all}`);
    if (dev === 'mouse') { await sleep(250); s = await q(); await g.page.mouse.move(...s.t); await g.page.mouse.down(); await sleep(60); await g.page.mouse.up(); return frames(); }
    for (let i = 0; i < 40; i++) { if (s.same) { await press('ok'); return; } const dx = s.t[0] - (s.c?.[0] ?? s.t[0]), dy = s.t[1] - (s.c?.[1] ?? 0); await press(Math.abs(dy) > 12 ? (dy > 0 ? 'down' : 'up') : dx > 0 ? 'right' : 'left'); s = await q(); if (!s.t) { await sleep(150); s = await q(); } }
    throw new Error(`cursor never reached "${text}"`);
  };
  const until = async (f, a, what, ms = 15000) => { try { await g.page.waitForFunction(f, a, { timeout: ms, polling: 60 }); } catch { throw new Error('waited for: ' + what + ' ' + JSON.stringify(await g.state().catch(() => null))); } };
  const read = async (f, a, what, ms = 40000) => { const t = Date.now(); while (!(await g.ev(f, a))) { if (Date.now() - t > ms) throw new Error('read on, but never: ' + what); if (await g.ev(() => !!(kilumen.scene.dialog?.active || document.querySelector('.open2-feed')))) await press('ok'); await sleep(90); } };
  /** Walk square by square to the first square that passes `goal` (page code of x, y, map). */
  const walk = async (goal, stop, ms = 45000) => {
    const t = Date.now(); let held = null; const let_go = async () => { if (held) { await hold(held, false); held = null; } };
    try { for (;;) {
      if (Date.now() - t > ms) throw new Error('walk took too long ' + JSON.stringify(await g.state())); if (await g.ev(stop)) return true;
      const d = await g.ev(({ goal, DX }) => { const s = kilumen.scene, m = s.map, p = s.player, ok = new Function('x', 'y', 'm', 'return ' + goal), W = m.json?.width ?? m.w ?? 100, H = m.json?.height ?? m.h ?? 100; if (ok(p.x, p.y, m)) return 'there'; const seen = new Map([[p.x + ',' + p.y, null]]), Q = [[p.x, p.y]];
        while (Q.length) { const [x, y] = Q.shift(); for (const [d, [a, b]] of Object.entries(DX)) { const X = x + a, Y = y + b, k = X + ',' + Y; if (seen.has(k) || X < 0 || Y < 0 || X >= W || Y >= H || m.code(X, Y) !== 0 || m.npcAt?.(X, Y)) continue; const first = seen.get(x + ',' + y) || d; seen.set(k, first); if (ok(X, Y, m)) return first; Q.push([X, Y]); } } return null; }, { goal, DX });
      if (d === 'there') return false; if (!d) throw new Error('no way to ' + goal + ' ' + JSON.stringify(await g.state()));
      if (d !== held) { await let_go(); await hold(d, true); held = d; } await frames(2);
    } } finally { await let_go(); }
  };
  return { press, choose, until, read, walk, hold, frames };
}

const session = async (dev, part, body, opts) => {
  const g = await H[dev].open(1280, 800, opts), ok = (what, v, more = '') => { n++; if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', `${dev} ${part}: ${what}`, v ? '' : more); };
  try { await body(g, await rig(g, dev), ok, dev); } catch (e) { ok('ran to the end', false, e.message.slice(0, 400)); await g.page.screenshot({ path: path.join(out, `loop_fail_${dev}_${part}.png`) }).catch(() => {}); }
  ok('no page errors', !g.errors.length, g.errors.slice(0, 3).join(' | ')); await Promise.race([g.ctx.close(), sleep(4000)]); // a crashed tab never answers
};

const opening = async (g, r, ok, dev) => {
  await sleep(700); await r.press('ok'); await r.choose('New Game'); await r.choose('Slot 1'); await r.choose('Normal');
  await r.until(() => document.querySelector('.open2-id')?.dataset.step === 'name', null, 'the name screen'); await sleep(400); ok('title, slot and difficulty', true); await g.shot(path.join(out, `loop_name_${dev}.png`));
  const K = '.open2-id button'; if (dev === 'key') { await g.page.keyboard.type('Mfx', { delay: 40 }); await g.page.keyboard.press('Enter'); } else { for (const c of ['M', 'f', 'z', 'Delete', 'x']) await r.choose(c, K); await r.choose('OK', K); }
  await r.until(() => document.querySelector('.open2-id')?.dataset.step === 'model', null, 'the character screen'); await sleep(400); await g.shot(path.join(out, `loop_model_${dev}.png`)); await r.choose('Female', K);
  await r.until(() => !document.querySelector('.open2-id') && kilumen.scene.map?.name === 'route1', null, 'the first scene'); const who = await g.ev(() => [kilumen.scene.seen['open2:name'], kilumen.scene.seen['open2:model']]); ok('name and character', who[0] === 'Mfx' && who[1] === 'female', who.join());
  await r.read(() => kilumen.scene.log.some((l) => l.step === 'wake_grass'), null, 'awake in the grass');
  await r.walk('!m.encounter(x,y)', () => !!document.querySelector('.open2-feed')); await r.until(() => !!document.querySelector('.open2-feed'), null, 'the first battle'); await sleep(700); await g.shot(path.join(out, `loop_feed_${dev}.png`));
  await r.read(() => kilumen.scene.log.some((l) => l.step === 'fed') && !kilumen.scene.busy, null, 'the creature is fed'); ok('first battle', true);
  const goal = await g.ev(() => { const m = kilumen.scene.map, e = m.exits.find((e) => e.to === 'brookhollow'); return `y===${m.json.height - 1}&&x>=${e.start}&&x<=${e.end}`; });
  await r.walk(goal, () => kilumen.scene.map.name !== 'route1' || !!kilumen.scene.fade);
  if (await g.ev(() => kilumen.scene.map.name === 'route1')) { await r.hold('down', true); await r.until(() => kilumen.scene.map.name !== 'route1' || kilumen.scene.fade, null, 'the way home'); await r.hold('down', false); }
  await r.read(() => kilumen.scene.log.some((l) => l.step === 'wake_room') && !kilumen.scene.dialog?.active, null, 'awake in the bedroom'); ok('home and awake in the bedroom', (await g.state()).map === 'house_2f');
  const p0 = await g.state(); await r.walk(`Math.abs(x-${p0.x})+Math.abs(y-${p0.y})>=2`, () => false); ok('walks in the bedroom', true);
};

const loop = async (g, r, ok, dev) => {
  const snap = () => g.ev(() => kilumen.scene.party.map((c) => [c.uid, c.species, c.level, c.hp, JSON.stringify(c.energy), JSON.stringify(c.skills)].join(' '))), total = () => g.ev(() => kilumen.scene.party.length + kilumen.scene.systems.archive.size);
  await g.page.waitForFunction(() => kilumen.qolc && kilumen.scene.systems && kilumen.ui.wild, null, { timeout: 20000 });
  await g.ev(async () => { const s = kilumen.scene, { createCreature: C } = await import(new URL('src/systems/creature.js?v=v0.2.115-alpha', location.href).href), o = { how: 'wild', map: 'route1' }; s.store.hold = false; /* saving starts with the first title choice, which this session skips */ s.party.splice(0, 9, C({ species: 'nibbin', level: 7, origin: o }), C({ species: 'capling', level: 8, origin: o })); s.systems.bag.add('dominance_crystal', 40); s.systems.wallet.add(5000); const f = await import(new URL('src/rtb/flag.js?v=v0.2.115-alpha', location.href).href); f.setRtbMode(s, 'turn'); });
  await g.warp('route1', 30, 30); await r.read(() => !kilumen.scene.dialog?.active && !kilumen.scene.busy, null, 'free to walk');
  const n0 = await total(), battle = () => kilumen.ui.top?.scr === 'battle';
  let caught = false, fights = 0; const t0 = Date.now();
  for (; fights < 4 && !caught; fights++) {
    let to = 0; while (!(await g.ev(battle)) && Date.now() - t0 < 60000) { await r.walk(`m.encounter(x,y)&&(x+y)%2===${to ^= 1}`, battle); } if (!fights) { ok('walking in tall grass starts a wild battle', await g.ev(battle)); await sleep(400); }
    for (let turn = 0; turn < 26 && (await g.ev(battle)); turn++) {
      // read messages until there is something to choose
      for (let i = 0; i < 120 && (await g.ev(battle)); i++) { if (await g.ev(() => { const e = document.querySelector('.b-cmd[data-i]'); return !!e && e.checkVisibility() && [...document.querySelectorAll('.b-cmd')].some((x) => /Skills|Retreat/.test(x.textContent)); })) break; await r.press('ok'); await sleep(110); }
      if (!(await g.ev(battle))) break; await sleep(200);
      // weaken it first: a crystal held up at full HP works about 2% of the time (src/battle/capture.js)
      if ((await g.ev(() => parseFloat(document.querySelector('#p2-hp i')?.style.width) || 100)) > 55 && turn < 6) { await r.choose('Skills'); await sleep(150); await r.choose('Horn Nudge', '.b-cmd'); continue; }
      await r.choose('Pack'); await sleep(250); await r.choose('Dominance Crystal'); await sleep(300); if (await g.ev(() => !!document.querySelector('.ui-modal [data-m]'))) await r.press('ok');
    }
    await r.read(() => !kilumen.ui.top && !kilumen.scene.busy && !kilumen.scene.dialog?.active, null, 'the battle is over'); caught = (await total()) > n0;
  }
  ok('a skill, then a crystal: the creature joins', caught, `${fights} battles`);
  // hurt and tired, then the heal counter
  const heal = await g.ev(() => { const s = kilumen.scene; for (const c of s.party) { c.hp = Math.max(1, Math.floor(c.hp / 2)); if (Array.isArray(c.energy)) c.energy = c.energy.map((e) => Math.max(0, e - 3)); } return s.loadMap('brookhollow').then((m) => [...(m.json.warps || []), ...(m.json.doors || []), ...(m.json.exits || [])].map((w) => w.to?.map || w.to).find((t) => /heal/.test(t))); });
  const spot = await g.ev(async (id) => { const m = await kilumen.scene.loadMap(id), c = (m.json.npcs || []).find((n) => /carer|healer|heal/.test(n.id + (n.role || ''))); return c && { x: c.x, y: c.y }; }, heal); if (!spot) throw new Error('no carer on ' + heal);
  await g.ev(([id, p]) => { const s = kilumen.scene; s.startWarp({ map: id, x: p.x, y: p.y + 4, facing: 'up' }, 'door'); }, [heal, spot]); await r.until((id) => kilumen.scene.map?.name === id && !kilumen.scene.fade, heal, 'the heal centre'); await sleep(300);
  await r.walk(`x===${spot.x}&&y>${spot.y}&&y<=${spot.y + 2}`, () => false); await r.hold('up', true); await sleep(250); await r.hold('up', false); await sleep(200);
  const full = () => g.ev(async () => { const C = await import(new URL('src/systems/creature.js?v=v0.2.115-alpha', location.href).href); return kilumen.scene.party.every((c) => c.hp === C.maxHp(c)); });
  if (dev === 'mouse') await g.page.keyboard.press('f'); else await r.press('ok'); // talking is a walking action
  for (let i = 0; i < 90 && !(await full()); i++) { if (await g.ev(() => kilumen.ui.top?.scr === 'sys_heal')) { await r.choose('Rest my team').catch(() => {}); await sleep(300); } else await r.press('ok'); await sleep(110); }
  ok('the heal counter heals the team', await full(), JSON.stringify(await g.ev(() => [kilumen.ui.top?.scr, kilumen.scene.dialog?.active])));
  for (let i = 0; i < 60 && (await g.ev(() => !!(kilumen.ui.top || kilumen.scene.busy || kilumen.scene.dialog?.active))); i++) { await r.press(await g.ev(() => !!kilumen.ui.top && !kilumen.ui.modal) ? 'back' : 'ok'); await sleep(140); }
  // a wounded team must come back from the save as it was
  await g.ev(() => { const c = kilumen.scene.party[1]; c.hp = 7; c.energy = [3, 2, 1, 0].slice(0, c.skills.length); kilumen.scene._dirty = true; }); const before = await snap();
  if (dev === 'mouse') await g.page.mouse.click(...(await g.ev(() => { const b = kilumen.ui.menuBtn.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }))); else await r.press('menu'); await sleep(400);
  await r.choose('Team'); await sleep(350); await r.choose('Capling'); await r.choose('Summary'); await sleep(500);
  const page = await g.ev(() => document.querySelector('.ui-stage, #ui')?.innerText || document.body.innerText), c1 = await g.ev(async () => { const C = await import(new URL('src/systems/creature.js?v=v0.2.115-alpha', location.href).href), c = kilumen.scene.party[1]; return { lv: c.level, hp: `${c.hp}/${C.maxHp(c)}`, n: c.skills.length }; }); ok('Summary shows the creature as it is', page.includes(`Lv.${c1.lv}`) && page.includes(c1.hp) && !page.includes('????'), JSON.stringify([c1, page.slice(0, 200)])); await g.shot(path.join(out, `loop_summary_${dev}.png`));
  await r.press('back'); await sleep(300); await r.press('back'); await sleep(350); await r.choose("File today's report"); await sleep(300); await r.choose('File it'); await sleep(1500);
  await g.page.close(); g.page = await g.ctx.newPage(); g.ev = (f, a) => g.page.evaluate(f, a); g.page.on('pageerror', (e) => g.errors.push(e.message)); // the game is closed and opened again
  await g.page.goto(`${g.base}/kilumen-v2/?sw=0&enc=0&cv=0`); await g.page.waitForFunction(() => window.kilumen?.uiReady, null, { timeout: 60000 }); await sleep(900);
  const r2 = await rig(g, dev); ok('the title opens after a reload', await g.ev(() => kilumen.ui.top?.scr === 'title')); await r2.press('ok'); await r2.choose('Continue'); await sleep(900);
  const after = await snap(); ok('same team, HP, energy and skills after Continue', JSON.stringify(after) === JSON.stringify(before), before.join(' / ') + ' => ' + after.join(' / ')); ok('back on the same map', (await g.ev(() => kilumen.scene.map?.name)) === heal);
};
const limit = setTimeout(() => { console.log('FAIL stopped after 150 s'); process.exit(1); }, 150000);
// a browser for each device, so they do not share one GPU and audio process.
await Promise.all(['key', 'pad', 'mouse'].filter((d) => !only || only === d).map(async (d) => { H[d] = await start(); try { await Promise.all([session(d, 'opening', opening, { title: true }), session(d, 'loop', loop, { enc: true, query: 'encrate=0.5' })]); } finally { await Promise.race([H[d].close(), sleep(4000)]); } }));
clearTimeout(limit); console.log(`${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
