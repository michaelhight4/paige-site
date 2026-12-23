// Kilumen V2: frame cost of the world renderer. node tools/v2_look/perf.mjs map:x:y ... (KV2_NODE, KV2_GAME, KV2_ROOT as in shots.mjs)
import { spawnSync } from 'node:child_process';
const js = `() => { const s = kilumen.scene, r = s.renderer, d = r.draw.bind(r), t = []; return new Promise((ok) => { let n = 0; r.draw = (...a) => { const q = performance.now(); const o = d(...a); t.push(performance.now() - q); if (++n === 90) { r.draw = d; t.sort((x, y) => x - y); ok({ map: s.map.name, median: +t[45].toFixed(2), p95: +t[85].toFixed(2) }); } return o; }; }); }`;
const r = spawnSync(process.execPath, [new URL('./shots.mjs', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'), process.env.TEMP + '/kv2_perf', '--jobs=1', '--motion=full', '--eval=' + js, ...process.argv.slice(2)], { encoding: 'utf8' });
console.log(r.stdout, r.stderr);
