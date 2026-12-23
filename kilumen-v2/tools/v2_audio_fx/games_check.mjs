// Lane 2 live check of the {town} Games, derby, garden, storms and crowds: plays each screen in the real game, side by side, about a minute.
// Run: node tools/v2_audio_fx/games_check.mjs [name] [--shots]   (--shots: also save the Aurelith Games screenshots)
import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { serve, launch } from './browser.mjs'; import { openGame, sleep } from './game.mjs';
const limit = setTimeout(() => { console.log('FAIL time limit'); process.exit(2); }, 110000); limit.unref();
const shots = process.argv.includes('--shots'), only = process.argv.slice(2).find((a) => a !== '--shots'), sv = await serve(), jobs = []; let bad = 0;
const ok = (c, name, got) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : JSON.stringify(got)); };
const V = (p) => p.evaluate('kilumen.audio.state().v2.played'), heard = (p, id, ms = 6000) => p.until((id) => (kilumen.audio.state().v2.played[id] || 0) > 0, ms, id);
const at = (name, o, f) => (!only || only === name) && jobs.push(async () => { const br = await launch(); try { const p = await openGame(br, sv.url, { map: 'brookhollow', x: 28, y: 24, party: ['rillop', 'cindrip', 'rillop'].map((species, i) => ({ species, level: 20 + i })), ...o }); await p.press('ArrowDown', 30); await p.until('kilumen.sports?.town', 8000); await sleep(700); await f(p, name); ok(!p.errors.length, name + ': no console errors', p.errors.slice(0, 3)); } catch (e) { ok(false, name, e.message); } finally { await br.close(); } });
const all = async (p, name, ids) => { const v = await V(p), miss = ids.filter((i) => !v[i]); ok(!miss.length, `${name}: ${ids.join(', ')}`, { miss, v }); };
const T = 'kilumen.sports.town';

at('race', {}, async (p, n) => {
  await p.evaluate('void kilumen.sports.openVenue()'); await sleep(900); ok(await p.evaluate("kilumen.audio.track==='games' && kilumen.audio.state().v2.beds.crowd>0"), n + ': Games song and the stands', await p.evaluate('[kilumen.audio.track,kilumen.audio.state().v2.beds]'));
  await p.evaluate("document.querySelector('[data-a=practice]').click()"); await sleep(300); await p.evaluate("document.querySelector('#sports-ov .mon').click()"); await heard(p, 'race_go', 12000); let stretch = false;
  for (let i = 0; i < 170 && await p.evaluate("kilumen.sports.state().phase==='race'"); i++) { await p.press('f', 30); await sleep(170); stretch ||= await p.evaluate('kilumen.audio.state().v2.tension>0'); }
  ok(stretch, n + ': final stretch layer came in'); await all(p, n, ['race_count', 'race_go', 'race_tape', 'race_stamp', 'race_whoosh', 'crowd_cheer', 'select']); await p.evaluate("(()=>{document.querySelector('[data-a=close]').click();document.querySelector('[data-a=close]').click()})()");
  ok(await p.until("kilumen.audio.track!=='games' && kilumen.audio.state().v2.tension===0 && !kilumen.audio.state().v2.beds.crowd", 5000), n + ': town sound comes back', await p.evaluate('[kilumen.audio.track,kilumen.audio.state().v2.beds]'));
});
const EV = { fernwick: ['ArrowLeft', 'hop'], saltmere: ['ArrowUp', 'hop'], revival_heights: ['ArrowUp', 'relay_lamp'], frostspire: ['ArrowLeft', 'ice_scrape'], lanternport: ['ArrowRight', 'game_good'], cindervale: ['f', 'heave'] };
for (const [town, [key, cue]] of Object.entries(EV)) at(town, {}, async (p, n) => {
  await p.evaluate(`void ${T}.openEvent('${town}')`); await sleep(400); await p.evaluate("document.querySelector('#town-ev [data-a=go]').click()"); await sleep(300); await p.evaluate(`${T}.state().run.left=9`);
  for (let i = 0; i < 40 && await p.evaluate(`${T}.state().phase==='play'`); i++) await p.press(i % 5 === 4 && town === 'lanternport' ? 'ArrowLeft' : key, 200); await p.until("!!document.querySelector('#town-ev [data-a=again]')", 3000);
  await all(p, n, ['race_go', cue, 'race_tape', 'select']); const v = await V(p); ok(v.race_fanfare || v.game_good, n + ': result has its sound', v); await p.evaluate("document.querySelector('#town-ev [data-a=back]').click()"); await sleep(200); ok(await V(p).then((v) => v.back), n + ': leaving', v);
});
at('tug', {}, async (p, n) => { await p.evaluate(`void ${T}.openTug()`); await sleep(400); await p.evaluate("document.querySelector('#town-ev [data-a=go]').click()"); for (let i = 0; i < 40 && await p.evaluate(`${T}.state().phase==='play'`); i++) { await p.press('f', 60); await sleep(180); } await all(p, n, ['race_go', 'heave']); });
at('major', {}, async (p, n) => {
  const r = await p.evaluate(`(()=>{try{void ${T}.openMajor();return ${T}.state().phase}catch(e){return e.message}})()`); ok(r === 'major_intro', 'Aurelith Games: the screen opens', r); await sleep(700); if (!shots) return; fs.mkdirSync(fileURLToPath(new URL('../../shots/v2_audio_fx/', import.meta.url)), { recursive: true });
  for (const [w, h] of [[1280, 800], [1920, 1080]]) { await p.size(w, h); await sleep(250); await p.shot(fileURLToPath(new URL(`../../shots/v2_audio_fx/aurelith_games_${w}x${h}.png`, import.meta.url))); }
});
at('meet', { flags: ['beat_fernwick_master'] }, async (p, n) => {
  // the rules say who may enter; the check only needs a run, so every flag reads as set on this page
  await p.evaluate(`(()=>{const f=kilumen.scene.flags,h=f.has.bind(f);f.has=(k)=>/fernwick|hall|master/i.test(k)||h(k);void kilumen.sports.town.openOlympics('fernwick')})()`); await sleep(500); const ph = await p.evaluate(`${T}.oly.state().phase`); ok(ph === 'assign', n + ': assign screen', [ph, await p.evaluate("document.querySelector('#town-ev')?.innerText")]); if (ph !== 'assign') return;
  await p.evaluate("document.querySelector('#town-ev [data-a=go]').click()"); ok(await heard(p, 'race_tape', 12000), n + ': event played to the line', await V(p)); await p.until("document.querySelector('#town-ev [data-a=r]')?.disabled===false", 8000); await p.evaluate("document.querySelector('#town-ev [data-a=r]').click()");
  ok(await heard(p, 'fan_c2', 16000), n + ': podium jingle', await V(p)); await all(p, n, ['race_count', 'race_go', 'crowd_roar', 'drumroll', 'race_stamp']);
});
at('derby', { map: 'gullhaven_lagoon', x: 10, y: 10 }, async (p, n) => { await p.until('kilumen.seaport?.startRun', 8000); await p.evaluate("void kilumen.seaport.startRun('wavelin')"); ok(await heard(p, 'race_go'), n + ': start'); for (let i = 0; i < 6; i++) { await p.press('z'); await sleep(150); }
  await p.evaluate("(()=>{const r=Math.random;Math.random=()=>0.999;void kilumen.seaport.api.onCatch({species:'wavelin',level:10,rarity:'rare'});Math.random=r})()"); ok(await heard(p, 'scale_clunk'), n + ': weigh-in'); for (let i = 0; i < 12; i++) { await p.press('z'); await sleep(150); }
  await p.evaluate('void kilumen.seaport.endRun()'); ok(await heard(p, 'drumroll'), n + ': the board'); await sleep(1300); const v = await V(p); ok(v.race_fanfare || v.game_good, n + ': the verdict', v); });
at('storm', { map: 'mirefen', x: 26, y: 24, flags: ['storm_season'] }, async (p, n) => { await p.evaluate("(()=>{kilumen.ui.wild.openBattle({species:'cindrip',level:3})})()"); ok(await p.until("kilumen.audio.state().v2.beds.rain>0", 9000), n + ' battle: rain'); ok(await heard(p, 'thunder', 17000), n + ' battle: thunder follows the lightning'); });
at('square', { map: 'tidewater_coast', x: 26, y: 24 }, async (p, n) => { await p.evaluate("(()=>{const s=kilumen.scene,l=s.npcs.list,b=l.map(a=>[a,l.reduce((n,c)=>n+Math.max(0,1-Math.hypot(a.x-c.x,a.y-c.y)/11),0)]).sort((a,b)=>b[1]-a[1])[0][0];s.player.place(b.x,b.y+1,'up')})()"); ok(await p.until("kilumen.audio.state().v2.beds.murmur>0.2", 4000), n + ': people murmur in a busy spot', await p.evaluate('kilumen.audio.state().v2.beds')); });
at('snow', { map: 'r9_cloudway', x: 7, y: 5 }, async (p, n) => { await p.evaluate("(()=>{window._n=0;const C=Howler.ctx,o=C.createBiquadFilter.bind(C);C.createBiquadFilter=()=>{_n++;return o()}})()"); for (const k of ['ArrowDown', 'ArrowUp']) await p.press(k, 700); ok(await V(p).then((v) => v.step_snow) && await p.evaluate('_n===0'), n + ': one crunch per step', [await V(p), await p.evaluate('_n')]); });
await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(async () => { for (let j; (j = jobs.shift());) await j(); })); sv.close(); console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
