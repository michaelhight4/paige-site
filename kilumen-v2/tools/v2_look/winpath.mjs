// Windows only: many tests build paths with `new URL(...).pathname`, which gives "/C:/..." and fails here.
// node --import ./tools/v2_look/winpath.mjs --test tests/*.test.mjs   (does nothing on Linux / macOS)
import fs from 'node:fs';
import cp from 'node:child_process';
import path from 'node:path';
import { syncBuiltinESMExports, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
if (process.platform === 'win32') {
  const fix = (p) => (typeof p === 'string' ? p.replace(/^[A-Za-z]:[\\/](?=[A-Za-z]:[\\/])/, '').replace(/^[\\/](?=[A-Za-z]:[\\/])/, '') : p);
  for (const k of ['readFileSync', 'existsSync', 'readdirSync', 'statSync', 'writeFileSync', 'mkdirSync', 'rmSync', 'openSync', 'copyFileSync', 'mkdtempSync', 'unlinkSync']) { const f = fs[k]; fs[k] = (p, ...a) => f.call(fs, fix(p), ...(k === 'copyFileSync' ? a.map(fix) : a)); }
  for (const k of ['execFileSync', 'spawnSync', 'spawn', 'execFile']) { const f = cp[k]; cp[k] = (c, a, o, ...r) => (Array.isArray(a) ? f.call(cp, fix(c), a.map(fix), o?.cwd ? { ...o, cwd: fix(o.cwd) } : o, ...r) : f.call(cp, c, a, o, ...r)); }
  const rs = path.resolve, jn = path.join; path.resolve = (...a) => fix(rs(...a.map(fix))); path.join = (...a) => jn(...a.map(fix));
  syncBuiltinESMExports();
  registerHooks({ resolve(spec, ctx, next) { // import('C:/x.js?v=1') -> file URL, query kept
    const s = spec.replace(/^(file:\/\/\/|[\\/])(?=[A-Za-z]:[\\/])/, ''), m = /^([A-Za-z]:[\\/][^?]*)(\?.*)?$/.exec(fix(s));
    return next(m ? pathToFileURL(decodeURI(m[1])).href + (m[2] || '') : spec, ctx);
  } });
}
