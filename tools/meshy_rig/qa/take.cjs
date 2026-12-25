// node take.cjs <port> [outdir] [WxHxOpponentsxStack[s],...] : a forced draw. A saved bots match gets a +6 stack (or another one) on you and is resumed, in the 2D and the table view (3D). A trailing s means with the safe areas of a phone (notch, home bar).
// "Take +6" has to be in view near the middle, bold and on top, not on a name, bubble, button, the top bar or the hand, also while every opponent emotes, and a tap on it has to draw the cards.
// 3D: it covers no opponent, no opponent's cards, not the top card and not the colour; no bubble lies on the piles, on an opponent or on their cards. 2D: the button covers neither the colour label ("Yellow"), the words under the draw pile, the top card nor "+6!"; nothing lies on the hint line or on "+6!", no part of a seat either, and the hint is off the piles.
// The colour is always yellow: its label and its hint are the longest.
// Then the words in the open bubbles are replaced by longer and shorter ones for two seconds, in both views: after every drawn frame no bubble may be on the button, a name or another bubble.
// From the first frame on, YOUR TURN and the bubbles are watched as well: they last only a moment (an overlap counts from 0.1 s). Once all characters are there, the button has to stay in its place.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out, sizes = '390x844,844x390,1366x768,320x568,568x320,360x640x4x16,844x390x5x16,568x320x4x10,568x320x5x10,667x375x3x10,844x390x4x10s,390x844x3x6s,568x320x3x6s,568x320x5x16,568x320x6x16,320x568x2x10,320x568x5x10,320x568x7x10,320x568x9x10,360x640x9x10'] = process.argv; if (out) fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let bad = 0;
  const run = async size => {
    const [W, H, n = 3, stack = 6] = size.replace('s', '').split('x').map(Number), mob = Math.min(W, H) < 600, errs = [], fails = [], seen = [], c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: mob, isMobile: mob }), p = await c.newPage(); p.setDefaultTimeout(6000);
    if (size.endsWith('s')) { const up = W < H, big = Math.max(W, H) >= 780; await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: up ? big ? 59 : 24 : 0, bottom: up ? big ? 34 : 24 : big ? 21 : 16, left: up ? 0 : big ? 47 : 24, right: up ? 0 : big ? 47 : 24 } }); }
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
    const url = `http://127.0.0.1:${port}/heapstorm/`, three = () => p.evaluate(() => document.documentElement.classList.contains('hs3d-on'));
    try {
      for (let k = 0; ; k++) try {   // the game ignores a press longer than 450 ms, which happens on a busy PC: start again
        await p.goto(url); await p.waitForTimeout(1200); await p.locator('button', { hasText: /Play vs Bots/i }).first().click(); await p.locator('.panel.home input').first().fill('Tester'); await p.locator('.panel.home button', { hasText: new RegExp('^' + n + '$') }).first().click(); await p.locator('button', { hasText: /Start match/i }).click(); await p.waitForSelector('.app.game .hand .hcard'); break;
      } catch (e) { if (k > 5) throw e; }
      await p.waitForFunction(() => /pendingDraw/.test(localStorage.hs_local_game || ''));
      const save = await p.evaluate(stack => { const j = JSON.parse(localStorage.hs_local_game); (function walk(o) { if (!o || typeof o !== 'object') return; if ('pendingDraw' in o) Object.assign(o, { pendingDraw: stack, pendingMin: Math.min(stack, 10), mustPlay: null, current: 0 }); if ('activeColor' in o) o.activeColor = 'amber'; Object.values(o).forEach(walk); })(j); return JSON.stringify(j); }, stack);
      await p.addInitScript(s => { if (!sessionStorage.qa) { localStorage.hs_local_game = s; sessionStorage.qa = 1; } }, save);
      await p.addInitScript(() => {
        const seen = {}, bad = window.__moment = new Set(), R = q => [...document.querySelectorAll(q)].filter(e => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.1 && !e.closest('[data-hs-wait]'); }).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
        window.__hit = (a, b, g = 1) => a.left + g < b.right && b.left + g < a.right && a.top + g < b.bottom && b.top + g < a.bottom; window.__rects = R;
        const watch = () => { requestAnimationFrame(watch); if (!document.querySelector('.take-btn')) { for (const k in seen) delete seen[k]; return; }
          const on = document.documentElement.classList.contains('hs3d-on'), v = on && window.Heapstorm3DBridge.view, h = v && document.querySelector('.hs3d-host').getBoundingClientRect(), q = v && v.pileBoxes(), pairs = [];
          if (v) for (const b of [q.deck, q.discard, q.color].filter(Boolean)) pairs.push(['a bubble on the piles', R('.hs3d-emote'), [{ left: b.left + h.left, right: b.right + h.left, top: b.top + h.top, bottom: b.bottom + h.top }]]);
          pairs.push(['YOUR TURN on Take', R('.your-turn-pop'), R('.take-btn')]); if (!on) pairs.push(['YOUR TURN on the hint', R('.your-turn-pop'), R('.arena > .status')], ['YOUR TURN on the stack sign', R('.your-turn-pop'), R('.stack.fire')], ['YOUR TURN on the colour', R('.your-turn-pop'), R('.felt .activecol')]);
          const now = performance.now(), hits = {}; for (const [k, a, b] of pairs) if (a.some(x => b.some(y => __hit(x, y)))) hits[k] = 1; for (const [k] of pairs) if (!hits[k]) delete seen[k]; else { seen[k] = seen[k] || now; if (now - seen[k] > 100) bad.add(k); }
          const e = document.querySelector('.take-btn'), at = window.__still && e.style.translate; if (at && window.__at && window.__at !== at) bad.add('Take moves'); window.__at = at; };
        watch();
      });
      await p.goto(url); await p.waitForTimeout(1200); for (let k = 0; k < 4 && !await p.locator('.take-btn').count(); k++) { if (await p.locator('.home-resume-btn').count()) await p.locator('.home-resume-btn').first().click(); await p.waitForTimeout(1200); } await p.waitForSelector('.take-btn', { state: 'attached' });
      const look = async tag => { const f = await p.evaluate(stack => {
        const R = e => e.getBoundingClientRect(), e = document.querySelector('.take-btn'); if (!e) return ['no button']; const t = R(e), on = document.documentElement.classList.contains('hs3d-on'), f = [], x = (t.left + t.right) / 2, y = (t.top + t.bottom) / 2, s = getComputedStyle(e);
        if (s.visibility !== 'visible' || !e.textContent.includes('Take +' + stack)) f.push('not shown'); if (document.elementFromPoint(x, y) !== e) f.push('covered'); if (Math.abs(x - innerWidth / 2) > innerWidth * (on ? 0.165 : 0.12) || y < innerHeight * 0.2 || y > innerHeight * 0.75) f.push('not in the middle'); if (+s.fontWeight < 800 || on && parseFloat(s.fontSize) < 24) f.push('not bold and large');
        for (const q of document.querySelectorAll((on ? '.hs3d-badge,.hs3d-emote,.hs3d-mycount' : '.seat.opp .nameplate,.seat.opp .emote-bubble,#hs-my-count.show,.bottomseat .hand') + ',.hud,.quickacts>*,.hs3d-toggle,.your-turn-pop')) { const r = R(q); if (r.width && getComputedStyle(q).visibility !== 'hidden' && t.left < r.right && r.left < t.right && t.top < r.bottom && r.top < t.bottom) f.push('on ' + q.className + ' ' + q.textContent.slice(0, 18)); }
        const h = on && window.Heapstorm3DBridge.view.freeArea().hand; if (h && t.bottom > h.top + R(document.querySelector('.hs3d-host')).top) f.push('on the hand');
        if (on) {
          const v = window.Heapstorm3DBridge.view, o = document.querySelector('.hs3d-host').getBoundingClientRect(), P = b => ({ left: b.left + o.left, right: b.right + o.left, top: b.top + o.top, bottom: b.bottom + o.top }), q = v.pileBoxes(), people = v.seatBoxes();
          if (people.length < document.querySelectorAll('.seat.opp').length * 2) f.push('not every opponent is there'); if (people.some(b => __hit(t, P(b), 4))) f.push('on an opponent or their cards'); for (const k of ['discard', 'color']) if (__hit(t, P(q[k]))) f.push('on the ' + k);
          if (__rects('.hs3d-emote').some(r => people.some(b => __hit(r, P(b), 4)))) f.push('a bubble on an opponent or their cards');
        } else {
          for (const [k, q] of [['the colour label', '.felt .activecol'], ['the words under the draw pile', '.felt .pile > span:last-child'], ['the top card', '.felt .dstack .pop'], ['the stack sign', '.stack.fire']]) { const r = __rects(q); if (!r.length) f.push(k + ' not shown'); if (r.some(r => __hit(t, r))) f.push('on ' + k); }
          const s = document.querySelector('.arena > .status'), r = s && R(s); if (!s || getComputedStyle(s).visibility === 'hidden' || s.scrollWidth > s.clientWidth + 1 || r.left < 0 || r.right > innerWidth) f.push('hint not whole');
          else for (const q of document.querySelectorAll('#hs-my-count.show,.me-seat,.quickacts>*,.hs3d-toggle,.hud,.your-turn-pop,.take-btn,.stack.fire,.felt .activecol,.felt .pile > span:last-child,.felt .deck-stack,.felt .dstack,.seat.opp,.bottomseat .hand')) { const z = R(q); if (z.width && getComputedStyle(q).visibility !== 'hidden' && __hit(z, r)) f.push('hint under ' + (q.id || q.className)); }
          const fire = document.querySelector('.stack.fire'); if (!fire) f.push('no stack sign'); else for (const q of __rects('#hs-my-count.show,.your-turn-pop,.quickacts>*,.hs3d-toggle')) if (__hit(q, R(fire))) f.push('something on the stack sign'); if (fire) for (const q of ['.avatar', '.hs-portrait-img', '.nameplate', '.sleevefan .card', '.ocount b']) if (__rects('.seat.opp ' + q).some(r => __hit(r, R(fire)))) f.push('seat ' + q + ' on the stack sign');
        }
        return f; }, stack);
        f.forEach(x => fails.push(tag + ': ' + x)); if (out) await p.screenshot({ path: `${out}/${size}_${tag.replace(/ /g, '_')}.png` }); };
      const replace = async v => { const f = await p.evaluate(async T => {
        const B = window.Heapstorm3DBridge, ids = T ? B.readState().players.slice(1).map(q => q.id) : [...document.querySelectorAll('.seat.opp')], seen = new Map(), S = ['🔥', 'NO WAY', 'TOO EASY', 'PAYBACK']; let n = 0;
        const put = (i, v) => { const kind = /[A-Z]/.test(v) ? 'quip' : 'emoji'; if (T) return B.showEmote(ids[i], kind, v); ids[i].querySelector('.qa-bub')?.remove(); const d = document.createElement('div'); d.className = 'qa-bub emote-bubble b-' + kind; d.style.animation = 'none'; d.innerHTML = '<span>' + v + '</span>'; ids[i].append(d); };
        ids.forEach((_, i) => put(i, S[0])); await new Promise(ok => setTimeout(ok, 400));
        for (let t0 = performance.now(), next = t0, k = 0; performance.now() - t0 < 2000 || n < 30; n++) {
          if (performance.now() >= next) { next += 100; put(k % ids.length, S[(1 + Math.floor(k / ids.length) + k % ids.length) % 4]); k++; }
          await new Promise(ok => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = ok; c.port2.postMessage(0); }));   // after the frame was drawn: what the player saw
          const b = __rects(T ? '.hs3d-emote' : '.seat.opp .emote-bubble'), hits = [['Take', '.take-btn'], ['a name', T ? '.hs3d-badge' : '.seat.opp .nameplate']].filter(([, q]) => __rects(q).some(r => b.some(a => __hit(a, r, 2)))).map(q => q[0]);
          if (!b.length) hits.push('nothing: no bubbles'); if (b.some((a, i) => b.some((c, j) => j > i && __hit(a, c, 2)))) hits.push('a bubble'); hits.forEach(k => seen.set(k, (seen.get(k) || 0) + 1)); }
        document.querySelectorAll('.qa-bub').forEach(e => e.remove()); return [...seen].map(([k, c]) => 'a bubble with new words on ' + k + ', ' + c + ' of ' + n + ' frames'); }, v === '3D'); f.forEach(x => fails.push(v + ' replace: ' + x)); };
      for (let i = 0; i < 2; i++) {   // the 3D view last: the tap is made there
        if (await three() !== !!i) { await p.locator('.hs3d-toggle').click(); } if (i) await p.waitForFunction(() => { const v = window.Heapstorm3DBridge.view; return v && v.debug().seats.length && v.debug().seats.every(s => s.loaded); }, null, { timeout: 25000 }); await p.waitForTimeout(i ? 1800 : 1000);   // the characters load late on a busy PC
        if (await three() !== !!i) throw new Error('view did not change'); const v = i ? '3D' : '2D'; seen.push(v); await p.evaluate(() => { __still = true; __at = ''; }); await look(v); if (!i) { await p.waitForTimeout(600); await p.evaluate(() => { __still = false; }); }
        if (i) { await p.evaluate(() => { const B = window.Heapstorm3DBridge; B.readState().players.slice(1).forEach((q, k) => B.showEmote(q.id, ...(k % 2 ? ['quip', 'PAYBACK'] : ['emoji', '😂']))); }); await p.waitForTimeout(900); await look('3D emotes'); await p.waitForTimeout(700); } await replace(v);
      }
      fails.push(...await p.evaluate(() => [...__moment])); let drawn = false;   // up to three taps: a slow one is ignored, see above. The cards come one by one, and the bots play on meanwhile (a swap changes your hand), so three new cards are enough
      for (let k = 0; k < 3 && !drawn; k++) { if (await p.locator('.take-btn').count()) await p.locator('.take-btn').click({ force: true }).catch(() => {}); drawn = await p.waitForFunction(() => !document.querySelector('.take-btn') && document.querySelectorAll('.hand .hcard').length >= 10, null, { timeout: 4000 }).then(() => true, () => false); }
      if (!drawn) fails.push('a tap does not draw the cards');
    } catch (e) { fails.push(e.message.slice(0, 200)); }
    if (errs.length) fails.push('errors ' + errs.slice(0, 3)); if (fails.length) bad++; console.log(fails.length ? 'FAIL' : 'ok  ', size, seen.join(), fails); await c.close();
  };
  const S = sizes.split(','); for (let i = 0; i < S.length; i += 3) await Promise.all(S.slice(i, i + 3).map(run));
  await b.close(); process.exit(bad ? 1 : 0);
})();
