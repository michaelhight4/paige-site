// Contact sheet: every element's hit at three moments on a light, a mid and a dark backdrop -> shots/v2_audio_fx/elements_sheet.png
// Run: node tools/v2_audio_fx/sheet.mjs
import { fileURLToPath } from 'node:url'; import { serve, launch } from './browser.mjs';
const sv = await serve(), br = await launch();
try { const p = await br.page(1560, 1240); await p.goto(sv.url + '/robots.txt'); await p.until('location.protocol==="http:"');
  await p.evaluate(async (base) => { const q = '?v=v0.2.115-alpha', { Particles, BITMAPS } = await import(base + 'v2_particles.js' + q), { ELEMENT_FX, COMMON_FX } = await import(base + 'v2_elements.js' + q);
    const W = 128, H = 100, Z = 2, cv = document.createElement('canvas'); cv.width = 1560; cv.height = 1240; document.body.replaceChildren(cv); document.body.style.margin = 0; const g = cv.getContext('2d'); g.font = 'bold 14px sans-serif';
    const all = [...Object.entries(ELEMENT_FX).map(([k, f]) => [k, [...f.hit, ...COMMON_FX.sparks]])], BG = ['#a8d4f4', '#6f9440', '#2c2838'];
    all.forEach(([k, layers], n) => { const X = (n % 4) * 390, Y = Math.floor(n / 4) * 206; [0.07, 0.18, 0.34].forEach((t, i) => { const c = document.createElement('canvas'); c.width = W * Z; c.height = H * Z; const d = c.getContext('2d'); d.fillStyle = BG[i]; d.fillRect(0, 0, c.width, c.height); d.fillStyle = i === 2 ? '#1c1a24' : '#8a8494'; d.beginPath(); d.ellipse(W, H, 44, 60, 0, 0, 7); d.fill();
      const P = new Particles({ seed: 21 }); for (const l of layers) P.emit(W / 2, H / 2, BITMAPS[l.shape] ? { ...l, outline: true } : l, { scale: 1.3 }); for (let s = 0; s < t; s += 1 / 60) P.step(1 / 60); P.draw(d, { z: Z, w: W, h: H }); g.drawImage(c, 64, 0, 128, 200, X + i * 128, Y, 128, 200); });
      g.fillStyle = '#fff'; g.fillRect(X, Y, 62, 18); g.fillStyle = '#111'; g.fillText(k, X + 4, Y + 14); }); }, sv.url + '/kilumen-v2/src/fx/');
  await p.shot(fileURLToPath(new URL('../../shots/v2_audio_fx/elements_sheet.png', import.meta.url))); console.log('errors', p.errors); } finally { await br.close(); sv.close(); }
