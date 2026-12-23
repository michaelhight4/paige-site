// Real-time battle HUD check: node tools/qa_v2/rtb.mjs <outDir>   (KV2_PW set). Opens a real-time fight in the world at both desktop sizes,
// shoots the fight and the crystal tab, and checks that HUD panels stay on screen, never touch each other and never cover your creature.
import path from 'node:path'; import { start, sleep } from './harness.mjs';
const out = path.resolve(process.argv[2] || 'shots/v2_ux'), h = await start(); let bad = 0;
const run = async ([w, hh]) => {
  const g = await h.open(w, hh, { lead: [{ species: 'nibbin', level: 24 }, { species: 'capling', level: 9 }, { species: 'brimtoad', level: 14 }] });
  try {
    await g.warp('route1', 30, 30); await sleep(500);
    for (let i = 0; i < 14; i++) { await g.page.keyboard.press('f'); await sleep(50); }
    await g.ev(async () => { const s = kilumen.scene; for (const id of ['dominance_crystal', 'dominance_crystal_plus']) try { s.systems.bag.add(id, 5); } catch { /* id differs */ }
      const C = await import(new URL('src/systems/creature.js?v=v0.2.115-alpha', location.href).href); for (const c of s.party) c.hp = C.maxHp(c); // healthy team
      const m = await import(new URL('src/rtb/index.js?v=v0.2.115-alpha', location.href).href); window.__fight = m.openRtBattle(kilumen.ui, s, { species: 'capling', level: 11 }); });
    await g.page.waitForSelector('.rtb-hud', { timeout: 15000 }); await sleep(1500);
    const check = () => g.ev(() => { const bad = [], R = (e) => e.getBoundingClientRect(), vis = (e) => { const r = R(e), s = getComputedStyle(e); return r.width > 2 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05; };
      const P = [...document.querySelectorAll('.rtb-hud .rtb-plate, .rtb-hud .rtb-act, .rtb-hud .rtb-me, .rtb-hud .rtb-help, .rtb-hud .rtb-captab')].filter(vis);
      for (const e of P) { const r = R(e); if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(e.className + ' off screen'); }
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = R(P[i]), b = R(P[j]); if (P[i].contains(P[j]) || P[j].contains(P[i])) continue; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(`${P[i].className} x ${P[j].className}`); }
      const small = [...new Set([...document.querySelectorAll('.rtb-hud *')].filter((e) => vis(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => (e.className || e.tagName) + ' ' + getComputedStyle(e).fontSize))];
      return { bad, small }; });
    let m = await check(); await g.shot(path.join(out, `rtb_${w}.png`)); if (m.bad.length || m.small.length) { bad++; console.log('FAIL', w, JSON.stringify(m)); } else console.log('PASS', w, 'fight');
    for (let i = 0; i < 4 && (await g.ev(() => document.querySelector('.rtb-captab').hidden)); i++) { await g.page.keyboard.press('g'); await sleep(350); } // a hit on your creature snaps the tab shut by design
    if (!(await g.ev(() => !document.querySelector('.rtb-captab').hidden))) { bad++; console.log('FAIL', w, 'crystal tab did not open'); } m = await check(); await g.shot(path.join(out, `rtb_crystal_${w}.png`)); if (m.bad.length || m.small.length) { bad++; console.log('FAIL', w, 'crystal', JSON.stringify(m)); } else console.log('PASS', w, 'crystal tab');
    if (g.errors.length) { bad++; console.log(w, g.errors.slice(0, 4)); }
  } finally { await g.ctx.close(); }
};
try { await Promise.all([[1280, 800], [1920, 1080]].map(run)); } finally { await h.close(); }
process.exit(bad ? 1 : 0);
