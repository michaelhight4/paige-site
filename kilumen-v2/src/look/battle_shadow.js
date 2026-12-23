// Kilumen V2 look: creatures in battle stand on the ground. Same sun as the overworld (top left): the creature's own silhouette is laid
// on the floor to the lower right in cool blue, plus a tight dark contact shadow under the feet. Purely additive: no layout is read
// back and nothing in the HUD moves (src/battle/hud_layout.js keeps placing the creatures).
const CSS = `.ui-battle .v2-cast,.ui-battle .v2-touch,.ui-battle .v2-pad{position:absolute;pointer-events:none;z-index:0}
.ui-battle .v2-pad{image-rendering:pixelated}
.ui-battle .v2-cast{image-rendering:pixelated;opacity:.3;filter:brightness(0) invert(11%) sepia(60%) saturate(2200%) hue-rotate(215deg)}
.ui-battle .v2-touch{height:0;box-shadow:none;border-radius:50%;background:radial-gradient(closest-side,rgba(18,24,52,.62),rgba(18,24,52,.4) 55%,rgba(18,24,52,0))}
.ui-battle .b-foe>.b-mon,.ui-battle .b-ally>.b-mon{position:relative;z-index:1}
.ui-battle[data-biome="water"] .v2-cast,.ui-battle[data-biome="reef_surf"] .v2-cast{opacity:.16}`;
/** Backdrops painted without a spot to stand on get a slab of their own rock (art/world/overworld/v2/cliffs.png). */
const PADS = { cave: 'pad_cave', mountain: 'pad_mountain' }, ART = new URL('../../art/world/overworld/v2/', import.meta.url).href;
async function padArt(biome) {
  const [meta, img] = await Promise.all([fetch(ART + 'cliffs.json').then((r) => r.json()), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = ART + 'cliffs.png'; })]);
  const s = meta[PADS[biome]], c = document.createElement('canvas'); c.width = s.w; c.height = s.h; c.getContext('2d').drawImage(img, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h); return c;
}
export function attachBattleShadows(root) {
  const biome = root.dataset?.biome, art = PADS[biome] ? padArt(biome).catch(() => null) : null;
  if (!document.getElementById('v2-battle-shadow')) document.head.append(Object.assign(document.createElement('style'), { id: 'v2-battle-shadow', textContent: CSS }));
  for (const side of root.querySelectorAll('.b-foe,.b-ally')) {
    const mon = side.querySelector('.b-mon'); if (!mon) continue;
    const cast = Object.assign(new Image(), { className: 'v2-cast', alt: '' }), touch = document.createElement('div'); touch.className = 'v2-touch'; mon.before(cast, touch);
    let pad = null; art?.then((c) => { if (!c) return; pad = document.createElement('canvas'); pad.width = c.width; pad.height = c.height; pad.className = 'v2-pad'; pad.getContext('2d').drawImage(c, 0, 0); cast.before(pad); sync(); });
    const sync = () => {
      const src = mon.getAttribute('src'), w = mon.offsetWidth, h = mon.offsetHeight, hide = !src || !w || mon.hidden || +mon.style.opacity === 0 && mon.style.opacity !== '' || mon.classList.contains('faint') || mon.classList.contains('b-faint');
      if (pad) { const f = +(mon.dataset.box || '').split(',')[3] || parseFloat(side.style.getPropertyValue('--feet')) || 0.94, W = Math.round(w * 1.5), H = Math.round((W * pad.height) / pad.width); if (w) Object.assign(pad.style, { width: W + 'px', height: H + 'px', left: Math.round(mon.offsetLeft + (w - W) / 2) + 'px', top: Math.round(mon.offsetTop + h * f - H * 0.5) + 'px' }); }
      cast.style.display = touch.style.display = hide ? 'none' : ''; if (hide) return;
      if (cast.getAttribute('src') !== src) cast.src = src;
      const feet = parseFloat(side.style.getPropertyValue('--feet')) || 0.94; let b = (mon.dataset.box || '').split(',').map(Number); if (b.length !== 4 || b.some(Number.isNaN)) b = [0.2, 0, 0.8, feet];
      const flip = mon.classList.contains('b-flip'); if (flip) b = [1 - b[2], b[1], 1 - b[0], b[3]];
      const L = mon.offsetLeft, Y = mon.offsetTop + h * b[3], bw = (b[2] - b[0]) * w;
      Object.assign(cast.style, { left: L + 'px', top: mon.offsetTop + 'px', width: w + 'px', height: h + 'px', transformOrigin: `50% ${b[3] * 100}%`, transform: `matrix(${flip ? -1 : 1},0,-.5,-.26,0,-3)` });
      Object.assign(touch.style, { left: L + b[0] * w + bw * 0.1 + 'px', top: Y - bw * 0.07 + 'px', width: bw * 0.84 + 'px', height: bw * 0.13 + 'px' });
    };
    const mo = new MutationObserver(sync); mo.observe(mon, { attributes: true, attributeFilter: ['src', 'style', 'class', 'hidden', 'data-box'] }); mo.observe(side, { attributes: true, attributeFilter: ['style'] });
    mon.addEventListener('load', sync); sync();
  }
}
