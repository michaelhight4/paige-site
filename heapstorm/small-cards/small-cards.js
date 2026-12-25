/* Heapstorm: No Quarter — a long Roulette reveal on the tightest places.
   25 cards beside another panel on a small phone came out 17 to 20 px wide, with a number of 6 to 7 px. Below LEAST px the cards are shown as plain tiles
   instead: card colour, large number or sign, and the colour symbol. The panel keeps its size and place, all cards are in view, nothing scrolls.
   Called at the end of layoutReveal() in 3d/heapstorm-3d-bridge.js. */
(function () {
  'use strict';
  // [BOT-DECIDED] 25 cards that would be under 28 px wide? Options: leave them, scroll, a larger panel over the seats, or tiles. Tiles: the frame, the corners and the white
  // shape of a card take two thirds of its width, and overlapping cards hide a part of each other. A tile uses all of that for the number.
  const LEAST = 28, GAP = 2;

  // the number or sign and the colour symbol are the texts in the corner of the card picture
  function label(slot) {
    if (slot.dataset.hsCode !== undefined) return; const svg = slot.querySelector('svg.card'), corner = svg && [...svg.children].filter(e => e.tagName === 'g').pop();
    const [code, suit] = corner ? [...corner.children].filter(e => e.tagName === 'text').map(e => e.textContent.trim()) : [], face = svg && svg.querySelectorAll(':scope > rect')[1]; if (!code || !face) return;
    const color = face.getAttribute('fill'), [r, g, b] = (color.match(/[\da-f]{2}/gi) || [0, 0, 0]).map(v => parseInt(v, 16));
    slot.dataset.hsCode = code; slot.dataset.hsSuit = suit || ''; slot.style.setProperty('--sc-bg', color); slot.style.setProperty('--sc-ink', r * 0.3 + g * 0.59 + b * 0.11 > 150 ? '#1d1400' : '#fff');   // dark print on yellow
    slot.style.setProperty('--sc-long', [0.78, 0.78, 0.62, 0.46][Math.min(3, [...code].length)]);   // print size as a part of the width
  }
  // place: what layoutReveal() chose: w = width of a card, list = height of the list
  function update(ov, total, place) {
    const cards = ov.querySelector('.roulette-cards'), on = !!(cards && place && place.fits && !place.mini && place.w < LEAST);
    ov.classList.toggle('hs-small', on); if (!on) { ov.hsSmall = null; return; }
    [...cards.children].forEach(label);
    const W = cards.clientWidth, H = Math.floor(place.list) - 2, key = [W, H, total].join(); if (ov.hsSmall === key) return; ov.hsSmall = key;
    let best = null;
    for (let cols = 1; cols <= total; cols++) { const w = Math.floor((W + GAP) / cols - GAP), h = Math.min(w * 1.5, Math.floor((H + GAP) / Math.ceil(total / cols) - GAP)), size = Math.min(w, h * 0.85); if (!best || size > best.size) best = { w, h, size }; }
    const set = (k, v) => ov.style.setProperty('--sc-' + k, v + 'px'); set('w', best.w); set('h', best.h); set('list', Math.floor(place.list));
  }
  window.HeapstormSmallCards = { update };
})();
