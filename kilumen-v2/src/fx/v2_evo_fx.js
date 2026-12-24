// Kilumen V2 evolution FX (lane 2): sound + pixel particles for each stage of the evolution player (src/ui/fx_art.js evolveFx),
// in the colours of the new form's element. The player calls stage(name, frame, info); it owns the timing, this only decorates it.
// No flashes, no silhouettes: motes gather, circle, ride the reveal front outward, then burst once.
import { BITMAPS, Particles } from './v2_particles.js?v=v0.2.115-alpha';
import { fxFor } from './v2_elements.js?v=v0.2.115-alpha';
import { fxPrefs } from './v2_settings.js?v=v0.2.115-alpha';

const SOFT = { shape: 'spark', drag: 0 }, semis = (n) => 2 ** (n / 12);
/** The element's own signature shape and colours (its first bitmap layer), so a water form throws drops and a grass form leaves. */
export function signature(el) { const L = fxFor(el).hit, l = L.find((x) => BITMAPS[x.shape] && x.shape !== 'star') || L.find((x) => BITMAPS[x.shape]) || L[0]; return { shape: BITMAPS[l.shape] ? l.shape : 'spark', pal: l.pal, spin: l.spin || 6 }; }

/** Pure: what one frame of one stage does. R = reveal radius in creature pixels, loop = which pulse of the hold this is. -> { layers, cues } */
export function evoStage(name, i, { el = 'normal', R = 40, loop = 0 } = {}) {
  const S = signature(el), pal = S.pal, layers = [], cues = [];
  switch (name) {
    case 'evo_veins_grow': layers.push({ ...SOFT, pal, n: 3 + Math.floor(i / 2), mode: 'in', r: [58, 84], life: [0.5, 0.8], delay: [0, 0.18], spin: 6 }); break;
    case 'evo_veins_hold':
      if (i === 0) cues.push(['evolve_pulse', { rate: semis(Math.min(7, loop * 2)), jitter: 0 }]);
      layers.push({ ...S, pal, n: 4, mode: 'orbit', r: [70, 44], turns: 0.45, flat: 0.45, y: 22, life: [0.7, 0.9], even: true }, { shape: 'px', pal, n: 5, sp: [24, 52], ang: [-100, -80], life: [0.6, 1], size: [1, 2], box: [92, 10], y: 50, delay: [0, 0.3] }); break;
    case 'evo_reveal_front':
      if (i === 0) cues.push(['evolve_reveal', {}]);
      layers.push({ ...SOFT, pal, n: 14, mode: 'orbit', r: [R, R + 14], turns: 0.04, life: [0.24, 0.4], even: true, spin: 8 }); break;
    case 'evo_ring_burst':
      if (i === 0) { cues.push(['evolve_done', {}]);
        layers.push({ ...S, pal, n: 18, sp: [90, 170], drag: 2.4, g: 40, life: [0.7, 1.1], size: 2, even: true }, { shape: 'star', pal: ['#8a5a18', '#ffc02c', '#fff4b0'], n: 12, sp: [60, 130], drag: 2, life: [0.6, 1], spin: 8, even: true, size: 2 }, { shape: 'ring', pal, n: 2, r: [10, 84], life: 0.7, size: 2, flat: 0.4, stagger: 0.12, y: 46 }); }
      else if (i < 4) layers.push({ ...SOFT, pal: ['#8a5a18', '#ffd84a', '#fffdf0'], n: 6, sp: [6, 18], ang: [70, 110], life: [0.6, 0.9], box: [110, 70], y: -20, spin: 5 }); break;
    case 'evo_cancel':
      if (i === 0) cues.push(['evolve_stop', {}]);
      if (i < 3) layers.push({ shape: 'px', pal, n: 9, sp: [6, 24], ang: [40, 140], g: 90, life: [0.6, 0.9], size: [1, 2], box: [80, 60] }); break;
    case 'evo_reduced_motion': if (i === 0) cues.push(['evolve_pulse', { jitter: 0 }]); break; // reduced motion: sound only
    default: break;
  }
  return { layers, cues };
}

export class V2EvoFx {
  constructor(ctx) { this.ctx = ctx; this.P = new Particles({ max: 500, seed: 33 }); this.cv = null; this.log = []; this.jingled = false; this.loop = 0; }
  /** The whole sequence: the area music steps back until end(). */
  begin() { this.jingled = false; this.loop = 0; this.log = []; this.P.clear(); try { this.ctx.audio?.()?.duck?.('v2_evo', 0.35, 400, 15000); } catch { /* audio off */ } }
  end() { try { this.ctx.audio?.()?.unduck?.('v2_evo', 900, true); } catch { /* audio off */ } }
  _mount(el, art) {
    if (this.cv?.isConnected && this.cv.parentElement === el) return; const c = this.cv = document.createElement('canvas'), r = art.getBoundingClientRect(), z = Math.max(2, Math.round(r.width / 128)); // one unit = one creature pixel
    this.z = z; c.width = Math.ceil(innerWidth / z); c.height = Math.ceil(innerHeight / z); c.className = 'v2-evo'; c.setAttribute('aria-hidden', 'true');
    c.style.cssText = `position:absolute;left:0;top:0;width:${c.width * z}px;height:${c.height * z}px;image-rendering:pixelated;pointer-events:none`;
    const msg = el.querySelector('.ax-evo-msg'); if (msg) { msg.style.position = 'relative'; msg.style.zIndex = '1'; } /* the text stays on top */ el.appendChild(c);
    this.x = (r.left + r.width / 2) / z; this.y = (r.top + r.height / 2) / z;
  }
  /** info: { el (overlay element), art (creature canvas), type (element of the new form), R } */
  stage(name, i, info = {}) {
    try {
      if (i === 0) { this.log.push(name); if (name === 'evo_veins_hold') this.loop++; }
      const pr = fxPrefs(this.ctx.scene?.()), { layers, cues } = evoStage(name, i, { el: info.type, R: info.R, loop: this.loop - 1 });
      for (const [id, o] of cues) if (id === 'evolve_done') { this.jingled = true; this.ctx.jingle(id); } else this.ctx.audio?.()?.sfx?.(id, o);
      if (pr.reduced || !layers.length || !info.el || !info.art) return;
      this._mount(info.el, info.art); for (const l of layers) this.P.emit(this.x, this.y, BITMAPS[l.shape] ? { ...l, outline: l.shape !== 'spark' } : l); this._loop();
    } catch (e) { console.warn('[v2 evo fx]', e?.message || e); }
  }
  _loop() {
    if (this._raf) return; let last = performance.now(); const g = this.cv.getContext('2d');
    const f = (now) => { this._raf = 0; if (!this.cv?.isConnected) { this.P.clear(); return; } const n = this.P.step(Math.min(0.05, Math.max(0, now - last) / 1000)); last = now; g.clearRect(0, 0, this.cv.width, this.cv.height); this.P.draw(g, { w: this.cv.width, h: this.cv.height }); if (n) this._raf = requestAnimationFrame(f); };
    this._raf = requestAnimationFrame(f);
  }
}
