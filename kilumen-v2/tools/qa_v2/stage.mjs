// Battle stage framing at every window size: node tools/qa_v2/stage.mjs [outDir] [biomeRegex]   (KV2_PW set; KV2_SIZES as in harness.mjs, default all).
// For each backdrop: do the creatures stand on their painted pads, clear of the cards (visible pixels), and inside a side margin?
import path from 'node:path';
import { PLATFORM_BIOMES } from '../../src/battle/data/platforms.js';
process.env.KV2_SIZES ||= 'all';
const { start, sleep, tag, SIZES } = await import('./harness.mjs'), out = process.argv[2] && process.argv[2] !== '-' ? path.resolve(process.argv[2]) : null, only = new RegExp(process.argv[3] || '.');
const h = await start(); let bad = 0; const rows = [];
await Promise.all(SIZES.map(async ([w, hh]) => {
  const g = await h.open(w, hh, { lead: [{ species: 'nibbin', level: 24 }] });
  await g.page.waitForFunction(() => !!kilumen.ui.sdMod, null, { timeout: 20000 });
  const biomes = Object.entries(PLATFORM_BIOMES).map(([k, e]) => [k, e.art ? e.spots : null]);
  for (const [b, spots] of biomes) { if (!only.test(b)) continue;
    await g.ev((b) => { kilumen.ui.closeAll(); kilumen.ui.open('battle', { foe: 'brimtoad', foeLevel: 11, biome: b }); }, b);
    await g.page.waitForFunction(() => [...document.querySelectorAll('.ui-battle .b-mon')].length === 2 && [...document.querySelectorAll('.ui-battle .b-mon')].every((e) => e.dataset.box && +getComputedStyle(e).opacity > .9), null, { timeout: 15000 }).catch(() => {});
    await sleep(900); if (out) await g.shot(path.join(out, `stage_${b}_${tag([w, hh])}.png`));
    const m = await g.ev((spots) => { const R = document.querySelector('.ui-battle'), q = (s) => { const e = R.querySelector(s); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width ? r : null; }, bg = R.querySelector('.bg'), cs = getComputedStyle(bg), [bw, bh] = cs.backgroundSize.split(' ').map(parseFloat), [bx, by] = cs.backgroundPosition.split(' ').map(parseFloat);
      const vis = {}, off = {}, size = {}; for (const [k, s] of [['near', '.b-ally'], ['far', '.b-foe']]) { const img = R.querySelector(s + ' .b-mon'), r = img.getBoundingClientRect(); let b = (img.dataset.box || '0,0,1,1').split(',').map(Number); if (img.classList.contains('b-flip')) b = [1 - b[2], b[1], 1 - b[0], b[3]];
        vis[k] = { l: r.x + b[0] * r.width, r: r.x + b[2] * r.width, t: r.y + b[1] * r.height, b: r.y + b[3] * r.height }; const c = R.querySelector(s).getBoundingClientRect(); size[k] = Math.round(r.height);
        if (spots) off[k] = Math.round(Math.hypot(c.x + c.width / 2 - (bx + spots[k][0] * bw), c.bottom - (by + spots[k][1] * bh)) / innerHeight * 100); }
      const hud = ['.b-plate.foe', '.b-plate.ally', '.b-party', '.b-bottom'].map(q).filter(Boolean), cover = Object.entries(vis).filter(([, v]) => hud.some((o) => v.l < o.right && o.left < v.r && v.t < o.bottom && o.top < v.b)).map(([k]) => k);
      return { zoom: R.dataset.hudZoom, off, size, cover, margin: Math.round(Math.min(vis.near.l, innerWidth - vis.far.r) / innerWidth * 1000) / 10, gapx: Math.round((vis.far.l - vis.near.r) / innerWidth * 100) }; }, spots);
    const why = [...m.cover.map((k) => k + ' covered'), ...Object.entries(m.off).filter(([, v]) => v > 3).map(([k, v]) => `${k} ${v}% off its pad`), ...(m.margin < 3 ? [`edge margin ${m.margin}%`] : [])]; if (why.length) bad++;
    rows.push(`${why.length ? 'FAIL' : 'PASS'} ${b} ${w}x${hh} zoom ${m.zoom || '-'} size ${m.size.near}/${m.size.far} margin ${m.margin}% gap ${m.gapx}% ${why.join(', ')}`); }
  if (g.errors.length) { bad++; rows.push(`FAIL ${w}x${hh} ${g.errors.slice(0, 3)}`); } await g.ctx.close();
}));
console.log(rows.sort().join('\n')); await h.close(); process.exit(bad ? 1 : 0);
