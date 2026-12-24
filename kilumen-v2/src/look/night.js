// Kilumen V2 look: moonlight that keeps every object's own colour (pure). V1 mapped night to one blue ramp, so roofs, grass and
// people all turned the same blue. Here a day colour is darkened, cooled and slightly greyed: a red roof stays a dim plum red,
// grass a deep teal green, and warm lamp pools have something to be warm against.
import { buildLut } from '../overworld/nightfx.js?v=v0.2.115-alpha';
const rgb = (n) => [n >> 16, (n >> 8) & 255, n & 255], int = (a) => (a[0] << 16) | (a[1] << 8) | a[2];
export function moonlit(c, people = false) {
  const L = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2], keep = people ? 0.85 : 0.72, k = people ? 1.16 : 1;
  return c.map((v, i) => Math.max(0, Math.min(255, Math.round((L + (v - L) * keep) * [0.40, 0.50, 0.70][i] * k + [16, 21, 44][i]))));
}
/** Low sun: gold light, violet shade; again multiplied onto the object's own colour instead of replacing it. */
const SKY = { dusk: { mul: [1.0, 0.82, 0.74], add: [10, 4, 20], keep: 0.94 }, dawn: { mul: [0.97, 0.90, 0.93], add: [10, 8, 16], keep: 0.9 } };
export function lowSun(c, kind) { const S = SKY[kind], L = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; return c.map((v, i) => Math.max(0, Math.min(255, Math.round((L + (v - L) * S.keep) * S.mul[i] + S.add[i])))); }
export function lowSunGrade(base, pal, kind) {
  let g = made.get(base); if (g) return g;
  const f = (c) => int(lowSun(c, kind)), lut = buildLut(f);
  g = { ...base, name: base.name + '+sun', identity: false, map: new Map(pal.map((n) => [n, f(rgb(n))])), lut, spriteLut: lut, litLut: base.litLut || base.lut, cache: new WeakMap() };
  made.set(base, g); return g;
}
const made = new WeakMap();
/** Copy of a prepared grade with local-hue moonlight; the lit map (lamps, windows, crystals) is untouched. */
export function moonHueGrade(base, pal) {
  let g = made.get(base); if (g) return g;
  const map = new Map(pal.map((n) => [n, int(moonlit(rgb(n)))])), rim = new Map([...new Set(map.values())].map((n) => [n, int(rgb(n).map((v, i) => Math.round(v + ([150, 176, 214][i] - v) * 0.3)))]));
  g = { ...base, name: base.name + '+moonhue', identity: false, map, lut: buildLut((c) => int(moonlit(c))), spriteLut: buildLut((c) => int(moonlit(c, true))), litLut: base.litLut || base.lut, cache: new WeakMap(), moon: { kind: 'night', rim } };
  made.set(base, g); return g;
}
