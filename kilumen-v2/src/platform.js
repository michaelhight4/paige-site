// Kilumen V2: platform profile. PC and web only (Gary, Dec 23 2026: mobile support is cut from V2), so there is exactly one
// profile, src/platform/pc.json: zoom table, camera rules, HUD / dialogue layout, controls and audio defaults.
// The pure helpers below have no DOM use, so tests can import them in Node.

export const PLATFORM_IDS = Object.freeze(['pc']);
export const PROFILE_URL = (id) => new URL(`./platform/${id}.json`, import.meta.url).href;

/** Always the PC profile. A touch-screen laptop is a PC here: no touch layout, no rotate gate. */
export function choosePlatform() { return { id: 'pc', reason: 'Kilumen V2 is PC and web only' }; }

/**
 * Desktop view plan for a canvas height in device px: {view, render}.
 *   view   = screen px per native px. It may be a half step (1.5 at 1080p) so every desktop size shows about 20 x 11 tiles.
 *   render = the whole-number zoom the world canvas is really drawn at (>= view). The backing store is render / view times the
 *            screen and the browser scales it down once, so tiles, sprites and FX always blit on whole pixels: no seams, no
 *            uneven pixel columns, no shimmer while the camera moves.
 */
export function viewPlan(zoom, canvasH) {
  const view = zoomFromTable(zoom, canvasH);
  return { view, render: Math.ceil(view) };
}

/** View zoom for a canvas height (device px) from a profile's zoom block: whole or half steps, never below 1. */
export function zoomFromTable(zoom, canvasH) {
  const rows = [...(zoom?.breakpoints || [])].sort((a, b) => a.minHeight - b.minHeight);
  let z = 1;
  for (const r of rows) if (canvasH >= r.minHeight) z = resolveZoom(zoom, r.zoom);
  return z;
}

function resolveZoom(zoom, v) {
  const n = typeof v === 'string' ? zoom[v] : v;
  if (!Number.isInteger(n * 2) || n < 1) throw new Error(`platform zoom: bad value ${JSON.stringify(v)}`);
  return n;
}

/** The dialogue bottom for the current viewport: first matching rule, else the base value. */
export function dialogBottomFor(hud, matches = () => false) {
  return hudOffsetFor(hud, 'dialogBottom', '4vh', matches);
}

/** Today's (pre-profile) toast and trainer-battle-image offsets: the defaults when a profile does not set its own. */
export const DEFAULT_TOAST_BOTTOM = '6vh';
export const DEFAULT_BATTLE_BOTTOM = 'calc(var(--dlg-portrait-bottom, 4vh) + 7.5em)';

/** A hud offset (`key` = dialogBottom | toastBottom | battleBottom): first matching `<key>Rules` media rule, else hud[key], else `fallback`. */
export function hudOffsetFor(hud, key, fallback, matches = () => false) {
  for (const r of hud?.[key + 'Rules'] || []) if (matches(r.media) && r[key] != null) return r[key];
  return hud?.[key] ?? fallback;
}

/**
 * Which prompt set to word dialogue controls with: the last device used if the profile has prompts for it (keyboard or
 * controller), else the first of profile.controls.inputs that has a prompt set (keyboard).
 */
export function promptScheme(profile, lastDevice = null) {
  const prompts = profile?.controls?.prompts || {};
  const usable = (k) => k && k !== 'mouse' && prompts[k] && typeof prompts[k] === 'object';
  if (usable(lastDevice)) return lastDevice;
  return (profile?.controls?.inputs || []).find(usable) || Object.keys(prompts).find((k) => !k.startsWith('_') && usable(k)) || null;
}

/**
 * Text vars for control placeholders ({run_button}, {bike_button}, {confirm_button}, {debug}) from the active profile's
 * controls.prompts[scheme] labels, plus `<name>_glyph` ids. Anything the profile lacks falls back to `fallback`
 * (CONFIG.buttonNames), so a missing profile gives exactly the old words.
 */
export function promptVars(profile, scheme, fallback = {}) {
  const set = (scheme && profile?.controls?.prompts?.[scheme]) || {};
  const out = { ...fallback };
  for (const [k, v] of Object.entries(set)) {
    if (k.startsWith('_') || !v || typeof v !== 'object') continue;
    if (v.label) out[k] = v.label;
    if (v.glyph) out[k + '_glyph'] = v.glyph;
  }
  return out;
}

/** CSS custom properties for a profile (dialogue bottom resolved with `matches(media)`). */
export function cssVarsFor(profile, matches = () => false) {
  const hud = profile.hud || {};
  const vars = {
    '--dlg-bottom': dialogBottomFor(hud, matches),
    '--dlg-portrait-bottom': hudOffsetFor(hud, 'dialogPortraitBottom', '4vh', matches),
    '--toast-bottom': hudOffsetFor(hud, 'toastBottom', DEFAULT_TOAST_BOTTOM, matches),
    '--dlg-battle-bottom': hudOffsetFor(hud, 'battleBottom', DEFAULT_BATTLE_BOTTOM, matches),
  };
  // portrait size and the compact toast used while a dialogue is open: only set when the profile asks (pc: CSS defaults)
  if (hud.dialogPortraitHeight) vars['--dlg-portrait-height'] = hud.dialogPortraitHeight;
  if (hud.dialogPortraitMaxWidth) vars['--dlg-portrait-max-w'] = hud.dialogPortraitMaxWidth;
  if (hud.dialogPadLeft) vars['--dlg-pad-left'] = hud.dialogPadLeft; // box left padding beside the portrait (pc: CSS default)
  const td = hud.toastDuringDialog || {};
  if (td.fontSize) vars['--toast-dlg-font'] = td.fontSize;
  if (td.padding) vars['--toast-dlg-pad'] = td.padding;
  return vars;
}

/**
 * Browser start-up: load the profile, set body.platform-pc and the CSS variables, and keep the media rules in step with the window.
 * Memoised: every caller shares one result.
 */
let started = null;
export function startPlatform(win = window) {
  if (started) return started;
  const choice = choosePlatform();
  const body = win.document.body;
  body.classList.add('platform-pc');
  started = fetch(PROFILE_URL(choice.id)).then((r) => {
    if (!r.ok) throw new Error(`platform profile ${choice.id}: HTTP ${r.status}`);
    return r.json();
  }).then((profile) => {
    if (profile.id !== choice.id) throw new Error(`platform profile id mismatch: ${profile.id} != ${choice.id}`);
    const apply = () => {
      const vars = cssVarsFor(profile, (m) => win.matchMedia(m).matches);
      for (const [k, v] of Object.entries(vars)) body.style.setProperty(k, v);
    };
    apply();
    const media = new Set(['dialogBottomRules', 'toastBottomRules', 'battleBottomRules', 'dialogPortraitBottomRules'].flatMap((k) => (profile.hud?.[k] || []).map((r) => r.media)));
    for (const m of media) win.matchMedia(m).addEventListener?.('change', apply);
    return Object.freeze({ id: choice.id, reason: choice.reason, profile: deepFreeze(profile) });
  });
  return started;
}

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); }
  return o;
}
