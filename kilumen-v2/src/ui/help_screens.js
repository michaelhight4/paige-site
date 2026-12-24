// Kilumen V2: two screens opened from Options. Controls (every key, for keyboard, mouse and gamepad) and Save files (keep a copy of a save, or bring one back).
import { SLOTS, slotKey, listSlots, readMeta, planLoad, fmtPlayTime } from '../overworld/save_slots.js?v=v0.2.115-alpha';
import { isLoadableSave } from '../overworld/save_schema.js?v=v0.2.115-alpha';

import { ACTIONS, label, nameOf, bind, reset, listen, changed } from '../platform/keymap.js?v=v0.2.115-alpha';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// [what, keyboard, mouse, gamepad]. The word 'Click' below is player text, not a listener.
export const CONTROLS = [
  ['Walking', [['Move', 'W A S D|Arrows', '', 'D-pad|Left stick'], ['Turn on the spot', 'Tap a direction', '', 'Tap a direction'], ['Run', 'Hold Shift|X', '', 'Hold B'], ['Bike', 'C|Backspace', '', 'View'], ['Talk, read, check', 'F|Enter|Space|Z', '', 'A'], ['Open the menu', 'Esc|M', 'Menu button', 'Menu']]],
  ['Talking', [['Finish the line, then next', 'F|Enter|Space|Z', 'Click the box', 'A'], ['Pick an answer', 'Arrows|W S', 'Click', 'D-pad']]], // touch-ok: words shown to the player, not a listener
  ['Menus', [['Pick', 'Arrows|W A S D', 'Point', 'D-pad|Left stick'], ['Choose', 'F|Enter', 'Click', 'A'], ['Back', 'Esc|X', 'Right-click', 'B'], ['Next tab, box or page', 'Q E|Page Up / Down', 'Click the tab', 'LB|RB'], ['Reorder the team', '', 'Drag', '']]], // touch-ok: words shown to the player, not a listener
  ['Real-time battles', [['Move', 'W A S D|Arrows', '', 'Left stick|D-pad'], ['Skills', 'Q E R F', 'Click', 'A B X Y|LB RB LT RT'], ['Dodge, hold to sprint', 'X|Shift', 'Dodge button', 'R3'], ['Switch creature', '1 - 6', 'Click its picture', ''], ['Next creature', 'Tab', 'Team button', 'L3'], ['Crystals', 'G', 'Crystal button', 'View'], ['Turn-based', 'T', 'Mode button', ''], ['Leave a wild battle', 'Hold Esc|Caps Lock', 'Hold Leave', 'Hold Menu']]], // touch-ok: words shown to the player, not a listener
  ['Window', [['Full screen', 'Alt + Enter', 'Options', '']]],
];
const STD = { W: 'KeyW', A: 'KeyA', S: 'KeyS', D: 'KeyD', F: 'KeyF', X: 'KeyX', C: 'KeyC', M: 'KeyM', Q: 'KeyQ', E: 'KeyE', R: 'KeyR', G: 'KeyG', T: 'KeyT', Tab: 'Tab', Shift: 'ShiftLeft' };
/** Keyboard column with the player's own keys: whole words are swapped, so 'Hold Shift' and 'W A S D' both follow. */
const mine = (s) => (s ? s.replace(/\b(Shift|Tab|[WASDFXCMQERGT])\b/g, (k) => label(STD[k])) : s);
const caps = (s) => (s ? s.split('|').map((k) => `<kbd>${esc(k)}</kbd>`).join('') : '<span class="soft">–</span>');

export function controlsScreen(ui) {
  return { scr: 'controls', pat: 'waves', title: 'Controls', glyph: 'options', sel: 0, cols: 1, count: () => 0,
    render: () => `<div class="ui-panel ui-pad ui-grow ui-scroll" data-scr="options" data-pat="waves"><div class="plate ct"><table>${CONTROLS.map(([h, rows]) => `<tbody><tr class="hd"><th scope="col">${h}</th><th scope="col">Keyboard</th><th scope="col">Mouse</th><th scope="col">Gamepad</th></tr>${rows.map(([w, k, m, p]) => `<tr><th scope="row">${esc(w)}</th><td class="kcaps">${caps(mine(k))}</td><td>${m ? esc(m) : '<span class="soft">–</span>'}</td><td class="kcaps">${caps(p)}</td></tr>`).join('')}</tbody>`).join('')}</table></div></div>`,
    hint: () => ui.hintText([['▲▼', 'Scroll'], ['B', 'Back']]),
    onPage: (d) => ui.stage.querySelector('.ui-scroll')?.scrollBy({ top: d * 400 }),
    handle: ({ dir, a, b }) => { if (dir === 'up' || dir === 'down') ui.stage.querySelector('.ui-scroll')?.scrollBy({ top: dir === 'up' ? -90 : 90 }); else if (a || b) ui.back(); } };
}

/** Options > Change keys. Choose a row, then press the new key. A key that is in use changes places, so no action is ever left without one. */
export function keysScreen(ui) {
  let wait = -1, stop = null, timer = 0;
  const N = ACTIONS.length, end = () => { stop?.(); stop = null; clearTimeout(timer); wait = -1; };
  const scr = { scr: 'keys', pat: 'waves', title: 'Change keys', glyph: 'options', sel: 0, cols: 1, count: () => N + 1,
    render: () => `<div class="ui-panel ui-pad ui-grow ui-scroll" data-scr="options" data-pat="waves" data-scroll><div class="plate ui-pad sv-top">Choose an action, then press its new key. If another action has that key, the two change places. Arrows, Enter, Space, Z and Esc always work too.</div>
      <ul class="ui-list opt-list ky">${ACTIONS.map(([c, t], i) => `<li class="ui-row" data-i="${i}"><span class="grow">${esc(t)}</span><span class="kcaps"><kbd class="${i === wait ? 'on' : ''}">${i === wait ? 'Press a key' : esc(label(c))}</kbd></span></li>`).join('')}
      <li class="ui-row" data-i="${N}"><span class="grow">Back to the standard keys</span><span class="price">${changed() ? 'Reset' : 'In use'}</span></li></ul></div>`,
    hint: () => ui.hintText([['▲▼', 'Pick'], ['A', 'Change'], ['B', 'Back']]),
    onA: (i) => {
      if (i === wait) return; end();
      if (i === N) { if (changed()) { reset(); ui.note('Standard keys are back.', 2000); } ui.rerender(); return; }
      wait = i; const done = (code) => { end(); if (ui.top !== scr) return; if (code) { const r = bind(ACTIONS[i][0], code); ui.note(!r.ok ? `${nameOf(code)} cannot be used here.` : r.swapped ? `${nameOf(code)} set. ${ACTIONS.find((a) => a[0] === r.swapped)[1]} is now ${label(r.swapped)}.` : `${nameOf(code)} set.`, 2600); } ui.rerender(); };
      stop = listen(done); timer = setTimeout(() => done(null), 8000); ui.rerender();
    } };
  return scr;
}

/** A save file as text. `game` marks it as V2, so a V1 save or some other JSON is refused with a clear message. */
export const packSave = (raw, slot) => JSON.stringify({ game: 'kilumen-v2', format: 1, slot, exportedAt: new Date().toISOString(), save: JSON.parse(raw) });
/** -> {ok, raw} or {ok: false, why} */
export function unpackSave(text, loadable = isLoadableSave) {
  let o; try { o = JSON.parse(text); } catch { return { ok: false, why: 'That file is not a Kilumen V2 save.' }; }
  if (o?.game !== 'kilumen-v2' || !o.save || typeof o.save !== 'object') return { ok: false, why: 'That file is not a Kilumen V2 save.' };
  const raw = JSON.stringify(o.save); return loadable(raw) ? { ok: true, raw } : { ok: false, why: 'That save file is damaged and cannot be used.' };
}

export function savesScreen(ui, scene) {
  const store = scene.store, stg = store?.storage || null; let ls = null; try { ls = window.localStorage; } catch { /* blocked */ }
  const slots = () => listSlots(stg, readMeta(ls), isLoadableSave);
  const info = (x) => (x.used ? [x.name, x.place, x.playMs != null ? fmtPlayTime(x.playMs) : '', x.savedAt ? new Date(x.savedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : ''].filter(Boolean).join(' · ') : x.active ? 'Not saved yet' : 'Empty');
  const keep = (x) => {
    if (x.active) scene.saveNow?.(); // the copy holds this moment, when saving is allowed right now
    const raw = [slotKey(x.n), slotKey(x.n) + '.bak'].map((k) => stg.getItem(k)).find((r) => r && isLoadableSave(r)); if (!raw) return ui.note('Nothing to copy in that slot.', 2200);
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([packSave(raw, x.n)], { type: 'application/json' }));
    a.href = url; a.download = `kilumen-v2-slot${x.n}-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    ui.note('Copy saved to your downloads.', 2400);
  };
  const bring = (x) => {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.className = 'sv-file'; f.style.display = 'none'; document.body.appendChild(f);
    f.addEventListener('cancel', () => f.remove());
    f.addEventListener('change', async () => {
      const r = unpackSave(await f.files[0].text().catch(() => '')); f.remove(); if (!r.ok) return ui.note(r.why, 3200);
      const k = await ui.ask('save', [`Put this save in Slot ${x.n}?`, x.used ? 'The save in that slot is replaced.' : 'The slot is empty.', 'The game then restarts from it.'], ['Cancel', 'Use this save'], { pat: 'sparkle' }); if (k !== 1) return;
      const key = slotKey(x.n), old = stg.getItem(key);
      try { if (old && isLoadableSave(old)) stg.setItem(key + '.bak', old); stg.setItem(key, r.raw); } catch { return ui.note('There is no room to store that save.', 3200); }
      store.hold = true; planLoad(ls, x.n); await window.kilumen?.save?.flush?.(); location.replace(location.pathname); // hold: leaving the page must not save over it
    });
    f.click();
  };
  const scr = { scr: 'saves', pat: 'sparkle', title: 'Save files', glyph: 'save', sel: 0, cols: 1, count: () => SLOTS.length,
    render: () => `<div class="ui-panel ui-pad ui-grow ui-scroll" data-scr="save" data-pat="sparkle"><div class="plate ui-pad sv-top">Saves live in this browser. Keep a copy as a file to move to another PC, or in case the browser is cleared.</div>
      <ul class="ui-list">${slots().map((x, i) => `<li class="ui-row sv-row" data-i="${i}"><span class="grow"><b>Slot ${x.n}</b>${x.active ? ' <span class="lv">Playing</span>' : ''}<br><span class="soft">${esc(info(x))}</span></span></li>`).join('')}</ul></div>`,
    hint: () => ui.hintText([['▲▼', 'Slot'], ['A', 'Choose'], ['B', 'Back']]),
    onA: async (i) => {
      if (!stg) return ui.note('Saving is turned off in this browser.', 2400);
      const x = slots()[i], opts = [...(x.used ? [['keep', 'Keep a copy as a file']] : []), ['bring', 'Load a copy into this slot'], ['back', 'Back']];
      const act = opts[await ui.ask('save', [`Slot ${x.n}`, info(x)], opts.map((o) => o[1]), { pat: 'sparkle' })]?.[0]; if (act === 'keep') { keep(x); ui.rerender(); } else if (act === 'bring') bring(x);
    } };
  return scr;
}
