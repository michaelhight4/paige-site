// Movement and dialogue feel probe: node tools/qa_v2/feel.mjs   (KV2_PW set, see harness.mjs). Prints one PASS / FAIL line per rule.
import { start, sleep } from './harness.mjs';
const h = await start(), g = await h.open(1280, 800), k = g.page.keyboard; let bad = 0;
const say = (ok, name, info = '') => { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', name, info); };
try {
  await g.warp('brookhollow', 21, 20);
  // an open strip: 9 free squares in a row with a free row under it, and a wall right after a free square
  const spot = await g.ev(() => { const s = kilumen.scene, m = s.map, free = (x, y) => m.isWalkable(x, y) && m.code(x, y) === 0 && !s.npcs.list.some((n) => Math.abs(n.x - x) < 3 && Math.abs(n.y - y) < 3);
    let run = null, wall = null; for (let y = 4; y < m.height - 4; y++) for (let x = 4; x < m.width - 14; x++) { if (!run && Array.from({ length: 11 }, (_, i) => free(x + i, y) && free(x + i, y + 1)).every(Boolean)) run = { x, y };
      if (!wall && free(x, y) && free(x - 1, y) && !m.isWalkable(x + 1, y)) wall = { x, y }; } return { run, wall }; });
  const rec = async (fn) => { await g.ev(() => { const s = kilumen.scene, r = window.__rec = []; window.__on = true; const f = (t) => { const p = s.player.pixel(s.lerp || 0); r.push([t, p.px, p.py, s.player.state]); if (window.__on) requestAnimationFrame(f); }; requestAnimationFrame(f); }); await fn(); return g.ev(() => { window.__on = false; return window.__rec; }); };
  const longestStop = (r) => { let a = r.findIndex((q, i) => i && (q[1] !== r[i - 1][1] || q[2] !== r[i - 1][2])), b = r.length - 1; while (b > a && r[b][1] === r[b - 1][1] && r[b][2] === r[b - 1][2]) b--; let m = 0, t0 = r[a][0]; for (let i = a; i <= b; i++) if (r[i][1] !== r[i - 1][1] || r[i][2] !== r[i - 1][2]) { m = Math.max(m, r[i][0] - t0); t0 = r[i][0]; } return Math.round(m); };
  // Key presses come from outside the page, so a busy PC can stretch them: the page times each real hold, and a run whose hold was off (or that
  // lost a frame outside the game: a gap with no long task in it) is taken again, up to 4 times. A slow game still fails: its gaps are long tasks.
  await g.ev(() => { window.__held = 0; window.__lt = []; let t = 0; addEventListener('keydown', (e) => { if (!e.repeat) t = e.timeStamp; }, true); addEventListener('keyup', (e) => { window.__held = e.timeStamp - t; }, true);
    new PerformanceObserver((l) => window.__lt.push(...l.getEntries().map((e) => [e.startTime, e.startTime + e.duration]))).observe({ entryTypes: ['longtask'] }); });
  const outside = async (r) => { const lt = await g.ev(() => window.__lt); return r.some((q, i) => i && q[0] - r[i - 1][0] > 70 && !lt.some(([a, b]) => b > r[i - 1][0] && a < q[0])); };
  const steady = async (fn) => { let r; for (let i = 0; i < 4; i++) { r = await fn(); if (!(await outside(r))) break; console.log('again (the PC lost a frame)'); } return r; };
  // the first key press opens the audio device, once, on the title in a real game (log item 28)
  await k.press('Shift'); await sleep(900);
  for (const mode of ['walk', 'walk', 'run']) {
    const r = await steady(async () => { await g.warp('brookhollow', spot.run.x, spot.run.y, 'right'); return rec(async () => { if (mode === 'run') await k.down('Shift'); await k.down('ArrowRight'); await sleep(900); await k.up('ArrowRight'); if (mode === 'run') await k.up('Shift'); await sleep(350); }); });
    const s = longestStop(r), tiles = r.at(-1)[1] / 64 - spot.run.x, lag = Math.round(Math.max(...r.slice(1).map((q, i) => q[0] - r[i][0]))); say(s <= 70, `${mode}: no hitch from a standing start`, `longest still gap ${s} ms, longest frame ${lag} ms, ${tiles} squares`); say(Number.isInteger(tiles), `${mode}: stops on a square`);
  }
  const c = await steady(async () => { await g.warp('brookhollow', spot.run.x, spot.run.y, 'right'); return rec(async () => { await k.down('Shift'); await k.down('ArrowRight'); await sleep(420); await k.down('ArrowDown'); await sleep(120); await k.up('ArrowDown'); await sleep(260); await k.up('ArrowRight'); await k.up('Shift'); await sleep(300); }); });
  say(longestStop(c) <= 70, 'run: corner at full speed', `longest still gap ${longestStop(c)} ms`);
  for (const ms of [40, 90, 140]) for (let i = 0; i < 4; i++) { await g.warp('brookhollow', spot.run.x, spot.run.y, 'right'); const x0 = (await g.state()).x; await k.down('ArrowRight'); await sleep(ms); await k.up('ArrowRight'); await sleep(400); const held = await g.ev(() => Math.round(window.__held)); if (held > ms + 40 && i < 3) { console.log(`again (held ${held} ms, not ${ms})`); continue; }
    say((await g.state()).x - x0 === 1, `${ms} ms press = one square`, `moved ${(await g.state()).x - x0}, held ${held} ms`); break; }
  await g.warp('brookhollow', spot.run.x, spot.run.y, 'down'); { const a = await g.state(); await k.down('ArrowRight'); await sleep(50); await k.up('ArrowRight'); await sleep(300); const b = await g.state(); say(b.x === a.x && b.facing === 'right', 'quick tap turns in place'); }
  const w = await steady(async () => { await g.warp('brookhollow', spot.wall.x, spot.wall.y, 'right'); return rec(async () => { await k.down('ArrowRight'); await sleep(300); await g.ev(() => { window.__t = performance.now(); }); await k.up('ArrowRight'); await k.down('ArrowLeft'); await sleep(300); await k.up('ArrowLeft'); await sleep(250); }); });
  const t0 = await g.ev(() => window.__t), mv = w.find((q) => q[1] !== w[0][1]); say(mv && mv[0] - t0 < 150, 'turning away from a wall starts at once', mv ? `${Math.round(mv[0] - t0)} ms` : 'never moved');
  // dialogue: first press completes the line, second turns the page; a click does the same
  await g.ev(() => { kilumen.scene.dialog.say(['This is a long first line that is still being typed out when the key is pressed.', 'Second page.', 'Third page.'], { name: 'Test' }); });
  await sleep(200); const txt = () => g.ev(() => { const d = kilumen.scene.dialog; return { i: d.cur?.i, done: d.box.classList.contains('rv-done') }; });
  await k.press('f'); await sleep(80); let s = await txt(); say(s.i === 0 && s.done, 'action finishes the line first', JSON.stringify(s));
  await k.press('f'); await sleep(80); s = await txt(); say(s.i === 1, 'action again turns the page', JSON.stringify(s));
  const bx = await g.ev(() => { const r = kilumen.scene.dialog.box.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await sleep(500); await g.page.mouse.click(...bx); await sleep(80); s = await txt(); say(s.i === 2, 'a click on the box turns the page', JSON.stringify(s));
  await sleep(500); await k.press('f'); await sleep(80); say(!(await g.ev(() => kilumen.scene.dialog.active)), 'last page closes');
  if (g.errors.length) { bad++; console.log('console errors', g.errors.slice(0, 5)); }
} finally { await h.close(); }
process.exit(bad ? 1 : 0);
