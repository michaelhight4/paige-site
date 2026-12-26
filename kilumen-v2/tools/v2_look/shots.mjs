// Kilumen V2 lane 1: headless screenshots of maps. Views run on a few parallel pages so a full set stays under a minute.
//   KV2_NODE=<dir with node_modules/playwright-core> node tools/v2_look/shots.mjs <outDir> [--size=1280x800] [--hour=12] [--q=extra&query] map:x:y[:facing[:tag]] ...
//   KV2_ROOT=<dir served as /> (default: the worktree root), KV2_GAME=kilumen-v2|kilumen, --grid = debug tile grid, --rtx=full|lite|off (pinned: on auto, many pages at once run slowly and switch the lighting off)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(process.env.KV2_NODE || here, 'x.js'))('playwright-core');
const ROOT = path.resolve(process.env.KV2_ROOT || path.join(here, '../../..')), GAME = process.env.KV2_GAME || 'kilumen-v2';
const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || '1']; }));
const [out, ...views] = args.filter((a) => !a.startsWith('--'));
const [w, h] = (opt.size || '1280x800').split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith(path.sep)) p += 'index.html';
  if (!p.startsWith(ROOT)) { r.writeHead(403).end(); return; }
  fs.readFile(p, (e, d) => { if (e) return r.writeHead(404).end(); if (p.endsWith('alpha.js')) d = String(d).replace('ALPHA_QUERY = keep.toString()', 'ALPHA_QUERY = raw.toString()'); // dev query params work in shots only
    r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }).end(d); });
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/${GAME}/?sw=0&save=0&timescale=0&hour=${opt.hour || 12}&audio=0&enc=0&cv=0&motion=${opt.motion || "reduce"}&weather=${opt.weather || 'clear'}&dev=1&lead=${opt.lead || 'nibbin'}&title=0${opt.battle ? "" : "&ui=0"}&${opt.q || ''}`;
const b = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errors = new Set();
const queue = [...views];
async function worker() {
  const page = await b.newPage({ viewport: { width: w, height: h } });
  await page.addInitScript(() => { try { for (const p of ['', 'kilumenv2::']) localStorage.setItem(p + 'kilumen_alpha_notice_seen.v1', '1'); } catch { /* private mode */ } });
  await page.route(/googlesyndication|google-analytics|supabase|esm\.sh/, (r) => r.abort());
  page.on('pageerror', (e) => errors.add(String(e)));
  page.on('console', (m) => { if (/^rtx look off/.test(m.text()) || (m.type() === 'error' && !/ERR_FAILED|404/.test(m.text()))) errors.add(m.text()); });
  let v, first = true;
  while ((v = queue.shift())) {
    const [map, x, y, facing = 'down', tag] = v.split(':');
    if (first) {
      await page.goto(`${base}&map=${map}&x=${x}&y=${y}&facing=${facing}`);
      await page.waitForFunction(() => window.kilumen?.ready, null, { timeout: 40000 });
      await page.evaluate(() => window.kilumen.ready);
      await page.waitForFunction(() => kilumen.scene.tileset1x, null, { timeout: 20000 }).catch(() => {});
      first = false;
    } else {
      await page.evaluate(([map, x, y, facing]) => { const s = kilumen.scene; s.fade = null; s.busy = false; s.player.locked = false; s.startWarp({ map, x: +x, y: +y, facing }, 'door'); }, [map, x, y, facing]);
      await page.waitForFunction((m) => kilumen.scene.map?.name === m && !kilumen.scene.fade, map, { timeout: 15000 }).catch(() => errors.add('warp timeout ' + map));
    }
    await sleep(700);
    await page.evaluate(([grid, rtx]) => { const s = kilumen.scene; if (s.rtx) s.rtx.mode = rtx; if (grid && s.gridfx) s.gridfx.on = true; const t = document.getElementById('toast'); if (t) t.hidden = true; document.querySelectorAll('.area-sign,#areasign,#area-sign,#dialog,.dialog').forEach((e) => e.remove()); }, [!!opt.grid, opt.rtx || 'full']);
    if (opt.battle) { // --battle=<biome>[,phase]: open a battle on that backdrop
      const [biome, ph] = String(opt.battle).split(',');
      await page.waitForFunction(() => window.kilumen?.ui?.sdReady, null, { timeout: 8000 }).catch(() => {});
      await page.evaluate(async ([b, ph]) => { const u = kilumen.ui; await u.sdReady; u.closeAll(); u.q = new URLSearchParams('phase=' + (ph || 'day')); u.open('battle', b === '1' ? {} : { biome: b }); }, [biome, ph]).catch((e) => errors.add(String(e)));
      if (!(await page.waitForSelector('.ui-battle', { timeout: 4000 }).catch(() => null))) { errors.add('no battle on ' + map); continue; } await sleep(2600);
    }
    if (opt.eval) console.log(JSON.stringify(await page.evaluate(`(${opt.eval})()`).catch((e) => String(e))));
    await sleep(120);
    await page.screenshot({ path: path.join(out, `${tag || `${map}_${x}_${y}`}.png`) });
  }
  await page.close();
}
try { await Promise.all(Array.from({ length: Math.min(+opt.jobs || 5, views.length) }, worker)); } finally { await b.close(); srv.close(); }
if (errors.size) console.log('ERRORS', [...errors].slice(0, 8));
