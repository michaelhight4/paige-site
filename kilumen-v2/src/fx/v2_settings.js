// Kilumen V2 FX settings (lane 2): one place that answers "how much motion / flashing is allowed right now".
// Reads the game's existing switches (Menu motion, prefers-reduced-motion, kilumen.reduceFlashing) and adds Screen shake.
const get = (k) => { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } };
const put = (k, v) => { try { globalThis.localStorage?.setItem(k, v); } catch { /* private mode */ } };
export const FLASH_KEY = 'kilumen.reduceFlashing', SHAKE_KEY = 'kilumen.screenShake';

export const reduceFlashing = () => get(FLASH_KEY) === '1';
export const setReduceFlashing = (on) => put(FLASH_KEY, on ? '1' : '0');
export const shakeEnabled = () => get(SHAKE_KEY) !== '0';
export const setShakeEnabled = (on) => put(SHAKE_KEY, on ? '1' : '0');

/** Reduced motion: the system setting, the scene's own rule, or Options 'Menu motion: Reduced'. */
export function reducedMotion(scene) {
  if (scene?.life?.reducedMotion) return true;
  try { if (globalThis.document?.body?.classList.contains('ui-reduce')) return true; } catch { /* no DOM */ }
  try { return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}
/** Snapshot used by every effect: { reduced, flash, shake, density }. */
export function fxPrefs(scene) {
  const reduced = reducedMotion(scene);
  return { reduced, flash: !reduced && !reduceFlashing(), shake: !reduced && shakeEnabled(), density: reduced ? 0.3 : 1 };
}
/** Rows for the Options screen: [label, value, onA] (same shape as ui.js scr_options rows). */
export const optionRows = () => [
  ['Screen shake', shakeEnabled() ? 'On' : 'Off', () => setShakeEnabled(!shakeEnabled())],
  ['Reduce flashing', reduceFlashing() ? 'On' : 'Off', () => setReduceFlashing(!reduceFlashing())],
];
