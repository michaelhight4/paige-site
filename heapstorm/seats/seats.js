/* Heapstorm: No Quarter — places of the opponents in the 2D view.
   The game puts the opponents on an ellipse, whatever the screen size. On phones they then lay on each other, on the draw pile and on the
   buttons. HeapstormSeats.place() moves each seat just as far as needed. Where that is not enough, all seats get a smaller shape (data-hs-snug, see seats.css).
   Called by layoutPopups() in 3d/heapstorm-3d-bridge.js. Seats closed up beside a panel (data-hs-dock, dock() there) and the Same Room TV are left alone. */
(function () {
  'use strict';
  // [BOT-DECIDED] Seats that lie on each other or on the piles? Options: new fixed places per screen size and player count, smaller seats everywhere, or measure and move.
  // Measure and move: one rule for all sizes, names and player counts, and a table without overlaps looks exactly as before.
  const GAP = 3;
  const SHAPES = ['', '1', '2', '3'];   // '' as the game draws it, 1 one card instead of a fan, 2 count beside the picture, 3 the same, smaller and without points
  const SHAPE_COST = [0, 50, 130, 190];  // px of moving that a smaller shape has to save: seats keep the size and the card sleeve of the game as long as possible
  const FIXED = ['.felt .pile', '.felt .discard', '.hud', '.hs3d-toggle', '#hs-my-count.show', '.bottomseat .me-seat .avatar', '.bottomseat .me-seat .hs-portrait-img', '.bottomseat .quickacts', '.arena > .status:not(.tv-banner)'];
  const PARTS = [['.avatar', '.hs-portrait-img'], ['.nameplate'], ['.sleevefan .card', '.ocount b']];
  let now = null;   // what was placed: { table, arena, size, sig, seen, extra }

  const rect = e => { const r = e.getBoundingClientRect(); return r.width && r.height ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null; };
  const join = list => { list = list.filter(Boolean); return list.length ? { left: Math.min(...list.map(r => r.left)), top: Math.min(...list.map(r => r.top)), right: Math.max(...list.map(r => r.right)), bottom: Math.max(...list.map(r => r.bottom)) } : null; };
  const shift = (r, x, y) => ({ left: r.left + x, top: r.top + y, right: r.right + x, bottom: r.bottom + y });
  // how deep a lies in b, in px; 0 when they are at least g apart
  const depth = (a, b, g) => { const x = Math.min(a.right, b.right) - Math.max(a.left, b.left) + g, y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) + g; return x > 0.3 && y > 0.3 ? Math.min(x, y) : 0; };
  const partsOf = seat => {   // picture, name, count; in the small shapes picture and count are one box, because the Catch! and Pick button (44 px) covers both
    const [pic, name, count] = PARTS.map(q => join(q.flatMap(s => [...seat.querySelectorAll(s)]).map(rect))); if (!(+seat.dataset.hsSnug > 1) || !pic) return [pic, name, count].filter(Boolean);
    const top = join([pic, count]); top.top = Math.min(top.top, pic.bottom - 44); return [top, name].filter(Boolean);
  };
  const move = (seat, x, y) => { if (x || y) seat.style.setProperty('translate', x.toFixed(1) + 'px ' + y.toFixed(1) + 'px'); else seat.style.removeProperty('translate'); seat.hsAt = [x, y]; };

  // the +N sign and the Take button come and go: their places are kept free where possible
  function comingAndGoing(g) {
    const felt = g.querySelector('.felt .felt-inner'); if (!felt) return [];
    return [['div', 'stack fire heat1', '🔥 +10!'], ['button', 'take-btn', 'Take +10']].map(([tag, cls, text]) => {
      const e = document.createElement(tag); e.className = cls; e.textContent = text; e.style.cssText = 'visibility:hidden;animation:none!important'; felt.append(e); const r = rect(e); e.remove(); return r;
    }).filter(Boolean);
  }

  // the part of the free room that the seats would take
  function crowd(homes, fixed, area) {
    const size = r => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top), cut = r => ({ left: Math.max(r.left, area.left), top: Math.max(r.top, area.top), right: Math.min(r.right, area.right), bottom: Math.min(r.bottom, area.bottom) });
    return homes.flat().reduce((v, r) => v + size({ ...r, right: r.right + GAP, bottom: r.bottom + GAP }), 0) / (size(area) - fixed.reduce((v, r) => v + size(cut(r)), 0));
  }
  // Each seat in turn takes the nearest place where it lies on nothing. Overlaps cost little at first and more in every round, so that neighbours share the room.
  // fixed: [box, weight]; a low weight is a place that is only kept free where there is room. rise: how fast the price of an overlap goes up;
  // sides: the seats next to you choose first, the ones opposite last
  function solve(homes, fixed, area, mid, rise, sides) {
    const n = homes.length, whole = homes.map(join), at = homes.map(() => null), clamp = (a, v, b) => Math.max(a, Math.min(b, v)), STEP = Math.max(4, Math.round(Math.sqrt((area.right - area.left) * (area.bottom - area.top)) / 90));
    const limits = whole.map(r => { const x0 = area.left - r.left, x1 = area.right - r.right, y0 = area.top - r.top, y1 = area.bottom - r.bottom; return { x0, x1, y0, y1, hx: clamp(x0, 0, x1), hy: clamp(y0, 0, y1) }; });
    const spot = (x, y) => { const d = Math.hypot(x, y); return { x, y, d, cost: d + d * d / 80, box: null }; }, places = [];
    const placesOf = i => places[i] || (places[i] = (({ x0, x1, y0, y1, hx, hy }) => {   // all places of a seat, the nearest first
      const out = [at[i]], add = (x, y) => out.push(spot(x, y));
      for (let x = hx - Math.floor((hx - x0) / STEP) * STEP; x <= x1; x += STEP) for (let y = hy - Math.floor((hy - y0) / STEP) * STEP; y <= y1; y += STEP) add(x, y);
      return out.sort((a, b) => a.d - b.d);
    })(limits[i]));
    const look = (i, p) => {   // worked out only for the places that are really tried, and only once
      p.box = shift(whole[i], p.x, p.y); p.parts = homes[i].map(r => shift(r, p.x, p.y)); p.hard = p.soft = 0;
      for (const [f, weight] of fixed) if (depth(p.box, f, GAP)) for (const r of p.parts) { const v = depth(r, f, GAP) * 2; if (weight < 1) p.soft += v * weight; else p.hard += v; }
      p.turn = (Math.atan2((p.box.top + p.box.bottom) / 2 - mid.y, (p.box.left + p.box.right) / 2 - mid.x) * 180 / Math.PI + 630) % 360;   // playing order: clockwise from your own seat
    };
    const between = (i, p, stop) => {   // how far seat i at p lies on the others, or out of the playing order
      let v = 0;
      for (let j = 0; j < n; j++) if (j !== i) {
        const q = at[j]; if (depth(p.box, q.box, GAP)) for (const r of p.parts) for (const o of q.parts) v += depth(r, o, GAP);
        if (j === i - 1 && q.turn >= p.turn || j === i + 1 && q.turn <= p.turn) v += 12; if (v > stop) return v;
      }
      return v;
    };
    limits.forEach((l, i) => { at[i] = spot(l.hx, l.hy); look(i, at[i]); });
    const calm = at.every((p, i) => !p.hard && !p.soft && !between(i, p, 0)); let left = 0, least = Infinity, idle = 0;
    for (let round = 0; !calm && round < 16; round++) {
      const price = 0.4 * rise ** round; let moved = false; left = 0;
      for (let k = 0; k < n; k++) {
        const i = sides ? (k % 2 ? n - 1 - (k >> 1) : k >> 1) : round % 2 ? n - 1 - k : k; let best = null, least = Infinity;
        for (const p of placesOf(i)) {
          if (p.cost >= least) break; if (!p.box) look(i, p); const own = p.cost + p.hard * price + p.soft * 2; if (own >= least) continue;
          const v = between(i, p, (least - own) / price), c = own + v * price; if (c < least) { least = c; best = { p, v: v + p.hard }; }
        }
        if (best.p !== at[i]) { at[i] = best.p; moved = true; } left += best.v;
      }
      if (!moved && !left) break;
      if (left < least - 1) { least = left; idle = 0; } else if (++idle > 3 && price > 30) break;
    }
    const far = at.map(p => p.d);
    return { at: at.map(p => [p.x, p.y]), left, far: Math.max(...far) + far.reduce((a, b) => a + b, 0) / n, soft: at.reduce((v, p) => v + p.soft, 0) };
  }

  // fitNames(g): makes long names fit their plates, after the shape of the seats has changed
  function place(g, fitNames) {
    const arena = g.querySelector('.arena'), seats = arena ? [...arena.querySelectorAll(':scope > .seat.opp')] : [];
    if (!seats.length || seats.some(e => e.classList.contains('tv-seat') || e.hasAttribute('data-hs-dock'))) return;
    if (arena.matches('.hs-storm-shake') || g.matches('.shake, .shake2')) return;   // the table shakes for a moment: nothing to measure
    const A = rect(arena); if (!A) return; const mid = { x: (A.left + A.right) / 2, y: (A.top + A.bottom) / 2 };
    const table = [innerWidth, innerHeight, seats.map(e => e.dataset.seat).join()].join('|'), tall = A.bottom - A.top;
    if (!now || now.table !== table || now.arena !== arena || Math.abs(now.tall - tall) > 24) now = { table, arena, tall, sig: '', seen: new Map(), extra: null };
    const found = FIXED.map(q => join([...document.querySelectorAll('.app.game ' + q + ', body > ' + q)].map(rect)));
    const sig = [A, ...found].map(r => r && [r.left, r.top, r.right, r.bottom].map(Math.round).join()).join('|') + seats.map(e => e.querySelector('.oname').textContent + e.querySelector('.avatar').className).join('|');
    if (sig === now.sig) return; const first = !now.sig; now.sig = sig;
    // the colour sign and the status line change their width with every turn: the largest box so far counts, so that seats do not move with a text
    found.forEach((r, i) => { if (r) now.seen.set(i, join([now.seen.get(i) && shift(now.seen.get(i), mid.x, mid.y), r])); if (now.seen.has(i) && r) now.seen.set(i, shift(now.seen.get(i), -mid.x, -mid.y)); });
    const always = [...now.seen.values()].map(r => shift(r, mid.x, mid.y));
    fitNames(g);
    if (!first) { const p = seats.map(partsOf), all = p.flat(); if (!p.some((a, i) => a.some(r => r.left < 0 || r.right > innerWidth || always.some(f => depth(r, f, 0) > 1) || p.some((z, j) => j > i && z.some(o => depth(r, o, 0) > 1)))) && all.length) return; }   // still fits: nobody moves
    if (!now.extra) now.extra = comingAndGoing(g).map(r => shift(r, -mid.x, -mid.y));
    const extra = now.extra.map(r => shift(r, mid.x, mid.y)), hud = found[2], row = rect(g.querySelector('.bottomseat')), css = getComputedStyle(g), pad = k => Math.max(4, parseFloat(css[k]) || 0);
    const area = { left: pad('paddingLeft'), right: innerWidth - pad('paddingRight'), top: Math.max(A.top, hud ? hud.bottom + 2 : 0), bottom: Math.min(A.bottom, row ? row.top : innerHeight) };
    const t0 = performance.now(); let best = null;
    for (const shape of SHAPES) {
      seats.forEach(e => { move(e, 0, 0); if (shape) e.dataset.hsSnug = shape; else delete e.dataset.hsSnug; }); fitNames(g);
      const homes = seats.map(partsOf); if (homes.some(h => !h.length)) return;
      if (shape !== '3' && crowd(homes, always, area) > 0.55) continue;   // so full that it cannot work: no time lost on it
      for (const [rise, sides] of +shape > 1 ? [[2], [3], [3, true], [1.5, true]] : [[2]]) {   // the small shapes: other ways of sharing the room, where the first one finds no place for all
        const r = solve(homes, [...always.map(b => [b, 1]), ...extra.map(b => [b, 0.3])], area, mid, rise, sides), fits = r.left < 2.5;   // under 2.5: gaps a little narrower than GAP, nothing touches
        r.shape = shape; r.fits = fits; r.cost = r.far + SHAPE_COST[+shape] + r.soft + r.left * (fits ? 10 : 1000); if (!best || r.cost < best.cost) best = r; if (fits) break;
      }
      if (best.cost <= SHAPE_COST[+shape + 1]) break;   // a smaller shape cannot be better
    }
    seats.forEach((e, i) => { if (best.shape) e.dataset.hsSnug = best.shape; else delete e.dataset.hsSnug; move(e, ...best.at[i]); }); fitNames(g);
    best.ms = performance.now() - t0; now.best = best;   // for the checks in tools/meshy_rig/qa
  }
  window.HeapstormSeats = { place, get last() { return now && now.best; } };
})();
