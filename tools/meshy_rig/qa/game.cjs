// node qa/game.cjs <port> <out.png> <W> <H> <ids|real> <seconds> : the real app, a bots match in the 3D view, some turns, then back to 2D
const {chromium}=require('playwright');const [,,port,out,W,H,ids='real',secs='6']=process.argv;const mob=+W<900;
(async()=>{const b=await chromium.launch({args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']});const errs=[];let fail=0;const ok=(c,m)=>{if(!c)fail++;console.log(c?'ok  ':'FAIL',m)};
try{const c=await b.newContext({viewport:{width:+W,height:+H},deviceScaleFactor:mob?2:1,hasTouch:mob,isMobile:mob});const p=await c.newPage();p.setDefaultTimeout(9000);
p.on('console',m=>{if(m.type()==='error'||/heapstorm-3d|THREE|GLTF|DRACO/i.test(m.text()))errs.push(m.type()+' '+m.text()+' '+(m.location().url||''))});p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+r.url())});
await c.route(u=>u.hostname!=='127.0.0.1'&&u.protocol.startsWith('http'),r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:/leaderboard/.test(r.request().url())?'[]':'{}'}));
if(ids!=='real')await c.route('**/heapstorm-3d.js*',async r=>{const f=await r.fetch();let t=await f.text();const L=ids.split(',');   // test only: seat these characters
 t=t.replace(/async function loadModel\(id\) \{/,m=>`const __F=${JSON.stringify(L)};`+m).replace('export function createHeapstorm3D(opts) {',`const __L=${JSON.stringify(L)};export function createHeapstorm3D(o){const v=__c(o),u=v.update.bind(v);v.update=s=>{let k=0;s.players.forEach(p=>{if(p.id!==s.youId)p.characterId=__L[k++%__L.length]});return u(s)};window.__V=v;return v}\nfunction __c(opts) {`);await r.fulfill({response:f,body:t})});
for(let k=0;;k++)try{   // the game ignores a press longer than 450 ms, which happens on a busy PC: start again
await p.goto(`http://127.0.0.1:${port}/heapstorm/`);await p.waitForSelector('.home-store-card');
await p.locator('button',{hasText:/Play vs Bots/i}).first().click();await p.locator('.panel.home input').first().fill('Tester');
if(ids!=='real'){const n=ids.split(',').length;console.log('controls',await p.evaluate(()=>[...document.querySelectorAll('.panel.home button,.panel.home select,.panel.home input')].map(e=>e.tagName+':'+(e.textContent||e.value).slice(0,18)).join('|')));const q=p.locator('.panel.home button',{hasText:new RegExp('^'+n+'$')});if(await q.count())await q.first().click()}
await p.locator('button',{hasText:/Start match/i}).click();await p.waitForSelector('.app.game .hand .hcard');break}catch(e){if(k>3)throw e}
await p.waitForTimeout(500);
ok(await p.evaluate(()=>!document.querySelector('.hs3d-canvas')),'2D first: no WebGL canvas');await p.screenshot({path:out.replace('.png','_2d.png')});
await p.locator('.hs3d-toggle').click();await p.waitForSelector('.hs3d-canvas',{timeout:20000});await p.waitForTimeout(3500);await p.screenshot({path:out});
if(ids!=='real')ok(await p.evaluate(()=>{const s=__V.debug().seats.filter(x=>x.id!=='me');console.log(s.length);return s.length>1&&s.filter(x=>x.loaded).length>=s.length-1}),'seats '+await p.evaluate(()=>JSON.stringify(__V.debug().seats.map(s=>[s.char,s.loaded]))));
const cnt=()=>p.evaluate(()=>document.querySelector('.app.game')?.innerText.replace(/\s+/g,' ').slice(0,4000));const a=await cnt();const end=Date.now()+secs*1000;let acts=0;
while(Date.now()<end){acts+=await p.evaluate(()=>{const t=e=>{const r=e.getBoundingClientRect(),o={bubbles:true,cancelable:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,pointerId:1,pointerType:'mouse',isPrimary:true,button:0};e.dispatchEvent(new PointerEvent('pointerdown',{...o,buttons:1}));e.dispatchEvent(new PointerEvent('pointerup',o))};const c=document.querySelector('.hand .hcard.ok,.hand .hcard.must')||document.querySelector('.pile.deck3d.can');if(c){t(c);return 1}return 0});await p.waitForTimeout(500)}
ok(acts>0&&await cnt()!==a,'match advances ('+acts+' actions)');await p.screenshot({path:out.replace('.png','_later.png')});
await p.locator('.hs3d-toggle').click();await p.waitForTimeout(500);ok(await p.evaluate(()=>!document.querySelector('.hs3d-canvas,.hs3d-host')),'back to 2D: 3D view removed');
}catch(e){fail++;console.log('EXC',e.message.slice(0,500))}
ok(!errs.length,'console errors '+errs.length+' '+errs.slice(0,5).join(' || '));await b.close();process.exit(fail?1:0)})();
