// Live-game helper for lane 2 checks: boots Kilumen V2 from a real save on a chosen map (URL params are stripped in this build).
import { freshSave } from '../../src/overworld/save.js';
import { sleep } from './browser.mjs';
export { sleep };
export async function openGame(br, base, { w = 1280, h = 800, map = 'route1', x = 30, y = 28, facing = 'down', min = 720, party = [{ species: 'rillop', level: 12 }], ls = {}, flags = [] } = {}) {
  const p = await br.page(w, h), sv = freshSave(); sv.clock = { day: 3, min }; sv.pos = { map, x, y, facing }; sv.savedAt = Date.now(); sv.flags = flags;
  sv.party = party.map((c, i) => ({ uid: `t${i}`, nickname: null, warmth: 60, rt: null, xp: c.level ** 3, held: null, locked: false, variant: null, ...c }));
  const store = { 'kilumen_alpha_save.v1': JSON.stringify(sv), 'kilumen_alpha_notice_seen.v1': '1', ...ls };
  await p.init(`try{if(!sessionStorage.t){sessionStorage.t=1;const o=${JSON.stringify(store)};for(const k in o)localStorage.setItem('kilumenv2::'+k,o[k])}}catch{}`);
  await p.goto(base + '/kilumen-v2/?sw=0');
  if (!await p.until('!!(window.kilumen?.ready && window.kilumen.uiReady && window.kilumen.audio && window.kilumen.fx)', 30000)) throw new Error('boot timed out: ' + p.errors.slice(0, 3).join(' | '));
  await p.press('x'); await sleep(300); await p.evaluate('kilumen.ui.closeAll()'); await p.until('!kilumen.scene.fade && !kilumen.scene.busy', 8000); return p;
}
export const info = (p) => p.evaluate("(()=>{const s=kilumen.scene;return{map:s.map?.name,x:s.player.x,y:s.player.y,busy:!!s.busy,fade:!!s.fade,top:kilumen.ui.top?.scr||null,track:kilumen.audio.track,fps:s.fps,phase:s.phase,fx:kilumen.fx.state(),played:kilumen.audio.state().v2?.played,beds:kilumen.audio.state().v2?.beds,duck:kilumen.audio.duckFactor}})()");
