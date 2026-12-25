// node reveal.cjs <port> <outdir> [seconds] : plays real bot matches in the table view until a real Roulette reveal comes up, on phones and desktop, in both views.
// Checks that the reveal is visible, tells the same as the 2D one, and stays off tags, hand and buttons. Also checks the other prompts a turn needs.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out = '.', secs = '150'] = process.argv; fs.mkdirSync(out, { recursive: true });
const J = [[390, 844, 4, '3d'], [844, 390, 4, '3d'], [360, 640, 3, '3d'], [412, 915, 5, '3d'], [1366, 768, 5, '3d'], [390, 844, 4, '2d'], [1366, 768, 5, '2d'], [844, 390, 4, '2d'], [568, 320, 3, '3d'], [568, 320, 3, '2d'], [320, 568, 4, '2d'], [430, 932, 9, '2d'], [320, 568, 4, '3d'], [844, 390, 9, '2d'], [320, 568, 9, '2d'], [568, 320, 9, '2d']];
const L = process.argv[5] ? J.filter(j => j[3] === process.argv[5] || `${j[0]}x${j[1]}` === process.argv[5]) : J;   // optional: only 2d, 3d or one size
(async () => {
  let bad = 0;
  const run = async ([W, H, n, mode]) => {
    const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });   // one browser per match
    const mob = Math.min(W, H) < 600, errs = [], fails = new Set(), seen = {}; let prev = [], reveals = 0, acts = 0, last = '', games = 0, calm = '', calmRow = 0; const fxSeen = {};
    const c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: mob, isMobile: mob, deviceScaleFactor: mob ? 2 : 1 }); const tag = `${W}x${H}_${mode}`;
    try {
      const p = await c.newPage(); p.setDefaultTimeout(20000);
      p.on('console', m => (m.type() === 'error' || /WebGL|THREE|heapstorm-3d/i.test(m.text())) && errs.push(m.text())); p.on('pageerror', e => errs.push(e.message));
      await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
      const start = async () => { for (let k = 0; ; k++) try {
        await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.evaluate(m => { localStorage.setItem('hs_view_mode', m); localStorage.setItem('hs_speed', 'fast'); }, mode); await p.reload(); await p.waitForTimeout(1200);
        await p.locator('button', { hasText: /Play vs Bots/i }).first().click({ timeout: 12000 }); await p.locator('.panel.home input').first().fill('Tester', { timeout: 5000 });
        await p.locator('.panel.home button', { hasText: new RegExp('^' + n + '$') }).first().click({ timeout: 5000 }); await p.locator('button', { hasText: /Start match/i }).click({ timeout: 5000 });
        await p.waitForSelector('.app.game .hand .hcard', { timeout: 6000 }); games++;
        // after every painted frame: an effect on screen without its cut-outs?
        await p.evaluate(() => { window.__raw = []; let n = 0; const ch = new MessageChannel(); const look = () => { n++; if (document.documentElement.classList.contains('hs3d-on') && !document.querySelector('.hs3d-badge')) return;   /* 3D table still loading */ for (const e of document.querySelectorAll('.app.game>.fxlayer, body>.fly-layer, #hs-storm-vfx.on, .app.game>.celebrate')) if ((!e.matches('.fxlayer') || e.childElementCount) && !e.style.clipPath) window.__raw.push([n, e.className || e.id, [...e.children].map(c => c.className).join('/').slice(0, 80), document.querySelector('.app.game').className].join(' ')); }; ch.port1.onmessage = () => { look(); requestAnimationFrame(() => ch.port2.postMessage(0)); }; ch.port2.postMessage(0); });
        break;
      } catch (e) { if (k > 4) { await p.screenshot({ path: `${out}/${tag}_menu.png` }).catch(() => {}); throw e; } } };
      await start(); const end = Date.now() + secs * 1000;
      while (Date.now() < end && reveals < +(process.env.REVEALS || 3)) {
        const s = await p.evaluate(seenBefore => {
          const R = e => e.getBoundingClientRect(), vis = e => { if (!e) return false; const r = R(e), x = Math.max(1, Math.min(innerWidth - 2, (r.left + r.right) / 2)), y = Math.max(1, Math.min(innerHeight - 2, (r.top + r.bottom) / 2)); const t = document.elementFromPoint(x, y); return r.width > 0 && getComputedStyle(e).visibility !== 'hidden' && !!t && (e.contains(t) || t.contains(e)); };
          const hit = (a, z) => a.left < z.right - .5 && z.left < a.right - .5 && a.top < z.bottom - .5 && z.top < a.bottom - .5;
          const tap = e => { const r = R(e), o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0 }; e.dispatchEvent(new PointerEvent('pointerdown', { ...o, buttons: 1 })); e.dispatchEvent(new PointerEvent('pointerup', o)); };
          const o = { f: [] }, three = document.documentElement.classList.contains('hs3d-on'), strip = document.querySelector('.roulette-strip');
          const tags = [...document.querySelectorAll('.hs3d-badge')].map(R).filter(r => r.width), btn = [...document.querySelectorAll('.quickacts > *')].map(R).filter(r => r.width);
          let hand = null; if (three) { const v = window.Heapstorm3DBridge.view, a = v && v.freeArea(), h = document.querySelector('.hs3d-host'); if (a && a.hand && h) { const t = R(h).top; hand = { left: a.hand.left, right: a.hand.right, top: a.hand.top + t, bottom: a.hand.bottom + t }; } }
          if (hand && btn.some(r => hit(r, hand))) o.f.push('button on hand'); if (tags.some((a, i) => tags.slice(i + 1).some(z => hit(a, z)))) o.f.push('tags overlap'); if (tags.some(t => btn.some(r => hit(t, r)))) o.f.push('button on tag');
          // table and bottom row of the 2D page must stay where they are; effects must be cut out around tags, prompts and hand
          const at = ['.table.felt', '.bottomseat'].map(q => { const e = document.querySelector(q); return e ? Math.round(e.offsetTop) : 0; }).join(); o.at = at; o.row = document.querySelector('.bottomseat')?.offsetHeight;   // the game's own hand row changes its height by 2 to 18 px, also without a reveal o.reveal0 = !!strip;
          for (const [k, e] of [['card effects', document.querySelector('.app.game>.fxlayer')], ['flying card', document.querySelector('body>.fly-layer')], ['storm', document.querySelector('#hs-storm-vfx.on')], ['KO or win text', document.querySelector('.app.game>.celebrate')]]) if (e && (k !== 'card effects' || e.childElementCount)) { (o.fx = o.fx || []).push(k);
            if (three) for (const s of e.querySelectorAll('.fx-skip')) { const r = R(s), m = { left: r.left + r.width * .4, right: r.right - r.width * .4, top: r.top + r.height * .4, bottom: r.bottom - r.height * .4 }; if (tags.some(t => hit(m, t))) o.f.push('skip sign centred on a tag'); } }
          if (!three && strip) { const h = R(document.querySelector('.bottomseat .hand')), r = R(strip); if (hit(r, h)) o.f.push('2D reveal on hand'); if (btn.some(t => hit(r, t))) o.f.push('2D reveal on button');
            const nm = [...document.querySelectorAll('.seat.opp .nameplate')].map(R); if (nm.some(t => hit(r, t))) o.f.push('name under the 2D reveal'); if (nm.some((a, i) => nm.slice(i + 1).some(z => hit(a, z)))) o.f.push('2D names overlap'); }
          // 2D: the pictures, names and counts of the opponents lie on no other seat and not on the piles, in every moment of a real match
          if (!three) { const P = [...document.querySelectorAll('.seat.opp')].map(s => [...s.querySelectorAll('.avatar, .nameplate, .ocount b, .sleevefan .card, button.catch, .ko')].map(e => [e.className.baseVal || e.className || 'count', R(e)]).filter(q => q[1].width)), piles = [...document.querySelectorAll('.felt .deck-stack .card, .felt .discard .activecol')].map(R), in1 = (a, z) => hit({ left: a.left + 3, right: a.right - 3, top: a.top + 3, bottom: a.bottom - 3 }, z);   // 3 px: buttons pulse
            P.forEach((a, i) => a.forEach(([n, r]) => { P.forEach((z, j) => j !== i && z.forEach(([m, t]) => in1(r, t) && o.f.push('2D seat: ' + n + ' on ' + m))); if (!document.querySelector('.seat[data-hs-dock]') && piles.some(t => in1(r, t))) o.f.push('2D seat: ' + n + ' on the piles'); })); }
          if (strip) { const r = R(strip); if (strip.closest('.hs-small') && [...strip.querySelectorAll('.roulette-card-slot')].some(e => !e.dataset.hsCode)) o.f.push('tile without a number'); o.reveal = strip.querySelector('.roulette-head').innerText.replace(/\s+/g, ' ') + ' | cards ' + strip.querySelectorAll('.roulette-card-slot').length + (strip.querySelector('.roulette-hit-tag') ? ' MATCH' : ''); o.done = !!strip.querySelector('.roulette-btn.done'); o.shown = vis(strip);
            if (three) { if (!o.shown) o.f.push('reveal hidden'); if (hand && hit(r, hand)) o.f.push('reveal on hand'); if (tags.some(t => hit(r, t))) o.f.push('reveal on tag'); if (btn.some(t => hit(r, t))) o.f.push('reveal on button'); } return o; }
          for (const [k, q] of [['swap', '.swap-pick-prompt .spp-pick'], ['colour', '.roulette-pop .wedge'], ['wild', '.modal .panel .wedge'], ['end', '.endpanel .endbtns button']]) { const e = k === 'swap' && [...document.querySelectorAll(q + ', .pick-btn')].find(vis) || document.querySelector(q);   /* small screens, 2D: the seat cards are the Pick buttons */
            if (e) { o.prompt = k; o.promptShown = vis(e); if (k !== 'end' && o.promptShown && seenBefore.includes(k)) { if (k === 'swap') tap(e); else e.dispatchEvent(new MouseEvent('click', { bubbles: true })); o.act = 1; } return o; } }
          const h = [...document.querySelectorAll('.hand .hcard.ok, .hand .hcard.must')], e = h.find(x => /Roulette/.test(x.getAttribute('aria-label'))) || h.find(x => /7$/.test(x.getAttribute('aria-label'))) || h[0] || document.querySelector('.pile.deck3d.can');
          if (e) { tap(e); o.act = 1; } return o;
        }, Object.keys(seen));
        /* a fault counts when two samples in a row show it */ s.f.forEach(x => prev.includes(x) && fails.add(x)); prev = s.f; if (s.act) acts++; (s.fx || []).forEach(k => fxSeen[k] = (fxSeen[k] || 0) + 1);
        if (s.reveal0 && calm && mode === '2d' && s.at !== calm && s.row === calmRow) fails.add('page moved by the reveal: ' + calm + ' > ' + s.at); if (!s.reveal0) { calm = s.at; calmRow = s.row; }
        if (s.prompt) { if (!(s.prompt in seen)) { seen[s.prompt] = s.promptShown; await p.screenshot({ path: `${out}/${tag}_prompt_${s.prompt}.png` }).catch(() => {}); } else seen[s.prompt] = seen[s.prompt] || s.promptShown; if (s.prompt === 'end') { if (!s.promptShown) fails.add('round-end panel hidden');   // go on with the panel's own button
          await p.locator('.endpanel .endbtns button', { hasText: /Next Hand|New Match/ }).first().click({ timeout: 8000 }); await p.waitForFunction(() => !document.querySelector('.endpanel') && document.querySelector('.hand .hcard'), null, { timeout: 15000 }); games++; } }
        if (s.reveal) { if (s.reveal !== last) console.log('   ', tag, s.reveal); last = s.reveal; if (s.done) { reveals++; await p.screenshot({ path: `${out}/${tag}_reveal${reveals}.png` }).catch(() => {}); await p.waitForFunction(() => !document.querySelector('.roulette-strip'), null, { timeout: 8000 }).catch(() => fails.add('reveal does not close')); } }
        await p.waitForTimeout(s.reveal ? 60 : 250);
      }
      const raw = await p.evaluate(() => window.__raw); if (raw.length) fails.add(raw.length + ' frames with an effect that is not cut out: ' + raw.slice(0, 4).join(' | '));
      for (const k in seen) if (!seen[k]) fails.add('prompt never visible: ' + k);
      if (!reveals) fails.add('no Roulette reveal came up in the time given'); if (errs.length) fails.add('errors ' + errs.slice(0, 2));
    } catch (e) { fails.add('EXC ' + e.message.split('\n')[0]); }
    if (fails.size) bad++; console.log(fails.size ? 'FAIL' : 'ok  ', tag, 'opponents', n, 'games', games, 'actions', acts, 'reveals', reveals, 'prompts', JSON.stringify(seen), 'effects', JSON.stringify(fxSeen), 'errors', errs.length, [...fails]); await b.close();
  };
  for (let i = 0; i < L.length; i += 4) await Promise.all(L.slice(i, i + 4).map(run)); process.exit(bad ? 1 : 0);
})();
