// node chairs.cjs <port> [outdir] : every character on every chair of the table view (3D), measured in the scene (metres), 9 opponents.
// 1. Proportions: how far a character reaches above the seat of the chair has to be about the same for all (SIT), and the same on each of the 9 chairs. All chairs have the same width and back.
// 2. The hips rest on the seat: not floating, not sunk in (HIP).
// 3. No card of the held fan sinks into the rail of the table, and the head stays below the place of the name tag.
// 4. Nothing hangs over the rail onto the felt: no claws, sleeves or robes over the playing surface below the top of the rail (up to FELT cm2).
// Measured: 0.77 to 1.10 above the seat; at e9c47c318 0.55 to 1.10 (30 characters too small), and Elf, Witch, Pirate and five others held their cards in the rail.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out] = process.argv; if (out) fs.mkdirSync(out, { recursive: true });
const SIT = [0.75, 1.2], SAME = 0.12, HIP = [-0.05, 0.36], RAIL = 0.855, TAG = 1.8, SEATS = 9, FELT = 20;   // SAME allows for the breathing of the idle movement
(async () => {
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', m); }, errs = [];
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const p = await (await b.newContext({ viewport: { width: 1366, height: 768 } })).newPage(); p.setDefaultTimeout(60000);
    p.on('console', m => (m.type() === 'error' || /heapstorm-3d|THREE|WebGL|GLTF/i.test(m.text())) && errs.push(m.text())); p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('response', r => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    await p.route(/heapstorm-3d\.js/, async r => { const f = await r.fetch(), t = await f.text(), at = 'const api = {'; if (!t.includes(at)) throw new Error('chairs.cjs: patch point not found'); await r.fulfill({ response: f, body: t.replace(at, () => at + ' __qa: () => ({ THREE, seats: [...state.seats.values()] }),') }); });
    await p.route('**/heapstorm/blank.html', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,"><script type=importmap>{"imports":{"three":"/heapstorm/3d/vendor/three/three.module.js","three/addons/":"/heapstorm/3d/vendor/three/addons/"}}</script><body style="margin:0">' }));
    await p.goto(`http://127.0.0.1:${port}/heapstorm/blank.html`);
    const ids = await p.evaluate(async () => { const m = await import('/heapstorm/3d/heapstorm-3d.js?t=1'), d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0'; document.body.append(d); window.V = m.createHeapstorm3D({ container: d, assetBase: '/heapstorm/3d/', threeBase: '/heapstorm/3d/vendor/three/', toggle: false, startVisible: true }); await V.ready; return m.CHIBI_CHARACTERS.map(c => c.id); });
    const all = {};
    for (let i = 0; i < ids.length; i++) {   // one place further each round, so everybody comes to every chair
      const g = Array.from({ length: SEATS }, (_, k) => ids[(i + k) % ids.length]);
      await p.evaluate(g => { window.__old = new Set(V.__qa().seats.map(s => s.model)); V.update({ theme: 'emerald', youId: 'me', players: [{ id: 'me', name: 'me', handCount: 3 }, ...g.map((c, k) => ({ id: 'p' + k, name: 'P' + k, handCount: 12, characterId: c }))], hand: [], top: { kind: 'number', color: 'teal', value: 3 }, drawCount: 60, activeColor: 'teal' }); }, g);
      await p.waitForFunction(g => { const s = V.__qa().seats; return s.length === g.length && s.every(q => q.model && !window.__old.has(q.model) && q.arms && q.charId === g[+q.p.id.slice(1)]); }, g); await p.evaluate(() => new Promise(ok => { let k = 0; const f = () => ++k > 5 ? ok() : requestAnimationFrame(f); f(); }));   // a few drawn frames: the pose is set while drawing
      const r = await p.evaluate(() => { const { THREE, seats } = V.__qa(), v = new THREE.Vector3(), DOTS = []; for (let a = 0; a < 6; a++) for (let b = 0; a + b < 6; b++) DOTS.push([(a + 1 / 3) / 6, (b + 1 / 3) / 6, 1 - (a + b + 2 / 3) / 6]); return seats.map(s => { let felt = 0;
        s.root.updateWorldMatrix(true, true); const ys = [], seat = s.chairBase.position.y + s.chairBase.geometry.parameters.height * s.chairBase.scale.y / 2;
        s.model.traverse(m => { if (!m.isMesh || !m.visible) return; const n = m.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / 7000)); for (let i = 0; i < n; i += step) ys.push(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).y); });
        s.model.traverse(m => { if (!m.isMesh || !m.visible) return; const ix = m.geometry.index, P = Array.from({ length: m.geometry.attributes.position.count }, (_, i) => m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld)), tri = new THREE.Triangle();
          for (let i = 0; i < ix.count; i += 3) { tri.set(P[ix.getX(i)], P[ix.getX(i + 1)], P[ix.getX(i + 2)]); if (Math.min(tri.a.y, tri.b.y, tri.c.y) > .845 || Math.max(tri.a.y, tri.b.y, tri.c.y) < .765) continue;   // share of each triangle inside the rail, above the felt: a stretched robe has few but large ones
            let n = 0; for (const [a, b, c] of DOTS) { v.set(0, 0, 0).addScaledVector(tri.a, a).addScaledVector(tri.b, b).addScaledVector(tri.c, c); if (v.y > .765 && v.y < .845 && (v.x / 2.25) ** 2 + (v.z / 1.42) ** 2 < 1) n++; } felt += tri.getArea() * 1e4 * n / DOTS.length; } });
        ys.sort((a, z) => a - z); const top = ys[ys.length - 1], body = ys[Math.floor(ys.length * .995)];   // body: without a spike, an ear or the tip of a hat
        let fan = 9; s.fan.children.forEach(c => { fan = Math.min(fan, new THREE.Box3().setFromObject(c, true).min.y); });
        const hip = s.legs ? (s.legs.L.upper.getWorldPosition(new THREE.Vector3()).y + s.legs.R.upper.getWorldPosition(new THREE.Vector3()).y) / 2 - seat : null;
        return { id: s.charId, chair: +s.p.id.slice(1), seat, sit: top - seat, body: body - seat, top, felt, fan, hip, shape: [s.chairBase.scale.x, s.chairBase.scale.z, s.chairBack.scale.x, s.chairBack.scale.y, s.chairBack.scale.z, s.root.scale.x].join() + '|' + (s.chairBack.position.y - seat).toFixed(3) }; }); });
      for (const e of r) (all[e.id] ||= []).push(e);
      if (out && i % SEATS === 0) await p.screenshot({ path: `${out}/chairs_${String(i / SEATS + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80 });
    }
    const L = Object.entries(all), flat = L.flatMap(q => q[1]), span = k => { const x = flat.map(e => e[k]).filter(e => e != null); return Math.min(...x).toFixed(3) + ' to ' + Math.max(...x).toFixed(3); };
    const wrong = f => L.filter(([, e]) => f(e)), names = (w, k) => w.length ? ': ' + w.slice(0, 12).map(([id, e]) => id + ' ' + Math.min(...e.map(q => q[k])).toFixed(2) + '..' + Math.max(...e.map(q => q[k])).toFixed(2)).join(', ') : '';
    say(L.length === ids.length && ids.length > 70 && L.every(([, e]) => new Set(e.map(q => q.chair)).size === SEATS), `${L.length} of ${ids.length} characters, each on ${SEATS} chairs`);
    say(new Set(flat.map(e => e.shape)).size === 1, 'all chairs have the same width and back');
    let w = wrong(e => e.some(q => q.sit < SIT[0] || q.body > SIT[1])); say(!w.length, `height above the seat ${span('sit')} (without tips ${span('body')}), wrong: ${w.length}${names(w, 'sit')}`);
    w = wrong(e => Math.max(...e.map(q => q.body)) - Math.min(...e.map(q => q.body)) > SAME); say(!w.length, `same on all chairs, wrong: ${w.length}${names(w, 'body')}`);
    w = wrong(e => e.some(q => q.hip != null && (q.hip < HIP[0] || q.hip > HIP[1]))); say(!w.length, `hips above the seat ${span('hip')}, wrong: ${w.length}${names(w, 'hip')}`);
    w = wrong(e => e.some(q => q.fan < RAIL - .002)); say(!w.length, `lowest card edge ${span('fan')}, in the rail: ${w.length}${names(w, 'fan')}`);
    w = wrong(e => e.some(q => q.felt > FELT)); say(!w.length, `cm2 over the felt below the top of the rail ${span('felt')}, hanging over: ${w.length}${names(w, 'felt')}`);
    w = wrong(e => e.some(q => q.top > TAG)); say(!w.length, `top of the head ${span('top')}, at the name tag: ${w.length}${names(w, 'top')}`);
    say(!errs.length, `console errors ${errs.length} ${errs.slice(0, 3)}`);
  } catch (e) { say(false, 'EXC ' + e.message.split('\n')[0] + ' ' + errs.slice(0, 2)); }
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
