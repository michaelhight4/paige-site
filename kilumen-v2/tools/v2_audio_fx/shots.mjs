// Lane 2 review screenshots at 1280x800 and 1920x1080 -> shots/v2_audio_fx/. Run: node tools/v2_audio_fx/shots.mjs [1280x720 2560x1440 ...]
import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { serve, launch } from './browser.mjs'; import { openGame, info, sleep } from './game.mjs';
const OUT = fileURLToPath(new URL('../../shots/v2_audio_fx/', import.meta.url)); fs.mkdirSync(OUT, { recursive: true });
const SIZES = process.argv.slice(2).length ? process.argv.slice(2).map((a) => a.split('x').map(Number)) : [[1280, 800], [1920, 1080]];
const sv = await serve(); let bad = 0;
const run = async ([w, h, part]) => {
  const br = await launch(), S = (p, n) => p.shot(`${OUT}${n}_${w}x${h}.png`);
  try {
    const p = await openGame(br, sv.url, { w, h }); await p.evaluate('(()=>{kilumen.scene.hooks.onEncounterTile=null})()'); if (part === 'world') {
    await p.evaluate("(()=>{const w=kilumen.fx.world,o=w.land;w.land=function(...a){o.apply(w,a);const p=kilumen.scene.player;p.locked=true;setTimeout(()=>{p.locked=false},900);setTimeout(()=>{for(const k in w.L)w.L[k].freeze(1)},110)}})()"); // hold the puff still: a screenshot takes longer than the effect
    await p.down('ArrowDown'); for (let i = 0; i < 60 && !(await p.evaluate('kilumen.fx.world.stats.lands')); i++) { if (await p.evaluate('kilumen.fx.world.stats.hops')) await p.up('ArrowDown'); await sleep(20); } await sleep(150); await S(p, 'ledge_landing'); await p.up('ArrowDown'); // let go in mid-air: the player lands and stays on the dust
    await p.evaluate('kilumen.scene.setHour(23)'); await sleep(1500); await S(p, 'night_fireflies'); await p.evaluate('kilumen.scene.setHour(12)');
    await p.evaluate("(()=>{const w=kilumen.fx.wipe;w._mount('wild');w._paint(0.55)})()"); await sleep(100); await S(p, 'battle_wipe'); await sleep(500); await p.evaluate('kilumen.fx.wipe.remove()');
    await p.evaluate("import('/kilumen-v2/src/rtb/switch.js?v=v0.2.115-alpha').then((m)=>{void m.modeFlash('rt');for(const a of document.getAnimations())if(a.effect?.target?.closest?.('.rtb-flash')){a.pause();a.currentTime=150}})"); await S(p, 'mode_switch'); } else {
    await p.evaluate("(()=>{kilumen.ui.wild.openBattle({species:'cindrip',level:9})})()"); await p.until("kilumen.ui.top?.scr==='battle' && !document.querySelector('#b-cmds')?.hidden", 15000);
    for (const [n, beat, o, ms] of [['hit_grass', 'hit', { s: 'p1', el: 'grass', lost: 9, max: 30 }, 230], ['hit_crit_dark', 'hit', { s: 'p2', el: 'dark', lost: 24, max: 30, crit: true }, 330], ['hit_god', 'hit', { s: 'p2', el: 'god', lost: 14, max: 30, eff: 1 }, 260], ['hit_bird', 'hit', { s: 'p2', el: 'bird', lost: 6, max: 30 }, 260], ['heal', 'heal', { s: 'p1', n: 12 }, 260]]) {
      await p.evaluate(`(()=>{const B=kilumen.fx.battle;B.stop=function(){this.P.step(0.08);this.P.freeze(0.5);return Promise.resolve()};B.on('${beat}',{root:document.querySelector('.ui-battle'),...${JSON.stringify(o)}})})()`); await sleep(ms); await S(p, n); await sleep(900); } }
    const i = await info(p); console.log(w, part, 'fps', i.fps, 'errors', p.errors); bad += p.errors.length;
  } finally { await br.close(); }
};
try { await Promise.all(SIZES.flatMap(([w, h]) => [[w, h, 'world'], [w, h, 'battle']]).map(run)); } finally { sv.close(); } process.exit(bad ? 1 : 0);
