// Kilumen V2 look: per-tile recolour cache. A ground tile is recoloured once per time-of-day grade (ramps.js) and kept as a
// 64 px canvas; the renderer then blits it like any tile. Everything not in a ramp class goes through the normal path.
import { TILE } from '../overworld/constants.js?v=v0.2.115-alpha';
import { rampClass, rampPixels } from './ramps.js?v=v0.2.115-alpha';
import { lutLookup } from '../overworld/palette.js?v=v0.2.115-alpha';

const byImg = new WeakMap(); // sheet image or tile canvas -> Map(key -> canvas)
const classOf = new WeakMap(); // tile object -> class | null

export function tileClass(t) { let c = classOf.get(t); if (c === undefined) classOf.set(t, c = rampClass(t.name)); return c; }

/** Recoloured copy of one 64 px cell of a 1x image. */
export function rampTile(img, sx, sy, cls, grade) {
  let m = byImg.get(img); if (!m) byImg.set(img, m = new Map());
  const id = grade && !grade.identity ? grade : null, key = sx + ',' + sy + ',' + cls;
  let e = m.get(key); if (!e) m.set(key, e = new Map());
  let c = e.get(id); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = TILE;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; x.drawImage(img, sx, sy, TILE, TILE, 0, 0, TILE, TILE);
  const d = x.getImageData(0, 0, TILE, TILE); rampPixels(d.data, cls, id, id?.lut ? (k) => lutLookup(id.lut, k >> 16, (k >> 8) & 255, k & 255) : null); x.putImageData(d, 0, 0);
  if (e.size > 6) e.clear(); // grades change through the day: keep only a few
  e.set(id, c); return c;
}
