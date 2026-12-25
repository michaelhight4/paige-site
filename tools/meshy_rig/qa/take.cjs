// node take.cjs <port> [outdir] [WxH,...] : a forced draw. A saved bots match gets a +6 stack on you and is resumed, in the 2D and the table view (3D).
// "Take +6" has to be in view near the middle, bold and on top, not on a name, bubble, button, the top bar or the hand, also while every opponent emotes, and a tap on it has to draw the cards.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out, sizes = '390x844,844x390,1366x768,320x568,568x320'] = process.argv; if (out) fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let bad = 0;
  const run = async size => {
    const [W, H] = size.split('x').map(Number), mob = Math.min(W, H) < 600, errs = [], fails = [], seen = [], c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: mob, isMobile: mob }), p = await c.newPage(); p.setDefaultTimeout(6000);
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
    const url = `http://127.0.0.1:${port}/heapstorm/`, three = () => p.evaluate(() => document.documentElement.classList.contains('hs3d-on'));
    try {
      for (let k = 0; ; k++) try {   // the game ignores a press longer than 450 ms, which happens on a busy PC: start again
        await p.goto(url); await p.waitForTimeout(1200); await p.locator('button', { hasText: /Play vs Bots/i }).first().click(); await p.locator('.panel.home input').first().fill('Tester'); await p.locator('.panel.home button', { hasText: /^3$/ }).first().click(); await p.locator('button', { hasText: /Start match/i }).click(); await p.waitForSelector('.app.game .hand .hcard'); break;
      } catch (e) { if (k > 5) throw e; }
      await p.waitForFunction(() => /pendingDraw/.test(localStorage.hs_local_game || ''));
      const save = await p.evaluate(() => { const j = JSON.parse(localStorage.hs_local_game); (function walk(o) { if (!o || typeof o !== 'object') return; if ('pendingDraw' in o) Object.assign(o, { pendingDraw: 6, pendingMin: 6, mustPlay: null, current: 0 }); Object.values(o).forEach(walk); })(j); return JSON.stringify(j); });
      await p.addInitScript(s => { if (!sessionStorage.qa) { localStorage.hs_local_game = s; sessionStorage.qa = 1; } }, save);
      await p.goto(url); await p.waitForTimeout(1200); for (let k = 0; k < 4 && !await p.locator('.take-btn').count(); k++) { if (await p.locator('.home-resume-btn').count()) await p.locator('.home-resume-btn').first().click(); await p.waitForTimeout(1200); } await p.waitForSelector('.take-btn', { state: 'attached' });
      const look = async tag => { const f = await p.evaluate(() => {
        const R = e => e.getBoundingClientRect(), e = document.querySelector('.take-btn'); if (!e) return ['no button']; const t = R(e), on = document.documentElement.classList.contains('hs3d-on'), f = [], x = (t.left + t.right) / 2, y = (t.top + t.bottom) / 2, s = getComputedStyle(e);
        if (s.visibility !== 'visible' || !/Take \+6/.test(e.textContent)) f.push('not shown'); if (document.elementFromPoint(x, y) !== e) f.push('covered'); if (Math.abs(x - innerWidth / 2) > innerWidth * 0.12 || y < innerHeight * 0.2 || y > innerHeight * 0.75) f.push('not in the middle'); if (+s.fontWeight < 800 || on && parseFloat(s.fontSize) < 24) f.push('not bold and large');
        for (const q of document.querySelectorAll((on ? '.hs3d-badge,.hs3d-emote,.hs3d-mycount' : '.seat.opp .nameplate,.seat.opp .emote-bubble,#hs-my-count.show,.bottomseat .hand') + ',.hud,.quickacts>*,.hs3d-toggle,.your-turn-pop')) { const r = R(q); if (r.width && getComputedStyle(q).visibility !== 'hidden' && t.left < r.right && r.left < t.right && t.top < r.bottom && r.top < t.bottom) f.push('on ' + q.className + ' ' + q.textContent.slice(0, 18)); }
        const h = on && window.Heapstorm3DBridge.view.freeArea().hand; if (h && t.bottom > h.top + R(document.querySelector('.hs3d-host')).top) f.push('on the hand'); return f; });
        f.forEach(x => fails.push(tag + ': ' + x)); if (out) await p.screenshot({ path: `${out}/${size}_${tag.replace(/ /g, '_')}.png` }); };
      for (let i = 0; i < 2; i++) {   // the 3D view last: the tap is made there
        if (await three() !== !!i) { await p.locator('.hs3d-toggle').click(); } await p.waitForTimeout(i ? 3000 : 1000); if (await three() !== !!i) throw new Error('view did not change'); const v = i ? '3D' : '2D'; seen.push(v); await look(v);
        if (i) { await p.evaluate(() => { const B = window.Heapstorm3DBridge; B.readState().players.slice(1).forEach((q, k) => B.showEmote(q.id, ...(k % 2 ? ['quip', 'PAYBACK'] : ['emoji', '😂']))); }); await p.waitForTimeout(900); await look('3D emotes'); }
      }
      await p.locator('.take-btn').click({ force: true }); await p.waitForFunction(() => document.querySelectorAll('.hand .hcard').length >= 13).catch(() => fails.push('a tap does not draw the cards'));
    } catch (e) { fails.push(e.message.slice(0, 200)); }
    if (errs.length) fails.push('errors ' + errs.slice(0, 3)); if (fails.length) bad++; console.log(fails.length ? 'FAIL' : 'ok  ', size, seen.join(), fails); await c.close();
  };
  const S = sizes.split(','); for (let i = 0; i < S.length; i += 3) await Promise.all(S.slice(i, i + 3).map(run));
  await b.close(); process.exit(bad ? 1 : 0);
})();
