// node tv.cjs <port> <outdir> [WxHxPlayers,...] [seconds] : the Same Room TV (table) screen with real matches between bots.
// The page's own room logic runs against a store in this browser's localStorage; the online API is answered here and nothing leaves the computer.
// Checks real and simulated Roulette reveals (1 to 25 cards), emote bubbles, effects and the round-end panel against names, turn sign, top bar and banner.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out = '.', sizes = '1920x1080x5,1366x768x4,1280x720x10,3840x2160x6,1024x768x6,768x1024x4,844x390x4,390x844x4', secs = '75'] = process.argv; fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let bad = 0; const S = sizes.split(',').map(s => s.split('x').map(Number));
  const run = async ([W, H, n]) => {
    const errs = [], fails = new Set(), notes = new Set(); let reveals = 0, hands = 0, prev = [], sock = null; const tag = `tv_${W}x${H}`;
    const touch = W <= 1024, c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch });   // tablets and phones as table screen
    try {
      const p = await c.newPage(); p.setDefaultTimeout(20000);
      p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message));
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
      await c.route(/\/assets\/index-.*\.js/, async r => { const f = await r.fetch(); await r.fulfill({ response: f, body: await f.text() + ';window.__hsApi=Mu;' }); });   // Mu: the room logic in the game bundle
      await c.addInitScript(() => { window.__call = async (path, method, query, body) => { const st = { load: async k => JSON.parse(localStorage.getItem('qa_room_' + k)), exists: async k => !!localStorage.getItem('qa_room_' + k), save: async r => { localStorage.setItem('qa_room_' + r.code, JSON.stringify(r)); return true; } }; if (/leaderboard/.test(path)) return [200, []]; try { return [200, await window.__hsApi(st, { path, method, query, body })]; } catch (e) { return [e.status || 500, { error: e.message }]; } }; });
      await c.route(/\/functions\/v1\/heapstorm-api\//, async r => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors }); const u = new URL(q.url()); try { const [status, body] = await p.evaluate(a => window.__call(...a), [u.pathname.split('heapstorm-api')[1], q.method(), Object.fromEntries(u.searchParams), q.postDataJSON()]); await r.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) }); } catch { await r.abort().catch(() => {}); } });
      await c.routeWebSocket(/realtime/, ws => { ws.onMessage(m => { const [j, ref, topic, ev] = JSON.parse(m); ws.send(JSON.stringify([j, ref, topic, 'phx_reply', { status: 'ok', response: { postgres_changes: [] } }])); if (ev === 'phx_join') sock = (seatId, kind, value) => ws.send(JSON.stringify([j, null, topic, 'broadcast', { type: 'broadcast', event: 'emote', payload: { seatId, kind, value } }])); }); });
      await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.waitForFunction(() => window.__hsApi);
      const code = await p.evaluate(async n => { const r = (await window.__call('/rooms', 'POST', {}, { name: 'Stormbringer Max', clientId: 'qa-client-1', sameRoom: true }))[1]; for (let i = 1; i < n; i++) await window.__call(`/rooms/${r.code}/bots`, 'POST', {}, { token: r.token }); await window.__call(`/rooms/${r.code}/start`, 'POST', {}, { token: r.token }); const k = 'qa_room_' + r.code, room = JSON.parse(localStorage.getItem(k)); room.seats.forEach(s => s.bot = true); localStorage.setItem(k, JSON.stringify(room)); return r.code; }, n);
      await p.goto(`http://127.0.0.1:${port}/heapstorm/?room=${code}&table=1`); await p.waitForSelector('.table-screen .tv-seat'); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/${tag}_table.png` });
      const measure = () => p.evaluate(() => {
        const R = e => e.getBoundingClientRect(), all = q => [...document.querySelectorAll(q)].map(R).filter(r => r.width), hit = (a, z) => a.left < z.right - .5 && z.left < a.right - .5 && a.top < z.bottom - .5 && z.top < a.bottom - .5, f = [], note = [];
        const strip = document.querySelector('.roulette-strip'), names = all('.tv-seat .nameplate'), turn = all('.tv-turn-tag'), hud = all('.hud')[0], ban = all('.tv-banner'), inside = r => r.left >= -.5 && r.top >= -.5 && r.right <= innerWidth + .5 && r.bottom <= innerHeight + .5;
        const o = { f, note, strip: !!strip };
        if (strip) { const r = R(strip), cards = [...strip.querySelectorAll('.roulette-card-slot .card')], w = cards.length ? R(cards[0]).width : 0, list = strip.querySelector('.roulette-cards'), bt = R(strip.querySelector('.roulette-btn'));
          o.done = !!strip.querySelector('.roulette-btn.done'); o.text = `${cards.length} cards ${Math.round(w)} px, panel ${Math.round(r.width)}x${Math.round(r.height)}`; const over = (n, l) => { const k = l.filter(t => hit(r, t)).length; if (k) (innerWidth >= 1000 && innerHeight >= 700 ? f : note).push(`reveal on ${k} ${n}`); };
          over('names', names); over('turn sign', turn); if (ban.some(t => hit(r, t))) f.push('reveal on banner'); if (hit(r, hud)) f.push('reveal on top bar'); if (!inside(r)) f.push('reveal off screen'); if (list.scrollTop + list.clientHeight < list.scrollHeight - 2) f.push('newest card not in view');
          if (strip.scrollWidth > strip.clientWidth + 1) f.push('panel cut off'); if (matchMedia('(pointer:coarse)').matches && bt.height < 43.9) f.push('button ' + bt.height + ' px'); }
        const end = document.querySelector('.endpanel'); if (end && !inside(R(end.querySelector('.endbtns button')))) f.push('round-end button off screen');
        for (const e of document.querySelectorAll('.emote-bubble')) { const r = R(e); if (!inside(r)) note.push('bubble partly off screen'); if (strip && hit(r, R(strip)) && e.closest('.seat')) note.push('bubble under the reveal'); }
        if (document.querySelector('.hs3d-canvas')) f.push('3D canvas on the TV screen'); return o;
      });
      const check = async m => { const s = await measure(); s.f.forEach(x => fails.add(m + ': ' + x)); s.note.forEach(x => notes.add(m + ': ' + x)); return s; };
      // real reveals; when none comes up for a while a player gets a Roulette card
      const end = Date.now() + secs * 1000; let last = Date.now(), text = [];
      while (Date.now() < end && reveals < 3) {
        const s = await measure(); s.f.forEach(x => prev.includes(x) && fails.add('real reveal: ' + x)); prev = s.f;
        if (s.done) { reveals++; last = Date.now(); text.push(s.text); if (reveals === 1 && sock) { const id = await p.evaluate(() => [...document.querySelectorAll('.tv-seat')].map(e => e.dataset.seat)); id.slice(0, 4).forEach((x, i) => sock(x, i % 2 ? 'quip' : 'emoji', i % 2 ? 'NO WAY' : '😂')); await p.waitForTimeout(350); await check('real reveal with bubbles'); } await p.screenshot({ path: `${out}/${tag}_real${reveals}.png` }); await p.waitForFunction(() => !document.querySelector('.roulette-strip'), null, { timeout: 8000 }).catch(() => fails.add('reveal does not close')); }
        if (Date.now() - last > 9000 && !s.strip) { last = Date.now(); await p.evaluate(code => { const k = 'qa_room_' + code, r = JSON.parse(localStorage.getItem(k)); if (r.game) { for (const q of r.game.players) if (q.hand[0]) q.hand[0] = { id: q.hand[0].id, kind: 'wildRoulette', color: null }; localStorage.setItem(k, JSON.stringify(r)); } }, code); }
        const e = p.locator('.endpanel .endbtns button'); if (await e.count()) { hands++; await check('round end'); await p.screenshot({ path: `${out}/${tag}_end.png` }); await e.first().click(); await p.waitForTimeout(900); }
        await p.waitForTimeout(120);
      }
      if (!reveals) fails.add('no real reveal in the time given');
      // round end: every player gets one card of the active colour, so the next one to play goes out
      if (!hands) { const lim = Date.now() + 25000; while (Date.now() < lim && !await p.locator('.endpanel').count()) { await p.evaluate(code => { const k = 'qa_room_' + code, r = JSON.parse(localStorage.getItem(k)), g = r && r.game; if (g && g.phase === 'playing' && !g.pendingDraw && !g.mustPlay) { for (const q of g.players) if (!q.out) q.hand = [{ id: 'qa-' + q.id, kind: 'number', color: g.activeColor, value: 3 }]; localStorage.setItem(k, JSON.stringify(r)); } }, code); await p.waitForTimeout(1200); }
        if (await p.locator('.endpanel').count()) { hands++; await p.waitForTimeout(700); await check('round end'); await p.screenshot({ path: `${out}/${tag}_end.png` }); await p.locator('.endpanel .endbtns button').first().click(); await p.waitForFunction(() => !document.querySelector('.endpanel'), null, { timeout: 9000 }).catch(() => fails.add('next hand does not start')); } else fails.add('no round end'); }
      // simulated reveals and effects on a table that stands still
      await p.waitForFunction(() => !document.querySelector('.roulette-strip'), null, { timeout: 9000 }).catch(() => {}); await p.evaluate(() => { window.__call = async () => new Promise(() => {}); });
      await p.waitForTimeout(600); const still = () => p.evaluate(() => ['.table.felt', '.tv-seat', '.tv-banner'].map(q => { const r = document.querySelector(q)?.getBoundingClientRect(); return r ? [r.left, r.top].map(Math.round).join() : ''; }).join(' ')), at = await still();
      for (const k of [1, 6, 14, 25]) {
        await p.evaluate(k => { document.querySelector('#qa-reveal')?.remove(); const d = document.createElement('div'); d.id = 'qa-reveal'; d.className = 'roulette-overlay'; const svg = document.querySelector('.discard .pop').firstElementChild.outerHTML; d.innerHTML = `<div class="roulette-strip"><div class="roulette-head"><div class="roulette-title"><span class="roulette-who">Bot Thunder</span><span class="roulette-verb">flipped for</span><span class="roulette-color-pill" style="background:#e53935;color:#fff">Red</span></div><div class="roulette-meta"><span class="roulette-count">${k} / ${k}</span><span class="roulette-badge hit-badge">HIT!</span><button class="roulette-btn done">Continue</button></div></div><div class="roulette-cards">${Array.from({ length: k }, (_, i) => `<div class="roulette-card-slot${i === k - 1 ? ' is-hit' : ''}">${svg}${i === k - 1 ? '<span class="roulette-hit-tag">MATCH</span>' : ''}</div>`).join('')}</div></div>`; document.querySelector('.app.game').append(d); }, k);
        await p.waitForTimeout(500); const s = await check('reveal ' + k); text.push(s.text); await p.screenshot({ path: `${out}/${tag}_reveal${k}.png` });
      }
      if (await still() !== at) fails.add('table moved by a reveal: ' + at + ' > ' + await still());
      await p.evaluate(() => document.querySelector('#qa-reveal')?.remove());
      await p.evaluate(() => { const d = document.createElement('div'); d.className = 'celebrate fx-ko'; d.id = 'qa-ko'; d.innerHTML = '<div class="burst">💥</div><div class="ctext">Bot Thunder is KNOCKED OUT!</div>'; document.querySelector('.app.game').append(d); }); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${tag}_ko.png` });
      if (errs.length) fails.add('errors ' + errs.slice(0, 2)); console.log(fails.size ? 'FAIL' : 'ok  ', tag, 'players', n, 'real reveals', reveals, 'round ends', hands, 'errors', errs.length, text, [...fails], notes.size ? 'notes ' + [...notes] : '');
    } catch (e) { fails.add('EXC'); console.log('EXC ', tag, e.message.slice(0, 300), errs.slice(0, 3)); }
    if (fails.size) bad++; await c.close();
  };
  for (let i = 0; i < S.length; i += 4) await Promise.all(S.slice(i, i + 4).map(run)); await b.close(); process.exit(bad ? 1 : 0);
})();
