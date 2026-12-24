// Loads the REAL rules engine + room API out of the built bundle, so QA always tests what ships.
// The bundle has no source here; the engine sits in one self-contained block between two stable markers.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HEAPSTORM_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function bundlePath() {
  const html = fs.readFileSync(path.join(HEAPSTORM_DIR, 'index.html'), 'utf8');
  const m = html.match(/\/heapstorm\/(assets\/index-[\w-]+\.js)/);
  if (!m) throw new Error('index.html does not reference assets/index-*.js');
  return path.join(HEAPSTORM_DIR, m[1]);
}

export function loadEngine() {
  const src = fs.readFileSync(bundlePath(), 'utf8');
  const start = src.indexOf('const Ea=["teal"');
  const end = src.indexOf('const Uu="hs_local_game"');
  if (start < 0 || end < start) throw new Error('engine markers not found in the bundle; update qa/lib/engine.mjs');
  const pick = (re, what) => {
    const m = src.slice(start, end).match(re);
    if (!m) throw new Error('engine symbol not found: ' + what);
    return m[1];
  };
  const names = {
    act: pick(/function (\w+)\(a,n,i\)\{if\(a\.phase==="finished"\)throw/, 'act'),
    newGame: pick(/function (\w+)\(a,n,i,l\)\{if\(a\.length<2\|\|a\.length>10\)/, 'newGame'),
    botMove: pick(/function (\w+)\(a,n,i="normal"\)\{const l=a\.players\.find\(h=>/, 'botMove'),
    canPlay: pick(/function (\w+)\(a,n\)\{if\(a\.pendingDraw>0\)/, 'canPlay'),
    api: pick(/async function (\w+)\(a,n\)\{const i=n\.path/, 'api'),
    buildDeck: pick(/function (\w+)\(a=0\)\{const n=\[\]/, 'buildDeck'),
  };
  const body = src.slice(start, end) + ';return{' + Object.entries(names).map(([k, v]) => k + ':' + v).join(',') + '};';
  return new Function(body)();
}
