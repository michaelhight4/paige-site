// Kilumen V2 audio engine (lane 2): plays what synth.js renders. Mounted by ../audio.js on howler's AudioContext, so master
// volume, mute, unlock and tab-hide keep working exactly as before.
//
//   loop players -> music bus: tone EQ -> dry + stereo chorus + tempo echo -> glue compressor -+
//   cues (SFX)   -> category gain -> sfx bus -> dry + room reverb (outdoor / room / cave / hall) -+-> howler master -> limiter -> out
//   ambience beds + wildlife      -> ambience bus -------------------------------------------------+
//
// Cues render in a worker (steps + UI first); a cue asked for before it is ready is rendered on the spot (a few ms).
import { CATS, CUES } from './sfx_bank.js?v=v0.2.115-alpha';
import { BACKING, SONGS } from './songs.js?v=v0.2.115-alpha';
import { renderJob } from './render.js?v=v0.2.115-alpha';
import { burstRms, db, rng } from './synth.js?v=v0.2.115-alpha';

const RATE = 44100, STEM_RATE = 32000, MAX_VOICES = 28;
const PREWARM = ['cursor', 'select', 'back', 'blip', 'open', 'close', 'step_grass', 'step_path', 'step_wood', 'step_stone', 'grass', 'door', 'bump', 'hop', 'land', 'encounter', 'encounter_trainer', 'sendout', 'lunge', 'hit_normal', 'crit', 'hit_strong', 'hit_weak'];
const SPACES = { outdoor: { s: 0.35, damp: 2600, wet: 0.05 }, room: { s: 0.4, damp: 4200, wet: 0.13 }, hall: { s: 1.3, damp: 3600, wet: 0.2 }, cave: { s: 2.3, damp: 2400, wet: 0.34 } };

/** Synthesised room response: decaying noise that gets darker as it fades. */
function impulse(ctx, { s, damp }) {
  const n = Math.round(ctx.sampleRate * s), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), r = rng(77 + c); let lp = 0, e = 0;
    for (let i = 0; i < n; i++) { const t = i / n, k = Math.min(0.9, (damp * (1 - 0.7 * t)) / ctx.sampleRate * 6.28); lp += k * ((r() * 2 - 1) - lp); d[i] = lp * Math.exp(-5.5 * t) * Math.min(1, i / 90); e += d[i] * d[i]; }
    const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= g; }
  return b;
}
const node = (ctx, make, set = {}) => { const x = ctx[make](); for (const [k, v] of Object.entries(set)) if (x[k]?.setValueAtTime) x[k].value = v; else x[k] = v; return x; };

/** Music bus (also built on an OfflineAudioContext by tools/v2_audio_fx/measure_mix.mjs). -> { input, setTempo } */
export function buildMusicBus(ctx, out) {
  const input = ctx.createGain(), low = node(ctx, 'createBiquadFilter', { type: 'lowshelf', frequency: 130, gain: 1.6 }), high = node(ctx, 'createBiquadFilter', { type: 'highshelf', frequency: 6500, gain: -2.2 }); // rounds the hard digital edge off the pulse leads
  const comp = node(ctx, 'createDynamicsCompressor', { threshold: -19, knee: 12, ratio: 2, attack: 0.018, release: 0.22 }), trim = node(ctx, 'createGain', { gain: 0.65 });
  input.connect(low).connect(high).connect(comp); comp.connect(trim).connect(out);
  // chorus: two slow opposite-phase delays, hard left / right (the approved loops are nearly mono)
  for (const [i, t] of [0.013, 0.019].entries()) {
    const d = node(ctx, 'createDelay', { delayTime: t }), g = node(ctx, 'createGain', { gain: 0.2 }), p = node(ctx, 'createStereoPanner', { pan: i ? 0.85 : -0.85 }), hp = node(ctx, 'createBiquadFilter', { type: 'highpass', frequency: 320 });
    const o = node(ctx, 'createOscillator', { frequency: i ? 0.31 : 0.43 }), od = node(ctx, 'createGain', { gain: i ? -0.0021 : 0.0021 });
    o.connect(od).connect(d.delayTime); o.start(); high.connect(hp).connect(d).connect(g).connect(p).connect(comp);
  }
  // echo: dotted-eighth, dark, one-sided so it never blurs the tune
  const e = node(ctx, 'createDelay', { delayTime: 0.45 }), fb = node(ctx, 'createGain', { gain: 0.26 }), lp = node(ctx, 'createBiquadFilter', { type: 'lowpass', frequency: 2300 }), ehp = node(ctx, 'createBiquadFilter', { type: 'highpass', frequency: 420 }), send = node(ctx, 'createGain', { gain: 0.12 }), ep = node(ctx, 'createStereoPanner', { pan: 0.4 });
  high.connect(send).connect(ehp).connect(e); e.connect(lp).connect(ep).connect(comp); lp.connect(fb).connect(e);
  return { input, setTempo: (bpm) => { try { e.delayTime.setTargetAtTime(Math.min(0.95, 45 / bpm), ctx.currentTime, 0.3); } catch { /* offline */ } } };
}

const CURVE_IN = Float32Array.from({ length: 33 }, (_, i) => Math.sin(i / 32 * Math.PI / 2)), CURVE_OUT = Float32Array.from({ length: 33 }, (_, i) => 1 - Math.cos(i / 32 * Math.PI / 2));

/** One playing piece of music. Same small interface as a howler Howl (play / volume / fade / unload), so audio.js treats both alike. */
class Loop {
  constructor(eng, src) { this.eng = eng; this.src = src; this.ctx = eng.ctx; this.v = 0; this.f = null; this.live = false; this.dead = false; this.nodes = []; this.stems = {};
    this.out = node(this.ctx, 'createGain', { gain: 0 }); this.tone = node(this.ctx, 'createBiquadFilter', { type: 'lowpass', frequency: src.night ? 3000 : 18000, Q: 0.4 });
    this.tone.connect(this.out).connect(eng.music.input); this.night = !!src.night; }
  get key() { return this.src.loop || this.src.song; }
  async play() {
    const e = this.eng, S = this.src;
    try {
      const lead = S.loop ? { main: await e.loopFile(S.loop) } : await e.stems({ kind: 'song', id: S.song, rate: STEM_RATE });
      if (this.dead || !lead?.main) return;
      e.music.setTempo((BACKING[S.loop] || SONGS[S.song])?.bpm || 100);
      this.dur = lead.main.duration; this.t0 = this.ctx.currentTime + 0.03; this.live = true;
      for (const [k, b] of Object.entries(lead)) this._add(k, b);
      if (this.f) { const f = this.f; this.f = null; this.fade(f.from, f.to, f.ms); } else this.out.gain.value = this.v;
      if (S.loop) { const more = await e.stems({ kind: 'backing', id: S.loop, rate: STEM_RATE, seconds: this.dur }); if (!this.dead && more) for (const [k, b] of Object.entries(more)) this._add(k, b); }
    } catch (err) { e.fail = 'music: ' + (err?.message || err); console.warn('v2 music:', err?.message || err); }
  }
  _gain(k) { return k === 'tension' ? this.eng.tension : k === 'boss' ? this.eng.boss : k === 'perc' ? (this.night ? 0 : 1) : k === 'pad' ? (this.night ? 1.6 : 1) : 1; }
  _add(k, buffer) { // every stem starts on the same clock, so late stems drop in exactly on the beat
    const s = node(this.ctx, 'createBufferSource', { buffer, loop: true }), g = node(this.ctx, 'createGain', { gain: 0 }); s.loopEnd = this.dur;
    const at = Math.max(this.t0, this.ctx.currentTime + 0.02); s.connect(g).connect(this.tone); s.start(at, (at - this.t0) % this.dur);
    g.gain.setTargetAtTime(this._gain(k), at, k === 'main' ? 0.001 : 0.5); this.nodes.push(s); this.stems[k] = g;
  }
  refresh(t = 0.6) { for (const [k, g] of Object.entries(this.stems)) if (k !== 'main') g.gain.setTargetAtTime(this._gain(k), this.ctx.currentTime, t); }
  setNight(n) { if (this.night === !!n) return; this.night = !!n; this.tone.frequency.setTargetAtTime(n ? 3000 : 18000, this.ctx.currentTime, 1.4); this.refresh(1.4); }
  _now() { const f = this.f; if (!f || !this.live) return this.v; const k = Math.min(1, (this.ctx.currentTime - f.t) / (f.ms / 1000)); return f.from + (f.to - f.from) * (f.to > f.from ? Math.sin(k * Math.PI / 2) : 1 - Math.cos(k * Math.PI / 2)); }
  volume(v) { if (v === undefined) return this.v; this.v = v; this.f = null; const g = this.out.gain, t = this.ctx.currentTime; g.cancelScheduledValues(0); g.setTargetAtTime(this.live ? v : 0, t, 0.02); return this; }
  fade(from, to, ms) { // equal-power, always from where the sound really is (no jump when a fade is interrupted)
    this.v = to; if (!this.live) { this.f = { from, to, ms }; return this; }
    const a = this._now(), g = this.out.gain, t = this.ctx.currentTime, start = this.f || this.t0 < t ? a : from, c = to > start ? CURVE_IN : CURVE_OUT, s = Math.max(0.02, ms / 1000);
    this.f = { from: start, to, ms, t }; g.cancelScheduledValues(0); g.setValueAtTime(start, t); try { g.setValueCurveAtTime(c.map((k) => start + (to - start) * k), t + 0.001, s); } catch { g.linearRampToValueAtTime(to, t + s); } return this;
  }
  unload() { this.dead = true; for (const n of this.nodes) try { n.stop(); n.disconnect(); } catch { /* not started */ } this.out.disconnect(); this.tone.disconnect(); }
}

export class V2Engine {
  /** o: { ctx, master (howler master gain), srcOf(path) -> [urls], settings } */
  constructor({ ctx, master, srcOf, settings }) {
    this.ctx = ctx; this.srcOf = srcOf; this.settings = settings; this.cues = new Map(); this.voices = []; this.last = {}; this.tension = 0; this.boss = 0; this.beds = {}; this.jobs = new Map(); this.jobN = 0; this.stemCache = new Map(); this.fail = null; this.played = {};
    this.limiter = node(ctx, 'createDynamicsCompressor', { threshold: -4, knee: 3, ratio: 16, attack: 0.002, release: 0.12 }); this.limTrim = node(ctx, 'createGain', { gain: 0.77 }); // trim undoes the node's built-in make-up gain
    try { master.disconnect(); master.connect(this.limiter).connect(this.limTrim).connect(ctx.destination); } catch { master.connect(ctx.destination); }
    this.music = buildMusicBus(ctx, master);
    this.sfx = node(ctx, 'createGain', { gain: settings.sfx }); this.sfx.connect(master);
    this.amb = node(ctx, 'createGain', { gain: 0 }); this.amb.connect(master);
    this.send = node(ctx, 'createGain', { gain: 1 }); this.verb = ctx.createConvolver(); this.verb.normalize = false; this.wet = node(ctx, 'createGain', { gain: 0 }); this.send.connect(this.verb).connect(this.wet).connect(this.sfx); this.setSpace('outdoor');
    this.applyVolumes();
    try { this.worker = new Worker(new URL('./worker.js?v=v0.2.115-alpha', import.meta.url), { type: 'module' }); this.worker.onmessage = ({ data }) => { const j = this.jobs.get(data.n); this.jobs.delete(data.n); if (data.error) console.warn('v2 audio render:', data.error); j?.(data.stems); };
      this.worker.onerror = (e) => { e.preventDefault?.(); this.worker = null; for (const [n, r] of this.jobs) { this.jobs.delete(n); r(undefined); } }; } catch { this.worker = null; }
    this._loadCry(); // 4 KB: ready before the first battle, so the first creature is never silent
    for (const id of [...PREWARM, ...Object.keys(CUES).filter((k) => !PREWARM.includes(k))]) for (let v = 0; v < CUES[id].n; v++) this._warm(id, v);
  }
  applyVolumes() { const s = this.settings, t = this.ctx.currentTime; this.sfx.gain.setTargetAtTime(s.sfx, t, 0.02); this.amb.gain.setTargetAtTime(s.sfx * (s.ambience ?? 0.7) * 1.8, t, 0.05); }

  // ---- rendering ----
  _job(job) { if (!this.worker) return new Promise((r) => setTimeout(() => r(renderJob(job)), 0));
    return new Promise((res) => { const n = ++this.jobN; this.jobs.set(n, (stems) => (stems === undefined ? res(renderJob(job)) : res(stems))); this.worker.postMessage({ n, job }); }); }
  _buf(o, rate) { const b = this.ctx.createBuffer(2, o.L.length, rate); b.copyToChannel(o.L, 0); b.copyToChannel(o.R, 1); return b; }
  async _warm(id, v) { const k = id + v; if (this.cues.has(k) || !this.worker) return; const o = await this._job({ kind: 'cue', id, v, rate: RATE }); if (o && !this.cues.has(k)) this.cues.set(k, this._buf(o.main, RATE)); }
  _cue(id, v) { const k = id + v; if (!this.cues.has(k)) this.cues.set(k, this._buf(renderJob({ kind: 'cue', id, v, rate: RATE }).main, RATE)); return this.cues.get(k); }
  _cached(key, make) { // keeps the last few pieces decoded, so walking in and out of a house never re-renders
    if (!this.stemCache.has(key)) { const p = make().catch((e) => { this.stemCache.delete(key); throw e; }); this.stemCache.set(key, p); if (this.stemCache.size > 9) this.stemCache.delete(this.stemCache.keys().next().value); }
    else { const p = this.stemCache.get(key); this.stemCache.delete(key); this.stemCache.set(key, p); }
    return this.stemCache.get(key);
  }
  stems(job) { return this._cached(`${job.kind}:${job.id}`, async () => { const o = await this._job(job); return o && Object.fromEntries(Object.entries(o).map(([k, s]) => [k, this._buf(s, job.rate)])); }); }
  loopFile(name) { return this._cached('file:' + name, async () => { let err; for (const u of this.srcOf('music/kil_draft_' + name)) try { const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); return await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { err = e; } throw err; }); }

  // ---- music ----
  loop(src) { return new Loop(this, src); }
  /** Low-HP layer of the battle loop, 0..1. */
  setTension(v, loop) { this.tension = Math.max(0, Math.min(1, v)); loop?.refresh?.(0.4); }
  /** Masters' layer of the battle loop, 0 or 1. */
  setBoss(v, loop) { this.boss = v ? 1 : 0; loop?.refresh?.(0.4); }

  // ---- effects ----
  /** o: { gain, rate, pan, delay (s), v (variant), jitter }. -> true when a voice started. */
  play(id, o = {}) {
    const c = CUES[id], ctx = this.ctx; if (!c || !(this.settings.sfx > 0)) return false;
    const cat = CATS[c.cat], now = ctx.currentTime, at = now + Math.max(0, o.delay || 0), L = this.last[id];
    this.voices = this.voices.filter((x) => x.end > now);
    if (L && Math.abs(at - L.at) * 1000 < cat.min) return true; // same sound twice in one moment = one sound
    const same = this.voices.filter((x) => x.id === id); if (same.length >= cat.max) { const s = same[0]; s.g.gain.setTargetAtTime(0, now, 0.012); s.end = 0; }
    if (this.voices.length >= MAX_VOICES) { const i = this.voices.findIndex((x) => ['step', 'amb'].includes(CUES[x.id]?.cat)); if (i < 0 || c.cat === 'step' || c.cat === 'amb') return true; /* full: skip it (false would play the V1 sound on top) */ const [s] = this.voices.splice(i, 1); s.g.gain.setTargetAtTime(0, now, 0.012); } // a hit is worth more than a footstep
    let v = o.v ?? 0; if (o.v == null && c.n > 1) { v = Math.floor(Math.random() * (c.n - 1)); if (L && v >= L.v) v++; v %= c.n; } // never the same variant twice running
    const s = node(ctx, 'createBufferSource', { buffer: this._cue(id, v) }), g = node(ctx, 'createGain', { gain: (o.gain ?? 1) * (c.cat === 'step' ? 0.88 + Math.random() * 0.24 : 1) }), p = node(ctx, 'createStereoPanner', { pan: Math.max(-1, Math.min(1, o.pan || 0)) });
    s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * (o.jitter ?? cat.jitter));
    s.connect(g).connect(p); p.connect(c.cat === 'amb' ? this.amb : this.sfx); if (c.cat !== 'ui' && c.cat !== 'amb') p.connect(this.send);
    s.start(at); s.onended = () => { p.disconnect(); g.disconnect(); };
    this.voices.push({ id, g, end: at + s.buffer.duration / s.playbackRate.value }); this.last[id] = { at, v }; this.played[id] = (this.played[id] || 0) + 1;
    return true;
  }
  /** Fade out every voice of a cue (a skipped ride takes its sound with it). */
  stop(id, s = 0.06) { const t = this.ctx.currentTime; for (const x of this.voices) if (x.id === id && x.end > t) { x.g.gain.setTargetAtTime(0, t, s); x.end = t; } }
  _loadCry() {
    this._cry ||= (async () => { let err; for (const u of this.srcOf('sfx/kilu_cry')) try { const r = await fetch(u); if (!r.ok) throw new Error(r.status + ' ' + u); const b = await this.ctx.decodeAudioData(await r.arrayBuffer()), d = b.getChannelData(0); return { b, k: db(-22) / Math.max(1e-4, burstRms(d, d, b.sampleRate)) }; } catch (e) { err = e; } throw err; })().catch((e) => { this._cry = null; console.warn('v2 cry:', e?.message || e); }); return this._cry;
  }
  /** A creature cry: chirps of the shared recording as laid out by cry.js. o: { gain, pan, delay }. -> true when it sounds (or will). */
  cry(plan, o = {}) {
    if (!(this.settings.sfx > 0) || !plan?.notes?.length) return false; const ctx = this.ctx, asked = ctx.currentTime;
    this._loadCry();
    this._cry.then((c) => {
      const now = ctx.currentTime; if (!c || now - asked > 0.6) return; // first load was slow: a late cry is worse than none
      this.voices = this.voices.filter((x) => x.end > now); if (this.voices.length >= MAX_VOICES || this.voices.filter((x) => x.id === 'kilu_cry').length >= 3) return;
      const t0 = Math.max(now + 0.005, asked + (o.delay || 0)), g = node(ctx, 'createGain', { gain: c.k * (o.gain ?? 1) }), f = node(ctx, 'createBiquadFilter', { type: 'lowpass', frequency: plan.lp || 6500, Q: 0.5 }), p = node(ctx, 'createStereoPanner', { pan: Math.max(-1, Math.min(1, o.pan || 0)) });
      f.connect(g).connect(p); p.connect(this.sfx); p.connect(this.send); let last;
      for (const n of plan.notes) { const s = node(ctx, 'createBufferSource', { buffer: c.b }), e = node(ctx, 'createGain', { gain: 0 }), at = t0 + n.at, len = n.dur / n.rate; s.playbackRate.value = n.rate; s.connect(e).connect(f);
        e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(1, at + 0.006); e.gain.setValueAtTime(1, at + len - 0.012); e.gain.linearRampToValueAtTime(0, at + len); s.start(at, n.off, n.dur); last = s; }
      last.onended = () => { p.disconnect(); g.disconnect(); f.disconnect(); };
      this.voices.push({ id: 'kilu_cry', g, end: t0 + plan.len }); this.played.kilu_cry = (this.played.kilu_cry || 0) + 1;
    }); return true;
  }
  setSpace(name) { const S = SPACES[name]; if (!S || this.space === name) return; this.space = name; this._ir ||= {}; this.verb.buffer = this._ir[name] ||= impulse(this.ctx, S); this.wet.gain.setTargetAtTime(S.wet, this.ctx.currentTime, 0.05); }

  // ---- ambience ----
  setBeds(mix = {}) {
    const t = this.ctx.currentTime;
    for (const id of new Set([...Object.keys(mix), ...Object.keys(this.beds)])) {
      const want = mix[id] || 0; let b = this.beds[id];
      if (!b) { if (!want) continue; b = this.beds[id] = { g: node(this.ctx, 'createGain', { gain: 0 }), want: 0, s: null }; b.g.connect(this.amb); }
      if (b.want !== want) { b.want = want; b.g.gain.setTargetAtTime(want, t, 0.9); clearTimeout(b.stop); if (!want) b.stop = setTimeout(() => { try { b.s?.stop(); } catch { /* */ } b.g.disconnect(); delete this.beds[id]; }, 6000); }
      if (want && !b.s && !b.loading) { b.loading = true; this.stems({ kind: 'bed', id, rate: STEM_RATE }).then((o) => { b.loading = false; if (!o || this.beds[id] !== b) return; b.s = node(this.ctx, 'createBufferSource', { buffer: o.main, loop: true }); b.s.connect(b.g); b.s.start(0, Math.random() * o.main.duration); }).catch(() => { b.loading = false; }); }
    }
  }
  state() { return { rate: this.ctx.sampleRate, cues: this.cues.size, voices: this.voices.length, space: this.space, beds: Object.fromEntries(Object.entries(this.beds).map(([k, b]) => [k, b.want])), tension: this.tension, boss: this.boss, worker: !!this.worker, fail: this.fail, played: { ...this.played } }; }
}
