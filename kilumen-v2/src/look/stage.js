// Kilumen V2 look: the depth stage. Turns the flat tile layers into standing objects with a base line (baseFootY):
//  - trees are drawn from the V2 tree sheet (art/world/overworld/v2/trees.png) instead of the one-tile wallpaper trees. A big crown
//    may lean over a neighbour square only when that square is solid; next to open ground a tree stays inside its own column.
//  - one sun (top left): every standing object throws a cool shadow to the lower right plus a tight contact shadow at its base.
//    They are baked once per map on a 2 px grid and tinted by the time-of-day grade.
//  - walk-behind: anyone whose feet are above an object's base line is covered by it; a soft cool silhouette shows the player.
import { TILE, WALKABLE } from '../overworld/constants.js?v=v0.2.115-alpha';
import { isIndoor } from '../overworld/clock.js?v=v0.2.115-alpha';
import { loadImage, loadJson } from '../overworld/assets.js?v=v0.2.115-alpha';
import { canopyOffset } from '../overworld/wind.js?v=v0.2.115-alpha';
import { gradeImage } from '../overworld/palette.js?v=v0.2.115-alpha';
import { multiTileObjects, roofRows, TALL_TOP } from './base_collision.js?v=v0.2.115-alpha';

const BASE = { tree_base: 'leaf', gh_tree_base: 'leaf', gh_tree_base_inner: 'leaf', treed_base: 'dark', snowpine_base: 'snow' };
const TOPS = /^(tree_top|treed_top|snowpine_top|gh_tree_top)$/, PINE2 = /^x_pine_snow(_small)?_(\d)_(\d)$/;
export const isTreeTile = (n = '') => n in BASE || TOPS.test(n) || PINE2.test(n);
/** Solid decoration that lies flat or is part of the terrain: no thrown shadow. */
const FLAT = /(ledge|cliff|track|bridge|boardwalk|rail|reeds_water|_mat|^mat_|barrier|tall_|fern|^gate_|plate_|stairs|crystal_grass|thicket|dock|pool|crop|garden_patch|cave_entrance|net$)/;
export const SUN = Object.freeze({ dx: 0.5, dy: 0.26, core: 0.2, rim: 0.12, ao: 0.3 }); // shadow offset per px of height, alphas

const hash = (x, y, s = 0) => { let h = (Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(s + 7, 1274126177)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t;
/** Smooth value noise: neighbouring trees share a hue, so a forest reads as groves. */
const grove = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y; return lerp(lerp(hash(X, Y, 9), hash(X + 1, Y, 9), u), lerp(hash(X, Y + 1, 9), hash(X + 1, Y + 1, 9), u), v); };

/** Trees of a map (pure): [{x, y, big, kind, pick, dx, dy, foot, cols}]. foot = baseFootY in native px. */
export function placeTrees(map, byId) {
  const out = [], solid = (x, y) => !map.inBounds(x, y) || (!WALKABLE.has(map.code(x, y)) && map.code(x, y) === 1);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const n = byId.get(map.tile('decoration', x, y))?.name; if (!n) continue;
    const p2 = PINE2.exec(n); let kind = BASE[n], cols = 1;
    if (p2) { if (+p2[2] !== 1 || +p2[3] !== 0) continue; kind = 'snow'; cols = p2[1] ? 1 : 2; }
    if (!kind) continue;
    const room = [-1, cols].every((d) => solid(x + d, y) && solid(x + d, y - 1)), deep = room && solid(x, y + 1) && solid(x, y - 1);
    const big = cols === 2 || (room && hash(x, y, 1) < (deep ? 0.6 : 0.4));
    out.push({ x, y, cols, kind, big, pick: Math.min(0.999, grove(x / 4.5, y / 3.5) * 0.75 + hash(x, y, 2) * 0.25),
      dx: deep && cols === 1 ? Math.round((hash(x, y, 3) - 0.5) * 14) : 0, dy: deep ? -Math.round(hash(x, y, 4) * 12) : 0, foot: (y + 1) * TILE });
  }
  return out;
}

export class Stage {
  constructor() { this.enabled = true; this.trees = null; this.meta = null; this.cache = new Map(); this._sil = new WeakMap(); this._tmp = null; }
  async load(dir) {
    try { const [img, meta] = await Promise.all([loadImage(dir + 'trees.png'), loadJson(dir + 'trees.json')]);
      this.meta = {}; for (const s of Object.values(meta.sprites)) (this.meta[s.kind] ||= []).push(s); this.trees = img;
    } catch (e) { console.warn('V2 stage: tree art missing, using map tiles', e.message); }
    return this;
  }
  get ready() { return this.enabled && !!this.trees; }
  /** Does the stage draw this tile itself? */
  owns(t) { return this.ready && !!t && (t._v2tree ??= isTreeTile(t.name)); }

  scene(v) {
    const m = v.map, sig = (m._v2rev || 0) + '|' + (v.tileset1x || v.tileset).url; let e = this.cache.get(m);
    if (e && e.sig === sig) return e;
    const byId = v.tileset.byId, objs = [], at = new Map();
    for (const t of placeTrees(m, byId)) {
      const set = this.meta[t.kind + (t.big ? '_l' : '_s')] || this.meta[t.kind + '_s'], s = set[Math.floor(t.pick * set.length)];
      objs.push({ tree: true, t, s, X: t.x * TILE + (t.cols * TILE - s.w) / 2 + t.dx, Y: t.foot - s.h - 3 + t.dy, w: s.w, h: s.h, foot: t.foot });
    }
    const multi = multiTileObjects(m, byId).filter((o) => !isTreeTile(o.cells[0] && byId.get(o.cells[0].id)?.name));
    for (const o of multi) { const rows = roofRows(o) || (TALL_TOP.test(o.name + '_0_0') ? o.h - 1 : 0);
      if (rows) objs.push({ o, X: o.x * TILE, Y: o.y * TILE, w: o.w * TILE, h: o.h * TILE, foot: (o.y + o.h) * TILE }); }
    for (const b of objs) for (let cy = Math.floor(b.Y / TILE); cy * TILE < b.Y + b.h; cy++) for (let cx = Math.floor(b.X / TILE); cx * TILE < b.X + b.w; cx++) { const k = cx + ',' + cy; let l = at.get(k); if (!l) at.set(k, l = []); l.push(b); }
    const rows = new Map(); for (const b of objs) if (b.tree) { const r = b.t.y; if (!rows.has(r)) rows.set(r, []); rows.get(r).push(b); }
    e = { sig, objs, at, rows, multi, shadow: null, tint: null };
    this.cache.set(m, e); if (this.cache.size > 3) { const [k, o] = this.cache.entries().next().value; if (o.shadow) o.shadow.width = o.shadow.height = 0; this.cache.delete(k); }
    return e;
  }

  sheet(v) { return v.grade && !v.grade.identity ? gradeImage(this.trees, v.grade, 'map') : this.trees; }

  drawTree(ctx, v, b, cam, img) {
    const { s } = b, X = b.X - cam.x, Y = b.Y - cam.y, o = v.wind?.on ? canopyOffset(b.t.x, b.t.y, v.wind.s, v.wind.k) : 0;
    if (!o) { ctx.drawImage(img, s.x, s.y, s.w, s.h, X, Y, s.w, s.h); return; }
    const a = Math.round(s.h * 0.34), c = Math.round(s.h * 0.62), h = o > 0 ? Math.ceil(o / 2) : Math.floor(o / 2); // crown leans, trunk stands still
    ctx.drawImage(img, s.x, s.y, s.w, a, X + o, Y, s.w, a);
    ctx.drawImage(img, s.x, s.y + a, s.w, c - a, X + h, Y + a, s.w, c - a);
    ctx.drawImage(img, s.x, s.y + c, s.w, s.h - c, X, Y + c, s.w, s.h - c);
  }

  /** All trees in view, back to front (static pass, before the characters). */
  drawTrees(ctx, v, y0, y1) {
    if (!this.ready) return;
    const e = this.scene(v), img = this.sheet(v), W = ctx.canvas.width;
    for (let y = y0; y <= y1 + 2; y++) for (const b of e.rows.get(y) || []) if (b.X + b.w > v.cam.x && b.X < v.cam.x + W) this.drawTree(ctx, v, b, v.cam, img);
  }

  /** Redraw what stands in front of an actor over it, then its silhouette where it is hidden (player only). */
  cover(r, v, a) {
    if (!this.ready || a._swim) return;
    const e = this.scene(v), w = a.w || TILE, h = a.h || 96, x0 = a.px + (TILE - w) / 2, y0 = a.py + TILE - h, hit = new Set();
    for (let cy = Math.floor(y0 / TILE); cy * TILE < y0 + h; cy++) for (let cx = Math.floor(x0 / TILE); cx * TILE < x0 + w; cx++) for (const b of e.at.get(cx + ',' + cy) || []) if (b.foot > a.feet + 1) hit.add(b);
    if (!hit.size) return;
    const t = (this._tmp ||= document.createElement('canvas')); if (t.width !== w || t.height !== h) { t.width = w; t.height = h; } const g = t.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false; g.clearRect(0, 0, w, h);
    const cam = { x: x0, y: y0 }, img = this.sheet(v), keep = r.ctx;
    for (const b of [...hit].sort((p, q) => p.foot - q.foot)) {
      if (b.tree) { this.drawTree(g, v, b, cam, img); continue; }
      r.ctx = g; try { for (const c of b.o.cells) if (Math.abs(c.x * TILE - x0) < TILE + w && c.y * TILE < y0 + h && (c.y + 1) * TILE > y0) r.tile({ ...v, cam, zoom: 1 }, v.map.tile(c.layer, c.x, c.y), c.x, c.y); } finally { r.ctx = keep; }
    }
    const z = v.zoom, X = (x0 - v.cam.x) * z, Y = (y0 - v.cam.y) * z;
    keep.drawImage(t, 0, 0, w, h, X, Y, w * z, h * z);
    if (!a.player || !a.img) return;
    g.globalCompositeOperation = 'source-in'; const k = a.sheetScale || 1;
    g.drawImage(this.tinted(a.img), a.col * w * k, a.row * h * k, w * k, h * k, 0, -(a.lift || 0), w, h);
    keep.globalAlpha = 0.5; keep.drawImage(t, 0, 0, w, h, X, Y, w * z, h * z); keep.globalAlpha = 1;
  }

  /** Flat cool copy of a sprite sheet (silhouettes and thrown shadows). */
  tinted(img, colour = '#2a3170') {
    let m = this._sil.get(img); if (!m) this._sil.set(img, m = {}); if (m[colour]) return m[colour];
    const c = document.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height; const g = c.getContext('2d');
    g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); return (m[colour] = c);
  }

  // ---- shadows ----------------------------------------------------------------------------------------------------
  _bake(v, e) {
    const m = v.map, byId = v.tileset.byId, ts = v.tileset1x || v.tileset, S = ts.size, w = (m.width * TILE) / 2, h = (m.height * TILE) / 2;
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
    const [M, g] = mk(), [A, a] = mk(), [out, o] = mk(); g.fillStyle = a.fillStyle = '#000';
    const cast = (img, sx, sy, sw, sh, X, foot, dw, dh, k = 1) => { // picture laid on the ground: height -> right and down
      g.setTransform(0.5, 0, -SUN.dx * k * 0.5, -SUN.dy * k * 0.5, (X + SUN.dx * k * dh) / 2, (foot + SUN.dy * k * dh) / 2); g.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh); g.setTransform(1, 0, 0, 1, 0, 0); };
    const pad = (cx, y, rw, rh) => { for (let i = -rh; i <= rh; i += 2) { const q = Math.round((rw * Math.sqrt(1 - (i / (rh + 1)) ** 2)) / 2) * 2; a.fillRect((cx - q) / 2, (y + i) / 2, q, 1); } };
    const seen = new Set();
    for (const b of e.objs) if (b.tree) { const below = m.code(b.t.x, b.t.y + 1), right = m.code(b.t.x + b.t.cols, b.t.y), under = isTreeTile(byId.get(m.tile('decoration', b.t.x, b.t.y + 1))?.name) && isTreeTile(byId.get(m.tile('decoration', b.t.x + b.t.cols, b.t.y))?.name);
      if (under && below === 1 && right === 1) continue; // deep in the forest: never seen
      cast(this.trees, b.s.x, b.s.y, b.s.w, b.s.h, b.X, b.foot - 5, b.w, b.h, 0.62); pad(b.X + b.w / 2 + 2, b.foot - 5, b.big ? 18 : 13, 4); }
    for (const b of e.multi) { // buildings and big props: a solid block swept away from the sun
      for (const c of b.cells) seen.add(c.x + ',' + c.y);
      if (b.t.walkable !== false && b.t.collision === 'walk' || FLAT.test(b.name) || !b.cells.some((c) => m.code(c.x, c.y) === 1)) continue;
      const house = b.t.category === 'building' && b.w >= 3 && b.h >= 3;
      if (!house) { for (const c of b.cells) { const t = ts.byId.get(c.id), im = t && ts.images.get(t.sheet); if (im) cast(im, (t.index % ts.columns) * S, Math.floor(t.index / ts.columns) * S, S, S, c.x * TILE + SUN.dx * 0.62 * (b.h - 1 - c.r) * TILE, (b.y + b.h) * TILE - 4 + SUN.dy * 0.62 * (b.h - 1 - c.r) * TILE, TILE, TILE, 0.62); } continue; }
      const H = Math.min(116, b.h * TILE * 0.36), D = Math.min(b.h - 2, 3) * TILE * 0.72, x0 = (b.x * TILE + 6) / 2, x1 = ((b.x + b.w) * TILE - 6) / 2, y1 = ((b.y + b.h) * TILE - 2) / 2, yb = y1 - D / 2, qx = (H * SUN.dx) / 2, qy = (H * SUN.dy) / 2;
      for (let i = 0; i <= qx; i++) { const f = i / qx; g.fillRect(Math.round(x0 + i), Math.round(yb + qy * f), Math.round(x1 - x0), Math.round(y1 - yb)); }
      a.fillRect(x0 - 1, y1 - 2, x1 - x0 + 3, 5); a.fillRect(x1, yb, 3, y1 - yb + 2);
    }
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) { // single-square props
      const id = m.tile('decoration', x, y), t = id && ts.byId.get(id); if (!t || seen.has(x + ',' + y) || isTreeTile(t.name) || FLAT.test(t.name) || t.collision === 'walk' || m.code(x, y) === 0) continue;
      const im = ts.images.get(t.sheet); if (!im) continue; const wide = /fence|hedge|bench|planter|stall/.test(t.name);
      cast(im, (t.index % ts.columns) * S, Math.floor(t.index / ts.columns) * S, S, S, x * TILE, (y + 1) * TILE - (wide ? 6 : 5), TILE, TILE, 0.8); if (!wide) pad(x * TILE + 34, (y + 1) * TILE - 5, /lamp|sign|lantern/.test(t.name) ? 8 : 20, 3);
    }
    o.globalAlpha = SUN.rim; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { o.globalCompositeOperation = 'source-over'; o.globalAlpha = SUN.rim / 2.4; o.drawImage(M, i, j); }
    o.globalAlpha = SUN.core; o.drawImage(M, 0, 0); o.globalAlpha = SUN.ao; o.drawImage(A, 0, 0); o.globalAlpha = 1;
    for (const c of [M, A]) c.width = c.height = 0;
    return out;
  }

  /** Thrown + contact shadows, right after the ground layer. */
  drawShadows(ctx, v) {
    if (!this.ready || isIndoor(v.map.name)) return;
    const e = this.scene(v); if (!e.shadow) e.shadow = this._bake(v, e);
    const night = v.grade?.name?.startsWith('night'), col = night ? 'rgb(10,12,44)' : 'rgb(18,24,52)', z = v.zoom, W = ctx.canvas.width / z, H = ctx.canvas.height / z;
    if (e.tint !== col) { const g = e.shadow.getContext('2d'); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, e.shadow.width, e.shadow.height); e.tint = col; }
    const cx = Math.floor(v.cam.x / 2) * 2, cy = Math.floor(v.cam.y / 2) * 2;
    ctx.globalAlpha = night ? 0.7 : 1; ctx.drawImage(e.shadow, cx / 2, cy / 2, W / 2 + 2, H / 2 + 2, (cx - v.cam.x) * z, (cy - v.cam.y) * z, (W + 4) * z, (H + 4) * z); ctx.globalAlpha = 1;
  }

  /** One actor: tight contact shadow + its own picture thrown to the lower right. */
  actorShadow(ctx, v, a) {
    if (!this.ready || !a.img) return;
    if (!isIndoor(v.map.name)) for (const b of this.scene(v).at.get(Math.floor((a.px + TILE / 2) / TILE) + ',' + Math.floor((a.py + TILE - 6) / TILE)) || []) if (b.foot > a.feet + 1) return; // behind a roof or crown: its shadow is hidden too
    const z = v.zoom, w = a.w || TILE, h = a.h || 96, k = a.sheetScale || 1, X = (a.px - v.cam.x) * z, foot = (a.py + TILE - 6 - v.cam.y) * z, out = !isIndoor(v.map.name), L = out ? 0.6 : 0.34, up = a.lift || 0;
    const S = this.tinted(a.img, '#121834');
    ctx.save(); ctx.globalAlpha = out && !v.grade?.name?.startsWith('night') ? 0.3 : 0.2;
    ctx.setTransform(1, 0, -SUN.dx * L, -SUN.dy * L, X + ((TILE - w) / 2) * z + SUN.dx * L * h * z + up * z * 0.4, foot + SUN.dy * L * h * z);
    ctx.drawImage(S, a.col * w * k, a.row * h * k, w * k, h * k, 0, 0, w * z, h * z); ctx.restore();
    ctx.fillStyle = 'rgba(18,24,52,0.36)'; const r = Math.round((h <= 64 ? 12 : 14) - up * 0.3);
    for (const [i, q] of [[-2, 0.7], [-1, 0.95], [0, 1], [1, 0.95], [2, 0.7]]) ctx.fillRect(X + (TILE / 2 + 1 - Math.round(r * q)) * z, foot + i * z * 1 + z, Math.round(r * q) * 2 * z, z);
  }
}
