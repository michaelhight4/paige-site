// Heapstorm: No Quarter — COD-414 Call Storm horror crowd (3D view only).
//
// When ANY player calls STORM in the 3D view, the room behind the table and the seated opponents
// fills with standing figures. Each Storm call randomly picks (50/50) one of TWO crowd variants:
//   'wraiths' — standing dark horror wraiths (Tattered Veil Wraith, standing idle pose; never Glamour_Ghost)
//   'asylum'  — standing asylum patients (Asylum Patient, standing idle pose)
// They are revealed by a brief blackout + the first lightning strike (cool back-light that silhouettes them),
// stay visible for only ~240 ms at the flash peak (long enough to notice the shapes and count, short enough
// to feel like a "wait, what was that?" flicker), then SNAP away the instant the first shadow falls,
// so the shadow and the soft second flash show the room behind the players completely empty.
//
// Everything for this effect lives in this file. heapstorm-3d.js only creates it, ticks it once per
// frame and exposes triggerStormWraiths(); heapstorm-3d-bridge.js only forwards the existing
// "hs-storm-vfx" event (fired by storm-vfx.js for every Storm call) to the view.
//
// Placement rule (Gary: "Only behind the table and players"): every figure stands on the far arc,
// beyond the backs of the opponents' chairs (radius >= MIN_RADIUS) and on the far side (z <= MAX_Z),
// so none can appear in front of the table, in front of an opponent, or over your hand.


// COD-414 follow-up (Gary: "they should just be standing with arms at their side").
// Asylum Patient ships in an A-pose: rotate its upper-arm + forearm bones so both arms hang straight
// down beside the body (slight natural outward/forward lean, hands relaxed).
function hangArmsDown(THREE, root, opt = {}) {
  const out = opt.out ?? 0.05, fwd = opt.fwd ?? 0.02, foreOut = opt.foreOut ?? 0.02, foreFwd = opt.foreFwd ?? 0.05;
  root.updateMatrixWorld(true);
  const bones = {};
  root.traverse(o => { if (o.isBone) bones[o.name] = o; });
  const wp = b => b.getWorldPosition(new THREE.Vector3());
  const aim = (bone, child, dir) => {
    if (!bone || !child) return;
    root.updateMatrixWorld(true);
    const cur = wp(child).sub(wp(bone)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(cur, dir.clone().normalize());
    const wq = bone.getWorldQuaternion(new THREE.Quaternion());
    const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.copy(pq.invert().multiply(q.multiply(wq)));
    bone.updateMatrixWorld(true);
  };
  for (const side of ['L', 'R']) {
    const sgn = side === 'L' ? 1 : -1;
    aim(bones['UpperArm' + side], bones['LowerArm' + side], new THREE.Vector3(sgn * out, -1, fwd));
    aim(bones['LowerArm' + side], bones['Fist' + side], new THREE.Vector3(sgn * foreOut, -1, foreFwd));
  }
  root.updateMatrixWorld(true);
}

// Tattered Veil Wraith ships in a T-pose, and its tattered sleeves hang straight DOWN from the
// horizontal arms, so rotating the arm bones would swing those tatters out sideways like wings.
// Instead the arm/sleeve vertices are re-laid in bind space: distance along the arm becomes distance
// downward, and the hanging tatters keep hanging downward (shortened by k so they end near the hem).
// Result: a standing wraith whose tattered arms hang down at its sides, inside the robe silhouette.
function straightenWraithSleeves(THREE, root, k = 0.55) {
  root.updateMatrixWorld(true);
  let m; root.traverse(o => { if (o.isSkinnedMesh) m = o; });
  if (!m) return;
  const bones = {}; root.traverse(o => { if (o.isBone) bones[o.name] = o; });
  const names = m.skeleton.bones.map(b => b.name);
  const g = m.geometry = m.geometry.clone();
  const P = g.attributes.position, J = g.attributes.skinIndex, Wt = g.attributes.skinWeight;
  const toWorld = m.matrixWorld.clone(), toLocal = toWorld.clone().invert();
  for (const side of ['L', 'R']) {
    if (!bones['UpperArm' + side] || !bones['LowerArm' + side]) return;
    const S = bones['UpperArm' + side].getWorldPosition(new THREE.Vector3());
    const E = bones['LowerArm' + side].getWorldPosition(new THREE.Vector3());
    const a0 = E.clone().sub(S).normalize();
    const sgn = side === 'L' ? 1 : -1;
    for (let i = 0; i < P.count; i++) {
      let w = 0;
      for (let c = 0; c < 4; c++) {
        const n = names[J.getComponent(i, c)];
        if (n === 'UpperArm' + side || n === 'LowerArm' + side || n === 'Fist' + side || n === 'Shoulder' + side) w += Wt.getComponent(i, c);
      }
      if (w <= 0.001) continue;
      const p = new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(toWorld);
      const rel = p.clone().sub(S);
      const t = rel.dot(a0);
      if (t < -0.02) continue;
      const perp = rel.clone().addScaledVector(a0, -t);
      const tt = Math.max(0, t);
      const target = S.clone().add(new THREE.Vector3(sgn * 0.05 * tt, -tt, 0.02 * tt)).add(perp.multiplyScalar(k));
      const blend = w * Math.min(1, Math.max(0, t / 0.06)); // smooth at the shoulder seam
      p.lerp(target, blend).applyMatrix4(toLocal);
      P.setXYZ(i, p.x, p.y, p.z);
    }
  }
  // The mesh is thousands of small cloth islands; drop the few tiny shards left floating beside the body.
  const wp = [], v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v); wp.push(v.clone().applyMatrix4(toWorld)); }
  if (g.index) {
    const idx = g.index.array, par = new Int32Array(P.count).map((_, i) => i);
    const f = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    for (let t = 0; t < idx.length; t += 3) { par[f(idx[t])] = f(idx[t + 1]); par[f(idx[t + 2])] = f(idx[t]); }
    const comps = new Map();
    for (let i = 0; i < P.count; i++) { const r = f(i); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(i); }
    for (const c of comps.values()) {
      if (c.length > 60) continue;
      if (!c.some(i => Math.abs(wp[i].x) > 0.30 && wp[i].y > 0.5 && wp[i].y < 1.45)) continue;
      const cen = c.reduce((s, i) => s.add(wp[i]), new THREE.Vector3()).multiplyScalar(1 / c.length);
      const tgt = new THREE.Vector3(Math.sign(cen.x) * 0.2, cen.y, cen.z).applyMatrix4(toLocal);
      for (const i of c) P.setXYZ(i, tgt.x, tgt.y, tgt.z);
    }
  }
  P.needsUpdate = true;
  g.computeVertexNormals();
}

const VARIANTS = {
  // COD-431: was 0.22 / 0.38 (black-on-black against the #1a1410 back wall). Brighter base colour +
  // a cold-blue emissive keeps the figures creepy but clearly readable in the lightning.
  wraiths: { file: 'models3d/meshy_wraith_of_the_tattered_veil.glb', darken: 1.0, pose: 'wraith-sleeves', glow: 1.1, lift: '#9aa6d0', liftK: 0.7, emissive: '#93a8f0' },
  asylum:  { file: 'models3d/meshy_asylum_patient.glb',            darken: 0.9, pose: 'hang-arms', glow: 0.18, lift: '#8d97bd', liftK: 0.25, emissive: '#2a3f7a' },
};
const VARIANT_NAMES = Object.keys(VARIANTS);
const MODEL_V = '?v=20261224r3';
const COUNT = 12;
const FIGURE_H = 2.15;          // standing height in metres (a bit taller than a person: looming)
const MIN_RADIUS = 4.3;         // metres from table centre; opponent chairs end around radius 2.6
const MAX_Z = -3.6;             // never closer to the camera than this (table far edge is z = -1.42)

// Timeline in ms from the Storm call.
// COD-431 (Gary: "it has to be slow enough for a human brain to process that it actually saw it ... it's
// supposed to be like a jump scare"). The old 240 ms flash (110..350) was too fast to register.
const T = {
  // Gary (Dec 24, 10:51 PM): "put the 3D horror models behind the people the whole storm duration".
  blackoutEnd: 60,    // 0..60        brief blackout beat, crowd still hidden
  holdEnd: 3700,      // 60..3700     SNAP IN on the lightning crack and stay behind the players for the whole storm
  vanish: 3700,       // 3700         disappear cleanly as the storm clears
  end: 4000,          // 3700..4000   lights recover to normal (storm-vfx.js storm window ends at 4000 ms)
};

// Fixed layout: [angle in degrees from the far centre (0 = straight across, - left / + right), radius, height scale]
const LAYOUT = [
  [-64, 5.6, 1.00], [-52, 4.6, 0.94], [-40, 6.3, 1.06], [-29, 4.9, 0.97], [-18, 5.9, 1.02], [-7, 4.5, 0.95],
  [6, 6.4, 1.05], [17, 5.0, 0.98], [28, 5.8, 1.00], [39, 4.6, 0.93], [51, 6.2, 1.07], [63, 5.4, 0.99],
];

export function createStormWraiths({ THREE, scene, camera, renderer, assetBase, getLoader, SkeletonUtils }) {
  const groups = {}; // variant -> THREE.Group of standing figures (built once, cloned from one GLB)
  for (const name of VARIANT_NAMES) {
    const g = new THREE.Group();
    g.name = 'storm-crowd-' + name;
    g.visible = false;
    scene.add(g);
    groups[name] = g;
  }

  // Cool lightning back-light placed behind the crowd (near the back wall) so they read as dark silhouettes.
  const strikeLight = new THREE.PointLight('#cfe0ff', 0, 30, 1.2);
  strikeLight.position.set(0, 3.6, -10.2);
  scene.add(strikeLight);
  // Soft fill from above-behind so the silhouettes keep a faint cold rim during the shadow.
  const shadowLight = new THREE.PointLight('#7f8cff', 0, 26, 1.4);
  shadowLight.position.set(0, 4.5, -8.5);
  scene.add(shadowLight);
  // COD-431: cold-blue lightning FILL from the front/top (camera side) aimed at the crowd, so the fronts of the
  // looming figures are lit instead of only their backs (which made them black silhouettes on a black wall).
  const fillLight = new THREE.PointLight('#bcd2ff', 0, 24, 1.1);
  fillLight.position.set(0, 3.4, -0.6);
  scene.add(fillLight);
  // COD-431: cold-blue wash on the back wall right behind the crowd, separating them from the dark wall.
  const wallLight = new THREE.PointLight('#9fb8ff', 0, 16, 1.3);
  wallLight.position.set(0, 2.6, -9.6);
  scene.add(wallLight);

  const loads = {};   // variant -> promise
  const ready = {};   // variant -> boolean
  let disposed = false;
  let startedAt = -1, lastPhase = 'idle', fires = 0, lastTrigger = null, active = null, pending = null;
  let sceneLights = null; // [{ light, base }] captured when the effect starts

  function buildCrowd(name, gltf) {
    const group = groups[name];
    const src = gltf.scene;
    src.updateWorldMatrix(true, true);
    // Standing, arms-at-sides pose (done once on the source; clones inherit it).
    if (VARIANTS[name].pose === 'wraith-sleeves') straightenWraithSleeves(THREE, src);
    const box = new THREE.Box3().setFromObject(src);
    const h = Math.max(0.01, box.max.y - box.min.y);
    const baseScale = FIGURE_H / h;
    LAYOUT.slice(0, COUNT).forEach(([deg, radius, hs], i) => {
      const a = THREE.MathUtils.degToRad(deg);
      const r = Math.max(MIN_RADIUS, radius);
      const w = SkeletonUtils.clone(src);
      // Bake the standing Idle pose once (no per-frame mixers: zero animation cost during the flash).
      const idle = (gltf.animations || []).find(c => c.name === 'Idle') || (gltf.animations || [])[0];
      if (idle) { const mx = new THREE.AnimationMixer(w); mx.clipAction(idle).play(); mx.setTime(0.3 + i * 0.17); }
      if (VARIANTS[name].pose === 'hang-arms') hangArmsDown(THREE, w);
      w.scale.setScalar(baseScale * hs);
      w.position.y = -box.min.y * baseScale * hs;
      w.traverse(o => {
        if (!o.isMesh) return;
        if (/icosphere/i.test(o.name)) { o.visible = false; return; }
        o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        const dark = mats.map(m => {
          const c = m.clone();
          // COD-431: both crowd textures are very dark (wraith average ~RGB 39), and an emissiveMap would be
          // multiplied by that dark texture too. Lift the base colour toward a cold grey-blue and add a flat
          // cold emissive so the standing figures read clearly as ghostly bodies, still creepy, never black-on-black.
          if (c.color) { c.color.multiplyScalar(VARIANTS[name].darken); c.color.lerp(new THREE.Color(VARIANTS[name].lift), VARIANTS[name].liftK); }
          if ('emissive' in c) { c.emissive = new THREE.Color(VARIANTS[name].emissive); c.emissiveIntensity = VARIANTS[name].glow; c.emissiveMap = null; }
          c.roughness = 0.95; if ('metalness' in c) c.metalness = 0;
          return c;
        });
        o.material = Array.isArray(o.material) ? dark : dark[0];
      });
      const holder = new THREE.Group();
      const x = Math.sin(a) * r;
      const z = Math.min(-Math.cos(a) * r, MAX_Z);
      holder.position.set(x, 0, z);
      holder.add(w);
      holder.lookAt(0, 0, 0);               // face the table (models face +Z, same as seated characters)
      holder.rotation.y += ((i * 37) % 11 - 5) * 0.02; // tiny natural variation
      holder.userData.figure = i; holder.userData.baseScale = baseScale * hs; // COD-431
      group.add(holder);
    });
    ready[name] = true;
    layoutPortrait = null; applyLayout(); // COD-431: place the new figures for the current viewport
    // Pre-compile shaders while hidden so the first strike never hitches.
    group.visible = true;
    try { renderer.compile(scene, camera); } catch {}
    group.visible = false;
  }

  function load(name) {
    if (loads[name]) return loads[name];
    loads[name] = getLoader().loadAsync(assetBase + VARIANTS[name].file + MODEL_V)
      .then(gltf => { if (!disposed) buildCrowd(name, gltf); })
      .catch(e => { console.warn('[storm-wraiths] model load failed', name, e); });
    return loads[name];
  }
  function loadAll() { return Promise.all(VARIANT_NAMES.map(load)); }

  // COD-431: preload immediately when the 3D view is built (was delayed 1500 ms, so an early first
  // Call Storm could arrive before the crowd existed and only appear late, after loading).
  const preloadTimer = setTimeout(() => { if (!disposed) loadAll(); }, 0);

  function captureLights() {
    sceneLights = [];
    const crowdLights = new Set([strikeLight, shadowLight, fillLight, wallLight]);
    scene.traverse(o => { if (o.isLight && !crowdLights.has(o)) sceneLights.push({ light: o, base: o.intensity }); });
  }
  function setRoomDim(k) { if (sceneLights) for (const s of sceneLights) s.light.intensity = s.base * k; }
  function hideAll() { for (const name of VARIANT_NAMES) groups[name].visible = false; }

  // COD-431: portrait phones have a narrow horizontal field of view, so the wide desktop arc (+-64 deg)
  // put most figures off-screen left/right. On portrait, squeeze the arc to about +-34 deg so several
  // looming figures stand dead-centre behind the far opponent. Re-applied whenever the aspect flips.
  let layoutPortrait = null;
  function applyLayout() {
    const portrait = camera.aspect < 0.9;
    if (portrait === layoutPortrait) return;
    layoutPortrait = portrait;
    const k = portrait ? 0.52 : 1;
    for (const name of VARIANT_NAMES) {
      groups[name].children.forEach(holder => {
        const [deg, radius] = LAYOUT[holder.userData.figure];
        const a = THREE.MathUtils.degToRad(deg * k);
        const r = Math.max(MIN_RADIUS, radius);
        holder.position.x = Math.sin(a) * r;
        holder.position.z = Math.min(-Math.cos(a) * r, MAX_Z);
        // COD-431: on portrait phones the crowd sits low behind the big opponent models; make the figures
        // taller so their heads and shoulders loom clearly above the seated opponents.
        const w = holder.children[0];
        if (w && holder.userData.baseScale) w.scale.setScalar(holder.userData.baseScale * (portrait ? 1.6 : 1));
        holder.lookAt(0, 0, 0);
        holder.rotation.y += ((holder.userData.figure * 37) % 11 - 5) * 0.02;
      });
    }
  }

  // trigger(variant): variant 'wraiths' | 'asylum' forces that crowd (QA); anything else = random 50/50.
  function trigger(variant) {
    if (disposed) return false;
    const forced = VARIANT_NAMES.includes(variant);
    const pick = forced ? variant : VARIANT_NAMES[Math.random() < 0.5 ? 0 : 1];
    fires++;
    lastTrigger = { variant: pick, forced, at: Date.now(), readyAtTrigger: !!ready[pick] };
    if (!ready[pick]) { // first-ever call before preload finished: start once this crowd is loaded
      pending = pick;
      load(pick).then(() => { if (!disposed && ready[pick] && pending === pick) { pending = null; start(pick); } });
      return true;
    }
    pending = null;
    start(pick);
    return true;
  }
  function start(pick) {
    if (startedAt < 0) captureLights();
    startedAt = performance.now(); active = pick; lastPhase = 'blackout';
    hideAll();
  }

  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

  function update() {
    if (startedAt < 0 || disposed) return;
    applyLayout();
    const ms = performance.now() - startedAt;
    let dim = 1, strike = 0, shadow = 0, fill = 0, wall = 0, show = false, phase = 'idle';
    if (ms < T.blackoutEnd) {                    // brief blackout beat
      phase = 'blackout'; dim = lerp(1, 0.08, ms / T.blackoutEnd);
    } else if (ms < T.holdEnd) {                 // crowd stands behind the players for the whole storm
      phase = 'strike'; show = true;
      const u = ms - T.blackoutEnd;
      // sharp crack, then subtle eerie lightning flickers that never drop the crowd into darkness
      const flick = u < 90 ? 1 : (Math.sin(u * 0.021) > 0.55 ? 0.72 : Math.sin(u * 0.0073 + 1.3) > 0.2 ? 0.9 : 1);
      strike = 70 * flick; shadow = 26 * flick; fill = 150 * flick; wall = 110 * flick;
      dim = 0.45;
    } else if (ms < T.end) {                     // storm clears: crowd gone, lights recover
      phase = 'recover';
      dim = lerp(0.45, 1, (ms - T.holdEnd) / (T.end - T.holdEnd));
    }
    if (ms >= T.vanish) show = false;
    if (ms >= T.end) {                           // done: restore everything
      hideAll(); strikeLight.intensity = 0; shadowLight.intensity = 0; fillLight.intensity = 0; wallLight.intensity = 0; setRoomDim(1);
      startedAt = -1; lastPhase = 'idle'; sceneLights = null; active = null;
      return;
    }
    hideAll();
    if (active && ready[active]) groups[active].visible = show;
    strikeLight.intensity = strike; shadowLight.intensity = shadow;
    fillLight.intensity = fill; wallLight.intensity = wall;
    setRoomDim(dim);
    lastPhase = phase;
  }

  function debug() {
    camera.updateMatrixWorld();
    const W = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight;
    const variants = {};
    for (const name of VARIANT_NAMES) {
      variants[name] = {
ready: !!ready[name], visible: groups[name].visible, count: groups[name].children.length, model: VARIANTS[name].file,
        items: groups[name].children.map(h => {
          const p = h.position; const v = p.clone().project(camera);
          return { i: h.userData.figure, pos: p.toArray().map(n => +n.toFixed(2)), radius: +Math.hypot(p.x, p.z).toFixed(2),
            screen: [Math.round((v.x * 0.5 + 0.5) * W), Math.round((-v.y * 0.5 + 0.5) * H)] };
        }),
      };
    }
    return { active, phase: lastPhase, fires, lastTrigger, elapsed: startedAt < 0 ? null : Math.round(performance.now() - startedAt), variants };
  }

  function dispose() {
    disposed = true; clearTimeout(preloadTimer);
    setRoomDim(1);
    for (const name of VARIANT_NAMES) {
      const g = groups[name];
      scene.remove(g);
      g.traverse(o => { if (o.isMesh && o.material) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) m.dispose(); });
    }
    scene.remove(strikeLight); scene.remove(shadowLight); scene.remove(fillLight); scene.remove(wallLight);
  }

  return { trigger, update, debug, dispose, load: loadAll };
}
