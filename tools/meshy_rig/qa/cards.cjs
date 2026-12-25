// node cards.cjs <port> <outdir> [WxH,...] : every card must show the same face in the table view (3D) as in the 2D view.
// 1. Faces: the deck in the game bundle is the list of cards, so a new kind of card is tested without a change here. Each card is drawn by the game's own 2D card component
//    and by the 3D face painter (through its label, like in a match) and the two pictures are compared: whole card, middle (logo and name) and corner separately.
//    Each 3D face must also be closest to its own 2D card and not to another one, and no two different cards may share a 3D face.
// 2. Matches on phones and desktop: a dealt hand with every special card, the discard pile with the cards under it, a real Color Swap (new colours in the hand), a real
//    Roulette reveal and the opponents' fans (backs only). The textures on the 3D cards are compared with the 2D cards on the page.
// Sleeves and the round edge of the 3D cards: sleeves.cjs.
// REPORT=1 : only list the differences, exit code 0 (for a look at an older version). The page is patched in this browser only, to reach the card component and to deal the cards.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out = 'cards_out', sizes = '1366x768,390x844,844x390'] = process.argv; fs.mkdirSync(out, { recursive: true });
// Limits: share of pixels that clearly differ. The same drawing gives about 0 (edge smoothing only); another logo gives 5 % and more in the middle.
const LIMIT = { all: 0.01, mid: 0.015, corner: 0.03 };
(async () => {
  const launch = () => chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let b = await launch(), bad = 0;
  const say = (ok, m) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', m); };
  const open = async (W, H, errs) => {
    const mob = Math.min(W, H) < 600, c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: mob ? 2 : 1, hasTouch: mob, isMobile: mob }), p = await c.newPage(); p.setDefaultTimeout(20000);
    p.on('console', m => (m.type() === 'error' || /heapstorm-3d|THREE|WebGL|GLTF/i.test(m.text())) && errs.push(m.text())); p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('response', r => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
    const patch = (url, pairs) => c.route(url, async r => { const f = await r.fetch(); let t = await f.text(); for (const [a, z] of pairs) { if (!t.includes(a)) throw new Error('cards.cjs: patch point not found: ' + a); t = t.replace(a, () => z); } await r.fulfill({ response: f, body: t }); });
    // Wa: 2D card component, _s: card back, qv: the deck, zf: card label, gx: deals a round
    await patch(/\/assets\/index-.*\.js/, [['function gx(', 'function gx(...a){const c=gx0(...a);window.__deal&&window.__deal(c);return c}function gx0('], ['P1.createRoot(document.getElementById("root"))', 'window.__cards={svg(card){const d=document.createElement("div");const r=P1.createRoot(d);ab.flushSync(()=>r.render(card?f.jsx(Wa,{card,size:256}):f.jsx(_s,{size:256})));const s=new XMLSerializer().serializeToString(d.firstChild);r.unmount();return s},back(){return this.svg(null)},deck:()=>qv(),label:zf};P1.createRoot(document.getElementById("root"))']]);
    await patch(/heapstorm-3d-bridge\.js/, [['window.Heapstorm3DBridge = {', 'window.Heapstorm3DBridge = { __parse: parseLabel,']]);
    await patch(/3d\/heapstorm-3d\.js/, [['const api = {', 'const api = { __qa: () => ({ hand: state.handCards, discard: piles.discard.children, seats: [...state.seats.values()] }),']]);
    await c.addInitScript(() => {
      const paint = async svg => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await i.decode(); const cv = document.createElement('canvas'); cv.width = 256; cv.height = 384; cv.getContext('2d').drawImage(i, 0, 0, 256, 384); return cv; };
      const px = cv => cv.getContext('2d').getImageData(0, 0, 256, 384).data;
      // share of clearly different pixels in the whole card, the middle (logo and name) and the two corners
      const diff = (a, z) => { const n = { all: 0, mid: 0, corner: 0 }, t = { all: 0, mid: 0, corner: 0 };
        for (let y = 0; y < 384; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; if (a[i + 3] < 250) continue;   // outside the round edge there is no card, see sleeves.cjs
          const d = Math.max(Math.abs(a[i] - z[i]), Math.abs(a[i + 1] - z[i + 1]), Math.abs(a[i + 2] - z[i + 2]), Math.abs(a[i + 3] - z[i + 3])) > 72, in_ = [['all', true], ['mid', x > 14 && x < 242 && y > 100 && y < 312], ['corner', x > 20 && x < 118 && y > 20 && y < 102 || x > 138 && x < 236 && y > 282 && y < 364]];
          for (const [k, on] of in_) if (on) { t[k]++; if (d) n[k]++; } }
        return { all: n.all / t.all, mid: n.mid / t.mid, corner: n.corner / t.corner }; };
      window.__qa = { paint, px, diff };
    });
    return { c, p };
  };
  const over = d => Object.keys(LIMIT).filter(k => d[k] > LIMIT[k]).map(k => k + ' ' + (d[k] * 100).toFixed(1) + '%');
  const pct = d => ['all', 'mid', 'corner'].map(k => k + ' ' + (d[k] * 100).toFixed(1) + '%').join(', ');
  // ---- 1. faces
  try {
    const errs = [], { c, p } = await open(1366, 768, errs); await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.waitForFunction(() => window.__cards && window.Heapstorm3DBridge);
    const res = await p.evaluate(async () => {
      const src = (await (await fetch('/heapstorm/3d/heapstorm-3d-bridge.js')).text()).match(/3d\/heapstorm-3d\.js\?v=[^']*/)[0], mod = await import('/heapstorm/' + src), Q = window.__qa;
      const seen = new Map(); for (const d of window.__cards.deck()) { const k = [d.kind, d.color, d.value ?? ''].join(':'); if (!seen.has(k)) seen.set(k, d); }
      const rows = [], sheet = [];
      for (const [key, card] of seen) { const label = window.__cards.label(card), svg = window.__cards.svg(card), as = window.Heapstorm3DBridge.__parse(label, 'x'), a = await Q.paint(svg), z = document.createElement('canvas'); z.width = 256; z.height = 384; mod.drawCardFace(z.getContext('2d'), as);
        rows.push({ key, kind: card.kind, label, as: [as.kind, as.color, as.value ?? ''].join(':'), a: Q.px(a), z: Q.px(z) }); if (card.kind !== 'number' && (!card.color || card.color === 'teal') || card.kind === 'number' && card.color === 'teal' && [0, 7].includes(card.value)) sheet.push([label, a, z]); }
      const res = rows.map(r => { const own = Q.diff(r.a, r.z); let near = null; for (const o of rows) if (o !== r) { const d = Q.diff(o.a, r.z).all; if (!near || d < near.d) near = { d, key: o.key }; } const twin = rows.find(o => o !== r && Q.diff(o.z, r.z).all < 0.002); return { key: r.key, kind: r.kind, label: r.label, as: r.as, own, near, twin: twin && twin.key }; });
      const ba = await Q.paint(window.__cards.back()), bz = document.createElement('canvas'); bz.width = 256; bz.height = 384; mod.drawCardBack(bz.getContext('2d')); const back = Q.diff(Q.px(ba), Q.px(bz)); sheet.push(['Card back', ba, bz]);
      const odd = ['Wild Draw 12', 'Red Thunder', 'Storm Mix'].map(l => window.Heapstorm3DBridge.__parse(l, 'x')).filter(c => c.kind !== 'unknown' || !c.name).length;   // cards nobody has drawn yet must not pass for a number
      const S = document.createElement('canvas'); S.width = 20 + sheet.length * 176; S.height = 590; const x = S.getContext('2d'); x.fillStyle = '#0c1020'; x.fillRect(0, 0, S.width, S.height); x.fillStyle = '#fff'; x.font = '700 13px system-ui'; x.fillText('top: 2D view, bottom: 3D card face', 20, 18);
      sheet.forEach(([l, a, z], i) => { x.drawImage(a, 20 + i * 176, 28, 164, 246); x.drawImage(z, 20 + i * 176, 316, 164, 246); x.fillText(l.slice(0, 24), 20 + i * 176, 298); });
      return { res, back, odd, sheet: S.toDataURL('image/png') };
    });
    fs.writeFileSync(out + '/faces.png', Buffer.from(res.sheet.split(',')[1], 'base64'));
    const kinds = new Map(); for (const r of res.res) { const f = []; if (r.as !== r.key) f.push('read as ' + r.as); const o = over(r.own); if (o.length) f.push('differs: ' + o.join(', ')); if (r.near.d <= r.own.all) f.push('looks more like ' + r.near.key); if (r.twin) f.push('same 3D face as ' + r.twin); if (!kinds.has(r.kind)) kinds.set(r.kind, { n: 0, f: [], worst: { all: 0, mid: 0, corner: 0 } }); const k = kinds.get(r.kind); k.n++; for (const q in k.worst) k.worst[q] = Math.max(k.worst[q], r.own[q]); f.forEach(m => k.f.push(r.label + ' ' + m)); }
    for (const [k, v] of kinds) say(!v.f.length, `face ${k.padEnd(13)} ${String(v.n).padStart(2)} cards, largest difference: ${pct(v.worst)} ${v.f.slice(0, 2).join(' | ')}`);
    say(!over(res.back).length, 'card back, difference: ' + pct(res.back)); say(!res.odd, 'unknown cards show their name, not a number');
    say(kinds.size >= 14 && res.res.length >= 74, `cards tested: ${res.res.length}, kinds: ${kinds.size}`); say(!errs.length, 'faces: console errors ' + errs.length + ' ' + errs.slice(0, 3)); await c.close();
  } catch (e) { say(false, 'EXC faces ' + e.message.split('\n')[0]); }
  // ---- 2. matches
  const tap = (p, q) => p.evaluate(q => { const e = typeof q === 'string' ? document.querySelector(q) : null; if (!e) return false; const r = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0 }; e.dispatchEvent(new PointerEvent('pointerdown', { ...o, buttons: 1 })); e.dispatchEvent(new PointerEvent('pointerup', o)); return true; }, q);
  // the 3D cards on the table against the 2D cards on the page
  const compare = p => p.evaluate(async () => {
    const Q = window.__qa, v = window.Heapstorm3DBridge.view.__qa(), f = [], seen = [], el = e => { const s = e.matches('svg') ? e : e.querySelector('svg.card'), k = s.cloneNode(true); k.setAttribute('width', 256); k.setAttribute('height', 384); k.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); k.removeAttribute('class'); return { label: s.getAttribute('aria-label'), svg: new XMLSerializer().serializeToString(k) }; };
    const one = async (where, dom, mesh) => { if (!mesh) return f.push(where + ': no 3D card'); const q = el(dom); seen.push(q.label); const d = Q.diff(Q.px(await Q.paint(q.svg)), Q.px(mesh.material[4].map.image)); if (d.all > .01 || d.mid > .015 || d.corner > .03) f.push(`${where} ${q.label}: 3D shows ${mesh.userData.card.kind}/${mesh.userData.card.color}, differs ${(d.mid * 100).toFixed(1)}% in the middle`); };
    const dom = [...document.querySelectorAll('.hand .hcard')]; if (dom.length !== v.hand.length) f.push('hand 2D ' + dom.length + ' cards, 3D ' + v.hand.length);
    for (const e of dom) await one('hand', e, v.hand.find(m => m.userData.cardId === e.dataset.card));
    const under = [...document.querySelectorAll('.discard .under')], pile = [...v.discard]; if (pile.length !== under.length + 1) f.push('discard 2D ' + (under.length + 1) + ', 3D ' + pile.length);
    for (let i = 0; i < under.length; i++) await one('under the top card', under[i], pile[i]); await one('discard', document.querySelector('.discard .pop'), pile[pile.length - 1]);
    let fans = 0; for (const s of v.seats) s.root.traverse(o => { if (o.userData && 'card' in o.userData) { fans++; if (o.userData.card) f.push('an opponent\'s card shows its face'); } });
    return { f, seen, fans };
  });
  const HANDS = { a: [['colorSwap'], ['wildRoulette'], ['handReset'], ['wildRevDraw4'], ['wildDraw6'], ['wildDraw10'], ['number', 'coral', 7]], b: [['skip', 'teal'], ['reverse', 'coral'], ['draw2', 'violet'], ['draw4', 'amber'], ['discardAll', 'teal'], ['universalDump', 'coral'], ['skipAll', 'violet'], ['number', 'amber', 3]] };
  for (const [W, H] of sizes.split(',').map(s => s.split('x').map(Number))) for (const set of ['a', 'b']) {
    const tag = `${W}x${H}_${set === 'a' ? 'wild' : 'colour'}`, errs = [], fails = []; let c;
    if (process.env.ONLY && !tag.includes(process.env.ONLY)) continue;
    await b.close(); b = await launch();   // a fresh browser for each match
    try {
      const o = await open(W, H, errs); c = o.c; const p = o.p;
      await c.addInitScript(list => { window.__deal = g => { const all = g.drawPile, take = ([k, col = null, val]) => { const i = all.findIndex(d => d.kind === k && d.color === col && (val === undefined || d.value === val)); return i < 0 ? null : all.splice(i, 1)[0]; };
        const me = g.players[0]; all.unshift(...me.hand.splice(0));
        for (const q of list) { let d = take(q); if (!d) for (const o of g.players.slice(1)) { const i = o.hand.findIndex(d => d.kind === q[0] && d.color === (q[1] ?? null) && (q[2] === undefined || d.value === q[2])); if (i >= 0) { d = o.hand.splice(i, 1, all.shift())[0]; break; } } me.hand.push(d); }   // an opponent holds it: exchanged
        g.current = 0; }; }, HANDS[set]);
      for (let k = 0; ; k++) try { await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.evaluate(() => localStorage.setItem('hs_view_mode', '2d')); await p.waitForTimeout(900); await p.locator('button', { hasText: /Play vs Bots/i }).first().click({ timeout: 6000 }); await p.locator('.panel.home input').first().fill('Tester', { timeout: 5000 }); await p.locator('.panel.home button', { hasText: /^3$/ }).first().click({ timeout: 5000 }); await p.locator('button', { hasText: /Start match/i }).click({ timeout: 5000 }); await p.waitForSelector('.app.game .hand .hcard', { timeout: 6000 }); break; } catch (e) { if (k > 3) throw e; }
      await p.mouse.move(2, 2); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${tag}_2d.png` });
      await p.locator('.hs3d-toggle').click(); await p.waitForFunction(() => window.Heapstorm3DBridge.view && window.Heapstorm3DBridge.view.__qa().hand.length); await p.waitForTimeout(3000); await p.screenshot({ path: `${out}/${tag}_3d.png` });
      const run = async m => { const r = await compare(p); r.f.forEach(x => fails.push(m + ': ' + x)); return r; };
      const first = await run('dealt'); if (first.seen.length < HANDS[set].length + 1) fails.push('only ' + first.seen.length + ' cards compared'); if (!first.fans) fails.push('no opponent cards');
      const colour = col => p.evaluate(c => { const e = [...document.querySelectorAll('.roulette-pop button, .modal button, .modal [role=button], .modal path, .modal g')].find(e => new RegExp(c, 'i').test((e.getAttribute('aria-label') || '') + e.textContent)); if (e) { const o = { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); e.dispatchEvent(new MouseEvent('click', o)); } }, col);
      const inHand = async (re, col) => { const id = await p.evaluate(s => { const e = [...document.querySelectorAll('.hand .hcard.ok')].find(e => new RegExp(s).test(e.getAttribute('aria-label'))); return e && e.dataset.card; }, re); if (!id) return false; await tap(p, `.hand .hcard[data-card="${id}"]`); await p.waitForTimeout(500); if (col) { await p.waitForSelector('.modal', { timeout: 4000 }).catch(() => {}); await colour(col); } await p.waitForTimeout(900); return true; };
      if (set === 'a') { if (!await inHand('Color Swap', 'Red')) fails.push('Color Swap cannot be played'); if (!/Color Swap/.test(await p.evaluate(() => [...document.querySelectorAll('.discard [aria-label]')].map(e => e.getAttribute('aria-label')).join()))) fails.push('Color Swap not on the discard pile'); await run('after Color Swap'); await p.screenshot({ path: `${out}/${tag}_3d_swap_played.png` }); }
      // some more turns, each state compared
      let turns = 0, shown = 0, last = 0; for (const t0 = Date.now(); Date.now() - t0 < 14000 || set === 'a' && !shown && Date.now() - t0 < 60000;) { await p.waitForTimeout(700);
        // the Roulette reveal lies over the table: its cards must be the ones the 3D faces show
        const rv = await p.evaluate(async () => { const c = [...document.querySelectorAll('.roulette-card-slot svg.card')]; if (!c.length) return null; const Q = window.__qa, src = performance.getEntriesByType('resource').map(e => e.name).find(n => /3d\/heapstorm-3d\.js/.test(n)), mod = await import(src), f = [];
          for (const e of c) { const k = e.cloneNode(true); k.setAttribute('width', 256); k.setAttribute('height', 384); k.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); k.removeAttribute('class'); const z = document.createElement('canvas'); z.width = 256; z.height = 384; mod.drawCardFace(z.getContext('2d'), window.Heapstorm3DBridge.__parse(e.getAttribute('aria-label'), 'x')); if (Q.diff(Q.px(await Q.paint(new XMLSerializer().serializeToString(k))), Q.px(z)).mid > .015) f.push('reveal: ' + e.getAttribute('aria-label') + ' differs'); } return { f, n: c.length }; });
        if (rv) { fails.push(...rv.f); shown = Math.max(shown, rv.n); if (rv.n > last) await p.screenshot({ path: `${out}/${tag}_3d_reveal.png` }); last = rv.n; } if (await p.evaluate(() => !!document.querySelector('.modal,.roulette-pop'))) await colour('Red'); await tap(p, '.swap-pick-prompt .spp-pick') || await tap(p, '.endpanel .endbtns button') || await tap(p, '.hand .hcard.ok[aria-label*=Roulette]') || await tap(p, '.hand .hcard.ok, .hand .hcard.must') || await tap(p, '.pile.deck3d.can'); await p.waitForTimeout(150); if (!await p.evaluate(() => !!(window.Heapstorm3DBridge.view && document.querySelector('.discard .pop')))) continue; const again = await compare(p); if (again.f.length) { await p.waitForTimeout(900); await run('turn ' + turns); } turns++; }
      if (set === 'a' && !shown) fails.push('no Roulette reveal came up'); if (turns < 5) fails.push('only ' + turns + ' states compared'); if (errs.length) fails.push('console errors ' + errs.slice(0, 3));
      say(!fails.length, `match ${tag}: ${first.seen.length} cards at the start, ${first.fans} opponent cards (backs), ${turns} later states, ${shown} reveal cards, console errors ${errs.length} ${[...new Set(fails)].slice(0, 6).join(' | ')}`);
    } catch (e) { say(false, `EXC ${tag} ` + e.message.split('\n')[0]); }
    if (c) await c.close();
  }
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad && !process.env.REPORT ? 1 : 0);
})();
