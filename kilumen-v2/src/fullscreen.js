// Kilumen V2: full screen for desktop browsers. Options > Full screen and Alt+Enter both call toggleFullscreen(). It needs a
// user gesture, so it is never called on load. The phone chip and the iPhone hint from V1 are gone (PC and web only).
const doc = globalThis.document;

export const isFullscreen = () => !!(doc?.fullscreenElement || doc?.webkitFullscreenElement);
export const canFullscreen = () => !!(doc?.documentElement?.requestFullscreen || doc?.documentElement?.webkitRequestFullscreen);

/** Returns the state asked for: true = full screen. A refusal (kiosk browser, embedded frame) leaves the page as it was. */
export async function toggleFullscreen() {
  const root = doc.documentElement;
  try {
    if (isFullscreen()) { await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen()); return false; }
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' }); else root.webkitRequestFullscreen?.();
    return true;
  } catch { return isFullscreen(); }
}

/** Alt+Enter, the desktop game shortcut. Capture phase, so Enter never reaches the game as "confirm". */
export function installFullscreenKey(target = globalThis) {
  target.addEventListener('keydown', (e) => {
    if (e.code !== 'Enter' || !e.altKey || e.repeat) return;
    e.preventDefault(); e.stopImmediatePropagation(); toggleFullscreen();
  }, { capture: true });
}
