// Kilumen V2 battle transition (lane 2): a wave of growing pixel diamonds covers the world, the battle opens under it, the wave
// recedes. Original, no white flash. Reduced motion: a plain short fade. A failsafe always removes it.
const COL = { wild: ['#1a1226', '#3e8a3a'], trainer: ['#1a1226', '#c0483a'], master: ['#1a1226', '#d89a30'], exit: ['#1a1226', '#3e5c96'] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Diamond radius 0..1.05 (in cells) for a cell at 0..1 along the wave, at overall progress k 0..1. */
export function wipeAmount(pos, k, soft = 0.35) { return Math.max(0, Math.min(1.05, ((k * (1 + soft) - pos) / soft) * 1.05)); }

export class Wipe {
  constructor(doc = document) { this.doc = doc; this.el = null; this.job = 0; }
  get active() { return !!this.el; }
  _mount(kind) {
    this.remove(); const c = this.doc.createElement('canvas'); c.className = 'v2-wipe'; c.setAttribute('aria-hidden', 'true'); c.dataset.kind = kind;
    c.width = 160; c.height = Math.max(60, Math.round((160 * innerHeight) / Math.max(1, innerWidth)));
    c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;image-rendering:pixelated;pointer-events:none;z-index:9000';
    this.doc.body.appendChild(c); this.el = c; this.kind = kind; clearTimeout(this._safe); this._safe = setTimeout(() => this.remove(), 5000); return c;
  }
  remove() { clearTimeout(this._safe); this.job++; this.el?.remove(); this.el = null; }
  _paint(k, out) {
    const c = this.el; if (!c) return; const g = c.getContext('2d'), [ink, edge] = COL[this.kind] || COL.wild, S = 10, W = c.width, H = c.height, nx = Math.ceil(W / S) + 1, ny = Math.ceil(H / S) + 1;
    g.clearRect(0, 0, W, H);
    for (const [col, lag] of [[edge, 0], [ink, 0.1]]) { g.fillStyle = col;
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let pos = this.kind === 'master' ? 1 - Math.abs((2 * x) / nx - 1) : (x / nx + y / ny) / 2; /* a Master's doors close from both sides */ if (out) pos = 1 - pos;
        const a = wipeAmount(pos, Math.max(0, k - (k >= 1 ? 0 : lag))) * S; if (a < 0.5) continue;
        const cx = x * S, cy = y * S; for (let j = -Math.floor(a); j <= a; j++) { const w = Math.floor(a) - Math.abs(j); g.fillRect(cx - w, cy + j, w * 2 + 1, 1); } } }
    if (k >= 1) { g.fillStyle = ink; g.fillRect(0, 0, W, H); }
  }
  async _run(ms, from, to, out, reduced) {
    const job = ++this.job, t0 = performance.now(), el = this.el;
    if (reduced) { this._paint(1); el.style.transition = `opacity ${ms}ms linear`; el.style.opacity = String(from); void el.offsetWidth; el.style.opacity = String(to); await wait(ms); return; }
    for (;;) { const q = Math.min(1, (performance.now() - t0) / ms); if (this.job !== job || this.el !== el) return; this._paint(from + (to - from) * q, out); if (q >= 1) return; await Promise.race([new Promise((r) => requestAnimationFrame(r)), wait(60)]); }
  }
  async cover(kind = 'wild', { ms = 340, reduced = false } = {}) { this._mount(kind); await this._run(reduced ? 160 : ms, 0, 1, false, reduced); }
  async reveal({ ms = 360, reduced = false } = {}) { const el = this.el; if (!el) return; await this._run(reduced ? 160 : ms, 1, 0, true, reduced); if (this.el === el) this.remove(); }
}
