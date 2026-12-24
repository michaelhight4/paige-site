// node dock.cjs <port> [outdir] : awkward combinations in the 2D view. Picker and reveal open together, the phone turned while they are open, picking a player
// to swap with, long names and 25 cards in every hand, a round that ends under an open reveal. The layout has to come to rest and the seats have to go back.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out] = process.argv; if (out) fs.mkdirSync(out, { recursive: true });
const SIZES = [[320, 568, 4], [568, 320, 3], [390, 844, 5], [844, 390, 9], [430, 932, 9]];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let bad = 0;
  for (const [W, H, n] of SIZES) {
    const errs = [], fails = [], c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    try {
      const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message));
      await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
      for (let k = 0; ; k++) try {
        await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.waitForTimeout(1200); await p.locator('button', { hasText: /Play vs Bots/i }).first().click({ timeout: 6000 }); await p.locator('.panel.home input').first().fill('Tester', { timeout: 5000 });
        await p.locator('.panel.home button', { hasText: new RegExp('^' + n + '$') }).first().click({ timeout: 5000 }); await p.locator('button', { hasText: /Start match/i }).click({ timeout: 5000 }); await p.waitForSelector('.app.game .hand .hcard', { timeout: 6000 }); break;
      } catch (e) { if (k > 3) throw e; }
      await p.waitForTimeout(900);
      const seats = () => p.evaluate(() => [...document.querySelectorAll('.seat.opp')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(); }).join(' ')), start = await seats();
      const reveal = k => p.evaluate(k => { document.querySelector('#qa-reveal')?.remove(); if (!k) return; const d = document.createElement('div'); d.id = 'qa-reveal'; d.className = 'roulette-overlay'; const svg = document.querySelector('.hand .hcard .card').outerHTML;
        d.innerHTML = `<div class="roulette-strip"><div class="roulette-head"><div class="roulette-title"><span class="roulette-who">Captain Longname the Third</span><span class="roulette-verb">flipped for</span><span class="roulette-color-pill" style="background:#e53935;color:#fff">Yellow</span></div><div class="roulette-meta"><span class="roulette-count">${k} / ${k}</span><span class="roulette-badge ko-badge">KO 25+</span><button class="roulette-btn done">Continue</button></div></div><div class="roulette-cards">${Array.from({ length: k }, () => `<div class="roulette-card-slot">${svg}</div>`).join('')}</div></div>`; document.querySelector('.app.game').append(d); }, k);
      const check = async (m, o = {}) => {
        await p.waitForTimeout(700);
        const f = await p.evaluate(async o => {
          const R = e => e.getBoundingClientRect(), hit = (a, z) => a.left < z.right - .5 && z.left < a.right - .5 && a.top < z.bottom - .5 && z.top < a.bottom - .5, f = [];
          const key = () => [...document.querySelectorAll('.seat.opp,.roulette-strip,.emote-panel')].map(e => { const r = R(e); return [r.left, r.top, r.width, r.height].map(Math.round).join(); }).join(' ');
          const was = key(); let moved = 0; for (let i = 0; i < 20; i++) { await new Promise(requestAnimationFrame); if (key() !== was) moved++; } if (moved) f.push('layout does not come to rest ' + moved);
          const S = [...document.querySelectorAll('.seat.opp')], strip = document.querySelector('.roulette-strip'), ep = document.querySelector('.emote-panel'), pops = [strip, ep].filter(Boolean).map(R), part = S.map(s => ['.avatar', '.nameplate', '.ocount b'].map(q => [q, R(s.querySelector(q))]));
          if (!o.swap) part.forEach((a, i) => a.forEach(([q, r]) => { if (pops.some(p => hit(p, r))) f.push(q + ' under a pop-up'); if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) f.push(q + ' off screen'); part.forEach((z, j) => j > i && z.forEach(([w, t]) => hit(r, t) && document.querySelector('[data-hs-dock]') && f.push(q + ' on ' + w))); }));
          for (const e of [strip, ep].filter(Boolean)) { const r = R(e); if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) f.push('pop-up off screen'); if ([...document.querySelectorAll('.quickacts > *, .bottomseat .hand')].some(x => R(x).width && hit(R(x), r))) f.push('pop-up on hand or buttons'); }
          for (const e of document.querySelectorAll('[data-hs-dock]')) { const a = R(e.querySelector('.ocount b')), z = R(e); if (a.right > z.right + .5) f.push('count wider than its card'); }
          if (o.end && strip && hit(R(strip), R(document.querySelector('#qa-end button')))) f.push('reveal on the round-end button'); return [...new Set(f)]; }, o);
        f.forEach(x => fails.push(m + ': ' + x)); if (out) await p.screenshot({ path: `${out}/${W}x${H}_${m.replace(/ /g, '_')}.png` });
      };
      await p.locator('.quickacts .emote-open').click(); await check('picker'); await reveal(25); await check('picker and reveal', { swap: 1 }); await p.locator('.quickacts .emote-open').click(); await p.waitForTimeout(300); if (await p.locator('.emote-panel').count()) fails.push('picker does not close');
      await check('reveal after picker'); await p.setViewportSize({ width: H, height: W }); await check('turned'); await p.setViewportSize({ width: W, height: H }); await check('turned back');
      await p.evaluate(() => { const d = document.createElement('div'); d.id = 'qa-end'; d.className = 'endpanel panel'; d.innerHTML = '<h3>Bot Thunder wins the round!</h3><div>Scores</div><div class="endbtns"><button class="big">Next Hand</button></div>'; document.querySelector('.arena').append(d); }); await check('round end', { swap: 1, end: 1 });
      await p.evaluate(() => document.querySelector('#qa-end').remove());
      await p.evaluate(() => document.querySelectorAll('.seat.opp').forEach((s, i) => { s.querySelector('.oname').textContent = 'Captain Longname ' + i; s.querySelector('.ocount b').textContent = '× 25'; s.querySelector('.oscore').textContent = '1250 pts · 🏆2'; })); await reveal(0); await p.waitForTimeout(300); await reveal(18); await check('long names');
      await p.evaluate(() => document.querySelectorAll('.seat.opp').forEach(s => { const x = document.createElement('button'); x.className = 'catch swap pick-btn'; x.textContent = '⇄ Pick'; s.append(x); })); await check('swap', { swap: 1 }); if (await p.locator('[data-hs-dock]').count()) fails.push('seats closed up while picking a player');
      await p.evaluate(() => document.querySelectorAll('.pick-btn').forEach(e => e.remove())); await reveal(0); await p.waitForTimeout(400); if (await p.locator('[data-hs-dock],[data-hs-aside]').count()) fails.push('seats did not go back');
      const back = await seats(); if (back.replace(/,\d+,\d+(?= |$)/g, '').split(' ').length !== start.split(' ').length) fails.push('seats missing');
      if (errs.length) fails.push('errors ' + errs.slice(0, 2));
    } catch (e) { fails.push('EXC ' + e.message.split('\n')[0]); }
    if (fails.length) bad++; console.log(fails.length ? 'FAIL' : 'ok  ', `${W}x${H}`, 'opponents', n, 'errors', errs.length, fails); await c.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
