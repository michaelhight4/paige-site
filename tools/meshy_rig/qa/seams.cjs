// node seams.cjs <port> [outdir] : no flickering seams inside the characters of the table view (3D).
// Every character sits at the real table, alone, in three moments of its movement, seen from 8 places close by and from the player's place. Each picture is drawn with slightly different
// near planes. Only the depth values change, so a patch of pixels that differs belongs to two surfaces in the same place (z-fighting).
// A handful of pixels from a camera close by is only noted, because where exactly a fold falls differs from run to run. It fails at more than 40 pixels in all, more than 20 in one view, or any
// patch from the player's place. Measured: 0 to 15 pixels in all; before front and back were drawn in a fixed order (ce7247b09) 69 to 133.
const { chromium } = require('playwright'); const fs = require('fs'); const [, , port = '5315', out = 'seams_out'] = process.argv; fs.mkdirSync(out, { recursive: true });
(async () => {
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', m); }, errs = [];
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const c = await b.newContext({ viewport: { width: 1366, height: 768 } }), p = await c.newPage(); p.setDefaultTimeout(60000);
    p.on('console', m => (m.type() === 'error' || /heapstorm-3d|THREE|WebGL|GLTF/i.test(m.text())) && errs.push(m.text())); p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('response', r => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: /leaderboard/.test(r.request().url()) ? '[]' : '{}' }));
    await c.route(/3d\/heapstorm-3d\.js/, async r => { const f = await r.fetch(), t = await f.text(), at = 'const api = {'; if (!t.includes(at)) throw new Error('seams.cjs: patch point not found'); await r.fulfill({ response: f, body: t.replace(at, () => at + ' __ids: CHIBI_CHARACTERS.map(c => c.id), __qa: () => ({ THREE, scene, camera, renderer, seats: [...state.seats.values()], start, stop }),') }); });
    await p.goto(`http://127.0.0.1:${port}/heapstorm/`); await p.evaluate(() => localStorage.setItem('hs_view_mode', '2d')); await p.waitForTimeout(900);
    await p.locator('button', { hasText: /Play vs Bots/i }).first().click(); await p.locator('.panel.home input').first().fill('Tester'); await p.locator('.panel.home button', { hasText: /^9$/ }).first().click(); await p.locator('button', { hasText: /Start match/i }).click(); await p.waitForSelector('.app.game .hand .hcard');
    await p.locator('.hs3d-toggle').click(); await p.waitForFunction(() => { const v = window.Heapstorm3DBridge.view; return v && v.__qa().seats.length >= 8 && v.__qa().seats.every(s => s.model); });
    // from here on only the test decides who sits where
    const ids = await p.evaluate(() => { const v = window.Heapstorm3DBridge.view; window.__put = v.update.bind(v); window.__st = window.Heapstorm3DBridge.readState(); v.update = () => {}; return v.__ids; });
    const seen = new Set(); let total = 0, views = 0, worst = 0, mine = 0;
    for (let i = 0; i < ids.length; i += 8) {
      const group = ids.slice(i, i + 8);
      await p.evaluate(g => { let k = 0; const s = window.__st; s.players.forEach(q => { if (q.id !== s.youId) { q.characterId = g[k++ % g.length]; q.handCount = 7; q.out = false; } }); window.__put(s); }, group);
      await p.waitForFunction(g => { const s = window.Heapstorm3DBridge.view.__qa().seats; return s.slice(0, g.length).every((q, i) => q.charId === g[i] && q.modelHolder.children.length === 1 && q.model === q.modelHolder.children[0]); }, group); await p.waitForTimeout(1200);
      const r = await p.evaluate(async n => { const { THREE, scene, camera, renderer, seats, start, stop } = window.Heapstorm3DBridge.view.__qa(), gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, o = [], up = new THREE.Vector3(0, 1, 0);
        const grab = c => { renderer.render(scene, c); const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
        const fight = c => { const near = c.near, a = grab(c); let most = 0; for (const f of [1.013, 1.029, .981]) { c.near = near * f; c.updateProjectionMatrix(); const b = grab(c), m = new Uint8Array(W * H); for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) m[i / 4] = 1;
          let k = 0; for (let i = W + 1; i < m.length - W - 1; i++) if (m[i] && m[i - 1] + m[i + 1] + m[i - W] + m[i + W] + m[i - W - 1] + m[i - W + 1] + m[i + W - 1] + m[i + W + 1] > 1) k++; most = Math.max(most, k); } c.near = near; c.updateProjectionMatrix(); return most > 2 ? most : 0; };   // single pixels are edge smoothing
        for (const s of seats.slice(0, n)) { const e = { id: s.charId, views: 0, hits: [] }; o.push(e);
          for (let pose = 0; pose < 3; pose++) { if (pose) { start(); await new Promise(ok => setTimeout(ok, 300)); } stop(); seats.forEach(q => { q.root.visible = q === s; }); scene.updateMatrixWorld(true);
            const at = new THREE.Vector3(), dir = new THREE.Vector3(); s.fan.getWorldPosition(at); s.fan.getWorldDirection(dir);
            for (const [name, turn, dist, high] of [['fan', 0, .7, 0], ['front', 0, 1.3, .1], ['left', -.7, .9, .1], ['right', .7, .9, .1], ['far left', -1.3, 1, .2], ['far right', 1.3, 1, .2], ['above', 0, .8, .8], ['behind', Math.PI, 1.2, .5], ['your place']]) { let c = camera; if (dist) { c = new THREE.PerspectiveCamera(55, W / H, .05, 60); c.position.copy(at).addScaledVector(dir.clone().applyAxisAngle(up, turn), dist); c.position.y += high; c.lookAt(at); c.updateMatrixWorld(); } const k = fight(c); e.views++; if (k) e.hits.push([name, k]); }
            seats.forEach(q => { q.root.visible = true; }); } }
        // two cards' worth of surface in one spot, on purpose: must be found
        const g = new THREE.PlaneGeometry(.4, .4), pl = ['#ff0000', '#00ff00'].map((q, i) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: q })); m.position.set(0, 1.6, 0); m.rotation.set(-Math.PI / 2 + .3 + i * 1e-6, 0, 0); scene.add(m); return m; }), c = new THREE.PerspectiveCamera(55, W / H, .05, 60); c.position.set(0, 2.6, .001); c.lookAt(0, .76, 0); scene.updateMatrixWorld(true); c.updateMatrixWorld(); const planted = fight(c); pl.forEach(m => scene.remove(m)); start(); return { o, planted }; }, group.length);
      if (r.planted < 50) say(false, 'the check misses two surfaces in one place: ' + r.planted);
      for (const e of r.o) { seen.add(e.id); views += e.views; for (const [name, k] of e.hits) { total += k; worst = Math.max(worst, k); if (name === 'your place') mine += k; console.log('note', e.id, name + ':', k, 'pixels'); } }
      if (!i) await p.screenshot({ path: out + '/seams.png' });
    }
    say(seen.size === ids.length && ids.length > 70, `${seen.size} of ${ids.length} characters, ${views} views`);
    say(total <= 40 && worst <= 20 && !mine, `flicker inside the characters: ${total} pixels in all, most in one view ${worst}, from your place ${mine}`);
    say(!errs.length, `console errors ${errs.length} ${errs.slice(0, 3)}`);
  } catch (e) { say(false, 'EXC ' + e.message.split('\n')[0] + ' ' + errs.slice(0, 2)); }
  await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
})();
