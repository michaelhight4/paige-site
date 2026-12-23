// Lane 2 live check: screens outside the main menu loop: choice boxes, starter pick, name + model, train list, feeder tabs and plots, rests without
// the machine, the companion joining, credits music. Real game, side by side, about half a minute. Run: node tools/v2_audio_fx/screens_check.mjs [name]
import { serve, launch } from './browser.mjs'; import { openGame, sleep } from './game.mjs';
const limit = setTimeout(() => { console.log('FAIL time limit'); process.exit(2); }, 90000); limit.unref();
const only = process.argv[2], sv = await serve(), jobs = []; let bad = 0;
const ok = (c, name, got) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : JSON.stringify(got)); };
const V = (p) => p.evaluate('kilumen.audio.state().v2.played'), N = async (p, id) => (await V(p))[id] || 0;
const at = (name, o, f) => (!only || name === only) && jobs.push(async () => { const br = await launch(); try { const p = await openGame(br, sv.url, o); await p.evaluate('kilumen.scene.hooks.onEncounterTile=null'); await f(p, name); ok(!p.errors.length, name + ': no console errors', p.errors.slice(0, 3)); } catch (e) { ok(false, name, e.message); } finally { await br.close(); } });
/** Do something, then wait until the cue has played once more than before. */
const step = async (p, name, cue, f) => { const was = await N(p, cue); await f(); ok(await p.until((id, was) => (kilumen.audio.state().v2.played[id] || 0) > was, 3000, cue, was), name, { cue, v: await V(p) }); };
/** A real mouse click in the middle of an element. */
const click = async (p, sel) => { const r = await p.evaluate((sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, sel); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, ...r, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }); };

at('choice', {}, async (p, n) => {
  await p.evaluate("kilumen.ui.open('sys_party')"); await sleep(400); const ask = () => p.evaluate("(()=>{window._r=null;kilumen.ui.ask('party',['Test'],['One','Two']).then(i=>{_r=i})})()");
  await ask(); await sleep(250); await step(p, n + ': moving', 'cursor', () => p.press('ArrowDown')); await step(p, n + ': choosing', 'select', () => p.press('z')); ok(await p.until('_r===1', 1500), n + ': the answer is the row that was lit', await p.evaluate('_r'));
  await ask(); await sleep(250); await step(p, n + ': cancelling', 'back', () => p.press('x')); ok(await p.until('_r===-1', 1500), n + ': cancelled', await p.evaluate('_r'));
  await ask(); await sleep(250); await step(p, n + ': a mouse click', 'select', () => click(p, '.ui-modal [data-m="0"]')); ok(await p.until('_r===0', 1500), n + ': the clicked row', await p.evaluate('_r')); });
at('starter', {}, async (p, n) => {
  await p.evaluate("(async()=>{const {StarterPicker}=await import('/kilumen-v2/src/overworld/starter_pick.js?v=v0.2.115-alpha'),i=kilumen.scene.intro;i.picker=new StarterPicker(document);window._r='open';i.picker.open(['cindrip','rillop','tumbloam'],0,{}).then(k=>{_r=k})})()"); await p.until("_r==='open'", 3000); await sleep(300);
  await step(p, n + ': looking at the next one', 'cursor', () => p.press('ArrowRight')); const c = await N(p, 'kilu_cry'); await step(p, n + ': choosing', 'select', () => p.press('z')); ok(await p.until('_r===1', 1500), n + ': the lit one', await p.evaluate('_r')); ok(await p.until((c) => (kilumen.audio.state().v2.played.kilu_cry || 0) > c, 2000, c), n + ': it answers', await V(p));
  await p.evaluate("(()=>{_r='open';kilumen.scene.intro.picker.open(['cindrip','rillop'],0,{}).then(k=>{_r=k})})()"); await sleep(300); await step(p, n + ': backing out', 'back', () => p.press('x')); });
at('name', {}, async (p, n) => {
  await p.evaluate('void kilumen.scene.opening2.identity()'); await p.until("!!document.querySelector('.open2-id input')", 4000); await sleep(200); await step(p, n + ': name entered', 'select', () => p.press('Enter')); await p.until("!!document.querySelector('.open2-id .card')", 3000); await sleep(400);
  await step(p, n + ': other model', 'cursor', () => p.press('ArrowRight')); await step(p, n + ': model chosen', 'select', () => p.press('Enter')); ok(await p.until("!document.querySelector('.open2-id')", 5000), n + ': closes'); });
at('train', { map: 'station_int', x: 9, y: 9, flags: ['has_rail_pass', 'rail_pass', 'visited_saltmere'] }, async (p, n) => {
  await p.until('!!kilumen.rail', 9000); const api = await p.evaluate('Object.keys(kilumen.rail)'); await p.evaluate("(()=>{const s=kilumen.scene;s.flags.has=(h=>k=>/^(kilumen|saveLocked)/.test(k)?h(k):true)(s.flags.has.bind(s.flags));void kilumen.rail.openMenu()})()"); ok(await p.until("!!document.querySelector('#rail-ov li')", 4000), n + ': the list opens', api); ok(await N(p, 'open'), n + ': opening', await V(p));
  await step(p, n + ': next stop', 'cursor', () => p.press('ArrowDown')); await step(p, n + ': closing', 'back', () => p.press('Escape')); ok(await p.evaluate("!document.querySelector('#rail-ov')"), n + ': closed'); });
at('feeder', {}, async (p, n) => {
  await p.until('!!kilumen.feeds', 9000); await p.evaluate("(async()=>{const L=await import('/kilumen-v2/src/feeds/logic.js?v=v0.2.115-alpha');window._L=L;kilumen.scene.systems.bag.add(L.seedItem(L.FRUIT_IDS[0]),2)})()"); await step(p, n + ': opens', 'open', () => p.evaluate("void kilumen.feeds.open('feed')"));
  await step(p, n + ': other tab', 'tab', () => click(p, '#feeds-ov [data-tab=grow]')); await step(p, n + ': planting', 'dig', () => click(p, '#feeds-ov [data-plant]'));
  await p.evaluate('(()=>{const d=Date.now;Date.now=()=>d()+9e8})()'); ok(await p.until("!!document.querySelector('#feeds-ov [data-harvest]')", 4000), n + ': ripe'); await step(p, n + ': harvest', 'pickup', () => click(p, '#feeds-ov [data-harvest]')); await step(p, n + ': closes', 'close', () => p.press('Escape')); });
at('rests', {}, async (p, n) => {
  await step(p, n + ': no machine', 'heal', () => p.evaluate("(()=>{const s=kilumen.scene;s.log.push({tick:s.tick,type:'heal',branch:'arena_rest'})})()")); ok(await p.evaluate('kilumen.audio.duckFactor<1'), n + ': music steps back'); await sleep(2800); const h = await N(p, 'heal');
  await p.evaluate("(async()=>{const s=kilumen.scene;await kilumen.ui.fx.healFx(s,1);s.log.push({tick:s.tick,type:'heal',branch:'x'})})()"); await sleep(400); ok(await N(p, 'heal') === h + 1, n + ': with the machine, once', [h, await N(p, 'heal')]);
  const c = await N(p, 'kilu_cry'); await step(p, n + ': the companion joins', 'fetch', () => p.evaluate("(()=>{const s=kilumen.scene;s.log.push({tick:s.tick,type:'open2',step:'joined',species:'rillop'})})()")); ok(await p.until((c) => (kilumen.audio.state().v2.played.kilu_cry || 0) > c, 2000, c), n + ': and calls', await V(p)); });
at('credits', { map: 'lanternport_hall_int', x: 9, y: 3 }, async (p, n) => {
  ok(await p.until("kilumen.audio.track==='hall'", 4000), n + ': starts in a hall'); await p.evaluate("(()=>{window._r=null;import('/kilumen-v2/src/ui/credits.js?v=v0.2.115-alpha').then(m=>m.runCredits(kilumen.scene,{team:[]})).then(r=>{_r=r})})()");
  ok(await p.until("kilumen.audio.track==='credits'", 3000), n + ': their own song'); await sleep(3000); ok(await p.evaluate("kilumen.audio.track==='credits' && !kilumen.audio.state().v2.fail"), n + ': still playing after three seconds', await p.evaluate('kilumen.audio.track'));
  await step(p, n + ': first press asks', 'cursor', () => p.press('Escape')); await step(p, n + ': second press skips', 'back', () => p.press('Escape')); ok(await p.until("_r?.skipped===true && kilumen.audio.track==='hall'", 5000), n + ': the hall song comes back', await p.evaluate('[_r,kilumen.audio.track]')); });
await Promise.all(jobs.map((j) => j())); sv.close(); console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
