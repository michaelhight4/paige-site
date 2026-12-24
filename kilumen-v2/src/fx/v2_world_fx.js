// Kilumen V2 overworld FX (lane 2): footsteps by terrain and distance, dust, hop landings, water rings, drifting ambience.
// Wraps scene.life's tick / under / over / top, so the renderer, tiles and layouts stay untouched.
import { Particles } from './v2_particles.js?v=v0.2.115-alpha';
import { slideCue } from './v2_dispatch.js?v=v0.2.115-alpha';
import { fxPrefs } from './v2_settings.js?v=v0.2.115-alpha';
import { terrainAt, placeOf, isIndoorName, isCaveName } from '../audio/v2/scape.js?v=v0.2.115-alpha';
const TILE = 64, DT = 1 / 60;
export const STRIDE = { walk: 64, run: 96, bike: 72 }; // px travelled per footfall / wheel tick
/** Dry ground kicks up small round clouds that thin out; wet ground and grass throw bits (D). */
const C = (pal, o) => ({ shape: 'puff', aged: true, pal, sp: [30, 90], ang: [-172, -8], drag: 5, life: [0.32, 0.5], size: 2, box: [26, 6], n: 3, ...o });
const D = (pal, o) => ({ shape: 'px', pal, sp: [40, 110], ang: [-172, -8], drag: 5, life: [0.3, 0.5], size: [3, 5], box: [22, 4], n: 5, ...o });
/** What a step kicks up on each terrain (null = clean floor). */
export const STEP_FX = {
  grass: D(['#24522e', '#4ea03e', '#a8d060'], { n: 4, sp: [70, 130], ang: [-155, -25], g: 260, drag: 0, size: [3, 4], life: [0.3, 0.45] }), path: C(['#64462e', '#c49a64', '#e8d0a0']), sand: C(['#9a7448', '#dcc088', '#f4e4b8'], { n: 4 }), snow: C(['#8ca8c8', '#dce8f4', '#ffffff'], { n: 4 }),
  mud: D(['#2a2636', '#5a4a3a', '#8a7a58'], { n: 4, g: 260, drag: 0, sp: [60, 120], size: [3, 4] }), water: D(['#2c64a8', '#8ed0e8', '#f0fcff'], { n: 6, g: 320, drag: 0, sp: [80, 150], ang: [-145, -35], size: [3, 4] }), ice: D(['#6a9cc0', '#c8ecf8', '#ffffff'], { n: 2, shape: 'spark', size: 1, sp: [10, 24] }),
  wood: null, bridge: null, stone: null, metal: null, carpet: null,
};
const DUSTY = C(['#6a6478', '#b8b0b8', '#e8e0dc'], { n: 2 }); // hard floors: only for running, riding and landing
const RING = { shape: 'ring', pal: ['#4692ce', '#a8e0f0', '#e8faff'], n: 1, r: [4, 20], life: 0.6, size: 2, flat: 0.45 };

/** Foam left behind while riding on water: two arms trailing back from the mount. */
const WAKE = { shape: 'px', pal: ['#7cc4e4', '#d8f4fc', '#ffffff'], n: 3, size: [3, 5], life: [0.6, 1.2], drag: 2, box: [8, 4] }, BACK = { up: 90, down: -90, left: 0, right: 180 };
/** Ambient recipe for a place. -> [{ kind, want (count at 960x540), layer }] ; pure, node-testable. */
export function ambientFor({ map = '', place = null, phase = 'day', wet = false, reduced = false, flowers = 0 } = {}) {
  const out = [], night = phase === 'night' || phase === 'dusk', cave = place?.cave ?? isCaveName(map);
  const add = (kind, want, layer) => out.push({ kind, want: Math.max(1, Math.round(want * (reduced ? 0.3 : 1))), layer: { kind, ...layer } });
  if (cave) { add('glint', 10, 'top'); return out; }
  if (place?.indoor ?? isIndoorName(map)) { if (!night) add('mote', 14, 'over'); return out; }
  if (place?.snow || /frost|snow|summit|skylift|switchback|icefall|alp/.test(map)) { add('flake', 46, 'over'); return out; }
  if (/caldera|cinder/.test(map)) { add('ember', 22, 'top'); return out; }
  if (wet) return out;
  if (/mirefen|swamp|marsh/.test(map)) add('spore', 18, 'over');
  if (!night) { if (flowers > 0 || /town|hollow|bloom|heights/.test(map)) add('petal', 14, 'over'); add('leaf', 8, 'over'); }
  else add('firefly', 14, 'top');
  return out.map((a) => ({ ...a }));
}
const LOOK = {
  glint: { layer: 'top', shape: 'spark', pal: ['#3a4a6a', '#a8c8e8', '#ffffff'], life: [0.8, 1.6], spin: 3, v: [0, -2] }, mote: { layer: 'over', shape: 'px', pal: ['#b89078', '#f0dcc0', '#fff4d8'], size: 2, life: [4, 8], v: [3, -4], sway: 6, hz: 0.2, alpha: 0.55 },
  flake: { layer: 'over', shape: 'flake', pal: ['#7f9fc6', '#e8f2fc', '#ffffff'], size: [1, 2], life: [4, 7], v: [24, 38], sway: 10, hz: 0.35, spin: 2, edge: true }, ember: { layer: 'top', shape: 'px', pal: ['#a23432', '#f07a2c', '#ffd070'], size: [2, 3], life: [2, 4], v: [8, -34], sway: 8, hz: 0.5 },
  spore: { layer: 'over', shape: 'px', pal: ['#5e7a34', '#b8d070', '#e8f4b0'], size: [2, 3], life: [4, 7], v: [5, -7], sway: 10, hz: 0.2, alpha: 0.8 }, petal: { layer: 'over', shape: 'petal', pal: ['#c87090', '#f4b0c8', '#ffe4ee'], size: 2, life: [5, 8], v: [30, 18], sway: 12, hz: 0.4, spin: 3, edge: true },
  leaf: { layer: 'over', shape: 'leaf', pal: ['#24522e', '#78ba48', '#c8e070'], size: 2, life: [4, 7], v: [34, 20], sway: 14, hz: 0.45, spin: 4, edge: true }, firefly: { layer: 'top', shape: 'glow', pal: ['#4e7a20', '#b4dc3c', '#f0ff8a'], size: 2, life: [2.5, 5], v: [2, -3], sway: 12, hz: 0.25, spin: 2 },
};
const NIGHT = { night: [0.5, 0.55, 0.8], dusk: [0.85, 0.72, 0.78], dawn: [0.95, 0.88, 0.88] };
/** Daylight tint for non-glowing particles, so dust is not bright white at midnight. */
export function tintFor(phase) { const m = NIGHT[phase]; if (!m) return null; const cache = new Map(); return (hex) => { let c = cache.get(hex); if (!c) { const v = parseInt(hex.slice(1), 16); c = `rgb(${Math.round(((v >> 16) & 255) * m[0])},${Math.round(((v >> 8) & 255) * m[1])},${Math.round((v & 255) * m[2])})`; cache.set(hex, c); } return c; }; }
/** Footfalls crossed when the travelled distance goes prev -> cur (a reset to a smaller value starts a new walk). */
export function footfalls(prev, cur, stride) { if (cur < prev) prev = 0; return Math.max(0, Math.floor(cur / stride) - Math.floor(prev / stride)); }

export class V2WorldFx {
  /** ctx: { audio() } */
  constructor(scene, ctx) {
    this.scene = scene; this.ctx = ctx; this.L = { under: new Particles({ max: 500, seed: 3 }), over: new Particles({ max: 500, seed: 5 }), top: new Particles({ max: 260, seed: 9 }) };
    this.prev = { state: 'idle', t: 0, dist: 0 }; this.foot = 1; this.map = null; this.npc = new WeakMap(); this.stats = { steps: 0, lands: 0, hops: 0, bumps: 0, terrain: null }; this.water = [];
  }
  attach() {
    const life = this.scene.life; if (!life || life._v2fx) return this; life._v2fx = this;
    const wrap = (k, fn) => { const o = life[k]; life[k] = function (...a) { const r = o.apply(this, a); try { fn(...a); } catch (e) { if (!wrap.warned) { wrap.warned = true; console.warn('[v2 world fx]', e); } } return r; }; };
    wrap('tick', () => this.tick()); for (const k of ['under', 'over', 'top']) wrap(k, (ctx, v) => this.draw(k, ctx, v)); return this;
  }
  get lifeOn() { return this.scene.life?.settings?.life !== false; }
  view() { const s = this.scene, c = s._cam, z = s.zoom || 1; return { x: c?.x || 0, y: c?.y || 0, w: s.canvas.width / z, h: s.canvas.height / z }; }
  cue(id, o) { this.ctx.audio?.()?.sfx?.(id, o); }

  tick() {
    const s = this.scene, p = s.player; if (!s.map || !p) return;
    if (this.map !== s.map) { this.map = s.map; for (const k in this.L) this.L[k].clear(); this.prev = { state: p.state, t: p.t, dist: p.dist }; this.water = []; }
    this.pr = fxPrefs(s); if (this._ph !== s.phase) { this._ph = s.phase; this.tint = tintFor(s.phase); }
    if (!s.fade) { this.player(p); this.people(); }
    if (this.lifeOn) this.ambient(); for (const k in this.L) this.L[k].step(DT);
  }
  player(p) {
    const q = this.prev, { px, py } = p.pixel(), x = px + 32, y = py + 58;
    const hopped = p.state === 'hop' && (q.state !== 'hop' || p.t < q.t), landed = q.state === 'hop' && (p.state !== 'hop' || p.t < q.t), bumped = p.state === 'bump' && (q.state !== 'bump' || p.t < q.t);
    if (landed) this.land(x, y, p.x, p.y);
    if (hopped) { this.stats.hops++; this.cue('hop'); this.puff(x, y, DUSTY, 1); }
    if (bumped && s60(this, 'bump', 16)) { this.stats.bumps++; this.cue('bump', { gain: 0.8 }); }
    if (p.gliding && p.moving && p.state === 'step') this.ride(x, y, q, p);
    else if (p.moving && p.state === 'step' && this.scene.progression?.hallV2?.chaining?.()) this.slide(x, y, q, p);
    else if (p.moving && p.state === 'step') {
      const n = footfalls(q.dist, p.dist, STRIDE[p.stepMode] || STRIDE.walk) || (q.state === 'idle' || q.state === 'turn' ? 1 : 0);
      if (n) this.step(x, y, p.t / p.dur < 0.5 ? p.x : p.tx, p.t / p.dur < 0.5 ? p.y : p.ty, p.stepMode, p.facing);
    }
    if (!(p.moving && p.state === 'step') || !this.scene.progression?.hallV2?.chaining?.()) this._sliding = false;
    this.prev = { state: p.state, t: p.t, dist: p.dist };
  }
  puff(x, y, layer, mult = 1, where = 'under') { if (layer) this.L[where].emit(x, y, layer, { mult: mult * Math.max(0.5, this.pr.density), tint: this.tint }); }
  step(x, y, tx, ty, mode, facing) {
    const t = terrainAt(this.scene, tx, ty), side = facing === 'left' || facing === 'right' ? 0 : (this.foot *= -1) * 7, fast = mode !== 'walk'; this.stats.steps++; this.stats.terrain = t;
    if (mode === 'bike') { if (this.stats.steps % 2) this.cue('bike', { gain: 0.7 }); } else this.cue('step_' + t, { gain: fast ? 1 : 0.8, pan: side / 60 });
    this.puff(x + side, y, STEP_FX[t] || (fast ? DUSTY : null), fast ? 1.7 : 1); if (t === 'water') this.L.under.emit(x, y - 2, RING, { tint: this.tint });
  }
  /** Riding on water: the water parts and closes behind you; nobody is walking. */
  ride(x, y, q, p) {
    y -= 14; // the mount is drawn cut at its waterline (renderer.js SWIM.CLINE), not standing on the square's floor
    const from = q.state === 'step' ? q.dist : 0, a = BACK[p.facing] ?? 90;
    if (footfalls(from, p.dist, 144) || q.state === 'idle' || q.state === 'turn' || q.state === 'hop') { this.stats.rides = (this.stats.rides || 0) + 1; this.cue('glide'); this.stats.terrain = 'water'; }
    if (footfalls(from, p.dist, 20)) for (const s of [-1, 1]) { const r = (a * Math.PI) / 180, side = r + s * Math.PI / 2; this.puff(x + Math.cos(r) * 14 + Math.cos(side) * 16, y + Math.sin(r) * 8 + Math.sin(side) * 8, { ...WAKE, sp: [22, 46], ang: [a + s * 38 - 10, a + s * 38 + 10] }); }
    if (footfalls(from, p.dist, 128)) this.L.under.emit(x, y, { ...RING, size: 1, r: [14, 34] }, { tint: this.tint });
  }
  /** A hall floor carries you (ice, push tiles): one long scrape instead of footsteps. */
  slide(x, y, q, p) {
    const t = terrainAt(this.scene, p.x, p.y), from = q.state === 'step' ? q.dist : 0;
    if (!this._sliding || footfalls(from, p.dist, 128)) { this.stats.slides = (this.stats.slides || 0) + 1; this.cue(slideCue(t)); }
    this._sliding = true; if (footfalls(from, p.dist, 32)) this.puff(x, y, t === 'ice' ? { ...STEP_FX.ice, n: 3, sp: [20, 60] } : DUSTY);
  }
  /** A slab goes under (Fernwick hall): stone groans, then bubbles where it was. */
  sink(tx, ty) {
    const x = tx * TILE + 32, y = ty * TILE + 34; this.cue('sink'); for (const [delay, r1] of [[0.45, 22], [0.7, 30], [0.95, 20]]) this.L.under.emit(x, y, { ...RING, r: [4, r1], delay }, { tint: this.tint });
    this.L.under.emit(x, y, { shape: 'bubble', pal: ['#2c64a8', '#a8e0f0', '#ffffff'], n: 9, box: [36, 20], sp: [8, 20], ang: [-110, -70], size: [1, 2], life: [0.4, 0.8], delay: [0.4, 1.1] }, { tint: this.tint });
  }
  land(x, y, tx, ty) {
    const t = terrainAt(this.scene, tx, ty), wet = t === 'water'; this.stats.lands++; this.cue(wet ? 'land_water' : 'land'); if (!wet) this.cue('step_' + t, { gain: 0.8, delay: 0.02 });
    const l = STEP_FX[t] || DUSTY; for (const a of [[165, 205], [-25, 15]]) this.puff(x, y, { ...l, n: l.aged ? 6 : 8, size: l.aged ? [2, 3] : l.size, ang: a, sp: [150, 300], box: [28, 4], life: [0.35, 0.55], g: wet ? 320 : 0 }, 1); this.puff(x, y, { ...l, n: 5, sp: [60, 140] }, 1, 'over'); if (t === 'grass') for (const a of [[165, 200], [-20, 15]]) this.puff(x, y, { ...DUSTY, pal: ['#64462e', '#c49a64', '#e8d0a0'], n: 8, ang: a, sp: [170, 340], size: [2, 3], life: [0.35, 0.55] }, 1, 'over'); // above tall grass, or the blades hide it
    if (wet) { this.L.under.emit(x, y, { ...RING, r: [6, 34] }, { tint: this.tint }); }
  }
  /** A boulder ground to a stop on a square: dust along its foot. */
  scrape(tx, ty) { this.puff(tx * TILE + 32, ty * TILE + 58, { ...DUSTY, n: 9, box: [44, 4], sp: [30, 90], life: [0.35, 0.6] }, 1, 'over'); }
  /** Other walkers: visible dust and a very quiet rustle near you. */
  people() {
    const v = this.view(), p = this.scene.player;
    for (const n of this.scene.npcs?.list || []) { const m = n.mover; if (!m?.pixel) continue; const d = this.npc.get(m) || 0; this.npc.set(m, m.dist || 0); if (m.state !== 'step' || !footfalls(d, m.dist, 64)) continue;
      const { px, py } = m.pixel(), x = px + 32, y = py + 58; if (x < v.x || y < v.y || x > v.x + v.w || y > v.y + v.h) continue; const t = terrainAt(this.scene, m.tx, m.ty), far = Math.hypot(m.x - p.x, m.y - p.y); this.puff(x, y, STEP_FX[t], 0.7); if (far < 7) this.cue(t === 'grass' ? 'grass_npc' : 'step_' + t, { gain: 0.3 * (1 - far / 7), pan: Math.max(-0.8, Math.min(0.8, (m.x - p.x) / 7)) }); }
  }
  ambient() {
    const s = this.scene, v = this.view(), r = this.L.over.r, life = s.life, area = Math.min(2.2, (v.w * v.h) / (960 * 540)), key = `${s.map.name}|${s.phase}|${life.wet}|${this.pr.reduced}`;
    if (key !== this._ak) { this._ak = key; this.amb = ambientFor({ map: s.map.name, place: placeOf(s.map), phase: s.phase, wet: life.wet, reduced: this.pr.reduced, flowers: life.flowerCells?.length || 0 });
      const keep = new Set(this.amb.map((a) => a.kind)); for (const k in this.L) for (const q of this.L[k].list) if (q.kind && !keep.has(q.kind)) q.life = Math.min(q.life, q.t + 0.8); } // day petals fade when night falls
    for (const a of this.amb) { const K = LOOK[a.kind], P = this.L[K.layer], have = P.list.reduce((n, q) => n + (q.kind === a.kind ? 1 : 0), 0), first = this._seen !== key; if (have >= a.want * area) continue;
      for (let i = first ? Math.round(a.want * area) : 1; i > 0; i--) { const calm = this.pr.reduced ? 0.4 : 1, side = K.edge && !first && r() < 0.5; const lf = K.life[0] + r() * (K.life[1] - K.life[0]);
        P.add({ kind: a.kind, shape: K.shape, pal: this.tint && K.layer !== 'top' ? K.pal.map(this.tint) : K.pal, x: side ? v.x - 10 : v.x + r() * v.w, y: side ? v.y + r() * v.h : K.edge && !first ? v.y - 10 : v.y + r() * v.h, vx: K.v[0] * calm * (0.7 + r() * 0.6), vy: K.v[1] * calm * (0.7 + r() * 0.6), life: lf, t: first ? -0 : 0, size: Array.isArray(K.size) ? K.size[0] + Math.round(r() * (K.size[1] - K.size[0])) : K.size || 1, sway: (K.sway || 0) * calm, swayHz: K.hz || 1, spin: this.pr.reduced ? 0 : K.spin || 0, frame: Math.floor(r() * 4), alpha: K.alpha }); } }
    this._seen = key;
    if (s.tick % 30 === 0) { this.water = []; const m = s.map, x0 = Math.max(0, Math.floor(v.x / TILE)), y0 = Math.max(0, Math.floor(v.y / TILE)); for (let y = y0; y < Math.min(m.height, y0 + v.h / TILE + 1); y++) for (let x = x0; x < Math.min(m.width, x0 + v.w / TILE + 1); x++) { const c = m.code(x, y); if (c === 3 || c === 11) this.water.push([x, y]); } }
    if (this.water.length && !placeOf(s.map).indoor && r() < Math.min(0.5, this.water.length * (life.wet ? 0.012 : 0.0022)) * this.pr.density) { const [x, y] = this.water[Math.floor(r() * this.water.length)], X = x * TILE + 14 + r() * 36, Y = y * TILE + 14 + r() * 36; if (life.wet || r() < 0.45) this.L.under.emit(X, Y, { ...RING, r: [2, life.wet ? 9 : 14], size: 1, life: 0.8 }, { tint: this.tint }); else this.L.under.emit(X, Y, { shape: 'spark', pal: ['#4692ce', '#c8f0ff', '#ffffff'], n: 1, life: 0.6, spin: 4, size: 2 }, { tint: this.tint }); }
    if (life.wet && life.outdoor && r() < 0.9 * this.pr.density) this.L.under.emit(v.x + r() * v.w, v.y + r() * v.h, { shape: 'px', pal: ['#6a8cc0', '#b8d0ec', '#e8f4ff'], n: 3, sp: [16, 34], ang: [-150, -30], g: 160, life: 0.22, size: 2 }, { tint: this.tint });
  }
  draw(k, ctx, v) { const P = this.L[k]; if (P.count) P.draw(ctx, { z: v.zoom, ox: v.cam.x, oy: v.cam.y, w: ctx.canvas.width / v.zoom, h: ctx.canvas.height / v.zoom }); }
  state() { return { ...this.stats, under: this.L.under.count, over: this.L.over.count, top: this.L.top.count, ambient: (this.amb || []).map((a) => a.kind), water: this.water.length }; }
}
/** At most one `key` event per n ticks. */
function s60(o, key, n) { const t = o.scene.tick, l = (o._last ||= {}); if (t - (l[key] ?? -1e9) < n) return false; l[key] = t; return true; }
