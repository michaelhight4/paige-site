// Measures the approved loops (length, bars at the approved tempo, loudness, per-half-bar chroma -> best-fit triad), so the
// V2 backing layers can be written in the right harmony. Usage: node tools/v2_audio_fx/analyse_music.mjs [track ...]
import { serve, launch } from './browser.mjs';
const BPM = { town: 100, route: 132, battle: 152, aurelith: 124, saltmere: 112, revival_heights: 80 };
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(BPM);
const sv = await serve(), br = await launch();
try {
  await Promise.all(names.map(async (n) => { // one page per track, all at once
    const p = await br.page(); await p.goto(sv.url + '/robots.txt'); if (!await p.until('location.protocol==="http:"', 8000)) throw new Error('page did not load');
    const r = await p.evaluate(async (url, bpm) => {
      const ctx = new OfflineAudioContext(2, 44100, 44100), b = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      const L = b.getChannelData(0), R = b.getChannelData(1 % b.numberOfChannels), N = b.length, sr = b.sampleRate;
      let sum = 0, peak = 0, side = 0; for (let i = 0; i < N; i++) { const m = (L[i] + R[i]) / 2; sum += m * m; side += ((L[i] - R[i]) / 2) ** 2; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
      const out = { dur: b.duration, len: N, ch: b.numberOfChannels, rmsDb: 10 * Math.log10(sum / N), peak, sideDb: 10 * Math.log10(side / N + 1e-12) };
      if (!bpm) { // autocorrelate the onset envelope
        const hop = 441, env = []; let prev = 0; for (let i = 0; i + hop < N; i += hop) { let e = 0; for (let j = 0; j < hop; j++) e += L[i + j] ** 2; e = Math.log(1e-4 + e / hop); env.push(Math.max(0, e - prev)); prev = e; }
        let best = []; for (let q = 60; q <= 180; q += 0.5) { const lag = 60 / q * 100; let s = 0; for (let i = 0; i + lag * 4 < env.length; i++) for (const k of [1, 2, 4]) s += env[i] * env[Math.round(i + lag * k)]; best.push([s, q]); }
        best.sort((a, c) => c[0] - a[0]); out.bpmGuess = best.slice(0, 5).map((x) => x[1]); bpm = best[0][1]; }
      out.beats = b.duration * bpm / 60;
      const D = 8, dn = Math.floor(N / D), M = new Float32Array(dn); for (let i = 0; i < dn; i++) { let v = 0; for (let j = 0; j < D; j++) v += L[i * D + j] + R[i * D + j]; M[i] = v / (2 * D); } const dr = sr / D;
      const T = 60 / bpm * 2, segs = Math.round(b.duration / T), NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], ch = [], bass = [];
      for (let s = 0; s < segs; s++) { const a = Math.floor(s * T * dr), len = Math.min(Math.floor(T * dr), dn - a), c = new Float64Array(12), bs = new Float64Array(12);
        for (let m = 33; m < 85; m++) { const w = 2 * Math.PI * 440 * 2 ** ((m - 69) / 12) / dr, k = 2 * Math.cos(w); let s1 = 0, s2 = 0; for (let i = 0; i < len; i += 1) { const v = M[a + i] * Math.sin(Math.PI * i / len) + k * s1 - s2; s2 = s1; s1 = v; } const pw = Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - k * s1 * s2)); c[m % 12] += pw; if (m < 53) bs[m % 12] += pw; }
        let top = [-1, '']; const tot = c.reduce((x, y) => x + y, 0); for (let r0 = 0; r0 < 12; r0++) for (const [q, iv] of [['', [0, 4, 7]], ['m', [0, 3, 7]]]) { const v = (c[r0] * 1.15 + c[(r0 + iv[1]) % 12] + c[(r0 + 7) % 12]) / tot + 0.25 * bs[r0] / (bs.reduce((x, y) => x + y, 0) + 1e-9); if (v > top[0]) top = [v, NAMES[r0] + q]; }
        ch.push(top[1]); bass.push(NAMES[bs.indexOf(Math.max(...bs))]); }
      out.chords = ch.join(' '); out.bass = bass.join(' '); return out;
    }, `${sv.url}/kilumen-v2/audio/music/kil_draft_${n}.ogg`, BPM[n]);
    console.log(n, JSON.stringify(r, null, 1));
  }));
} finally { await br.close(); sv.close(); }
