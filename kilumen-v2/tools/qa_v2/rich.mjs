// Second screenshot tour, mid-game save (full team, coins, items, stored creatures): node tools/qa_v2/rich.mjs <outDir> [only]   (KV2_PW set).
// Covers the screens tour.mjs does not: summary, stats, coins, supply shop, heal counter, benefits, merit shop, storage, feeds, sports, rail, name entry.
// Also reports text that is cut off, text under 12 px, and items outside the window.
import path from 'node:path';
import { start, sleep, SIZES, tag } from './harness.mjs';
const out = path.resolve(process.argv[2] || 'shots/v2_ux'), only = process.argv[3] ? new RegExp(process.argv[3]) : null;
export const seed = () => {
  const s = kilumen.scene, sys = s.systems, mk = (species, level, o = {}) => { sys.party.list.push({ species, level }); const c = sys.party.list.pop(); return Object.assign(c, o); };
  return import('/kilumen-v2/src/systems/creature.js?v=v0.2.115-alpha').then(({ createCreature }) => {
    void mk; const c = (species, level, o = {}) => Object.assign(createCreature({ species, level, origin: { how: 'wild', map: 'route1' } }), o);
    s.party.splice(0, s.party.length, c('nibbin', 24), c('capling', 19, { nickname: 'Bartholomew' }), c('brimtoad', 22), c('frondlet', 17), c('nibbin', 9), c('capling', 31));
    const kinds = ['nibbin', 'capling', 'brimtoad', 'frondlet']; sys.archive.boxes = [[], []];
    for (let i = 0; i < 27; i++) sys.archive.box(0).push(c(kinds[i % 4], 5 + ((i * 7) % 40), i === 3 ? { nickname: 'Wwwwwwwwwwww' } : {})); for (let i = 0; i < 4; i++) sys.archive.box(1).push(c(kinds[i], 12));
    sys.wallet.add(123456); for (const id of Object.keys(sys.bag.items).slice(0, 60)) sys.bag.add(id, 3);
  });
};
const SCREENS = [['team'], ['summary', 1], ['qolc_stats', 1], ['pack'], ['badges'], ['shop'], ['sys_heal'], ['rt_benefits'], ['merit_shop'], ['qolc_storage'], ['contacts'], ['tasks'], ['phone'], ['controls'], ['saves'], ['options']];
const LAYERS = [['feeds', () => kilumen.feeds?.open?.()], ['cup', () => kilumen.sports?.town?.openEvent?.('fernwick')], ['tug', () => kilumen.sports?.town?.openTug?.()], ['games', () => kilumen.sports?.town?.openOlympics?.('aurelith')], ['dash', () => kilumen.sports?.openVenue?.()], ['rail', () => { kilumen.rail.openMenu(); return 1; }]];
const audit = () => { const bad = [], seen = new Set(), W = innerWidth, H = innerHeight;
  for (const e of document.querySelectorAll('body *')) { const t = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' '); if (!t) continue;
    const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || r.width < 3 || r.height < 3 || c.visibility === 'hidden' || +c.opacity === 0 || !e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    if (e.closest('.sr,[hidden],.sr-only')) continue; const top = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.x + r.width / 2)), Math.min(H - 1, Math.max(0, r.y + r.height / 2))); if (!top || !(e.contains(top) || top.contains(e))) continue;
    const say = (k) => { const m = `${k}: "${t.slice(0, 32)}" .${String(e.className).split(' ').slice(0, 2).join('.')}`; if (!seen.has(m)) { seen.add(m); bad.push(m); } };
    if (/^[a-z][a-z0-9]*[._][a-z0-9_.]*[a-z0-9]$/.test(t)) say('raw key'); if (parseFloat(c.fontSize) < 12) say(`small ${parseFloat(c.fontSize).toFixed(1)}px`); if (e.scrollWidth > e.clientWidth + 1 && c.overflowX !== 'visible' && c.display !== 'inline') say('cut'); if (r.right > W + 1 || r.left < -1) say('off side'); if (r.bottom > H + 1 || r.top < -1) if (!e.closest('.ui-scroll')) say('off end');
    // contrast against the nearest solid colour behind the text (pictures and gradients are left to the eye)
    const rgb = (v) => { const m = v.match(/[\d.]+/g)?.map(Number); return m && /^rgb/.test(v) ? [m[0], m[1], m[2], m[3] ?? 1] : null; }, lum = (p) => { const [a, b, d] = p.map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * a + .7152 * b + .0722 * d; };
    let bg = null, over = []; for (let p = e; p && !bg; p = p.parentElement) { const s = getComputedStyle(p), k = rgb(s.backgroundColor); if (s.backgroundImage !== 'none' && !(k && k[3] === 1 && p !== e)) break; if (k && k[3] === 1) bg = k; else if (k && k[3] > 0) over.push(k); }
    const fg = rgb(c.color); if (bg && fg && !(parseFloat(c.webkitTextStrokeWidth) > 1)) { for (const o of over.reverse()) bg = bg.map((v, i) => (i < 3 ? o[i] * o[3] + v * (1 - o[3]) : 1)); const f = fg.map((v, i) => (i < 3 ? v * fg[3] + bg[i] * (1 - fg[3]) : 1)), L = [lum(f.slice(0, 3)), lum(bg.slice(0, 3))].sort((x, y) => y - x), k = (L[0] + .05) / (L[1] + .05), big = parseFloat(c.fontSize) >= 24 || (parseFloat(c.fontSize) >= 18.6 && +c.fontWeight >= 700); if (k < (big ? 3 : 4.5)) say(`contrast ${k.toFixed(1)}`); } }
  return bad; };
const h = await start();
const run = async ([w, hh], group) => {
  const T = tag([w, hh]), g = await h.open(w, hh, { lead: [{ species: 'nibbin', level: 24 }] });
  const done = async (n) => { const f = await g.ev(audit); await g.shot(path.join(out, `rich_${n}_${T}.png`)); if (f.length) console.log(T, n, '\n   ' + f.slice(0, 12).join('\n   ')); if (g.errors.length) console.log(w, n, 'ERR', g.errors.splice(0).slice(0, 3)); };
  try {
    await g.page.waitForFunction(() => kilumen.qolc && kilumen.sports && kilumen.feeds && kilumen.rail, null, { timeout: 20000 }); await g.warp('brookhollow', 21, 20); await g.ev(seed);
    if (group === 'ui') for (const [n, a] of SCREENS) if (!only || only.test(n)) { await g.ev(([id, a]) => { kilumen.scene.dialog?.dismiss?.(); kilumen.ui.closeAll(); kilumen.ui.open(id, a); }, [n, a]); await sleep(550); await done(n); }
    if (group === 'layers') for (const [n, f] of LAYERS) if (!only || only.test(n)) { await g.ev(() => { kilumen.scene.dialog?.dismiss?.(); kilumen.ui.closeAll(); }); const r = await g.ev(`(async()=>{try{const v=(${f})();return typeof v}catch(e){return 'ERR '+e.message}})()`); if (/ERR|undefined/.test(r)) console.log(w, n, r); await sleep(900); await done(n); for (let i = 0; i < 4; i++) { await g.page.keyboard.press('Escape'); await sleep(280); } }
  } finally { await g.ctx.close(); }
};
if (import.meta.url.endsWith(path.basename(process.argv[1]))) try { await Promise.all(SIZES.flatMap((s) => ['ui', 'layers'].map((k) => run(s, k)))); } finally { await h.close(); }
