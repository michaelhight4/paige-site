// node dock.cjs <port> [outdir] : awkward combinations, in the 2D and the table view. A reveal together with the picker, with the choice of a player to swap with and
// with the end of a round; the phone turned while they are open; long names. No panel may lie on another one, on the hand, on the buttons or (2D) on a seat, every
// button has to answer to a tap, and the layout has to come to rest. ONLY=320x568,844x390 : only these sizes. The panels are the game's own markup on a running match.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out] = process.argv; if (out) fs.mkdirSync(out, { recursive: true });
const SIZES = [[320, 568, 4, 1], [320, 568, 4, 0], [360, 640, 3, 0], [568, 320, 3, 1], [390, 844, 5, 1], [844, 390, 9, 1], [430, 932, 9, 0], [768, 1024, 6, 0], [1366, 768, 6, 0]].filter(s => !process.env.ONLY || process.env.ONLY.split(',').includes(s[0] + 'x' + s[1]));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let bad = 0;
  const run = async ([W, H, n, safe]) => {
    const mob = Math.min(W, H) < 600, errs = [], fails = [], notes = new Set(), c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: mob, isMobile: mob, deviceScaleFactor: mob ? 2 : 1 }), tag = `${W}x${H}${safe ? 's' : ''}`; let cases = 0;
    try {
      const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('console', m => (m.type() === 'error' || /WebGL|THREE/.test(m.text())) && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message));
      const up = W < H, big = Math.max(W, H) >= 780; if (safe) await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: big ? { top: up ? 59 : 0, bottom: up ? 34 : 21, left: up ? 0 : 47, right: up ? 0 : 47 } : { top: up ? 24 : 0, bottom: up ? 24 : 16, left: up ? 0 : 24, right: up ? 0 : 24 } });
      await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
      for (let k = 0; ; k++) try {
        await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.waitForTimeout(1200); await p.locator('button', { hasText: /Play vs Bots/i }).first().click({ timeout: 6000 }); await p.locator('.panel.home input').first().fill('Tester', { timeout: 5000 });
        await p.locator('.panel.home button', { hasText: new RegExp('^' + n + '$') }).first().click({ timeout: 5000 }); await p.locator('button', { hasText: /Start match/i }).click({ timeout: 5000 }); await p.waitForSelector('.app.game .hand .hcard', { timeout: 6000 }); break;
      } catch (e) { if (k > 3) throw e; }
      await p.waitForTimeout(900);
      await p.evaluate(() => { const names = () => [...document.querySelectorAll('.seat.opp .oname')].map(e => e.textContent); window.QA = {
        reveal(k) { document.querySelector('#qa-reveal')?.remove(); if (!k) return; const d = document.createElement('div'); d.id = 'qa-reveal'; d.className = 'roulette-overlay'; const svg = document.querySelector('.hand .hcard .card').outerHTML;
          d.innerHTML = `<div class="roulette-strip"><div class="roulette-head"><div class="roulette-title"><span class="roulette-who">Captain Longname the Third</span><span class="roulette-verb">flipped for</span><span class="roulette-color-pill" style="background:#e53935;color:#fff">Yellow</span></div><div class="roulette-meta"><span class="roulette-count">${k} / ${k}</span><span class="roulette-badge ko-badge">KO 25+</span><button class="roulette-btn done">Continue</button></div></div><div class="roulette-cards">${Array.from({ length: k }, () => `<div class="roulette-card-slot">${svg}</div>`).join('')}</div></div>`; document.querySelector('.app.game').append(d); },
        swap(on) { document.querySelectorAll('.qa-pick,#qa-swap').forEach(e => e.remove()); if (!on) return; const S = [...document.querySelectorAll('.seat.opp')]; S.forEach(s => { const x = document.createElement('button'); x.className = 'catch swap pick-btn qa-pick'; x.textContent = '⇄ Pick'; s.append(x); }); const d = document.createElement('div'); d.id = 'qa-swap'; d.className = 'swap-pick-prompt'; d.innerHTML = '<div class="spp-title">⇄ 7 PLAYED — PICK A PLAYER TO SWAP</div><div class="spp-btns">' + names().map(x => '<button class="spp-pick">⇄ Pick ' + x + '</button>').join('') + '</div>'; document.querySelector('.arena').append(d); },
        end(on) { document.querySelector('#qa-end')?.remove(); if (!on) return; const d = document.createElement('div'); d.id = 'qa-end'; d.className = 'endpanel panel'; d.innerHTML = '<h3>Bot Thunder wins the round!</h3>' + ['Tester', ...names()].map((x, i) => `<div class="score-row${i === 1 ? ' winner' : ''}"><span>🤖 ${x}</span><span class="score-meta">${i * 7} pts · 1 round · 0 games</span></div>`).join('') + '<div class="endbtns"><button class="big">Next Hand</button><button>🛍 Store</button><button>Main menu</button></div>'; document.querySelector('.arena').append(d); },
        bub(on) { clearInterval(window.__bubT); document.querySelectorAll('.qa-bub').forEach(e => e.remove()); if (!on) return; const B = window.Heapstorm3DBridge, V = [['emoji', '\u{1F602}'], ['quip', 'PAYBACK'], ['emoji', '\u{1F525}'], ['quip', 'NO WAY']];
          if (document.documentElement.classList.contains('hs3d-on')) { const go = () => B.readState().players.slice(1).forEach((q, i) => B.showEmote(q.id, ...V[i % 4])); go(); window.__bubT = setInterval(go, 1500); }
          else document.querySelectorAll('.seat.opp').forEach((s, i) => { const d = document.createElement('div'); d.className = 'qa-bub emote-bubble b-' + V[i % 4][0]; d.style.animation = 'none'; d.innerHTML = '<span>' + V[i % 4][1] + '</span>'; s.append(d); }); },
        names(on) { document.querySelectorAll('.seat.opp').forEach((s, i) => { const o = s.querySelector('.oname'); o.dataset.was ??= o.textContent; o.textContent = on ? ['Captain Longname', 'Stormbringer Max', 'Maximilian Storm', 'Wilhelmina Thunder'][i % 4] : o.dataset.was; }); } }; });
      const check = async (m, o = {}) => {
        cases++; await p.waitForTimeout(700);
        const r = await p.evaluate(async o => {
          const R = e => e.getBoundingClientRect(), V = e => { const r = R(e), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; }, hit = (a, z) => a.left < z.right - .5 && z.left < a.right - .5 && a.top < z.bottom - .5 && z.top < a.bottom - .5, f = [], note = [];
          const three = document.documentElement.classList.contains('hs3d-on'), PQ = '.roulette-strip,.emote-panel,.swap-pick-prompt,.endpanel', key = () => [...document.querySelectorAll((three ? '' : '.seat.opp,') + PQ)].map(e => { const r = R(e); return [r.left, r.top, r.width, r.height].map(Math.round).join(); }).join(' ');
          const was = key(); let moved = 0, flips = 0; const mo = new MutationObserver(l => { flips += l.length; }); mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-hs-dock', 'data-hs-q'] }); for (let i = 0; i < 20; i++) { await new Promise(requestAnimationFrame); if (key() !== was) moved++; } mo.disconnect(); if (moved || flips) f.push('layout does not come to rest ' + moved + '/' + flips);
          const pops = [...document.querySelectorAll(PQ)].filter(V), S = [...document.querySelectorAll('.seat.opp')], docked = !!document.querySelector('[data-hs-dock]'), nm = e => e.className.split(' ')[0];
          pops.forEach((a, i) => pops.slice(i + 1).forEach(z => hit(R(a), R(z)) && f.push(nm(a) + ' on ' + nm(z))));
          let hand = R(document.querySelector('.bottomseat .hand')); if (three) { const v = window.Heapstorm3DBridge.view.freeArea().hand, h = R(document.querySelector('.hs3d-host')); hand = { left: v.left + h.left, right: v.right + h.left, top: v.top + h.top, bottom: innerHeight }; }
          const hud = R(document.querySelector('.hud'));
          for (const e of pops) { const r = R(e), own = e.closest('#qa-end') && !e.dataset.hsQ; if (r.left < -.5 || r.right > innerWidth + .5 || r.top < -.5 || r.bottom > innerHeight + .5) f.push(nm(e) + ' off screen'); if (own) continue; if (hit(r, hand)) f.push(nm(e) + ' on the hand'); if (hit(r, hud)) f.push(nm(e) + ' on the top bar'); if ([...document.querySelectorAll('.quickacts > *,.hs3d-toggle')].filter(V).some(x => hit(R(x), r))) f.push(nm(e) + ' on buttons'); }
          if (!three) { const part = S.map(s => ['.avatar', '.nameplate', '.ocount b', '.ko'].map(q => [q, s.querySelector(q)]).filter(x => x[1]).map(([q, e]) => [q, R(e)]));   // the round-end panel covers open seats by the game's own design
            part.forEach((a, i) => a.forEach(([q, r]) => { for (const e of pops) if (hit(R(e), r) && !(e.id === 'qa-end')) f.push(q + ' under ' + nm(e)); if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) f.push(q + ' off screen'); part.forEach((z, j) => j > i && z.forEach(([w, t]) => hit(r, t) && docked && f.push(q + ' on ' + w))); }));
            if (docked) for (const e of S) { const o = e.querySelector('.oname'), g = document.createRange(); g.selectNodeContents(o); const a = g.getBoundingClientRect(), z = R(o); if (a.width > z.width + 1 || a.height > z.height + 2) f.push('name cut: ' + o.textContent + ' ' + Math.round(a.width) + '>' + Math.round(z.width)); if (R(e.querySelector('.ocount b')).right > R(e).right + .5) f.push('count wider than its card'); } }
          else if (pops.length) { const T = [...document.querySelectorAll('.hs3d-badge')].filter(V).map(R).filter(r => pops.some(e => hit(R(e), r))).length; if (T) note.push(T + ' name tags under a panel'); }
          if (o.bub) {   // a bubble on every opponent: beside panels and each other, and not changing size back and forth
            const B = [...document.querySelectorAll(three ? '.hs3d-emote:not(.hs3d-emote-local)' : '.seat.opp .emote-bubble')].filter(V); if (B.length < S.length) f.push('only ' + B.length + ' bubbles');
            B.forEach((e, i) => { if (pops.some(q => hit(R(q), R(e)))) f.push('bubble under a panel: ' + e.textContent); if (B.slice(i + 1).some(z => hit(R(e), R(z)))) f.push('bubbles overlap: ' + e.textContent); });
            const look = () => B.map(e => [e.textContent, (e.dataset.hsBub || '') + e.style.scale]); let was = look(), n = 0;   // a bot's own new emote is no fault: only the same text counts
            for (let i = 0; i < 30; i++) { await new Promise(requestAnimationFrame); const now = look(); now.forEach((q, i) => { if (q[0] === was[i][0] && q[1] !== was[i][1]) n++; }); was = now; } if (n > 4) f.push('bubbles change size ' + n + ' times'); }
          // buttons answer to a tap in their middle, and are large enough on phones
          const tap = (q, all) => { for (const e of document.querySelectorAll(q)) { if (!V(e)) continue; const r = R(e), box = e.closest('.swap-pick-prompt,.emote-panel'); if (box && all !== 1) { const z = R(box); if (r.bottom > z.bottom + 1 || r.right > z.right + 1 || r.left < z.left - 1) { note.push('scroll to ' + q); continue; } } const t = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); if (!e.contains(t)) f.push('not reachable: ' + e.textContent + ' under ' + (t && (t.className.baseVal ?? t.className))); if (Math.min(innerWidth, innerHeight) < 600 && r.height < (q === '.pick-btn' && !docked ? 36 : 43.9)) f.push('small button ' + e.textContent + ' ' + r.height); } };
          tap('.roulette-btn'); if (o.end) tap('.endbtns button', 1); if (o.swap) { tap('.spp-pick'); if (!three) tap('.pick-btn', 1); } if (o.picker) tap('.emote-panel .emote-btn,.emote-panel .emote-x,.emote-panel .quip');
          return { f: [...new Set(f)], note: [...new Set(note)] };
        }, o);
        r.f.forEach(x => fails.push(m + ': ' + x)); r.note.forEach(x => notes.add(m + ': ' + x)); if (out) await p.screenshot({ path: `${out}/${tag}_${m.replace(/ /g, '_')}.png` });
      };
      const Q = (f, a) => p.evaluate(([f, a]) => window.QA[f](a), [f, a]), at = q => p.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top].map(Math.round).join(); }, q);
      const clean = async m => { await p.waitForTimeout(400); const l = await p.evaluate(() => document.querySelectorAll('[data-hs-dock],[data-hs-aside],[data-hs-pick],[data-hs-two],[data-hs-q]').length); if (l) fails.push(m + ': seats did not go back ' + l); };
      for (const v of ['2D', '3D']) {
        if (v === '3D') { await p.locator('.hs3d-toggle').click(); await p.waitForSelector('.hs3d-badge'); await p.waitForTimeout(2500); }
        // picker first, then the reveal; the reveal closes; GIF tab; reveal first, then the picker
        const emote = p.locator('.quickacts .emote-open');
        await emote.click(); await check(v + ' picker', { picker: 1 }); for (const k of [3, 14, 25]) { await Q('reveal', k); await check(v + ' picker and reveal ' + k, { picker: 1 }); }
        await p.locator('.emote-tabs button').nth(1).click(); await check(v + ' GIF tab and reveal'); await p.locator('.emote-tabs button').nth(0).click(); await Q('reveal', 0); await check(v + ' picker after reveal', { picker: 1 });
        await p.locator('.emote-x').click(); await clean(v + ' picker closed'); await Q('reveal', 14); await p.waitForTimeout(300); await emote.click(); await check(v + ' reveal, then picker', { picker: 1 }); await p.locator('.emote-x').click();
        await check(v + ' reveal after picker'); if (mob) { await p.setViewportSize({ width: H, height: W }); await check(v + ' turned'); await p.setViewportSize({ width: W, height: H }); await check(v + ' turned back'); } await Q('reveal', 0); await clean(v + ' reveal closed');
        // choice of a player to swap with
        await Q('swap', 1); await check(v + ' swap', { swap: 1 }); for (const k of [3, 14, 25]) { await Q('reveal', k); await check(v + ' swap and reveal ' + k, { swap: 1 }); }
        await Q('reveal', 14); await Q('bub', 1); await check(v + ' swap, reveal and bubbles', { swap: 1, bub: 1 }); await Q('bub', 0);
        const spot = v === '2D' ? '.pick-btn' : '.swap-pick-prompt', was = await at(spot); await Q('reveal', 0); await check(v + ' swap after reveal', { swap: 1 }); if (await at(spot) !== was) fails.push(v + ' Pick moved when the reveal closed'); await Q('swap', 0); await clean(v + ' swap done');
        // the round ends under an open reveal; "Next Hand" stays where it is when the reveal closes
        await Q('reveal', 14); await Q('end', 1); await Q('bub', 1); await check(v + ' round end, reveal and bubbles', { end: 1, bub: 1 }); await Q('bub', 0); await Q('reveal', 0); await Q('end', 0); await clean(v + ' bubbles gone');
        for (const k of [3, 14, 25]) { await Q('reveal', k); await Q('end', 1); await check(v + ' round end and reveal ' + k, { end: 1 }); const was = await at('.endbtns .big'); await Q('reveal', 0); await check(v + ' round end after reveal ' + k, { end: 1 }); if (await at('.endbtns .big') !== was) fails.push(v + ' Next Hand moved when the reveal closed'); await Q('end', 0); await clean(v + ' next hand'); }
        if (v === '2D') { await Q('names', 1); await Q('reveal', 18); await check('2D long names'); await Q('swap', 1); await check('2D long names swap', { swap: 1 }); await Q('swap', 0); await Q('reveal', 0); await Q('names', 0); await clean('names'); }
      }
      if (errs.length) fails.push('errors ' + errs.slice(0, 2));
    } catch (e) { fails.push('EXC ' + e.message.split('\n')[0]); }
    if (fails.length) bad++; console.log(fails.length ? 'FAIL' : 'ok  ', tag, 'opponents', n, 'cases', cases, 'errors', errs.length, fails, notes.size ? 'notes ' + [...notes] : ''); await c.close();
  };
  for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map(run));
  await b.close(); process.exit(bad ? 1 : 0);
})();
