// Lane 2 longer checks in the real game, side by side, about a minute: a full fish catch, the core loop on a gamepad only,
// and a soak (random keys, menus, battles, map changes) that watches for errors and for voices / particles / beds that pile up.
// Run: node tools/v2_audio_fx/deep_check.mjs [fish|pad|soak|long]   (long: four different soaks of 100 s side by side, not part of the normal run)
import { serve, launch } from './browser.mjs'; import { openGame, sleep } from './game.mjs';
const only = process.argv[2], sv = await serve(); let bad = 0;
const ok = (c, name, got) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', name, c && got === undefined ? '' : JSON.stringify(got)); };
const count = (p, id) => p.evaluate((id) => kilumen.audio.state().v2.played[id] || 0, id);
const battleUp = "kilumen.ui.top?.scr==='battle'";

async function fish(br) {
  const p = await openGame(br, sv.url, { map: 'route1', x: 21, y: 18, facing: 'right', flags: ['got_fishing_rod'] });
  await p.evaluate("(()=>{const s=kilumen.scene;s.systems.bag.add('fishing_rod',1);s.player.facing='right';window._fish=[];const o=s.log.push;s.log.push=function(...e){for(const x of e)if(/^fish/.test(x.type))_fish.push(x);return o.apply(this,e)}})()");
  let hooked = false;
  for (let n = 0; n < 6 && !hooked; n++) { // a cast can end without a bite: cast again
    const seen = await p.evaluate('_fish.filter(e=>e.type==="fish_result").length'), before = await count(p, 'land_water');
    for (let i = 0; i < 12 && await p.evaluate((k) => _fish.filter((e) => e.type === 'fish_cast').length <= k, seen); i++) { await p.press('z'); await sleep(250); }
    await p.until((b, k) => (kilumen.audio.state().v2.played.land_water || 0) > b || _fish.filter((e) => e.type === 'fish_result').length > k, 9000, before, seen);
    if (await count(p, 'land_water') > before) await p.press('z');
    await p.until((k) => _fish.filter((e) => e.type === 'fish_result').length > k, 6000, seen); hooked = await p.evaluate('_fish.at(-1)?.result==="hooked"');
  }
  ok(hooked && await count(p, 'land_water') && await count(p, 'catch'), 'fishing: bite splash, hook, catch sound', await p.evaluate('_fish.slice(-2)'));
  let up = false; for (let i = 0; i < 25 && !(up = await p.evaluate(battleUp)); i++) { await p.press('z'); await sleep(300); }
  ok(up && await p.until("kilumen.audio.track==='battle' || /battle/.test(kilumen.audio.track||'')", 5000), 'fishing: the battle opens with battle music', await p.evaluate('kilumen.audio.track')); return p;
}

async function pad(br) {
  const p = await openGame(br, sv.url, { map: 'route1', x: 30, y: 28, party: [{ species: 'rillop', level: 40 }] });
  await p.evaluate("(()=>{window._pad={index:0,id:'test pad',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[_pad];kilumen.scene.hooks.onEncounterTile=null})()");
  const btn = async (i, ms = 70) => { await p.evaluate((i) => { _pad.buttons[i] = { pressed: true, value: 1 }; }, i); await sleep(ms); await p.evaluate((i) => { _pad.buttons[i] = { pressed: false, value: 0 }; }, i); await sleep(130); };
  const x0 = await p.evaluate('kilumen.scene.player.x'); await sleep(200); await p.evaluate('_pad.axes[0]=-1'); await sleep(1200); await p.evaluate('_pad.axes[0]=0'); await sleep(300);
  ok(await p.evaluate('kilumen.scene.player.x') < x0 && await p.evaluate('kilumen.fx.world.stats.steps') > 0, 'gamepad: stick walks, steps sound');
  await btn(9); if (!await p.until('kilumen.ui.active', 1500)) { console.log('KNOWN gamepad: Start does not open the menu (src/ui/ui.js polls Start only while a menu is open; lane 3)'); await p.evaluate("kilumen.ui.requestOpen('phone')"); }
  ok(await p.until('kilumen.ui.active', 3000) && await count(p, 'open'), 'gamepad: menu open sound'); await sleep(400); await btn(13); ok(await count(p, 'cursor'), 'gamepad: cursor sound'); await btn(1); ok(await p.until('!kilumen.ui.active', 3000) && await count(p, 'close'), 'gamepad: B closes it');
  const full = await p.evaluate("(()=>{const E=kilumen.audio.v2,keep=E.voices,g={gain:{setTargetAtTime(){}}},end=E.ctx.currentTime+9,n=(k)=>E.played[k]||0,a=[n('crit'),n('step_ice')];E.voices=[...Array.from({length:27},()=>({id:'catch',g,end})),{id:'step_grass',g,end}];const r=[E.play('crit'),E.play('step_ice')],v=E.voices.length;E.voices=keep;return{r,crit:n('crit')-a[0],step:n('step_ice')-a[1],v}})()");
  ok(full.r[0] && full.r[1] && full.crit === 1 && full.step === 0 && full.v === 28, 'voice limit: a hit replaces a footstep, a footstep waits', full);
  await p.evaluate("(()=>{kilumen.ui.wild.openBattle({species:'cindrip',level:4})})()"); ok(await p.until(battleUp, 10000), 'gamepad: battle opens');
  for (let i = 0; i < 90 && await p.evaluate(battleUp); i++) await btn(0);
  ok(!(await p.evaluate(battleUp)) && await count(p, 'victory') && await count(p, 'faint'), 'gamepad: A alone wins the battle, victory plays', await p.evaluate('kilumen.fx.battle.log.slice(-6)')); return p;
}

async function soak(br, seconds = 50, seed = 9) {
  const p = await openGame(br, sv.url, { map: 'route1', x: 30, y: 28, party: [{ species: 'rillop', level: 60 }], w: 1920, h: 1080, free: true });
  const MAPS = [['route1', 30, 28, 23], ['house_1f', 10, 4, 12], ['aurelith_cave_e', 6, 4, 12], ['r9_cloudway', 7, 5, 6], ['route_east', 36, 12, 19]], DIR = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], S = [], t0 = Date.now(); let n = 0, fights = 0;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  while (Date.now() - t0 < seconds * 1000) {
    const [m, x, y, h] = MAPS[n % MAPS.length]; await p.evaluate((m, x, y, h) => { kilumen.ui.closeAll(); kilumen.scene.setHour(h); kilumen.scene.startWarp({ map: m, x, y, facing: 'down' }, 'dev'); }, m, x, y, h); await p.until((m) => kilumen.scene.map?.name === m && !kilumen.scene.fade, 6000, m);
    for (let i = 0; i < 6; i++) { const k = DIR[Math.floor(r() * 4)]; await p.press(k, 250 + r() * 350); if (r() < 0.2) { await p.press('Escape'); await sleep(200); await p.press('ArrowDown'); await p.press('Escape'); } }
    if (n % 2 === 0) { await p.evaluate("(()=>{if(!kilumen.scene.busy)kilumen.ui.wild.openBattle({species:'cindrip',level:3})})()"); if (await p.until(battleUp, 4000)) { fights++; for (let i = 0; i < 50 && await p.evaluate(battleUp); i++) await p.press('z', 40); } }
    S.push(await p.evaluate("(()=>{const f=kilumen.fx.state(),a=kilumen.audio.state().v2;return{map:kilumen.scene.map.name,fps:Math.round(kilumen.scene.fps),parts:f.world.under+f.world.over+f.world.top,voices:a.voices,beds:Object.values(a.beds).filter(v=>v>0).length,cv:document.querySelectorAll('canvas.v2-bfx,canvas.v2-wipe').length,nums:document.querySelectorAll('.v2-num').length,duck:kilumen.audio.duckFactor,heap:Math.round(performance.memory.usedJSHeapSize/1e6),fail:a.fail}})()")); n++;
  }
  const max = (k) => Math.max(...S.map((s) => s[k])); console.log('     soak', { rounds: n, fights, fps: S.map((s) => s.fps).join(' '), heapMB: S.map((s) => s.heap).join(' '), voices: max('voices'), particles: max('parts') });
  ok(max('voices') <= 28 && max('parts') < 1000 && max('beds') <= 6 && max('nums') < 12 && S.every((s) => !s.fail), 'soak: nothing piles up', S.at(-1));
  await p.evaluate('kilumen.ui.closeAll()'); await sleep(5000); ok(await p.evaluate("kilumen.audio.duckFactor===1 && !document.querySelector('canvas.v2-wipe') && !document.querySelector('.v2-num')"), 'soak: music level and screen are clean afterwards'); return p;
}

const jobs = only === 'long' ? [3, 17, 101, 977].map((s) => ['soak ' + s, (br) => soak(br, 100, s)]) : Object.entries({ fish, pad, soak }).filter(([k]) => !only || k === only);
try { await Promise.all(jobs.map(async ([name, f]) => { const br = await launch(); try { const p = await f(br); ok(!p.errors.length, `${name}: no console errors`, p.errors.length ? p.errors.slice(0, 3) : undefined); } catch (e) { ok(false, name, e.message); } finally { await br.close(); } })); } finally { sv.close(); }
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
