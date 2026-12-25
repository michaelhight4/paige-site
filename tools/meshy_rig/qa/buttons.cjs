// node buttons.cjs <port> [outdir] : the emote / Playable buttons must never move onto a name tag in the table view, also while a Roulette reveal is on screen
const { chromium } = require('playwright'); const [, , port = '5315', out] = process.argv;
const SIZES = [[320, 568, 4], [360, 740, 3], [390, 844, 4], [430, 932, 6], [844, 390, 4], [1366, 768, 6]];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let bad = 0;
  const run = async ([W, H, n]) => {
    const mob = Math.min(W, H) < 600, errs = [];
    const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: mob, isMobile: mob });
    try {
      const p = await c.newPage(); p.setDefaultTimeout(15000);
      p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message));
      await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
      for (let k = 0; ; k++) try {   // a slow simulated tap can be ignored by the menu: start again
        await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.waitForTimeout(1200);
        await p.locator('button', { hasText: /Play vs Bots/i }).first().click(); await p.locator('.panel.home input').first().fill('Tester', { timeout: 5000 });
        await p.locator('.panel.home button', { hasText: new RegExp('^' + n + '$') }).first().click(); await p.locator('button', { hasText: /Start match/i }).click();
        await p.waitForSelector('.app.game .hand .hcard', { timeout: 6000 }); break;
      } catch (e) { if (k > 5) throw e; }
      await p.waitForTimeout(400); await p.locator('.hs3d-toggle').click(); await p.waitForSelector('.hs3d-badge'); await p.waitForTimeout(2500);
      const measure = () => p.evaluate(() => {
        const R = e => e.getBoundingClientRect(), q = [...document.querySelectorAll('.quickacts > *')].map(R).filter(r => r.width), t = [...document.querySelectorAll('.hs3d-badge')].map(R).filter(r => r.width);
        return { y: Math.round(R(document.querySelector('.quickacts')).top), tags: t.length, hit: q.filter(a => t.some(z => a.left < z.right && z.left < a.right && a.top < z.bottom && z.top < a.bottom)).length };
      });
      const show = h => p.evaluate(h => { document.querySelector('#qa-reveal')?.remove(); if (h) { const d = document.createElement('div'); d.id = 'qa-reveal'; d.className = 'roulette-overlay'; d.innerHTML = `<div class="roulette-strip" style="height:${h}px;width:100%"></div>`; document.querySelector('.app.game').append(d); } }, h);
      const before = await measure(); let hit = before.hit, moved = 0;
      for (const f of [.3, .5, .7]) { await show(Math.round(H * f)); await p.waitForTimeout(150); const m = await measure(); hit += m.hit; moved = Math.max(moved, Math.abs(m.y - before.y)); if (out && f === .5) await p.screenshot({ path: `${out}/buttons_${W}x${H}.png` }).catch(() => {}); }
      const ok = before.tags === n && !hit && moved < 2 && !errs.length; if (!ok) bad++;
      console.log(ok ? 'ok  ' : 'FAIL', `${W}x${H}`, 'opponents', n, 'tags', before.tags, 'buttons on a tag', hit, 'moved px', moved, 'errors', errs.length, errs.slice(0, 2));
    } catch (e) { bad++; console.log('EXC ', `${W}x${H}`, e.message.split('\n')[0]); }
    await c.close();
  };
  for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map(run));
  await b.close(); process.exit(bad ? 1 : 0);
})();
