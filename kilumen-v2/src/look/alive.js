// Kilumen V2 look: small movements on furniture pictures: hearth flames with a breathing glow on the floor, a playing TV, bubbles in a tank.
// Everything moves in whole pixels at a low frame rate, like the rest of the pixel art. ms = 0 (reduced motion) gives one still frame.
const FIRE = /^i?_?fireplace$/, TV = /^(tv|i_tv_flat)$/, TANK = /^i_specimen_tank$/;
export const isAlive = (n = '') => FIRE.test(n) || TV.test(n) || TANK.test(n);
const wob = (i, t) => Math.sin(t * 1.7 + i * 2.1) * 0.6 + Math.sin(t * 3.1 + i * 4.7) * 0.4; // -1..1
/** Flame tongues of one frame (pure): [x, height, lean, colour], back to front, inside the 60 px wide fire box. */
export function flames(ms) {
  const t = Math.floor(ms / 110) * 0.55;
  return [[48, 26, '#c4502e'], [64, 38, '#c4502e'], [80, 28, '#c4502e'], [53, 19, '#ec8a34'], [66, 28, '#ec8a34'], [77, 18, '#ec8a34'], [64, 15, '#fcd878']].map(([x, h, c], i) => [x, Math.round(h * (1 + 0.2 * wob(i, t))), Math.round(3 * wob(i + 3, t)), c]);
}
export function drawAlive(ctx, b, X, Y, ms) {
  const n = b.o.name, H = b.h;
  if (FIRE.test(n)) {
    ctx.fillStyle = 'rgb(38,26,44)'; ctx.fillRect(X + 37, Y + H - 50, 54, 41);
    for (const [x, h, lean, c] of flames(ms)) { ctx.fillStyle = c; for (let i = 0; i < h; i += 2) { const f = i / h, w = Math.max(1, Math.round(9 * (1 - f) * (f < 0.25 ? 0.8 + f * 0.8 : 1))); ctx.fillRect(X + x - w + Math.round(lean * f * f), Y + H - 9 - i - 2, w * 2, 2); } }
    const k = 1 + 0.08 * wob(1, Math.floor(ms / 160) * 0.5); // glow on the floor in front
    for (const [r, a] of [[78, 0.05], [58, 0.06], [38, 0.07]]) { ctx.fillStyle = `rgba(255,170,88,${a})`; ctx.beginPath(); ctx.ellipse(X + 64, Y + H + 16, r * k, r * 0.42 * k, 0, 0, 7); ctx.fill(); }
  } else if (TV.test(n)) {
    const f = Math.floor(ms / 420), hue = ['255,226,170', '150,214,255', '206,178,255', '170,236,190'][(f * 7 + (f >> 2)) % 4]; ctx.fillStyle = `rgba(${hue},0.2)`; ctx.fillRect(X + 12, Y + 5, 40, 34);
    ctx.fillStyle = 'rgba(44,52,96,0.3)'; ctx.fillRect(X + 12, Y + 29, 40, 10); ctx.fillStyle = `rgba(${hue},0.75)`; const q = 3 + (Math.floor(ms / 210) * 2) % 28; ctx.fillRect(X + 12 + q - 1, Y + 21, 6, 10); ctx.fillRect(X + 12 + q, Y + 17, 4, 4); // a little figure walks across
  } else if (TANK.test(n)) {
    ctx.fillStyle = 'rgba(226,250,244,0.75)'; for (let i = 0; i < 5; i++) { const p = ((ms / 3200 + i * 0.23) % 1); ctx.fillRect(X + 14 + ((i * 17) % 36) + Math.round(Math.sin(p * 9 + i)), Y + 72 - Math.round(p * 48), 2, 2); }
  }
}
