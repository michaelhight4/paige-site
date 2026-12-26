// scene-3d.js — the 3D Card Lounge table: felt, shoe, chip tray, cards, chips, seated characters, camera.
// Rendering only. Game rules live in rules-blackjack.js; this file just shows what the controller tells it.
//
// Z-fighting rules (Gary's standing 3D QA): every flat item on the felt has its own height layer,
// and decals use polygonOffset. Layers (world Y):
//   felt 0.000 | glow rings 0.004 | cards 0.012 + 0.003 per stacked card | chips 0.02 + stack
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { FELT_W, FELT_H, TABLE_W, TABLE_D, SEATS, seatSpots, texToWorld, drawBlackjackFelt, drawCardFace, drawCardBack, drawChip } from './felt-textures.js';

// Character + chair scale. 2.0x the original 1.55 height so torsos, shoulders and heads read clearly.
export const CHAR_H = 3.1;
export const SEAT_SCALE = 2.0;

export const LAYERS = { felt: 0, glow: 0.004, card: 0.012, cardStep: 0.003, chip: 0.02, chipStep: 0.035 };
const CARD_W = 0.62, CARD_H = 0.87;
const CHIP_R = 0.17, CHIP_T = 0.035;

export class LoungeScene {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.id = 'lounge-canvas';
    this.visible = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#120a0c');
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.raycaster = new THREE.Raycaster();

    this.scene.add(new THREE.HemisphereLight('#fff4e0', '#3a1a22', 1.1));
    const key = new THREE.DirectionalLight('#fff1d6', 1.6);
    key.position.set(2, 9, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 25 });
    this.scene.add(key);

    this.cardMeshes = [];
    this.chipMeshes = [];
    this.spotTargets = [];
    this.glows = {};
    this.characters = [];
    this.mixers = [];
    this.clock = new THREE.Clock();
    this.faceCache = new Map();
    this.onSpotClick = null;
    this.time = 0;

    this.buildRoom();
    this.buildTable();
    this.buildSpots();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.renderer.domElement.addEventListener('pointerup', (e) => this.handlePointer(e));
    this.renderer.domElement.addEventListener('pointermove', (e) => this.handleHover(e));
    this.renderer.domElement.addEventListener('pointerleave', () => { if (this.onSpotHover) this.onSpotHover(null); });
    this.hoverSpot = null;
    this.onSpotHover = null;
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  buildRoom() {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: '#241216', roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -1.2; floor.receiveShadow = true;
    this.scene.add(floor);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 16, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#1d0f14', side: THREE.BackSide, roughness: 1 }));
    wall.position.y = 5;
    this.scene.add(wall);
  }

  buildTable() {
    // Wooden rim
    const wood = new THREE.MeshStandardMaterial({ color: '#4a2a17', roughness: 0.55 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.42, 96), wood);
    rim.scale.set(TABLE_W / 2 + 0.55, 1, TABLE_D / 2 + 0.55);
    rim.position.y = -0.215; // solid top cap stays just under the felt (it covered the felt before)
    rim.receiveShadow = true; rim.castShadow = true;
    this.scene.add(rim);
    // Padded rail
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 12, 128), new THREE.MeshStandardMaterial({ color: '#2a140c', roughness: 0.4 }));
    rail.rotation.x = Math.PI / 2;
    rail.scale.set(TABLE_W / 2 + 0.42, TABLE_D / 2 + 0.42, 1);
    rail.position.y = 0.03;
    this.scene.add(rail);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.05, 96), new THREE.MeshStandardMaterial({ color: '#1a3d2a', roughness: 0.8 }));
    base.scale.set(TABLE_W / 2 + 0.2, 1, TABLE_D / 2 + 0.2);
    base.position.y = -0.035; // top sits below the felt so it never covers it
    this.scene.add(base);

    // Felt surface
    this.feltCanvas = document.createElement('canvas');
    this.feltTexture = new THREE.CanvasTexture(this.feltCanvas);
    this.feltTexture.colorSpace = THREE.SRGBColorSpace;
    this.feltTexture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const feltGeo = new THREE.CircleGeometry(1, 128); feltGeo.rotateX(-Math.PI / 2); feltGeo.scale(TABLE_W / 2, 1, TABLE_D / 2);
    { const pos = feltGeo.attributes.position, uvA = feltGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) uvA.setXY(i, pos.getX(i) / TABLE_W + 0.5, 0.5 - pos.getZ(i) / TABLE_D); }
    const felt = new THREE.Mesh(feltGeo, new THREE.MeshBasicMaterial({ map: this.feltTexture, toneMapped: false, side: THREE.DoubleSide }));
    felt.rotation.x = 0; // geometry is already laid flat
    felt.position.y = LAYERS.felt;
    felt.receiveShadow = true;
    felt.name = 'felt';
    this.scene.add(felt);
    this.felt = felt;

    // Dealer chip tray
    const tray = new THREE.Group();
    const trayBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.7), new THREE.MeshStandardMaterial({ color: '#3a2214', roughness: 0.5 }));
    tray.add(trayBase);
    const chipCols = ['#b3121f', '#1b3478', '#1d1d1f', '#0f5a3a', '#5b2a86', '#c58a12'];
    chipCols.forEach((col, i) => {
      for (let k = 0; k < 7; k++) {
        const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 24), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
        ch.position.set(-1.05 + i * 0.42, 0.075 + k * 0.031, 0);
        tray.add(ch);
      }
    });
    const tp = texToWorld(1500, 150);
    tray.position.set(tp.x - 1.9, 0.06, tp.z + 0.05);
    this.scene.add(tray);

    // Card shoe
    const shoe = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 1.3), new THREE.MeshStandardMaterial({ color: '#111114', roughness: 0.35, transparent: true, opacity: 0.92 }));
    body.position.y = 0.28; body.rotation.x = -0.18;
    shoe.add(body);
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.95), new THREE.MeshStandardMaterial({ color: '#f4f1e8', roughness: 0.6 }));
    stack.position.set(0, 0.36, -0.05); stack.rotation.x = -0.18;
    shoe.add(stack);
    shoe.position.set(tp.x + 2.6, 0.0, tp.z + 0.25);
    shoe.rotation.y = -0.5;
    this.scene.add(shoe);
    this.shoeGroup = shoe;

    // Discard tray
    const discard = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 1.1), new THREE.MeshStandardMaterial({ color: '#1c1c22', roughness: 0.4, transparent: true, opacity: 0.8 }));
    discard.position.set(tp.x + 3.9, 0.17, tp.z + 0.3);
    this.scene.add(discard);
  }

  setFeltTheme(theme) {
    drawBlackjackFelt(this.feltCanvas, theme);
    this.feltTexture.needsUpdate = true;
  }

  setCardBack(back) {
    this.cardBack = back;
    const c = document.createElement('canvas');
    drawCardBack(c, back);
    if (this.backTexture) this.backTexture.dispose();
    this.backTexture = new THREE.CanvasTexture(c);
    this.backTexture.colorSpace = THREE.SRGBColorSpace;
    this.backTexture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    for (const m of this.cardMeshes) if (m.userData.faceDown) { m.material[2].map = this.backTexture; m.material[2].needsUpdate = true; }
  }

  buildSpots() {
    // Invisible click targets + glow rings for the local player's four spots.
    const spots = seatSpots(0);
    for (const key of ['main', 'triple', 'bust', 'lucky7']) {
      const s = spots[key];
      const target = new THREE.Mesh(new THREE.CircleGeometry(s.worldR * 1.08, 40), new THREE.MeshBasicMaterial({ visible: false }));
      target.rotation.x = -Math.PI / 2;
      target.position.set(s.world.x, LAYERS.glow, s.world.z);
      target.userData.spot = key;
      this.scene.add(target);
      this.spotTargets.push(target);

      const glow = new THREE.Mesh(
        new THREE.RingGeometry(s.worldR * 1.02, s.worldR * 1.22, 48),
        new THREE.MeshBasicMaterial({ color: key === 'main' ? '#ffe27a' : '#8fe3ff', transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(s.world.x, LAYERS.glow, s.world.z);
      glow.renderOrder = 2;
      this.scene.add(glow);
      this.glows[key] = glow;
    }
  }

  setGlow(mode) {
    // mode: 'betting' (main pulses strong, sides shimmer), 'main-done', or 'off'
    this.glowMode = mode;
  }

  spotAt(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.spotTargets, false);
    return hits.length ? hits[0].object.userData.spot : null;
  }

  handleHover(e) {
    if (!this.onSpotHover) return;
    this.hoverSpot = this.spotAt(e);
    this.onSpotHover(this.hoverSpot, e);
  }

  setHoverSpot(spot) { this.hoverSpot = spot || null; }

  handlePointer(e) {
    if (!this.onSpotClick) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.spotTargets, false);
    if (hits.length) this.onSpotClick(hits[0].object.userData.spot);
  }

  // Screen position (CSS px) of a felt point, for DOM badges.
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: (v.x + 1) / 2 * rect.width, y: (1 - v.y) / 2 * rect.height };
  }

  faceTexture(c) {
    const id = c.rank + c.suit;
    if (!this.faceCache.has(id)) {
      const cv = document.createElement('canvas');
      drawCardFace(cv, c);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      this.faceCache.set(id, t);
    }
    return this.faceCache.get(id);
  }

  chipTexture(value) {
    this.chipCache = this.chipCache || new Map();
    if (!this.chipCache.has(value)) {
      const cv = document.createElement('canvas');
      drawChip(cv, value);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      this.chipCache.set(value, t);
    }
    return this.chipCache.get(value);
  }

  clearCards() { for (const m of this.cardMeshes) this.scene.remove(m); this.cardMeshes = []; }
  clearChips() { for (const m of this.chipMeshes) this.scene.remove(m); this.chipMeshes = []; }

  // Place a card lying flat. rot = rotation around Y so the card faces its seat.
  addCard(c, x, z, level, rot = 0, faceDown = false) {
    const geo = new THREE.BoxGeometry(CARD_W, 0.004, CARD_H);
    const side = new THREE.MeshStandardMaterial({ color: '#e9e4d8', roughness: 0.6 });
    const face = new THREE.MeshStandardMaterial({ map: faceDown ? this.backTexture : this.faceTexture(c), roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const back = new THREE.MeshStandardMaterial({ map: this.backTexture, roughness: 0.55 });
    // BoxGeometry groups: +x, -x, +y (top), -y (bottom), +z, -z
    const mesh = new THREE.Mesh(geo, [side, side, face, back, side, side]);
    mesh.position.set(x, LAYERS.card + level * LAYERS.cardStep, z);
    mesh.rotation.y = rot;
    mesh.castShadow = true;
    mesh.userData.faceDown = faceDown;
    mesh.userData.card = c;
    this.scene.add(mesh);
    this.cardMeshes.push(mesh);
    return mesh;
  }

  addChipStack(amount, x, z) {
    if (!amount) return;
    // Break the amount into 1,000 / 500 / 100 chips.
    const chips = [];
    let left = amount;
    for (const v of [1000, 500, 100]) while (left >= v && chips.length < 14) { chips.push(v); left -= v; }
    chips.reverse();
    chips.forEach((v, i) => {
      const side = new THREE.MeshStandardMaterial({ color: v === 100 ? '#1d1d1f' : v === 500 ? '#5b2a86' : '#c58a12', roughness: 0.5 });
      const top = new THREE.MeshStandardMaterial({ map: this.chipTexture(v), roughness: 0.5 });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(CHIP_R, CHIP_R, CHIP_T, 32), [side, top, side]);
      m.position.set(x, LAYERS.chip + i * LAYERS.chipStep, z);
      m.castShadow = true;
      this.scene.add(m);
      this.chipMeshes.push(m);
    });
  }

  async loadCharacters(localCharacterId) {
    const loader = new GLTFLoader();
    const ids = [localCharacterId, 'chibi_rogue', 'chibi_wizard'];
    if (ids[1] === localCharacterId) ids[1] = 'chibi_ranger';
    if (ids[2] === localCharacterId) ids[2] = 'chibi_cleric';
    for (const ch of this.characters) this.scene.remove(ch.root);
    this.characters = []; this.mixers = [];
    const loaded = await Promise.all(ids.map(id => loader.loadAsync('models/' + id + '.glb').catch(() => null)));
    // Seats: local player at bottom (near camera), AI left and right. Dealer stands behind the far side.
    // Pulled outward past the padded rail (outer rail ~8.05 x 5.05) so chairs and bodies never clip it.
    const placements = [
      { seat: 0, x: 0, z: 7.15, face: Math.PI },
      { seat: 1, x: -9.35, z: 2.15, face: Math.PI * 0.62 },
      { seat: 2, x: 9.35, z: 2.15, face: -Math.PI * 0.62 },
    ];
    placements.forEach((p, i) => {
      const root = new THREE.Group();
      this.addChair(root);
      const gltf = loaded[i];
      if (gltf) {
        const model = SkeletonUtils.clone(gltf.scene);
        // Uniform character scale at every seat: normalize each model to the same height.
        const box = new THREE.Box3().setFromObject(model);
        const h = box.max.y - box.min.y || 1;
        const scale = CHAR_H / h;
        model.scale.setScalar(scale);
        model.position.y = -box.min.y * scale + 0.49 * SEAT_SCALE; // sit on the scaled chair seat
        model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
        root.add(model);
        const idle = gltf.animations.find(a => a.name === 'Idle') || gltf.animations[0];
        if (idle) {
          const mixer = new THREE.AnimationMixer(model);
          mixer.clipAction(idle).play();
          this.mixers.push(mixer);
        }
      }
      root.position.set(p.x, -1.2, p.z);
      root.rotation.y = p.face;
      this.scene.add(root);
      this.characters.push({ root, seat: p.seat });
    });
    // dealer
    const dealerGltf = await loader.loadAsync('models/chibi_monk.glb').catch(() => null);
    if (dealerGltf) {
      const root = new THREE.Group();
      const model = SkeletonUtils.clone(dealerGltf.scene);
      const box = new THREE.Box3().setFromObject(model);
      const h = box.max.y - box.min.y || 1;
      model.scale.setScalar(CHAR_H / h);
      model.position.y = -box.min.y * (CHAR_H / h);
      model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
      root.add(model);
      root.position.set(0, -1.15, -6.85); // dealer stands behind the rail with clear space, same character height as the seats
      this.scene.add(root);
      const idle = dealerGltf.animations.find(a => a.name === 'Idle');
      if (idle) { const mixer = new THREE.AnimationMixer(model); mixer.clipAction(idle).play(); this.mixers.push(mixer); }
      this.characters.push({ root, seat: 'dealer' });
    }
  }

  addChair(root) {
    const chair = new THREE.Group();
    chair.scale.setScalar(SEAT_SCALE);
    root.add(chair);
    root = chair;
    const mat = new THREE.MeshStandardMaterial({ color: '#3b1d14', roughness: 0.6 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 1.0), mat);
    seat.position.y = 0.42; seat.castShadow = true;
    root.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.12), mat);
    back.position.set(0, 1.1, 0.5);
    root.add(back);
    for (const [x, z] of [[-0.45, -0.4], [0.45, -0.4], [-0.45, 0.4], [0.45, 0.4]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8), mat);
      leg.position.set(x, 0.21, z);
      root.add(leg);
    }
  }

  setVisible(v) {
    this.visible = v;
    this.renderer.domElement.style.display = v ? 'block' : 'none';
    if (v) this.resize();
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Seated player view across the felt. Wider lens on narrow screens so the whole felt fits.
    const portrait = w / h < 0.9;
    this.camera.fov = portrait ? 74 : 58;
    if (portrait) this.camera.position.set(0, 16.5, 15.5); // pull back so larger side seats stay fully on a phone screen
    else this.camera.position.set(0, 12.5, 13.2); // pulled back and up so the larger side seats fit fully beside the rail
    this.camera.lookAt(0, -0.2, portrait ? -0.4 : -0.2);
    this.camera.updateProjectionMatrix();
  }

  animate() {
    requestAnimationFrame(this.animate);
    if (!this.visible) return;
    const dt = this.clock.getDelta();
    this.time += dt;
    for (const m of this.mixers) m.update(dt);
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
    for (const [key, glow] of Object.entries(this.glows)) {
      let op = 0;
      if (this.glowMode === 'betting') op = key === 'main' ? 0.45 + 0.5 * pulse : 0.15 + 0.2 * pulse;
      else if (this.glowMode === 'main-done') op = key === 'main' ? 0.25 : 0.12 + 0.15 * pulse;
      if (this.hoverSpot === key) op = 0.95;
      glow.material.opacity = op;
      glow.scale.setScalar(this.hoverSpot === key ? 1.12 : 1);
    }
    this.renderer.render(this.scene, this.camera);
  }
}

export { seatSpots, texToWorld, SEATS };
