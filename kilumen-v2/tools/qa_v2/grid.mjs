// Grid and walk-behind shots (vault rules 8 and 9): node tools/qa_v2/grid.mjs <outDir> [only]   (KV2_PW set, see harness.mjs)
// Each spot is shot clean and with the debug grid: red = solid, green = door, dashed cyan = open square behind a roof,
// white box = the square an actor belongs to, red dot = feet. Also checks every actor rests centred on one open square.
import path from 'node:path';
import { start, sleep } from './harness.mjs';
const out = path.resolve(process.argv[2] || 'shots/v2_ux'), only = process.argv[3] ? new RegExp(process.argv[3]) : null;
const SPOTS = [['roof', 'brookhollow', null, 'house_player'], ['tree', 'route1', null, 'tree_top'], ['town', 'brookhollow', [21, 20]], ['city', 'aurelith', null, 'x_city_capitol'], ['inside', 'house_1f', [5, 6]], ['shop', 'shop_int', [5, 6]]];
const h = await start(); let bad = 0;
const run = async ([w, hh], spot) => {
  if (only && !only.test(spot[0])) return;
  const g = await h.open(w, hh);
  try {
    for (const [n, map, at, behind] of [spot]) {
      await g.warp(map, ...(at || [21, 20]));
      if (behind) { // stand behind the first such object
        const p = await g.ev((behind) => { const m = kilumen.scene.map, by = kilumen.scene.tilesetIndex.byId, W = m.width;
          if (behind === 'tree_top') { for (let y = 8; y < m.height - 8; y++) for (let x = 12; x < W - 12; x++) if (/tree.*_top$/.test(by.get(m.tile('overlay', x, y))?.name || '') && m.code(x, y) === 0 && m.code(x, y - 1) === 0) return [x, y]; return null; }
          const was = m.builtCollision, c = []; was.forEach((row, y) => row.forEach((v, x) => { if (v === 1 && m.code(x, y) === 0 && by.get(m.tile('decoration', x, y))?.name.startsWith(behind)) c.push(y * W + x); })); const k = c[c.length >> 1]; return k == null ? null : [k % W, (k / W) | 0]; }, behind);
        if (!p) { console.log('SKIP', w, n, 'no open square behind it (base-only collision not on this branch)'); continue; }
        await g.warp(map, ...p);
      }
      for (let i = 0; i < 16; i++) { await g.page.keyboard.press('f'); await sleep(50); } await sleep(500); await g.shot(path.join(out, `grid_${n}_${w}.png`));
      const off = await g.ev(() => { const s = kilumen.scene, all = [['player', s.player], ...[...(s.npcs?.values?.() || s.npcs?.list || [])].map((n) => [n.id || 'npc', n])];
        return all.filter(([, a]) => { const p = a?.pixel?.(1); return p && !(a.moving || a.mover?.moving || a.still === false) && (p.x % 64 || p.y % 64); }).map(([id]) => id); });
      if (off.length) { bad++; console.log('FAIL', w, n, 'not centred on a square:', off.join(' ')); } else console.log('PASS', w, n);
      await g.ev(() => { kilumen.scene.debug = 'grid'; }); await sleep(250); await g.shot(path.join(out, `grid_${n}_debug_${w}.png`)); await g.ev(() => { kilumen.scene.debug = false; });
    }
    if (g.errors.length) { bad++; console.log(w, g.errors.slice(0, 6)); }
  } finally { await g.ctx.close(); }
};
// one page per spot and size, four at a time
const jobs = [[1280, 800], [1920, 1080]].flatMap((s) => SPOTS.map((p) => [s, p]));
try { await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await run(...j); })); } finally { await h.close(); }
process.exitCode = bad ? 1 : 0;
