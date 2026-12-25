// node open_seats.cjs <port> [outdir] : the opponents in the 2D view while no panel is open (heapstorm/seats). 1 to 9 opponents on 13 screen sizes, one match per number of opponents.
// No picture, name or count may lie on another seat, on the piles, the top bar, the buttons or the hand, or run off the screen; seats keep the playing order; long names are whole and 10 px or more;
// the signs of a forced draw ("+10!", at its largest, and "Take +10") are free of seats;
// KO, Catch! and Pick keep off the other seats; nobody moves when only a card count changes. NS=4,9 : only these numbers of opponents.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out] = process.argv; if (out) fs.mkdirSync(out, { recursive: true });
const SIZES = [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [568, 320], [667, 375], [844, 390], [932, 430], [768, 1024], [1024, 768], [1366, 768], [1920, 1080]], NS = (process.env.NS || '9,8,7,6,5,4,3,2,1').split(',').map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu'] }); let bad = 0, cases = 0; const jobs = [...NS], shapes = {};
  const run = async n => {
    const errs = [], fails = [], c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    try {
      const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message));
      await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
      for (let k = 0; ; k++) try {
        await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.waitForTimeout(700); await p.locator('button', { hasText: /Play vs Bots/i }).first().click({ timeout: 5000 }); await p.locator('.panel.home input').first().fill('Tester', { timeout: 3000 });
        await p.locator('.panel.home button', { hasText: new RegExp('^' + n + '$') }).first().click({ timeout: 3000 }); await p.locator('button', { hasText: /Start match/i }).click({ timeout: 3000 }); await p.waitForSelector('.app.game .hand .hcard', { timeout: 5000 }); break;
      } catch (e) { if (k > 6) throw e; }
      await p.waitForTimeout(900);
      for (const [W, H] of SIZES) {
        await p.evaluate(() => { const c = document.querySelector('.app.game').classList; if (!c.contains('shake')) c.add('shake'); });   // the game leaves this class on after a shake: seats have to be placed all the same
        await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(1250);   // your own card count follows after 0.4 s, the seats after it
        const jump = await p.evaluate(() => {   // on phones the piles stand still when the words below them change; the longest words stay for the cases below
          const e = document.querySelector('.felt .activecol'), d = document.querySelector('.felt .pile>span:last-child'), at = [], X = q => document.querySelector(q).getBoundingClientRect().left; window.__words = [e.lastChild.data, d.firstChild.data];
          for (const w of ['Draw', 'Take +10', 'Take +26']) for (const c of ['Red', 'Blue', 'Green', 'Yellow']) { d.firstChild.data = w; e.lastChild.data = c; at.push([X('.felt .pile'), X('.felt .discard')]); }
          return [Math.max(...[0, 1].map(k => Math.max(...at.map(a => a[k])) - Math.min(...at.map(a => a[k])))), e.scrollWidth - e.clientWidth];
        });
        if (Math.min(W, H) <= 480 && jump[0] > 1.5) fails.push(`${W}x${H}: piles move ${jump[0].toFixed(0)} px with the words below them`); if (jump[1] > 0) fails.push(`${W}x${H}: colour sign cut`); await p.waitForTimeout(150);
        for (const what of ['', 'count', 'ko', 'catch', 'pick', 'names']) {
          const r = await p.evaluate(async what => {
            const R = e => e.getBoundingClientRect(), V = e => R(e).width > 0 && getComputedStyle(e).visibility !== 'hidden', S = [...document.querySelectorAll('.seat.opp')], f = [], sleep = ms => new Promise(r => setTimeout(r, ms)), at = () => S.map(s => { const r = R(s.querySelector('.avatar')); return [r.left, r.top].map(Math.round).join(); }).join(' ');
            const was = at(), old = S.map(s => [s.querySelector('.oname').firstChild.data, s.querySelector('.ocount b').lastChild.data]);
            S.forEach((s, i) => {
              if (what === 'count') s.querySelector('.ocount b').lastChild.data = '24';
              if (what === 'names') s.querySelector('.oname').firstChild.data = ['Captain Longname', 'Stormbringer Max', 'Maximilian Storm', 'Wilhelmina Thunder', 'Captain Longname Thunder'][i % 5];
              if (['ko', 'catch', 'pick'].includes(what)) { const e = document.createElement(what === 'ko' ? 'div' : 'button'); e.className = 'qa-x ' + { ko: 'ko', catch: 'catch hs-catch-live', pick: 'catch swap pick-btn' }[what]; e.style.setProperty('animation', 'none', 'important'); e.textContent = { ko: 'KO', catch: 'Catch! +2', pick: '⇄ Pick' }[what]; s.append(e); }
            });
            document.querySelector('.app.game').classList.toggle('qa-tick'); await sleep(what === 'names' ? 250 : 120); for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
            const add = (n, a, m, z, by = 0.5) => { const x = Math.min(a.right, z.right) - Math.max(a.left, z.left), y = Math.min(a.bottom, z.bottom) - Math.max(a.top, z.top); if (x > by && y > by) f.push(`${n} on ${m} ${x.toFixed(0)}x${y.toFixed(0)}`); };
            const list = (e, qs) => qs.flatMap(q => [...e.querySelectorAll(q)].filter(V).map(x => [q, R(x)])), parts = S.map(s => list(s, ['.avatar', '.hs-portrait-img', '.nameplate', '.sleevefan .card', '.ocount b', '.qa-x']));
            const fixed = list(document, ['.felt .deck-stack .card', '.felt .discard .card', '.felt .activecol', '.felt .pile span', '.arena > .status', '.hud', '.bottomseat .hand .hcard', '.quickacts > *', '.me-seat .avatar', '#hs-my-count.show', '.hs3d-toggle']);
            if (!what || what === 'names') for (const [tag, cls, text, pulse] of [['div', 'stack fire heat4', '🔥 +10!', 1.08], ['button', 'take-btn', 'Take +10', 1]]) {   // the signs as the game draws them; they stay in the picture
              const e = document.createElement(tag); e.className = 'qa-x ' + cls; e.textContent = text; e.style.setProperty('--heat', 1); e.style.setProperty('animation', 'none', 'important'); document.querySelector('.felt .felt-inner').append(e);
              const r = R(e), x = r.width * (pulse - 1) / 2, y = r.height * (pulse - 1) / 2; fixed.push(['sign ' + text, { left: r.left - x, right: r.right + x, top: r.top - y, bottom: r.bottom + y }]);
            }
            parts.forEach((a, i) => a.forEach(([q, r]) => { parts.forEach((z, j) => j !== i && z.forEach(([w, t]) => add(i + q, r, j + w, t, (q + w).includes('.qa-x') ? 3 : 0.5))); if (!what || what === 'names') { fixed.forEach(([w, t]) => add(i + q, r, w, t)); if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) f.push(i + q + ' off screen'); } if (q === '.qa-x') { add('own ' + what, r, 'name', R(S[i].querySelector('.nameplate')), 3); if (what !== 'ko' && r.height < 43.9) f.push('small button ' + r.height); } }));
            if (what === 'count' && at() !== was) f.push('seats move with a count');
            if (!what || what === 'names') {
              const t = R(document.querySelector('.arena')), turn = S.map((s, i) => { const l = parts[i].map(q => q[1]), x = (Math.min(...l.map(r => r.left)) + Math.max(...l.map(r => r.right))) / 2 - (t.left + t.right) / 2, y = (Math.min(...l.map(r => r.top)) + Math.max(...l.map(r => r.bottom))) / 2 - (t.top + t.bottom) / 2; return (Math.atan2(y, x) * 180 / Math.PI + 630) % 360; });
              turn.forEach((a, i) => i && turn[i - 1] > a + 4 && f.push(`out of playing order: ${i - 1} ${turn[i - 1].toFixed(0)}, ${i} ${a.toFixed(0)}`));
              for (const s of S) { const o = s.querySelector('.oname'), g = document.createRange(); g.selectNodeContents(o); const a = g.getBoundingClientRect(), z = R(o); if (a.width > z.width + 1 || a.height > z.height + 1.5 + parseFloat(getComputedStyle(o).fontSize) * 0.35) f.push('name cut: ' + o.textContent); if (parseFloat(getComputedStyle(o).fontSize) < 9.9) f.push('name too small: ' + o.textContent + ' ' + getComputedStyle(o).fontSize); }
            }
            const shape = S[0].dataset.hsSnug || '0'; window.__undo = () => { document.querySelectorAll('.qa-x').forEach(e => e.remove()); S.forEach((s, i) => { s.querySelector('.oname').firstChild.data = old[i][0]; s.querySelector('.ocount b').lastChild.data = old[i][1]; }); };
            return { f: [...new Set(f)], shape };
          }, what);
          cases++; if (!what) shapes[`${W}x${H}`] = { ...shapes[`${W}x${H}`], [n]: r.shape }; if (r.f.length) fails.push(`${W}x${H} ${what || 'plain'}: ${r.f.slice(0, 5).join('; ')}${r.f.length > 5 ? ' +' + (r.f.length - 5) : ''}`);
          if (out && !what) await p.evaluate(() => { document.querySelector('.felt .activecol').lastChild.data = window.__words[0]; document.querySelector('.felt .pile>span:last-child').firstChild.data = window.__words[1]; });   // the real words for the picture
          if (out && (!what || what === 'names')) await p.screenshot({ path: `${out}/${W}x${H}_${n}${what && '_' + what}.png` });
          await p.evaluate(() => window.__undo());
        }
      }
      if (errs.length) fails.push('errors ' + errs.slice(0, 2));
    } catch (e) { fails.push('EXC ' + e.message.split('\n')[0]); }
    if (fails.length) bad++; console.log(fails.length ? 'FAIL' : 'ok  ', 'opponents', n, 'errors', errs.length, fails); await c.close();
  };
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await run(jobs.shift()); }));
  console.log('cases', cases, 'bad runs', bad); console.log('shape of the seats (0 as before, 3 smallest) by number of opponents'); for (const k in shapes) console.log(' ', k, JSON.stringify(shapes[k])); await b.close(); process.exit(bad ? 1 : 0);
})();
