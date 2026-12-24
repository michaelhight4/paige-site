// Kilumen V2 battle juice (lane 2): one overlay canvas per battle + the impact stack from the vault
// (wind-up -> 1-2 frame flash -> hit-stop -> recoil -> particles -> whole-pixel shake -> number -> sound).
// ui_sd.js calls on(beat, info) from its protocol playback; nothing here touches rules, layout or timers of the battle itself.
import { BITMAPS, Particles } from './v2_particles.js?v=v0.2.115-alpha';
import { fxFor, COMMON_FX } from './v2_elements.js?v=v0.2.115-alpha';
import { battleCues, hitFeel, CRY_ON, DUCK_FOR, panOf } from './v2_dispatch.js?v=v0.2.115-alpha';
import { fxPrefs } from './v2_settings.js?v=v0.2.115-alpha';
import { spriteGeom } from '../ui/hit_fx.js?v=v0.2.115-alpha';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const FLASH_GAP = 340; // ms: never more than 3 flashes a second, however fast a multi-hit lands
export const BATTLE_CSS = `
.v2-bfx { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; pointer-events: none; z-index: 2; }
.ui-battle.v2fx .b-bars { display: none; } /* the pixel wipe is the intro */
.ui-battle.v2fx .b-mon.hit { animation: v2-recoil 380ms cubic-bezier(.2,.8,.3,1) 1; }
@keyframes v2-recoil { 0% { transform: translateX(calc(var(--v2-dir, 1) * 12px)) scale(1.07, .92); } 35% { transform: translateX(calc(var(--v2-dir, 1) * 7px)) scale(.97, 1.03); } 70% { transform: translateX(calc(var(--v2-dir, 1) * -3px)); } 100% { transform: none; } }
.ui-battle.v2fx .b-ally .b-mon { --v2-dir: -1; }
.ui-battle.v2fx .b-mon.v2-flash { filter: brightness(1.8) saturate(.55) !important; }
.ui-battle.v2-stop .b-mon { animation-play-state: paused !important; }
.b-dmg.v2-num { z-index: 4; font-size: 2.1em; display: flex; animation: none; transform: translateX(-50%); font-variant-numeric: tabular-nums; }
.v2-num b { display: inline-block; font: inherit; animation: v2-digit 600ms calc(var(--i) * 28ms) both; }
@keyframes v2-digit { 0% { transform: translateY(6px) scale(.4); opacity: 0; } 18% { transform: translateY(-22px) scale(1.28); opacity: 1; } 34% { transform: translateY(-14px) scale(1); } 72% { transform: translateY(-16px) scale(1); opacity: 1; } 84% { transform: translateY(-18px) scale(1.16); opacity: 1; } 100% { transform: translateY(-30px) scale(.8); opacity: 0; } }
.v2-num.crit { font-size: 3.1em; color: #ffe27a; -webkit-text-stroke-color: #8a1f2a; } .v2-num.strong { font-size: 2.6em; color: #ffc27a; } .v2-num.weak { font-size: 1.7em; color: #c4cede; }
.v2-num.heal { color: #b8f090; -webkit-text-stroke-color: #18382c; } .v2-num.scorched { font-size: 1.8em; color: #ffb06a; }
.ui-battle.v2-still .v2-num b { animation: v2-digit-still 600ms both; } @keyframes v2-digit-still { 0%, 80% { opacity: 1; } 100% { opacity: 0; } }
`;

export class V2BattleFx {
  /** ctx: { audio(): audio api, scene(): scene } */
  constructor(ctx) { this.ctx = ctx; this.P = new Particles({ max: 1400, seed: 21 }); this.root = null; this.cv = null; this.log = []; this.low = false; this._stopUntil = 0; }

  prefs() { return fxPrefs(this.ctx.scene?.()); }
  cue(list) { const a = this.ctx.audio?.(); if (!a) return; for (const [id, o] of list) { a.sfx(id, o); if (DUCK_FOR[id]) this.duck(id, DUCK_FOR[id]); } }
  duck(id, ms) { const a = this.ctx.audio?.(); try { a?.duck?.('v2_' + id, 0.25, 120, ms + 1500); const T = (this._duckT ||= {}); clearTimeout(T[id]); T[id] = setTimeout(() => a?.unduck?.('v2_' + id, 600), ms); /* a second level-up holds the music down for its own full length */ } catch { /* audio off */ } }

  _ensure(root) {
    if (!root?.isConnected) return false;
    if (this.root === root && this.cv?.isConnected) return true;
    if (!document.getElementById('v2-battle-fx')) { const s = document.createElement('style'); s.id = 'v2-battle-fx'; s.textContent = BATTLE_CSS; document.head.appendChild(s); }
    this.root = root; this.P.clear(); this.low = false; root.classList.add('v2fx');
    const bg = root.querySelector('.bg'); if (bg?.style.backgroundImage) { root.style.background = `center / cover no-repeat ${bg.style.backgroundImage}`; } // same picture behind the backdrop: a shake never shows an empty edge
    this.cv = document.createElement('canvas'); this.cv.className = 'v2-bfx'; this.cv.setAttribute('aria-hidden', 'true'); root.appendChild(this.cv); this._size(); return true;
  }
  _size() { const w = this.root.clientWidth, h = this.root.clientHeight, z = Math.max(2, Math.round(h / 270)), W = Math.ceil(w / z), H = Math.ceil(h / z); this.z = z; if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; } this.cv.style.width = W * z + 'px'; this.cv.style.height = H * z + 'px'; }
  /** Centre of a creature in overlay pixels, plus how big its effects should be. */
  at(s) { const img = this.root.querySelector(`#${s}-mon`); if (!img) return null; const g = spriteGeom(img, this.root), bh = (g.body.y1 - g.body.y0) * g.h; return { img, x: g.cx / this.z, y: g.cy / this.z, top: g.top + g.body.y0 * g.h, cx: g.cx, scale: Math.max(0.8, Math.min(2, bh / this.z / 48)) }; }
  emit(s, layers, { mult = 1, at = null } = {}) {
    const p = at ? { x: at.x / this.z, y: at.y / this.z, scale: 1.2 } : this.at(s); if (!p) return 0; const d = this.prefs().density; let n = 0; this._size();
    for (const l of layers) n += this.P.emit(p.x, p.y, BITMAPS[l.shape] ? { ...l, outline: true } : l, { mult: mult * d, scale: p.scale, dir: s === 'p1' ? -1 : 1 });
    this._loop(); return n;
  }
  _loop() {
    if (this._raf) return; let last = performance.now(); const g = this.cv.getContext('2d');
    const f = (now) => { this._raf = 0; if (!this.cv?.isConnected) { this.P.clear(); return; } const dt = Math.min(0.05, (now - last) / 1000); last = now; const n = this.P.step(dt); g.clearRect(0, 0, this.cv.width, this.cv.height); this.P.draw(g, { w: this.cv.width, h: this.cv.height }); if (n) this._raf = requestAnimationFrame(f); };
    this._raf = requestAnimationFrame(f);
  }
  /** Whole-pixel shake of the scene only (backdrop + creatures): cards, text and menus stay readable. */
  shake({ px, ms }) {
    if (!px || !this.root) return; const els = [...this.root.querySelectorAll('.bg, .b-foe, .b-ally')], t0 = performance.now(), job = (this._shakeJob = (this._shakeJob || 0) + 1);
    const DIR = [[1, 0], [-1, 1], [0, -1], [1, 1], [-1, 0], [0, 1]];
    const f = () => { if (this._shakeJob !== job) return; const k = (performance.now() - t0) / ms; if (k >= 1) { for (const e of els) e.style.translate = ''; return; }
      const a = Math.max(1, Math.round(px * (1 - k))), d = DIR[Math.floor((performance.now() - t0) / 33) % DIR.length]; for (const e of els) e.style.translate = `${d[0] * a}px ${d[1] * a}px`; requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
  /** Freeze both creatures and every particle; refreshes instead of stacking, never above 0.25 s. */
  async stop(ms) {
    if (!(ms > 0)) return; const root = this.root, until = performance.now() + Math.min(250, ms); this._stopUntil = Math.max(this._stopUntil, until); this.P.freeze(ms / 1000); root.classList.add('v2-stop'); await wait(ms);
    if (performance.now() >= this._stopUntil - 4) root.classList.remove('v2-stop');
  }
  flash(s) { const img = this.root.querySelector(`#${s}-mon`); if (!img || !this.prefs().flash) return; const t = performance.now(); if (t - (this._flashAt ?? -1e9) < FLASH_GAP) return; this._flashAt = t; img.classList.add('v2-flash'); setTimeout(() => img.classList.remove('v2-flash'), 34); }
  number(s, n, kind = '') {
    const p = this.at(s); if (!p) return null; const e = document.createElement('div'), txt = (kind === 'heal' ? '+' : '-') + Math.abs(n); e.className = `b-dmg v2-num ${kind}`; e.setAttribute('aria-hidden', 'true');
    e.innerHTML = [...txt].map((c, i) => `<b style="--i:${i}">${c}</b>`).join(''); e.style.left = `${Math.round(p.cx)}px`; e.style.top = `${Math.round(Math.max(44, p.top - 14))}px`; // over the head, never on the face
    this.root.appendChild(e); setTimeout(() => e.remove(), 640 + txt.length * 28); return e;
  }

  /** A battle beat. Returns a promise only for 'hit' (the hit-stop). Never throws into the battle. */
  on(name, o = {}) {
    try {
      this.log.push(name); if (this.log.length > 80) this.log.shift();
      if (o.root && !this._ensure(o.root)) return undefined;
      if (name === 'hp') return this.hp(o);
      this.cue(battleCues(name, o)); if (o.sp && CRY_ON[name]) { const c = CRY_ON[name]; this.ctx.cry?.(o.sp, { ...c, pan: panOf(o.s) }); }
      if (!this.root?.isConnected) return undefined;
      this.root.classList.toggle('v2-still', this.prefs().reduced);
      const C = COMMON_FX, s = o.s;
      switch (name) {
        case 'sendout': this.emit(s, C.sendout); setTimeout(() => { if (this.root?.isConnected) this.emit(s, C.land); }, 330); break;
        case 'recall': this.emit(s, C.absorb); break;
        case 'cast': this.emit(s, fxFor(o.el).cast); break;
        case 'hit': return this.hit(o);
        case 'hurt': if (o.lost > 0) this.number(s, o.lost, o.status === 'scorched' ? 'scorched' : 'weak'); this.emit(s, o.status === 'scorched' ? C.scorched : C.weak); break;
        case 'miss': case 'fail': case 'immune': this.emit(s, C.miss); break;
        case 'status': this.emit(s, o.status === 'drowsy' ? C.drowsy : C.scorched); break;
        case 'cant': this.emit(s, C.drowsy); break;
        case 'cure': this.emit(s, C.cure); break;
        case 'boost': this.emit(s, o.up ? C.up : C.down); break;
        case 'heal': this.emit(s, C.heal); if (o.n > 0) this.number(s, o.n, 'heal'); break;
        case 'item': this.emit(s, C.cure); break;
        case 'faint': this.emit(s, C.faint); break;
        case 'xp': this.emit(s, C.xp); break;
        case 'levelup': this.emit(s, C.levelup); break;
        case 'absorb': this.emit('p2', C.absorb); break;
        case 'caught': case 'breakout': { // the capture player sends these at the crystal, on the frame it happens; the battle's own later beat only counts when it did not
          const t = performance.now(), at = o.x == null ? null : { x: o.x, y: o.y }; if (!at && t - (this._capAt ?? -1e9) < 4000) break; if (at) this._capAt = t; this.emit('p2', C[name], { at }); break; }
        case 'reform': this.emit('p2', C.breakout); break;
        default: break;
      }
    } catch (e) { console.warn('[v2 battle fx]', e?.message || e); }
    return undefined;
  }
  async hit(o) {
    const pr = this.prefs(), f = hitFeel(o, pr), layers = [...fxFor(o.el).hit, ...(o.crit ? COMMON_FX.crit : o.eff < 0 ? COMMON_FX.weak : COMMON_FX.sparks)];
    this.flash(o.s); this.emit(o.s, layers, { mult: f.mult }); this.P.hold = 0; this.P.step(0.07); /* the burst opens first, so the hit-stop holds a full shape and not a dot */ if (o.lost > 0) this.number(o.s, o.lost, o.crit ? 'crit' : o.eff > 0 ? 'strong' : o.eff < 0 ? 'weak' : '');
    this.shake(f.shake); this.last = f; await this.stop(f.stop);
  }
  /** Your creature's HP changed: the driving battle layer rises as it gets low; one warning cue when it crosses 25%. */
  hp({ s, hp, max }) {
    if (s !== 'p1' || !max) return; const f = hp / max, low = f > 0 && f <= 0.25;
    this.ctx.audio?.()?.tension?.(f <= 0 ? 0 : f <= 0.25 ? 1 : f <= 0.4 ? 0.5 : 0); if (low && !this.low) this.cue(battleCues('lowhp', { s })); this.low = low;
  }
  state() { return { on: !!this.root?.isConnected, particles: this.P.count, z: this.z, last: this.last || null, log: this.log.slice(-20), prefs: this.prefs() }; }
}
