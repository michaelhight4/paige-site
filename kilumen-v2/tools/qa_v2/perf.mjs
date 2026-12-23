// Frame check: node tools/qa_v2/perf.mjs   (KV2_PW set). 1080p: frame times while walking, long tasks on a first map visit, menu open/close time.
import { start, sleep } from './harness.mjs';
const h = await start();
try {
  const g = await h.open(1920, 1080);
  await g.ev(() => { window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) __lt.push([Math.round(e.startTime), Math.round(e.duration), (e.scripts || []).map((s) => `${s.sourceFunctionName || s.invoker} ${(s.sourceURL || '').split('/').pop().split('?')[0]} ${Math.round(s.duration)}ms`).join(' | ')]); }).observe({ type: 'long-animation-frame' }); });
  const frames = (ms) => g.ev((ms) => new Promise((res) => { const f = []; let p = performance.now(), e = p + ms; const t = (n) => { f.push(n - p); p = n; n < e ? requestAnimationFrame(t) : (f.sort((a, b) => a - b), res({ n: f.length, mid: +f[f.length >> 1].toFixed(1), p99: +f[(f.length * 0.99) | 0].toFixed(1), max: +f.at(-1).toFixed(1) })); }; requestAnimationFrame(t); }), ms);
  for (const [m, x, y] of [['brookhollow', 21, 20], ['route1', 30, 30], ['aurelith', 40, 40]]) {
    const t0 = await g.ev(() => performance.now()); await g.warp(m, x, y); for (let i = 0; i < 12; i++) { await g.page.keyboard.press('f'); await sleep(30); }
    await g.page.keyboard.down('ArrowLeft'); const first = await frames(1500); await g.page.keyboard.up('ArrowLeft'); await g.page.keyboard.down('ArrowRight'); const again = await frames(2000); await g.page.keyboard.up('ArrowRight');
    console.log(m, 'first', JSON.stringify(first), 'again', JSON.stringify(again)); console.log('  long:', (await g.ev((t) => __lt.filter((e) => e[0] > t), t0)).map((e) => `+${e[0] - Math.round(t0)} ${e[1]}ms ${e[2]}`).join('\n        '));
  }
  for (const s of ['phone', 'team', 'map', 'kilindex']) console.log('menu', s, JSON.stringify(await g.ev(async (s) => { const raf = () => new Promise((r) => requestAnimationFrame(r)); await raf(); const a = performance.now(); kilumen.ui.open(s); await raf(); await raf(); const open = performance.now() - a, b = performance.now(); kilumen.ui.closeAll(); await raf(); await raf(); return { open: Math.round(open), close: Math.round(performance.now() - b) }; }, s)));
} finally { await h.close(); }
