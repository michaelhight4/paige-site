// scene-2d.js — flat top-down Card Lounge table for players who want 2D.
// Same interface as scene-3d.js (LoungeScene), so main.js drives either view.
// Uses the exact same felt canvas (felt-textures.js), card faces, card backs and chips.
// Rules stay in rules-blackjack.js and economy.js; this file only draws.
import { FELT_W, FELT_H, TABLE_W, TABLE_D, seatSpots, drawBlackjackFelt, drawCardFace, drawCardBack, drawChip } from './felt-textures.js';

const CARD_W = 0.62, CARD_H = 0.87;
const CHIP_R = 0.19;

export class LoungeScene2D {
  constructor(container) {
    this.container = container;
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'lounge-canvas-2d';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.feltCanvas = document.createElement('canvas');
    this.backCanvas = document.createElement('canvas');
    this.faceCache = new Map();
    this.chipCache = new Map();
    this.cards = [];
    this.chips = [];
    this.glowMode = 'off';
    this.onSpotClick = null;
    this.time = 0;
    this.visible = true;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.canvas.addEventListener('pointerup', (e) => this.handlePointer(e));
    this.canvas.addEventListener('pointermove', (e) => this.handleHover(e));
    this.canvas.addEventListener('pointerleave', () => { if (this.onSpotHover) this.onSpotHover(null); });
    this.hoverSpot = null;
    this.onSpotHover = null;
    const loop = (t) => {
      requestAnimationFrame(loop);
      if (!this.visible) return;
      this.time = t / 1000;
      this.draw();
    };
    requestAnimationFrame(loop);
  }

  setVisible(v) {
    this.visible = v;
    this.canvas.style.display = v ? 'block' : 'none';
    if (v) { this.resize(); this.draw(); }
  }

  setFeltTheme(theme) { drawBlackjackFelt(this.feltCanvas, theme); this.draw(); }
  setCardBack(back) { drawCardBack(this.backCanvas, back); this.draw(); }
  async loadCharacters() { /* 2D view uses flat seat labels instead of 3D models */ }

  faceCanvas(c) {
    const id = c.rank + c.suit;
    if (!this.faceCache.has(id)) { const cv = document.createElement('canvas'); drawCardFace(cv, c); this.faceCache.set(id, cv); }
    return this.faceCache.get(id);
  }
  chipCanvas(v) {
    if (!this.chipCache.has(v)) { const cv = document.createElement('canvas'); drawChip(cv, v); this.chipCache.set(v, cv); }
    return this.chipCache.get(v);
  }

  clearCards() { this.cards = []; }
  clearChips() { this.chips = []; }
  addCard(c, x, z, level, rot = 0, faceDown = false) { this.cards.push({ c, x, z, level, rot, faceDown }); }
  addChipStack(amount, x, z) {
    if (!amount) return;
    const chips = [];
    let left = amount;
    for (const v of [1000, 500, 100]) while (left >= v && chips.length < 14) { chips.push(v); left -= v; }
    chips.reverse();
    this.chips.push({ amount, x, z, chips });
  }
  setGlow(mode) { this.glowMode = mode; }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    // Keep the whole table (rail included) inside the free area between the HUD edges.
    const portrait = w / h < 0.9;
    const narrow = w <= 820;
    const top = narrow ? 150 : 64;
    const bottom = narrow ? 176 : 150;
    const left = narrow ? 6 : 214;
    const right = narrow ? 6 : 16;
    const availW = Math.max(100, w - left - right);
    const availH = Math.max(100, h - top - bottom);
    const railPad = 0.62; // world units of rail outside the felt
    const tableW = TABLE_W + railPad * 2, tableD = TABLE_D + railPad * 2;
    this.scale = Math.min(availW / tableW, availH / tableD);
    this.ox = left + availW / 2;
    this.oy = top + availH / 2;
    this.portrait = portrait;
  }

  toScreen(x, z) { return { x: this.ox + x * this.scale, y: this.oy + z * this.scale }; }
  project(x, y, z) { return this.toScreen(x, z); }

  spotAt(e) {
    const rect = this.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left, py = e.clientY - rect.top;
    const spots = seatSpots(0);
    for (const key of ['main', 'triple', 'bust', 'lucky7']) {
      const s = spots[key];
      const p = this.toScreen(s.world.x, s.world.z);
      const r = s.worldR * 1.15 * this.scale;
      if (Math.hypot(px - p.x, py - p.y) <= r) return key;
    }
    return null;
  }

  handleHover(e) {
    if (!this.onSpotHover) return;
    this.hoverSpot = this.spotAt(e);
    this.onSpotHover(this.hoverSpot, e);
  }

  setHoverSpot(spot) { this.hoverSpot = spot || null; }

  handlePointer(e) {
    if (!this.onSpotClick) return;
    const rect = this.canvas.getBoundingClientRect();
    const px = e.clientX - rect.left, py = e.clientY - rect.top;
    const spots = seatSpots(0);
    for (const key of ['main', 'triple', 'bust', 'lucky7']) {
      const s = spots[key];
      const p = this.toScreen(s.world.x, s.world.z);
      const r = s.worldR * 1.15 * this.scale;
      if (Math.hypot(px - p.x, py - p.y) <= r) { this.onSpotClick(key); return; }
    }
  }

  draw() {
    const ctx = this.ctx;
    if (!this.w) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#120a0c';
    ctx.fillRect(0, 0, this.w, this.h);
    const sc = this.scale;

    // Wooden rail + padded rail, drawn as flat ellipses behind the felt.
    const rx = (TABLE_W / 2 + 0.55) * sc, rz = (TABLE_D / 2 + 0.55) * sc;
    ctx.fillStyle = '#2a140c';
    ctx.beginPath(); ctx.ellipse(this.ox, this.oy + 6, rx, rz, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a341c';
    ctx.beginPath(); ctx.ellipse(this.ox, this.oy, rx, rz, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a2010'; ctx.lineWidth = Math.max(2, 0.09 * sc);
    ctx.beginPath(); ctx.ellipse(this.ox, this.oy, (TABLE_W / 2 + 0.42) * sc, (TABLE_D / 2 + 0.42) * sc, 0, 0, Math.PI * 2); ctx.stroke();

    // Felt: same 3000x1800 texture, clipped to the table ellipse.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(this.ox, this.oy, (TABLE_W / 2) * sc, (TABLE_D / 2) * sc, 0, 0, Math.PI * 2);
    ctx.clip();
    if (this.feltCanvas.width) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.feltCanvas, this.ox - (TABLE_W / 2) * sc, this.oy - (TABLE_D / 2) * sc, TABLE_W * sc, TABLE_D * sc);
    }
    ctx.restore();

    this.drawGlows(ctx, sc);

    // Chips under cards? Chips sit on spots; cards are drawn after so hands stay readable.
    for (const st of this.chips) this.drawChipStack(ctx, st, sc);
    const sorted = [...this.cards].sort((a, b) => a.level - b.level);
    for (const card of sorted) this.drawCard(ctx, card, sc);
  }

  drawGlows(ctx, sc) {
    if (this.glowMode === 'off' && !this.hoverSpot) return;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
    const spots = seatSpots(0);
    for (const key of ['main', 'triple', 'bust', 'lucky7']) {
      let op = 0;
      if (this.glowMode === 'betting') op = key === 'main' ? 0.45 + 0.5 * pulse : 0.15 + 0.2 * pulse;
      else if (this.glowMode === 'main-done') op = key === 'main' ? 0.25 : 0.12 + 0.15 * pulse;
      if (this.hoverSpot === key) op = 0.95;
      if (op <= 0) continue;
      const s = spots[key];
      const p = this.toScreen(s.world.x, s.world.z);
      ctx.save();
      ctx.globalAlpha = op;
      ctx.strokeStyle = key === 'main' ? '#ffe27a' : '#8fe3ff';
      ctx.lineWidth = Math.max(3, s.worldR * 0.2 * sc);
      ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(p.x, p.y, s.worldR * 1.12 * sc, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawCard(ctx, card, sc) {
    const p = this.toScreen(card.x, card.z);
    const w = CARD_W * sc, h = CARD_H * sc;
    ctx.save();
    ctx.translate(p.x, p.y);
    // 3D rotation around Y: screen angle is the negative of rot (x right, z down).
    ctx.rotate(-card.rot);
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    const img = card.faceDown ? this.backCanvas : this.faceCanvas(card.c);
    if (img && img.width) ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  drawChipStack(ctx, st, sc) {
    const p = this.toScreen(st.x, st.z);
    const r = CHIP_R * sc;
    const n = st.chips.length;
    const step = Math.max(2, r * 0.22);
    st.chips.forEach((v, i) => {
      const cy = p.y - i * step;
      const img = this.chipCanvas(v);
      ctx.drawImage(img, p.x - r, cy - r, r * 2, r * 2);
    });
    const label = st.amount >= 1000 && st.amount % 1000 === 0 ? (st.amount / 1000) + 'K' : st.amount.toLocaleString();
    const topY = p.y - (n - 1) * step;
    ctx.font = 'bold ' + Math.max(10, Math.round(r * 0.78)) + 'px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(label, p.x, topY + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, p.x, topY + 1);
  }
}

export { seatSpots };
