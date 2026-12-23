// Battle HUD check: node tools/qa_v2/battle.mjs <outDir> [biomeRegex]   (KV2_PW set). Opens real turn-based battles at both desktop
// sizes, takes a shot of the command and skill menus, and measures that no card or panel covers a creature.
import path from 'node:path';
import { start, sleep, SIZES, tag } from './harness.mjs';
const out = path.resolve(process.argv[2] || 'shots/v2_ux'), only = process.argv[3] ? new RegExp(process.argv[3]) : null;
const CASES = [['grass', 'capling', {}], ['cave', 'brimtoad', {}], ['water', 'nibbin', {}], ['snow', 'frondlet', { trainer: true }]].filter(([b]) => !only || only.test(b));
const h = await start(); let bad = 0;
const run = async ([w, hh], [biome, foe, extra]) => {
  const T = tag([w, hh]), g = await h.open(w, hh, { lead: [{ species: 'nibbin', level: 24 }, { species: 'capling', level: 9 }, { species: 'brimtoad', level: 14 }] });
  try {
    await g.page.waitForFunction(() => !!kilumen.ui.sdMod, null, { timeout: 20000 }); // the real battle module, not the old demo shell
    await g.ev(([foe, biome, extra]) => { kilumen.ui.closeAll(); kilumen.ui.open('battle', { foe, foeLevel: 11, biome, ...extra }); }, [foe, biome, extra]);
    const ready = () => g.ev(() => { const c = document.querySelector('.ui-battle .b-cmds'); return !!c && !c.hidden && c.children.length > 0 && c.getBoundingClientRect().height > 0; });
    for (let i = 0; i < 60 && !(await ready()); i++) { await g.page.keyboard.press('f'); await sleep(200); }
    await sleep(700); await g.shot(path.join(out, `battle_${biome}_${T}.png`));
    const m = await g.ev(() => { const q = (s) => { const e = document.querySelector('.ui-battle ' + s); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
      const hit = (a, b) => a && b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1, vis = (s) => { const r = q(s), e = document.querySelector('.ui-battle ' + s); if (!r) return r; let b = (e.dataset.box || '0,0,1,1').split(',').map(Number); if (e.classList.contains('b-flip')) b = [1 - b[2], b[1], 1 - b[0], b[3]]; const w = r.r - r.l, h = r.b - r.t; return { l: r.l + b[0] * w, r: r.l + b[2] * w, t: r.t + b[1] * h, b: r.t + b[3] * h }; }, // the visible pixels, not the picture's clear margins
        mon = { foe: vis('.b-foe .b-mon'), ally: vis('.b-ally .b-mon') }, hud = { foeCard: q('.b-plate.foe'), allyCard: q('.b-plate.ally'), panel: q('.b-bottom') }, bad = [];
      for (const [a, r] of Object.entries(mon)) { if (!r) bad.push(a + ' missing'); for (const [b, o] of Object.entries(hud)) if (hit(r, o)) bad.push(`${b} over ${a}`); if (r && (r.l < 0 || r.t < 0 || r.r > innerWidth || r.b > innerHeight)) bad.push(a + ' off screen'); }
      if (hit(hud.foeCard, hud.allyCard)) bad.push('cards touch');
      const cut = [...document.querySelectorAll('.ui-battle .b-cmds *, .ui-battle .b-plate *')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && e.clientWidth).map((e) => e.textContent.slice(0, 20)); return { bad, cut }; });
    if (m.bad.length || m.cut.length) { bad++; console.log('FAIL', biome, T, JSON.stringify(m)); } else console.log('PASS', biome, T);
    await g.page.keyboard.press('f'); await sleep(600); await g.shot(path.join(out, `battle_${biome}_skills_${T}.png`));
    if (g.errors.length) { bad++; console.log(biome, w, g.errors.slice(0, 4)); }
  } finally { await g.ctx.close(); }
};
try { for (const s of SIZES) await Promise.all(CASES.map((c) => run(s, c))); } finally { await h.close(); }
process.exit(bad ? 1 : 0);
