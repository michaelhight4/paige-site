// Kilumen V2 look: the land past the map edge. The camera always centres the player, so at every town and trail exit half of a desktop
// window used to be black. Here the edge squares carry on outward: a road runs out, a forest goes on, the sea stays sea. Picture only:
// nobody can walk there, exits and collision stay as they are. Rooms keep their dark surround (a doll's house on black).
import { isIndoor } from '../overworld/clock.js?v=v0.2.115-alpha';

/** How many squares past the edge can be seen: half of a 21:9 window sideways, half a view up and down. */
export const MARGIN = Object.freeze({ x: 14, y: 7 });
export const hasBeyond = (name = '') => /_cave_int$/.test(name) || (!isIndoor(name) && !/arena|_int$/.test(name));
const SKY = /^r9_cloud(line|way)$/; // these two float above the clouds
const clamp = (n, hi) => Math.max(0, Math.min(hi - 1, n)), VARIANT = /^(.*_)?(grass|grass_dark|sand|snow|mud|moss|cave)_(\d)$/;
/** Nearest map square of a square outside. */
export const edgeOf = (m, x, y) => [clamp(x, m.width), clamp(y, m.height)];
/** Ground tile id to draw outside (pure). A little sideways shuffle inside the same plain ground, so the last row does not repeat as stripes. */
export function groundBeyond(m, byId, x, y) {
  if (SKY.test(m.name)) { if (m._v2cloud === undefined) { m._v2cloud = 0; for (const t of byId.values()) if (t.name === 'ar_cloud') { m._v2cloud = t.id; break; } } if (m._v2cloud) return m._v2cloud; }
  const [a, b] = edgeOf(m, x, y), id = m.tile('ground', a, b), n = byId.get(id)?.name || '', v = VARIANT.exec(n); if (!v) return id;
  const h = ((x * 73856093) ^ (y * 19349663)) >>> 0, p = x === a ? clamp(a + (h % 7) - 3, m.width) : a, q = x === a ? b : clamp(b + (h % 7) - 3, m.height), o = m.tile('ground', p, q), w = VARIANT.exec(byId.get(o)?.name || '');
  return w && w[2] === v[2] && w[1] === v[1] ? o : id;
}
/** Decoration tile name on the edge square next to a square outside. */
export const decoBeyond = (m, byId, x, y) => { if (SKY.test(m.name)) return ''; const [a, b] = edgeOf(m, x, y); return byId.get(m.tile('decoration', a, b))?.name || ''; };
