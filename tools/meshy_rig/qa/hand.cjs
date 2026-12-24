// node hand.cjs <port> [outdir] : hand, buttons, name tags and Roulette reveal on real bot matches, 2D and table view, phones and desktop.
// ONLY=320x568,568x320 : only these sizes. In 2D no picture, name or card count of an opponent may be under a pop-up, and no name over somebody else's.
// Hand sizes 1 to 25 and long reveals are simulated on top of the running match. INSETS=1 : the same with the safe areas of a phone with a notch and a home bar (smaller ones on small phones).
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out] = process.argv; if (out) fs.mkdirSync(out, { recursive: true });
const SIZES = [[390, 844, 4], [844, 390, 4], [360, 640, 3], [412, 915, 6], [320, 568, 4], [640, 360, 5], [568, 320, 3], [430, 932, 9], [932, 430, 6], [768, 1024, 4], [1366, 768, 6], [1920, 1080, 5]];
const PICK = (process.env.ONLY || '').split(',').filter(Boolean), RUN = SIZES.filter(s => !PICK.length || PICK.includes(s[0] + 'x' + s[1]));
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let bad = 0;
  const run = async ([W, H, n]) => { const up = W < H, SAFE = process.env.INSETS && Math.min(W, H) < 600 ? (Math.max(W, H) >= 780 ? { top: up ? 59 : 0, bottom: up ? 34 : 21, left: up ? 0 : 47, right: up ? 0 : 47 } : { top: up ? 24 : 0, bottom: up ? 24 : 16, left: up ? 0 : 24, right: up ? 0 : 24 }) : { top: 0, bottom: 0, left: 0, right: 0 };
    const mob = Math.min(W, H) < 600, errs = [], fails = []; let cases = 0, hid = null; const need = (ok, m) => { cases++; if (!ok) fails.push(m); };
    const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: mob, isMobile: mob, deviceScaleFactor: mob ? 2 : 1 });
    try {
      const p = await c.newPage(); p.setDefaultTimeout(20000); if (process.env.INSETS) await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: SAFE });
      p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message));
      await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
      for (let k = 0; ; k++) try {   // a slow simulated tap can be ignored by the menu: start again
        await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.waitForTimeout(1200);
        await p.locator('button', { hasText: /Play vs Bots/i }).first().click({ timeout: 6000 }); await p.locator('.panel.home input').first().fill('Tester', { timeout: 5000 });
        await p.locator('.panel.home button', { hasText: new RegExp('^' + n + '$') }).first().click({ timeout: 5000 }); await p.locator('button', { hasText: /Start match/i }).click({ timeout: 5000 });
        await p.waitForSelector('.app.game .hand .hcard', { timeout: 6000 }); break;
      } catch (e) { if (k > 3) throw e; }
      await p.mouse.move(2, 2); await p.waitForTimeout(900);   // no card hovered by the test's own pointer
      const measure = () => p.evaluate(SAFE => {
        const R = e => e.getBoundingClientRect(), V = e => { const r = R(e), s = getComputedStyle(e); return r.width > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
        const hit = (a, z) => a.left < z.right - .5 && z.left < a.right - .5 && a.top < z.bottom - .5 && z.top < a.bottom - .5;
        const three = document.documentElement.classList.contains('hs3d-on'), v = window.Heapstorm3DBridge.view, host = document.querySelector('.hs3d-host');
        let hand = [];
        if (three) { const a = v.freeArea().hand, o = R(host); if (a) hand = [{ left: a.left + o.left, right: a.right + o.left, top: a.top + o.top, bottom: Math.min(innerHeight, a.bottom + o.top) }]; }
        else { const box = R(document.querySelector('.hand')); hand = [...document.querySelectorAll('.hand .hcard')].map(R).map(r => ({ left: Math.max(r.left, box.left), right: Math.min(r.right, box.right), top: Math.max(r.top, box.top), bottom: r.bottom })).filter(r => r.right > r.left); }
        const btn = [...document.querySelectorAll('.quickacts > *')].filter(V), ctl = [...btn, ...[...document.querySelectorAll('.hs3d-mycount,.hs3d-toggle')].filter(V)], tags = [...document.querySelectorAll('.hs3d-badge')].filter(V).map(R), strip = document.querySelector('.roulette-strip');
        const name = e => (e.className || e.tagName) + ''; const f = [];
        for (const e of ctl) { const r = R(e); if (hand.some(h => hit(r, h))) f.push('on hand: ' + name(e)); if (e.scrollWidth > e.clientWidth + 1 && e.matches('.sort-toggle')) f.push('label cut: ' + name(e)); if (tags.some(t => hit(r, t))) f.push('on tag: ' + name(e)); if (r.left < SAFE.left - .5 || r.right > innerWidth - SAFE.right + .5 || r.bottom > innerHeight - SAFE.bottom + .5) f.push('off screen or in the safe area: ' + name(e)); }
        ctl.forEach((a, i) => ctl.slice(i + 1).forEach(z => hit(R(a), R(z)) && f.push('controls touch: ' + name(a) + ' / ' + name(z))));
        tags.forEach((a, i) => tags.slice(i + 1).forEach(z => hit(a, z) && f.push('tags overlap')));
        if (three && hand[0] && (hand[0].left < -1 || hand[0].right > innerWidth + 1)) f.push('hand off screen');
        if (three && tags.some(t => hand.some(h => hit(t, h)))) f.push('tag on hand');
        for (const e of btn) { const r = R(e); if (Math.min(innerWidth, innerHeight) < 600 && (r.width < 44 || r.height < 44)) f.push('small target ' + name(e) + ' ' + r.width + 'x' + r.height);
          const top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); if (!strip && !e.contains(top)) f.push('not reachable: ' + name(e) + ' under ' + (top && top.className)); }
        if (strip && three) { const r = R(strip); if (hand.some(h => hit(r, h))) f.push('reveal on hand'); if (tags.some(t => hit(r, t))) f.push('reveal on tag'); if (ctl.some(e => hit(r, R(e)))) f.push('reveal on a control'); if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) f.push('reveal off screen');
          const list = document.querySelector('.roulette-cards'); if (list.scrollHeight > list.clientHeight + 1 && list.scrollTop + list.clientHeight < list.scrollHeight - 2) f.push('newest card not in view ' + list.scrollHeight + '>' + list.clientHeight); }
        if (strip && !three) { const r = R(strip), hb = R(document.querySelector('.hand')); if (hit(r, hb)) f.push('reveal on hand'); if (ctl.some(e => hit(r, R(e)))) f.push('reveal on a control'); if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) f.push('reveal off screen'); }
        const plates = three ? tags : [...document.querySelectorAll('.seat.opp .nameplate')].map(R), pops = [...document.querySelectorAll('.roulette-strip,.emote-panel')].map(R), bar = R(document.querySelector('.hud'));
        if (pops.length) { for (const t of plates) { if (pops.some(r => hit(r, t))) f.push('name under the pop-up'); if (hand.some(h => hit(t, h)) || ctl.some(e => hit(t, R(e))) || hit(t, bar)) f.push('name on hand, control or top bar'); if (t.left < 0 || t.right > innerWidth) f.push('name off screen'); }
          if (!three) { const S = [...document.querySelectorAll('.seat.opp')].map(s => ({ n: R(s.querySelector('.nameplate')), x: ['.avatar', '.ocount b'].map(q => [q, R(s.querySelector(q))]) }));
            S.forEach((a, i) => { for (const [q, r] of a.x) { if (!r.width) f.push('hidden: ' + q); if (pops.some(p => hit(p, r))) f.push(q + ' under the pop-up'); if (hand.some(h => hit(h, r)) || ctl.some(e => hit(r, R(e)))) f.push(q + ' on hand or control'); S.forEach((z, j) => j !== i && hit(z.n, r) && f.push('name over ' + q + ' of another seat')); } });
            if (document.querySelector('[data-hs-dock]')) for (const e of document.querySelectorAll('.seat.opp .oname')) { const g = document.createRange(); g.selectNodeContents(e); const a = g.getBoundingClientRect(), z = R(e); if (a.width > z.width + 1 || a.height > z.height + 2) f.push('2D name cut: ' + e.textContent); } }
          plates.forEach((a, i) => plates.slice(i + 1).forEach(z => hit(a, z) && f.push('names overlap')));
          const bub = [...document.querySelectorAll(three ? '.hs3d-emote' : '.seat.opp .emote-bubble')].filter(V).map(R); window.__bub = Math.max(window.__bub || 0, bub.length); for (const q of bub) { if (pops.some(r => hit(r, q))) { if (innerHeight >= 600 || !three) f.push('bubble under the pop-up'); else (window.__hid = window.__hid || {})[(three ? '3D' : '2D') + ' bubbles partly covered'] = 1; } if (hand.some(h => hit(q, h))) f.push('bubble on hand'); if (bub.some(z => z !== q && hit(z, q))) f.push('bubbles overlap'); if ((three ? plates : [...document.querySelectorAll('.seat.opp .oname')].map(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); })).some(t => hit(q, t))) f.push('bubble on a name'); }
          for (const e of [...document.querySelectorAll(three ? '.hs3d-emote' : '.seat.opp .emote-bubble')].filter(V)) { const px = parseFloat(getComputedStyle(e).fontSize) * (parseFloat(e.style.scale) || 1), min = /[a-z]/i.test(e.textContent) ? 10.5 : 17; if (px < min) f.push('bubble too small: ' + e.textContent + ' ' + px.toFixed(1) + ' px'); }
          if (strip) { const list = strip.querySelector('.roulette-cards'); if (list.scrollHeight > list.clientHeight + 1) { f.push((three ? '3D' : '2D') + ' reveal has to scroll, above: ' + strip.dataset.hsMore); }
            { const e = strip.querySelector('.roulette-who'), g = document.createRange(); g.selectNodeContents(e); const a = g.getBoundingClientRect(), z = R(e); if (a.width > z.width + 1 || a.height > z.height + 1.5 + parseFloat(getComputedStyle(e).fontSize) * .35) f.push('name in the reveal cut'); }
            const lb0 = R(list); for (const e of strip.querySelectorAll('.roulette-card-slot')) { const q = R(e.querySelector('.card')), y = (q.top + q.bottom) / 2; if (y < lb0.top || y > lb0.bottom) continue; if (!e.contains(document.elementFromPoint((q.left + q.right) / 2, y + q.height * .08))) { f.push('middle of a card covered'); break; } }
            const cs = [...strip.querySelectorAll('.roulette-card-slot .card')].map(R), r = R(strip), bt = R(strip.querySelector('.roulette-btn')); (window.__rv = window.__rv || {})[(three ? '3D ' : '2D ') + cs.length] = Math.round(cs[0].width) + ' px, panel ' + Math.round(r.width) + 'x' + Math.round(r.height); if (Math.min(innerWidth, innerHeight) < 600 && bt.height < 43.9) f.push('reveal button ' + bt.height + ' px'); const lb = R(strip.querySelector('.roulette-cards')); if (cs.some(q => hit({ left: q.left, right: q.right, top: Math.max(q.top, lb.top), bottom: Math.min(q.bottom, lb.bottom) }, bt))) f.push('button on a card'); if ([...strip.querySelectorAll('.roulette-head *')].map(R).some(q => q.width && (q.right > r.right || q.left < r.left))) f.push('heading cut off'); } }
        const ep = document.querySelector('.emote-panel'); if (ep) { const r = R(ep), flat = three ? tags : [...document.querySelectorAll('.seat.opp .nameplate')].map(R);
          if (hand.some(h => hit(r, h))) f.push('picker on hand'); if (ctl.some(e => hit(r, R(e)))) f.push('picker on a control'); if (r.left < SAFE.left || r.right > innerWidth - SAFE.right || r.top < SAFE.top || r.bottom > innerHeight - SAFE.bottom) f.push('picker off screen or in the safe area'); { const k = flat.filter(t => hit(r, t)).length; if (k) (window.__hid = window.__hid || {})[(three ? '3D ' : '2D ') + (ep.querySelector('.gif-grid') ? 'GIFs' : 'emotes')] = k; if (k) f.push('picker on tag'); }
          for (const e of ep.querySelectorAll('.emote-tabs button, .emote-btn, .quip, .gif-tags button, .gif-cell')) { const q = R(e); if (!q.width) continue; if (Math.min(innerWidth, innerHeight) < 600 && (q.width < 43.9 || q.height < 43.9)) f.push('small picker button ' + e.textContent + ' ' + q.width + 'x' + q.height); if (e.matches('.emote-tabs button, .emote-btn, .quip') && (q.left < r.left || q.right > r.right || q.bottom > r.bottom)) f.push('picker button cut off: ' + e.textContent); } }
        return [...new Set(f)];
      }, SAFE);
      const check = async m => { for (const f of await measure()) fails.push(m + ': ' + f); cases++; };
      const shot = async m => { if (out) await p.screenshot({ path: `${out}/${W}x${H}_${m}.png` }).catch(() => {}); };
      await check('2D'); await shot('2d');
      // the game's own reveal markup with k cards
      const reveal = k => p.evaluate(k => { document.querySelector('#qa-reveal')?.remove(); const d = document.createElement('div'); d.id = 'qa-reveal'; d.className = 'roulette-overlay'; const svg = document.querySelector('.hand .hcard .card').outerHTML;
        d.innerHTML = `<div class="roulette-strip"><div class="roulette-head"><div class="roulette-title"><span class="roulette-who">Bot Thunder</span><span class="roulette-verb">flipped for</span><span class="roulette-color-pill" style="background:#e53935;color:#fff">Red</span></div><div class="roulette-meta"><span class="roulette-count">${k} / ${k}</span><span class="roulette-badge hit-badge">HIT!</span><button class="roulette-btn done">Continue</button></div></div><div class="roulette-cards">${Array.from({ length: k }, (_, i) => `<div class="roulette-card-slot${i === k - 1 ? ' is-hit' : ''}">${svg}${i === k - 1 ? '<span class="roulette-hit-tag">MATCH</span>' : ''}</div>`).join('')}</div></div>`;
        document.querySelector('.app.game').append(d); }, k);
      // a bubble on every opponent, as long as it is wanted
      const bubbles = (on, three) => p.evaluate(([on, three]) => { clearInterval(window.__bubT); document.querySelectorAll('.qa-bub').forEach(e => e.remove()); if (!on) return; const V = [['emoji', '\u{1F602}'], ['quip', 'PAYBACK'], ['emoji', '\u{1F525}'], ['quip', 'NO WAY']];
        if (three) { const go = () => window.Heapstorm3DBridge.readState().players.slice(1).forEach((q, i) => window.Heapstorm3DBridge.showEmote(q.id, ...V[i % 4])); go(); window.__bubT = setInterval(go, 1500); }
        else document.querySelectorAll('.seat.opp').forEach((s, i) => { const d = document.createElement('div'); d.className = 'qa-bub emote-bubble b-' + V[i % 4][0]; d.style.animation = 'none'; d.innerHTML = '<span>' + V[i % 4][1] + '</span>'; s.append(d); }); }, [on, three]);
      const picker = async m => { await p.locator('.quickacts .emote-open').click(); await p.waitForTimeout(400); need(await p.locator('.emote-panel').isVisible(), m + ' emote picker opens'); await check(m + ' picker'); await shot('emotes_' + m); await bubbles(1, m === '3D'); await p.waitForTimeout(350); await check(m + ' picker with bubbles'); await shot('emotes_bub_' + m); await bubbles(0); await p.locator('.emote-tabs button').nth(1).click(); await p.waitForTimeout(500); await check(m + ' GIF tab'); await shot('gifs_' + m); await p.locator('.emote-x').click(); await p.waitForTimeout(200); need(!await p.locator('.emote-panel').count(), m + ' picker closes'); need(!await p.locator('[data-hs-dock]').count(), m + ' seats go back'); };
      // 2D view: table and hand must not move while a reveal is open
      const flat = () => p.evaluate(() => ['.table.felt', '.bottomseat', '.seat.opp', '.quickacts'].filter(q => q !== '.seat.opp' || !document.querySelector('[data-hs-dock]')).map(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top].map(Math.round).join(); }).join(' ')); const still = await flat();
      for (const k of [1, 6, 14, 25]) { await reveal(k); await p.waitForTimeout(500); await check('2D reveal ' + k); const now = await flat(); need(now === still || now === still.split(' ').filter((_, i) => i !== 2).join(' '), '2D moved by reveal ' + k + ': ' + still + ' > ' + now); if (k !== 1) await shot('2d_reveal' + k); await bubbles(1, false); await p.waitForTimeout(250); await check('2D reveal ' + k + ' with bubbles'); if (k !== 1) await shot('2d_bub' + k); await bubbles(0); }
      await p.evaluate(() => document.querySelector('#qa-reveal').remove()); await p.waitForTimeout(200); need(await p.evaluate(() => [...document.querySelectorAll('.nameplate')].every(e => !e.style.translate) && !document.querySelector('[data-hs-dock]')), 'seats go back'); need(await flat() === still, 'seats back where they were'); await reveal(1);
      await p.evaluate(() => document.querySelector('#qa-reveal').remove()); await picker('2D');
      await p.locator('.hs3d-toggle').click(); await p.waitForSelector('.hs3d-badge'); await p.waitForTimeout(2500); await check('3D'); await shot('3d');
      // simulated hands
      await p.evaluate(() => { const v = window.Heapstorm3DBridge.view, u = v.update.bind(v); v.update = s => { if (window.__n) s = { ...s, hand: Array.from({ length: window.__n }, (_, i) => ({ id: 'q' + i, kind: 'number', color: ['coral', 'teal', 'violet', 'amber'][i % 4], value: i % 10, playable: i % 2 === 0 })) }; return u(s); }; });
      for (const k of [1, 2, 3, 7, 10, 14, 25]) {
        await p.evaluate(k => { window.__n = k; document.querySelector('#qa-call')?.remove(); if (k <= 2 && !document.querySelector('.quickacts .call')) { const x = document.createElement('button'); x.id = 'qa-call'; x.className = 'call'; x.textContent = '\u26C8 STORM!'; document.querySelector('.quickacts').insertBefore(x, document.querySelector('.quickacts .sort-toggle')); } }, k);
        await p.waitForTimeout(1600); await check('3D hand ' + k); if ([2, 25].includes(k)) await shot('hand' + k);
      }
      await p.evaluate(() => { window.__n = 7; document.querySelector('#qa-call')?.remove(); });
      await p.addStyleTag({ content: '.qa-noemote .emote-open{display:none!important}' }); await p.evaluate(() => document.documentElement.classList.add('qa-noemote'));   // as at the end of a round
      await p.waitForTimeout(900); await check('3D without Emote'); await p.evaluate(() => { document.documentElement.classList.remove('qa-noemote'); document.querySelector('.quickacts').getBoundingClientRect(); });
      // simulated reveals: the game's own markup with 1 to 25 cards
      for (const k of [1, 6, 14, 25]) {
        await reveal(k);
        await p.waitForTimeout(1100); await check('3D reveal ' + k); if (k !== 1) await shot('reveal' + k); await bubbles(1, true); await p.waitForTimeout(400); await check('3D reveal ' + k + ' with bubbles'); if (k !== 1) await shot('bub' + k); await bubbles(0);
      }
      await p.evaluate(() => { window.__n = 0; document.querySelector('#qa-reveal')?.remove(); });
      await p.waitForTimeout(900); await picker('3D');
      const before = await p.locator('.quickacts .sort-toggle').getAttribute('aria-pressed'); await p.locator('.quickacts .sort-toggle').click(); await p.waitForTimeout(200);
      need(await p.locator('.quickacts .sort-toggle').getAttribute('aria-pressed') !== before, 'Playable button works');
      await p.waitForTimeout(500); await check('3D after sort');
      hid = await p.evaluate(() => window.__hid || null); console.log('sizes', `${W}x${H}`, JSON.stringify(await p.evaluate(() => window.__rv)), 'bubbles', await p.evaluate(() => window.__bub));
      need(!errs.length, 'console errors ' + errs.slice(0, 3));
    } catch (e) { fails.push('EXC ' + e.message.split('\n')[0]); }
    if (fails.length) bad++; if (hid) console.log('note', `${W}x${H}`, 'open pop-up:', JSON.stringify(hid)); console.log(fails.length ? 'FAIL' : 'ok  ', `${W}x${H}`, 'opponents', n, 'cases', cases, 'errors', errs.length, fails.slice(0, 12)); await c.close();
  };
  for (let i = 0; i < RUN.length; i += 3) await Promise.all(RUN.slice(i, i + 3).map(run));
  await b.close(); process.exit(bad ? 1 : 0);
})();
