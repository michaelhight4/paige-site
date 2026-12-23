// Kilumen V2 SFX bank (lane 2): every sound effect as a recipe for synth.js. Pure data + maths (node-testable).
// Rule from the vault (04_Audio_And_FX): every important sound = transient (click) + body (material) + tail (decay).
// CUES[id] = { cat, db, n, make(v, r) -> { layers, echo? } }
//   cat  bus category (volume balance + pitch jitter, CATS below)   db   target loudness of the loudest 50 ms (dBFS)
//   n    number of variants (steps, hits...), so repeats never sound like a machine gun         r  seeded random 0..1
import { addLayer, burstRms, echo, glide, hash, hz, layerDur, peak, rng, scale, db } from './synth.js?v=v0.2.115-alpha';

/** jitter: random pitch +/- on every play; min: shortest gap (ms) between two plays of one id; max: voices of one id. */
export const CATS = Object.freeze({
  ui: { jitter: 0.008, min: 28, max: 3 }, step: { jitter: 0.045, min: 50, max: 4 }, move: { jitter: 0.03, min: 60, max: 3 },
  hit: { jitter: 0.03, min: 20, max: 4 }, fx: { jitter: 0.015, min: 40, max: 3 }, jingle: { jitter: 0, min: 200, max: 1 }, amb: { jitter: 0.06, min: 120, max: 3 },
});

const N = (at, midi, len, g, o = {}) => ({ w: 'pulse', d: 0.25, f: hz(midi), at, a: 0.004, h: len * 0.55, r: len * 0.6 + 0.08, g, lp: 5200, ...o });
const click = (g = 0.5, f = 3200, at = 0) => ({ w: 'noise', at, a: 0.0005, r: 0.012, g, hp: f });
const thud = (f, g, r = 0.12, at = 0) => ({ w: 'sine', at, f: [[0, f * 2.4], [0.03, f], [0.03 + r, f * 0.7]], a: 0.001, r, g });

// ---- footsteps: heel + toe, two short contacts of the right material ------------------------------------------------
const step = (heel, toe, gap = 0.045) => (v, r) => ({ layers: [...heel(v, r, 0), ...toe(v, r, gap + r() * 0.012)] });
const rustle = (lo, hi, g, r) => (v, rd, at) => [{ w: 'noise', at, a: 0.008 + rd() * 0.006, h: 0.012, r, g, hp: lo * (0.9 + rd() * 0.25), lp: hi * (0.85 + rd() * 0.3) }];
const knock = (f, q, g, r) => (v, rd, at) => [{ w: 'noise', at, a: 0.0008, r, g, lp: f * (0.92 + v * 0.05 + rd() * 0.06), hp: f * 0.45, q }, thud(f * 0.22, g * 0.5, r * 0.9, at)];
const STEPS = {
  step_grass: { db: -31, make: step(rustle(1500, 6800, 0.5, 0.075), rustle(2200, 8200, 0.36, 0.06)) },
  step_path: { db: -31, make: step((v, r, at) => [...knock(900, 1.1, 0.5, 0.05)(v, r, at), { w: 'grit', f: 5200, at, a: 0.002, r: 0.05, g: 0.2, hp: 1800 }], (v, r, at) => [{ w: 'grit', f: 6400, at, a: 0.004, r: 0.06, g: 0.22, hp: 2200 }]) },
  step_wood: { db: -30, make: step(knock(620, 3.2, 0.7, 0.075), knock(840, 3.4, 0.34, 0.05), 0.055) },
  step_bridge: { db: -29, make: step(knock(430, 4.2, 0.8, 0.12), knock(560, 4, 0.4, 0.09), 0.06) },
  step_stone: { db: -31, make: step((v, r, at) => [click(0.5, 3600, at), ...knock(1700, 2.4, 0.42, 0.04)(v, r, at)], (v, r, at) => [click(0.28, 4200, at), ...knock(2200, 2.4, 0.2, 0.03)(v, r, at)]) },
  step_metal: { db: -31, make: step((v, r, at) => [click(0.4, 3000, at), { w: 'sine', f: 540 + v * 40, fm: [2.76, 1.6, 0.05], at, a: 0.001, r: 0.13, g: 0.3 }, ...knock(1300, 2, 0.3, 0.05)(v, r, at)], (v, r, at) => [click(0.2, 3600, at)]) },
  step_carpet: { db: -36, make: step(knock(320, 0.8, 0.6, 0.06), rustle(700, 2400, 0.12, 0.05)) },
  step_sand: { db: -32, make: step(rustle(900, 3600, 0.5, 0.1), rustle(1300, 4600, 0.34, 0.09), 0.06) },
  step_snow: { db: -31, make: step((v, r, at) => [0, 1, 2, 3].map((i) => ({ w: 'grit', f: 2600 + r() * 1600, at: at + i * 0.013 + r() * 0.005, a: 0.002, r: 0.024, g: 0.4 - i * 0.06, lp: 3800, hp: 700 })), (v, r, at) => [0, 1].map((i) => ({ w: 'grit', f: 3400 + r() * 1200, at: at + i * 0.014, a: 0.002, r: 0.02, g: 0.22, lp: 4600, hp: 900 })), 0.07) },
  step_mud: { db: -31, make: step((v, r, at) => [{ w: 'brown', at, a: 0.006, r: 0.09, g: 1.1, lp: [[0, 500], [0.05, 1300], [0.1, 420]], q: 2.4 }], (v, r, at) => [{ w: 'sine', at, f: [[0, 190], [0.05, 340 + v * 30]], a: 0.004, r: 0.045, g: 0.24 }]) },
  step_water: { db: -30, make: step((v, r, at) => [{ w: 'noise', at, a: 0.006, r: 0.13, g: 0.5, lp: [[0, 4200], [0.12, 1200]], hp: 500 }, { w: 'sine', at: at + 0.02, f: [[0, 380], [0.05, 760 + v * 70]], a: 0.004, r: 0.05, g: 0.2 }], (v, r, at) => [{ w: 'sine', at: at + 0.02, f: [[0, 620], [0.04, 1150 + v * 60]], a: 0.003, r: 0.035, g: 0.13 }]) },
  step_ice: { db: -32, make: step((v, r, at) => [click(0.4, 5000, at), { w: 'sine', f: 2350 + v * 120, at, a: 0.001, r: 0.06, g: 0.12 }], (v, r, at) => [{ w: 'noise', at, a: 0.01, r: 0.05, g: 0.16, hp: 5200 }]) },
};

// ---- elemental hits -----------------------------------------------------------------------------------------------
const crack = (g = 0.8) => [{ w: 'noise', a: 0.0005, r: 0.028, g, hp: 1700 }, { w: 'pulse', d: 0.5, f: [[0, 900], [0.03, 160]], a: 0.0005, r: 0.035, g: g * 0.35 }];
const punch = (f = 82, g = 0.95, r = 0.2) => [{ w: 'sine', f: [[0, f * 4.2], [0.035, f * 1.3], [0.2, f * 0.72]], a: 0.001, h: 0.015, r, g, drive: 1.2 }];
/** Many small voices at once, each a filtered buzz with its own pitch, start and vowel: a crowd, never one person. */
const crowd = (r, s, n, [lo, hi], a, bright) => [{ w: 'noise', a: a * 1.4, h: s * 0.3, r: s * 0.6, g: 0.3, hp: 700, lp: [[0, 1100], [s * 0.3, bright * 1.7], [s, 1000]], q: 1.2 }, ...Array.from({ length: n }, () => { const f = lo + r() * (hi - lo), at = r() * s * 0.28, l = s * (0.45 + r() * 0.3); return { w: 'saw', at, f: [[0, f * 0.86], [0.12, f * (1.05 + r() * 0.2)], [l, f * 0.9]], vib: [4 + r() * 3, 0.35], a: a * (0.7 + r()), h: l * 0.3, r: l * 0.6, g: 0.075, lp: [[0, 600], [0.14, 900 + r() * (bright - 900)], [l, 620]], q: 3, pan: r() * 1.9 - 0.95 }; })];
const sparkle = (r, base, n, at, g, span = 0.18) => Array.from({ length: n }, (_, i) => ({ w: 'sine', f: hz(base + [0, 4, 7, 11, 14, 16, 19][Math.floor(r() * 7)]), at: at + (i / n) * span, a: 0.001, r: 0.13, g: g * (1 - i / n * 0.6), pan: r() * 1.4 - 0.7 }));
const HITS = {
  normal: (v, r) => [...crack(0.8), ...punch(86), { w: 'grit', f: 2400, a: 0.001, r: 0.11, g: 0.34, lp: 3000 }],
  fire: (v, r) => [...crack(0.5), ...punch(70, 0.8), { w: 'brown', a: 0.012, h: 0.06, r: 0.42, g: 1.5, lp: [[0, 700], [0.09, 3400], [0.5, 500]], drive: 1.5 }, ...[0, 1, 2, 3, 4].map((i) => click(0.35 - i * 0.04, 2500, 0.07 + i * 0.045 + r() * 0.03))],
  magma: (v, r) => [...punch(52, 1.1, 0.36), { w: 'brown', a: 0.02, h: 0.1, r: 0.5, g: 1.8, lp: [[0, 380], [0.14, 1500], [0.6, 240]], drive: 2.4 }, ...[0, 1, 2].map((i) => ({ w: 'sine', at: 0.12 + i * 0.085, f: [[0, 110], [0.05, 230 + r() * 60]], a: 0.004, r: 0.06, g: 0.34 }))],
  water: (v, r) => [...crack(0.35), ...punch(92, 0.6, 0.14), { w: 'noise', a: 0.004, h: 0.02, r: 0.3, g: 0.75, lp: [[0, 6000], [0.28, 900]], hp: 350 }, ...[0, 1, 2, 3].map((i) => ({ w: 'sine', at: 0.07 + i * 0.05, f: [[0, 420 + r() * 260], [0.045, 950 + r() * 500]], a: 0.003, r: 0.05, g: 0.24 }))],
  freshwater: (v, r) => [...punch(110, 0.45, 0.11), { w: 'noise', a: 0.003, r: 0.2, g: 0.5, lp: [[0, 7200], [0.2, 1800]], hp: 800 }, ...[0, 1, 2, 3, 4].map((i) => ({ w: 'sine', at: 0.04 + i * 0.04, f: [[0, 700 + r() * 300], [0.035, 1500 + r() * 600]], a: 0.002, r: 0.045, g: 0.24 }))],
  sea: (v, r) => [...punch(58, 0.95, 0.3), { w: 'noise', a: 0.03, h: 0.07, r: 0.5, g: 0.85, lp: [[0, 900], [0.1, 5200], [0.6, 600]], hp: 160 }, { w: 'noise', at: 0.2, a: 0.05, r: 0.34, g: 0.2, hp: 4800 }],
  rain: (v, r) => [...punch(100, 0.45, 0.1), ...Array.from({ length: 11 }, (_, i) => ({ w: 'sine', at: i * 0.022 + r() * 0.012, f: [[0, 1700 + r() * 1700], [0.02, 900 + r() * 500]], a: 0.001, r: 0.03, g: 0.3, pan: r() * 1.6 - 0.8 })), { w: 'noise', a: 0.01, r: 0.3, g: 0.3, hp: 3200 }],
  swamp: (v, r) => [...punch(64, 0.8, 0.2), { w: 'brown', a: 0.008, r: 0.32, g: 1.7, lp: [[0, 420], [0.07, 1600], [0.18, 380], [0.26, 1100], [0.36, 300]], q: 3.2 }, ...[0, 1].map((i) => ({ w: 'sine', at: 0.14 + i * 0.1, f: [[0, 130], [0.07, 330]], a: 0.005, r: 0.07, g: 0.36 }))],
  earth: (v, r) => [...crack(0.6), ...punch(56, 1.15, 0.28), ...[0, 1, 2, 3].map((i) => ({ w: 'grit', at: 0.05 + i * 0.052 + r() * 0.02, f: 700 + r() * 900, a: 0.001, r: 0.075, g: 0.5 - i * 0.09, lp: 1900 }))],
  grass: (v, r) => [...crack(0.4), ...punch(104, 0.5, 0.11), ...[0, 1, 2].map((i) => ({ w: 'noise', at: i * 0.05, a: 0.01, r: 0.08, g: 0.6 - i * 0.12, hp: [[0, 1800], [0.07, 5200]], pan: i - 1 })), { w: 'pulse', d: 0.125, f: [[0, 520], [0.08, 1240]], a: 0.002, r: 0.08, g: 0.16 }],
  bug: (v, r) => [...crack(0.55), ...punch(120, 0.45, 0.09), ...[0, 1, 2].map((i) => ({ w: 'pulse', d: 0.125, at: i * 0.045, f: [[0, 340 + i * 60], [0.04, 240]], a: 0.002, r: 0.05, g: 0.4, trem: [85, 0.9], hp: 500 }))],
  wind: (v, r) => [...punch(96, 0.4, 0.12), { w: 'noise', a: 0.05, h: 0.03, r: 0.32, g: 0.95, lp: [[0, 900], [0.09, 4600], [0.38, 800]], hp: 380, q: 2.6 }, { w: 'noise', at: 0.05, a: 0.003, r: 0.05, g: 0.4, hp: 3000 }],
  bird: (v, r) => [...crack(0.35), ...punch(130, 0.4, 0.09), ...[0, 1].map((i) => ({ w: 'noise', at: i * 0.075, a: 0.016, r: 0.07, g: 0.6, lp: 3400, hp: 700, q: 1.8 })), { w: 'pulse', d: 0.25, at: 0.02, f: [[0, 1500], [0.05, 2300], [0.11, 1300]], a: 0.003, r: 0.09, g: 0.14 }],
  light: (v, r) => [...crack(0.4), ...punch(120, 0.5, 0.12), ...sparkle(r, 84, 7, 0.01, 0.3, 0.22), { w: 'tri', f: [[0, 700], [0.12, 1900]], a: 0.004, r: 0.17, g: 0.26 }],
  angelic: (v, r) => [...punch(98, 0.45, 0.14), ...[72, 76, 79, 84].map((m, i) => ({ w: 'sine', at: i * 0.018, f: hz(m), fm: [2, 1.4, 0.16], a: 0.003, h: 0.04, r: 0.42, g: 0.27, pan: (i - 1.5) * 0.4 })), ...sparkle(r, 91, 4, 0.1, 0.16, 0.2)],
  god: (v, r) => [...crack(0.6), ...punch(48, 1.1, 0.42), ...[60, 67, 72, 76].map((m, i) => ({ w: 'saw', f: hz(m), a: 0.006, h: 0.1, r: 0.42, g: 0.18, lp: [[0, 5200], [0.5, 900]], pan: (i - 1.5) * 0.35 })), { w: 'noise', at: 0.02, a: 0.01, r: 0.4, g: 0.24, hp: 5000 }],
  legendary: (v, r) => [...crack(0.6), ...punch(46, 1.15, 0.45), ...[57, 64, 69, 73, 76].map((m, i) => ({ w: 'pulse', d: 0.25, at: i * 0.024, f: hz(m), a: 0.004, h: 0.08, r: 0.38, g: 0.17, lp: 4200, pan: (i - 2) * 0.3 })), ...sparkle(r, 88, 6, 0.12, 0.18, 0.3)],
  dark: (v, r) => [...punch(50, 1, 0.34), { w: 'saw', f: [[0, 330], [0.3, 82]], a: 0.004, r: 0.32, g: 0.4, lp: [[0, 2200], [0.3, 320]], q: 3 }, { w: 'noise', a: 0.09, r: 0.03, g: 0.4, lin: true, lp: 2600 }],
  ghost: (v, r) => [...punch(70, 0.45, 0.2), ...[0, 7, 10].map((k, i) => ({ w: 'sine', at: i * 0.03, f: [[0, 520 * 2 ** (k / 12)], [0.45, 330 * 2 ** (k / 12)]], vib: [7, 0.7], a: 0.04, h: 0.04, r: 0.4, g: 0.3, pan: i - 1 })), { w: 'noise', a: 0.06, r: 0.3, g: 0.2, lp: 1900, hp: 700, q: 3 }],
  demon: (v, r) => [...crack(0.7), ...punch(48, 1.1, 0.3), { w: 'saw', f: [[0, 190], [0.09, 120], [0.32, 66]], a: 0.002, h: 0.04, r: 0.28, g: 0.5, lp: 1700, drive: 3, trem: [42, 0.6] }],
  devil: (v, r) => [...crack(0.75), ...punch(54, 1.05, 0.28), ...[0, 6].map((k) => ({ w: 'saw', f: [[0, 240 * 2 ** (k / 12)], [0.34, 105 * 2 ** (k / 12)]], a: 0.003, r: 0.32, g: 0.3, lp: 2100, drive: 2 })), { w: 'brown', at: 0.03, a: 0.02, r: 0.28, g: 0.9, lp: 1900 }],
  mystic: (v, r) => [...punch(88, 0.5, 0.18), { w: 'sine', f: [[0, 300], [0.1, 950], [0.32, 420]], fm: [1.5, 3.4, 0.24], a: 0.004, h: 0.05, r: 0.32, g: 0.5 }, ...sparkle(r, 80, 5, 0.05, 0.2, 0.25)],
  spirit: (v, r) => [...punch(92, 0.45, 0.16), ...[69, 76, 81].map((m, i) => ({ w: 'tri', at: i * 0.045, f: [[0, hz(m)], [0.35, hz(m + 2)]], vib: [5.5, 0.35], a: 0.012, h: 0.03, r: 0.32, g: 0.36, pan: i - 1 })), { w: 'noise', a: 0.03, r: 0.22, g: 0.16, hp: 4200 }],
  dragos: (v, r) => [...crack(0.7), ...punch(50, 1.1, 0.34), { w: 'saw', f: [[0, 150], [0.12, 270], [0.4, 88]], a: 0.012, h: 0.05, r: 0.32, g: 0.46, lp: [[0, 900], [0.13, 2800], [0.4, 500]], drive: 2.2 }, { w: 'brown', a: 0.03, r: 0.36, g: 0.8, lp: 1500 }],
};
export const HIT_ELEMENTS = Object.keys(HITS);
/** What a move sounds like leaving the attacker: a whoosh coloured by its element (filter range, wave, pitch). */
const CASTS = { normal: [900, 2600, 0], fire: [500, 3200, 0], magma: [260, 1500, 0], water: [600, 4200, 520], freshwater: [900, 6000, 900], sea: [300, 3600, 240], rain: [1800, 7000, 1500], swamp: [240, 1300, 160], earth: [220, 1100, 0], grass: [1500, 6500, 0],
  bug: [900, 3000, 260], wind: [700, 5600, 0], bird: [900, 4200, 1300], light: [2200, 8000, 1100], angelic: [2000, 7600, 880], god: [900, 6400, 520], legendary: [900, 6400, 440], dark: [1800, 260, 150], ghost: [1500, 420, 420], demon: [1300, 240, 110], devil: [1500, 300, 140], mystic: [800, 3600, 620], spirit: [1200, 5200, 740], dragos: [300, 2200, 130] };
const cast = ([lo, hi, tone]) => (v, r) => ({ layers: [
  { w: 'noise', a: 0.11, h: 0.02, r: 0.13, g: 0.7, lp: [[0, lo], [0.13, hi], [0.27, lo]], hp: Math.min(lo, hi) * 0.5, q: 2, pan: -0.15 },
  ...(tone ? [{ w: 'tri', f: [[0, tone * 0.7], [0.16, tone * 1.5]], a: 0.05, r: 0.14, g: 0.3 }, { w: 'pulse', d: 0.125, f: [[0, tone * 1.4], [0.16, tone * 3]], a: 0.07, r: 0.09, g: 0.07, lp: 5000 }] : [{ w: 'sine', f: [[0, 130], [0.16, 260]], a: 0.05, r: 0.1, g: 0.3 }])] });

// ---- everything else ------------------------------------------------------------------------------------------------
const run = (notes, step, len, g, o) => notes.map((m, i) => (m == null ? null : N(i * step, m, len, g, o))).filter(Boolean);
/** Fanfare voice: a bright pulse lead, a softer octave-down pulse and a bell on top. */
const lead = (at, m, len, g = 0.42) => [N(at, m, len, g), N(at, m - 12, len, g * 0.42, { d: 0.5, lp: 2600 }), { w: 'sine', f: hz(m + 12), fm: [2, 0.9, 0.1], at, a: 0.002, r: len * 0.7 + 0.12, g: g * 0.3 }];
const chord = (at, ms, len, g = 0.2) => ms.map((m, i) => N(at, m, len, g, { d: 0.5, lp: 2400, pan: (i - (ms.length - 1) / 2) * 0.5 }));
const drum = (at, g = 0.4) => [thud(70, g, 0.13, at)], snare = (at, g = 0.25) => [{ w: 'noise', at, a: 0.001, r: 0.1, g, hp: 1400, lp: 8000 }, thud(170, g * 0.6, 0.05, at)];
const cry = (at, m0, m1, len, g) => ({ w: 'sine', at, f: [[0, hz(m0)], [len, hz(m1)]], a: 0.004, h: len * 0.4, r: len * 0.7, g });

const M = {
  // UI: tight, dry, tuned to F major so menus sit inside the town music
  cursor: ['ui', -29, 1, () => [click(0.3, 4200), N(0, 89, 0.012, 0.5, { d: 0.5, r: 0.035, lp: 6500 })]],
  select: ['ui', -25, 1, () => [click(0.35, 3600), N(0, 84, 0.03, 0.45), N(0.038, 89, 0.05, 0.5, { r: 0.11 }), { w: 'sine', f: hz(101), at: 0.038, a: 0.001, r: 0.1, g: 0.14 }]],
  back: ['ui', -27, 1, () => [click(0.25, 2800), N(0, 81, 0.025, 0.42), N(0.034, 76, 0.045, 0.42, { r: 0.09, lp: 3400 })]],
  open: ['ui', -26, 1, () => [{ w: 'noise', a: 0.03, r: 0.09, g: 0.26, lp: [[0, 900], [0.1, 6000]], hp: 500 }, ...run([77, 81, 84], 0.032, 0.05, 0.34)]],
  close: ['ui', -27, 1, () => [{ w: 'noise', a: 0.008, r: 0.1, g: 0.24, lp: [[0, 6000], [0.1, 700]], hp: 400 }, ...run([84, 81, 77], 0.028, 0.04, 0.3)]],
  tab: ['ui', -28, 1, () => [click(0.4, 3000), N(0, 86, 0.018, 0.4, { d: 0.5 }), { w: 'noise', at: 0.006, a: 0.012, r: 0.04, g: 0.2, hp: 3000 }]],
  error: ['ui', -25, 1, () => [0, 0.095].flatMap((at) => [N(at, 58, 0.04, 0.5, { d: 0.5, lp: 1700 }), N(at, 59, 0.04, 0.34, { d: 0.5, lp: 1700 })])],
  save: ['ui', -23, 1, () => ({ layers: [...run([77, 81, 84, 89], 0.075, 0.12, 0.36), { w: 'sine', f: hz(96), fm: [3, 1, 0.2], at: 0.225, a: 0.002, r: 0.55, g: 0.3 }], echo: [0.15, 0.3, 0.25] })],
  pickup: ['ui', -23, 1, () => ({ layers: [click(0.3), ...run([84, 88, 91, 96], 0.045, 0.06, 0.36), { w: 'sine', f: hz(103), at: 0.14, a: 0.002, r: 0.3, g: 0.2 }], echo: [0.11, 0.25, 0.2] })],
  coin: ['ui', -24, 1, () => [N(0, 88, 0.03, 0.4, { d: 0.5 }), N(0.05, 93, 0.16, 0.42, { d: 0.5, r: 0.26 })]],
  blip: ['ui', -34, 3, (v) => [N(0, 77 + v * 2, 0.008, 0.5, { d: 0.5, r: 0.03, lp: 2800 })]],
  ...Object.fromEntries([['fan_c', 74], ['fan_e', 78], ['fan_g', 81], ['fan_c2', 86]] /* D major: they close the Games podium, over the Games song */.map(([k, m]) => [k, ['jingle', -22, 1, () => lead(0, m, k === 'fan_c2' ? 0.5 : 0.12)]])),

  // movement
  grass: ['step', -30, 3, (v, r) => [0, 1, 2].map((i) => ({ w: 'noise', at: i * 0.03 + r() * 0.014, a: 0.014, h: 0.008, r: 0.085, g: 0.5 - i * 0.1, hp: 1700 + r() * 900, lp: 7400, pan: r() - 0.5 }))],
  grass_npc: ['amb', -40, 2, (v, r) => [0, 1].map((i) => ({ w: 'noise', at: i * 0.05, a: 0.03, r: 0.12, g: 0.4, hp: 1500, lp: 5000 }))],
  bump: ['move', -26, 2, (v) => [thud(105 + v * 8, 0.8, 0.075), { w: 'noise', a: 0.001, r: 0.03, g: 0.3, lp: 1300 }]],
  hop: ['move', -28, 1, () => [{ w: 'noise', a: 0.03, r: 0.13, g: 0.4, lp: [[0, 700], [0.09, 3800]], hp: 400 }, { w: 'tri', f: [[0, 250], [0.13, 620]], a: 0.006, r: 0.12, g: 0.35 }]],
  land: ['move', -23, 2, (v, r) => [thud(76, 1, 0.13), { w: 'noise', a: 0.002, r: 0.12, g: 0.42, lp: [[0, 3400], [0.12, 600]] }, { w: 'grit', at: 0.03, f: 3000, a: 0.004, r: 0.09, g: 0.16, hp: 1000 }]],
  land_water: ['move', -23, 2, (v, r) => [thud(90, 0.5, 0.1), { w: 'noise', a: 0.008, h: 0.03, r: 0.34, g: 0.8, lp: [[0, 6200], [0.3, 1000]], hp: 380 }, ...[0, 1, 2].map((i) => ({ w: 'sine', at: 0.12 + i * 0.06, f: [[0, 500 + r() * 200], [0.05, 1100]], a: 0.003, r: 0.05, g: 0.2 }))]],
  door: ['move', -23, 1, () => ({ layers: [click(0.5, 2200), { w: 'noise', at: 0.004, a: 0.001, r: 0.03, g: 0.5, lp: 2400, q: 3 }, { w: 'saw', at: 0.05, f: [[0, 95], [0.12, 150], [0.2, 118]], a: 0.03, h: 0.05, r: 0.1, g: 0.12, lp: 1400, q: 5, trem: [31, 0.8] }, thud(88, 0.8, 0.15, 0.24), { w: 'noise', at: 0.24, a: 0.001, r: 0.06, g: 0.4, lp: 1500 }], echo: [0.06, 0.2, 0.18] })],
  door_shop: ['move', -26, 1, () => ({ layers: [{ w: 'noise', a: 0.05, h: 0.05, r: 0.13, g: 0.34, lp: 2600, hp: 500 }, ...[89, 85].map((m, i) => ({ w: 'sine', f: hz(m), fm: [2, 1.1, 0.12], at: 0.12 + i * 0.16, a: 0.002, r: 0.55, g: 0.4 }))], echo: [0.13, 0.25, 0.15] })],
  stairs: ['move', -26, 1, () => [0, 1, 2, 3].flatMap((i) => [{ w: 'noise', at: i * 0.085, a: 0.001, r: 0.05, g: 0.5 - i * 0.09, lp: 700 + i * 130, q: 3 }, thud(120 + i * 16, 0.4 - i * 0.07, 0.05, i * 0.085)])],
  warp: ['move', -27, 1, () => [{ w: 'noise', a: 0.09, h: 0.02, r: 0.14, g: 0.5, lp: [[0, 500], [0.12, 4200], [0.25, 700]], hp: 250, q: 1.4 }]],
  bike: ['step', -36, 2, (v) => [click(0.5, 4200), { w: 'sine', f: 1900 + v * 160, a: 0.001, r: 0.02, g: 0.2 }]],
  bike_bell: ['move', -25, 1, () => [0, 0.11].map((at) => ({ w: 'sine', f: hz(98), fm: [2.76, 1.3, 0.2], at, a: 0.001, r: 0.42, g: 0.5 }))],

  // a trainer has seen you: a plucked rising fourth, then a held shimmer (A minor, leads into the trainer sting)
  spotted: ['fx', -21, 1, (v, r) => ({ layers: [click(0.4, 2600), thud(118, 0.6, 0.09), N(0, 69, 0.05, 0.36), N(0.09, 74, 0.05, 0.36), ...[76, 81].map((m, i) => N(0.18, m, 0.3, 0.3 - i * 0.08, { vib: [7, 0.25] })), ...sparkle(r, 93, 4, 0.2, 0.12, 0.2)], echo: [0.12, 0.3, 0.22] })],

  // battle flow
  encounter: ['fx', -19, 1, () => ({ layers: [...[69, 70, 72, 73, 75, 76, 78, 81].flatMap((m, i) => [N(i * 0.052, m, 0.05, 0.36), N(i * 0.052, m - 12, 0.05, 0.22, { d: 0.5 })]), { w: 'noise', at: 0.05, a: 0.36, r: 0.09, g: 0.42, lp: [[0, 600], [0.36, 7000]], hp: 300, lin: true }, thud(56, 1, 0.34, 0.44), { w: 'noise', at: 0.44, a: 0.001, r: 0.34, g: 0.34, hp: 2200 }], echo: [0.1, 0.3, 0.16] })],
  encounter_trainer: ['fx', -18, 1, () => ({ layers: [...[57, 57, 64, 57, 69, 68].flatMap((m, i) => [N(i * 0.085, m + 12, 0.07, 0.36), { w: 'saw', f: hz(m), at: i * 0.085, a: 0.003, h: 0.03, r: 0.08, g: 0.2, lp: 2200 }]), ...chord(0.51, [69, 72, 76, 81], 0.32, 0.22), ...[0, 0.17, 0.34].flatMap((t) => drum(t, 0.7)), ...snare(0.255, 0.34), thud(52, 1.1, 0.4, 0.51), { w: 'noise', at: 0.51, a: 0.001, r: 0.5, g: 0.3, hp: 3000 }], echo: [0.12, 0.3, 0.16] })],
  sendout: ['fx', -23, 1, (v, r) => [{ w: 'noise', a: 0.06, r: 0.09, g: 0.5, lp: [[0, 500], [0.08, 5200]], hp: 300 }, { w: 'tri', f: [[0, 260], [0.12, 1100]], a: 0.01, r: 0.1, g: 0.42 }, ...sparkle(r, 81, 5, 0.11, 0.24, 0.13), thud(110, 0.7, 0.1, 0.24)]],
  recall: ['fx', -25, 1, () => [{ w: 'tri', f: [[0, 1100], [0.16, 240]], a: 0.006, r: 0.14, g: 0.45 }, { w: 'noise', a: 0.02, r: 0.16, g: 0.3, lp: [[0, 5200], [0.17, 500]] }]],
  lunge: ['fx', -28, 2, () => [{ w: 'noise', a: 0.07, r: 0.08, g: 0.6, lp: [[0, 500], [0.07, 2600], [0.15, 700]], hp: 240, q: 1.6 }]],
  crit: ['hit', -15, 1, (v, r) => ({ layers: [...crack(1), ...punch(44, 1.2, 0.42), { w: 'sine', f: hz(93), fm: [2.76, 2.6, 0.12], a: 0.001, r: 0.5, g: 0.42 }, { w: 'pulse', d: 0.125, f: [[0, 2600], [0.13, 700]], a: 0.001, r: 0.12, g: 0.24 }, { w: 'noise', at: 0.015, a: 0.002, r: 0.36, g: 0.36, hp: 3600 }], echo: [0.085, 0.35, 0.24] })],
  hit_strong: ['hit', -18, 1, () => [...punch(46, 1.1, 0.34), { w: 'saw', f: [[0, 260], [0.16, 90]], a: 0.001, r: 0.17, g: 0.3, lp: 2600, drive: 1.6 }, N(0.02, 76, 0.05, 0.16), N(0.07, 81, 0.09, 0.16)]],
  hit_weak: ['hit', -26, 1, () => [thud(150, 0.6, 0.06), { w: 'noise', a: 0.002, r: 0.05, g: 0.3, lp: 900 }, N(0.01, 60, 0.03, 0.14, { d: 0.5, lp: 1000 })]],
  miss: ['fx', -27, 1, () => [{ w: 'noise', a: 0.05, r: 0.17, g: 0.6, lp: [[0, 5200], [0.2, 900]], hp: 700, q: 2 }, { w: 'sine', f: [[0, 760], [0.17, 420]], a: 0.02, r: 0.14, g: 0.14 }]],
  immune: ['fx', -25, 1, () => [{ w: 'sine', f: hz(76), fm: [3.5, 2, 0.06], a: 0.001, r: 0.24, g: 0.45 }, { w: 'sine', f: hz(75), at: 0.05, a: 0.001, r: 0.2, g: 0.25 }]],
  stat_up: ['fx', -23, 1, () => [...run([69, 72, 76, 81, 84], 0.052, 0.06, 0.32), { w: 'noise', a: 0.22, r: 0.06, g: 0.2, lp: [[0, 700], [0.25, 6500]], hp: 500, lin: true }]],
  stat_down: ['fx', -23, 1, () => [...run([81, 77, 74, 69, 65], 0.052, 0.06, 0.32, { d: 0.5, lp: 3000 }), { w: 'noise', a: 0.02, r: 0.26, g: 0.2, lp: [[0, 5000], [0.27, 400]], hp: 200 }]],
  drowsy: ['fx', -24, 1, () => ({ layers: [[74, 0], [70, 0.17], [67, 0.34]].map(([m, at]) => ({ w: 'tri', f: [[0, hz(m)], [0.3, hz(m - 1.5)]], vib: [4, 0.35], at, a: 0.03, h: 0.06, r: 0.24, g: 0.5 })), echo: [0.2, 0.3, 0.22] })],
  scorched: ['fx', -22, 1, (v, r) => [{ w: 'brown', a: 0.03, h: 0.12, r: 0.3, g: 1.3, lp: [[0, 800], [0.14, 3200], [0.45, 600]] }, ...Array.from({ length: 8 }, (_, i) => click(0.4, 2600, 0.03 + i * 0.045 + r() * 0.03))]],
  cure: ['fx', -24, 1, (v, r) => ({ layers: [...run([79, 84, 88], 0.07, 0.1, 0.32), ...sparkle(r, 91, 5, 0.12, 0.2, 0.22)], echo: [0.12, 0.3, 0.2] })],
  heal_mon: ['fx', -23, 1, (v, r) => ({ layers: [...[72, 76, 79, 84].map((m, i) => ({ w: 'sine', f: hz(m), fm: [2, 0.7, 0.2], at: i * 0.075, a: 0.012, h: 0.05, r: 0.3, g: 0.4 })), ...sparkle(r, 88, 6, 0.16, 0.16, 0.3)], echo: [0.15, 0.3, 0.22] })],
  faint: ['fx', -21, 1, () => [{ w: 'pulse', d: 0.25, f: [[0, 620], [0.42, 92]], a: 0.004, h: 0.12, r: 0.32, g: 0.42, lp: [[0, 4200], [0.45, 500]], vib: [15, 0.8] }, thud(58, 1, 0.24, 0.46), { w: 'noise', at: 0.46, a: 0.003, r: 0.2, g: 0.32, lp: 1500 }]],
  retreat: ['fx', -25, 1, () => [0, 1, 2, 3].map((i) => ({ w: 'noise', at: i * 0.07, a: 0.006, r: 0.05, g: 0.55 - i * 0.1, lp: 1500 + i * 200, hp: 300 }))],
  lowhp: ['fx', -29, 1, () => [0, 0.13].map((at) => N(at, 81, 0.045, 0.4, { d: 0.5, lp: 2600 }))],
  item: ['fx', -25, 1, () => [click(0.3), ...run([81, 86], 0.06, 0.08, 0.36), { w: 'noise', a: 0.02, r: 0.1, g: 0.2, hp: 3000 }]],
  xp: ['fx', -29, 1, () => Array.from({ length: 12 }, (_, i) => N(i * 0.045, 72 + i * 1.2, 0.02, 0.3, { d: 0.5, r: 0.05 }))],

  // capture: an original 5-beat phrase (raise, reach, draw in, hold, bind / break)
  cap_raise: ['fx', -25, 1, (v, r) => ({ layers: [{ w: 'sine', f: hz(81), fm: [3, 1.2, 0.3], a: 0.02, h: 0.05, r: 0.45, g: 0.4 }, { w: 'tri', f: [[0, 330], [0.24, 880]], a: 0.05, r: 0.2, g: 0.2 }, ...sparkle(r, 88, 4, 0.12, 0.14, 0.2)], echo: [0.12, 0.35, 0.25] })],
  cap_beam: ['fx', -26, 1, () => [{ w: 'saw', f: [[0, 220], [0.2, 660]], a: 0.03, h: 0.08, r: 0.1, g: 0.24, lp: [[0, 900], [0.2, 4200]], trem: [38, 0.5] }, { w: 'sine', f: [[0, 440], [0.2, 1320]], a: 0.03, r: 0.16, g: 0.3 }]],
  cap_absorb: ['fx', -23, 1, (v, r) => [{ w: 'noise', a: 0.3, r: 0.05, g: 0.6, lp: [[0, 4800], [0.33, 700]], hp: 260, q: 2, lin: true }, ...Array.from({ length: 9 }, (_, i) => ({ w: 'sine', f: hz(93 - i * 2), at: i * 0.034, a: 0.002, r: 0.06, g: 0.22, pan: r() * 1.4 - 0.7 })), thud(120, 0.7, 0.11, 0.33)]],
  ...Object.fromEntries([1, 2, 3, 4].map((k) => ['cap_pulse' + k, ['fx', -24, 1, () => ({ layers: [thud(74, 0.75, 0.13), { w: 'sine', f: hz([69, 71, 72, 76][k - 1]), fm: [2, 1.2, 0.12], a: 0.003, h: 0.03, r: 0.26, g: 0.46 }, N(0.012, [81, 83, 84, 88][k - 1], 0.03, 0.1)], echo: [0.14, 0.25, 0.16] })]])),
  catch: ['jingle', -18, 1, (v, r) => ({ layers: [click(0.5, 2400), thud(80, 0.7, 0.13), ...[[0, 77, 0.09], [0.1, 81, 0.09], [0.2, 84, 0.09], [0.3, 89, 0.2], [0.52, 86, 0.1], [0.64, 89, 0.62]].flatMap(([t, m, l]) => lead(t, m, l, 0.38)), ...chord(0.3, [65, 69, 72], 0.18, 0.13), ...chord(0.64, [65, 69, 72, 77], 0.6, 0.14), ...sparkle(r, 89, 10, 0.68, 0.16, 0.6)], echo: [0.15, 0.3, 0.2] })],
  cap_break: ['fx', -19, 1, (v, r) => ({ layers: [...crack(0.8), ...Array.from({ length: 9 }, (_, i) => ({ w: 'sine', f: 1500 + r() * 3200, fm: [2.4, 1.5, 0.05], at: 0.01 + i * 0.02 + r() * 0.02, a: 0.001, r: 0.13, g: 0.26, pan: r() * 1.8 - 0.9 })), ...run([76, 72, 67], 0.09, 0.09, 0.26, { d: 0.5, lp: 2600 }), { w: 'noise', at: 0.02, a: 0.004, r: 0.26, g: 0.36, lp: [[0, 6500], [0.28, 900]] }], echo: [0.09, 0.3, 0.16] })],

  // progress jingles
  levelup: ['jingle', -18, 1, (v, r) => ({ layers: [...[[0, 72], [0.09, 77], [0.18, 81], [0.27, 84]].flatMap(([t, m]) => lead(t, m, 0.08, 0.36)), ...lead(0.38, 89, 0.5, 0.42), ...chord(0.38, [69, 72, 77], 0.5, 0.15), ...drum(0, 0.5), ...drum(0.18, 0.5), ...snare(0.27, 0.22), ...drum(0.38, 0.7), ...sparkle(r, 93, 8, 0.42, 0.14, 0.45)], echo: [0.12, 0.3, 0.2] })],
  victory: ['jingle', -17, 1, (v, r) => ({ layers: [...[[0, 77, 0.1], [0.12, 77, 0.1], [0.24, 77, 0.1], [0.36, 81, 0.28], [0.66, 79, 0.1], [0.78, 81, 0.1], [0.9, 84, 0.3], [1.22, 82, 0.1], [1.34, 81, 0.1], [1.46, 79, 0.1], [1.58, 89, 0.9]].flatMap(([t, m, l]) => lead(t, m, l, 0.36)),
    ...chord(0.36, [65, 69, 72], 0.26, 0.13), ...chord(0.9, [64, 67, 72], 0.28, 0.13), ...chord(1.22, [62, 65, 70], 0.3, 0.13), ...chord(1.58, [65, 69, 72, 77], 0.9, 0.15), ...[0, 0.36, 0.66, 0.9, 1.22, 1.58].flatMap((t) => drum(t, 0.6)), ...[0.24, 0.78, 1.46].flatMap((t) => snare(t, 0.24)), ...sparkle(r, 89, 9, 1.64, 0.14, 0.7)], echo: [0.15, 0.3, 0.18] })],
  defeat: ['jingle', -21, 1, () => ({ layers: [[0, 69], [0.24, 67], [0.48, 65], [0.78, 60]].flatMap(([t, m], i) => [N(t, m, i === 3 ? 0.6 : 0.2, 0.36, { d: 0.5, lp: 2200, vib: [5, 0.2] }), { w: 'tri', f: hz(m - 12), at: t, a: 0.01, h: 0.1, r: i === 3 ? 0.7 : 0.2, g: 0.36 }]), echo: [0.24, 0.35, 0.22] })],
  heal: ['jingle', -20, 1, (v, r) => ({ layers: [...[[0, 77], [0.15, 81], [0.3, 84], [0.45, 81], [0.6, 86], [0.75, 84], [0.96, 89]].flatMap(([t, m], i) => [{ w: 'sine', f: hz(m), fm: [2, 1, 0.2], at: t, a: 0.003, h: 0.04, r: i === 6 ? 0.9 : 0.34, g: 0.46 }, N(t, m - 12, i === 6 ? 0.5 : 0.1, 0.13, { d: 0.5, lp: 2400 })]), ...chord(0, [65, 69], 0.5, 0.08), ...chord(0.6, [62, 65, 70], 0.3, 0.08), ...chord(0.96, [65, 69, 72], 0.8, 0.1), ...sparkle(r, 93, 8, 1.0, 0.12, 0.6)], echo: [0.15, 0.35, 0.25] })],
  badge: ['jingle', -17, 1, (v, r) => ({ layers: [...[[0, 72, 0.14], [0.17, 77, 0.14], [0.34, 81, 0.14], [0.51, 84, 0.36], [0.9, 82, 0.14], [1.07, 84, 0.14], [1.24, 86, 0.14], [1.41, 89, 1.1]].flatMap(([t, m, l]) => lead(t, m, l, 0.36)), ...chord(0.51, [65, 69, 72], 0.36, 0.14), ...chord(0.9, [62, 65, 70], 0.45, 0.14), ...chord(1.41, [65, 69, 72, 77], 1.1, 0.16), ...[0, 0.51, 0.9, 1.41].flatMap((t) => drum(t, 0.7)), ...sparkle(r, 89, 12, 1.5, 0.14, 0.9)], echo: [0.17, 0.35, 0.2] })],
  evolve_start: ['fx', -23, 1, (v, r) => ({ layers: [...[60, 64, 67, 71, 74].map((m, i) => ({ w: 'tri', f: [[0, hz(m)], [1.6, hz(m + 5)]], at: i * 0.13, a: 0.3, h: 0.5, r: 0.7, g: 0.24, vib: [5, 0.12], pan: (i - 2) * 0.3 })), ...sparkle(r, 84, 12, 0.3, 0.12, 1.3)], echo: [0.2, 0.4, 0.25] })],
  evolve_pulse: ['fx', -25, 1, () => ({ layers: [thud(58, 0.9, 0.2), { w: 'tri', f: hz(65), a: 0.03, h: 0.08, r: 0.34, g: 0.3, vib: [5, 0.1] }, { w: 'sine', f: hz(77), fm: [2, 1, 0.14], at: 0.02, a: 0.004, r: 0.3, g: 0.26, pan: 0.2 }, { w: 'sine', f: hz(72), fm: [2, 1, 0.14], at: 0.1, a: 0.004, r: 0.26, g: 0.18, pan: -0.2 }], echo: [0.16, 0.3, 0.2] })],
  evolve_reveal: ['fx', -21, 1, (v, r) => ({ layers: [{ w: 'noise', a: 0.75, r: 0.2, g: 0.5, hp: 320, lp: [[0, 700], [0.8, 7200]], q: 1.6 }, ...[65, 69, 72, 77, 81, 84, 89].map((m, i) => ({ w: 'pulse', d: 0.25, f: hz(m), at: i * 0.105, a: 0.006, h: 0.05, r: 0.2, g: 0.17 + i * 0.015, lp: 4200, pan: (i - 3) * 0.18 })), { w: 'sine', f: [[0, 87], [0.85, 175]], a: 0.4, h: 0.3, r: 0.2, g: 0.4 }, ...sparkle(r, 89, 8, 0.45, 0.12, 0.45)], echo: [0.105, 0.3, 0.18] })],
  evolve_stop: ['fx', -23, 1, (v, r) => ({ layers: [{ w: 'noise', a: 0.02, r: 0.5, g: 0.26, hp: 300, lp: [[0, 3600], [0.5, 500]] }, ...[77, 72, 69, 65].map((m, i) => ({ w: 'tri', f: hz(m), at: i * 0.12, a: 0.008, h: 0.05, r: 0.28, g: 0.34 - i * 0.04 })), thud(70, 0.5, 0.18, 0.48)], echo: [0.14, 0.3, 0.2] })],
  evolve_done: ['jingle', -17, 1, (v, r) => ({ layers: [thud(50, 1, 0.4), { w: 'noise', a: 0.002, r: 0.5, g: 0.3, hp: 3000 }, ...[[0.05, 81, 0.1], [0.17, 84, 0.1], [0.29, 89, 0.24], [0.56, 88, 0.1], [0.68, 91, 0.1], [0.8, 93, 0.8]].flatMap(([t, m, l]) => lead(t, m, l, 0.36)), ...chord(0.29, [65, 69, 72], 0.24, 0.14), ...chord(0.8, [65, 69, 72, 77], 0.8, 0.15), ...sparkle(r, 93, 12, 0.85, 0.14, 0.8)], echo: [0.15, 0.35, 0.22] })],

  // the {town} Games (src/fx/v2_games_fx.js, src/sports/hype.js): D major like the Games song
  race_count: ['fx', -20, 1, () => [click(0.4, 2400), thud(96, 0.9, 0.16), N(0.004, 74, 0.09, 0.4), N(0.004, 62, 0.09, 0.3, { d: 0.5 })]],
  race_go: ['fx', -18, 1, (v, r) => ({ layers: [click(0.6, 2400), ...[74, 78, 81, 86].map((m, i) => N(0, m, 0.4, 0.24, { pan: (i - 1.5) * 0.3 })), thud(62, 1, 0.26), { w: 'noise', a: 0.002, r: 0.3, g: 0.34, hp: 2400 }, ...sparkle(r, 86, 4, 0.05, 0.14, 0.2)], echo: [0.11, 0.3, 0.16] })],
  race_whoosh: ['fx', -24, 1, () => [{ w: 'noise', a: 0.2, r: 0.26, g: 0.6, lp: [[0, 600], [0.22, 5600], [0.46, 900]], hp: 260, q: 1.6 }]],
  race_tape: ['fx', -19, 1, (v, r) => [{ w: 'noise', a: 0.004, r: 0.2, g: 0.7, hp: [[0, 900], [0.14, 5200]] }, { w: 'saw', f: [[0, 294], [0.2, 1175]], a: 0.004, r: 0.2, g: 0.2, lp: 4200 }, thud(84, 0.8, 0.14), ...sparkle(r, 86, 5, 0.06, 0.18, 0.2)]],
  race_stamp: ['fx', -21, 2, (v) => [click(0.5, 2600), thud(82 + v * 6, 1.1, 0.13), { w: 'noise', a: 0.001, r: 0.05, g: 0.4, lp: 2400 }]],
  race_record: ['jingle', -21, 1, (v, r) => ({ layers: [...[74, 78, 81, 86, 90].flatMap((m, i) => lead(i * 0.07, m, i === 4 ? 0.3 : 0.05, 0.34)), ...sparkle(r, 90, 7, 0.3, 0.16, 0.35)], echo: [0.12, 0.3, 0.2] })],
  race_fanfare: ['jingle', -18, 1, (v, r) => ({ layers: [...[[0, 74, 0.1], [0.14, 74, 0.06], [0.23, 78, 0.1], [0.37, 81, 0.28], [0.68, 79, 0.1], [0.82, 81, 0.1], [0.96, 86, 0.8]].flatMap(([t, m, l]) => lead(t, m, l, 0.36)), ...chord(0.37, [62, 66, 69], 0.26, 0.14), ...chord(0.68, [67, 71, 74], 0.24, 0.13), ...chord(0.96, [62, 66, 69, 74], 0.8, 0.15), ...[0, 0.37, 0.68, 0.96].flatMap((t) => drum(t, 0.6)), ...snare(0.23, 0.22), ...snare(0.82, 0.22), ...sparkle(r, 86, 8, 1.0, 0.14, 0.6)], echo: [0.14, 0.3, 0.18] })],
  drumroll: ['fx', -25, 1, (v, r) => [...Array.from({ length: 26 }, (_, i) => ({ w: 'grit', f: 6200, at: i * 0.036, a: 0.001, r: 0.045, g: (0.2 + i * 0.016) * (0.85 + r() * 0.3), hp: 900, lp: 6800 })), ...drum(0.95, 0.8), ...snare(0.95, 0.4)]],
  game_good: ['ui', -26, 1, () => [click(0.3, 3000), N(0, 81, 0.04, 0.36), N(0.045, 86, 0.06, 0.32)]],
  game_perfect: ['ui', -24, 1, (v, r) => ({ layers: [click(0.4, 3000), N(0, 86, 0.04, 0.36), N(0.04, 90, 0.04, 0.34), N(0.08, 93, 0.14, 0.36), ...sparkle(r, 93, 4, 0.08, 0.16, 0.12)], echo: [0.09, 0.25, 0.16] })],
  game_bad: ['ui', -25, 1, () => [thud(110, 0.6, 0.09), N(0, 65, 0.06, 0.36, { d: 0.5, lp: 1900 }), N(0.08, 61, 0.12, 0.36, { d: 0.5, lp: 1700 })]],
  game_tick: ['ui', -29, 1, () => [click(0.5, 3800), N(0, 86, 0.012, 0.36, { d: 0.5 })]],
  relay_lamp: ['ui', -24, 1, () => ({ layers: [{ w: 'sine', f: hz(74), fm: [2, 1.2, 0.12], a: 0.002, h: 0.05, r: 0.26, g: 0.5 }, { w: 'tri', f: hz(74), a: 0.003, h: 0.05, r: 0.14, g: 0.2 }], echo: [0.1, 0.2, 0.12] })],
  heave: ['move', -24, 2, (v, r) => [{ w: 'grit', f: 900 + v * 120, a: 0.03, h: 0.05, r: 0.13, g: 0.4, lp: 1500, trem: [38, 0.6] }, thud(74 + v * 6, 0.8, 0.16, 0.03), { w: 'noise', a: 0.05, r: 0.1, g: 0.16, lp: 2600, hp: 500 }]],
  ice_scrape: ['move', -26, 2, (v) => [{ w: 'noise', a: 0.02, h: 0.05, r: 0.24, g: 0.5, hp: 2600, lp: [[0, 8200], [0.3, 3600]], trem: [26 + v * 5, 0.4] }, { w: 'sine', f: [[0, 2100 + v * 160], [0.2, 1500]], a: 0.01, r: 0.16, g: 0.08 }]],
  arrow_hit: ['fx', -23, 2, (v) => [click(0.6, 2200), { w: 'noise', a: 0.001, r: 0.05, g: 0.6, lp: 1700, q: 2 }, { w: 'tri', f: 196 + v * 14, vib: [26, 0.8], a: 0.001, r: 0.2, g: 0.3 }]],
  crowd_cheer: ['fx', -25, 2, (v, r) => crowd(r, 1.2, 26, [250, 330], 0.2, 1500)],
  crowd_roar: ['fx', -21, 2, (v, r) => crowd(r, 1.9, 46, [230, 350], 0.12, 1900)],
  crowd_gasp: ['fx', -26, 2, (v, r) => [{ w: 'noise', a: 0.16, r: 0.32, g: 0.4, hp: 500, lp: [[0, 900], [0.16, 2600], [0.5, 900]], q: 1.8 }, ...Array.from({ length: 12 }, () => { const f = 240 + r() * 160, at = r() * 0.08; return { w: 'saw', at, f: [[0, f], [0.14, f * 1.22], [0.42, f * 0.8]], a: 0.08, h: 0.08, r: 0.24, g: 0.1, lp: [[0, 700], [0.16, 1050], [0.42, 520]], q: 3, pan: r() * 1.8 - 0.9 }; })]],

  // garden and the derby scale
  dig: ['move', -25, 2, (v, r) => [0, 0.17].flatMap((at) => [{ w: 'grit', f: 1500 + r() * 500, at, a: 0.012, h: 0.02, r: 0.09, g: 0.5, lp: 2600 }, thud(96 + v * 8, 0.5, 0.07, at + 0.03)])],
  pour: ['move', -27, 1, (v, r) => [{ w: 'noise', a: 0.08, h: 0.4, r: 0.3, g: 0.34, hp: 900, lp: 5200, trem: [13, 0.3] }, ...Array.from({ length: 14 }, (_, i) => ({ w: 'sine', at: 0.06 + i * 0.045 + r() * 0.02, f: [[0, 700 + r() * 500], [0.04, 1300 + r() * 600]], a: 0.002, r: 0.045, g: 0.16, pan: r() - 0.5 }))]],
  scale_clunk: ['fx', -23, 1, () => [thud(92, 0.9, 0.12), { w: 'noise', a: 0.001, r: 0.05, g: 0.4, lp: 1800 }, { w: 'sine', f: 523, fm: [2.76, 1.4, 0.1], at: 0.03, a: 0.001, r: 0.3, g: 0.22 }, ...Array.from({ length: 7 }, (_, i) => click(0.24 - i * 0.02, 3600, 0.12 + i * 0.05 + i * i * 0.004))]],

  // ambience one-shots (wildlife, drips). Original little phrases, not recordings
  bird_a: ['amb', -38, 3, (v, r) => [0, 1, 2].flatMap((i) => [cry(i * 0.13, 98 + v, 103 + v - i, 0.05, 0.4), cry(i * 0.13 + 0.05, 103 + v - i, 99 + v, 0.04, 0.3)])],
  bird_b: ['amb', -39, 3, (v) => [cry(0, 91 + v, 96 + v, 0.12, 0.4), cry(0.18, 96 + v, 93 + v, 0.2, 0.36)]],
  bird_c: ['amb', -40, 2, (v) => Array.from({ length: 7 }, (_, i) => cry(i * 0.05, 100 + (i % 2) * 3 + v, 101 + v, 0.03, 0.32))],
  owl: ['amb', -38, 2, (v) => ({ layers: [[0, 0.12], [0.3, 0.1], [0.46, 0.34]].map(([t, l]) => ({ w: 'sine', f: [[0, 350 - v * 25], [l, 318 - v * 25]], at: t, a: 0.03, h: l * 0.5, r: l * 0.7, g: 0.5 })), echo: [0.23, 0.3, 0.25] })],
  gull: ['amb', -38, 2, (v) => [0, 0.32, 0.56].map((t, i) => ({ w: 'saw', at: t, f: [[0, 900 + v * 60], [0.07, 1500], [0.2, 820]], a: 0.02, h: 0.05, r: 0.13, g: 0.3 - i * 0.06, lp: 3000, q: 2 }))],
  frog: ['amb', -39, 2, (v) => [0, 0.2].map((t) => ({ w: 'pulse', d: 0.25, at: t, f: 150 + v * 22, a: 0.01, h: 0.05, r: 0.06, g: 0.4, trem: [34, 0.95], lp: 1100, q: 3 }))],
  drip: ['amb', -36, 3, (v, r) => ({ layers: [{ w: 'sine', f: [[0, 900 + v * 220], [0.03, 1900 + v * 300]], a: 0.001, r: 0.07, g: 0.5 }], echo: [0.19, 0.5, 0.5] })],
  plop: ['amb', -36, 2, (v) => [{ w: 'sine', f: [[0, 260], [0.07, 720 + v * 90]], a: 0.004, r: 0.08, g: 0.5 }, { w: 'noise', at: 0.03, a: 0.01, r: 0.12, g: 0.16, lp: 3000, hp: 800 }]],
  leaf_gust: ['amb', -37, 2, (v, r) => [{ w: 'noise', a: 0.7, h: 0.2, r: 1.0, g: 0.4, lp: [[0, 1400], [0.8, 5200], [1.8, 1500]], hp: 900, lin: true, trem: [9, 0.35] }]],
  thunder: ['amb', -24, 2, (v, r) => [{ w: 'brown', a: 0.05, h: 0.3, r: 1.9, g: 1.6, lp: [[0, 900], [0.5, 260], [2.2, 90]], trem: [5 + v, 0.5] }, { w: 'noise', a: 0.004, r: 0.2, g: 0.22, lp: 1600 }]],
};

export const CUES = {};
for (const [id, [cat, d, n, make]] of Object.entries(M)) CUES[id] = { cat, db: d, n, make: (v, r) => { const m = make(v, r); return Array.isArray(m) ? { layers: m } : m; } };
for (const [id, s] of Object.entries(STEPS)) CUES[id] = { cat: 'step', db: s.db, n: 4, make: s.make };
for (const [el, f] of Object.entries(HITS)) CUES['hit_' + el] = { cat: 'hit', db: -19, n: 2, make: (v, r) => ({ layers: f(v, r) }) };
for (const [el, p] of Object.entries(CASTS)) CUES['cast_' + el] = { cat: 'fx', db: -27, n: 1, make: cast(p) };

/** hit / cast cue for an element (unknown elements use the plain one). */
export const hitCue = (el) => (HITS[el] ? 'hit_' + el : 'hit_normal');
export const castCue = (el) => (CASTS[el] ? 'cast_' + el : 'cast_normal');

/** Render one cue variant: { L, R } Float32 at `rate`, set to the cue's loudness, peaks under -1 dBFS, no clicks at the ends. */
export function renderCue(id, variant = 0, rate = 44100) {
  const c = CUES[id]; if (!c) return null;
  const r = rng(hash(id) + variant * 7919), m = c.make(variant, r), dur = Math.max(...m.layers.map(layerDur)) + (m.echo ? m.echo[0] * 5 : 0.01);
  const n = Math.ceil(dur * rate), L = new Float32Array(n), R = new Float32Array(n);
  for (const l of m.layers) addLayer(L, R, rate, l, r);
  if (m.echo) echo(L, R, rate, ...m.echo);
  const k = db(c.db) / Math.max(1e-6, burstRms(L, R, rate)); scale(L, R, Math.min(k, 0.89 / Math.max(1e-6, peak(L, R))));
  const f = Math.min(n, Math.round(rate * 0.006)); for (let i = 0; i < f; i++) { const g = i / f; L[n - 1 - i] *= g; R[n - 1 - i] *= g; }
  return { L, R };
}

// ---- ambience beds: seamless noise loops ---------------------------------------------------------------------------
/** n speakers over s seconds: phrases of short syllables, then a breath. */
const babble = (r, s, n, g) => Array.from({ length: n }, (_, k) => { const o = [], f0 = k % 3 ? 105 + r() * 55 : 185 + r() * 60, pan = r() * 1.8 - 0.9; let t = r() * 1.2;
  while (t < s - 0.4) { const words = 4 + Math.floor(r() * 7); for (let i = 0; i < words && t < s - 0.4; i++) { const l = 0.07 + r() * 0.1, f = f0 * (1.12 - i / words * 0.22 + r() * 0.08), v = [[480, 700], [620, 460], [380, 560], [720, 520]][Math.floor(r() * 4)]; o.push({ w: 'saw', at: t, f: [[0, f], [l, f * 0.95]], a: 0.022, h: l * 0.5, r: l * 0.7, g: g * (0.6 + r() * 0.5), lp: [[0, v[0]], [l, v[1]]], hp: 160, q: 3.4, pan }); t += l * 1.35 + (r() < 0.15 ? 0.09 : 0); } t += 0.5 + r() * 1.5; } return o; }).flat();
export const BEDS = {
  wind: { s: 11, db: -40, make: (r) => [{ w: 'brown', a: 0.01, h: 20, r: 1, g: 1, lp: [[0, 420], [2.5, 900], [5, 380], [8, 1150], [11, 420], [12, 480]], q: 1.4 }] },
  leaves: { s: 9, db: -43, make: (r) => [{ w: 'noise', a: 0.01, h: 20, r: 1, g: 0.5, hp: 1500, lp: [[0, 3000], [2, 5400], [4.4, 2700], [6.8, 5900], [9, 3000], [10, 3500]], trem: [0.444, 0.6] }] },
  water: { s: 8, db: -40, make: (r) => [{ w: 'noise', a: 0.01, h: 20, r: 1, g: 0.4, hp: 280, lp: [[0, 900], [2, 1900], [4, 850], [6, 2100], [8, 900], [9, 1200]], trem: [0.5, 0.55] }, ...Array.from({ length: 26 }, () => ({ w: 'sine', at: r() * 7.6, f: [[0, 340 + r() * 300], [0.07, 620 + r() * 500]], a: 0.006, r: 0.07, g: 0.12, pan: r() * 1.4 - 0.7 }))] },
  surf: { s: 12, db: -38, make: (r) => [{ w: 'noise', a: 0.01, h: 20, r: 1, g: 0.6, hp: 180, lp: [[0, 500], [2.6, 3800], [6, 600], [8.4, 4300], [12, 500], [13, 1000]], trem: [1 / 6, 0.75] }] },
  crickets: { s: 6, db: -45, make: (r) => Array.from({ length: 12 }, (_, i) => ({ w: 'sine', at: i * 0.5 + (i % 3) * 0.05, f: 4150 + (i % 2) * 260, a: 0.02, h: 0.2, r: 0.06, g: 0.4, trem: [30, 1], pan: (i % 2) * 1.2 - 0.6 })) },
  rain: { s: 7, db: -36, make: (r) => [{ w: 'noise', a: 0.01, h: 20, r: 1, g: 0.42, hp: 900, lp: 7000 }, { w: 'brown', a: 0.01, h: 20, r: 1, g: 0.5, lp: 700 }, ...Array.from({ length: 90 }, () => ({ w: 'sine', at: r() * 6.8, f: [[0, 1500 + r() * 2200], [0.02, 900]], a: 0.001, r: 0.024, g: 0.12, pan: r() * 1.8 - 0.9 }))] },
  cave: { s: 13, db: -42, make: (r) => [{ w: 'brown', a: 0.01, h: 20, r: 1, g: 1, lp: [[0, 170], [4, 290], [8, 150], [13, 170], [14, 200]], q: 3 }, { w: 'sine', a: 0.01, h: 20, r: 1, f: 55, g: 0.12, trem: [2 / 13, 0.6] }] },
  room: { s: 6, db: -50, make: (r) => [{ w: 'brown', a: 0.01, h: 20, r: 1, g: 1, lp: 260 }] },
  // people nearby: overlapping syllables with their own pitch and vowel, so it reads as talk and never as words
  murmur: { s: 13, db: -43, make: (r) => babble(r, 13, 9, 0.16) },
  // the stands at the Games: the same, many more of them, with hand claps scattered through
  crowd: { s: 12, db: -39, make: (r) => [...babble(r, 12, 24, 0.12), { w: 'noise', a: 0.01, h: 20, r: 1, g: 0.05, hp: 600, lp: 1800, trem: [0.25, 0.4] }, ...Array.from({ length: 70 }, () => ({ w: 'noise', at: r() * 11.8, a: 0.001, r: 0.024, g: 0.12 + r() * 0.12, hp: 900, lp: 3000, q: 1.6, pan: r() * 1.9 - 0.95 }))] },
  lava: { s: 8, db: -41, make: (r) => [{ w: 'brown', a: 0.01, h: 20, r: 1, g: 1.4, lp: [[0, 260], [3, 480], [6, 240], [8, 260], [9, 300]], drive: 1 }, ...Array.from({ length: 14 }, () => ({ w: 'sine', at: r() * 7.4, f: [[0, 80 + r() * 40], [0.12, 170 + r() * 80]], a: 0.01, r: 0.12, g: 0.3, pan: r() - 0.5 }))] },
};
/** Seamless loop: the second past the end is crossfaded (equal power) into the start. */
export function renderBed(id, rate = 44100) {
  const b = BEDS[id]; if (!b) return null;
  const n = Math.round(b.s * rate), x = Math.round(rate * 0.8), L = new Float32Array(n + x), R = new Float32Array(n + x), r = rng(hash('bed' + id)), side = rng(hash('side' + id));
  const T = (n + x) / rate, layers = b.make(r).map((l) => (l.h === 20 ? { ...l, h: T } : l));
  for (const l of layers) { if (l.h === T && l.w !== 'sine') { addLayer(L, R, rate, { ...l, pan: -0.8, g: l.g * 0.75 }, r); addLayer(L, R, rate, { ...l, pan: 0.8, g: l.g * 0.75 }, side); } else addLayer(L, R, rate, l, r); }
  const ol = new Float32Array(n), or = new Float32Array(n);
  for (let i = 0; i < n; i++) { if (i < x) { const k = i / x * Math.PI / 2, a = Math.sin(k), c = Math.cos(k); ol[i] = L[i] * a + L[n + i] * c; or[i] = R[i] * a + R[n + i] * c; } else { ol[i] = L[i]; or[i] = R[i]; } }
  let s = 0; for (let i = 0; i < n; i++) s += ol[i] ** 2 + or[i] ** 2; const k = db(b.db) / Math.sqrt(s / (2 * n));
  scale(ol, or, Math.min(k, 0.7 / Math.max(1e-6, peak(ol, or)))); return { L: ol, R: or };
}
export { glide };
