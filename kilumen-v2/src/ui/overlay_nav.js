// Kilumen V2: arrows, WASD and gamepad for the panels that were built for a mouse (town events, dash track, Games, feeding).
// One cursor over whatever buttons the open panel shows: arrows move it, F / Enter / A presses, X / Esc / B goes back, Q / E / LB / RB changes tab.
// The panels themselves are not changed. While a mini-game runs (a canvas and no buttons) this stays out of the way.
const NAV = '#sports-ov, #town-ev, #feeds-ov, .open2-id', KEYED = '#rail-ov, #rail-ride, #pg-puzzle, .open2-feed'; // KEYED: already work from the keyboard, so a pad press is passed on as a key
const ITEMS = 'button:not([disabled]), .mon[data-p]:not([aria-disabled="true"]), .ev[data-e]', BACK = '[data-a=back], [data-a=close], [data-a=x]', SHOW = 'canvas.lanes, canvas#sports-champ';
const DIR = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }, OK = new Set(['Enter', 'NumpadEnter', 'Space', 'KeyF', 'KeyZ']), NO = new Set(['Escape', 'KeyX', 'Backspace']);

/** Nearest box from `a` in direction `d`; sideways distance counts three times. Pure, tested. */
export function nearest(a, boxes, d) {
  const cx = (r) => r.x + r.width / 2, cy = (r) => r.y + r.height / 2; let best = -1, cost = Infinity;
  boxes.forEach((b, i) => { const dx = cx(b) - cx(a), dy = cy(b) - cy(a), main = { up: -dy, down: dy, left: -dx, right: dx }[d], side = Math.abs(d === 'up' || d === 'down' ? dx : dy); if (main > 4 && main + side * 3 < cost) { cost = main + side * 3; best = i; } });
  return best;
}
const sign = (e) => e.dataset.p != null ? 'p' + e.dataset.p : e.dataset.e != null ? 'e' + e.dataset.e : JSON.stringify({ ...e.dataset });

export function installOverlayNav(scene, doc = document, win = window) {
  let cur = null, key = null, root = null, pads = new Map(), rep = 0;
  const items = () => [...root.querySelectorAll(ITEMS)].filter((e) => e.getClientRects().length);
  const mark = (e) => { if (cur === e && e?.classList.contains('nav-sel')) return; root?.querySelectorAll('.nav-sel').forEach((x) => x.classList.remove('nav-sel')); cur = e; if (e) { key = sign(e); e.classList.add('nav-sel'); e.scrollIntoView?.({ block: 'nearest' }); } };
  /** The open panel, with the cursor on something that still exists (panels redraw themselves after every press). */
  const sync = () => {
    const r = [...doc.querySelectorAll(NAV)].pop() || null; if (r !== root) { root = r; cur = key = null; } if (!root) return [];
    const l = items(); if (l.length && (!cur || !cur.isConnected || !l.includes(cur))) mark(l.find((e) => sign(e) === key) || l.find((e) => e.matches('.mon.sel, .ev.on, [data-mon].on')) || l.find((e) => !e.matches(BACK + ', [data-tab]')) || l[0]);
    return l;
  };
  const move = (d) => { const l = sync(); if (!l.length) return; const i = nearest(cur.getBoundingClientRect(), l.map((e) => e.getBoundingClientRect()), d); if (i >= 0) { mark(l[i]); scene.audio?.sfx?.('cursor'); } };
  const press = () => { if (sync().length) { scene.audio?.sfx?.('select'); cur.click(); } else { const c = root?.querySelector(SHOW); c?.click(); c?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); } }; // touch-ok: a key or pad press is passed on as a press, no drag is involved
  const back = () => { const b = root?.querySelector(BACK); if (!b || b.disabled) return false; scene.audio?.sfx?.('back'); b.click(); return true; };
  const tab = (d) => { const t = root ? [...root.querySelectorAll('[data-tab]')] : [], i = t.findIndex((e) => e.classList.contains('on')); if (t.length) t[(i + d + t.length) % t.length].click(); };
  const free = () => { const l = sync(); return !!root && (l.length > 0 || !!root.querySelector(SHOW)); };

  // capture phase, added at start-up: runs before the panels' own listeners, which swallow every key
  win.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input, textarea') || !doc.querySelector(NAV) || !free()) return;
    const d = DIR[e.code], q = { KeyQ: -1, PageUp: -1, KeyE: 1, PageDown: 1 }[e.code];
    if (d) move(d); else if (q) tab(q); else if (OK.has(e.code)) { if (!e.repeat) press(); } else if (NO.has(e.code)) { if (e.repeat || !back()) return; } else return;
    if (scene.input) scene.input.lastDevice = 'keyboard'; e.preventDefault(); e.stopImmediatePropagation();
  }, { capture: true });
  doc.addEventListener('mousemove', (e) => { if (root && e.movementX + e.movementY !== 0) { const it = e.target.closest?.(ITEMS); if (it && root.contains(it) && it !== cur) mark(it); } }, { passive: true });

  const poll = () => {
    const keyed = !doc.querySelector(NAV) && doc.querySelector(KEYED), on = keyed || (doc.querySelector(NAV) && free());
    for (const p of on ? win.navigator.getGamepads?.() || [] : []) {
      if (!p || p.mapping !== 'standard') continue;
      const b = (i) => !!p.buttons[i]?.pressed, ax = p.axes?.[0] || 0, ay = p.axes?.[1] || 0, was = pads.get(p.index);
      const dir = b(12) ? 'up' : b(13) ? 'down' : b(14) ? 'left' : b(15) ? 'right' : Math.hypot(ax, ay) > 0.6 ? (Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 'right' : 'left') : ay > 0 ? 'down' : 'up') : null;
      const s = { dir, a: b(0), b: b(1), l: b(4), r: b(5) }; pads.set(p.index, s); if (!was) continue; // the press that opened the panel does not count
      const step = dir && (dir !== was.dir ? ((rep = 0), true) : ++rep > 22 && rep % 7 === 0), a = s.a && !was.a, no = s.b && !was.b, t = s.l && !was.l ? -1 : s.r && !was.r ? 1 : 0; if (!step && !a && !no && !t) continue;
      if (scene.input) { scene.input.lastDevice = 'controller'; scene.input.padPrev?.set(p.index, { ...(scene.input.padPrev.get(p.index) || {}), a: s.a, b: s.b }); } // the same press must not also reach the world when the panel closes
      if (keyed) { const code = step ? { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir] : a ? 'Enter' : no ? 'Escape' : null; if (code) /* from the page, not the window: the panel must be able to stop it */ doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: code, code, bubbles: true, cancelable: true })); } else if (step) move(dir); else if (a) press(); else if (no) back(); else tab(t);
    }
    if (!on) { if (pads.size) pads = new Map(); root = null; cur = null; }
    win.requestAnimationFrame(poll);
  };
  poll();
}
