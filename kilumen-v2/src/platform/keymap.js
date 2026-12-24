// Kilumen V2: the player's own keys. One layer for the whole game: a capture listener on window, installed before any other,
// rewrites `code` and `key` of a keyboard event to the game's standard key for that action. Every screen, battle and mini game
// keeps reading the standard keys (W A S D, F, X, ...) and follows the player's choice without knowing about it.
// The map is always a swap: giving an action a key that another action uses hands that action the old key, so nothing is ever left
// without one. Arrows, Enter, Space, Z and Esc are fixed, so menus always work. Saved in localStorage; not part of a save file.
const STORE = 'kilumen_alpha_ui.keys';
/** [standard code, what it does] in the order of the Change keys screen. */
export const ACTIONS = [
  ['KeyW', 'Move up'], ['KeyA', 'Move left'], ['KeyS', 'Move down'], ['KeyD', 'Move right'],
  ['KeyF', 'Talk and choose · battle skill 4'], ['ShiftLeft', 'Run'], ['KeyC', 'Bike · next skill'], ['KeyM', 'Open the menu'], ['KeyX', 'Back · dodge'],
  ['KeyQ', 'Last tab · battle skill 1'], ['KeyE', 'Next tab · battle skill 2'], ['KeyR', 'Battle skill 3'], ['Tab', 'Next creature in battle'], ['KeyG', 'Crystals in battle'], ['KeyT', 'Turn-based switch in battle'],
];
const CODES = new Set(ACTIONS.map((a) => a[0]));
const OK = /^(Key[A-Z]|Digit[07-9]|Tab|Shift(Left|Right)|Control(Left|Right)|Minus|Equal|Bracket(Left|Right)|Semicolon|Quote|Comma|Period|Slash|Backslash|Numpad(Add|Subtract|Multiply|Divide|Decimal|0|7|8|9))$/; // 1-6 pick a team member in battle
const NAMES = { ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .' };
export const nameOf = (code) => NAMES[code] || String(code).replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
const keyOf = (code) => (/^Key/.test(code) ? code.slice(3).toLowerCase() : /^Shift/.test(code) ? 'Shift' : code);

let keys = {};        // standard code -> the player's key (only the changed ones)
let back = new Map(); // the player's key -> standard code ('' = that key now does nothing)
let waiting = null;
const rebuild = () => { back = new Map(); for (const [std, k] of Object.entries(keys)) back.set(k, std); for (const std of Object.keys(keys)) if (!back.has(std)) back.set(std, ''); };

/** Keep only a sound map: known actions, allowed keys, no key twice, no key that an unchanged action still uses. */
export function cleanMap(o) {
  const out = {}, used = new Set(); if (!o || typeof o !== 'object') return out;
  for (const [std, k] of Object.entries(o)) if (CODES.has(std) && typeof k === 'string' && OK.test(k) && k !== std && !used.has(k)) { out[std] = k; used.add(k); }
  for (let again = true; again;) { again = false; for (const [std, k] of Object.entries(out)) if (CODES.has(k) && !out[k]) { delete out[std]; again = true; } }
  return out;
}
export const keyFor = (std) => keys[std] || std;
export const label = (std) => nameOf(keyFor(std));
export const changed = () => Object.keys(keys).length > 0;
const save = () => { rebuild(); try { if (changed()) localStorage.setItem(STORE, JSON.stringify(keys)); else localStorage.removeItem(STORE); } catch { /* storage blocked: this session only */ } globalThis.dispatchEvent?.(new Event('kilumen-keys')); };
/** Give an action a key. -> {ok, swapped: standard code of the action that got the old key, or null} */
export function bind(std, code) {
  if (!CODES.has(std) || !OK.test(code)) return { ok: false, swapped: null };
  const old = keyFor(std), other = ACTIONS.map((a) => a[0]).find((c) => c !== std && keyFor(c) === code) || null;
  const next = { ...keys, [std]: code }; if (other) next[other] = old;
  for (const c of Object.keys(next)) if (next[c] === c) delete next[c];
  keys = next; save(); return { ok: true, swapped: other };
}
export function reset() { keys = {}; save(); }
/** The next fresh key press goes to cb(code) and nowhere else; Esc gives null. -> stop() */
export function listen(cb) { waiting = cb; return () => { if (waiting === cb) waiting = null; }; }

const typing = (t) => !!(t && t.closest && (t.isContentEditable || t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], .kil-devpanel')));
const swallow = new Set();
export function onKey(e) {
  const down = e.type === 'keydown', code = e.code;
  if (waiting && down) { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; swallow.add(code); const cb = waiting; waiting = null; cb(code === 'Escape' ? null : code); return; }
  if (swallow.has(code)) { e.stopImmediatePropagation(); if (down) e.preventDefault(); else swallow.delete(code); return; } // the rest of that same press
  if (!back.has(code) || (down && (typing(e.target) || e.metaKey || e.altKey || (e.ctrlKey && !/^Control/.test(code))))) return;
  const std = back.get(code); if (down) e.preventDefault();
  Object.defineProperty(e, 'code', { value: std || 'Unidentified' }); Object.defineProperty(e, 'key', { value: std ? keyOf(std) : 'Unidentified' });
}
export function install(target = globalThis.window) {
  if (target) { if (target.__kv2Keymap) return; target.__kv2Keymap = true; } // one layer only: twice would swap a swap back
  try { keys = cleanMap(JSON.parse(localStorage.getItem(STORE) || '{}')); } catch { keys = {}; } rebuild();
  target?.addEventListener?.('keydown', onKey, { capture: true }); target?.addEventListener?.('keyup', onKey, { capture: true });
}
/** Lines written for a gamepad ("Press A on a crystal") read with the player's own key on a keyboard. */
export const deviceText = (s, device) => (device === 'controller' || typeof s !== 'string' ? s : s.replace(/\b([Pp]ress) A\b/g, (m, p) => `${p} ${label('KeyF')}`));
if (typeof window !== 'undefined' && typeof document !== 'undefined') install();
