// Live-game helper for lane 2 checks: boots Kilumen V2 from a real save on a chosen map (URL params are stripped in this build).
import { freshSave } from '../../src/overworld/save.js';
import { sleep } from './browser.mjs';
export { sleep };
let booting = 0; const queue = [], BOOTS = 4; // booting is the heavy part: a few at a time finish sooner than all at once, and none times out
const boot = async (f) => { if (booting >= BOOTS) await new Promise((r) => queue.push(r)); else booting++; try { return await f(); } finally { if (queue.length) queue.shift()(); else booting--; } };
const allUp = async (ms = 60000) => { for (const t = Date.now(); booting && Date.now() - t < ms;) await sleep(100); }; // a game that boots takes frames from one that plays: timed presses start when every game is up
/** Half the frames of a 144 Hz screen (72; a 60 Hz screen keeps all 60): ten games side by side then leave each other room. Soaks that measure fps pass free: true. */
const CAP = "(()=>{const R=requestAnimationFrame.bind(window),C=cancelAnimationFrame.bind(window),m=new Map();let cur=0,n=0;window.requestAnimationFrame=(f)=>{const id=++n,g=(t)=>{if(t!==cur&&t-cur<13){m.set(id,R(g));return}cur=t;m.delete(id);f(t)};m.set(id,R(g));return id};window.cancelAnimationFrame=(id)=>{C(m.get(id));m.delete(id)}})()";
export async function openGame(br, base, { w = 1280, h = 800, map = 'route1', x = 30, y = 28, facing = 'down', min = 720, party = [{ species: 'rillop', level: 12 }], ls = {}, flags = [], free = false } = {}) {
  const p = await br.page(w, h), sv = freshSave(); sv.clock = { day: 3, min }; sv.pos = { map, x, y, facing }; sv.savedAt = Date.now(); sv.flags = flags;
  sv.party = party.map((c, i) => ({ uid: `t${i}`, nickname: null, warmth: 60, rt: null, xp: c.level ** 3, held: null, locked: false, variant: null, ...c }));
  const store = { 'kilumen_alpha_save.v1': JSON.stringify(sv), 'kilumen_alpha_notice_seen.v1': '1', ...ls };
  if (!free) await p.init(CAP);
  await p.init(`try{if(!sessionStorage.t){sessionStorage.t=1;const o=${JSON.stringify(store)};for(const k in o)localStorage.setItem('kilumenv2::'+k,o[k])}}catch{}`);
  if (!await boot(async () => { await p.goto(base + '/kilumen-v2/?sw=0'); return p.until('!!(window.kilumen?.ready && window.kilumen.uiReady && window.kilumen.audio && window.kilumen.fx)', 45000); })) throw new Error('boot timed out: ' + p.errors.slice(0, 3).join(' | '));
  await allUp(); await p.press('x'); await sleep(300); await p.evaluate('kilumen.ui.closeAll()'); await p.until('!kilumen.scene.fade && !kilumen.scene.busy', 8000); return p;
}
export const info = (p) => p.evaluate("(()=>{const s=kilumen.scene;return{map:s.map?.name,x:s.player.x,y:s.player.y,busy:!!s.busy,fade:!!s.fade,top:kilumen.ui.top?.scr||null,track:kilumen.audio.track,fps:s.fps,phase:s.phase,fx:kilumen.fx.state(),played:kilumen.audio.state().v2?.played,beds:kilumen.audio.state().v2?.beds,duck:kilumen.audio.duckFactor}})()");
