// Kilumen V2 music (lane 2). Pure data + rendering (node-testable), no browser APIs.
//  1. BACKING: extra voices written under Gary's APPROVED loops (audio/music/kil_draft_*). The approved recording always
//     plays untouched as the lead; these stems (pad, bass, percussion) are the same length to the sample and share its chords,
//     which tools/v2_audio_fx/analyse_music.mjs read from the files. Keys / tempos stay: town F 100, route D 132, battle Am 152.
//  2. SONGS: original loops for the places that still had the old random placeholder tones (homes, shops, heal centres, caves,
//     the far towns). Town family: F major, 100 BPM. Caves: D minor, 100 BPM (the relative minor).
import { addLayer, db, hash, hz, lufs, peak, rng, scale } from './synth.js?v=v0.2.115-alpha';

const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
/** 'Bbm' -> { root pitch class, minor } ; '5' suffix = root + fifth only (used where the third is not certain) */
export function parseChord(s) { const m = /^([A-G][#b]?)(m|5)?$/.exec(s); if (!m) throw new Error('chord ' + s); return { root: PC[m[1]], q: m[2] || '' }; }
export const noteMidi = (s) => { const m = /^([A-G][#b]?)(\d)$/.exec(s); if (!m) throw new Error('note ' + s); return PC[m[1]] + 12 * (+m[2] + 1); };
const chordTones = (c) => { const { root, q } = parseChord(c); return q === '5' ? [root, root + 7] : [root, root + (q === 'm' ? 3 : 4), root + 7]; };
/** Tones of a chord as midi notes in the octave from `lo` up, so pads move by small steps. */
const voicing = (c, lo) => chordTones(c).map((p) => { let m = p % 12; while (m < lo) m += 12; return m; }).sort((a, b) => a - b);

/** len: bars; ch: one chord per half bar (or per bar). */
export const BACKING = {
  town: { bpm: 100, beats: 48, ch: 'F F Am Am Bb F5 C C F F Am Am Gm Gm C C Dm Dm Bb Bb Gm Gm C C', groove: 'stroll' },
  route: { bpm: 132, beats: 64, ch: 'D D A A Bm Bm G G D D A A G G A A Bm Bm G G D D A A Bm Bm G G Em Em A A', groove: 'march' },
  battle: { bpm: 152, beats: 64, ch: null, groove: 'drive' }, // the battle loop's bass line is busy and chromatic: percussion only, never a wrong note
  aurelith: { bpm: 124, beats: 128, ch: 'E5 E5 C#5 C#5 A5 A5 B5 B5 E5 E5 G#5 G#5 A5 A5 B5 B5 E5 E5 C#5 C#5 A5 A5 B5 B5 F#5 F#5 B5 B5 E5 E5 E5 E5 A5 A5 B5 B5 G#5 G#5 C#5 C#5 F#5 F#5 B5 B5 E5 E5 C#5 C#5 A5 A5 B5 B5 G#5 G#5 C#5 C#5 A5 A5 B5 B5 E5 E5 B5 B5', groove: 'stroll' },
  saltmere: { bpm: 112, beats: 128, ch: 'D5 D5 C5 C5 Bb5 Bb5 A5 A5 D5 D5 C5 C5 G5 G5 A5 A5 D5 D5 C5 C5 Bb5 Bb5 A5 A5 F5 C5 C5 C5 A5 A5 D5 D5 F5 F5 C5 C5 D5 D5 A5 A5 Bb5 Bb5 F5 C5 G5 G5 A5 A5 D5 D5 C5 C5 Bb5 Bb5 A5 A5 G5 G5 Bb5 Bb5 A5 A5 A5 A5', groove: 'sway' },
  revival_heights: { bpm: 80, beats: 96, ch: 'A5 A5 F5 F5 C5 C5 G5 G5 A5 A5 F5 F5 E5 E5 E5 E5 F5 F5 G5 G5 E5 E5 A5 A5 D5 D5 F5 F5 E5 E5 E5 E5 A5 A5 F5 F5 C5 C5 G5 G5 D5 D5 E5 E5 F5 F5 E5 E5', groove: 'none' },
};
/** lead: 'note:eighths' tokens, '-' = rest. lead voice: 'pulse' | 'bell' | 'flute'. */
export const SONGS = {
  hearth: { bpm: 100, bars: 8, voice: 'bell', groove: 'none', arp: 0.5, ch: 'F Dm Bb C F Am Bb,C F', // homes: a music box
    lead: 'A4:3 C5:1 F5:2 E5:2 D5:3 C5:1 A4:4 Bb4:2 D5:2 F5:2 D5:2 C5:6 -:2 A4:3 C5:1 F5:2 G5:2 E5:3 C5:1 A4:4 Bb4:2 D5:2 E5:2 G5:2 F5:6 -:2' },
  parlour: { bpm: 100, bars: 8, voice: 'pulse', groove: 'soft', arp: 0.35, ch: 'F Bb Gm C Dm Bb Gm,C F', // shops and other rooms
    lead: 'C5:1 F5:1 A5:2 G5:1 F5:1 C5:2 D5:1 F5:1 Bb5:2 A5:1 F5:1 D5:2 G5:1 D5:1 Bb4:2 D5:1 G5:1 F5:2 E5:4 G5:2 C5:2 F5:1 A5:1 D6:2 C6:1 A5:1 F5:2 Bb5:2 A5:1 G5:1 F5:2 D5:2 G5:2 Bb5:2 A5:1 G5:1 E5:2 F5:6 -:2' },
  carer: { bpm: 100, bars: 8, voice: 'bell', groove: 'none', arp: 0.6, ch: 'F C Dm Bb F C Bb,C F', // heal centres
    lead: 'F5:2 C5:2 A5:4 G5:2 C5:2 E5:4 F5:2 D5:2 A5:4 D5:2 F5:2 Bb5:4 A5:2 F5:2 C6:4 G5:2 E5:2 C6:4 Bb5:2 A5:2 G5:2 E5:2 F5:8' },
  hollow: { bpm: 100, bars: 8, voice: 'flute', groove: 'heart', arp: 0.28, ch: 'Dm Dm Bb A Dm Gm Bb A', // caves
    lead: 'D5:3 -:1 A4:4 -:4 F5:2 E5:2 D5:6 -:2 C#5:4 -:4 A5:3 -:1 F5:4 G5:2 F5:2 D5:4 F5:3 D5:1 Bb4:4 A4:6 -:2' },
  far_town: { bpm: 100, bars: 16, voice: 'pulse', groove: 'stroll', arp: 0.35, ch: 'F C Dm Am Bb F Gm C F C Dm Am Bb C F F',
    lead: 'C5:2 F5:2 A5:3 G5:1 G5:2 E5:2 C5:4 D5:2 F5:2 A5:3 F5:1 E5:4 C5:4 D5:1 F5:1 Bb5:2 A5:2 F5:2 C5:1 F5:1 A5:2 G5:2 F5:2 G5:3 A5:1 Bb5:2 D5:2 C5:4 E5:2 G5:2 '
      + 'A5:3 G5:1 F5:2 C5:2 G5:3 F5:1 E5:2 C5:2 F5:3 E5:1 D5:2 A5:2 C6:4 A5:4 Bb5:2 A5:1 G5:1 F5:2 D5:2 E5:2 G5:2 C6:2 Bb5:2 A5:2 F5:2 C5:2 A4:2 F5:6 -:2' },
};
// Masters' halls and the arena: A minor like the battle loop, at the town tempo, so walking up to a Master already leans toward the fight
SONGS.trial = { bpm: 100, bars: 8, voice: 'pulse', groove: 'march', arp: 0.4, ch: 'Am Am F E Am Dm F,E Am',
  lead: 'A4:3 C5:1 E5:2 D5:1 C5:1 B4:2 C5:1 B4:1 A4:4 A4:3 C5:1 F5:2 E5:1 C5:1 B4:2 G#4:2 E5:4 E5:3 A5:1 G5:2 E5:2 F5:3 E5:1 D5:2 A4:2 C5:2 F5:2 E5:2 G#4:2 A4:6 -:2' };
// the far towns share one tune in different clothes, so each place still has its own sound
SONGS.far_frost = { ...SONGS.far_town, voice: 'bell', groove: 'soft', arp: 0.6 };
SONGS.far_marsh = { ...SONGS.far_town, voice: 'flute', groove: 'sway', arp: 0.2 };
SONGS.far_shore = { ...SONGS.far_town, voice: 'flute', groove: 'stroll', arp: 0.5 };
SONGS.far_ember = { ...SONGS.far_town, voice: 'pulse', groove: 'march', arp: 0.25 };

// the {town} Games: D major at 132 like the Trails. 'tension' is the final stretch: it fades in over the same bars, so key and tempo never move
SONGS.games = { bpm: 132, bars: 16, voice: 'pulse', groove: 'march', arp: 0.45, tension: true, ch: 'D A Bm G D A G A Bm F#m G D Em A G,A D',
  lead: 'D5:1 F#5:1 A5:2 F#5:1 A5:1 D6:2 C#6:2 A5:2 E5:4 D5:1 F#5:1 B5:2 A5:1 F#5:1 D5:2 G5:2 B5:2 A5:1 G5:1 F#5:2 D5:1 F#5:1 A5:2 F#5:1 A5:1 D6:2 E6:2 C#6:2 A5:4 B5:2 A5:1 G5:1 D5:2 G5:2 A5:3 G5:1 E5:4 '
    + 'F#5:3 D5:1 B4:2 D5:2 C#5:3 F#5:1 A5:4 B5:2 A5:1 G5:1 D5:2 G5:2 F#5:3 E5:1 D5:4 E5:1 G5:1 B5:2 G5:1 B5:1 E6:2 C#6:2 A5:2 E5:2 A5:2 B5:2 G5:2 C#6:2 A5:2 D6:6 -:2' };

// the credits: the town's key and tempo, slower notes and a flute, so the ending feels like coming home
SONGS.credits = { bpm: 100, bars: 16, voice: 'flute', groove: 'soft', arp: 0.5, ch: 'F C Dm Bb F C Bb C Dm Am Bb F Gm C Bb,C F',
  lead: 'A4:3 C5:1 F5:4 E5:3 D5:1 C5:4 D5:3 F5:1 A5:4 G5:2 F5:2 D5:4 C5:3 F5:1 A5:4 G5:3 A5:1 G5:2 E5:2 F5:2 D5:2 Bb4:2 D5:2 E5:2 G5:2 C5:4 '
    + 'A5:3 G5:1 F5:2 A5:2 C6:4 A5:2 E5:2 D6:3 C6:1 Bb5:2 F5:2 A5:4 C5:4 Bb5:3 A5:1 G5:2 D5:2 G5:2 E5:2 C5:2 E5:2 F5:2 D5:2 E5:2 G5:2 F5:6 -:2' };

/** Scene track id (audio.js trackFor) -> { loop: approved recording, backing } or { song }. */
const ZONE_SONG = { frostspire: 'far_frost', mirefen: 'far_marsh', tidewater_coast: 'far_shore', gullhaven: 'far_shore', cindervale: 'far_ember', wellspire: 'far_frost' };
export function v2SourceFor(id, draftMusic = {}) {
  if (!id) return null;
  if (draftMusic[id]) return { loop: draftMusic[id], night: /\.night$/.test(id) };
  if (id === 'home') return { song: 'hearth' };
  if (id === 'heal_centre') return { song: 'carer' };
  if (id === 'cave') return { song: 'hollow' };
  if (id === 'hall') return { song: 'trial' };
  if (id === 'games' || id === 'credits') return { song: id };
  if (id === 'interior') return { song: 'parlour' };
  const [zone, tod] = id.split('.');
  if (zone === 'greystone_caverns') return { song: 'hollow' };
  return { song: ZONE_SONG[zone] || 'far_town', night: tod === 'night' };
}

// ---- rendering -------------------------------------------------------------------------------------------------------
const kick = (at, g) => ({ w: 'sine', at, f: [[0, 150], [0.04, 62], [0.14, 46]], a: 0.001, h: 0.02, r: 0.12, g });
const snr = (at, g) => [{ w: 'grit', f: 7600, at, a: 0.001, r: 0.11, g, hp: 1200, lp: 7500 }, { w: 'tri', at, f: [[0, 240], [0.04, 170]], a: 0.001, r: 0.06, g: g * 0.7 }];
const hat = (at, g, r = 0.03, pan = 0.25) => ({ w: 'noise', at, a: 0.001, r, g, hp: 7200, pan });
const shaker = (at, g) => ({ w: 'noise', at, a: 0.02, r: 0.045, g, hp: 4600, lp: 9800, pan: -0.3 });
/** Percussion for one bar of 4 beats starting at t0 (b = seconds per beat). */
export function groove(kind, t0, b, bar, r) {
  const o = [], e = (i) => t0 + i * b / 2, h = () => 0.85 + r() * 0.3; // small random accents keep it human
  if (kind === 'stroll') { o.push(kick(e(0), 0.42), kick(e(5), 0.22)); o.push(...snr(e(4), 0.12)); for (let i = 0; i < 8; i++) o.push(shaker(e(i), (i % 2 ? 0.2 : 0.11) * h())); }
  if (kind === 'soft') { o.push(kick(e(0), 0.24)); for (let i = 0; i < 8; i++) if (i % 2) o.push(shaker(e(i), 0.13 * h())); }
  if (kind === 'sway') { o.push(kick(e(0), 0.34), kick(e(3), 0.2)); for (let i = 0; i < 8; i++) o.push(shaker(e(i), (i % 4 === 2 ? 0.22 : 0.09) * h())); }
  if (kind === 'heart') { if (bar % 2 === 0) o.push(kick(e(0), 0.3), kick(e(1), 0.18)); o.push({ w: 'sine', at: e(6), f: hz(86 + (bar % 3) * 3), a: 0.001, r: 0.2, g: 0.04, pan: bar % 2 ? 0.6 : -0.6 }); }
  if (kind === 'march') { for (const i of [0, 4]) o.push(kick(e(i), 0.46)); o.push(kick(e(3), 0.22)); for (const i of [2, 6]) o.push(...snr(e(i), 0.17)); for (let i = 0; i < 8; i++) o.push(hat(e(i), (i % 2 ? 0.17 : 0.1) * h())); if (bar % 4 === 3) for (const k of [7, 7.5]) o.push(...snr(e(k), 0.11)); }
  if (kind === 'drive') { for (const i of [0, 3, 4]) o.push(kick(e(i), 0.52)); for (const i of [2, 6]) o.push(...snr(e(i), 0.23)); for (let i = 0; i < 16; i++) o.push(hat(t0 + i * b / 4, (i % 4 === 2 ? 0.2 : 0.09) * h(), i % 4 === 2 ? 0.06 : 0.025)); if (bar % 4 === 3) for (const k of [6.5, 7, 7.5]) o.push(...snr(e(k), 0.17)); }
  return o;
}
/** Masters' layer for the battle loop: big toms, an anvil and a crash every four bars. Unpitched, so it can never clash with the approved tune. */
const boss = (t0, b, bar) => [...[0, 0.75, 1.5, 2, 2.75, 3.5].map((k, i) => ({ w: 'sine', at: t0 + k * b, f: [[0, 190 - (i % 3) * 22], [0.05, 92 - (i % 3) * 10], [0.3, 58]], a: 0.001, h: 0.03, r: 0.26, g: i % 3 ? 0.4 : 0.62, pan: (i % 3 - 1) * 0.35, drive: 0.8 })),
  ...[1, 3].map((k) => ({ w: 'sine', at: t0 + k * b, f: 910, fm: [2.76, 2.2, 0.05], a: 0.001, r: 0.16, g: 0.1, pan: 0.4 })), ...(bar % 4 === 0 ? [{ w: 'noise', at: t0, a: 0.001, r: 1.5, g: 0.26, hp: 3600, pan: -0.2 }] : []), ...(bar % 4 === 3 ? [2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75].flatMap((k, i) => snr(t0 + k * b, 0.07 + i * 0.018)) : [])];
/** Low-HP layer for the battle loop: a tom pulse and a rising tick, faded in while your creature is nearly out. */
const tension = (t0, b) => [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].flatMap((k, i) => [{ w: 'sine', at: t0 + k * b, f: [[0, 120 + (i % 4) * 6], [0.08, 74 + (i % 4) * 4]], a: 0.002, r: 0.13, g: i % 2 ? 0.22 : 0.4 }, hat(t0 + (k + 0.25) * b, 0.12, 0.02, -0.3)]);

const pad = (at, len, midis, g) => midis.flatMap((m, i) => [-0.06, 0.06].map((det, j) => ({ w: 'saw', f: hz(m + det), at, a: 0.18, h: Math.max(0.05, len - 0.18), r: 0.4, g, lp: 900 + i * 160, pan: (j ? 0.7 : -0.7) * (0.5 + i * 0.25), ph: (i * 0.37 + j * 0.5) % 1 })));
const bassNote = (at, len, m, g) => [{ w: 'tri', f: hz(m), at, a: 0.008, h: len * 0.6, r: len * 0.4 + 0.05, g }, { w: 'sine', f: hz(m), at, a: 0.01, h: len * 0.6, r: len * 0.4 + 0.05, g: g * 0.6 }];
const leadNote = (voice, at, len, m, g) => {
  if (voice === 'bell') return [{ w: 'sine', f: hz(m), fm: [3, 1.1, 0.12], at, a: 0.002, h: 0.04, r: Math.min(1.5, len * 1.3 + 0.35), g: g * 1.25 }, { w: 'sine', f: hz(m + 12), at, a: 0.001, r: 0.2, g: g * 0.25, pan: 0.3 }];
  if (voice === 'flute') return [{ w: 'tri', f: hz(m), at, a: 0.045, h: Math.max(0.03, len - 0.1), r: 0.17, g: g * 1.3, vib: [5, 0.16] }, { w: 'noise', at, a: 0.03, h: len * 0.4, r: 0.1, g: g * 0.05, hp: 2400, lp: 6000 }];
  return [{ w: 'pulse', d: 0.25, f: hz(m), at, a: 0.006, h: len * 0.62, r: len * 0.34 + 0.05, g, lp: 4600, vib: [5.2, len > 0.5 ? 0.14 : 0.03], pan: -0.08 }, { w: 'pulse', d: 0.5, f: hz(m + 0.05), at: at + 0.012, a: 0.01, h: len * 0.5, r: len * 0.3 + 0.05, g: g * 0.35, lp: 2200, pan: 0.35 }];
};
export function parseLead(s) { let t = 0; const out = []; for (const tok of s.trim().split(/\s+/)) { const [n, l] = tok.split(':'); if (n !== '-') out.push({ at: t, len: +l, midi: noteMidi(n) }); t += +l; } return { notes: out, eighths: t }; }
/** 'F Bb,C' (bars, comma = two half bars) -> one chord per half bar. */
export const halfBars = (s) => s.trim().split(/\s+/).flatMap((b) => { const p = b.split(','); return p.length === 2 ? p : [b, b]; });

/** Render layers into a loop of exactly n samples: tails that run past the end are folded onto the start, so it never gaps. */
export function renderLoop(layers, n, rate, seed = 1) {
  const tail = Math.round(rate * 2.2), L = new Float32Array(n + tail), R = new Float32Array(n + tail), r = rng(seed);
  for (const l of layers) addLayer(L, R, rate, l, r);
  const a = L.slice(0, n), b = R.slice(0, n); for (let i = 0; i < tail; i++) { a[i % n] += L[n + i]; b[i % n] += R[n + i]; }
  return { L: a, R: b };
}
const level = (o, target, rate) => { const l = lufs(o.L, o.R, rate); if (Number.isFinite(l) && l > -70) scale(o.L, o.R, Math.min(db(target - l), 0.84 / Math.max(1e-6, peak(o.L, o.R)))); return o; };

/** Stems under an approved loop of `n` samples: { pad, perc, tension?, boss? }, quieter than the lead by design. */
export function renderBacking(id, n, rate) {
  const B = BACKING[id]; if (!B) return null;
  const b = 60 / B.bpm, bars = B.beats / 4, r = rng(hash(id)), out = {}, harm = [], perc = [];
  if (B.ch) { const ch = B.ch.split(' '); let last = null;
    for (let i = 0; i < ch.length; i++) { if (last && last.c === ch[i] && i % 2) { last.len += 2 * b; continue; } if (last) harm.push(...pad(last.at, last.len, voicing(last.c, 53), 0.06)); last = { c: ch[i], at: i * 2 * b, len: 2 * b }; }
    harm.push(...pad(last.at, last.len, voicing(last.c, 53), 0.06)); }
  for (let k = 0; k < bars; k++) perc.push(...groove(B.groove, k * 4 * b, b, k, r));
  if (harm.length) out.pad = level(renderLoop(harm, n, rate, 3), -27, rate);
  if (perc.length) out.perc = level(renderLoop(perc, n, rate, 5), id === 'battle' ? -24 : -28, rate);
  if (id === 'battle') { const t = []; for (let k = 0; k < bars; k++) t.push(...tension(k * 4 * b, b)); out.tension = level(renderLoop(t, n, rate, 7), -23, rate);
    const m = []; for (let k = 0; k < bars; k++) m.push(...boss(k * 4 * b, b, k)); out.boss = level(renderLoop(m, n, rate, 9), -23, rate); }
  return out;
}

/** A full original song: { main, perc } stems at `rate`, together about -17 LUFS like the approved loops. */
export function renderSong(id, rate) {
  const S = SONGS[id]; if (!S) return null;
  const b = 60 / S.bpm, n = Math.round(S.bars * 4 * b * rate), ch = halfBars(S.ch), r = rng(hash(id)), main = [], perc = [];
  if (ch.length !== S.bars * 2) throw new Error(`${id}: ${ch.length} half bars for ${S.bars} bars`);
  const { notes } = parseLead(S.lead);
  for (const nt of notes) {
    main.push(...leadNote(S.voice, nt.at * b / 2, nt.len * b / 2, nt.midi, 0.3 * (0.92 + r() * 0.16)));
    if (nt.len >= 2) { const v = voicing(ch[Math.floor(nt.at / 4)], 55).map((m) => { while (m > nt.midi - 3) m -= 12; while (m < nt.midi - 14) m += 12; return m; }).sort((a, c) => c - a)[0]; // harmony: the nearest chord tone under the tune
      if (nt.midi - v >= 3) main.push({ w: 'pulse', d: 0.5, f: hz(v), at: nt.at * b / 2, a: 0.02, h: nt.len * b * 0.3, r: 0.14, g: 0.07, lp: 1900, pan: 0.45 }); }
  }
  ch.forEach((c, i) => { const at = i * 2 * b, tones = voicing(c, 53), root = voicing(c, 0)[0] >= 0 ? parseChord(c).root : 0, bm = root + (root < 4 ? 48 : 36);
    if (i % 2 === 0 || ch[i - 1] !== c) main.push(...pad(at, (i % 2 === 0 && ch[i + 1] === c ? 4 : 2) * b, tones, 0.034));
    main.push(...bassNote(at, b * 1.3, bm, 0.3), ...bassNote(at + b * 1.5, b * 0.45, bm + (i % 2 ? 7 : 12) - (bm + 7 > 55 ? 12 : 0), 0.18));
    if (S.arp) [0, 1, 2, 1].forEach((k, j) => main.push({ w: 'pulse', d: 0.125, f: hz(tones[k % tones.length] + 12), at: at + j * b / 2, a: 0.004, h: 0.03, r: 0.16, g: 0.13 * S.arp, lp: 3200, pan: j % 2 ? 0.55 : -0.55 })); });
  for (let k = 0; k < S.bars; k++) perc.push(...groove(S.groove, k * 4 * b, b, k, r));
  const out = { main: level(renderLoop(main, n, rate, 11), -17.5, rate) };
  if (perc.length) out.perc = level(renderLoop(perc, n, rate, 13), -28, rate);
  if (S.tension) { const t = []; for (let k = 0; k < S.bars; k++) t.push(...tension(k * 4 * b, b)); out.tension = level(renderLoop(t, n, rate, 17), -23, rate); }
  return out;
}
