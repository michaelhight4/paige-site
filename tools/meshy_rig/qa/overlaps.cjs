// node overlaps.cjs <port> [outdir] [WxHxOpponents,...] [case] : pop-up texts and emote bubbles that meet, in the 2D and the table view (3D), on running bots matches.
// 1. A bubble on every opponent: none on the top bar, a button, a name, the hand or another bubble; 3D: none on an opponent or their cards.
// 2. Win text (with the round-end panel, as in the game), knock-out text and storm text while those bubbles are open: not on a bubble, name, button, score or the hand.
//    win-you: the same when you win: the panel then has a line more, with your bonus points.
// 3. "YOUR TURN" while you have to pick a player: not on the prompt, a name, a button or the hand (it may be left out).
// 4. late-...: the same texts, but the bubbles open while the text is already there. They make way and, in the 2D view, cover no card count and not the colour in play
//    (seats closed up into small cards by a round-end panel are left out: a bubble lies on its own card there, see layoutBubbles). A bubble without any
//    free place may wait until the text is gone (printed as a note), but then it has to show up.
<<<<<<< HEAD
// 5. Skip signs ("SKIP EVERYONE!" with the first one) on every opponent, with those bubbles open and (skip-alone) without: not on a bubble, not on each other. "SKIP EVERYONE!" also not on a sign, a name, a button or the hand, and it has to be shown.
// 6. Table view: no bubble on the piles while everybody emotes, looked at in every frame for a second (844x390 and 568x320 with 9 opponents are the narrow ones).
// 7. 2D, shake-reveal: a reveal of 14 cards opens while a storm shakes the table and bubbles are already open. In every frame: no bubble on a name, on another bubble or under the reveal.
// 8. replace: everybody emotes, and the words in the open bubbles are replaced by longer and shorter ones all the time. In every frame that was drawn: the same as in 1.
// Bubbles, prompt and texts are the game's own markup, put into the match by the test. Panels, reveals and long names are the business of dock.cjs.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out, sizes = '1920x1080x5,1366x768x6,1024x768x5,844x390x4,390x844x4,360x640x3,320x568x4,568x320x3,430x932x9,568x320x5,568x320x6,667x375x4,844x390x9,568x320x7,568x320x8,568x320x9', only] = process.argv; if (out) fs.mkdirSync(out, { recursive: true });
=======
// 5. Skip signs ("SKIP EVERYONE!" with the first one) on every opponent, with those bubbles open and (skip-alone) without: not on a bubble, not on each other. "SKIP EVERYONE!" also not on a sign, a name, a button or the hand, and it has to be shown.
// Bubbles, prompt and texts are the game's own markup, put into the match by the test. Panels, reveals and long names are the business of dock.cjs.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out, sizes = '1920x1080x5,1366x768x6,1024x768x5,844x390x4,390x844x4,360x640x3,320x568x4,568x320x3,430x932x9,568x320x5,568x320x6,667x375x4,568x320x7,568x320x8,568x320x9'] = process.argv; if (out) fs.mkdirSync(out, { recursive: true });
>>>>>>> 2bbfd8b7d
const S = sizes.split(',').map(s => s.split('x').map(Number));
(async () => {
  let bad = 0;
  const run = async ([W, H, n]) => {
    const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), errs = [], fails = [], notes = []; let cases = 0;
    try {
      const mob = Math.min(W, H) < 600, c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: mob, isMobile: mob }), p = await c.newPage(); p.setDefaultTimeout(20000);
      p.on('console', m => (m.type() === 'error' || /heapstorm-3d|THREE|WebGL/i.test(m.text())) && errs.push(m.text())); p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('response', r => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
      await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
      for (let k = 0; ; k++) try {   // the game ignores a press longer than 450 ms, which happens on a busy PC: start again
        await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.waitForTimeout(1200); await p.locator('button', { hasText: /Play vs Bots/i }).first().click(); await p.locator('.panel.home input').first().fill('Tester', { timeout: 5000 });
        await p.locator('.panel.home button', { hasText: new RegExp('^' + n + '$') }).first().click(); await p.locator('button', { hasText: /Start match/i }).click(); await p.waitForSelector('.app.game .hand .hcard', { timeout: 6000 }); break;
      } catch (e) { if (k > 6) throw e; }
      await p.waitForTimeout(2500);
      await p.evaluate(() => {
        const three = () => document.documentElement.classList.contains('hs3d-on'), g = () => document.querySelector('.app.game'), V = [['e', '😂'], ['q', 'NO WAY'], ['e', '🔥'], ['q', 'PAYBACK']];
        const add = (cls, html, to) => { const d = document.createElement('div'); d.className = 'qa-ov ' + cls; d.innerHTML = html; to.append(d); return d; };
        const still = document.createElement('style'); still.textContent = '.qa-ov .ctext, .qa-ov .burst { animation: none !important }'; document.head.append(still);   // measured without the zoom at the start
        window.QO = {
          bubbles(on) { clearInterval(window.__t); document.querySelectorAll('.qa-bub').forEach(e => e.remove()); if (!on) return; const B = window.Heapstorm3DBridge;
            if (three()) { const go = () => B.readState().players.slice(1).forEach((q, i) => B.showEmote(q.id, ...(V[i % 4][0] === 'q' ? ['quip', V[i % 4][1]] : ['emoji', V[i % 4][1]]))); go(); window.__t = setInterval(go, 1500); }
            else document.querySelectorAll('.seat.opp').forEach((s, i) => { const d = document.createElement('div'); d.className = 'qa-bub emote-bubble b-' + (V[i % 4][0] === 'q' ? 'quip' : 'emoji'); d.style.animation = 'none'; d.innerHTML = '<span>' + V[i % 4][1] + '</span>'; s.append(d); }); },
          end: you => add('endpanel panel', `<h3>${you ? 'Tester' : 'Bot Thunder'} wins the round!</h3>` + ['Tester', ...[...document.querySelectorAll('.seat.opp .oname')].map(e => e.textContent)].map((x, i) => `<div class="score-row"><span>🤖 ${x}</span><span class="score-meta">${i * 77} / 1,000 pts · 1 rounds · 0 games</span></div>`).join('') + (you ? '<p class="reward">+25 ⚡ Storm Points!</p>' : '') + '<div class="endbtns"><button class="big">Next Hand</button><button>🛍 Store</button><button>Main menu</button></div>', document.querySelector('.arena')),
          'win-you': () => { QO.end(1); return add('celebrate fx-win', '<div class="burst">🏆</div><div class="ctext">Tester wins the round! (+25 ⚡ Storm Points!)</div>', g()); },
          win: () => { QO.end(); return add('celebrate fx-win', '<div class="burst">🏆</div><div class="ctext">Bot Thunder wins the round! (+25 ⚡ Storm Points!)</div>', g()); }, ko: () => add('celebrate fx-ko', '<div class="burst">💥</div><div class="ctext">Bot Thunder is KNOCKED OUT!</div>', g()),
          storm: () => add('fx-banner callb', '⛈ Bot Thunder calls STORM!', document.querySelector('.fxlayer')).style.visibility = 'hidden',
          turn() { add('swap-pick-prompt', '<div class="spp-title">⇄ 7 PLAYED — PICK A PLAYER TO SWAP</div><div class="spp-btns"><button class="spp-pick">⇄ Pick Bot Bolt (7)</button><button class="spp-pick">⇄ Pick Bot Gale (7)</button></div>', document.querySelector('.arena')); document.querySelectorAll('.your-turn-pop').forEach(e => e.remove()); add('your-turn-pop', '<span class="ytp-dot"></span><span class="ytp-text">YOUR TURN</span>', g()).style.animation = 'none'; },
          skip: () => document.querySelectorAll('.seat.opp').forEach((s, i) => { const r = s.getBoundingClientRect(), d = add('fx-skip', '<svg viewBox="0 0 100 100" width="84" height="84"><circle cx="50" cy="50" r="38" fill="none" stroke="#ff4d4d" stroke-width="11"/><line x1="23" y1="77" x2="77" y2="23" stroke="#ff4d4d" stroke-width="11"/></svg>' + (i ? '' : '<div class="fx-banner skipall">SKIP EVERYONE!</div>'), document.querySelector('.fxlayer')); d.style.cssText = `animation:none;left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px`; }),
          reveal() { const svg = document.querySelector('.hand .hcard .card').outerHTML, d = add('roulette-overlay', '<div class="roulette-strip"><div class="roulette-head"><div class="roulette-title"><span class="roulette-who">Bot Thunder</span><span class="roulette-verb">flipped for</span><span class="roulette-color-pill" style="background:#e53935;color:#fff">Red</span></div><div class="roulette-meta"><span class="roulette-count">14 / 14</span><button class="roulette-btn done">Continue</button></div></div><div class="roulette-cards">' + ('<div class="roulette-card-slot">' + svg + '</div>').repeat(14) + '</div></div>', g()); return d; },
          clear: () => document.querySelectorAll('.qa-ov').forEach(e => e.remove()),
          // what is on the screen now, and which of the things in `what` lie on something
          look(what, late) { const R = q => [...document.querySelectorAll(q)].filter(e => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[data-hs-wait]'); }).map(e => ({ r: e.getBoundingClientRect(), t: (e.textContent || e.className).trim().slice(0, 18) })).filter(q => q.r.width && q.r.height), T = three(), v = window.Heapstorm3DBridge.view;
            const hit = (a, b) => a.left + 2 < b.right && b.left + 2 < a.right && a.top + 2 < b.bottom && b.top + 2 < a.bottom, bub = R(T ? '.hs3d-emote' : '.seat.opp .emote-bubble'), hand = T ? (() => { const a = v.freeArea().hand, h = document.querySelector('.hs3d-host').getBoundingClientRect(); return { left: a.left + h.left, right: a.right + h.left, top: a.top + h.top, bottom: innerHeight }; })() : document.querySelector('.bottomseat .hand').getBoundingClientRect();
            const fixed = [...R(T ? '.hs3d-badge' : '.seat.opp .nameplate').map(q => ['name', q]), ...R('.endbtns button, .score-row, .quickacts > *, .hs3d-toggle, .hs3d-mycount, #hs-my-count.show').map(q => ['button', q]), ...R('.hud').map(q => ['top bar', q]), ['hand', { r: hand, t: '' }]], f = [];
            const test = (name, list, more) => { if (!list.length) f.push(name + ' not shown'); list.forEach((a, i) => { for (const [k, q] of [...fixed, ...more]) if (hit(a.r, q.r)) f.push(`${name} "${a.t}" on ${k} "${q.t}"`); if (a.r.left < -1 || a.r.right > innerWidth + 1) f.push(name + ' off the screen'); if (name === 'bubble') list.slice(i + 1).forEach(z => hit(a.r, z.r) && f.push(`bubble "${a.t}" on bubble "${z.t}"`)); }); };
            const B = bub.map(q => ['bubble', q]);
            if (what === 'bubbles') { const o = T && document.querySelector('.hs3d-host').getBoundingClientRect(); test('bubble', bub, T ? v.seatBoxes().map(b => ['opponent', { t: '', r: { left: b.left + o.left + 3, right: b.right + o.left - 3, top: b.top + o.top + 3, bottom: b.bottom + o.top - 3 } }]) : []); }
            if (/^win|^ko/.test(what)) { test('text', R('.qa-ov.celebrate .ctext'), B); } if (late && !T && !document.querySelector('.seat[data-hs-dock]')) { for (const a of R('.seat.opp .emote-bubble[style*=translate]')) for (const q of R('.seat.opp .ocount, .activecol')) if (hit(a.r, q.r)) f.push(`bubble "${a.t}" on the count or colour "${q.t}"`); }
            if (what === 'skip') { const L = R('.qa-ov.fx-skip'), n = document.querySelectorAll('.seat.opp').length; if (L.length !== n) f.push('skip signs not shown'); if (!R('.qa-ov .skipall').length) f.push('SKIP EVERYONE! not shown'); L.forEach((a, i) => L.slice(i + 1).forEach(z => { const c = a.r.width * 5 / 84, d = z.r.width * 5 / 84; if (hit({ left: a.r.left + c, right: a.r.right - c, top: a.r.top + c, bottom: a.r.bottom - c }, { left: z.r.left + d, right: z.r.right - d, top: z.r.top + d, bottom: z.r.bottom - d })) f.push('skip sign on skip sign'); })); for (const a of [...L.map(({ r }) => { const c = r.width * 5 / 84; return { t: 'sign', r: { left: r.left + c, right: r.right - c, top: r.top + c, bottom: r.bottom - c } }; }), ...R('.qa-ov .skipall')]) { for (const q of bub) if (hit(a.r, q.r)) f.push(`skip "${a.t}" on bubble "${q.t}"`); if (a.r.left < -1 || a.r.right > innerWidth + 1) f.push(`skip "${a.t}" off the screen`); } for (const a of R('.qa-ov .skipall')) for (const [k, q] of [...fixed, ...L.map(({ r }) => { const c = r.width * 5 / 84; return ['a sign', { t: '', r: { left: r.left + c, right: r.right - c, top: r.top + c, bottom: r.bottom - c } }]; })]) if (hit(a.r, q.r)) f.push(`skip "${a.t}" on ${k} "${q.t}"`); }
            if (what === 'storm') { const e = document.querySelector('#hs-storm-vfx.on .hsv-banner'); if (!e) f.push('storm text not shown'); else { const w = e.offsetWidth, h = e.offsetHeight, s = +e.style.scale || 1, x = e.offsetLeft + (w - w * s) / 2, y = e.offsetTop + (h - h * s) / 2; test('storm text', [{ t: '', r: { left: x - w * s / 2, right: x + w * s / 2, top: y - h * s / 2, bottom: y + h * s / 2 } }], B); } }
            if (what === 'turn') { const t = R('.your-turn-pop'); if (t.length) test('YOUR TURN', t, R('.swap-pick-prompt, .pick-btn').map(q => ['prompt', q])); }
            return f; },
          // looks in the page itself: a text lasts only about 2.5 seconds
          async late(what) { const nap = ms => new Promise(ok => setTimeout(ok, ms)); QO[what](); await nap(what === 'storm' ? 700 : 400); QO.bubbles(1); await nap(300); for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); const f = QO.look(what, 1), n = document.querySelectorAll('[data-hs-wait]').length;
            if (!document.querySelector(three() ? '.hs3d-emote' : '.qa-bub')) f.push('no bubbles'); if (n) { QO.clear(); await nap(what === 'storm' ? 4000 : 300); if (document.querySelector('[data-hs-wait]')) f.push('bubble still hidden after the text'); } return [f, n]; },
          async piles() { const f = new Set(), t0 = performance.now(), hit = (a, b) => a.left + 2 < b.right && b.left + 2 < a.right && a.top + 2 < b.bottom && b.top + 2 < a.bottom; let n = 0; while (performance.now() - t0 < 1000 || n < 20) { await new Promise(requestAnimationFrame); n++; const h = document.querySelector('.hs3d-host').getBoundingClientRect(), q = window.Heapstorm3DBridge.view.pileBoxes(), P = [q.deck, q.discard, q.color].filter(Boolean).map(b => ({ left: b.left + h.left, right: b.right + h.left, top: b.top + h.top, bottom: b.bottom + h.top }));
            for (const e of document.querySelectorAll('.hs3d-emote:not([data-hs-wait])')) { const r = e.getBoundingClientRect(); if (r.width && P.some(b => hit(r, b))) f.add('bubble "' + e.textContent + '" on the piles'); } } return [...f]; },
          async replace() { const nap = ms => new Promise(ok => setTimeout(ok, ms)), B = window.Heapstorm3DBridge, T = three(), ids = T ? B.readState().players.map(q => q.id) : [...document.querySelectorAll('.seat.opp')], seen = new Map(), W = ['PAYBACK', 'NO WAY', 'TOO EASY']; let n = 0, bad = 0, k = 0;
            const put = (i, kind, v) => { if (T) return B.showEmote(ids[i], kind, v); ids[i].querySelector('.qa-bub')?.remove(); const d = document.createElement('div'); d.className = 'qa-bub emote-bubble b-' + kind; d.style.animation = 'none'; d.innerHTML = '<span>' + v + '</span>'; ids[i].append(d); };
            ids.forEach((_, i) => put(i, 'emoji', '🔥')); await nap(400);
            for (let t0 = performance.now(), next = t0; performance.now() - t0 < 5000 || n < 60;) {
              if (performance.now() >= next) { next += 130; const i = k % ids.length, long = Math.floor(k / ids.length) % 3; if (long) put(i, 'quip', W[(k + long) % 3]); else put(i, 'emoji', '😂'); k++; }   // short, longer, other words, short ...
              await new Promise(ok => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0); })); n++;   // after the frame was drawn: what the player saw
              const f = QO.look('bubbles'); if (f.length) { bad++; f.forEach(x => seen.set(x, (seen.get(x) || 0) + 1)); } }
            return bad ? [bad + ' of ' + n + ' frames', ...[...seen].sort((a, b) => b[1] - a[1]).map(([x, c]) => x + ' (' + c + ')')] : []; },
          async shake() { const f = new Set(), nap = ms => new Promise(ok => setTimeout(ok, ms)), frame = () => new Promise(requestAnimationFrame), hit = (a, b, t) => a.left + t < b.right && b.left + t < a.right && a.top + t < b.bottom && b.top + t < a.bottom, R = e => e.getBoundingClientRect();
            window.HeapstormStormVFX.play('Bot Thunder', { force: true, silent: true }); await nap(60); const strip = QO.reveal().querySelector('.roulette-strip'); if (!document.querySelector('.hs-storm-shake')) f.add('the storm does not shake the table'); await frame(); await frame(); await frame();
            for (let t0 = performance.now(), n = 0; performance.now() - t0 < 1000 || n < 20; n++) { await frame(); const B = [...document.querySelectorAll('.seat.opp .emote-bubble:not([data-hs-wait])')].map(e => [e.textContent, R(e)]), N = [...document.querySelectorAll('.seat.opp .oname')].map(e => { const x = document.createRange(); x.selectNodeContents(e); return x.getBoundingClientRect(); });
              if (!B.length) f.add('no bubbles'); B.forEach(([t, r], i) => { if (hit(r, R(strip), 2)) f.add('bubble "' + t + '" under the reveal'); if (N.some(q => hit(r, q, 2))) f.add('bubble "' + t + '" on a name'); if (B.some(([, q], j) => j > i && hit(r, q, 2))) f.add('bubble "' + t + '" on a bubble'); }); } return [...f]; },
          async run(what, wait) { if (what !== 'bubbles') QO[what](); await new Promise(ok => setTimeout(ok, wait)); for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); return QO.look(what); }
        };
      });
      for (const mode of ['2D', '3D']) {
        if (mode === '3D') { await p.locator('.hs3d-toggle').click(); await p.waitForSelector('.hs3d-badge'); await p.waitForTimeout(3000); }
<<<<<<< HEAD
        for (const what of only ? [only] : ['bubbles', 'win', 'win-you', 'ko', 'storm', 'turn', 'skip', 'skip-alone', 'late-win', 'late-ko', 'late-storm', 'replace', mode === '2D' ? 'shake-reveal' : 'piles']) {
          const late = what.startsWith('late'); await p.evaluate(on => QO.bubbles(on), !['turn', 'replace', 'skip-alone'].includes(what) && !late); await p.waitForTimeout(500); if (what === 'skip-alone') await p.waitForFunction(() => ![...document.querySelectorAll('.hs3d-emote')].some(e => e.offsetWidth));
          let f; if (late) { const [g, n] = await p.evaluate(w => QO.late(w), what.slice(5)); f = g; if (n) notes.push(`${mode} ${what}: ${n} bubble(s) wait`); } else f = await p.evaluate(w => w === 'piles' ? QO.piles() : w === 'replace' ? QO.replace() : w === 'shake-reveal' ? QO.shake() : QO.run(w, 700), what.replace('-alone', '')); cases++; fails.push(...[...new Set(f)].slice(0, 4).map(x => `${mode} ${what}: ${x}`));
          if (out) await p.screenshot({ path: `${out}/${W}x${H}x${n}_${mode}_${what}.png` });
          await p.evaluate(() => { QO.clear(); QO.bubbles(0); }); await p.waitForTimeout(/storm|shake/.test(what) ? 4500 : 400);
        }
      }
    } catch (e) { fails.push('EXC ' + e.message.split('\n')[0]); }
    const ok = !fails.length && !errs.length && cases === (only ? 2 : 26); if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', `${W}x${H}`, 'opponents', n, 'cases', cases, 'errors', errs.length, errs.slice(0, 2), fails, notes.length ? 'notes ' + notes : ''); await b.close();
=======
        for (const what of ['bubbles', 'win', 'win-you', 'ko', 'storm', 'turn', 'skip', 'skip-alone', 'late-win', 'late-ko', 'late-storm']) {
          const late = what.startsWith('late'); await p.evaluate(on => QO.bubbles(on), !['turn', 'skip-alone'].includes(what) && !late); await p.waitForTimeout(500); if (what === 'skip-alone') await p.waitForFunction(() => ![...document.querySelectorAll('.hs3d-emote')].some(e => e.offsetWidth));
          let f; if (late) { const [g, n] = await p.evaluate(w => QO.late(w), what.slice(5)); f = g; if (n) notes.push(`${mode} ${what}: ${n} bubble(s) wait`); } else f = await p.evaluate(w => QO.run(w, 700), what.replace('-alone', '')); cases++; fails.push(...[...new Set(f)].slice(0, 4).map(x => `${mode} ${what}: ${x}`));
          if (out) await p.screenshot({ path: `${out}/${W}x${H}x${n}_${mode}_${what}.png` });
          await p.evaluate(() => { QO.clear(); QO.bubbles(0); }); await p.waitForTimeout(what.endsWith('storm') ? 4500 : 400);
        }
      }
    } catch (e) { fails.push('EXC ' + e.message.split('\n')[0]); }
    const ok = !fails.length && !errs.length && cases === 22; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', `${W}x${H}`, 'opponents', n, 'cases', cases, 'errors', errs.length, errs.slice(0, 2), fails, notes.length ? 'notes ' + notes : ''); await b.close();
>>>>>>> 2bbfd8b7d
  };
  for (let i = 0; i < S.length; i += 3) await Promise.all(S.slice(i, i + 3).map(run));
  process.exit(bad ? 1 : 0);
})();
