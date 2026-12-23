// Website label check: node tools/qa_v2/site.mjs [outDir]   (KV2_PW set). V2 must be named "Kilumen V2" and labelled "reworked without support
// for mobile, to maximize quality for players on PC" on its card and page, sit beside an unchanged V1, and send phones to the original.
import fs from 'node:fs'; import path from 'node:path'; import { start, sleep, SIZES, tag } from './harness.mjs';
const h = await start(), out = path.resolve(process.argv[2] || 'shots/v2_ux'); let bad = 0; fs.mkdirSync(out, { recursive: true });
const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'PASS' : 'FAIL'} ${n} ${v ? '' : x}`); }, LABEL = /reworked without support for mobile,? to maximize quality for players on PC/i;
const visit = async (url, o) => { const c = await h.browser.newContext(o.ctx || o), p = await c.newPage(); if (o.init) await p.addInitScript(o.init); await c.route('**/*', (r) => (r.request().url().startsWith(h.base) || /^(data|blob):/.test(r.request().url()) ? r.continue() : r.abort())); p.reqs = []; p.on('request', (r) => p.reqs.push(r.url())); await p.goto(h.base + url, { waitUntil: 'commit' }); await sleep(2500); return p; };
try {
  await Promise.all([...SIZES, [390, 844]].map(async ([w, hh]) => {
    const t = w < 500 ? 'phone' : tag([w, hh]), o = { viewport: { width: w, height: hh }, ...(w < 500 ? { isMobile: true, hasTouch: true } : {}) };
    const p = await visit('/games.html', o), cards = await p.evaluate(() => [...document.querySelectorAll('.gcard')].map((e) => e.innerText)), i = cards.findIndex((c) => /Kilumen V2/.test(c));
    ok(`${t} games page: V2 card named and labelled`, i > 0 && LABEL.test(cards[i]), JSON.stringify(cards[i])); ok(`${t} games page: V1 card right before it`, /^(?!.*V2)[\s\S]*Kilumen/.test(cards[i - 1] || ''), cards[i - 1]);
    await p.evaluate(() => [...document.querySelectorAll('.gcard')].find((e) => /Kilumen V2/.test(e.innerText)).scrollIntoView({ block: 'center' })); await sleep(700); await p.screenshot({ path: path.join(out, `site_games_${t}.png`) });
    const q = await visit('/games/kilumen-v2.html', o), hero = await q.evaluate(() => document.querySelector('.ghero').innerText); ok(`${t} game page: label under the name`, /Kilumen V2/.test(hero) && LABEL.test(hero), hero);
    ok(`${t} game page: nothing wider than the window`, await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await q.screenshot({ path: path.join(out, `site_page_${t}.png`) });
    if (w < 500) { const g = await visit('/kilumen-v2/?sw=0', o); ok('phone opening V2: note and link to the original', LABEL.test(await g.evaluate(() => document.body.innerText)) && await g.evaluate(() => !!document.querySelector('a[href="/kilumen/"]')));
      ok('phone opening V2: the game is not loaded', !g.reqs.some((u) => /src\/overworld|art\/world/.test(u)), g.reqs.length + ' requests'); await g.screenshot({ path: path.join(out, 'site_note_phone.png') }); }
  }));
  const opens = async (n, url, o) => { const p = await visit(url, o); ok(n, await p.waitForFunction(() => window.kilumen?.uiReady, null, { timeout: 25000 }).then(() => true, () => false)); };
  await Promise.all([opens('PC opening V2: the game opens', '/kilumen-v2/?sw=0', { ctx: {} }),
    opens('touch-screen laptop with a mouse: the game opens', '/kilumen-v2/?sw=0', { ctx: {}, init: () => { const m = window.matchMedia.bind(window); window.matchMedia = (q) => (/pointer: (coarse|fine)/.test(q) ? { matches: true, addEventListener() {}, addListener() {} } : m(q)); } }),
    opens('phone, "Open V2 anyway": the game opens', '/kilumen-v2/?sw=0&pc=1', { ctx: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true } })]);
} finally { await h.close(); }
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
