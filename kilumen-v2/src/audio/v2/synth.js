// Kilumen V2 audio: the synth core (lane 2, Dec 23 2026). Pure DSP, no browser APIs, so the same code runs in the render
// worker, on the main thread and in node tests. Everything V2 plays (SFX, ambience, backing layers, new songs) is made here
// from oscillators and noise: 100% original, nothing sampled.
//
// A sound is a list of LAYERS added into a stereo buffer. One layer:
//   w    wave: 'sine' | 'tri' | 'saw' | 'pulse' | 'noise' (white) | 'brown' | 'grit' (sample-held noise, the chip drum voice)
//   at   start (s)          a / h / r   attack, hold, release (s). Release is exponential unless lin: true
//   f    pitch: Hz, or [[t, hz], ...] glide points (exponential between points)
//   g    gain               d    pulse duty (0.5)         pan  -1..1
//   lp / hp  low / high pass cutoff: Hz or glide points    q    resonance (0.7)
//   vib  [rate Hz, depth in semitones]                     trem [rate Hz, depth 0..1]
//   fm   [ratio, index, index decay s]  bell / metal tones  drive  soft saturation amount
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const db = (x) => 10 ** (x / 20);
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Value of a number or of [[t, v], ...] glide points at time t (exponential when both ends are > 0). */
export function glide(p, t) {
  if (typeof p === 'number') return p;
  if (t <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (t < p[i][0]) {
    const [t0, a] = p[i - 1], [t1, b] = p[i], k = (t - t0) / (t1 - t0);
    return a > 0 && b > 0 ? a * (b / a) ** k : a + (b - a) * k;
  }
  return p[p.length - 1][1];
}
// band-limited step correction: takes the harsh digital edge off saw / pulse waves
const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };

const CTRL = 16; // samples per control step (pitch / filter glides)
export const layerDur = (l) => (l.at || 0) + (l.a ?? 0.002) + (l.h || 0) + (l.r ?? 0.1);

/** Add one layer into L / R. rand: seeded noise source. */
export function addLayer(L, R, rate, l, rand = Math.random) {
  const a = Math.max(0.0005, l.a ?? 0.002), h = l.h || 0, r = Math.max(0.002, l.r ?? 0.1), s0 = Math.round((l.at || 0) * rate);
  const n = Math.min(L.length - s0, Math.ceil((a + h + r) * rate)); if (n <= 0) return;
  const w = l.w || 'sine', g = l.g ?? 0.5, duty = l.d ?? 0.5, pan = Math.max(-1, Math.min(1, l.pan || 0));
  const gl = g * Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2, gr = g * Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
  const noise = w === 'noise' || w === 'brown' || w === 'grit', q = 1 / (l.q || 0.7);
  let ph = l.ph ?? (noise ? 0 : 0), mph = 0, inc = 0, minc = 0, fmi = 0, br = 0, held = 0, heldPh = 1;
  let l1 = 0, l2 = 0, h1 = 0, h2 = 0, lc = 0, hc = 0, trem = 1;
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    if (i % CTRL === 0) {
      let f = l.f == null ? 440 : glide(l.f, t);
      if (l.vib) f *= 2 ** (Math.sin(2 * Math.PI * l.vib[0] * t) * l.vib[1] * Math.min(1, t / 0.12) / 12);
      inc = Math.min(0.45, f / rate);
      if (l.fm) { minc = f * l.fm[0] / rate; fmi = l.fm[1] * (l.fm[2] ? Math.exp(-t / l.fm[2]) : 1); }
      if (l.lp) lc = Math.tan(Math.PI * Math.min(0.45, glide(l.lp, t) / rate));
      if (l.hp) hc = Math.tan(Math.PI * Math.min(0.45, glide(l.hp, t) / rate));
      if (l.trem) trem = 1 - l.trem[1] * (0.5 + 0.5 * Math.sin(2 * Math.PI * l.trem[0] * t));
    }
    let v;
    if (w === 'noise') v = rand() * 2 - 1;
    else if (w === 'brown') { br = br * 0.985 + (rand() * 2 - 1) * 0.16; v = br; }
    else if (w === 'grit') { heldPh += inc * 2; if (heldPh >= 1) { heldPh -= Math.floor(heldPh); held = rand() * 2 - 1; } v = held; }
    else {
      const m = l.fm ? Math.sin(2 * Math.PI * mph) * fmi : 0;
      if (w === 'sine') v = Math.sin(2 * Math.PI * ph + m);
      else if (w === 'tri') v = 4 * Math.abs(ph - 0.5) - 1;
      else if (w === 'saw') v = 2 * ph - 1 - blep(ph, inc);
      else { v = (ph < duty ? 1 : -1) + blep(ph, inc) - blep((ph - duty + 1) % 1, inc); v -= 2 * duty - 1; } // DC-free pulse
      ph += inc; if (ph >= 1) ph -= 1;
      if (l.fm) { mph += minc; if (mph >= 1) mph -= 1; }
    }
    if (l.lp) { const hi = (v - (q + lc) * l1 - l2) / (1 + lc * (lc + q)), bp = lc * hi + l1, lo = lc * bp + l2; l1 = lc * hi + bp; l2 = lc * bp + lo; v = lo; } // zero-delay state variable filter: stable at any cutoff
    if (l.hp) { const hi = (v - (q + hc) * h1 - h2) / (1 + hc * (hc + q)), bp = hc * hi + h1, lo = hc * bp + h2; h1 = hc * hi + bp; h2 = hc * bp + lo; v = hi; }
    if (l.drive) v = Math.tanh(v * (1 + l.drive)) / Math.tanh(1 + l.drive);
    let e;
    if (t < a) e = t / a; else if (t < a + h) e = 1;
    else { const x = (t - a - h) / r; e = l.lin ? 1 - x : (Math.exp(-5 * x) - 0.0067) / 0.9933; }
    if (e < 0) e = 0;
    v *= e * trem;
    L[s0 + i] += v * gl; R[s0 + i] += v * gr;
  }
}

/** Feedback echo inside the buffer (stereo ping-pong), for SFX tails. */
export function echo(L, R, rate, time, fb, wet) {
  const d = Math.max(1, Math.round(time * rate)); let lp = 0;
  const wl = new Float32Array(L.length), wr = new Float32Array(L.length);
  for (let i = d; i < L.length; i++) { const x = L[i - d] * wet + wr[i - d] * fb; lp += 0.45 * (x - lp); wl[i] = lp; wr[i] = R[i - d] * wet * 0.6 + wl[i - d] * fb; }
  for (let i = 0; i < L.length; i++) { L[i] += wl[i]; R[i] += wr[i]; }
}

/** Loudest 50 ms RMS (linear): what a short sound "feels" like, so quiet clicks and booms can be set against each other. */
export function burstRms(L, R, rate) {
  const w = Math.max(1, Math.round(rate * 0.05)); let s = 0, best = 0;
  for (let i = 0; i < L.length; i++) { s += L[i] * L[i] + R[i] * R[i]; if (i >= w) s -= L[i - w] ** 2 + R[i - w] ** 2; if (s > best) best = s; }
  return Math.sqrt(best / (2 * w));
}
export function peak(L, R) { let p = 0; for (let i = 0; i < L.length; i++) { const a = Math.abs(L[i]), b = Math.abs(R[i]); if (a > p) p = a; if (b > p) p = b; } return p; }

/** Integrated loudness (LUFS, BS.1770 K-weighting with the -70 / -10 LU gates). Good to a few tenths of a dB. */
export function lufs(L, R, rate) {
  const biq = (x, [b0, b1, b2, a1, a2]) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  const K1 = Math.tan(Math.PI * 1681.974450955533 / rate), Q1 = 0.7071752369554196, Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K1 / Q1 + K1 * K1;
  const shelf = [(Vh + Vb * K1 / Q1 + K1 * K1) / a0, 2 * (K1 * K1 - Vh) / a0, (Vh - Vb * K1 / Q1 + K1 * K1) / a0, 2 * (K1 * K1 - 1) / a0, (1 - K1 / Q1 + K1 * K1) / a0];
  const K2 = Math.tan(Math.PI * 38.13547087602444 / rate), Q2 = 0.5003270373238773, c0 = 1 + K2 / Q2 + K2 * K2, hp = [1, -2, 1, 2 * (K2 * K2 - 1) / c0, (1 - K2 / Q2 + K2 * K2) / c0];
  const l = biq(biq(L, shelf), hp), r = biq(biq(R, shelf), hp), W = Math.round(rate * 0.4), H = Math.round(rate * 0.1), p = [];
  for (let s = 0; s + W <= l.length; s += H) { let e = 0; for (let i = s; i < s + W; i++) e += l[i] * l[i] + r[i] * r[i]; p.push(e / W); }
  const LU = (x) => -0.691 + 10 * Math.log10(x + 1e-12), mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const g1 = p.filter((x) => LU(x) > -70), rel = LU(mean(g1)) - 10;
  return LU(mean(g1.filter((x) => LU(x) > rel)));
}
export function scale(L, R, k) { for (let i = 0; i < L.length; i++) { L[i] *= k; R[i] *= k; } }
