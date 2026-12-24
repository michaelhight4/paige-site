// Kilumen V2 QA harness (lane 3): serves the worktree root, opens the real game in the installed Chrome and gives small helpers.
// Playwright is not a repo dependency: point KV2_PW at a folder that has node_modules/playwright-core
//   (npm i playwright-core in any temp folder), e.g.  KV2_PW=C:/tmp/pw node tools/qa_v2/shots.mjs
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const SITE = path.resolve(GAME, '..');
/** Window sizes to check. Default: the two shot sizes. KV2_SIZES=all is every size the vault names; or a list such as 1366x768,2560x1440. */
export const SIZES = (process.env.KV2_SIZES === 'all' ? '1280x720,1280x800,1366x768,1920x1080,2560x1440' : process.env.KV2_SIZES || '1280x800,1920x1080').split(',').map((s) => s.split('x').map(Number));
/** File tag of a size: its width, plus the height for 1280x720 (1280 alone is 1280x800). */
export const tag = ([w, h]) => (w === 1280 && h !== 800 ? `${w}x${h}` : `${w}`);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', ico: 'image/x-icon', woff2: 'font/woff2' };

function serve() {
  const sv = http.createServer((q, r) => {
    let f = path.join(SITE, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(SITE)) { r.writeHead(403).end(); return; }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'content-type': MIME[path.extname(f).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(r);
  });
  return new Promise((res) => sv.listen(0, '127.0.0.1', () => res(sv)));
}

async function chromium() {
  const dir = process.env.KV2_PW; if (!dir) throw new Error('set KV2_PW to a folder with node_modules/playwright-core');
  const m = await import(pathToFileURL(createRequire(path.join(path.resolve(dir), 'x.js')).resolve('playwright-core')).href);
  return (m.chromium || m.default.chromium).launch({ channel: process.env.KV2_CHANNEL || 'chrome', args: ['--mute-audio'] });
}

/** Flags of a mid-game save: no opening gates, run shoes on. */
export const MID_FLAGS = ['job_briefed', 'open2_active', 'open2_done', 'flg_promoted', 'has_run_shoes', 'starter_chosen'];

export async function start() {
  const sv = await serve(), base = `http://127.0.0.1:${sv.address().port}`, browser = await chromium();
  // a crashed tab says why. 0xc0000005 at the end of a run started with Git Bash `timeout` is not the game: timeout kills the browsers first (a blank page does it too)
  const cdp = await browser.newBrowserCDPSession().catch(() => null); cdp?.on('Target.targetCrashed', (e) => console.log('TAB CRASHED', e.status, '0x' + (e.errorCode >>> 0).toString(16))); await cdp?.send('Target.setDiscoverTargets', { discover: true }).catch(() => {});
  const close = async () => { await browser.close(); sv.close(); };
  /** Open the game at w x h. opts: {title: keep the title open, enc: wild battles on, lead, hour, context}. */
  const open = async (w = 1280, h = 800, o = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(o.context || {}) }), page = await ctx.newPage(), errors = [];
    // off-site requests (ads, analytics, cloud) stay off: this harness only ever talks to the local server
    await ctx.route('**/*', (r) => (r.request().url().startsWith(base) || /^(data|blob):/.test(r.request().url()) ? r.continue() : r.abort()));
    page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(m.text() + ' ' + (m.location()?.url || '')); });
    await page.addInitScript((t) => { try { localStorage.setItem('kilumenv2::kilumen_alpha_notice_seen.v1', '1'); } catch { /* */ } if (!t) window.kilumenDev = {}; }, !!o.title);
    await page.goto(`${base}/kilumen-v2/?sw=0${o.enc ? '' : '&enc=0'}&cv=0${o.query ? '&' + o.query : ''}`);
    await page.waitForFunction(() => window.kilumen?.uiReady, null, { timeout: 60000 });
    if (!o.title) {
      await page.evaluate(({ fl, lead, hour }) => { const s = kilumen.scene; for (const f of fl) s.flags.add(f); s.timescale = 0; s.setHour(hour);
        if (lead) s.party = lead.map((c) => ({ nickname: null, warmth: 40, rt: null, ...c })); kilumen.ui.closeAll(); }, { fl: MID_FLAGS, lead: o.lead ?? [{ species: 'nibbin', level: 12 }], hour: o.hour ?? 12 });
      await sleep(900);
    }
    const g = {
      page, ctx, errors, base,
      ev: (f, a) => page.evaluate(f, a),
      shot: async (file) => { fs.mkdirSync(path.dirname(file), { recursive: true }); await page.screenshot({ path: file }); },
      warp: async (map, x, y, facing = 'down') => {
        await page.evaluate(([map, x, y, facing]) => { const s = kilumen.scene; kilumen.ui.closeAll(); s.dialog?.dismiss?.(); s.fade = null; s.busy = false; s.player.locked = false; s.startWarp({ map, x, y, facing }, 'door'); }, [map, x, y, facing]);
        await page.waitForFunction((m) => kilumen.scene.map?.name === m && !kilumen.scene.fade, map, { timeout: 20000 }); await sleep(250);
      },
      state: () => page.evaluate(() => { const s = kilumen.scene.state(); return { map: s.map, x: s.x, y: s.y, facing: s.facing, state: s.state, pixel: s.pixel, cam: s.cam, zoom: s.zoom, dialog: s.dialog, busy: s.busy }; }),
    };
    return g;
  };
  return { open, close, base, browser };
}
