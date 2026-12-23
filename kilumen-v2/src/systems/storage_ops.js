// Kilumen V2 storage: the moves behind the Storage screen (src/ui/storage_screen.js). No DOM. Tests: tests/v2_storage.test.mjs.
// Every function returns {ok, reason?} and either finishes or changes nothing.
import { isFainted, speciesInfo } from './creature.js?v=v0.2.115-alpha';
import { takeHeld } from './held.js?v=v0.2.115-alpha';

/** Stored creatures, with where they are: one box (el = null), or every box that has a creature of element `el`. */
export function storedView(archive, box, el = null) {
  if (!el) return archive.box(box).map((c, slot) => ({ c, box, slot }));
  return archive.boxes.flatMap((b, bi) => b.map((c, slot) => ({ c, box: bi, slot }))).filter((e) => (speciesInfo(e.c.species)?.el || []).includes(el));
}
/** Elements that have at least one stored creature, in the order given. */
export const storedElements = (archive, order) => order.filter((el) => storedView(archive, 0, el).length > 0);

const canLeave = (party, c) => party.some((x) => x !== c && !isFainted(x)); // the last creature able to battle always stays

/** Trade places: team creature i <-> stored creature. Works with a full team. */
export function swapWithTeam(sys, i, box, slot) {
  const L = sys.party.list, a = L[i], b = sys.archive.box(box)[slot];
  if (!a || !b) return { ok: false, reason: 'none' };
  if (!canLeave(L, a) && isFainted(b)) return { ok: false, reason: 'last_one' };
  sys.archive.box(box)[slot] = a; L[i] = b; sys.party._changed(i === 0);
  return { ok: true };
}
/** Move a stored creature to another box. */
export function moveToBox(sys, box, slot, to) {
  if (to === box) return { ok: false, reason: 'same' };
  const dst = sys.archive.box(to); if (dst.length >= sys.archive.cfg.archiveBoxSize) return { ok: false, reason: 'box_full' };
  const c = sys.archive.take(box, slot); if (!c) return { ok: false, reason: 'none' };
  dst.push(c); return { ok: true };
}
/** Sort one box: 'level' (high to low) or 'kind' (Kilindex order, then level). */
export function sortBox(archive, box, by, indexOf) {
  archive.box(box).sort((a, b) => (by === 'kind' ? indexOf(a.species) - indexOf(b.species) : 0) || b.level - a.level);
}
/** Let a creature go for good. from: {team: i} or {box, slot}. Its held item goes back to the pack first; locked creatures and the last one able to battle stay. */
export function release(sys, from) {
  const L = sys.party.list, team = from.team != null, c = team ? L[from.team] : sys.archive.box(from.box)[from.slot];
  if (!c) return { ok: false, reason: 'none' };
  if (c.locked) return { ok: false, reason: 'locked' };
  if (team && !canLeave(L, c)) return { ok: false, reason: 'last_one' };
  const item = c.held || null; if (item && !takeHeld(sys.bag, c).ok) return { ok: false, reason: 'bag_full' };
  if (team) { L.splice(from.team, 1); sys.party._changed(from.team === 0); } else sys.archive.take(from.box, from.slot);
  return { ok: true, c, item };
}
