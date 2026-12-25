/* Heapstorm: No Quarter — COD-419 PC bottom-left 3D companion preview + character moves (3D mode only).
 *
 * What this module does
 *  - PC only (viewport >= 1024px wide, fine pointer, not a phone/tablet): shows a small straight-on,
 *    forward-facing view of YOUR OWN selected 3D character in the bottom-left corner, seated like the
 *    players across the table see it (same model, same left/right handedness, never mirrored).
 *  - Every device in 3D mode (PC and mobile) gets move triggers: a compact button bar on the PC companion
 *    card, and a small expandable "Moves" pill on phones/tablets. Hidden in 2D mode.
 *  - Moves play on the PC companion AND on that player's character at the table (opponents/bots on your
 *    screen), so the companion is a live mirror of what the others see your character doing.
 *  - Animations: retargeted clips from Gary's Quaternius Universal Animation Library 1 + 2 (CC0, see
 *    anim/QUATERNIUS_UAL_LICENSE.txt) plus procedural skeletal motion (head shake, wave) built on the
 *    rig's bones. Rigs without humanoid bones get a whole-body fallback. Arms never stay in a T-pose.
 *  - Online rooms: manual moves are relayed on the room's existing Supabase Realtime channel as a separate
 *    broadcast event ("hs_move"); clients without this module ignore it.
 *
 * Hooks elsewhere (kept minimal):
 *  - heapstorm-3d-bridge.js: import this module, forward each synced table state, tell it when the view is disposed.
 *  - heapstorm-3d.js: after the seated card-holding pose, let this module pose animated table seats.
 *  - index.html: companion-preview.css.
 */

const VERSION = '20261224s432';
const CHAR_KEY = 'hs_3d_characters_v1';
const BASE = new URL('./', import.meta.url).href;            // .../heapstorm/3d/
const THREE_BASE = BASE + 'vendor/three/';

// Move catalogue. clip = [pack, clip name, start fraction, end fraction, loop]; proc = procedural.
export const MOVES = {
  headshake: { label: 'Head Shake', icon: '🙅', clip: ['ual2', 'Idle_No_Loop', 0, 1, false], dur: 2.2 },
  wave:      { label: 'Wave',       icon: '👋', proc: 'wave', dur: 2.2 },
  dance:     { label: 'Stand & Dance', icon: '🕺', clip: ['ual1', 'Dance_Loop', 0, 1, true], dur: 3.6, stand: true },
  drink:     { label: 'Drink Cup',  icon: '🥤', clip: ['ual2', 'Consume', 0, 1, false], dur: 2.6, cup: true },
  cheer:     { label: 'Cheer',      icon: '🙌', clip: ['ual2', 'Chest_Open', 0, 1, false], dur: 2.4, stand: true },
  // automatic reactions
  draw:      { label: 'Draw',       icon: '🂠', clip: ['ual1', 'PickUp_Table', 0, 1, false], dur: 1.6 },
  penalty:   { label: 'Penalty draw', icon: '🔥', clip: ['ual1', 'Hit_Head', 0, 1, false], dur: 1.8, then: 'headshake' },
  ko:        { label: 'Knocked out', icon: '💀', proc: 'ko', dur: 3.2, hold: true }, // seated dramatic slump (stays in frame, unlike the lying-down Death01 clip)
  win:       { label: 'Victory',    icon: '🏆', clip: ['ual1', 'Dance_Loop', 0, 1, true], dur: 4.0, stand: true },
  buzzer:    { label: 'Buzzer',     icon: '⚡', proc: 'wave', dur: 1.6 },
  nod:       { label: 'Nod',        icon: '🙂', clip: ['ual2', 'Yes', 0, 1, false], dur: 2.0 },
};
const BUTTONS = ['headshake', 'wave', 'dance', 'drink', 'cheer'];
const ALIAS = { head: 'headshake', head_shake: 'headshake', shake: 'headshake', arm: 'wave', armmove: 'wave', stand: 'dance', standdance: 'dance', dance: 'dance',
  sip: 'drink', cup: 'drink', drinkcup: 'drink', clap: 'cheer', victory: 'win', knockout: 'ko', eliminated: 'ko', forceddraw: 'penalty', emote: 'buzzer' };

const S = {
  THREE: null, GLTFLoader: null, DRACOLoader: null, SkeletonUtils: null, libsReady: null,
  view: null, state: null, active3d: false,
  anims: new Map(),          // seatId -> { name, start, dur, hold }
  koDone: new Set(),
  clips: {},                 // pack -> { scene, animations }
  models: new Map(),
  preview: null,             // PC preview renderer state
  card: null, movesPill: null, movesMenu: null,
  prev: null,                // previous state snapshot for event detection
  lastLocalTrigger: 0, ambientAt: 0, raf: 0, lastT: 0,
  net: { ws: null, topic: null, joinRef: null, ref: 0 },
  log: [],
};

// ---------------------------------------------------------------- environment
function is3DOn() { return document.documentElement.classList.contains('hs3d-on'); }
function isPC() {
  try {
    const fine = matchMedia('(pointer: fine)').matches;
    const mobileUA = /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return window.innerWidth >= 1024 && fine && !mobileUA;
  } catch { return window.innerWidth >= 1024; }
}
const now = () => performance.now();

async function loadLibs() {
  if (!S.libsReady) S.libsReady = (async () => {
    S.THREE = await import(/* @vite-ignore */ THREE_BASE + 'three.module.js');
    ({ GLTFLoader: S.GLTFLoader } = await import(/* @vite-ignore */ THREE_BASE + 'addons/loaders/GLTFLoader.js'));
    ({ DRACOLoader: S.DRACOLoader } = await import(/* @vite-ignore */ THREE_BASE + 'addons/loaders/DRACOLoader.js'));
    S.SkeletonUtils = await import(/* @vite-ignore */ THREE_BASE + 'addons/utils/SkeletonUtils.js');
    const draco = new S.DRACOLoader().setDecoderPath(THREE_BASE + 'addons/libs/draco/').setWorkerLimit(1);
    S.loader = new S.GLTFLoader().setDRACOLoader(draco);
  })();
  return S.libsReady;
}

// ---------------------------------------------------------------- rig helpers
const BONES = {
  hips: ['Hips', 'pelvis', 'Hip'], abdomen: ['Abdomen', 'spine_01', 'Spine'], torso: ['Torso', 'spine_02', 'spine_03', 'Chest', 'Spine1', 'Spine2'],
  neck: ['Neck', 'neck_01'], head: ['Head'],
  shoulderL: ['Shoulder.L', 'ShoulderL', 'clavicle_l', 'LeftShoulder'], upperL: ['UpperArm.L', 'UpperArmL', 'LeftArm', 'upperarm_l'],
  lowerL: ['LowerArm.L', 'LowerArmL', 'LeftForeArm', 'lowerarm_l'], handL: ['Fist.L', 'FistL', 'LeftHand', 'hand_l'],
  shoulderR: ['Shoulder.R', 'ShoulderR', 'clavicle_r', 'RightShoulder'], upperR: ['UpperArm.R', 'UpperArmR', 'RightArm', 'upperarm_r'],
  lowerR: ['LowerArm.R', 'LowerArmR', 'RightForeArm', 'lowerarm_r'], handR: ['Fist.R', 'FistR', 'RightHand', 'hand_r'],
  thighL: ['UpperLeg.L', 'UpperLegL', 'LeftUpLeg', 'thigh_l'], shinL: ['LowerLeg.L', 'LowerLegL', 'LeftLeg', 'calf_l'], footL: ['Foot.L', 'FootL', 'LeftFoot', 'foot_l'],
  thighR: ['UpperLeg.R', 'UpperLegR', 'RightUpLeg', 'thigh_r'], shinR: ['LowerLeg.R', 'LowerLegR', 'RightLeg', 'calf_r'], footR: ['Foot.R', 'FootR', 'RightFoot', 'foot_r'],
};
const clean = n => String(n || '').replace(/^mixamorig[:_]?/i, '');
function boneMap(root) {
  const all = []; root.traverse(o => { if (o.isBone) all.push(o); });
  const m = {};
  for (const [k, names] of Object.entries(BONES)) m[k] = all.find(b => names.includes(b.name) || names.includes(clean(b.name))) || null;
  m.all = all;
  m.humanoid = !!(m.hips && m.head && m.upperL && m.lowerL && m.upperR && m.lowerR);
  return m;
}
function firstBoneChild(b) { return b.children.find(c => c.isBone) || null; }

// Rotate bone so the direction bone -> child points along worldDir (same technique as the table's card-holding pose).
const T = {};
function tmp() {
  const THREE = S.THREE;
  if (!T.v1) { T.v1 = new THREE.Vector3(); T.v2 = new THREE.Vector3(); T.v3 = new THREE.Vector3(); T.q1 = new THREE.Quaternion(); T.q2 = new THREE.Quaternion(); T.q3 = new THREE.Quaternion(); }
  return T;
}
function aimBone(bone, child, worldDir, w = 1) {
  if (!bone || !child || w <= 0) return;
  const { v1, v2, v3, q1, q2, q3 } = tmp();
  bone.updateWorldMatrix(true, false);
  bone.getWorldPosition(v1); child.getWorldPosition(v2);
  v3.subVectors(v2, v1); if (v3.lengthSq() < 1e-10) return; v3.normalize();
  q1.setFromUnitVectors(v3, worldDir);
  bone.getWorldQuaternion(q2);
  q3.copy(q1).multiply(q2);
  bone.parent.getWorldQuaternion(q2);
  const target = q2.invert().multiply(q3);
  if (w >= 1) bone.quaternion.copy(target); else bone.quaternion.slerp(target, w);
  bone.updateWorldMatrix(false, true);
}
// Rotate a bone by a world/model-space rotation (pre-multiplied), blended by w.
function rotateWorld(bone, axis, angle, w = 1) {
  if (!bone || !angle || w <= 0) return;
  const THREE = S.THREE; const { q1, q2, q3 } = tmp();
  q1.setFromAxisAngle(axis, angle * w);
  bone.updateWorldMatrix(true, false);
  bone.getWorldQuaternion(q2);
  q3.copy(q1).multiply(q2);
  bone.parent.getWorldQuaternion(q2);
  bone.quaternion.copy(q2.invert().multiply(q3));
  bone.updateWorldMatrix(false, true);
}

// Seated card-holding pose (same directions the 3D table uses), applied in the model's own space (model faces +Z).
function rigData(model) { if (model.userData.hsRig === undefined) { let d = null; model.traverse(o => { if (o.userData.hs) d = o.userData.hs; }); model.userData.hsRig = d; } return model.userData.hsRig; }
function applySeatedPose(model, bones, holderQuat) {
  const THREE = S.THREE;
  const d = rigData(model);
  const v = a => new THREE.Vector3(...a).normalize();
  const H = d ? { uL: v(d.uL), lL: v(d.lL), uR: v(d.uR), lR: v(d.lR) } : {
    uL: v([-0.20, -0.45, 0.87]), lL: v([-0.50, 0.30, 0.80]), uR: v([0.20, -0.45, 0.87]), lR: v([0.50, 0.30, 0.80]) };
  const mq = holderQuat;
  if (bones.humanoid) {
    const hL = bones.handL || firstBoneChild(bones.lowerL), hR = bones.handR || firstBoneChild(bones.lowerR);
    aimBone(bones.upperL, bones.lowerL, H.uL.clone().applyQuaternion(mq), 0.92);
    aimBone(bones.lowerL, hL, H.lL.clone().applyQuaternion(mq), 1);
    aimBone(bones.upperR, bones.lowerR, H.uR.clone().applyQuaternion(mq), 0.92);
    aimBone(bones.lowerR, hR, H.lR.clone().applyQuaternion(mq), 1);
  }
  if (bones.thighL && bones.shinL && bones.thighR && bones.shinR) {
    const thigh = new THREE.Vector3(0, -Math.cos(THREE.MathUtils.degToRad(85)), Math.sin(THREE.MathUtils.degToRad(85))).normalize().applyQuaternion(mq);
    const shin = new THREE.Vector3(0, -Math.sin(THREE.MathUtils.degToRad(83)), Math.cos(THREE.MathUtils.degToRad(83)) * 0.35).normalize().applyQuaternion(mq);
    for (const s of ['L', 'R']) {
      const lo = bones['shin' + s], ft = bones['foot' + s] || firstBoneChild(lo);
      aimBone(bones['thigh' + s], lo, thigh, 1);
      aimBone(lo, ft, shin, 1);
    }
  }
}

// ---------------------------------------------------------------- animation packs (retargeting)
async function loadPacks() {
  await loadLibs();
  for (const [pack, file] of [['ual1', 'anim/ual1_clips.glb'], ['ual2', 'anim/ual2_clips.glb']]) {
    if (S.clips[pack]) continue;
    try {
      const g = await S.loader.loadAsync(BASE + file + '?v=' + VERSION);
      const src = g.scene; src.updateMatrixWorld(true);
      const bones = {};
      // the clip packs are skeleton-only (mesh + skin stripped), so mark the known UAL joints as bones ourselves
      const UAL = new Set(RETARGET.map(r => r[0]).concat(['root']));
      src.traverse(o => { if (o.isBone || UAL.has(o.name)) { o.isBone = true; bones[o.name] = { bone: o }; } });
      src.updateMatrixWorld(true);
      for (const k of Object.keys(bones)) bones[k].rest = bones[k].bone.getWorldQuaternion(new S.THREE.Quaternion());
      const hips = bones.pelvis;
      S.clips[pack] = { scene: src, animations: g.animations, bones, mixer: new S.THREE.AnimationMixer(src), hipsRestY: hips ? hips.bone.getWorldPosition(new S.THREE.Vector3()).y : 1 };
    } catch (e) { console.warn('[companion] animation pack failed', pack, e); S.clips[pack] = null; }
  }
}
// Quaternius UAL (Unreal-style names) -> Heapstorm rig (Quaternius names)
const RETARGET = [
  ['pelvis', 'hips', 'spine_01'], ['spine_01', 'abdomen', 'spine_02'], ['spine_02', 'torso', 'spine_03'], ['spine_03', 'torso', 'neck_01'],
  ['neck_01', 'neck', 'Head'], ['Head', 'head', null],
  ['clavicle_l', 'shoulderL', 'upperarm_l'], ['upperarm_l', 'upperL', 'lowerarm_l'], ['lowerarm_l', 'lowerL', 'hand_l'], ['hand_l', 'handL', null],
  ['clavicle_r', 'shoulderR', 'upperarm_r'], ['upperarm_r', 'upperR', 'lowerarm_r'], ['lowerarm_r', 'lowerR', 'hand_r'], ['hand_r', 'handR', null],
  ['thigh_l', 'thighL', 'calf_l'], ['calf_l', 'shinL', 'foot_l'], ['foot_l', 'footL', null],
  ['thigh_r', 'thighR', 'calf_r'], ['calf_r', 'shinR', 'foot_r'], ['foot_r', 'footR', null],
];
// Parent-first order for writing local rotations.
const ORDER = ['hips', 'abdomen', 'torso', 'neck', 'head', 'shoulderL', 'upperL', 'lowerL', 'handL', 'shoulderR', 'upperR', 'lowerR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];

// put every bone back to its bind pose (clips do not key every bone, so procedural offsets would otherwise pile up)
function resetToRest(model) {
  const rl = model && model.userData.hsRestLocal; if (!rl) return;
  for (const [b, q, p] of rl) { b.quaternion.copy(q); b.position.copy(p); }
  model.updateWorldMatrix(true, true);
}
function targetRest(model, bones) {
  if (model.userData.hsRest) return model.userData.hsRest;
  const THREE = S.THREE;
  // rest = the bind pose stored in the GLB (bones still hold it before the first mixer/pose step)
  const rest = {};
  model.updateWorldMatrix(true, true);
  for (const k of ORDER) if (bones[k]) rest[k] = bones[k].getWorldQuaternion(new THREE.Quaternion());
  model.userData.hsRest = rest;
  model.userData.hsRestLocal = bones.all.map(b => [b, b.quaternion.clone(), b.position.clone()]);
  return rest;
}

// Sample a clip on the source skeleton and write the retargeted pose onto the target rig, blended by w.
function applyClip(model, bones, pack, clipName, time, w, opts = {}) {
  const THREE = S.THREE; const P = S.clips[pack];
  if (!P || !bones.humanoid) { S.clipDbg = {P: !!P, hum: bones.humanoid}; return false; }
  const clip = P.animations.find(c => c.name === clipName); if (!clip) return false;
  const rest = targetRest(model, bones);
  if (!P.actions) P.actions = {};
  const act = P.actions[clipName] || (P.actions[clipName] = P.mixer.clipAction(clip));
  if (!act.isRunning()) { P.mixer.stopAllAction(); act.reset().play(); }
  act.time = Math.max(0, Math.min(clip.duration, time));
  P.mixer.update(0);
  P.scene.updateMatrixWorld(true);
  model.updateWorldMatrix(true, true);
  // desired world rotation per target bone = source world delta (from its rest) applied to the target rest
  const desired = {}; const accum = {};
  const qs = new THREE.Quaternion(), qd = new THREE.Quaternion();
  const Rs = P.scene.getWorldQuaternion(new THREE.Quaternion());
  const Rt = model.getWorldQuaternion(new THREE.Quaternion());
  for (const [sn, tk] of RETARGET) {
    const sb = P.bones[sn]; if (!sb || !bones[tk] || !rest[tk]) continue;
    sb.bone.getWorldQuaternion(qs);
    qd.copy(qs).multiply(sb.rest.clone().invert());          // world-space delta from rest
    // express the delta in the source character's own frame, then re-apply it in the target character's frame,
    // so table seats that face the table centre get the same motion as the forward-facing preview
    const d = Rt.clone().multiply(Rs.clone().invert()).multiply(qd).multiply(Rs).multiply(Rt.clone().invert()).multiply(rest[tk]);
    if (desired[tk]) { accum[tk].push(d); } else { desired[tk] = d; accum[tk] = [d]; }
  }
  // spine_02 + spine_03 both map to Torso: average them
  for (const k of Object.keys(accum)) if (accum[k].length > 1) desired[k] = accum[k][0].clone().slerp(accum[k][1], 0.5);
  const pw = new THREE.Quaternion(), local = new THREE.Quaternion();
  for (const k of ORDER) {
    const b = bones[k]; if (!b || !desired[k]) continue;
    b.parent.getWorldQuaternion(pw);
    local.copy(pw.invert()).multiply(desired[k]);
    if (w >= 1) b.quaternion.copy(local); else b.quaternion.slerp(local, w);
    b.updateWorldMatrix(false, true);
  }
  // hips bob (dance bounce): vertical motion relative to the source rest, scaled to the target size
  if (opts.bob !== false && P.bones.pelvis && bones.hips) {
    const y = P.bones.pelvis.bone.getWorldPosition(new THREE.Vector3()).y;
    const dy = (y - P.hipsRestY) / Math.max(0.1, P.hipsRestY);
    if (bones.hips.userData.hsBaseY === undefined) bones.hips.userData.hsBaseY = bones.hips.position.y;
    // hips local axes vary; move along the parent's up instead by offsetting model root (done by caller through bobOut)
    opts.bobOut && (opts.bobOut.dy = dy);
  }
  S.clipDbg = { ok: true, mapped: Object.keys(desired), armR: bones.upperR && bones.upperR.getWorldQuaternion(new THREE.Quaternion()).toArray().map(v=>+v.toFixed(2)) };
  return true;
}

// ---------------------------------------------------------------- procedural moves
function a_ease(t) { const u = Math.min(1, t / 0.7); return u * u * (3 - 2 * u); }
function procPose(model, bones, kind, t, w, mq) {
  const THREE = S.THREE;
  const dir = (x, y, z) => new THREE.Vector3(x, y, z).normalize().applyQuaternion(mq);
  const X = new THREE.Vector3(1, 0, 0).applyQuaternion(mq), Y = new THREE.Vector3(0, 1, 0).applyQuaternion(mq), Z = new THREE.Vector3(0, 0, 1).applyQuaternion(mq);
  const env = Math.min(1, t / 0.25);
  if (!bones.humanoid) return false;
  if (kind === 'wave') {
    // right arm up beside the head, forearm swinging side to side
    const swing = Math.sin(t * 9) * 0.35;
    aimBone(bones.upperR, bones.lowerR, dir(-0.55, 0.75, 0.25), 0.95 * w * env);
    aimBone(bones.lowerR, bones.handR || firstBoneChild(bones.lowerR), dir(-0.25 + swing * 0.6, 0.95, 0.15 + swing * 0.3), w * env);
    rotateWorld(bones.head, Z, -0.08 * Math.sin(t * 3), w * env);
  } else if (kind === 'ko') {
    // knocked out: head drops, torso slumps forward over the table, arms fall limp to the sides
    const k = Math.min(1, a_ease(t));
    rotateWorld(bones.torso, X, 0.55 * k, w);
    rotateWorld(bones.abdomen, X, 0.25 * k, w);
    rotateWorld(bones.neck, X, 0.35 * k, w);
    rotateWorld(bones.head, X, 0.45 * k, w);
    rotateWorld(bones.head, Z, 0.25 * k, w);
    const sway = Math.sin(t * 2.2) * 0.04 * k;
    rotateWorld(bones.torso, Z, sway, w);
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1;
      aimBone(bones['upper' + s], bones['lower' + s], dir(sg * 0.28, -0.92, 0.22), 0.9 * w * k);
      aimBone(bones['lower' + s], bones['hand' + s] || firstBoneChild(bones['lower' + s]), dir(sg * 0.12, -0.85, 0.5), 0.9 * w * k);
    }
  } else if (kind === 'headshake') {
    rotateWorld(bones.head, Y, Math.sin(t * 10) * 0.55, w);
    rotateWorld(bones.neck, Y, Math.sin(t * 10) * 0.15, w);
  }
  return true;
}

// Whole-body fallback for rigs without humanoid bones.
function fallbackPose(holder, name, t, w, base) {
  const mv = MOVES[name] || {};
  const e = Math.sin(Math.min(1, t / Math.max(0.3, mv.dur || 2)) * Math.PI) * w;
  holder.rotation.z = base.rz; holder.rotation.x = base.rx; holder.position.y = base.y;
  if (name === 'headshake' || name === 'penalty') holder.rotation.z += Math.sin(t * 12) * 0.12 * w;
  else if (name === 'ko') { holder.rotation.x += 0.9 * Math.min(1, t / 0.8) * w; }
  else if (name === 'dance' || name === 'win') { holder.rotation.z += Math.sin(t * 6) * 0.18 * w; holder.position.y += Math.abs(Math.sin(t * 6)) * 0.08 * w; }
  else holder.position.y += e * 0.06;
}

// ---------------------------------------------------------------- animation state
function activeAnim(seatId, tNow) {
  const a = S.anims.get(String(seatId)); if (!a) return null;
  const t = (tNow - a.start) / 1000;
  if (t > a.dur && !a.hold) {
    const mv = MOVES[a.name];
    if (mv && mv.then) { S.anims.set(String(seatId), { name: mv.then, start: tNow, dur: MOVES[mv.then].dur }); return activeAnim(seatId, tNow); }
    S.anims.delete(String(seatId)); (S.delLog ||= []).push('expire '+seatId+' '+a.name+' t='+t.toFixed(2)+' dur='+a.dur); return null;
  }
  return { ...a, t: Math.min(t, a.dur) };
}
function envelope(a) {
  const mv = MOVES[a.name] || {};
  const fin = 0.22, fout = 0.3;
  let w = Math.min(1, a.t / fin);
  if (!a.hold && !mv.hold) w = Math.min(w, Math.max(0, (a.dur - a.t) / fout));
  if (a.hold || mv.hold) w = Math.min(1, a.t / 0.35);
  return Math.max(0, Math.min(1, w));
}

// Pose one rig for its current animation. base = 'seated' (already posed) .
// Returns { stand, bob } for framing.
function poseRig(rig, a, mq) {
  const mv = MOVES[a.name]; if (!mv) return null;
  const w = envelope(a);
  const { model, bones, holder } = rig;
  if (!bones.humanoid) { fallbackPose(holder, a.name, a.t, w, rig.holderBase); return { stand: 0, w }; }
  let stand = 0;
  if (mv.proc) {
    procPose(model, bones, mv.proc, a.t, w, mq);
  } else if (mv.clip) {
    const [pack, clip, f0, f1, loop] = mv.clip;
    const P = S.clips[pack];
    const c = P && P.animations.find(x => x.name === clip);
    if (c) {
      const span = (f1 - f0) * c.duration;
      let ct = f0 * c.duration + (loop ? (a.t % span) : Math.min(1, a.t / Math.max(0.01, a.dur * (mv.hold ? 0.6 : 0.92))) * span);
      const bobOut = {};
      applyClip(model, bones, pack, clip, ct, w, { bobOut });
      rig.bob = bobOut.dy || 0;
    } else procPose(model, bones, 'wave', a.t, w, mq);
  }
  if (mv.stand) stand = w;
  if (a.name === 'ko') stand = 0;
  return { stand, w, bob: rig.bob || 0 };
}

// Stand up from the chair: straighten legs down (used for the companion preview; table seats stay seated-height
// but straighten their legs under the table edge so the dance reads as standing).
function straightenLegs(bones, w, mq) {
  if (!bones.thighL || w <= 0) return;
  const THREE = S.THREE;
  const down = new THREE.Vector3(0, -1, 0.05).normalize().applyQuaternion(mq);
  for (const s of ['L', 'R']) {
    const lo = bones['shin' + s]; if (!lo) continue;
    aimBone(bones['thigh' + s], lo, down, w);
    aimBone(lo, bones['foot' + s] || firstBoneChild(lo), down, w);
  }
}

// ---------------------------------------------------------------- table seats (called from heapstorm-3d.js)
export function poseSeat(seat) {
  try {
    if (!seat || !seat.model || !S.state) return;
    const id = String(seat.p && seat.p.id);
    const a = activeAnim(id, now());
    if (!a) { if (seat.cup) seat.cup.visible = false; if (seat.hsStood) { restoreSeatLift(seat); } return; }
    if (!S.THREE) return;
    if (!seat.hsBones || seat.hsBonesModel !== seat.model) { seat.hsBones = boneMap(seat.model); seat.hsBonesModel = seat.model; targetRest(seat.model, seat.hsBones); }
    const rig = seat.hsRig || (seat.hsRig = { holderBase: null });
    rig.model = seat.model; rig.bones = seat.hsBones; rig.holder = seat.modelHolder;
    if (!rig.holderBase) rig.holderBase = { rx: 0, ry: 0, rz: 0, y: seat.modelHolder.position.y };
    seat.model.getWorldQuaternion(T.mq || (T.mq = new S.THREE.Quaternion()));
    if (seat.model.userData.hsRestLocal) { resetToRest(seat.model); applySeatedPose(seat.model, seat.hsBones, T.mq); }
    const r = poseRig(rig, a, T.mq);
    if (r && r.stand > 0) { straightenLegs(seat.hsBones, r.stand * 0.85, T.mq); seat.hsStood = true; }
    updateCup(seat, seat.model, seat.hsBones, a);
  } catch (e) { if (!S.seatErr) { S.seatErr = true; console.warn('[companion] seat pose failed', e); } }
}
function restoreSeatLift(seat) { seat.hsStood = false; }

// ---------------------------------------------------------------- cup prop
function makeCup() {
  const THREE = S.THREE;
  const g = new THREE.Group(); g.name = 'hs-companion-cup';
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.11, 18, 1, false), new THREE.MeshStandardMaterial({ color: '#f4f1e8', roughness: 0.45 }));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0458, 0.0435, 0.035, 18, 1, true), new THREE.MeshStandardMaterial({ color: '#d8342a', roughness: 0.5, side: THREE.DoubleSide }));
  band.position.y = 0.005;
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.04, 18), new THREE.MeshStandardMaterial({ color: '#4a2a16', roughness: 0.3 }));
  coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.05;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 18), new THREE.MeshStandardMaterial({ color: '#f4f1e8', roughness: 0.45 }));
  handle.position.x = 0.05;
  g.add(body, band, coffee, handle);
  g.visible = false;
  return g;
}
function updateCup(owner, model, bones, a) {
  const THREE = S.THREE;
  const mv = MOVES[a.name] || {};
  if (!mv.cup || !bones.handR) { if (owner.cup) owner.cup.visible = false; return; }
  if (!owner.cup) { owner.cup = makeCup(); model.add(owner.cup); }
  const cup = owner.cup;
  // show while the hand is up near the mouth (middle of the clip)
  const u = a.t / a.dur;
  cup.visible = u > 0.08 && u < 0.94;
  const hand = bones.handR;
  model.updateWorldMatrix(true, true);
  const hp = hand.getWorldPosition(new THREE.Vector3());
  const tip = (firstBoneChild(hand) || hand).getWorldPosition(new THREE.Vector3());
  const p = hp.clone().lerp(tip, 0.6);
  model.worldToLocal(p);
  cup.position.copy(p);
  const mq = model.getWorldQuaternion(new THREE.Quaternion());
  cup.quaternion.copy(model.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(mq); // upright in model space
  const s = 1 / Math.max(1e-4, model.getWorldScale(new THREE.Vector3()).x);
  cup.scale.setScalar(s * (owner.cupScale || 1));
}

// ---------------------------------------------------------------- character selection
function equippedModelKey() {
  try { const s = JSON.parse(localStorage.getItem(CHAR_KEY) || '{}'); const id = s && typeof s.equipped === 'string' ? s.equipped : 'chibi-warrior'; return id.replace(/^chibi-/, ''); } catch { return 'warrior'; }
}
let roster = null;
async function modelFileFor(key) {
  if (!roster) { const mod = await import(/* @vite-ignore */ BASE + 'heapstorm-3d.js?v=' + (S.coreV || VERSION)); roster = mod; }
  const list = roster.CHIBI_CHARACTERS || [];
  let k = key;
  if (!list.some(c => c.id === k) && roster.PORTRAIT_TO_3D && roster.PORTRAIT_TO_3D[k]) k = roster.PORTRAIT_TO_3D[k];
  const def = list.find(c => c.id === k) || list[0];
  return { id: def.id, file: def.file };
}
async function loadModel(key) {
  await loadLibs();
  const { id, file } = await modelFileFor(key);
  if (!S.models.has(id)) S.models.set(id, S.loader.loadAsync(BASE + file + '?v=20261224r2'));
  return { id, gltf: await S.models.get(id) };
}

// ---------------------------------------------------------------- PC preview renderer
async function ensurePreview() {
  if (S.preview || S.previewLoading) return S.preview;
  S.previewLoading = true;
  try {
    await loadLibs(); await loadPacks();
    const THREE = S.THREE;
    const canvas = document.createElement('canvas'); canvas.className = 'hs-comp-canvas';
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#fff4dc', '#3a2a40', 1.5));
    const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(1.2, 2.5, 3); scene.add(key);
    const rim = new THREE.DirectionalLight('#9fc4ff', 0.8); rim.position.set(-2, 1.5, -2); scene.add(rim);
    // straight-on, forward-facing camera: on +Z looking toward -Z at the character's front (character faces +Z)
    const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);
    const holder = new THREE.Group(); scene.add(holder);
    // small chair (matches the table chairs)
    const chairMat = new THREE.MeshStandardMaterial({ color: '#3b2618', roughness: 0.7 });
    const chair = new THREE.Group();
    const seatM = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.46, 20), chairMat); seatM.position.y = 0.23; chair.add(seatM);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.07), chairMat); back.position.set(0, 0.46 + 0.28, -0.27); chair.add(back);
    holder.add(chair);
    S.preview = { canvas, renderer, scene, camera, holder, chair, model: null, mixer: null, bones: null, charId: null, stand: 0, holderBase: { rx: 0, ry: 0, rz: 0, y: 0 }, baseY: 0 };
    S.card.querySelector('.hs-comp-stage').appendChild(canvas);
  } catch (e) { console.warn('[companion] preview failed', e); }
  S.previewLoading = false;
  return S.preview;
}
async function setPreviewCharacter(key) {
  const P = await ensurePreview(); if (!P) return;
  const { id } = await modelFileFor(key);
  if (P.charId === id || P.loadingId === id) return;
  P.loadingId = id;
  try {
    const { gltf } = await loadModel(key);
    if (P.loadingId !== id) return;
    if (P.model) { P.holder.remove(P.model); }
    const THREE = S.THREE;
    const clone = S.SkeletonUtils.clone(gltf.scene);
    clone.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material) { o.material = o.material.clone(); if (o.material.isMeshStandardMaterial && !o.material.map) { o.material.emissive = o.material.color.clone(); o.material.emissiveIntensity = 0.3; } } if (/(sword|staff|dagger|weapon)/i.test(o.name)) o.visible = false; } });
    // normalise size: feet at 0, height ~1.2 like the table
    clone.updateWorldMatrix(true, true);
    const box = new THREE.Box3(); clone.traverse(o => { if (o.isMesh && o.visible && !/(sword|staff|dagger|weapon)/i.test(o.name)) box.expandByObject(o); });
    const h = Math.max(0.01, box.max.y - box.min.y);
    const scale = 1.22 / h;
    clone.scale.setScalar(scale);
    const bones = boneMap(clone);
    targetRest(clone, bones);
    // seated: same drop as the table (hips on the chair cushion)
    clone.position.y = 0.46 - box.min.y * scale - 0.14;
    const d = rigData(clone); if (d) clone.position.y = 0.46 - 0.008 - d.under * scale;
    // Gary (Dec 24): straight-on, forward-facing seated view, as the player across the table sees your character.
    // At rotation 0 the knight's visor faces the +Z camera straight on (verified in screenshots); a 180 degree turn shows its back.
    clone.rotation.y = 0;
    P.holder.add(clone);
    P.model = clone; P.bones = bones; P.charId = id; P.baseY = clone.position.y; P.cup = null;
    P.mixer = new THREE.AnimationMixer(clone);
    const idle = (gltf.animations || []).find(c => c.name === 'Idle') || (gltf.animations || []).find(c => /idle/i.test(c.name));
    if (idle) P.mixer.clipAction(idle).play();
    P.holderBase = { rx: 0, ry: 0, rz: 0, y: 0 };
  } catch (e) { console.warn('[companion] character load failed', key, e); }
}
function renderPreview(dt, tNow) {
  const P = S.preview; if (!P || !P.model) return;
  const THREE = S.THREE;
  const a = S.state ? activeAnim(S.state.youId, tNow) : null;
  S.frames = (S.frames||0)+1; S.dbg = { frames: S.frames, at: Math.round(tNow), a: a && a.name, you: S.state && S.state.youId, keys: [...S.anims.keys()] };
  resetToRest(P.model);
  if (P.mixer) P.mixer.update(dt);
  const mq = P.model.getWorldQuaternion(new THREE.Quaternion()); // model-space -> world (model is turned to face the camera)
  applySeatedPose(P.model, P.bones, mq);
  P.model.position.y = P.baseY;
  let standTarget = 0;
  if (a) {
    const rig = { model: P.model, bones: P.bones, holder: P.holder, holderBase: P.holderBase };
    let r = null; try { r = poseRig(rig, a, mq); } catch (e) { S.poseErr = String(e && e.stack || e).slice(0, 400); }
    if (r) standTarget = r.stand || 0;
    if (r && r.stand > 0) {
      straightenLegs(P.bones, r.stand, mq);
      // lift so the feet come down to the floor as the legs straighten
      P.model.updateWorldMatrix(true, true);
      const box = new THREE.Box3().setFromObject(P.model, false);
      P.model.position.y += (0 - box.min.y) * r.stand;
    }
    if (r && r.bob) P.model.position.y += r.bob * 0.6 * (r.w || 1);
    updateCup(P, P.model, P.bones, a);
  } else if (P.cup) P.cup.visible = false;
  // KO slump for the preview: lean the holder forward a touch is already in the clip
  P.stand += (standTarget - P.stand) * Math.min(1, dt * 5);
  // framing: seated = head + torso + lap; standing = whole body. Straight-on from +Z, never mirrored.
  const s = P.stand;
  const targetY = 0.92 + (0.62 - 0.92) * s;
  const dist = 2.55 + (3.9 - 2.55) * s;
  P.camera.position.set(0, targetY + 0.12 - 0.02 * s, dist);
  P.camera.lookAt(0, targetY, 0);
  P.chair.visible = s < 0.6;
  const c = P.canvas; const w = c.clientWidth || 180, h = c.clientHeight || 200;
  if (c.width !== Math.round(w * P.renderer.getPixelRatio()) || c.height !== Math.round(h * P.renderer.getPixelRatio())) P.renderer.setSize(w, h, false);
  P.camera.aspect = w / h; P.camera.updateProjectionMatrix();
  P.renderer.render(P.scene, P.camera);
}
function disposePreview() {
  const P = S.preview; if (!P) return;
  try { P.renderer.dispose(); P.renderer.forceContextLoss(); } catch {}
  P.canvas.remove(); S.preview = null;
}

// ---------------------------------------------------------------- DOM: PC card + mobile pill
function buildUI() {
  if (S.card) return;
  const card = document.createElement('div');
  card.className = 'hs-comp-card'; card.setAttribute('aria-label', 'Your 3D character');
  card.innerHTML = '<div class="hs-comp-stage"></div><div class="hs-comp-name"></div><div class="hs-comp-bar" role="toolbar" aria-label="Character moves"></div>';
  const bar = card.querySelector('.hs-comp-bar');
  for (const n of BUTTONS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hs-comp-btn'; b.dataset.move = n;
    b.title = MOVES[n].label; b.setAttribute('aria-label', MOVES[n].label);
    b.innerHTML = '<span class="hs-comp-ico">' + MOVES[n].icon + '</span><span class="hs-comp-lbl">' + MOVES[n].label.replace('Stand & ', '') + '</span>';
    b.addEventListener('click', e => { e.stopPropagation(); triggerLocal(n); });
    bar.appendChild(b);
  }
  document.body.appendChild(card); S.card = card;

  const pill = document.createElement('button');
  pill.type = 'button'; pill.className = 'hs-comp-pill'; pill.setAttribute('aria-expanded', 'false'); pill.setAttribute('aria-label', 'Character moves');
  pill.innerHTML = '<span>🕺</span><span>Moves</span>';
  const menu = document.createElement('div'); menu.className = 'hs-comp-menu'; menu.setAttribute('role', 'menu');
  for (const n of BUTTONS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hs-comp-mbtn'; b.dataset.move = n;
    b.innerHTML = '<span>' + MOVES[n].icon + '</span><span>' + MOVES[n].label + '</span>';
    b.addEventListener('click', e => { e.stopPropagation(); triggerLocal(n); menu.classList.remove('open'); pill.setAttribute('aria-expanded', 'false'); });
    menu.appendChild(b);
  }
  pill.addEventListener('click', e => { e.stopPropagation(); const open = menu.classList.toggle('open'); pill.setAttribute('aria-expanded', String(open)); });
  document.addEventListener('pointerdown', e => { if (menu.classList.contains('open') && !menu.contains(e.target) && e.target !== pill && !pill.contains(e.target)) { menu.classList.remove('open'); pill.setAttribute('aria-expanded', 'false'); } }, true);
  document.body.appendChild(pill); document.body.appendChild(menu);
  S.movesPill = pill; S.movesMenu = menu;
}

const rectOf = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' ? r : null; };
function handLeft() {
  let left = Infinity;
  document.querySelectorAll('.app.game .hand .hcard').forEach(e => { const r = e.getBoundingClientRect(); if (r.width) left = Math.min(left, r.left); });
  return left;
}
function handRects() {
  return [...document.querySelectorAll('.app.game .hand .hcard')].map(e => e.getBoundingClientRect()).filter(r => r.width > 0);
}
// [BOT-DECIDED] Placement. Q: where exactly in the bottom-left can the companion sit with zero overlap?
// The 3D hand is drawn on the canvas (the DOM hand is hidden), and on 1024-1440px wide screens the 3D fan reaches
// almost to the left edge, while the hidden DOM hand rects do not match it. Options: (a) measure DOM rects,
// (b) always use the free floor area in the bottom-left ABOVE the hand. Chose (b): the card sits left-aligned with its
// bottom just above the top of the hand, so it never covers hand cards, the card-count badge, buzzers or nametags.
function placePC() {
  const card = S.card;
  const hrs = handRects();
  const handTop = hrs.length ? Math.min(...hrs.map(r => r.top)) : window.innerHeight * 0.75;
  card.classList.add('compact');
  const bottomEdge = handTop - 10;
  const h = Math.max(120, Math.min(168, bottomEdge - window.innerHeight * 0.42));
  const w = Math.round(h * 0.80) + 64;
  card.style.width = w + 'px'; card.style.height = h + 'px';
  card.style.bottom = (window.innerHeight - bottomEdge) + 'px';
  card.style.left = '10px';
}
function placeMobile() {
  const pill = S.movesPill, menu = S.movesMenu;
  // [BOT-DECIDED] Mobile Moves pill sits on the LEFT edge just above the hand's top edge: the right side holds the
  // Playable / log buttons and the right opponent, the centre holds your buzzer, and the bottom-left holds the card count.
  const hrs = handRects();
  const handTop = hrs.length ? Math.min(...hrs.map(r => r.top)) : window.innerHeight * 0.8;
  pill.style.left = '8px'; pill.style.right = 'auto';
  const ph = pill.offsetHeight || 31;
  // the 3D hand is drawn on the canvas and reaches ~70px higher than the hidden DOM hand rects on phones
  const cardsTop = handTop - (window.innerWidth < 700 ? 72 : 20);
  const top = Math.max(60, cardsTop - ph - 8);
  pill.style.top = top + 'px';
  // menu opens to the RIGHT of the pill, bottom-aligned with it, so it stays above the hand and left of the buzzer
  menu.style.left = (8 + (pill.offsetWidth || 82) + 6) + 'px'; menu.style.right = 'auto';
  const mh = menu.offsetHeight || 210;
  menu.style.top = Math.max(56, top + ph - mh) + 'px';
}
function updateVisibility() {
  buildUI();
  const on = is3DOn() && !!document.querySelector('.app.game');
  S.active3d = on;
  const pc = isPC();
  const showCard = on && pc;
  S.card.classList.toggle('show', showCard);
  const showPill = on && !pc;
  S.movesPill.classList.toggle('show', showPill);
  S.movesMenu.classList.toggle('allowed', showPill);
  if (!showPill) { S.movesMenu.classList.remove('open'); }
  if (showCard) { placePC(); ensurePreview().then(() => setPreviewCharacter(equippedModelKey())); }
  else if (S.preview && (!on || !pc)) disposePreview();
  if (showPill) placeMobile();
  if (!on) { if (S.anims.size) (S.delLog ||= []).push('clear-off'); S.anims.clear(); S.prev = null; }
}

// ---------------------------------------------------------------- triggers
function normName(n) { const k = String(n || '').toLowerCase().replace(/[^a-z_]/g, ''); return MOVES[k] ? k : (ALIAS[k] || null); }
function playMove(seatId, name, opts = {}) {
  const mv = MOVES[name]; if (!mv || seatId == null) return false;
  S.anims.set(String(seatId), { name, start: now(), dur: opts.dur || mv.dur, hold: !!mv.hold && !!opts.holdKO });
  S.log.push({ seatId: String(seatId), name, at: Date.now(), src: opts.src || 'local' }); if (S.log.length > 50) S.log.shift();
  return true;
}
function triggerLocal(name) {
  name = normName(name); if (!name || !S.state) return false;
  if (!is3DOn()) return false;
  const t = Date.now(); if (t - S.lastLocalTrigger < 600) return false; S.lastLocalTrigger = t;
  playMove(S.state.youId, name, { src: 'button' });
  sendNet(S.state.youId, name);
  return true;
}

// ---------------------------------------------------------------- automatic game reactions
function snapshot(st) {
  const m = {};
  for (const p of st.players || []) m[String(p.id)] = { hand: p.handCount | 0, out: !!p.out, bot: !!p.bot, turn: !!p.isTurn };
  return { players: m, pending: st.pendingDraw | 0, emotes: (st.emotes || []).map(e => String(e.seatId) + '|' + e.kind + '|' + String(e.value).slice(0, 40) + '|' + (e.at > Date.now() + 30000 ? 'dom' : e.at)).join(';'), top: st.top ? JSON.stringify(st.top) : '' };
}
function detect(st) {
  const cur = snapshot(st); const prev = S.prev; S.prev = cur;
  const you = String(st.youId);
  if (!prev) return;
  for (const id of Object.keys(cur.players)) {
    const c = cur.players[id], p = prev.players[id]; if (!p) continue;
    const d = c.hand - p.hand;
    if (c.out && !p.out) { playMove(id, 'ko', { holdKO: true, src: 'auto' }); S.koDone.add(id); continue; }
    if (!c.out && p.out) S.anims.delete(id);
    if (d >= 2) playMove(id, 'penalty', { src: 'auto' });
    else if (d === 1) playMove(id, 'draw', { src: 'auto' });
    else if (d < 0 && c.hand === 0 && !c.out) playMove(id, 'win', { src: 'auto' });            // placed the final card
    else if (d < 0 && prev.pending > 0 && cur.pending > 0 && id !== you ? false : false) { /* noop */ }
    // draw battle won: the pending draw stack was bounced/passed on by the player who just played (their hand shrank, stack still pending or grew)
    if (d < 0 && prev.pending > 0 && c.hand > 0 && /bounce|reverse/i.test(document.querySelector('.fx-banner.bounce') ? 'bounce' : '')) playMove(id, 'cheer', { src: 'auto' });
  }
  // emote / buzzer reaction: a seat whose emote bubble is new reacts
  if (cur.emotes !== prev.emotes) {
    for (const e of st.emotes || []) {
      const key = String(e.seatId) + '|' + e.kind + '|' + String(e.value).slice(0, 40);
      if (!prev.emotes.includes(key)) { const id = String(e.seatId); if (!S.anims.has(id)) playMove(id, id === you ? 'buzzer' : 'nod', { src: 'auto' }); }
    }
  }
  // round over: winner dances
  const end = document.querySelector('.app.game .endpanel');
  if (end && !S.endSeen) {
    S.endSeen = true;
    const txt = end.textContent || '';
    const winner = (st.players || []).find(p => p.name && txt.includes(p.name));
    if (winner) playMove(winner.id, 'win', { src: 'auto' }); else playMove(you, 'win', { src: 'auto' });
  } else if (!end) S.endSeen = false;
}
function ambient(tNow) {
  if (!S.state || !is3DOn()) return;
  if (!S.ambientAt) { S.ambientAt = tNow + 14000; return; }
  if (tNow < S.ambientAt) return;
  S.ambientAt = tNow + 18000 + Math.random() * 14000;
  const st = S.state; const you = String(st.youId);
  const me = (st.players || []).find(p => String(p.id) === you);
  if (me && !me.isTurn && !me.out && !S.anims.has(you)) playMove(you, 'drink', { src: 'ambient' });
  // bots occasionally sip or look around while waiting
  const bots = (st.players || []).filter(p => p.bot && !p.out && !p.isTurn && String(p.id) !== you && !S.anims.has(String(p.id)));
  if (bots.length && Math.random() < 0.6) { const b = bots[Math.floor(Math.random() * bots.length)]; playMove(b.id, Math.random() < 0.5 ? 'drink' : 'headshake', { src: 'ambient' }); }
}

// ---------------------------------------------------------------- online relay (existing room realtime channel)
// COD-430: the room socket is captured by 3d/realtime-tap.js, loaded synchronously before the app bundle.
// It understands Supabase Realtime v2 array frames [join_ref, ref, topic, event, payload] and v1 objects,
// and records the socket from ANY realtime:heapstorm-* frame. The old hook here ignored array frames and
// was installed only after the dynamic import, so moves never reached the other players.
const normPlayer = s => String(s || '').replace(/\s*⛈\s*$/, '').trim().toLowerCase();
function hookSockets() {
  if (window.__hsCompWsHook) return; window.__hsCompWsHook = true;
  const RT = window.__hsRT;
  if (RT && RT.on) { RT.on((ev, body) => { if (ev === 'hs_move') onRemoteMove(body); }); return; }
  // Fallback if the early tap is missing: same rules, installed late.
  const OS = WebSocket.prototype.send;
  const parse = d => { try { const m = JSON.parse(d); return Array.isArray(m) ? { join_ref: m[0], ref: m[1], topic: m[2], event: m[3], payload: m[4], v2: true } : m; } catch { return null; } };
  WebSocket.prototype.send = function (data) {
    try {
      if (typeof data === 'string' && data.includes('realtime:heapstorm-')) {
        const m = parse(data);
        if (m && typeof m.topic === 'string' && m.topic.startsWith('realtime:heapstorm-')) { S.net.ws = this; S.net.topic = m.topic; S.net.v2 = !!m.v2; if (m.event === 'phx_join' || S.net.joinRef == null) S.net.joinRef = m.join_ref || m.ref; }
      }
    } catch {}
    return OS.apply(this, arguments);
  };
  S.net.attach = ws => { if (ws && !ws.__hsComp) { ws.__hsComp = true; try { ws.addEventListener('message', ev => onWsMessage(ev.data)); } catch {} } };
}
// Map a remote sender to the seat id this client uses for that player.
function resolveRemoteSeat(seatId, name) {
  const st = S.state; if (!st) return seatId == null ? null : String(seatId);
  const players = st.players || [];
  if (seatId != null && players.some(p => String(p.id) === String(seatId))) return String(seatId);
  const nn = normPlayer(name);
  if (nn) {
    const hits = players.filter(p => normPlayer(p.name) === nn && String(p.id) !== String(st.youId));
    if (hits.length === 1) return String(hits[0].id);
  }
  return seatId == null ? null : String(seatId);
}
function onRemoteMove(body) {
  if (!body || !body.move || !S.state) return;
  const n = normName(body.move); if (!n) return;
  const id = resolveRemoteSeat(body.seatId, body.name);
  if (id == null || id === String(S.state.youId)) return;
  playMove(id, n, { src: 'net' });
}
function onWsMessage(data) {
  try {
    if (typeof data !== 'string' || !data.includes('hs_move')) return;
    const m = JSON.parse(data);
    const event = Array.isArray(m) ? m[3] : m.event;
    if (event !== 'broadcast') return;
    const payload = Array.isArray(m) ? m[4] : m.payload;
    if (!payload || payload.event !== 'hs_move') return;
    onRemoteMove(payload.payload);
  } catch {}
}
function myName() {
  const me = S.state && (S.state.players || []).find(p => String(p.id) === String(S.state.youId));
  if (me && me.name) return String(me.name);
  const el = document.querySelector('.app.game .me-seat .oname');
  return el ? el.textContent.replace(/\s*⛈\s*$/, '').trim() : '';
}
function sendNet(seatId, move) {
  try {
    const payload = { seatId: String(seatId), move, name: myName() };
    const RT = window.__hsRT;
    if (RT && RT.send) { RT.send('hs_move', payload); return; }
    const ws = S.net.ws; if (!ws || ws.readyState !== 1 || !S.net.topic) return;
    S.net.attach && S.net.attach(ws);
    const ref = String(Date.now() % 1000000);
    const body = { type: 'broadcast', event: 'hs_move', payload };
    ws.send(JSON.stringify(S.net.v2 === false ? { topic: S.net.topic, event: 'broadcast', payload: body, ref, join_ref: S.net.joinRef } : [S.net.joinRef, ref, S.net.topic, 'broadcast', body]));
  } catch {}
}

// ---------------------------------------------------------------- bridge API
export function onTableState(st, view) {
  S.view = view || S.view; S.state = st;
  if (!st) return;
  detect(st);
}
export function onViewDisposed() { S.view = null; (S.delLog ||= []).push('disposed'); S.anims.clear(); S.prev = null; disposePreview(); }
export function setCoreVersion(v) { S.coreV = v; }

function loop() {
  S.raf = requestAnimationFrame(loop);
  const t = now(); const dt = Math.min(0.05, (t - (S.lastT || t)) / 1000); S.lastT = t;
  updateVisibility();
  if (S.net.ws && S.net.attach) S.net.attach(S.net.ws);
  if (!S.active3d) return;
  ambient(t);
  if (S.card && S.card.classList.contains('show')) {
    const key = equippedModelKey();
    if (S.preview && S.wantKey !== key) { S.wantKey = key; setPreviewCharacter(key); }
    if (S.preview) { const nm = S.card.querySelector('.hs-comp-name'); if (nm && S.preview.charId && nm.dataset.id !== S.preview.charId) { nm.dataset.id = S.preview.charId; nm.textContent = S.preview.charId.replace(/^meshy-/, '').replace(/-/g, ' '); } }
    renderPreview(dt, t);
  }
}

function boot() {
  hookSockets();
  loadPacks().catch(() => {});
  if (!S.raf) loop();
  // QA helpers
  window.triggerCompanionAnim = (name, seatId) => {
    const n = normName(name); if (!n || !S.state) return false;
    const id = seatId == null ? S.state.youId : seatId;
    const ok = playMove(id, n, { src: 'qa', holdKO: n === 'ko' });
    if (String(id) === String(S.state.youId)) sendNet(id, n);
    return ok;
  };
  window.companionPreviewDebug = () => ({
    active3d: S.active3d, pc: isPC(), cardShown: !!(S.card && S.card.classList.contains('show')), pillShown: !!(S.movesPill && S.movesPill.classList.contains('show')),
    cardRect: S.card ? S.card.getBoundingClientRect().toJSON() : null, pillRect: S.movesPill ? S.movesPill.getBoundingClientRect().toJSON() : null,
    character: S.preview ? S.preview.charId : null, rotY: S.preview && S.preview.model ? S.preview.model.rotation.y : null, cam: S.preview ? S.preview.camera.position.toArray() : null, headW: S.preview && S.preview.bones && S.preview.bones.head ? S.preview.bones.head.getWorldPosition(new S.THREE.Vector3()).toArray() : null, footW: S.preview && S.preview.bones && S.preview.bones.footL ? S.preview.bones.footL.getWorldPosition(new S.THREE.Vector3()).toArray() : null, toeDir: (()=>{try{const P=S.preview; const f=P.bones.footL; const c=firstBoneChild(f); const a=f.getWorldPosition(new S.THREE.Vector3()); const b=c.getWorldPosition(new S.THREE.Vector3()); return b.sub(a).normalize().toArray()}catch(e){return null}})(), previewReady: !!(S.preview && S.preview.model), stand: S.preview ? S.preview.stand : null,
    humanoid: S.preview && S.preview.bones ? S.preview.bones.humanoid : null,
    packs: Object.fromEntries(Object.entries(S.clips).map(([k, v]) => [k, v ? v.animations.map(a => a.name) : null])),
    anims: [...S.anims.entries()].map(([id, a]) => ({ id, name: a.name, t: +((now() - a.start) / 1000).toFixed(2) })),
    youId: S.state ? S.state.youId : null, players: S.state ? S.state.players.map(p => ({ id: p.id, hand: p.handCount, out: p.out, bot: p.bot })) : null,
    log: S.log.slice(-15), del: (S.delLog||[]).slice(-8), dbg: S.dbg, clipDbg: S.clipDbg, face: (()=>{ try { const P=S.preview; const b=P.bones; const pos=o=>o.getWorldPosition(new S.THREE.Vector3()); const side=pos(b.upperL).sub(pos(b.upperR)).normalize(); const up=pos(b.head).sub(pos(b.hips)).normalize(); const fwd=new S.THREE.Vector3().crossVectors(side,up).normalize(); return { fwd: fwd.toArray().map(v=>+v.toFixed(2)), modelRotY: +P.model.rotation.y.toFixed(2), holderRotY: +P.holder.rotation.y.toFixed(2), headY:+pos(b.head).y.toFixed(2), footY:+pos(b.footL).y.toFixed(2) }; } catch(e) { return String(e); } })(), poseErr: S.poseErr, on: is3DOn(), net: { topic: (window.__hsRT && window.__hsRT.topic) || S.net.topic, tap: window.__hsRT ? window.__hsRT.debug() : null },
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
