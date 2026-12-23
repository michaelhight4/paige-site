// Kilumen V2 particle engine (lane 2): a pooled, seedable, pure simulation drawn in whole pixels (no smoothing, no gradients).
// Units are "art pixels" of whatever the caller draws into. Everything is original, drawn from the tiny bitmaps below.
export const TAU = Math.PI * 2;
export function mulberry(seed = 1) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// '#' body colour, '+' light, '-' dark. Several frames = tumbling / flapping.
export const BITMAPS = {
  leaf: [['.-#.', '-#+#', '.##-'], ['..-.', '.#+-', '#+#.', '-#..'], ['.##.', '-#+#', '.-#-'], ['.-..', '-+#.', '.#+#', '..#-']],
  petal: [['.#+', '##.'], ['#+', '##', '.#'], ['+#.', '.##'], ['#.', '##', '+#']],
  feather: [['...-+', '..-#+', '.-##.', '-##..', '-....'], ['.....', '-####', '.-##+', '..-+.'], ['+-...', '+#-..', '.##-.', '..##-', '....-'], ['.....', '####-', '+##-.', '.+-..']],
  star: [['..+..', '..#..', '+#+#+', '..#..', '..+..'], ['.....', '..+..', '.+#+.', '..+..', '.....']],
  spark: [['.+.', '+++', '.+.'], ['...', '.+.', '...']],
  drop: [['.+.', '.#.', '#+#', '-##', '.-.']],
  puff: [['.++.', '+++#', '+###', '.#-.'], ['.++.', '+#.#', '#..-', '.#-.'], ['.+..', '...#', '#...', '..-.']], // a dust cloud: whole, then hollow, then scraps (used with aged)
  bubble: [['.##.', '#+.#', '#..#', '.##.']],
  shard: [['..+', '.+#', '+#-', '#-.'], ['+..', '#+.', '-#+', '.-#']],
  rock: [['.++.', '+##-', '###-', '.--.'], ['.+#.', '+###', '#-#-', '.--.']],
  flame: [['..+..', '.+#..', '.#+#.', '#++#-', '.###.'], ['..#..', '..+#.', '.#+#.', '-#++#', '.###.']],
  wisp: [['.++.', '+##+', '#++#', '.##.', '..#-'], ['.++.', '+##+', '#++#', '.##.', '-#..']],
  rune: [['.###.', '#.+.#', '#+#+#', '#.+.#', '.###.'], ['#.#.#', '.+#+.', '##+##', '.+#+.', '#.#.#'], ['..#..', '.#+#.', '#+.+#', '.#+#.', '..#..']],
  claw: [['....+', '...+#', '..+#-', '.+#-.', '+#-..', '#-...']],
  bug: [['#...#', '.#-#.', '..+..'], ['.....', '##-##', '..+..']],
  tri: [['..#..', '.#+#.', '.#.#.', '#+++#'], ['#+++#', '.#.#.', '.#+#.', '..#..']],
  scale: [['.+#.', '+##-', '##--', '.--.'], ['.##.', '+#--', '+##-', '.#-.']],
  zed: [['#####', '...#.', '..#..', '.#...', '#####']],
  note: [['..##', '..#.', '..#.', '##..', '##..']],
  flake: [['.-+-.', '-+++-', '+++++', '-+++-', '.-+-.'], ['-+-+-', '+-+-+', '-+++-', '+-+-+', '-+-+-']],
  up: [['..+..', '.+#+.', '+###+', '..#..', '..#..']],
  down: [['..#..', '..#..', '+###+', '.+#+.', '..+..']],
};
// glow: fireflies, a soft dot that swells and dims
BITMAPS.glow = [['.#.', '#+#', '.#.'], ['.-.', '-#-', '.-.'], ['...', '.#.', '...'], ['.-.', '-#-', '.-.']];
const EDGES = new Map();
/** Cells just outside a bitmap's silhouette (4-neighbours): the keyline that keeps a particle readable on any backdrop. */
export function edgeCells(b) {
  let e = EDGES.get(b); if (e) return e; e = []; const on = (x, y) => !!b[y]?.[x] && b[y][x] !== '.';
  for (let y = -1; y <= b.length; y++) for (let x = -1; x <= b[0].length; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) e.push([x, y]);
  EDGES.set(b, e); return e;
}
const lum = (h) => { const v = parseInt(h.slice(1), 16); return ((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11; };
/** Keyline colour: the palette's dark; a dark element (shadow, slag) gets its light instead, or it would vanish on a dark creature. */
export const keyline = ([dk, base, lt]) => (base[0] === '#' && lum(base) < 70 ? lt : dk);
const lerp = (a, b, k) => a + (b - a) * k;
const span = (v, r) => (Array.isArray(v) ? v[0] + (v[1] - v[0]) * r() : v ?? 0);

export class Particles {
  constructor({ max = 1200, seed = 7 } = {}) { this.max = max; this.r = mulberry(seed); this.list = []; this.hold = 0; this.dropped = 0; }
  get count() { return this.list.length; }
  clear() { this.list.length = 0; this.hold = 0; }
  /** Hit-stop for particles: refreshes, never stacks. */
  freeze(sec) { this.hold = Math.max(this.hold, sec); }
  /** One particle. pal = [dark, base, light]; o.colors overrides with a random pick for 'px'. */
  add(o) {
    if (this.list.length >= this.max) { this.dropped++; return null; }
    const p = { x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0.5, t: -(o.delay || 0), size: 1, shape: 'px', pal: ['#1a1226', '#ffffff', '#ffffff'], frame: 0, spin: 0, sway: 0, swayHz: 1, ph: this.r() * TAU, outline: false, floor: null, ...o };
    this.list.push(p); return p;
  }
  /**
   * Emit a recipe layer at (x, y). layer: { n, shape, pal, mode, sp:[min,max], ang:[deg,deg], life, size, g, drag, box:[w,h], r:[r0,r1], delay, sway, spin, outline }
   * mode: 'out' fly along ang; 'in' start on radius r and rush to the centre; 'orbit' circle the centre; 'ring' expanding pixel ring; 'ray' long streaks from the centre
   */
  emit(x, y, layer, { mult = 1, scale = 1, dir = 1, tint = null } = {}) {
    const r = this.r, n = layer.shape === 'ring' ? layer.n || 1 : Math.max(1, Math.round((layer.n || 6) * mult));
    x += (layer.x || 0) * scale * dir; y += (layer.y || 0) * scale;
    const pal = (tint ? layer.pal.map(tint) : layer.pal);
    for (let i = 0; i < n; i++) {
      const life = span(layer.life ?? 0.5, r), base = { x: x + (r() - 0.5) * (layer.box?.[0] || 0) * scale, y: y + (r() - 0.5) * (layer.box?.[1] || 0) * scale, life, delay: span(layer.delay ?? 0, r) + (layer.stagger || 0) * i,
        size: Math.max(1, Math.round(span(layer.size ?? 1, r) * (BITMAPS[layer.shape] ? Math.min(2, scale) : 1))), shape: layer.shape || 'px', pal, g: (layer.g || 0) * scale, drag: layer.drag || 0, sway: (layer.sway || 0) * scale, swayHz: layer.swayHz || 1, spin: layer.spin || 0, frame: Math.floor(r() * 4), outline: !!layer.outline, aged: !!layer.aged, len: layer.len || 0, flat: layer.flat || 1 };
      const a0 = layer.ang || [0, 360], even = layer.even ? (i + 0.5) / n : r();
      let a = (lerp(a0[0], a0[1], even) * Math.PI) / 180; if (dir < 0) a = Math.PI - a;
      const sp = span(layer.sp ?? 0, r) * scale;
      if (layer.shape === 'ring') this.add({ ...base, x: x, y: y, r0: (layer.r?.[0] || 2) * scale, r1: (layer.r?.[1] || 20) * scale });
      else if (layer.mode === 'in') { const rad = span(layer.r || [20, 30], r) * scale; this.add({ ...base, x: x + Math.cos(a) * rad, y: y + Math.sin(a) * rad, vx: (-Math.cos(a) * rad) / life, vy: (-Math.sin(a) * rad) / life, drag: 0, g: 0 }); }
      else if (layer.mode === 'orbit') this.add({ ...base, orbit: { x, y, a, r0: (layer.r?.[0] || 6) * scale, r1: (layer.r?.[1] || 24) * scale, w: (layer.turns || 1) * TAU * dir } });
      else this.add({ ...base, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
    }
    return n;
  }
  step(dt) {
    if (this.hold > 0) { this.hold -= dt; if (this.hold > 0) return this.list.length; dt = -this.hold; this.hold = 0; }
    let k = 0; const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.t += dt;
      if (p.t >= p.life) continue;
      if (p.t > 0) {
        if (p.orbit) { const q = p.t / p.life, o = p.orbit, rr = lerp(o.r0, o.r1, q), a = o.a + o.w * q; p.x = o.x + Math.cos(a) * rr; p.y = o.y + Math.sin(a) * rr * (p.flat || 1); }
        else {
          if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; }
          p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.floor != null && p.y > p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; }
        }
      }
      L[k++] = p;
    }
    L.length = k; return k;
  }
  /** ctx: 2D context; view: { z (px per unit), ox, oy } so screen = (unit - origin) * z. */
  draw(ctx, { z = 1, ox = 0, oy = 0, w = Infinity, h = Infinity } = {}) {
    const R = (x, y, rw, rh, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x) * z, Math.round(y) * z, rw * z, rh * z); };
    for (const p of this.list) {
      if (p.t < 0) continue;
      const k = p.t / p.life, x = p.x - ox + (p.sway ? Math.sin(p.ph + p.t * TAU * p.swayHz) * p.sway : 0), y = p.y - oy;
      if (x < -40 || y < -40 || x > w + 40 || y > h + 40) continue;
      ctx.globalAlpha = (k > 0.85 ? 0.35 : k > 0.7 ? 0.7 : 1) * (p.alpha ?? 1); // stepped fade: reads as pixel art, not as a soft blur
      const [dk, base, lt] = p.pal, s = p.size;
      if (p.shape === 'px') { const q = k > 0.6 ? Math.max(1, s - 1) : s; if (p.outline) R(x - (q >> 1) - 1, y - (q >> 1) - 1, q + 2, q + 2, dk); R(x - (q >> 1), y - (q >> 1), q, q, k < 0.35 ? lt : base); }
      else if (p.shape === 'ring') this.ring(R, x, y, lerp(p.r0, p.r1, 1 - (1 - k) * (1 - k)), k < 0.5 ? s : Math.max(1, s - 1), k < 0.4 ? lt : base, p.flat);
      else if (p.shape === 'streak') { const v = Math.hypot(p.vx, p.vy) || 1, L = Math.max(2, Math.round((p.len || 6) * (1 - k * 0.6))), ux = p.vx / v, uy = p.vy / v; for (let i = 0; i < L; i++) R(x - ux * i * s, y - uy * i * s, s, s, i < L * 0.35 ? lt : i < L * 0.75 ? base : dk); }
      else if (p.shape === 'bolt') { let bx = x, by = y; const v = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / v, uy = p.vy / v; for (let i = 0; i < 5; i++) { const o = i & 1 ? 2 : -2; for (let j = 0; j < 3; j++) R(bx - uy * (o * j) / 2, by + ux * (o * j) / 2, s, s, i < 2 ? lt : base); bx -= ux * 3 * s; by -= uy * 3 * s; } }
      else {
        const fr = BITMAPS[p.shape] || BITMAPS.spark, b = p.aged ? fr[Math.min(fr.length - 1, Math.floor(k * fr.length))] : fr[(p.frame + (p.spin ? Math.floor(p.t * p.spin) : 0)) % fr.length], hw = (b[0].length * s) >> 1, hh = (b.length * s) >> 1;
        if (p.outline) { const c = (p.key ||= keyline(p.pal)); if (s === 1) for (const [i, j] of edgeCells(b)) R(x - hw + i, y - hh + j, 1, 1, c);
          else for (let j = 0; j < b.length; j++) for (let i = 0; i < b[j].length; i++) if (b[j][i] !== '.') { const X = x - hw + i * s, Y = y - hh + j * s; R(X - 1, Y, s + 2, s, c); R(X, Y - 1, s, s + 2, c); } } // always one pixel, however big the particle
        for (let j = 0; j < b.length; j++) for (let i = 0; i < b[j].length; i++) { const ch = b[j][i]; if (ch !== '.') R(x - hw + i * s, y - hh + j * s, s, s, ch === '+' ? lt : ch === '-' ? dk : base); }
      }
    }
    ctx.globalAlpha = 1;
  }
  ring(R, x, y, rad, s, c, flat = 1) { const n = Math.max(8, Math.round((TAU * rad) / (s * 1.6))); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; R(x + Math.cos(a) * rad, y + Math.sin(a) * rad * flat, s, s, c); } }
}
