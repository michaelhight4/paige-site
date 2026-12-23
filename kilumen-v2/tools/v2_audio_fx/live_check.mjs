// Lane 2 live check: plays the places and moments a unit test cannot, in the real game, and asserts which cues / beds / music fired.
// Run: node tools/v2_audio_fx/live_check.mjs
import { serve, launch } from './browser.mjs'; import { openGame, sleep } from './game.mjs';
const sv = await serve(), br = await launch(); let bad = 0;
const ok = (c, name, got) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : JSON.stringify(got)); };
const V = (p) => p.evaluate('kilumen.audio.state().v2'), played = async (p, id) => (await V(p)).played[id] || 0;
const at = async (map, x, y, o, fn) => { const p = await openGame(br, sv.url, { map, x, y, ...o }); try { await p.press('ArrowDown', 30); await sleep(1300); await fn(p); ok(!p.errors.length, `${map}: no console errors`, p.errors.slice(0, 3)); } catch (e) { ok(false, map, e.message); } finally { await p.send('Page.close').catch(() => {}); } };
const place = (p) => p.evaluate('({track:kilumen.audio.track,amb:kilumen.fx.world.state().ambient,beds:Object.keys(kilumen.audio.state().v2.beds),space:kilumen.audio.state().v2.space,map:kilumen.scene.map.name})');
const heard = (p, id, ms = 6000) => p.until((id) => (kilumen.audio.state().v2.played[id] || 0) > 0, ms, id);
try {
  await at('shop_lanternport', 6, 6, {}, async (p) => { const s = await place(p); ok(s.track === 'interior' && s.space === 'room' && !s.beds.includes('wind') && !s.amb.includes('leaf'), 'town shop sounds and looks like a room', s);
    await p.evaluate("kilumen.scene.systems.wallet.add(5000);kilumen.ui.open('sys_shop',{})"); await sleep(500); await p.press('ArrowRight'); await sleep(200); ok(await played(p, 'tab'), 'shop: tab switch', await V(p));
    const r = await p.evaluate("(()=>{const s=kilumen.scene.systems.makeShop(),id=s.stock()[0].id;return [s.buy(id,1).ok,s.buy('nope',1).ok]})()"); ok(r[0] && !r[1] && await played(p, 'coin') && await played(p, 'error'), 'shop: buy rings, refusal buzzes', r); await p.evaluate('kilumen.ui.closeAll()');
    await p.down('ArrowDown'); ok(await heard(p, 'door_shop'), 'shop door chimes on the way out', await V(p)); await p.up('ArrowDown'); });
  await at('lanternport_hall_int', 9, 3, {}, async (p) => { const s = await place(p); ok(s.track === 'hall' && s.space === 'hall', "Masters' hall music", s); });
  await at('aurelith_cave_e', 6, 4, {}, async (p) => { const s = await place(p); ok(s.track === 'cave' && s.space === 'cave' && s.amb.includes('glint'), 'cave music and echo', s); });
  await at('r9_cloudway', 7, 5, {}, async (p) => { const s = await place(p); ok(s.amb.includes('flake') && !s.amb.includes('petal'), 'snowfield has snow, not petals', s); });
  await at('route1', 30, 28, { flags: ['has_bike', 'has_run_shoes'] }, async (p) => {
    await p.evaluate('kilumen.scene.hooks.onEncounterTile=null;kilumen.scene.toggleBike()'); await p.down('ArrowLeft'); await sleep(1500); await p.up('ArrowLeft'); ok(await played(p, 'bike_bell') && await played(p, 'bike'), 'bike bell and wheels', await V(p)); await p.evaluate('kilumen.scene.toggleBike()');
    await p.evaluate("(()=>{const s=kilumen.scene,it=s.map.items.find(i=>!i.hidden);s.systems.pickup(it)})()"); ok(await heard(p, 'pickup'), 'found item', await V(p)); for (let i = 0; i < 4; i++) { await p.press('z'); await sleep(250); }
    await p.evaluate("kilumen.fx.jingle('badge')"); ok(await played(p, 'badge'), 'badge jingle'); await sleep(100); ok(await p.evaluate('kilumen.audio.duckFactor<1'), 'badge: music steps back');
    await p.evaluate('(()=>{const w=kilumen.fx.world,s=kilumen.scene,c=s.map.code;s.map.code=()=>3;try{w.land(400,400,5,5)}finally{s.map.code=c}})()'); ok(await played(p, 'land_water') && await p.evaluate("kilumen.fx.world.L.under.list.some(q=>q.shape==='ring')"), 'water landing: splash and ring'); });
} finally { await br.close(); sv.close(); }
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
