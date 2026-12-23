// Lane 2 filmstrips: plays the longer sequences in the real game and saves a contact sheet of what the player sees, in order.
// Run: node tools/v2_audio_fx/film.mjs [caught breakout evolve faint levelup sendout heal ...] [--size 1280x800] [--out folder]   (default: shots/v2_audio_fx/)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve, launch } from './browser.mjs'; import { openGame, sleep } from './game.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv.splice(i, 2)[1]; };
const [W, H] = opt('--size', '1280x800').split('x').map(Number), OUT = opt('--out', fileURLToPath(new URL('../../shots/v2_audio_fx/', import.meta.url)));
const battle = async (p) => { await p.evaluate("(()=>{kilumen.ui.wild.openBattle({species:'cindrip',level:9})})()"); if (!await p.until("kilumen.ui.top?.scr==='battle' && !document.querySelector('#b-cmds')?.hidden", 15000)) throw new Error('no battle'); };
const beat = (name, o) => `kilumen.fx.battle.on('${name}',{root:document.querySelector('.ui-battle'),...${JSON.stringify(o)}})`;
const capture = (caught) => `kilumen.ui.fx.catchFx(document.querySelector('.ui-battle'),{foe:document.querySelector('#p2-mon'),ally:document.querySelector('#p1-mon'),name:'Cindrip',pulses:3,caught:${caught},el:'fire'})`;
/** name -> { battle, run (expression, may be a promise), ms (how long to film), from (first frame shown, ms), frames } */
const CLIPS = {
  caught: { battle: 1, run: capture(true) + ".then(()=>kilumen.fx.battle.on('caught',{root:document.querySelector('.ui-battle'),s:'p2'}))", from: 5400, ms: 7400, frames: 16 }, breakout: { battle: 1, run: capture(false) + ".then(()=>kilumen.fx.battle.on('breakout',{root:document.querySelector('.ui-battle'),s:'p2'}))", from: 4800, ms: 7000, frames: 16 },
  evolve: { run: "kilumen.ui.fx.evolveFx({from:'cindrip',hold:1500})", ms: 6500, frames: 20 }, evolve_stop: { run: "kilumen.ui.fx.evolveFx({from:'cindrip',hold:1000,cancel:true})", ms: 5000, frames: 16 },
  evolve_water: { run: "kilumen.ui.fx.evolveFx({from:'rillop',hold:1500})", ms: 6500, frames: 20 },
  faint: { battle: 1, run: beat('faint', { s: 'p2' }), ms: 1200, frames: 12 }, levelup: { battle: 1, run: beat('levelup', { s: 'p1' }), ms: 1400, frames: 12 }, sendout: { battle: 1, run: beat('sendout', { s: 'p1' }), ms: 1100, frames: 12 },
  stat_up: { battle: 1, run: beat('boost', { s: 'p1', up: true }), ms: 1100, frames: 8 }, stat_down: { battle: 1, run: beat('boost', { s: 'p2', up: false }), ms: 1100, frames: 8 }, drowsy: { battle: 1, run: beat('status', { s: 'p2', status: 'drowsy' }), ms: 1400, frames: 8 }, scorched: { battle: 1, run: beat('status', { s: 'p2', status: 'scorched' }), ms: 1200, frames: 8 },
  mode_switch: { run: "import('/kilumen-v2/src/rtb/switch.js?v=v0.2.115-alpha').then((m)=>m.modeFlash('rt'))", ms: 620, frames: 8 },
  boulder: { at: { map: 'greystone_b1', x: 30, y: 18, facing: 'up' }, run: "(()=>{const s=kilumen.scene;s.log.push({tick:s.tick,type:'boulder',from:[30,17],to:[31,17]})})()", ms: 700, frames: 8 },
  summit: { at: { map: 'fin_lab1_now', x: 12, y: 11 }, run: "(async()=>{const f=kilumen.scene.r9fx;f.active=true;f.grown=false;f.preload();f.cloud=1;f.row=0;await f.pan(f.centre(),300);f.sfx('cloud_part');const s=f.shake(1400,9);await f.tween(2400,(e)=>{f.cloud=1-e;f.light=e});await s;f.row=1;await f.flashOut('200,160,255',140,700,'guardian',()=>{f.grown=true;f.row=2;kilumen.scene.camFocus=f.centre()});await f.shake(500,6)})()", ms: 5200, frames: 16 },
};
/** evolve:<species> films any other evolution, so each element's particles can be looked at. */
const clip = (n) => CLIPS[n] || (/^evolve:\w+$/.test(n) ? { ...CLIPS.evolve, run: `kilumen.ui.fx.evolveFx({from:'${n.slice(7)}',hold:900})`, ms: 5600, frames: 12 } : null);
const names = argv.length ? argv : ['caught', 'breakout', 'evolve'], sv = await serve(); fs.mkdirSync(OUT, { recursive: true }); let bad = 0;
/** Contact sheet drawn in the browser: no image library needed. */
async function sheet(br, file, frames, t0) {
  const p = await br.page(400, 300), cols = 4, w = 480, h = Math.round((w * H) / W);
  const url = await p.evaluate(async (fr, cols, w, h) => { const c = document.createElement('canvas'); c.width = cols * w; c.height = Math.ceil(fr.length / cols) * h; const g = c.getContext('2d'); g.font = '16px monospace';
    for (let i = 0; i < fr.length; i++) { const im = new Image(); im.src = 'data:image/jpeg;base64,' + fr[i].d; await im.decode(); const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(im, x, y, w, h); g.fillStyle = '#000'; g.fillRect(x, y, 74, 20); g.fillStyle = '#fff'; g.fillText(fr[i].t + ' ms', x + 4, y + 15); }
    return c.toDataURL('image/png').split(',')[1]; }, frames.map((f) => ({ d: f.data, t: Math.max(0, Math.round(f.t - t0)) })), cols, w, h);
  fs.writeFileSync(file, Buffer.from(url, 'base64'));
}
const jobs = [...names];
await Promise.all([0, 1, 2].map(async () => { let n; while ((n = jobs.shift())) { const C = clip(n), br = await launch(); try {
  if (!C) throw new Error('unknown clip'); const p = await openGame(br, sv.url, { w: W, h: H, ...C.at }); await p.evaluate('(()=>{kilumen.scene.hooks.onEncounterTile=null})()'); if (C.battle) await battle(p); await sleep(400);
  const all = await p.film(async () => { await p.evaluate(`(()=>{window._t0=performance.timeOrigin+performance.now();window._cues=[];const a=kilumen.audio,o=a.sfx;a.sfx=function(id,...r){_cues.push([id,Math.round(performance.timeOrigin+performance.now()-_t0)]);return o.call(this,id,...r)};void (${C.run})})()`); await sleep(C.ms); });
  const t0 = await p.evaluate('_t0'), pick = []; for (let i = 0; i < C.frames; i++) { const a = C.from || 0, want = t0 + a + ((C.ms - a) * i) / (C.frames - 1); let b = all[0]; for (const f of all) if (f.t <= want + 8) b = f; if (b) pick.push(b); }
  await sheet(br, path.join(OUT, `film_${n.replace(':', '_')}_${W}x${H}.png`), pick, t0); console.log(n, all.length, 'frames, cues', JSON.stringify(await p.evaluate('_cues')), 'errors', p.errors); bad += p.errors.length;
} catch (e) { bad++; console.log('FAIL', n, e.message); } finally { await br.close(); } } }));
sv.close(); process.exit(bad ? 1 : 0);
