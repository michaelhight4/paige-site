// Screenshot tour: node tools/qa_v2/tour.mjs <outDir> [only]   (KV2_PW set, see harness.mjs). Each size runs in its own page, in parallel.
import path from 'node:path';
import { start, sleep, SIZES, tag } from './harness.mjs';
const out = path.resolve(process.argv[2] || 'shots/v2_ux'), only = process.argv[3] ? new RegExp(process.argv[3]) : null;
const MAPS = [['town', 'brookhollow', 21, 20], ['edge', 'brookhollow', 3, 43], ['house', 'house_1f', 5, 6], ['route', 'route1', 30, 30], ['shop', 'shop_int', 5, 6]];
const SCREENS = ['phone', 'team', 'pack', 'kilindex', 'tasks', 'map', 'options', 'save', 'contacts', 'qolc_storage'];
const h = await start();
const run = async ([w, hh], group) => {
  const T = tag([w, hh]), g = await h.open(w, hh), want = (n) => !only || only.test(n);
  try {
    if (group === 'maps') for (const [n, m, x, y] of MAPS) if (want(n)) { await g.warp(m, x, y); await sleep(700); for (let i = 0; i < 3; i++) { await g.page.keyboard.press('f'); await sleep(60); } await g.shot(path.join(out, `${n}_${T}.png`)); }
    if (group === 'ui') for (const n of SCREENS) if (want('ui_' + n)) { await g.ev((id) => { kilumen.ui.closeAll(); kilumen.ui.open(id); }, n); await sleep(600); await g.shot(path.join(out, `ui_${n}_${T}.png`)); if (n === 'save') { await g.page.keyboard.press('Escape'); await sleep(300); } }
    if (group === 'maps') { await g.ev(() => kilumen.scene.rtx?.setMode('full', false)); await sleep(900); if (await g.ev(() => !!kilumen.scene.rtx?.failed)) { process.exitCode = 1; console.log('FAIL', T, 'RTX look does not start (shader error?)'); } }
    if (g.errors.length) console.log(w, group, g.errors.slice(0, 6));
  } finally { await g.ctx.close(); }
};
try { await Promise.all(SIZES.flatMap((s) => ['maps', 'ui'].map((k) => run(s, k)))); } finally { await h.close(); }
