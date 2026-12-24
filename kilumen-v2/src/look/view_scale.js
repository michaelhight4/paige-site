// Kilumen V2 look: desktop framing (pure). The world is always drawn at 1x native art (64 px tiles, whole pixels) into a small
// backing canvas; present.js enlarges that frame to the window with a sharp pixel filter. So any scale is allowed (1.25, 1.5,
// ...) without uneven or blurry pixels, and a bigger monitor shows the same generous slice of world, only larger.
import { TILE } from '../overworld/constants.js?v=v0.2.115-alpha';

/** World tiles we want from the top to the bottom of the window outdoors (classic handheld framing is about 10-12). */
export const VIEW_TILES_H = 10.5;
const STEP = 0.25, FINE = 0.125;
const snap = (n, s) => Math.max(1, Math.round(n / s) * s);

/** Screen px per native px outdoors for a window height in device px. */
export function baseScale(h) { return snap(h / (VIEW_TILES_H * TILE), STEP); }

/** Rooms: come closer until the whole room fills the window (dollhouse framing), at most 1.6x the outdoor scale. */
export function viewScale(w, h, map = null, indoor = false) {
  const base = baseScale(h);
  if (!map || !indoor) return base;
  const fit = Math.min(h / (map.height * TILE), w / (map.width * TILE));
  return Math.max(base, Math.min(base * 1.6, Math.floor(fit / FINE) * FINE));
}

/** Backing canvas size + scale for a window (device px). */
export function frameFor(w, h, map, indoor) {
  const s = viewScale(w, h, map, indoor);
  return { scale: s, w: Math.max(1, Math.round(w / s)), h: Math.max(1, Math.round(h / s)) };
}
