// Kilumen V2 look: per-tile recolour cache. A ground tile is recoloured once per time-of-day grade (ramps.js) and kept as a
// 64 px canvas; the renderer then blits it like any tile. Everything not in a ramp class goes through the normal path.
import { TILE } from '../overworld/constants.js?v=v0.2.115-alpha';
import { rampClass, regionClass, rampPixels } from './ramps.js?v=v0.2.115-alpha';
import { lutLookup } from '../overworld/palette.js?v=v0.2.115-alpha';

const byImg = new WeakMap(); // sheet image or tile canvas -> Map(key -> canvas)
const classOf = new WeakMap(); // tile object -> class | null

export function tileClass(t, map = '') { let c = classOf.get(t); if (c === undefined) classOf.set(t, c = rampClass(t.name)); return map ? regionClass(map, c) : c; }

/** V1 painted a tiny window on every square of these walls: keep one in three (offices one in two), the squares between are plain wall.
 *  hidden = a tall piece stands in front: no window half behind it. */
export function blindWall(name, x, hidden = false) { return hidden && /^iwall_upper_(house\d?|office)$/.test(name) ? 'wall+' : /^iwall_upper_house\d?$/.test(name) ? (((x % 3) + 3) % 3 === 1 ? null : 'wall+') : name === 'iwall_upper_office' ? (x & 1 ? null : 'wall+') : null; }
/** Paper over the painted window with the clean strip left of it. */
function paperOver(a) { for (let y = 16; y < TILE; y++) for (let x = 8; x < 58; x++) { const s = (y * TILE + (x & 7)) * 4, d = (y * TILE + x) * 4; for (let i = 0; i < 4; i++) a[d + i] = a[s + i]; } }

/** Recoloured copy of one 64 px cell of a 1x image. */
export function rampTile(img, sx, sy, cls, grade) {
  let m = byImg.get(img); if (!m) byImg.set(img, m = new Map());
  const id = grade && !grade.identity ? grade : null, key = sx + ',' + sy + ',' + cls;
  let e = m.get(key); if (!e) m.set(key, e = new Map());
  let c = e.get(id); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = TILE;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; x.drawImage(img, sx, sy, TILE, TILE, 0, 0, TILE, TILE);
  const d = x.getImageData(0, 0, TILE, TILE); if (cls === 'wall+') { paperOver(d.data); cls = 'wall'; } rampPixels(d.data, cls, id, id?.lut ? (k) => lutLookup(id.lut, k >> 16, (k >> 8) & 255, k & 255) : null); x.putImageData(d, 0, 0);
  if (e.size > 6) e.clear(); // grades change through the day: keep only a few
  e.set(id, c); return c;
}
