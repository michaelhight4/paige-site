// Kilumen V2 lane 2: tiny test browser (no Playwright here): a static file server for the repo root plus a Chrome DevTools
// Protocol client on the installed Chrome. Used by the audio analysis and the FX screenshot scripts in this folder.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const REPO = path.resolve(GAME, '..');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { txt: 'text/plain', md: 'text/plain', html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/json', png: 'image/png', gif: 'image/gif', webp: 'image/webp', jpg: 'image/jpeg', svg: 'image/svg+xml', ico: 'image/x-icon', ogg: 'audio/ogg', m4a: 'audio/mp4', wasm: 'application/wasm' };

export function serve(root = REPO) {
  const kept = new Map(); // many games boot from one server: each file is read from disk once (again when it changes)
  const srv = http.createServer((req, res) => {
    let p; try { p = path.normalize(path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname))); } catch { res.writeHead(400).end(); return; }
    if (p !== root && !p.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
    if (!fs.existsSync(p)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(p).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store' });
    const at = fs.statSync(p).mtimeMs; let k = kept.get(p); if (k?.at !== at) { k = { at, body: fs.promises.readFile(p) }; kept.set(p, k); }
    k.body.then((b) => res.end(b), () => { kept.delete(p); res.destroy(); });
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${srv.address().port}`, close: () => { srv.closeAllConnections?.(); srv.close(); } })));
}

const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));

/** Launch headless Chrome with a throwaway profile. -> { page(w, h), close() } */
export async function launch({ args = [] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv2-chrome-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--hide-scrollbars', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((res, rej) => { let b = ''; const t = setTimeout(() => rej(new Error('chrome start timeout: ' + b)), 20000);
    proc.stderr.on('data', (d) => { b += d; const m = /ws:\/\/\S+/.exec(b); if (m) { clearTimeout(t); res(m[0]); } }); });
  const ws = new WebSocket(wsUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = new Map(), subs = new Set();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); if (m.error) w?.rej(new Error(m.error.message)); else w?.res(m.result); } else for (const f of subs) f(m); };
  ws.onclose = () => { for (const w of wait.values()) w.rej(new Error('browser closed')); wait.clear(); }; // no call may wait for an answer that cannot come
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const n = ++id; wait.set(n, { res, rej }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  return {
    async page(w = 1280, h = 800) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (m, p) => send(m, p, sessionId), errors = [];
      subs.add((m) => { if (m.sessionId !== sessionId) return;
        if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' ')); });
      await s('Page.enable'); await s('Runtime.enable');
      const size = (W, H) => s('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
      await size(w, h);
      const evaluate = async (fn, ...a) => { const r = await s('Runtime.evaluate', { expression: typeof fn === 'string' ? fn : `(${fn})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true, userGesture: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
      const KEYS = { Enter: 13, Escape: 27, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 };
      const key = async (type, k) => { const code = KEYS[k] ? k : 'Key' + k.toUpperCase(); await s('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: KEYS[k] || k.toUpperCase().charCodeAt(0) }); };
      return { errors, size, evaluate, send: s, goto: (u) => s('Page.navigate', { url: u }), init: (src) => s('Page.addScriptToEvaluateOnNewDocument', { source: src }),
        down: (k) => key('keyDown', k), up: (k) => key('keyUp', k), press: async (k, ms = 50) => { await key('keyDown', k); await sleep(ms); await key('keyUp', k); },
        until: async (fn, ms = 20000, ...a) => { const t = Date.now(); for (;;) { if (await evaluate(fn, ...a).catch(() => false)) return true; if (Date.now() - t > ms) return false; await sleep(100); } },
        /** Record every frame Chrome paints while fn runs -> [{ t (epoch ms), data (jpeg base64) }] */
        film: async (fn) => { const out = [], sub = (m) => { if (m.sessionId !== sessionId || m.method !== 'Page.screencastFrame') return; out.push({ t: m.params.metadata.timestamp * 1000, data: m.params.data }); s('Page.screencastFrameAck', { sessionId: m.params.sessionId }).catch(() => {}); }; subs.add(sub); await s('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 }); try { await fn(); } finally { await s('Page.stopScreencast'); subs.delete(sub); } return out; },
        shot: async (f) => { const r = await s('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); return f; } };
    },
    async close() { try { await Promise.race([send('Browser.close'), sleep(2000)]); } catch { /* gone */ } ws.close(); proc.kill(); await sleep(400); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* locked profile: temp dir */ } },
  };
}
