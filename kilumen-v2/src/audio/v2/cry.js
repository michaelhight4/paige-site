// Kilumen V2 creature cries (lane 2). Gary: one shared Kilu cry for every species; the vault: cries belong to a family. So every cry IS
// the approved recording (audio/sfx/kilu_cry), and a family only re-orders its two chirps and sings them higher or lower. Pure, node-testable.
import { hash } from './synth.js?v=v0.2.115-alpha';

/** The two chirps inside the recording: [start, length] in seconds. */
export const CHIRPS = { a: [0, 0.122], b: [0.122, 0.195] };
/** Calls: [chirp, start (s), semitones]. Every one is short, so a battle never waits for it. */
export const CALLS = [
  [['a', 0, 0], ['b', 0.122, 0]], // as recorded
  [['b', 0, 0], ['a', 0.21, 3]],
  [['a', 0, 0], ['a', 0.13, 2], ['b', 0.26, 4]],
  [['b', 0, 2], ['b', 0.22, -2]],
  [['a', 0, 4], ['b', 0.14, -1]],
  [['b', 0, 0]],
];
const DEEP = new Set(['earth', 'magma', 'dark', 'swamp', 'demon', 'devil', 'dragos', 'ghost']); // rounder, darker voices

/**
 * species: { id, line, stage, el, baseStats }. byId(id) -> species, to follow prevo links; pos: place in its line when the data has no stage. mood: 'call' | 'faint'.
 * -> { notes: [{ off, dur, at, rate }], lp (Hz), len (s) }. A family shares its call; a grown form sings lower than its young, a heavy one lower still.
 */
export function cryFor(species, { mood = 'call', byId, pos = 0 } = {}) {
  const s = species || {}; let root = s, n = 0; for (let p; n < 5 && (p = root.prevo && byId?.(root.prevo)); n++) root = p;
  const h = hash('cry:' + (s.line ?? root.id ?? 'kilu')), call = CALLS[h % CALLS.length], bulk = (s.baseStats?.hp || 68) + (s.baseStats?.def || 67);
  const age = Math.max(n, pos, s.stage > 0 ? s.stage : 0), key = ((h >>> 8) % 7) - 3 - age * 2.5 - Math.max(-2, Math.min(3, (bulk - 135) / 20)), low = mood === 'faint' ? -4 : 0;
  const lp = (DEEP.has(s.el?.[0]) ? 3200 : 6500) * (mood === 'faint' ? 0.55 : 1), slow = mood === 'faint' ? 1.25 : 1;
  const notes = call.map(([c, at, st], i) => { const [off, dur] = CHIRPS[c], rate = 2 ** (Math.max(-10, Math.min(9, key + st + low - (mood === 'faint' ? i * 2 : 0))) / 12); return { off, dur, at: at * slow, rate }; });
  for (let i = 1; i < notes.length; i++) notes[i].at = Math.max(notes[i].at, notes[i - 1].at + notes[i - 1].dur / notes[i - 1].rate * 0.92); // a slowed chirp never runs into the next one
  return { notes, lp, len: Math.max(...notes.map((x) => x.at + x.dur / x.rate)) };
}
