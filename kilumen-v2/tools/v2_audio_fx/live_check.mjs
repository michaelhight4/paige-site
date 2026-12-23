// Lane 2 live check: plays the places and moments a unit test cannot, in the real game, and asserts which cues / beds / music fired.
// Run: node tools/v2_audio_fx/live_check.mjs   (six browsers side by side)
import { serve, launch } from './browser.mjs'; import { openGame, sleep } from './game.mjs';
const only = process.argv[2]; // optional: run one map
const sv = await serve(), jobs = []; let bad = 0;
const ok = (c, name, got) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : JSON.stringify(got)); };
const V = (p) => p.evaluate('kilumen.audio.state().v2'), played = async (p, id) => (await V(p)).played[id] || 0;
const at = (map, x, y, o, fn) => (!only || only === map) && jobs.push(async (br) => { const p = await openGame(br, sv.url, { map, x, y, ...o }); try { await p.press('ArrowDown', 30); await sleep(1300); await fn(p); ok(!p.errors.length, `${map}: no console errors`, p.errors.slice(0, 3)); } catch (e) { ok(false, map, e.message); } finally { await p.send('Page.close').catch(() => {}); } });
const place = (p) => p.evaluate('({track:kilumen.audio.track,amb:kilumen.fx.world.state().ambient,beds:Object.keys(kilumen.audio.state().v2.beds),space:kilumen.audio.state().v2.space,map:kilumen.scene.map.name})');
const heard = (p, id, ms = 6000) => p.until((id) => (kilumen.audio.state().v2.played[id] || 0) > 0, ms, id);
{
  at('shop_lanternport', 6, 6, {}, async (p) => { const s = await place(p); ok(s.track === 'interior' && s.space === 'room' && !s.beds.includes('wind') && !s.amb.includes('leaf'), 'town shop sounds and looks like a room', s);
    await p.evaluate("kilumen.scene.systems.wallet.add(5000);kilumen.ui.open('sys_shop',{})"); await sleep(500); await p.press('ArrowRight'); await sleep(200); ok(await played(p, 'tab'), 'shop: tab switch', await V(p));
    const r = await p.evaluate("(()=>{const s=kilumen.scene.systems.makeShop(),id=s.stock()[0].id;return [s.buy(id,1).ok,s.buy('nope',1).ok]})()"); ok(r[0] && !r[1] && await played(p, 'coin') && await played(p, 'error'), 'shop: buy rings, refusal buzzes', r); await p.evaluate('kilumen.ui.closeAll()');
    await p.down('ArrowDown'); ok(await heard(p, 'door_shop'), 'shop door chimes on the way out', await V(p)); await p.up('ArrowDown'); });
  at('lanternport_hall_int', 9, 3, {}, async (p) => { const s = await place(p); ok(s.track === 'hall' && s.space === 'hall', "Masters' hall music", s); });
  at('aurelith_cave_e', 6, 4, {}, async (p) => { const s = await place(p); ok(s.track === 'cave' && s.space === 'cave' && s.amb.includes('glint'), 'cave music and echo', s); });
  at('r9_cloudway', 7, 5, {}, async (p) => { const s = await place(p); ok(s.amb.includes('flake') && !s.amb.includes('petal'), 'snowfield has snow, not petals', s); });
  at('route1', 30, 28, { flags: ['has_bike', 'has_run_shoes'] }, async (p) => {
    await p.evaluate('kilumen.scene.hooks.onEncounterTile=null;kilumen.scene.toggleBike()'); await p.down('ArrowLeft'); await sleep(1500); await p.up('ArrowLeft'); ok(await played(p, 'bike_bell') && await played(p, 'bike'), 'bike bell and wheels', await V(p)); await p.evaluate('kilumen.scene.toggleBike()');
    await p.evaluate("(()=>{const s=kilumen.scene,it=s.map.items.find(i=>!i.hidden);s.systems.pickup(it)})()"); ok(await heard(p, 'pickup'), 'found item', await V(p)); for (let i = 0; i < 4; i++) { await p.press('z'); await sleep(250); }
    await p.evaluate("kilumen.fx.jingle('badge')"); ok(await played(p, 'badge'), 'badge jingle'); await sleep(100); ok(await p.evaluate('kilumen.audio.duckFactor<1'), 'badge: music steps back');
    await p.evaluate('(()=>{const w=kilumen.fx.world,s=kilumen.scene,c=s.map.code;s.map.code=()=>3;try{w.land(400,400,5,5)}finally{s.map.code=c}})()'); ok(await played(p, 'land_water') && await p.evaluate("kilumen.fx.world.L.under.list.some(q=>q.shape==='ring')"), 'water landing: splash and ring'); });
  at('house_1f', 10, 4, { facing: 'up' }, async (p) => { await p.down('ArrowUp'); ok(await heard(p, 'stairs') && !(await played(p, 'door')), 'house stairs sound like stairs', await V(p)); await p.up('ArrowUp'); });
  at('route_east', 36, 11, { facing: 'up' }, async (p) => { await p.down('ArrowUp'); ok(await heard(p, 'warp') && !(await played(p, 'door')), 'cave mouth: no door creak', await V(p)); await p.up('ArrowUp'); });
  at('route1', 20, 28, { facing: 'up' }, async (p) => { await p.evaluate("kilumen.scene.player.place(20,28,'up')"); await p.press('ArrowUp', 90); ok(await heard(p, 'spotted'), 'trainer spots you when you stop in view', await p.evaluate('[kilumen.scene.player.x,kilumen.scene.player.y]')); });
  at('route1', 21, 18, { facing: 'right', flags: ['got_fishing_rod'] }, async (p) => { await p.evaluate("kilumen.scene.systems.bag.add('fishing_rod',1);kilumen.scene.player.facing='right'"); await p.press('z'); await sleep(700); for (let i = 0; i < 4 && !(await played(p, 'plop')); i++) { await p.press('z'); await sleep(1300); } ok(await heard(p, 'plop'), 'fishing: the line lands', await V(p)); });
  at('station_int', 9, 9, {}, async (p) => { await p.evaluate("(()=>{kilumen.rail.ride?.('saltmere')})()"); ok(await p.until("kilumen.scene.log.some(e=>e.type==='rail')", 12000) && await heard(p, 'warp'), 'rail ride arrives', { api: await p.evaluate('Object.keys(kilumen.rail||{})') }); });
  // the game's own evolution scene: one runs to the end, one is stopped with B
  for (const stop of [false, true]) at('route1', 30, 28, { min: stop ? 720 : 700 }, async (p) => { const T = stop ? 'evolution stopped' : 'evolution'; await p.evaluate("kilumen.scene.evolution.force(kilumen.scene.party[0],'brookhorn')");
    ok(await heard(p, 'evolve_pulse', 9000), T + ': the hold pulses', await V(p)); ok(await p.evaluate('kilumen.audio.duckFactor<0.5'), T + ': music steps back'); if (stop) for (let i = 0; i < 12 && !(await played(p, 'evolve_stop')); i++) { await p.press('x', 60); await sleep(120); }
    ok(await heard(p, stop ? 'evolve_stop' : 'evolve_reveal', 6000), T + ': its own sound', await V(p)); if (!stop) { ok(await heard(p, 'evolve_done') && await p.evaluate("kilumen.fx.evo.P.count>20"), T + ': jingle and burst together'); await sleep(1500); ok(await played(p, 'evolve_done') === 1, T + ': jingle once'); } else await sleep(1300);
    for (let i = 0; i < 25 && await p.evaluate('kilumen.scene.busy||kilumen.scene.evolution.running'); i++) { await p.press('z'); await sleep(250); } await sleep(4200);
    ok(await p.evaluate((sp) => kilumen.scene.party[0].species === sp && !document.querySelector('canvas.v2-evo') && kilumen.audio.duckFactor === 1, stop ? 'rillop' : 'brookhorn'), T + ': right form, screen clean, music back', await p.evaluate('[kilumen.scene.party[0].species,kilumen.audio.duckFactor]')); });
  // real crystals from the pack (full HP: almost always breaks free; worn out: almost always caught): the burst is at the crystal (left half) and is not repeated by the battle's own beat
  for (const item of ['dominance_crystal', 'apex_crystal']) at('route1', 30, 28, {}, async (p) => { await p.evaluate("(()=>{const s=kilumen.scene;s.hooks.onEncounterTile=null;const g=s.systems.bag;g.add('" + item + "',9);window._b=[];const B=kilumen.fx.battle,o=B.emit;B.emit=function(s,l,q){if(/caught|breakout|reform|absorb/.test(this.log.at(-1)))_b.push([this.log.at(-1),q?.at?Math.round(q.at.x/innerWidth*100):null]);return o.call(this,s,l,q)};kilumen.ui.wild.openBattle({species:'cindrip',level:3})})()");
    await p.until("kilumen.ui.top?.scr==='battle' && !document.querySelector('#b-cmds')?.hidden", 15000); await p.press('ArrowRight'); await sleep(150); await p.press('z'); await sleep(400);
    if (item === 'apex_crystal') await p.evaluate('(()=>{const o=Math.pow;Math.pow=()=>0;const t=setInterval(()=>{if(kilumen.audio.state().v2.played.cap_raise){Math.pow=o;clearInterval(t)}},20)})()'); await p.press('z'); // test page only: the catch roll sees a worn-out foe (95%), so a success gets played too
    const end = await p.until("(kilumen.audio.state().v2.played.catch||0)+(kilumen.audio.state().v2.played.cap_break||0)>0", 15000); await sleep(2500); const b = await p.evaluate('_b'), won = await played(p, 'catch');
    ok(end && b[0]?.[0] === 'absorb' && b[1]?.[0] === (won ? 'caught' : 'breakout') && b[1][1] < 50 && b.length === (won ? 2 : 3), 'capture: ' + (won ? 'caught' : 'broke free') + ', burst at the crystal, once', b); });
  await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { const br = await launch(); try { for (let j; (j = jobs.shift());) await j(br); } finally { await br.close(); } }));
}
sv.close();
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
