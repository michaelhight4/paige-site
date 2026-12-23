// Makes the tug of war medal from this game's own Saltmere medal (sport_tide_run.png): same frame and teal ribbon, new face (a rope with a red flag and two knots).
// node tools/art_v2/tug_medal.mjs [--dump]   No dependencies (PNG read / written with node:zlib). The art is 64 x 64 drawn at 2x.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../art/ui/achievements/sports');
function read(f) { // 8-bit RGBA, not interlaced
  const b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20), parts = []; if (b[24] !== 8 || b[25] !== 6 || b[28]) throw new Error('need RGBA8');
  for (let p = 8; p < b.length;) { const n = b.readUInt32BE(p); if (b.toString('latin1', p + 4, p + 8) === 'IDAT') parts.push(b.subarray(p + 8, p + 8 + n)); p += n + 12; }
  const raw = zlib.inflateSync(Buffer.concat(parts)), s = w * 4, o = Buffer.alloc(s * h);
  for (let y = 0; y < h; y++) { const t = raw[y * (s + 1)]; for (let x = 0; x < s; x++) {
    const A = x > 3 ? o[y * s + x - 4] : 0, B = y ? o[(y - 1) * s + x] : 0, C = x > 3 && y ? o[(y - 1) * s + x - 4] : 0, q = A + B - C, a = Math.abs(q - A), bb = Math.abs(q - B), c = Math.abs(q - C);
    o[y * s + x] = raw[y * (s + 1) + 1 + x] + [0, A, B, (A + B) >> 1, a <= bb && a <= c ? A : bb <= c ? B : C][t]; } }
  return { w, h, d: o };
}
function write(f, { w, h, d }) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) d.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const chunk = (t, v) => { const b = Buffer.alloc(v.length + 12); b.writeUInt32BE(v.length); b.write(t, 4, 'latin1'); v.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + v.length)), 8 + v.length); return b; };
  const H = Buffer.alloc(13); H.writeUInt32BE(w); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 6;
  fs.writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', H), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
const im = read(path.join(DIR, 'sport_tide_run.png')), at = (x, y) => (y * 2 * im.w + x * 2) * 4, hex = (x, y) => im.d.toString('hex', at(x, y), at(x, y) + 4);
if (process.argv.includes('--dump')) { const k = new Map(); for (let y = 0; y < 64; y++) console.log(String(y).padStart(2), Array.from({ length: 64 }, (_, x) => { const c = hex(x, y); if (c.endsWith('00')) return ' '; if (!k.has(c)) k.set(c, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefgh'[k.size]); return k.get(c); }).join('')); console.log(k); process.exit(); }
const PAL = { A: '1a1226', H: 'f8eabe', L: 'f0d49a', M: 'c8935a', D: '8a5a34', R: 'e0433c', r: 'a82a30', W: 'ffffff' };
const set = (x, y, k) => { const c = Buffer.from(PAL[k] + 'ff', 'hex'); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) c.copy(im.d, ((y * 2 + j) * im.w + x * 2 + i) * 4); };
const CX = 31, CY = 41.5;
for (let y = 26; y < 58; y++) for (let x = 15; x < 49; x++) if (Math.hypot(x - CX, y - CY) < 15.2) set(x, y, 'H'); // clear the old face
const ART = [ // 29 wide, from x = 17, y = 33: rope pulled tight, a knot each side, a flag on the middle mark
  '.............AAA.............',
  '....AAAA.....ARA.....AAAA....',
  '...ALLMMA....ARA....ALLMMA...',
  'AAAALMMDAAAAAARAAAAAALMMDAAAA',
  'LMDLMLMDALMDLARALMDLMLMDALMDL',
  'MDLMLMDDAMDLMARAMDLMLMDDAMDLM',
  'DLMDMDDAADLMDARADLMDMDDAADLMD',
  'AAAAAAAAAAAAAARAAAAAAAAAAAAAA',
  '...ALMA......ARA......ALMA...',
  '...AMDA....AARRRAA....AMDA...',
  '..ALMDMA...ARRRRrA...ALMDMA..',
  '..AMAADA...ARWRRrA...AMAADA..',
  '..AA..AA...ARRRRrA...AA..AA..',
  '...........ARRRrrA...........',
  '...........ARRArrA...........',
  '...........ARA.ArA...........',
  '...........AA...AA...........'];
ART.forEach((r, j) => [...r].forEach((k, i) => { if (k !== '.' && Math.hypot(17 + i - CX, 33 + j - CY) < 15.2) set(17 + i, 33 + j, k); }));
write(path.join(DIR, 'sport_tug_of_war.png'), im);
fs.copyFileSync(path.join(DIR, 'sport_tide_run_locked.png'), path.join(DIR, 'sport_tug_of_war_locked.png')); // every locked town medal is the same grey "?"
