// Heapstorm: No Quarter — true first-person "seated at the table" 3D view (Three.js).
// Self-contained ES module. Renders an oval felt table from the player's own seat at eye level,
// 3D chibi opponents (Quaternius RPG Characters, CC0) around the far side, centre piles, and the
// player's own hand fanned in the lower foreground with full click/hover interactivity.
//
// Usage (host app):
//   import { createHeapstorm3D } from './heapstorm-3d.js';
//   const view = createHeapstorm3D({ container, assetBase: '/heapstorm/', threeBase: '/heapstorm/vendor/three/',
//                                    onPlayCard: id => ..., onDraw: () => ..., onToggle: mode => ... });
//   view.update(state);   // see normalizeState() for the shape
//   view.setVisible(true|false);  view.dispose();
//
// threeBase must contain three.module.js and addons/loaders/GLTFLoader.js + addons/utils/SkeletonUtils.js
// (vendored Three r170). Models live at assetBase + 'models3d/chibi_<id>.glb'.

export const CHIBI_CHARACTERS = [
  { id: 'warrior', name: 'Warrior',  file: 'models3d/chibi_warrior.glb', idle: ['Idle'] },
  { id: 'wizard',  name: 'Wizard',   file: 'models3d/chibi_wizard.glb',  idle: ['Idle'] },
  { id: 'ranger',  name: 'Ranger',   file: 'models3d/chibi_ranger.glb',  idle: ['Idle'] },
  { id: 'rogue',   name: 'Rogue',    file: 'models3d/chibi_rogue.glb',   idle: ['Idle'] },
  { id: 'monk',    name: 'Monk',     file: 'models3d/chibi_monk.glb',    idle: ['Idle'] },
  { id: 'cleric',  name: 'Cleric',   file: 'models3d/chibi_cleric.glb',  idle: ['Idle'] },
  // Quaternius Ultimate Animated Characters (CC0), matched to the 2D pop-out portrait roster
  { id: 'knight',       name: 'Knight',        file: 'models3d/uac_knight_golden_male.glb', idle: ['Idle'], portrait: 'knight' },
  { id: 'pirate',       name: 'Pirate',        file: 'models3d/uac_pirate_male.glb',        idle: ['Idle'], portrait: 'pirate' },
  { id: 'samurai',      name: 'Samurai',       file: 'models3d/uac_kimono_male.glb',        idle: ['Idle'], portrait: 'samurai' },
  { id: 'farmer',       name: 'Farmer',        file: 'models3d/uac_worker_male.glb',        idle: ['Idle'], portrait: 'farmer' },
  { id: 'viking',       name: 'Viking',        file: 'models3d/uac_viking_male.glb',        idle: ['Idle'], portrait: 'viking' },
  { id: 'cowboy',       name: 'Cowboy',        file: 'models3d/uac_cowboy_male.glb',        idle: ['Idle'], portrait: 'cowboy' },
  { id: 'ninja',        name: 'Ninja',         file: 'models3d/uac_ninja_male.glb',         idle: ['Idle'], portrait: 'ninja' },
  { id: 'chef',         name: 'Chef',          file: 'models3d/uac_chef_male.glb',          idle: ['Idle'], portrait: 'chef' },
  { id: 'witch',        name: 'Witch',         file: 'models3d/uac_witch.glb',              idle: ['Idle'], portrait: 'witch' },
  { id: 'detective',    name: 'Detective',     file: 'models3d/uac_suit_male.glb',          idle: ['Idle'], portrait: 'detective' },
  { id: 'madscientist', name: 'Mad Scientist', file: 'models3d/uac_doctor_male_young.glb',  idle: ['Idle'], portrait: 'madscientist' },
  { id: 'cow',          name: 'Barnyard Cow',  file: 'models3d/uac_cow.glb',                idle: ['Idle'], portrait: 'cow' },
  { id: 'shiba',        name: 'Shiba Dog',     file: 'models3d/uac_pug.glb',                idle: ['Idle'], portrait: 'shiba' },
  { id: 'goblin',       name: 'Grumpy Goblin', file: 'models3d/uac_goblin_male.glb',        idle: ['Idle'], portrait: 'goblin' },
  { id: 'skeleton',     name: 'Skeleton',      file: 'models3d/uac_zombie_male.glb',        idle: ['Idle'], portrait: 'skeleton' },
  { id: 'elf',          name: 'Elf',           file: 'models3d/uac_elf.glb',                idle: ['Idle'] },
  { id: 'casual',       name: 'Casual Guy',    file: 'models3d/uac_casual_male.glb',        idle: ['Idle'] },
];
// 2D portrait ids -> 3D model ids (portraits without a rigged 3D match yet fall back to a close archetype)
export const PORTRAIT_TO_3D = {
  knight: 'knight', pirate: 'pirate', samurai: 'samurai', farmer: 'farmer', wizard: 'wizard', viking: 'viking', rogue: 'rogue',
  cowboy: 'cowboy', ninja: 'ninja', chef: 'chef', witch: 'witch', detective: 'detective', madscientist: 'madscientist',
  cow: 'cow', shiba: 'shiba', goblin: 'goblin', skeleton: 'skeleton',
  lumberjack: 'farmer', astronaut: 'casual', jester: 'elf', alien: 'elf', robot: 'cleric',
  chicken: 'cow', fish: 'cow', frog: 'goblin', penguin: 'shiba', raccoon: 'goblin', wizardcat: 'shiba', duck: 'cow', dragon: 'goblin',
};
const SEAT_Y = 0.46;   // default / lowest chair cushion height (each chair is raised to meet its sitter, see calibrateSeating)
const SEAT_Y_MAX = 0.74;
// Seating is measured from the model at load. Only add an entry here if a specific model needs a nudge:
//   { '<character id>': { shoulderY: <metres above floor>, cushionY: <fixed cushion height>, dy: <extra lift>, dz: <forward shift>, scale: <size multiplier> } }
export const SEAT_OVERRIDES = {};
const CHAR_H = 1.22;   // chibi height in metres
const BOT_CYCLE = ['cowboy', 'witch', 'ninja', 'cow', 'pirate', 'chef', 'goblin', 'knight', 'viking', 'shiba', 'wizard', 'samurai', 'detective', 'rogue', 'skeleton', 'farmer', 'madscientist', 'ranger', 'elf', 'monk', 'cleric', 'casual', 'warrior'];

// Table themes keyed by the Store "wedge" id used by the 2D table.
export const TABLE_THEMES = {
  slate:              { felt: '#1f5a4a', felt2: '#0c2a25', rail: '#3a2416', railHi: '#7a5436' },
  crimson:            { felt: '#7a1f2b', felt2: '#3d0d14', rail: '#3a2416', railHi: '#7a5436' },
  indigo:             { felt: '#2f2f8f', felt2: '#151545', rail: '#3a2416', railHi: '#7a5436' },
  emerald:            { felt: '#1ea86a', felt2: '#0b4a2e', rail: '#3a2416', railHi: '#7a5436' },
  solar:              { felt: '#b07d1c', felt2: '#5a3c08', rail: '#3a2416', railHi: '#9a6a36' },
  cyber:              { felt: '#0b4f55', felt2: '#04262a', rail: '#0e1a1c', railHi: '#00c8c8', neon: '#00e5e5' },
  underwater:         { felt: '#0f6f86', felt2: '#063243', rail: '#2b3a44', railHi: '#6fa8b8' },
  desert:             { felt: '#b98a4a', felt2: '#6e4a1e', rail: '#5a3a1e', railHi: '#c9a26a' },
  volcanic:           { felt: '#2a2326', felt2: '#100c0e', rail: '#1a1214', railHi: '#ff5226', neon: '#ff5226' },
  void:               { felt: '#1d1740', felt2: '#08061a', rail: '#14102a', railHi: '#9d7dff', neon: '#9d7dff' },
  forest:             { felt: '#2f6b34', felt2: '#123016', rail: '#3a2a16', railHi: '#7a5a36' },
  'q-belltowers':     { felt: '#2d5a3a', felt2: '#142a1c', rail: '#3a2416', railHi: '#7a5436', art: 'quaternius/wedge-belltowers.webp' },
  'q-treasure':       { felt: '#155a78', felt2: '#082a3c', rail: '#3a2416', railHi: '#7a5436', art: 'quaternius/wedge-treasure.webp' },
  'q-cult':           { felt: '#8a6536', felt2: '#3e2a12', rail: '#3a2416', railHi: '#7a5436', art: 'quaternius/wedge-cult.webp' },
  'q-seamonster':     { felt: '#167a74', felt2: '#083834', rail: '#3a2416', railHi: '#7a5436', art: 'quaternius/wedge-seamonster.webp' },
  'animal-cheetah':   { felt: '#c9902f', felt2: '#8a5e18', rail: '#3a2416', railHi: '#8a6036', pattern: 'cheetah' },
  'animal-leopard':   { felt: '#c69a55', felt2: '#8a6630', rail: '#3a2416', railHi: '#8a6036', pattern: 'leopard' },
  'animal-tiger':     { felt: '#c9651f', felt2: '#7a3a0e', rail: '#2a1a0c', railHi: '#7a4a26', pattern: 'tiger' },
  'animal-zebra':     { felt: '#e6e1d6', felt2: '#a8a39a', rail: '#1b1b1f', railHi: '#5a5a60', pattern: 'zebra' },
  'animal-cowhide':   { felt: '#efe9dc', felt2: '#bdb5a4', rail: '#2a1e16', railHi: '#6a5444', pattern: 'cowhide' },
  'animal-giraffe':   { felt: '#e0b25a', felt2: '#9a7430', rail: '#4a2e16', railHi: '#8a5a2a', pattern: 'giraffe' },
  'chasing-rgb':      { felt: '#262933', felt2: '#090a0e', rail: '#15161b', railHi: '#2a2c34', rgb: true },
};

export const PALETTE = {
  coral:  { fill: '#e53935', ink: '#4a0d0b', label: 'Red',    suit: '\u25CF' },
  teal:   { fill: '#1e88e5', ink: '#06294a', label: 'Blue',   suit: '\u25B2' },
  violet: { fill: '#2e9e4f', ink: '#0b3318', label: 'Green',  suit: '\u25C6' },
  amber:  { fill: '#f4b400', ink: '#3f2c00', label: 'Yellow', suit: '\u2605' },
};
const COLOR_ORDER = ['teal', 'coral', 'violet', 'amber'];

const VIEW_KEY = 'hs_view_mode';
export function getSavedViewMode() { try { return localStorage.getItem(VIEW_KEY) === '3d' ? '3d' : '2d'; } catch { return '2d'; } }
export function saveViewMode(m) { try { localStorage.setItem(VIEW_KEY, m === '3d' ? '3d' : '2d'); } catch {} }

// ---------- small utilities ----------
function mulberry(seed) { let t = seed | 0; return () => { t = (t + 0x6d2b79f5) | 0; let r = Math.imul(t ^ (t >>> 15), t | 1); r ^= r + Math.imul(r ^ (r >>> 7), r | 61); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

// ---------- card art (canvas 2D, mirrors the 2D CardFace look) ----------
function faceInfo(c) {
  switch (c.kind) {
    case 'number': return { big: String(c.value ?? '') };
    case 'skip': return { icon: 'skip', sub: 'SKIP' };
    case 'reverse': return { icon: 'reverse', sub: 'REVERSE' };
    case 'draw2': return { big: '+2' };
    case 'draw4': return { big: '+4' };
    case 'discardAll': return { icon: 'discardAll', sub: 'DISCARD ALL' };
    case 'universalDump': return { icon: 'discardAll', sub: 'DISCARD ALL', banner: 'MATCH WIDE' };
    case 'skipAll': return { icon: 'skipAll', sub: 'SKIP ALL' };
    case 'wildRevDraw4': return { big: '+4', icon: 'reverse' };
    case 'wildDraw6': return { big: '+6' };
    case 'wildDraw10': return { big: '+10' };
    case 'wildRoulette': return { icon: 'roulette', sub: 'ROULETTE' };
    case 'colorSwap': return { swap: true };
    case 'handReset': return { icon: 'handReset', sub: 'STORM RESET' };
    default: return { big: '?' };
  }
}
const CORNER = { skip: '\u2298', reverse: '\u21C4', draw2: '+2', draw4: '+4', discardAll: 'ALL', universalDump: 'MW', skipAll: '\u2298\u2298', wildRevDraw4: '+4', wildDraw6: '+6', wildDraw10: '+10', wildRoulette: '\u25CE', colorSwap: '\u21C4', handReset: '\u21BB7' };
const cornerOf = c => c.kind === 'number' ? String(c.value ?? '') : (CORNER[c.kind] ?? '');

function drawIcon(ctx, kind, color) {
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'skip' || kind === 'skipAll') {
    ctx.beginPath(); ctx.arc(50, 72, kind === 'skipAll' ? 17 : 20, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(36, 86); ctx.lineTo(64, 58); ctx.stroke();
    if (kind === 'skipAll') { ctx.setLineDash([5, 6]); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(50, 72, 28, 0, Math.PI * 2); ctx.stroke(); }
  } else if (kind === 'reverse') {
    ctx.beginPath(); ctx.moveTo(30, 64); ctx.lineTo(66, 64); ctx.moveTo(58, 55); ctx.lineTo(67, 64); ctx.lineTo(58, 73); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(70, 84); ctx.lineTo(34, 84); ctx.moveTo(42, 75); ctx.lineTo(33, 84); ctx.lineTo(42, 93); ctx.stroke();
  } else if (kind === 'discardAll') {
    ctx.lineWidth = 5; rr(ctx, 30, 52, 24, 34, 4); ctx.stroke(); rr(ctx, 40, 56, 24, 34, 4); ctx.stroke();
    rr(ctx, 50, 60, 24, 34, 4); ctx.save(); ctx.globalAlpha = 0.25; ctx.fill(); ctx.restore(); ctx.stroke();
  } else if (kind === 'roulette') {
    COLOR_ORDER.forEach((k, i) => { const a0 = (i * 90 - 90) * Math.PI / 180, a1 = ((i + 1) * 90 - 90) * Math.PI / 180; ctx.beginPath(); ctx.moveTo(50, 72); ctx.arc(50, 72, 24, a0, a1); ctx.closePath(); ctx.fillStyle = PALETTE[k].fill; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); });
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(50, 72, 7, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'handReset') {
    ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(50, 72, 26, Math.PI, Math.PI * 1.8, false); ctx.stroke();
    ctx.fillStyle = '#7fe9ff'; ctx.beginPath(); ctx.moveTo(22, 52); ctx.lineTo(34, 63); ctx.lineTo(18, 68); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 28px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('7', 50, 74);
  }
  ctx.restore();
}

export function drawCardFace(ctx, card, W = 256, H = 384) {
  const s = W / 100; ctx.save(); ctx.scale(s, s);
  const pal = card.color ? PALETTE[card.color] : null;
  const fill = pal ? pal.fill : '#1c2030';
  rr(ctx, 1.5, 1.5, 97, 147, 11); ctx.fillStyle = '#fbf7ef'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.27)'; ctx.lineWidth = 1.5; ctx.stroke();
  rr(ctx, 6, 6, 88, 138, 8); ctx.fillStyle = fill; ctx.fill();
  if (!pal) COLOR_ORDER.forEach((k, i) => { ctx.beginPath(); ctx.arc(56 + i * 8, 15, 3, 0, Math.PI * 2); ctx.fillStyle = PALETTE[k].fill; ctx.fill(); });
  ctx.beginPath(); ctx.moveTo(50, 30); ctx.lineTo(80, 47); ctx.lineTo(80, 103); ctx.lineTo(50, 120); ctx.lineTo(20, 103); ctx.lineTo(20, 47); ctx.closePath();
  if (pal) { ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill(); } else { ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.33)'; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke(); }
  const f = faceInfo(card);
  if (f.icon) {
    ctx.save();
    if (card.kind === 'universalDump') { ctx.translate(0, 9); ctx.translate(50, 70); ctx.scale(0.62, 0.62); ctx.translate(-50, -72); }
    else if (f.big) ctx.translate(0, -14);
    else { ctx.translate(50, 70); ctx.scale(0.8, 0.8); ctx.translate(-50, -72); }
    drawIcon(ctx, f.icon, pal ? pal.fill : '#ffffff'); ctx.restore();
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  if (f.big) { const L = f.big.length; const size = f.icon ? 26 : L >= 3 ? 30 : L === 2 ? 36 : 48; ctx.font = '900 ' + size + 'px system-ui, sans-serif'; ctx.fillStyle = pal ? pal.ink : '#fff'; ctx.fillText(f.big, 50, f.icon ? 108 : 90 - size * 0.0 + size * 0.0); }
  if (f.sub && !(f.big && f.icon)) { ctx.font = '800 9px system-ui, sans-serif'; ctx.fillStyle = pal ? pal.ink : '#fff'; ctx.fillText(f.sub, 50, card.kind === 'universalDump' ? 114 : f.big ? 60 : 107); }
  if (f.swap) {
    COLOR_ORDER.forEach((k, i) => { ctx.save(); ctx.translate(50, 75); ctx.rotate(i * Math.PI / 2 + Math.PI / 4); ctx.fillStyle = PALETTE[k].fill; ctx.fillRect(2, -22, 20, 20); ctx.restore(); });
    ctx.font = '900 9px system-ui, sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('COLOR SWAP', 50, 112);
  }
  if (f.banner) {
    ctx.fillStyle = '#0d1324'; ctx.fillRect(6, 40, 88, 15); ctx.strokeStyle = '#ffd978'; ctx.lineWidth = 1.6; ctx.strokeRect(6, 40, 88, 15);
    ctx.fillStyle = '#b8892a'; ctx.beginPath(); ctx.moveTo(6, 40); ctx.lineTo(1, 47.5); ctx.lineTo(6, 55); ctx.fill(); ctx.beginPath(); ctx.moveTo(94, 40); ctx.lineTo(99, 47.5); ctx.lineTo(94, 55); ctx.fill();
    ctx.font = '900 10.5px system-ui, sans-serif'; ctx.fillStyle = '#ffd978'; ctx.fillText('MATCH WIDE', 50, 51.5);
  }
  const suit = pal ? pal.suit : '\u2726';
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
  for (const flip of [false, true]) {
    ctx.save(); if (flip) { ctx.translate(50, 75); ctx.rotate(Math.PI); ctx.translate(-50, -75); }
    ctx.font = '900 16px system-ui, sans-serif'; ctx.fillText(cornerOf(card), 12, 24);
    ctx.font = '900 12px system-ui, sans-serif'; ctx.fillText(suit, 13, 38);
    ctx.restore();
  }
  ctx.restore();
}

export function drawCardBack(ctx, W = 256, H = 384, sleeveImg = null) {
  const s = W / 100; ctx.save(); ctx.scale(s, s);
  rr(ctx, 1.5, 1.5, 97, 147, 11); ctx.fillStyle = '#0e1424'; ctx.fill();
  ctx.save(); rr(ctx, 4, 4, 92, 142, 8.5); ctx.clip();
  if (sleeveImg) { ctx.drawImage(sleeveImg, 4, 4, 92, 142); }
  else {
    const g = ctx.createLinearGradient(0, 0, 100, 150); g.addColorStop(0, '#1a2450'); g.addColorStop(1, '#0a0f24'); ctx.fillStyle = g; ctx.fillRect(0, 0, 100, 150);
    // Layered storm waves emblem (simplified Option C look)
    const cols = ['#e53935', '#1e88e5', '#2e9e4f', '#f4b400'];
    for (let layer = 0; layer < 4; layer++) {
      ctx.beginPath(); const y0 = 62 + layer * 9;
      ctx.moveTo(0, y0); for (let x = 0; x <= 100; x += 5) ctx.lineTo(x, y0 + Math.sin((x / 100) * Math.PI * 2 + layer) * 6);
      ctx.lineTo(100, 150); ctx.lineTo(0, 150); ctx.closePath(); ctx.fillStyle = cols[layer]; ctx.globalAlpha = 0.85 - layer * 0.12; ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(50, 50, 18, 0, Math.PI * 2); ctx.fillStyle = '#0e1424'; ctx.fill(); ctx.strokeStyle = '#f2c144'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f2c144'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('\u26C8', 50, 56);
  }
  ctx.restore();
  rr(ctx, 4.5, 4.5, 91, 141, 8); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
}

// ---------- felt textures ----------
function feltTextureCanvas(theme, W = 1024, H = 768) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(W * 0.5, H * 0.42, W * 0.05, W * 0.5, H * 0.5, W * 0.62);
  g.addColorStop(0, theme.felt); g.addColorStop(1, theme.felt2); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rnd = mulberry(1337);
  const P = theme.pattern;
  if (P === 'cheetah') {
    for (let i = 0; i < 150; i++) { const x = rnd() * W, y = rnd() * H, r = 9 + rnd() * 9; ctx.save(); ctx.translate(x, y); ctx.rotate(rnd() * Math.PI); ctx.fillStyle = rnd() > 0.5 ? 'rgba(29,18,10,.78)' : 'rgba(36,22,9,.75)'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * (0.65 + rnd() * 0.3), 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  } else if (P === 'leopard') {
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W, y = rnd() * H, s = 1.6 + rnd() * 0.9; ctx.save(); ctx.translate(x, y); ctx.rotate(rnd() * Math.PI * 2); ctx.scale(s, s);
      ctx.beginPath(); const n = 5 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) { const a0 = (k / n) * Math.PI * 2, a1 = ((k + 0.72) / n) * Math.PI * 2; ctx.moveTo(Math.cos(a0) * 17, Math.sin(a0) * 15); ctx.quadraticCurveTo(Math.cos((a0 + a1) / 2) * 22, Math.sin((a0 + a1) / 2) * 20, Math.cos(a1) * 17, Math.sin(a1) * 15); }
      ctx.strokeStyle = 'rgba(42,26,12,.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
      ctx.fillStyle = 'rgba(138,90,34,.55)'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  } else if (P === 'tiger' || P === 'zebra') {
    const tiger = P === 'tiger'; const step = tiger ? 78 : 64;
    for (let x = -40; x < W + 40; x += step) {
      for (const top of [true, false]) {
        ctx.beginPath(); const dir = top ? 1 : -1; const y0 = top ? -10 : H + 10; const len = H * (0.35 + rnd() * 0.3);
        const w = tiger ? 16 + rnd() * 10 : 20 + rnd() * 8;
        ctx.moveTo(x, y0); ctx.bezierCurveTo(x + 14, y0 + dir * len * 0.35, x - 12, y0 + dir * len * 0.7, x + 6, y0 + dir * len);
        ctx.lineTo(x + 6 + w * 0.4, y0 + dir * len * 0.92); ctx.bezierCurveTo(x + w, y0 + dir * len * 0.6, x + w - 10, y0 + dir * len * 0.3, x + w, y0);
        ctx.closePath(); ctx.fillStyle = tiger ? 'rgba(26,15,8,.82)' : 'rgba(27,27,31,.88)'; ctx.fill();
      }
    }
  } else if (P === 'cowhide') {
    for (let i = 0; i < 16; i++) {
      const cx = rnd() * W, cy = rnd() * H, R = 50 + rnd() * 70; ctx.beginPath();
      const pts = 9; for (let k = 0; k <= pts; k++) { const a = (k / pts) * Math.PI * 2; const r = R * (0.65 + rnd() * 0.55); const x = cx + Math.cos(a) * r * 1.25, y = cy + Math.sin(a) * r; if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.closePath(); ctx.fillStyle = 'rgba(23,23,26,.88)'; ctx.fill();
    }
  } else if (P === 'giraffe') {
    const cw = 120, ch = 100;
    for (let y = -ch; y < H + ch; y += ch) for (let x = -cw; x < W + cw; x += cw) {
      const ox = x + (rnd() - 0.5) * 20, oy = y + (rnd() - 0.5) * 20; ctx.beginPath();
      ctx.moveTo(ox + 8, oy + 10); ctx.lineTo(ox + cw * 0.55, oy + 4); ctx.lineTo(ox + cw * 0.8, oy + ch * 0.35); ctx.lineTo(ox + cw * 0.5, oy + ch * 0.7); ctx.lineTo(ox + 4, oy + ch * 0.55); ctx.closePath();
      ctx.fillStyle = 'rgba(138,79,31,.82)'; ctx.fill(); ctx.strokeStyle = theme.felt; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.stroke();
    }
  }
  if (theme.rgb) { ctx.strokeStyle = 'rgba(255,255,255,.045)'; ctx.lineWidth = 2; for (let x = 0; x < W; x += 46) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 0; y < H; y += 46) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
  // felt fibre noise
  const img = ctx.getImageData(0, 0, W, H); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
  return cv;
}

function woodTextureCanvas() {
  const W = 512, H = 128, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); const rnd = mulberry(7);
  for (let i = 0; i < 70; i++) { const y = rnd() * H; ctx.strokeStyle = 'rgba(0,0,0,' + (0.05 + rnd() * 0.16) + ')'; ctx.lineWidth = 0.6 + rnd() * 2; ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 2.5); ctx.stroke(); }
  return cv;
}

// ---------- state normalisation ----------
export function normalizeState(s = {}) {
  const players = Array.isArray(s.players) ? s.players : [];
  return {
    theme: s.theme || 'slate',
    youId: s.youId ?? null,
    players: players.map((p, i) => ({ id: p.id ?? String(i), name: p.name ?? 'Player', handCount: p.handCount ?? 0, isTurn: !!p.isTurn, out: !!p.out, bot: !!p.bot, characterId: p.characterId || null, wedgeId: p.wedgeId || null, score: p.score ?? 0, calledLast: !!p.calledLast })),
    hand: (s.hand || []).map(c => ({ ...c, playable: c.playable !== false })),
    top: s.top || null,
    trail: s.trail || [],
    drawCount: s.drawCount ?? 0,
    activeColor: s.activeColor || null,
    pendingDraw: s.pendingDraw ?? 0,
    canDraw: s.canDraw !== false,
    direction: s.direction ?? 1,
    emotes: s.emotes || [],
    log: Array.isArray(s.log) ? s.log : [],   // table log, oldest first; drives the card flights
    instant: !!s.instant,
    sleeveId: s.sleeveId || 'classic',
  };
}

// ---------- main ----------
export function createHeapstorm3D(opts) {
  const container = opts.container;
  const assetBase = opts.assetBase ?? '/heapstorm/';
  const threeBase = (opts.threeBase ?? (assetBase + 'vendor/three/')).replace(/\/?$/, '/');
  let THREE, GLTFLoader, SkeletonUtils;
  let renderer, scene, camera, canvas, overlay, toggleBtn;
  let disposed = false, visible = false, raf = 0;
  const clock = { last: performance.now(), t: 0 };
  const state = { cur: normalizeState({}), seats: new Map(), handCards: [], hover: null, selected: null };
  const loaders = { gltf: null, models: new Map(), texLoader: null };
  const felt = {}; const rgbMats = [];
  const TABLE = { rx: 2.25, rz: 1.42, top: 0.76, railW: 0.17, railH: 0.10 };
  const raycaster = { rc: null, ndc: null };
  const listeners = [];
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ready = (async () => {
    THREE = await import(/* @vite-ignore */ threeBase + 'three.module.js');
    ({ GLTFLoader } = await import(/* @vite-ignore */ threeBase + 'addons/loaders/GLTFLoader.js'));
    SkeletonUtils = await import(/* @vite-ignore */ threeBase + 'addons/utils/SkeletonUtils.js');
    if (disposed) return;
    build();
  })();

  function on(el, ev, fn, o) { el.addEventListener(ev, fn, o); listeners.push(() => el.removeEventListener(ev, fn, o)); }

  function build() {
    canvas = document.createElement('canvas');
    canvas.className = 'hs3d-canvas';
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'none' });
    overlay = document.createElement('div');
    overlay.className = 'hs3d-overlay';
    Object.assign(overlay.style, { position: 'absolute', inset: '0', pointerEvents: 'none', overflow: 'hidden', fontFamily: 'system-ui, sans-serif' });
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(canvas); container.appendChild(overlay);

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b0e18');
    scene.fog = new THREE.Fog('#0b0e18', 9, 18);
    camera = new THREE.PerspectiveCamera(55, 1, 0.05, 60);

    // warm room lighting
    scene.add(new THREE.HemisphereLight('#ffe9cf', '#2a1d16', 1.35));
    const key = new THREE.DirectionalLight('#fff1dc', 1.9); key.position.set(-1.8, 4.2, 2.6); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4; key.shadow.bias = -0.0008;
    scene.add(key);
    const rim = new THREE.DirectionalLight('#9fc4ff', 0.55); rim.position.set(2.5, 2.5, -3.5); scene.add(rim);
    const lamp = new THREE.PointLight('#ffd9a0', 6, 9, 1.6); lamp.position.set(0, 2.6, -0.2); scene.add(lamp);

    buildRoom();
    buildTable();
    buildPiles();
    buildRimFx(); buildDirFx();
    fx.group = new THREE.Group(); scene.add(fx.group); _qf = new THREE.Quaternion(); _yAxis = new THREE.Vector3(0, 1, 0);
    handGroup = new THREE.Group(); camera.add(handGroup); scene.add(camera);

    tmpV = new THREE.Vector3(); raycaster.rc = new THREE.Raycaster(); raycaster.ndc = new THREE.Vector2();
    on(canvas, 'pointermove', onPointerMove);
    on(canvas, 'pointerdown', onPointerDown);
    on(canvas, 'pointerleave', () => setHover(null));
    on(window, 'resize', resize);
    resize();
    applyTheme(state.cur.theme);
    rebuildSeats(); rebuildHand();
    if (visible) start();
  }

  let handGroup, camBase = null, _qf = null, _yAxis = null;
  const piles = {};

  function buildRoom() {
    // floor + back wall: a dim tavern-like room so the seated view feels enclosed, not floating
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 48), new THREE.MeshStandardMaterial({ color: '#2a1d15', roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; floor.receiveShadow = true; scene.add(floor);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 7, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#1a1410', roughness: 1, side: THREE.BackSide }));
    wall.position.y = 3.4; scene.add(wall);
  }

  function ellipseShape(rx, rz, hole) {
    const sh = hole ? null : new THREE.Shape();
    const path = hole || sh; path.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0); return sh;
  }

  function buildTable() {
    const wood = new THREE.CanvasTexture(woodTextureCanvas()); wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.colorSpace = THREE.SRGBColorSpace;
    // table body (apron) — elliptical cylinder
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.0, TABLE.top - 0.08, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#2b1b11', roughness: 0.7, map: wood }));
    body.scale.set(TABLE.rx + TABLE.railW, 1, TABLE.rz + TABLE.railW); body.position.y = (TABLE.top - 0.08) / 2; body.castShadow = true; scene.add(body);
    // pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, TABLE.top - 0.1, 24), new THREE.MeshStandardMaterial({ color: '#241710', roughness: 0.8 }));
    ped.position.y = (TABLE.top - 0.1) / 2 - 0.05; scene.add(ped);

    // felt
    const feltGeo = new THREE.ShapeGeometry(ellipseShape(TABLE.rx, TABLE.rz), 96);
    // remap UVs to 0..1
    const pos = feltGeo.attributes.position, uv = feltGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (2 * TABLE.rx) + 0.5, pos.getY(i) / (2 * TABLE.rz) + 0.5);
    felt.mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0 });
    felt.mesh = new THREE.Mesh(feltGeo, felt.mat); felt.mesh.rotation.x = -Math.PI / 2; felt.mesh.position.y = TABLE.top; felt.mesh.receiveShadow = true; scene.add(felt.mesh);

    // rail: ring between outer and inner ellipse, extruded slightly
    const railShape = ellipseShape(TABLE.rx + TABLE.railW, TABLE.rz + TABLE.railW);
    const hole = new THREE.Path(); hole.absellipse(0, 0, TABLE.rx - 0.005, TABLE.rz - 0.005, 0, Math.PI * 2, true, 0); railShape.holes.push(hole);
    const railGeo = new THREE.ExtrudeGeometry(railShape, { depth: TABLE.railH, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 96 });
    felt.railMat = new THREE.MeshStandardMaterial({ color: '#3a2416', roughness: 0.45, map: wood });
    const rail = new THREE.Mesh(railGeo, felt.railMat); rail.rotation.x = -Math.PI / 2; rail.position.y = TABLE.top - 0.03; rail.castShadow = true; rail.receiveShadow = true; scene.add(rail);
    // rail highlight trim (outer lip)
    const lipShape = ellipseShape(TABLE.rx + TABLE.railW + 0.03, TABLE.rz + TABLE.railW + 0.03);
    const lipHole = new THREE.Path(); lipHole.absellipse(0, 0, TABLE.rx + TABLE.railW - 0.01, TABLE.rz + TABLE.railW - 0.01, 0, Math.PI * 2, true, 0); lipShape.holes.push(lipHole);
    felt.lipMat = new THREE.MeshStandardMaterial({ color: '#7a5436', roughness: 0.4 });
    const lip = new THREE.Mesh(new THREE.ExtrudeGeometry(lipShape, { depth: 0.05, bevelEnabled: false, curveSegments: 96 }), felt.lipMat);
    lip.rotation.x = -Math.PI / 2; lip.position.y = TABLE.top - 0.075; scene.add(lip);

    // Chasing RGB ring: a thin emissive band on the outer rail, hue scrolls with time
    const rgbGeo = new THREE.ExtrudeGeometry((() => { const s = ellipseShape(TABLE.rx + TABLE.railW + 0.035, TABLE.rz + TABLE.railW + 0.035); const h = new THREE.Path(); h.absellipse(0, 0, TABLE.rx + TABLE.railW - 0.03, TABLE.rz + TABLE.railW - 0.03, 0, Math.PI * 2, true, 0); s.holes.push(h); return s; })(), { depth: TABLE.railH + 0.07, bevelEnabled: false, curveSegments: 128 });
    felt.rgbMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    felt.rgbMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = { value: 0 }; felt.rgbUniform = sh.uniforms.uTime;
      sh.vertexShader = 'varying vec3 vRgbPos;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRgbPos = position;');
      sh.fragmentShader = 'uniform float uTime; varying vec3 vRgbPos;\n vec3 hsHue(float h){ return clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0); }\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float hsA = atan(vRgbPos.y / ' + (TABLE.rz + TABLE.railW).toFixed(3) + ', vRgbPos.x / ' + (TABLE.rx + TABLE.railW).toFixed(3) + ') / 6.2831853;\n diffuseColor.rgb = hsHue(fract(hsA * 2.0 - uTime * 0.25)) * 1.35;');
    };
    felt.rgb = new THREE.Mesh(rgbGeo, felt.rgbMat); felt.rgb.rotation.x = -Math.PI / 2; felt.rgb.position.y = TABLE.top - 0.08; felt.rgb.visible = false; scene.add(felt.rgb);
    // glow halo under the RGB ring
    felt.rgbGlowMat = felt.rgbMat.clone(); felt.rgbGlowMat.onBeforeCompile = felt.rgbMat.onBeforeCompile; felt.rgbGlowMat.transparent = true; felt.rgbGlowMat.opacity = 0.35; felt.rgbGlowMat.blending = THREE.AdditiveBlending; felt.rgbGlowMat.depthWrite = false;
    const glowShape = ellipseShape(TABLE.rx + TABLE.railW + 0.22, TABLE.rz + TABLE.railW + 0.22); const gh = new THREE.Path(); gh.absellipse(0, 0, TABLE.rx + TABLE.railW + 0.02, TABLE.rz + TABLE.railW + 0.02, 0, Math.PI * 2, true, 0); glowShape.holes.push(gh);
    felt.rgbGlow = new THREE.Mesh(new THREE.ShapeGeometry(glowShape, 96), felt.rgbGlowMat); felt.rgbGlow.rotation.x = -Math.PI / 2; felt.rgbGlow.position.y = TABLE.top - 0.079; felt.rgbGlow.visible = false; scene.add(felt.rgbGlow);
  }

  function cardTexture(draw) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 384; draw(cv.getContext('2d'));
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  }
  const faceTexCache = new Map();
  function faceTexture(card) {
    const k = card.kind + ':' + card.color + ':' + (card.value ?? '');
    if (!faceTexCache.has(k)) faceTexCache.set(k, cardTexture(ctx => drawCardFace(ctx, card)));
    return faceTexCache.get(k);
  }
  let backTex = null; let haloTex = null;
  function makeHaloTexture() { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); const g = c.createRadialGradient(128,128,10,128,128,126); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.35,'rgba(255,220,90,.75)'); g.addColorStop(0.7,'rgba(255,170,30,.25)'); g.addColorStop(1,'rgba(255,150,0,0)'); c.fillStyle = g; c.fillRect(0,0,256,256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
  function backTexture() { if (!backTex) backTex = cardTexture(ctx => drawCardBack(ctx)); return backTex; }

  const CARD = { w: 0.2, h: 0.3, t: 0.004 };
  const PILE_SCALE = 2.0;
  // Geometry and materials are shared by every card mesh (and flagged so per-object disposal skips them): hands, fans and
  // piles are re-laid many times per minute, so nothing here may allocate GPU resources per card.
  const shared = { geo: new Map(), mat: new Map() };
  const keepShared = o => { o.userData.shared = true; return o; };
  function sharedGeo(key, make) { if (!shared.geo.has(key)) shared.geo.set(key, keepShared(make())); return shared.geo.get(key); }
  function sharedMat(key, make) { if (!shared.mat.has(key)) shared.mat.set(key, keepShared(make())); return shared.mat.get(key); }
  function disposeTree(root) {
    root.traverse(o => {
      if (o.geometry && !o.geometry.userData.shared && !o.isSprite) o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) if (!m.userData.shared) m.dispose();
      if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();
    });
  }
  function roundedShape(w, h, r) {
    const x = w / 2, y = h / 2, p = new THREE.Shape();
    p.moveTo(-x + r, -y); p.lineTo(x - r, -y); p.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
    p.lineTo(x, y - r); p.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
    p.lineTo(-x + r, y); p.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
    p.lineTo(-x, -y + r); p.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
    return p;
  }
  // rounded card: group 0 = edge, 1 = front (+Z), 2 = back (-Z). The outline follows the rounded border of the card art,
  // so the transparent texture corners never show up as black squares.
  function cardGeometry() {
    return sharedGeo('card', () => {
      const shape = roundedShape(CARD.w * 0.97, CARD.h * 0.98, CARD.w * 0.11);
      const pts = shape.getPoints(5); if (pts[0].distanceTo(pts[pts.length - 1]) < 1e-6) pts.pop();
      const tri = THREE.ShapeUtils.triangulateShape(pts, []); const n = pts.length, z = CARD.t / 2;
      const pos = [], nor = [], uv = [], idx = [], g = new THREE.BufferGeometry();
      const U = p => p.x / CARD.w + 0.5, V = p => p.y / CARD.h + 0.5;
      pts.forEach((p, i) => { const q = pts[(i + 1) % n], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, b = pos.length / 3;
        for (const [c, zz] of [[p, z], [q, z], [q, -z], [p, -z]]) { pos.push(c.x, c.y, zz); nor.push(dy / l, -dx / l, 0); uv.push(0, 0); }
        idx.push(b, b + 2, b + 1, b, b + 3, b + 2); });
      const e = idx.length;
      const f = pos.length / 3; pts.forEach(p => { pos.push(p.x, p.y, z); nor.push(0, 0, 1); uv.push(U(p), V(p)); });
      tri.forEach(t => idx.push(f + t[0], f + t[1], f + t[2]));
      const k = pos.length / 3; pts.forEach(p => { pos.push(p.x, p.y, -z); nor.push(0, 0, -1); uv.push(1 - U(p), V(p)); });
      tri.forEach(t => idx.push(k + t[0], k + t[2], k + t[1]));
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.addGroup(0, e, 0); g.addGroup(e, tri.length * 3, 1); g.addGroup(e + tri.length * 3, tri.length * 3, 2);
      return g;
    });
  }
  const cardKey = c => c ? c.kind + ':' + c.color + ':' + (c.value ?? '') : 'back';
  function cardMaterial(card) { return sharedMat('card:' + cardKey(card), () => new THREE.MeshStandardMaterial({ map: card ? faceTexture(card) : backTexture(), roughness: 0.55 })); }
  function makeCardMesh(card, faceUp = true) {
    const side = sharedMat('card:side', () => new THREE.MeshStandardMaterial({ color: '#f4efe4', roughness: 0.6, side: THREE.DoubleSide }));
    const front = cardMaterial(card), back = cardMaterial(null);
    const mesh = new THREE.Mesh(cardGeometry(), [side, faceUp ? front : back, faceUp ? back : front]);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData.card = card;
    return mesh;
  }

  function buildPiles() {
    piles.group = new THREE.Group(); scene.add(piles.group);
    // draw deck stack (face down)
    piles.deck = new THREE.Group(); piles.deck.scale.setScalar(PILE_SCALE); piles.deck.position.set(-0.27, TABLE.top, 0);; piles.group.add(piles.deck);
    piles.deckHit = new THREE.Mesh(new THREE.BoxGeometry((CARD.w + 0.16) * PILE_SCALE, 0.14, (CARD.h + 0.16) * PILE_SCALE), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    piles.deckHit.position.set(-0.27, TABLE.top + 0.05, 0); piles.deckHit.userData.draw = true; piles.group.add(piles.deckHit);
    piles.deckGlow = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.21, 40), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.0, side: THREE.DoubleSide }));
    piles.deckGlow.rotation.x = -Math.PI / 2; piles.deckGlow.scale.set(PILE_SCALE, 1.35 * PILE_SCALE, 1); piles.deckGlow.position.set(-0.27, TABLE.top + 0.002, 0); piles.group.add(piles.deckGlow);
    // discard pile
    piles.discard = new THREE.Group(); piles.discard.scale.setScalar(PILE_SCALE); piles.discard.position.set(0.27, TABLE.top, 0);; piles.group.add(piles.discard);
    // active colour disc
    piles.colorMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, emissive: '#000000' });
    piles.color = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 40), piles.colorMat);
    piles.color.scale.setScalar(1.4); piles.color.position.set(0.80, TABLE.top + 0.006, 0); piles.group.add(piles.color);
    // direction ring
    piles.dir = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.66, 64, 1, 0, Math.PI * 1.7), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, side: THREE.DoubleSide }));
    piles.dir.rotation.x = -Math.PI / 2; piles.dir.scale.y = 0.7; piles.dir.scale.set(1.35, 0.7 * 1.35, 1); piles.dir.position.set(-0.14, TABLE.top + 0.0015, -0.65); piles.group.add(piles.dir);
  }

  function rebuildPiles() {
    const s = state.cur;
    const n = Math.max(1, Math.min(14, Math.ceil(s.drawCount / 6)));
    if (piles.deckN !== n) { piles.deckN = n; piles.deck.clear();
    for (let i = 0; i < n; i++) { const m = makeCardMesh(null, false); m.rotation.x = -Math.PI / 2; m.position.set((i % 2) * 0.003, 0.003 + i * (CARD.t + 0.0006), 0); m.rotation.z = (i % 3 - 1) * 0.01; piles.deck.add(m); } }
    piles.discard.clear();
    const trail = (shown.trail || []).slice(-2);
    trail.forEach((c, i) => { const m = makeCardMesh(c, true); m.rotation.x = -Math.PI / 2; m.rotation.z = i === 0 ? 0.22 : -0.14; m.position.set(i === 0 ? -0.02 : 0.02, 0.003 + i * 0.005, i === 0 ? 0.01 : -0.01); piles.discard.add(m); });
    if (shown.top) { const m = makeCardMesh(shown.top, true); m.rotation.x = -Math.PI / 2; m.rotation.z = 0.05; m.position.set(0, 0.004 + trail.length * 0.005, 0); piles.discard.add(m); }
    const col = PALETTE[shown.activeColor] ? PALETTE[shown.activeColor].fill : '#777';
    piles.colorMat.color.set(col); piles.colorMat.emissive.set(col); piles.colorMat.emissiveIntensity = 0.35;
    piles.deckGlow.material.color.set(s.pendingDraw > 0 ? '#ff6a3d' : '#ffe27a');
  }

  // ---------- seats / characters ----------
  function seatLayout() {
    const s = state.cur; const n = Math.max(2, s.players.length);
    let yi = s.players.findIndex(p => p.id === s.youId); if (yi < 0) yi = 0;
    const out = [];
    for (let k = 1; k < s.players.length; k++) {
      const p = s.players[(yi + k) % s.players.length];
      // spread opponents across the far arc; phi measured from +x axis, far side is around pi/2... use angle from camera
      const frac = k / n; // 0..1 around table, you at 0 (near, +z)
      // spread opponents across the visible arc in front of you (side seats would otherwise fall outside the view)
      const portrait = camera && camera.aspect < 0.9;
      const a0 = THREE.MathUtils.degToRad(portrait ? 147 : 104);
      // mirrored so the next player clockwise (direction 1) sits on your left, like the 2D table and the direction arrows
      const a = n <= 2 ? Math.PI : Math.PI * 2 - (a0 + (frac * n - 1) / (n - 2) * (Math.PI * 2 - 2 * a0));
      out.push({ p, a, k });
    }
    return { yi, out, n };
  }

  function characterFor(p, idx) {
    if (p.characterId) {
      const raw = String(p.characterId).replace(/^chibi-/, '');
      if (CHIBI_CHARACTERS.some(c => c.id === raw)) return raw;
      if (PORTRAIT_TO_3D[raw]) return PORTRAIT_TO_3D[raw];
    }
    return BOT_CYCLE[(hashStr(String(p.id)) + idx) % BOT_CYCLE.length];
  }

  async function loadModel(id) {
    if (loaders.models.has(id)) return loaders.models.get(id);
    const def = CHIBI_CHARACTERS.find(c => c.id === id) || CHIBI_CHARACTERS[0];
    if (!loaders.gltf) loaders.gltf = new GLTFLoader();
    const pr = loaders.gltf.loadAsync(assetBase + def.file).then(g => {
      // normalise: feet at y=0, height ~ 1.0
      g.scene.updateMatrixWorld(true); // skinned bounds need every bone matrix up to date
      const box = new THREE.Box3().setFromObject(g.scene);
      const h = box.max.y - box.min.y;
      return { gltf: g, height: h, minY: box.min.y };
    });
    loaders.models.set(id, pr); return pr;
  }

  function makeBadge(seat) {
    const el = document.createElement('div');
    el.className = 'hs3d-badge';
    Object.assign(el.style, { position: 'absolute', transform: 'translate(-50%,-100%)', padding: '4px 10px', borderRadius: '12px', background: 'rgba(10,12,20,.78)', color: '#fff', fontSize: '16px', lineHeight: '1.2', whiteSpace: 'nowrap', border: '1px solid rgba(255,255,255,.18)', textAlign: 'center', boxShadow: '0 4px 14px rgba(0,0,0,.45)' });
    overlay.appendChild(el);
    const bub = document.createElement('div');
    bub.className = 'hs3d-emote';
    Object.assign(bub.style, { position: 'absolute', transform: 'translate(-50%,-100%)', display: 'none', padding: '6px 10px', borderRadius: '16px', background: '#fff', color: '#111', fontSize: '30px', boxShadow: '0 6px 18px rgba(0,0,0,.4)', transition: 'opacity .2s' });
    overlay.appendChild(bub);
    seat.badge = el; seat.bubble = bub; sizeBadge(seat);
  }

  function sizeBadge(seat) { const small = camera && camera.aspect < 0.9; if (seat.badge) { seat.badge.style.fontSize = small ? '12px' : '16px'; seat.badge.style.padding = small ? '3px 7px' : '4px 10px'; } }
  function updateBadge(seat) {
    const p = seat.p; if (!seat.badge) return;
    const cnt = Math.max(0, p.handCount - (seat.inbound || 0)), sig = [p.name, p.bot, p.calledLast, cnt, p.out, p.isTurn].join('|');
    if (seat.badgeSig === sig) return; seat.badgeSig = sig;
    seat.badge.innerHTML = '<b>' + escapeHtml((p.bot ? '\u{1F916} ' : '') + p.name) + (p.calledLast ? ' \u26C8' : '') + '</b><br><span style="opacity:.85">\u{1F0A0} ' + cnt + (p.out ? ' \u00B7 KO' : '') + (p.isTurn ? ' \u00B7 <span style="color:#ffe27a">\u25B6 TURN</span>' : '') + '</span>';
    seat.badge.style.borderColor = p.isTurn ? '#ffe27a' : 'rgba(255,255,255,.18)';
    seat.badge.style.opacity = p.out ? '0.5' : '1';
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // Chair parts are unit-sized and placed by layoutChair() from the sitter's measured pose.
  function buildChair(seat) {
    const wood = sharedMat('chair:wood', () => new THREE.MeshStandardMaterial({ color: '#3b2618', roughness: 0.7 }));
    const cloth = sharedMat('chair:cushion', () => new THREE.MeshStandardMaterial({ color: '#6e2a24', roughness: 0.85 }));
    const mk = (key, make, mat) => { const m = new THREE.Mesh(sharedGeo(key, make), mat); m.castShadow = true; m.receiveShadow = true; seat.root.add(m); return m; };
    seat.chair = {
      cushion: mk('chair:cushion', () => new THREE.CylinderGeometry(1, 0.96, 0.07, 28), cloth),
      frame: mk('chair:frame', () => new THREE.CylinderGeometry(1.02, 0.98, 0.05, 28), wood),
      post: mk('chair:post', () => new THREE.CylinderGeometry(0.06, 0.08, 1, 12), wood),
      base: mk('chair:base', () => new THREE.CylinderGeometry(0.2, 0.24, 0.04, 20), wood),
      back: mk('chair:back', () => new THREE.BoxGeometry(0.5, 0.62, 0.07), wood),
    };
    layoutChair(seat, null);
  }
  function layoutChair(seat, cal) {
    const y = cal ? cal.cushionY : SEAT_Y, z0 = cal ? cal.backZ : -0.235, z1 = cal ? cal.frontZ : 0.25;
    const zc = (z0 + z1) / 2, rz = (z1 - z0) / 2, c = seat.chair;
    c.cushion.position.set(0, y - 0.035, zc); c.cushion.scale.set(0.27, 1, rz);
    c.frame.position.set(0, y - 0.095, zc); c.frame.scale.set(0.27, 1, rz);
    c.post.position.set(0, (y - 0.12) / 2, zc); c.post.scale.y = y - 0.12;
    c.base.position.set(0, 0.02, zc);
    c.back.position.set(0, y + 0.24, z0 - 0.035);
    seat.cushionY = y;
  }

  function rebuildSeats() {
    if (!scene) return;
    const { out } = seatLayout();
    const keep = new Set(out.map(o => o.p.id));
    for (const [id, seat] of state.seats) if (!keep.has(id)) { scene.remove(seat.root); disposeTree(seat.root); seat.badge?.remove(); seat.bubble?.remove(); state.seats.delete(id); }
    out.forEach(({ p, a, k }, idx) => {
      let seat = state.seats.get(p.id);
      if (!seat) {
        seat = { p, root: new THREE.Group(), mixer: null, charId: null, phase: Math.random() * 6.28 };
        // chair
        buildChair(seat);
        // turn glow ring on the floor
        seat.glow = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.5, 40), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0, side: THREE.DoubleSide }));
        seat.glow.rotation.x = -Math.PI / 2; seat.glow.position.y = 0.006; seat.glow.scale.setScalar(1.15);
        seat.aura = new THREE.PointLight('#ffe27a', 0, 2.2, 1.5); seat.aura.position.set(0, 1.2, -0.3); seat.root.add(seat.aura); seat.root.add(seat.glow);
        seat.modelHolder = new THREE.Group(); seat.root.add(seat.modelHolder);
        // bold active-turn halo: additive radial glow billboard behind the character, facing the camera
        if (!haloTex) haloTex = makeHaloTexture();
        seat.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: '#ffd23a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
        seat.halo.scale.set(1.9, 1.9, 1); seat.halo.position.set(0, SEAT_Y + CHAR_H * 0.55, -0.22); seat.root.add(seat.halo);
        seat.turnRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 48), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
        seat.turnRing.rotation.x = -Math.PI / 2; seat.turnRing.position.set(0, TABLE.top + 0.004, -0.62); seat.root.add(seat.turnRing);
        // opponent card fan on the table edge in front of them (backs)
        seat.fan = new THREE.Group(); seat.root.add(seat.fan);
        makeBadge(seat);
        scene.add(seat.root); state.seats.set(p.id, seat);
      }
      seat.p = p; seat.angle = a;
      // position: just outside the rail
      const rx = TABLE.rx + TABLE.railW + 0.36, rz = TABLE.rz + TABLE.railW + 0.34;
      seat.root.position.set(Math.sin(a) * rx, 0, Math.cos(a) * rz);
      seat.root.lookAt(0, 0, 0);
      // card fan is held in the character's hands (placeHeldFan); never park it behind the chair
      if (seat.model && !p.out) placeHeldFan(seat, clock.t || 0);
      const cid = characterFor(p, idx);
      if (seat.charId !== cid) { seat.charId = cid; attachCharacter(seat, cid); }
      rebuildSeatFan(seat);
      updateBadge(seat);
    });
    rebuildPanels();
  }

  function rebuildSeatFan(seat) {
    const n = Math.min(12, Math.max(0, seat.p.handCount - (seat.inbound || 0)));
    if (seat.fanCount === n) return;
    seat.fanCount = n; seat.fan.clear();
    const arc = Math.min(1.15, 0.13 * n);           // total fan spread in radians
    const step = n > 1 ? Math.min(0.05, 0.42 / (n - 1)) : 0;
    for (let i = 0; i < n; i++) {
      const m = makeCardMesh(null, false); m.scale.setScalar(0.5);
      const t = n > 1 ? i / (n - 1) - 0.5 : 0;
      // upright in the hands: card back (+Z of the mesh) faces the table centre / camera, face toward the character
      m.rotation.x = -0.18;
      m.rotation.z = -t * arc;
      m.position.set(t * step * (n - 1), -Math.abs(t) * 0.025, i * 0.0015);
      seat.fan.add(m);
    }
  }

  // ---------- card-holding pose ----------
  // After the Idle mixer step, aim the upper arms / forearms forward so both hands meet in front of the chest,
  // like a person holding a fan of cards at the table. Works for Quaternius rigs (UpperArm.L / LowerArm.L / Fist.L)
  // and Mixamo/Meshy rigs (LeftArm / LeftForeArm / LeftHand, mixamorigLeftArm ...).
  const ARM_NAMES = {
    L: { upper: ['UpperArmL', 'UpperArm.L', 'LeftArm', 'upperarm_l', 'UpperArm_L'], lower: ['LowerArmL', 'LowerArm.L', 'LeftForeArm', 'lowerarm_l', 'LowerArm_L'], hand: ['FistL', 'Fist.L', 'LeftHand', 'hand_l', 'Hand_L'] },
    R: { upper: ['UpperArmR', 'UpperArm.R', 'RightArm', 'upperarm_r', 'UpperArm_R'], lower: ['LowerArmR', 'LowerArm.R', 'RightForeArm', 'lowerarm_r', 'LowerArm_R'], hand: ['FistR', 'Fist.R', 'RightHand', 'hand_r', 'Hand_R'] },
  };
  const boneKey = n => String(n).toLowerCase().replace(/^mixamorig\d*/, '').replace(/[^a-z0-9]/g, '');
  function findBone(root, names) {
    const want = names.map(boneKey); let hit = null, rank = Infinity;
    root.traverse(o => { if (!o.isBone) return; const r = want.indexOf(boneKey(o.name)); if (r >= 0 && r < rank) { rank = r; hit = o; } });
    return hit;
  }
  function findArmBones(root) {
    const out = {};
    for (const side of ['L', 'R']) {
      const upper = findBone(root, ARM_NAMES[side].upper), lower = findBone(root, ARM_NAMES[side].lower), hand = findBone(root, ARM_NAMES[side].hand);
      if (!upper || !lower || !hand) return null;
      out[side] = { upper, lower, hand };
    }
    const chest = findBone(root, ['Torso', 'Spine2', 'Spine1', 'Spine', 'UpperChest', 'Chest']);
    return { ...out, chest };
  }
  let _v1, _v2, _v3, _q1, _q2, _q3, _m1, _hold = null;
  function ensureTmp() {
    if (_v1) return;
    _v1 = new THREE.Vector3(); _v2 = new THREE.Vector3(); _v3 = new THREE.Vector3();
    _m1 = new THREE.Matrix4(); _q1 = new THREE.Quaternion(); _q2 = new THREE.Quaternion(); _q3 = new THREE.Quaternion();
    _hold = {
      upperL: new THREE.Vector3(-0.20, -0.45, 0.87).normalize(), lowerL: new THREE.Vector3(-0.50, 0.30, 0.80).normalize(),
      upperR: new THREE.Vector3(0.20, -0.45, 0.87).normalize(), lowerR: new THREE.Vector3(0.50, 0.30, 0.80).normalize(),
    };
  }
  // rotate `bone` so the direction bone->child points along worldDir (blended by w). `child` is an Object3D or a bone-local point.
  function aimBone(bone, child, worldDir, w = 1) {
    bone.updateWorldMatrix(true, false);
    bone.getWorldPosition(_v1);
    if (child.isVector3) _v2.copy(child).applyMatrix4(bone.matrixWorld); else child.getWorldPosition(_v2);
    _v3.subVectors(_v2, _v1); if (_v3.lengthSq() < 1e-10) return; _v3.normalize();
    _q1.setFromUnitVectors(_v3, worldDir);
    if (w < 1) _q1.slerp(new THREE.Quaternion(), 0);
    bone.getWorldQuaternion(_q2);
    _q3.copy(_q1).multiply(_q2);               // desired world rotation
    bone.parent.getWorldQuaternion(_q2);
    const target = _q2.invert().multiply(_q3);  // to parent space
    if (w >= 1) bone.quaternion.copy(target); else bone.quaternion.slerp(target, w);
    bone.updateWorldMatrix(false, true);
  }
  function applyHoldPose(seat) {
    const b = seat.arms; if (!b || !seat.model) return;
    ensureTmp();
    // directions are in the character's model space (faces +Z); convert to world through the model holder
    seat.model.updateWorldMatrix(true, false);
    seat.model.getWorldQuaternion(_q3);
    const mq = _q3.clone();
    aimBone(b.L.upper, b.L.lower, _hold.upperL.clone().applyQuaternion(mq), 0.92);
    aimBone(b.L.lower, b.L.hand, _hold.lowerL.clone().applyQuaternion(mq), 1);
    aimBone(b.R.upper, b.R.lower, _hold.upperR.clone().applyQuaternion(mq), 0.92);
    aimBone(b.R.lower, b.R.hand, _hold.lowerR.clone().applyQuaternion(mq), 1);
    applySitPose(seat, mq);
    plantSeat(seat);
  }
  // ---------- seated legs ----------
  // Swing the thighs forward (~85 deg from straight down) and bend the knees so the shins hang down (~83 deg),
  // so the character actually sits in the chair with legs running forward under the table.
  const LEG_NAMES = {
    L: { upper: ['UpperLegL', 'UpperLeg.L', 'LeftUpLeg', 'thigh_l', 'UpperLeg_L'], lower: ['LowerLegL', 'LowerLeg.L', 'LeftLeg', 'shin_l', 'LowerLeg_L'], foot: ['FootL', 'Foot.L', 'LeftFoot', 'foot_l', 'Foot_L'] },
    R: { upper: ['UpperLegR', 'UpperLeg.R', 'RightUpLeg', 'thigh_r', 'UpperLeg_R'], lower: ['LowerLegR', 'LowerLeg.R', 'RightLeg', 'shin_r', 'LowerLeg_R'], foot: ['FootR', 'Foot.R', 'RightFoot', 'foot_r', 'Foot_R'] },
  };
  function findLegBones(root) {
    const out = {};
    for (const side of ['L', 'R']) {
      const upper = findBone(root, LEG_NAMES[side].upper), lower = findBone(root, LEG_NAMES[side].lower);
      let foot = findBone(root, LEG_NAMES[side].foot);
      if (!foot && lower) foot = lower.children.find(c => c.isBone) || null;
      if (!upper || !lower || !foot) return null;
      const leg = { upper, lower, foot, end: foot, footRel: null };
      let par = foot.parent; while (par && par !== lower) par = par.parent;
      if (!par) {
        // IK-style rigs (Quaternius) keep the feet outside the leg chain: remember where the ankle sits on the shin in the
        // rest pose and carry the foot along when the knee bends, so no foot is left standing on the floor
        root.updateWorldMatrix(true, true);
        leg.footRel = lower.matrixWorld.clone().invert().multiply(foot.matrixWorld);
        leg.end = new THREE.Vector3().setFromMatrixPosition(leg.footRel);
      }
      out[side] = leg;
    }
    return out;
  }
  function applySitPose(seat, mq) {
    const lg = seat.legs; if (!lg) return;
    const thigh = new THREE.Vector3(0, -Math.cos(THREE.MathUtils.degToRad(85)), Math.sin(THREE.MathUtils.degToRad(85))).normalize().applyQuaternion(mq);
    const shin = new THREE.Vector3(0, -Math.sin(THREE.MathUtils.degToRad(83)), Math.cos(THREE.MathUtils.degToRad(83)) * 0.35).normalize().applyQuaternion(mq);
    for (const side of ['L', 'R']) {
      const g = lg[side];
      aimBone(g.upper, g.lower, thigh, 1);
      aimBone(g.lower, g.end, shin, 1);
      if (g.footRel) {
        g.foot.parent.updateWorldMatrix(true, false);
        _m1.copy(g.foot.parent.matrixWorld).invert().multiply(g.lower.matrixWorld).multiply(g.footRel);
        _m1.decompose(g.foot.position, g.foot.quaternion, g.foot.scale);
        g.foot.updateWorldMatrix(false, true);
      }
    }
  }

  // ---------- automatic seating ----------
  // Every character is measured once in its real seated pose: the underside of the pelvis/thighs decides where the cushion
  // goes, the shoulders decide how high the sitter must be for the chest and card fan to clear the table rim, and the
  // back/knees size the chair. Nothing is tuned per model; SEAT_OVERRIDES can still nudge one if ever needed.
  const SHOULDER_Y = TABLE.top + 0.25;
  const LEG_RE = /upperleg|upleg|thigh/, SHIN_RE = /lowerleg|leftleg|rightleg|shin|calf|foot|toe|ball|poletarget/, ARM_RE = /shoulder|clavicle|arm|fist|hand|thumb|finger|index|middle|ring|pinky|weapon/, HEAD_RE = /head|neck|hair|hat|jaw|eye/, PELVIS_RE = /hip|pelvis/;
  function bonePart(b) {
    for (let o = b; o && (o.isBone || o === b); o = o.parent) {
      const k = boneKey(o.name);
      if (LEG_RE.test(k)) return 'thigh';
      if (SHIN_RE.test(k)) return 'shin';
      if (ARM_RE.test(k)) return 'arm';
      if (HEAD_RE.test(k)) return 'head';
      if (PELVIS_RE.test(k)) return 'pelvis';
      if (/spine|torso|chest|abdomen|body/.test(k)) return 'torso';
    }
    return 'other';
  }
  // world-space vertex samples of the posed model grouped by body part
  function sampleParts(model) {
    model.updateWorldMatrix(true, false); model.updateMatrixWorld(true); // the latter also refreshes skinned bind inverses
    const parts = { thigh: [], shin: [], arm: [], head: [], pelvis: [], torso: [], other: [], all: [] };
    const partCache = new Map(), partOf = b => { if (!partCache.has(b)) partCache.set(b, bonePart(b)); return partCache.get(b); };
    model.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
      if (o.isSkinnedMesh) o.skeleton.update();
      const step = Math.max(1, Math.floor(pos.count / 2500));
      let host = o.parent; while (host && !host.isBone) host = host.parent;
      for (let i = 0; i < pos.count; i += step) {
        const v = new THREE.Vector3(); o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld);
        let part = 'other';
        if (o.isSkinnedMesh && si && sw) { let best = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, best)) best = k; const b = o.skeleton.bones[si.getComponent(i, best)]; if (b) part = partOf(b); }
        else if (host) part = partOf(host);
        parts[part].push(v); parts.all.push(v);
      }
    });
    return parts;
  }
  const pct = (arr, axis, q) => { if (!arr.length) return null; const a = arr.map(v => v[axis]).sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.max(0, Math.floor(q * a.length)))]; };
  // underside of the seat: pelvis + thigh vertices behind the knees (2nd percentile ignores stray cloth points)
  function seatUnderside(parts, kneeZ) {
    const under = [...parts.pelvis, ...parts.thigh].filter(v => v.z < kneeZ * 0.75);
    return pct(under.length > 12 ? under : parts.all, 'y', 0.02);
  }
  const legAnchorY = legs => { legs.L.upper.getWorldPosition(_v1); legs.R.upper.getWorldPosition(_v2); return (_v1.y + _v2.y) / 2; };
  // `rig` = { model, arms, legs, mixer } with the model at the origin of an unrotated holder; result is cached per model
  function calibrateSeating(m, cid, rig) {
    if (m.seating) return m.seating;
    const ov = { ...(SEAT_OVERRIDES[cid] || {}), ...((opts.seatOverrides || {})[cid] || {}) };
    const holder = new THREE.Group(); holder.add(rig.model); rig.model.position.set(0, 0, 0);
    if (rig.mixer) rig.mixer.update(0);
    ensureTmp(); if (rig.arms) applyHoldPose(rig); else if (rig.legs) applySitPose(rig, new THREE.Quaternion());
    const parts = sampleParts(rig.model);
    let kneeZ = 0.2, anchorY = 0;
    if (rig.legs) { rig.legs.L.lower.getWorldPosition(_v1); rig.legs.R.lower.getWorldPosition(_v2); kneeZ = Math.max(0.06, (_v1.z + _v2.z) / 2); anchorY = legAnchorY(rig.legs); }
    const top = pct(parts.all, 'y', 1);
    const under = rig.legs ? seatUnderside(parts, kneeZ) : pct(parts.all, 'y', 0); // unbendable model: its base rests on the cushion
    let shoulder = under + (top - under) * 0.42;
    if (rig.arms) { rig.arms.L.upper.getWorldPosition(_v1); rig.arms.R.upper.getWorldPosition(_v2); shoulder = (_v1.y + _v2.y) / 2; }
    const sink = 0.008; // cushion gives a little under the sitter
    const want = (ov.shoulderY ?? SHOULDER_Y) - shoulder + under + sink;
    const cushionY = ov.cushionY ?? Math.min(SEAT_Y_MAX, Math.max(SEAT_Y, want));
    const modelY = cushionY - sink - under + (ov.dy || 0);
    const trunk = [...parts.pelvis, ...parts.torso];
    const backZ = Math.max(-0.34, Math.min(-0.16, (pct(trunk.length > 12 ? trunk : parts.all, 'z', 0.03) ?? -0.2) - 0.005));
    // the shins hang down in front of the cushion, so its front edge stops just behind them
    const shinBack = rig.legs ? pct(parts.shin.filter(v => v.y < under), 'z', 0.05) : null;
    const frontZ = Math.max(backZ + 0.2, Math.min(0.26, (shinBack ?? (rig.legs ? kneeZ : 0.27)) - 0.01));
    // how far the fists reach past the wrist bones: the card fan is held right in front of them
    let handReach = 0.2;
    if (rig.arms) { rig.arms.L.hand.getWorldPosition(_v1); rig.arms.R.hand.getWorldPosition(_v2); handReach = Math.max(0.05, Math.min(0.28, (pct(parts.arm, 'z', 0.99) ?? 0.2) - (_v1.z + _v2.z) / 2)); }
    m.seating = { handReach, modelY, modelZ: ov.dz || 0, cushionY, backZ, frontZ, anchorY, under, top: top + modelY, shoulderY: shoulder + modelY, kneeZ, method: rig.legs ? 'pelvis' : 'bounds' };
    return m.seating;
  }
  // keep the pelvis planted while the idle clip bobs the body
  function plantSeat(seat) {
    const cal = seat.cal; if (!cal || !seat.model) return;
    seat.model.position.y = cal.modelY; seat.model.position.z = cal.modelZ;
    seat.model.updateWorldMatrix(true, true);
    if (!seat.legs) return;
    seat.modelHolder.updateWorldMatrix(true, false);
    _v3.set(0, cal.modelY + cal.anchorY, 0).applyMatrix4(seat.modelHolder.matrixWorld);
    seat.model.position.y += _v3.y - legAnchorY(seat.legs);
    seat.model.updateWorldMatrix(true, true);
  }
  function placeHeldFan(seat, t) {
    const b = seat.arms;
    if (!seat.model) return;
    ensureTmp();
    if (!b) { // rig without recognisable arms: float the fan in front of the chest, above the rim
      seat.fan.position.set(0, Math.max(TABLE.top + 0.2, (seat.cal ? seat.cal.shoulderY : 1) - 0.05) + Math.sin(t * 1.6 + seat.phase) * 0.006, 0.36);
      return;
    }
    seat.root.updateWorldMatrix(true, true);
    b.L.hand.getWorldPosition(_v1); b.R.hand.getWorldPosition(_v2);
    _v3.addVectors(_v1, _v2).multiplyScalar(0.5);
    // push slightly toward the table centre so the fan sits in front of the fists, not inside them
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(seat.root.getWorldQuaternion(new THREE.Quaternion()));
    // COD-398: push the fan well forward of the fists (toward the table centre) and drop it a little so the
    // hands grip the bottom/back edge from behind and no finger or wrist pokes through the card faces
    _v3.addScaledVector(fwd, (seat.cal ? seat.cal.handReach : 0.2) + 0.012);
    _v3.y += 0.045 + Math.sin(t * 1.6 + seat.phase) * 0.006;
    seat.root.worldToLocal(_v3);
    seat.fan.position.copy(_v3);
    seat.fan.quaternion.identity();
    // face the fan toward the table centre: seat.root already looks at the centre, so local +Z is toward the camera side
  }

  // model geometry is shared with the cached glTF, so only the per-seat cloned materials are released
  function disposeTreeMaterials(root) { root.traverse(o => { if (o.isMesh) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(x => x.dispose()); if (o.isSkinnedMesh) o.skeleton.dispose(); } }); }
  async function attachCharacter(seat, cid) {
    try {
      const m = await loadModel(cid);
      if (disposed || seat.charId !== cid) return;
      disposeTreeMaterials(seat.modelHolder); seat.modelHolder.clear(); seat.model = null;
      const clone = SkeletonUtils.clone(m.gltf.scene);
      const scale = CHAR_H / m.height * (((opts.seatOverrides || {})[cid] || SEAT_OVERRIDES[cid] || {}).scale || 1);
      clone.scale.setScalar(scale);
      clone.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material) { o.material = o.material.clone(); if (o.material.isMeshStandardMaterial && !o.material.map) { o.material.emissive = o.material.color.clone(); o.material.emissiveIntensity = 0.38; } } } });
      // weapons held in the hands would poke through the card fan: tuck them away
      clone.traverse(o => { if (o.isMesh && /(sword|staff|dagger|weapon|(^|_)bow|arrow|quiver)/i.test(o.name)) o.visible = false; });
      const mixer = new THREE.AnimationMixer(clone);
      const clips = m.gltf.animations || [];
      const idle = clips.find(c => c.name === 'Idle') || clips.find(c => /idle/i.test(c.name));
      const arms = findArmBones(clone), legs = findLegBones(clone); // read before the idle clip moves anything: rest pose
      let act = null; if (idle) { act = mixer.clipAction(idle); act.play(); }
      const cal = calibrateSeating(m, cid, { model: clone, arms, legs, mixer });
      if (act) act.time = Math.random() * idle.duration;
      // characters face +Z in glTF; seat.root.lookAt faces its +Z toward the centre.
      clone.position.set(0, cal.modelY, cal.modelZ);
      seat.modelHolder.add(clone);
      Object.assign(seat, { model: clone, mixer, clips, arms, legs, cal });
      layoutChair(seat, cal);
      seat.halo.position.y = cal.cushionY + (cal.top - cal.cushionY) * 0.62;
    } catch (e) { console.warn('[heapstorm-3d] model load failed', cid, e); }
  }

  // ---------- your hand ----------
  // Card meshes persist per card id, so hover/selection survive refreshes and the hand closes gaps smoothly.
  function rebuildHand() {
    if (!handGroup) return;
    const old = new Map(state.handCards.map(m => [m.userData.cardId, m])); state.handCards = [];
    state.cur.hand.forEach((c, i) => {
      let m = old.get(c.id);
      if (m && cardKey(m.userData.card) === cardKey(c)) old.delete(c.id);
      else { m = makeCardMesh(c, true); m.userData.cardId = c.id; m.userData.fresh = true; handGroup.add(m); }
      m.userData.handIndex = i; m.userData.playable = c.playable;
      if (c.playable && !m.userData.glow) {
        const glow = new THREE.Mesh(sharedGeo('card:glow', () => new THREE.ShapeGeometry(roundedShape(CARD.w + 0.02, CARD.h + 0.02, CARD.w * 0.15), 5)), sharedMat('card:glow', () => new THREE.MeshBasicMaterial({ color: '#8dff9a', transparent: true, opacity: 0.55, depthWrite: false })));
        glow.position.z = -CARD.t; m.add(glow); m.userData.glow = glow;
      }
      if (m.userData.glow) m.userData.glow.visible = !!c.playable;
      state.handCards.push(m);
    });
    for (const m of old.values()) { handGroup.remove(m); if (state.hover === m) state.hover = null; }
    layoutHand();
  }

  function layoutHand(snap) {
    const n = state.handCards.length; if (!camera) return;
    const aspect = camera.aspect;
    const portrait = aspect < 0.9;
    const dist = portrait ? 0.62 : 0.58;           // distance in front of camera
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    const halfW = halfH * aspect;
    const spread = Math.min(halfW * (portrait ? 1.42 : 1.7), n * (portrait ? 0.058 : 0.105));
    const arcDeg = Math.min(46, 5.5 * n);
    state.handCards.forEach((m, i) => {
      const t = n > 1 ? i / (n - 1) - 0.5 : 0, u = m.userData;
      u.base = { x: t * spread, y: -halfH + (portrait ? 0.2 : 0.07) - Math.abs(t) * 0.06, ang: -t * THREE.MathUtils.degToRad(arcDeg), z: -dist + i * 0.002 };
      m.scale.setScalar(portrait ? 0.43 : 0.56);
      if (snap || u.fresh || reduced) { u.fresh = false; m.position.set(u.base.x, u.base.y + (u.lift || 0), u.base.z); m.rotation.set(-0.32, 0, u.base.ang); } // tilted back slightly, as if held up in front of you
    });
  }
  function easeHand(dt) {
    const k = 1 - Math.exp(-dt * 14);
    for (const m of state.handCards) {
      const u = m.userData, b = u.base; if (!b) continue;
      m.position.x += (b.x - m.position.x) * k; m.position.y += (b.y + (u.lift || 0) - m.position.y) * k; m.position.z = b.z;
      m.rotation.set(-0.32, 0, m.rotation.z + (b.ang - m.rotation.z) * k);
    }
  }

  // ---------- interaction ----------
  function pick(ev) {
    const r = canvas.getBoundingClientRect();
    raycaster.ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raycaster.rc.setFromCamera(raycaster.ndc, camera);
    const hits = raycaster.rc.intersectObjects(state.handCards.filter(m => m.visible), false);
    if (hits.length) return { type: 'card', mesh: hits[0].object };
    const dh = raycaster.rc.intersectObject(piles.deckHit, false);
    if (dh.length) return { type: 'draw' };
    return null;
  }
  function setHover(mesh) {
    if (state.hover === mesh) return;
    if (state.hover) state.hover.userData.lift = 0;
    state.hover = mesh;
    if (mesh) mesh.userData.lift = 0.06;
    canvas.style.cursor = mesh || false ? 'pointer' : 'default';
    layoutHand();
  }
  function onPointerMove(ev) { if (!visible) return; const h = pick(ev); setHover(h && h.type === 'card' ? h.mesh : null); if (h && h.type === 'draw') canvas.style.cursor = 'pointer'; }
  function onPointerDown(ev) {
    if (!visible) return;
    const h = pick(ev); if (!h) return;
    if (h.type === 'draw') { opts.onDraw && opts.onDraw(); return; }
    const c = h.mesh.userData;
    // first tap selects/raises on touch; tapping the raised card plays it. Mouse click plays directly.
    if (ev.pointerType === 'touch' && state.selected !== c.cardId) {
      state.selected = c.cardId; state.handCards.forEach(m => { m.userData.lift = m.userData.cardId === c.cardId ? 0.08 : 0; }); layoutHand();
      opts.onSelectCard && opts.onSelectCard(c.cardId); return;
    }
    state.selected = null;
    opts.onPlayCard && opts.onPlayCard(c.cardId, c.card);
  }

  // ---------- theme ----------
  function applyTheme(id) {
    if (!felt.mat) return;
    const th = TABLE_THEMES[id] || TABLE_THEMES.slate;
    if (felt.tex) felt.tex.dispose();
    felt.tex = new THREE.CanvasTexture(feltTextureCanvas(th)); felt.tex.colorSpace = THREE.SRGBColorSpace; felt.tex.anisotropy = 8;
    felt.mat.map = felt.tex; felt.mat.needsUpdate = true;
    // COD-399: personal animal-print table themes use the real photo texture, stretched once over the whole felt
    if (REAL_ANIMAL_TEX[id] && !hostBg.url) paintRealAnimal(id, REAL_ANIMAL_TEX[id]);
    felt.railMat.color.set(th.rail); felt.lipMat.color.set(th.railHi);
    if (th.neon) { felt.lipMat.emissive = new THREE.Color(th.neon); felt.lipMat.emissiveIntensity = 0.8; } else { felt.lipMat.emissive = new THREE.Color('#000'); }
    felt.lipMat.needsUpdate = true;
    felt.rgb.visible = !!th.rgb; felt.rgbGlow.visible = !!th.rgb;
    if (th.art) {
      if (!loaders.texLoader) loaders.texLoader = new THREE.TextureLoader();
      loaders.texLoader.load(assetBase + th.art, t => { if (disposed || state.cur.theme !== id) return; if (hostBg.url) return; t.colorSpace = THREE.SRGBColorSpace; felt.mat.map = t; felt.mat.needsUpdate = true; }, undefined, () => {});
    }
    if (hostBg.skin === 'chasing-rgb') { felt.rgb.visible = true; felt.rgbGlow.visible = true; }
    scene.background.set(th.rgb ? '#05060a' : '#0b0e18');
    if (hostBg.url) paintHostBg(id);
  }

  // COD-399: real photographic animal prints (shared with Store slices / card sleeves / host table skins)
  const REAL_ANIMAL_TEX = (() => {
    const m = {};
    for (const a of ['cheetah', 'leopard', 'tiger', 'zebra', 'cowhide', 'giraffe']) {
      m['animal-' + a] = a;
      for (const v of ['pink', 'charcoal']) m['animal-' + a + '-' + v] = a + '-' + v;
    }
    return m;
  })();
  function crisp(t) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1); t.offset.set(0, 0);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.needsUpdate = true;
    return t;
  }
  function paintRealAnimal(id, tex) {
    if (!loaders.texLoader) loaders.texLoader = new THREE.TextureLoader();
    loaders.texLoader.load(assetBase + 'skins-pack/textures/' + tex + '.webp', t => {
      if (disposed || state.cur.theme !== id || hostBg.url) { t.dispose(); return; }
      felt.mat.map = crisp(t); felt.mat.needsUpdate = true;
    }, undefined, () => {});
  }

  // ---------- Host Table Background (room host's table surface skin/image; separate from personal wedge) ----------
  let hostBg = { url: null, fit: 'cover', skin: null };
  let hostBgSeq = 0;
  function paintHostBg(id) {
    const url = hostBg.url, fit = hostBg.fit, seq = ++hostBgSeq;
    const img = new Image();
    img.onload = () => {
      if (disposed || seq !== hostBgSeq || hostBg.url !== url || !felt.tex) return;
      const base = feltTextureCanvas(TABLE_THEMES[id] || TABLE_THEMES.slate);
      const cv = document.createElement('canvas'); cv.width = base.width; cv.height = base.height;
      const ctx = cv.getContext('2d'); ctx.drawImage(base, 0, 0);
      const W = cv.width, H = cv.height, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      if (iw && ih) {
        const k = fit === 'center' ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
        const dw = iw * k, dh = ih * k;
        ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
        // subtle vignette so cards stay high-contrast (matches the 2D felt overlay)
        const vg = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.1, W * 0.5, H * 0.5, W * 0.62);
        vg.addColorStop(0, 'rgba(0,0,0,.18)'); vg.addColorStop(0.6, 'rgba(0,0,0,.30)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
        ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      }
      if (felt.tex) felt.tex.dispose();
      felt.tex = crisp(new THREE.CanvasTexture(cv)); // COD-399: single cover, clamped, max anisotropy
      felt.mat.map = felt.tex; felt.mat.needsUpdate = true;
    };
    img.src = url;
  }
  function onHostBgChange(e) {
    if (disposed) return; // disposed view: never touch Three.js again
    const d = (e && e.detail) || {};
    hostBg = { url: typeof d.url === 'string' && d.url ? d.url : null, fit: d.fit === 'center' ? 'center' : 'cover', skin: d.skin || null };
    hostBgSeq++;
    applyTheme(state.cur.theme);
  }
  window.addEventListener('hs-host-bg-change', onHostBgChange);
  if (window.__hsHostBg) onHostBgChange({ detail: window.__hsHostBg });

  // ---------- camera: seated, eye level ----------
  function placeCamera() {
    const aspect = camera.aspect;
    const portrait = aspect < 0.9;
    camera.fov = portrait ? 76 : 60;
    // eye just behind the near rail, ~45 cm above the felt: natural seated eye height
    // high seated camera with a steep ~34 degree downward pitch onto the centre felt, so the discard pile,
    // draw deck and played card are seen from above (large and readable) and sit clear above your own hand
    // COD-398 (Gary: "way too high"): natural seated eye-level height, gentle ~18-22 degree downward pitch, so opponents
    // sit face-on across the table while the centre felt and discard pile stay visible above your own hand
    const eyeZ = TABLE.rz + TABLE.railW + (portrait ? 1.55 : 1.45);
    camera.position.set(0, TABLE.top + (portrait ? 1.55 : 1.25), eyeZ);
    camera.lookAt(0.0, TABLE.top + (portrait ? -0.05 : 0.02), -0.35); camBase = camera.position.clone();
    camera.updateProjectionMatrix();
  }

  function resize() {
    if (!renderer) return;
    const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; placeCamera(); layoutHand(true); rebuildPanels();
    for (const seat of state.seats.values()) sizeBadge(seat);
  }


  // ---------- COD-398: personal background panels on the curved backdrop wall ----------
  const WALL_R = 11;
  const PANEL_TEX_BASE = assetBase.replace(/3d\/$/, '') + 'skins-pack/textures/';
  // all real animal prints incl. the COD-399 pink / charcoal variants; each is stretched once over its panel (never tiled)
  const ANIMAL_TEX = (() => {
    const m = {};
    for (const an of ['cheetah', 'leopard', 'tiger', 'zebra', 'cowhide', 'giraffe']) { m['animal-' + an] = an; for (const v of ['pink', 'charcoal']) m['animal-' + an + '-' + v] = an + '-' + v; }
    return m;
  })();
  const Q_ART = { 'q-belltowers': ['quaternius/wedge-belltowers.webp', '#1d3a28'], 'q-treasure': ['quaternius/wedge-treasure.webp', '#0a2f44'], 'q-cult': ['quaternius/wedge-cult.webp', '#4a3418'], 'q-seamonster': ['quaternius/wedge-seamonster.webp', '#0a3a38'] };
  // gradient slices (centre, edge) brightened a little so the panels read crisply on the dark wall
  const SLICE_GRAD = {
    slate: ['#4a5a8c', '#232c4e'], crimson: ['#a8263a', '#4a0e18'], indigo: ['#4a46c8', '#1e1b5c'], emerald: ['#22a066', '#0c4428'],
    solar: ['#d8a02c', '#7a5210'], cyber: ['#12a0a8', '#064044'], underwater: ['#1c98b4', '#0a4a60'], desert: ['#d8a860', '#8a5e28'],
    volcanic: ['#5a4448', '#22181a'], void: ['#4a3a90', '#140f36'], forest: ['#4a9a50', '#1c4a22'],
  };
  const BOT_SLICE_DEFAULTS = ['animal-cheetah', 'animal-leopard', 'indigo', 'animal-tiger', 'crimson', 'animal-zebra', 'emerald', 'animal-giraffe', 'solar', 'animal-cowhide', 'void', 'animal-cheetah-pink'];
  const panelImgCache = new Map();
  function loadPanelImage(url) {
    if (panelImgCache.has(url)) return panelImgCache.get(url);
    const pr = new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
    panelImgCache.set(url, pr); return pr;
  }
  const panels = { group: null, sig: '', items: [], rgb: [] };
  function sliceFor(p, idx) {
    if (p.wedgeId) return p.wedgeId;
    return BOT_SLICE_DEFAULTS[(hashStr(String(p.id)) + idx) % BOT_SLICE_DEFAULTS.length];
  }
  function paintPanelCanvas(cv, id, img) {
    const W = cv.width, H = cv.height, ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    if (img) {
      // single full-cover, aspect-preserving centre crop (object-fit: cover): no tiling, no stretching/warping
      const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
      const srcA = nw / nh, dstA = W / H;
      let sw = nw, sh = nh;
      if (srcA > dstA) sw = nh * dstA; else sh = nw / dstA;
      const sx = (nw - sw) / 2, sy = (nh - sh) / 2;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    } else if (id === 'chasing-rgb') {
      const g = ctx.createLinearGradient(0, 0, W, H);
      ['#ff2d55', '#ff9500', '#ffe600', '#34c759', '#00d4ff', '#5856d6', '#ff2fd0', '#ff2d55'].forEach((c, i, arr) => g.addColorStop(i / (arr.length - 1), c));
      ctx.fillStyle = '#14161d'; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.85; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    } else {
      const [c0, c1] = SLICE_GRAD[id] || SLICE_GRAD.slate;
      const g = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.05, W * 0.5, H * 0.5, W * 0.75);
      g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // soft edge shading + subtle top/bottom frame so panels read as inset wall sections
    const eg = ctx.createLinearGradient(0, 0, W, 0);
    eg.addColorStop(0, 'rgba(0,0,0,.38)'); eg.addColorStop(0.08, 'rgba(0,0,0,0)'); eg.addColorStop(0.92, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,.38)');
    ctx.fillStyle = eg; ctx.fillRect(0, 0, W, H);
  }
  function wallAngleAtYaw(yaw, R) {
    // ray from the camera at horizontal yaw (positive = screen right) intersected with the cylinder r = R
    const cx = camera.position.x, cz = camera.position.z;
    const base = Math.atan2(0 - cx, -0.35 - cz);           // horizontal view axis heading, (x, z) = (sin, cos)
    const h = base + yaw;
    const dx = Math.sin(h), dz = Math.cos(h);
    const b = cx * dx + cz * dz, c = cx * cx + cz * cz - R * R;
    const t = -b + Math.sqrt(Math.max(0, b * b - c));
    return Math.atan2(cx + t * dx, cz + t * dz);
  }
  function rebuildPanels() {
    if (!scene || !camera) return;
    const list = [...state.seats.values()].map(st => ({ st, a: st.angle ?? Math.PI }));
    // order opponents left-to-right on screen (screen right = +x)
    list.sort((x, y) => x.st.root.position.x - y.st.root.position.x);
    const aspect = camera.aspect || 1;
    const sig = list.map((o, i) => o.st.p.id + ':' + sliceFor(o.st.p, i)).join('|') + '|asp:' + aspect.toFixed(3) + '|fov:' + camera.fov;
    if (sig === panels.sig && panels.group) return;
    panels.sig = sig;
    if (panels.group) { scene.remove(panels.group); panels.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
    panels.group = new THREE.Group(); panels.items = []; panels.rgb = [];
    scene.add(panels.group);
    const n = list.length; if (!n) return;
    const R = WALL_R - 0.12;
    // viewable horizontal span: the frustum's left/right edges in camera yaw, projected onto the curved wall
    const halfH = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect);
    const over = 0; // exact frustum edges: the viewable span itself is split equally
    const yawL = -(halfH + over), yawR = halfH + over;
    // equal screen-space slices: equal steps in tan(yaw) across the viewable span
    const tL = Math.tan(yawL), tR = Math.tan(yawR);
    const yaws = []; for (let i = 0; i <= n; i++) yaws.push(Math.atan(tL + (tR - tL) * i / n));
    // extend only the outer ends past the screen edges so the end pillars never show inside the view
    yaws[0] -= THREE.MathUtils.degToRad(6); yaws[n] += THREE.MathUtils.degToRad(6);
    const bounds = yaws.map(y => wallAngleAtYaw(y, R)); // left -> right on screen
    const y0 = 0.62, y1 = 4.25, H = y1 - y0;
    const seam = THREE.MathUtils.degToRad(1.1);
    for (let i = 0; i < n; i++) {
      const e0 = bounds[i], e1 = bounds[i + 1];
      let dth = e1 - e0; while (dth > Math.PI) dth -= Math.PI * 2; while (dth < -Math.PI) dth += Math.PI * 2; // shortest arc (bounds may straddle +/-pi)
      const dir = dth >= 0 ? 1 : -1;
      const a0 = e0 + dir * seam / 2, a1 = e0 + dth - dir * seam / 2;
      const id = sliceFor(list[i].st.p, i);
      const arcLen = Math.abs(a1 - a0) * R;
      // canvas sized to the panel's true physical aspect (arcLen / H) so texels are square on the wall
      let cw, ch;
      if (arcLen >= H) { ch = 768; cw = Math.round(768 * arcLen / H); if (cw > 2048) { cw = 2048; ch = Math.round(2048 * H / arcLen); } }
      else { cw = 768; ch = Math.round(768 * H / arcLen); if (ch > 2048) { ch = 2048; cw = Math.round(2048 * arcLen / H); } }
      cw = Math.max(64, cw); ch = Math.max(64, ch);
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      paintPanelCanvas(cv, id, null);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;
      if (dir < 0) { tex.repeat.set(-1, 1); tex.offset.set(1, 0); } else tex.repeat.set(1, 1);
      const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, toneMapped: false });
      const ts = dir > 0 ? a0 : a1, tl = Math.abs(a1 - a0);
      const geo = new THREE.CylinderGeometry(R, R, H, Math.max(8, Math.ceil(tl * 24)), 1, true, ts, tl);
      const mesh = new THREE.Mesh(geo, mat); mesh.position.y = (y0 + y1) / 2; panels.group.add(mesh);
      panels.items.push({ id, cv, tex, seatId: list[i].st.p.id, name: list[i].st.p.name, a: list[i].a, x: list[i].st.root.position.x, bounds: [e0, e1], size: [cw, ch] });
      const url = ANIMAL_TEX[id] ? PANEL_TEX_BASE + ANIMAL_TEX[id] + '.webp' : Q_ART[id] ? assetBase.replace(/3d\/$/, '') + Q_ART[id][0] : null;
      if (url) loadPanelImage(url).then(img => { if (disposed || !img || panels.sig !== sig) return; paintPanelCanvas(cv, id, img); tex.needsUpdate = true; });
    }
    // dark seam pillars between panels and at the outer ends
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#0c0908', roughness: 0.8 });
    for (let i = 0; i <= n; i++) {
      const a = bounds[i];
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.16, H + 0.3, 0.22), pillarMat);
      pil.position.set(Math.sin(a) * (WALL_R - 0.2), (y0 + y1) / 2, Math.cos(a) * (WALL_R - 0.2)); pil.rotation.y = a; panels.group.add(pil);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.26), new THREE.MeshStandardMaterial({ color: '#6a4a2a', roughness: 0.5 }));
      trim.position.set(Math.sin(a) * (WALL_R - 0.2), y1 + 0.12, Math.cos(a) * (WALL_R - 0.2)); trim.rotation.y = a; panels.group.add(trim);
    }
    // top + bottom rails framing the panel band
    const railMat = new THREE.MeshStandardMaterial({ color: '#3a2618', roughness: 0.6 });
    for (const yy of [y0 - 0.04, y1 + 0.04]) {
      const rg = new THREE.CylinderGeometry(WALL_R - 0.08, WALL_R - 0.08, 0.1, Math.max(8, n * 16), 1, true, bounds[0] - 0.02, bounds[n] - bounds[0] + 0.04);
      const rm = new THREE.Mesh(rg, railMat); rm.material = railMat.clone(); rm.material.side = THREE.BackSide; rm.position.y = yy; panels.group.add(rm);
    }
  }

  // ---------- COD-398: card-colour reactive glowing table rim (unless Chasing RGB is active) ----------
  const RIM_COLORS = { coral: '#ef4444', amber: '#facc15', violet: '#22c55e', teal: '#38bdf8' };
  const rimFx = {};
  function buildRimFx() {
    const mk = (extra, y, opacity) => {
      const s = ellipseShape(TABLE.rx + TABLE.railW + extra, TABLE.rz + TABLE.railW + extra);
      const h = new THREE.Path(); h.absellipse(0, 0, TABLE.rx + TABLE.railW + 0.005, TABLE.rz + TABLE.railW + 0.005, 0, Math.PI * 2, true, 0); s.holes.push(h);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 128), new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m); return m;
    };
    rimFx.band = mk(0.034, TABLE.top - 0.079 + 0.0, 0.95);
    rimFx.band.position.y = TABLE.top + TABLE.railH - 0.03 + 0.012;
    rimFx.glow = mk(0.2, TABLE.top - 0.07, 0.32);
    rimFx.cur = new THREE.Color('#38bdf8'); rimFx.target = new THREE.Color('#38bdf8');
  }
  function rgbRimActive() {
    const th = TABLE_THEMES[state.cur.theme];
    return hostBg.skin === 'chasing-rgb' || !!(th && th.rgb) || !!(felt.rgb && felt.rgb.visible);
  }
  function updateRimFx(dt, t) {
    if (!rimFx.band) return;
    const rgb = rgbRimActive();
    rimFx.band.visible = !rgb; rimFx.glow.visible = !rgb;
    if (rgb) return;
    const ac = shown.activeColor;
    const hex = ac && RIM_COLORS[ac] ? RIM_COLORS[ac] : '#c4b5fd';
    rimFx.target.set(hex);
    rimFx.cur.lerp(rimFx.target, reduced ? 1 : Math.min(1, dt * 4.5));
    const pulse = reduced ? 1 : 0.86 + 0.14 * Math.sin(t * 2.4);
    rimFx.band.material.color.copy(rimFx.cur).multiplyScalar(1.25 * pulse);
    rimFx.glow.material.color.copy(rimFx.cur);
    rimFx.glow.material.opacity = 0.34 * pulse;
  }

  // ---------- COD-398: direction arrows orbiting the outer edge of the felt ----------
  let _cyan = null;
  const dirFx = { group: null, arrows: [], phase: 0, anim: null };
  function arrowShape() {
    const s = new THREE.Shape();
    // chevron arrow pointing along +X (direction of travel)
    s.moveTo(0.17, 0); s.lineTo(-0.05, 0.11); s.lineTo(-0.05, 0.045); s.lineTo(-0.17, 0.045); s.lineTo(-0.17, -0.045); s.lineTo(-0.05, -0.045); s.lineTo(-0.05, -0.11); s.closePath();
    return s;
  }
  function buildDirFx() {
    if (piles.dir) piles.dir.visible = false; // old centre ring removed: arrows now circle the outer rim
    dirFx.group = new THREE.Group(); scene.add(dirFx.group);
    const sh = arrowShape();
    const geo = new THREE.ShapeGeometry(sh, 4);
    for (let i = 0; i < 8; i++) {
      const glow = new THREE.Mesh(new THREE.ShapeGeometry(sh, 4), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      glow.scale.setScalar(1.45);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fff1b0', transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      const g = new THREE.Group(); g.add(glow); g.add(m); g.rotation.x = -Math.PI / 2;
      dirFx.group.add(g); dirFx.arrows.push(g);
    }
  }
  function updateDirFx(dt) {
    if (!dirFx.group) return;
    let d = shown.direction === -1 ? -1 : 1, turn = 0, boost = 0, speed = d;
    if (dirFx.anim) { // reverse: arrows brake, swing round to the new heading, then surge off the other way
      const an = dirFx.anim; an.t += dt; const k = Math.min(1, an.t / 1.1), f = smooth(k / 0.45);
      d = an.from; turn = Math.PI * f; boost = Math.sin(Math.PI * k); speed = (an.from + (an.to - an.from) * f) * (1 + 6 * boost);
      if (k >= 1) dirFx.anim = null;
    }
    dirFx.phase += (reduced ? 0 : dt) * 0.22 * speed;
    const ax = TABLE.rx - 0.11, az = TABLE.rz - 0.11;
    const N = dirFx.arrows.length;
    dirFx.arrows.forEach((g, i) => {
      const th = dirFx.phase + (i / N) * Math.PI * 2;
      const x = Math.cos(th) * ax, z = Math.sin(th) * az;
      g.position.set(x, TABLE.top + 0.003, z);
      // tangent in direction of increasing theta: (-ax sin th, az cos th); flip for reverse
      const tx = -ax * Math.sin(th) * d, tz = az * Math.cos(th) * d;
      // shape lies in local XY; after rotation.x=-90 local +X stays world +X and local +Y maps to world -Z
      const ang = Math.atan2(-tz, tx) + turn;
      g.scale.setScalar(1 + 0.4 * boost); g.children[1].material.color.set('#fff1b0').lerp(_cyan || (_cyan = new THREE.Color('#5fe3ff')), boost);
      g.rotation.set(-Math.PI / 2, 0, ang);
    });
  }

  // ---------- motion: card flights and special-card pops ----------
  // Everything transient lives in fx.group and is owned by fx.flights / fx.items, so flushFx() can always return the table to
  // the exact current state with nothing left floating. The table shows `shown`; it catches up with the game state when the
  // played card lands.
  const PLAY_T = 0.6, DRAW_T = 0.5;
  const fx = { group: null, flights: [], items: [], shake: 0, live: null, mySource: null, text: new Map(), dot: null };
  const shown = { top: null, trail: [], activeColor: null, pendingDraw: 0, direction: 1 };
  const snapOf = s => ({ top: s.top, trail: s.trail, activeColor: s.activeColor, pendingDraw: s.pendingDraw, direction: s.direction });
  const fxOn = () => !!(scene && fx.group && visible && !reduced && !document.hidden);
  const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const fillOf = c => (PALETTE[c] ? PALETTE[c].fill : '#ffffff');
  const ALL_FILLS = COLOR_ORDER.map(fillOf);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const QE = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

  function commitTable(snap) {
    Object.assign(shown, snap);
    rebuildPiles(); updateStackCounter();
  }
  function flushFx() {
    for (const f of fx.flights) fx.group.remove(f.mesh);
    for (const it of fx.items) if (it.obj) dropObj(it.obj);
    fx.flights.length = 0; fx.items.length = 0; fx.live = null; fx.shake = 0; dirFx.anim = null; fx.mySource = null;
    for (const seat of state.seats.values()) { seat.inbound = 0; seat.shake = 0; }
    for (const m of state.handCards) m.visible = true;
  }
  function dropObj(o) { fx.group.remove(o); disposeTree(o); }

  // --- poses (world space) ---
  const poseOf = m => { m.updateWorldMatrix(true, false); const p = V3(), q = new THREE.Quaternion(), s = V3(); m.matrixWorld.decompose(p, q, s); return { p, q, s: s.x }; };
  function fanPose(id) {
    const seat = state.seats.get(id); if (!seat) return null;
    seat.root.updateWorldMatrix(true, false);
    const p = seat.model ? seat.fan.position.clone() : V3(0, TABLE.top + 0.28, 0.36);
    return { p: p.applyMatrix4(seat.root.matrixWorld), q: seat.root.quaternion.clone(), s: 0.5 };
  }
  const deckPose = () => ({ p: V3(piles.deck.position.x, TABLE.top + 0.02 + (piles.deckN || 1) * 0.0092, 0), q: QE(Math.PI / 2, 0, 0), s: PILE_SCALE });
  const pilePose = (under) => ({ p: V3(piles.discard.position.x, TABLE.top + (under ? 0.014 : 0.03), 0), q: QE(-Math.PI / 2, 0, 0).multiply(QE(0, 0, 0.05)), s: PILE_SCALE });
  const myPose = () => { camera.updateWorldMatrix(true, false); return { p: V3(0, -0.2, -0.75).applyMatrix4(camera.matrixWorld), q: camera.quaternion.clone(), s: 0.5 }; };
  const seatPose = id => (id === state.cur.youId ? myPose() : fanPose(id));
  const slotPose = cardId => { const m = state.handCards.find(x => x.userData.cardId === cardId); return m ? poseOf(m) : null; };
  function headPos(id) {
    if (id === state.cur.youId) return V3(0, TABLE.top + 0.16, TABLE.rz * 0.8);
    const seat = state.seats.get(id); if (!seat) return null;
    return V3(seat.root.position.x, (seat.cal ? seat.cal.top : 1.5) - 0.12, seat.root.position.z).lerp(V3(0, 1.2, 0), 0.16);
  }

  // --- flights ---
  // { card, from: pose, to: () => pose|null, delay, dur, arc, flip (radians unwound in flight), swirl, onStart, onLand }
  function fly(o) {
    if (!o.from) { o.onLand && o.onLand(); return; }
    const mesh = makeCardMesh(o.card || null); mesh.visible = false; fx.group.add(mesh);
    fx.flights.push({ dur: DRAW_T, arc: 0.3, flip: 0, ...o, mesh, t: -(o.delay || 0), a: { p: o.from.p, q: o.from.q.clone().multiply(QE(0, -(o.flip || 0), 0)), s: o.from.s } });
  }
  function updateFlights(dt) {
    if (!fx.flights.length) return;
    const done = [];
    for (const f of fx.flights) {
      f.t += dt; if (f.t < 0) continue;
      if (!f.started) { f.started = true; f.mesh.visible = true; f.onStart && f.onStart(); }
      const u = Math.min(1, f.t / f.dur), e = smooth(u), b = f.to();
      if (!b) { done.push(f); continue; }
      const m = f.mesh;
      if (f.swirl) {
        // spiral through the storm: shrink the orbit to the vortex and back out while going round the table centre
        const ra = Math.hypot(f.a.p.x, f.a.p.z), rb = Math.hypot(b.p.x, b.p.z), ta = Math.atan2(f.a.p.z, f.a.p.x);
        let d = Math.atan2(b.p.z, b.p.x) - ta; while (d * f.swirl < 0.4) d += f.swirl * Math.PI * 2; if (Math.abs(d) < Math.PI) d += f.swirl * Math.PI * 2;
        const bell = Math.sin(Math.PI * e), r = (ra + (rb - ra) * e) * (1 - bell) + (0.3 + (f.lane || 0) * 0.12) * bell, th = ta + d * e;
        m.position.set(Math.cos(th) * r, f.a.p.y + (b.p.y - f.a.p.y) * e + bell * (0.35 + (f.lane || 0) * 0.14), Math.sin(th) * r);
      } else {
        m.position.lerpVectors(f.a.p, b.p, e); m.position.y += f.arc * 4 * e * (1 - e);
      }
      m.quaternion.slerpQuaternions(f.a.q, b.q, e);
      if (f.flip) m.quaternion.multiply(_qf.setFromAxisAngle(_yAxis, f.flip * (1 - smooth((e - 0.15) / 0.75))));
      m.scale.setScalar(f.a.s + (b.s - f.a.s) * e);
      if (u >= 1) done.push(f);
    }
    for (const f of done) { const i = fx.flights.indexOf(f); if (i < 0) continue; fx.flights.splice(i, 1); fx.group.remove(f.mesh); f.onLand && f.onLand(); }
  }

  // --- timed effect items: { obj?, t, dur, step(k, dt), end() } ---
  function addItem(it) { it.t = -(it.delay || 0); if (it.obj) { it.obj.visible = false; fx.group.add(it.obj); } fx.items.push(it); return it; }
  const after = (delay, end) => addItem({ delay, dur: 0, end });
  function updateItems(dt) {
    for (const it of fx.items.slice()) {
      it.t += dt; if (it.t < 0) continue;
      const k = it.dur ? Math.min(1, it.t / it.dur) : 1;
      if (it.obj) it.obj.visible = true;
      it.step && it.step(k, dt);
      if (k >= 1) { const i = fx.items.indexOf(it); if (i < 0) continue; fx.items.splice(i, 1); if (it.obj) dropObj(it.obj); it.end && it.end(); }
    }
  }
  function updateFx(dt) {
    if (!fx.group) return;
    updateFlights(dt); updateItems(dt);
    if (!fx.flights.length && !fx.items.length) { // safety net: nothing in the air means nothing may still be held back
      for (const seat of state.seats.values()) if (seat.inbound) { seat.inbound = 0; rebuildSeatFan(seat); updateBadge(seat); }
      for (const m of state.handCards) m.visible = true;
      if (fx.live) { fx.live = null; commitTable(snapOf(state.cur)); }
    }
    // camera shake decays quickly; the hand is a child of the camera so it stays steady and readable
    if (fx.shake > 0.0004) {
      fx.shake *= Math.exp(-dt * 7);
      camera.position.set(camBase.x + (Math.random() - 0.5) * fx.shake, camBase.y + (Math.random() - 0.5) * fx.shake, camBase.z);
      if (fx.shake <= 0.0004) { fx.shake = 0; camera.position.copy(camBase); }
    }
    if (stackFx.sprite && stackFx.sprite.visible) { stackFx.pop = Math.max(0, stackFx.pop - dt * 3); const s = stackFx.size * (1 + 0.04 * Math.sin(clock.t * 5) + 0.45 * stackFx.pop); stackFx.sprite.scale.set(s * 2, s, 1); }
    if (piles.colorPop > 0) { piles.colorPop = Math.max(0, piles.colorPop - dt * 2.2); const s = 1.4 * (1 + 0.5 * Math.sin(Math.PI * piles.colorPop)); piles.color.scale.set(s, 1.4, s); }
    if (piles.deckPop > 0) { piles.deckPop = Math.max(0, piles.deckPop - dt * 2); piles.deck.position.y = TABLE.top + Math.abs(Math.sin(piles.deckPop * Math.PI * 2)) * 0.09 * piles.deckPop; }
  }
  const shakeCam = a => { fx.shake = Math.min(0.09, Math.max(fx.shake, a)); };

  // --- building blocks ---
  function dotTexture() {
    if (fx.dot) return fx.dot;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64); fx.dot = new THREE.CanvasTexture(cv); fx.dot.colorSpace = THREE.SRGBColorSpace; return fx.dot;
  }
  function textTexture(text, color) {
    const key = text + '|' + color; if (fx.text.has(key)) return fx.text.get(key);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d');
    let size = 190; c.font = '900 ' + size + 'px system-ui, sans-serif'; size = Math.min(size, size * 470 / c.measureText(text).width);
    c.font = '900 ' + size + 'px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = size * 0.2; c.strokeStyle = '#1a0d08'; c.strokeText(text, 256, 134); c.lineWidth = size * 0.08; c.strokeStyle = '#ffffff'; c.strokeText(text, 256, 134);
    c.fillStyle = color; c.fillText(text, 256, 134);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; fx.text.set(key, t); return t;
  }
  function textSprite(text, color) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(text, color), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    s.renderOrder = 20; return s;
  }
  // text that slams in, holds long enough to read, then floats away
  function popText(text, color, pos, size, delay = 0, dur = 1.25) {
    const s = textSprite(text, color); s.position.copy(pos);
    addItem({ obj: s, delay, dur, step: k => { const z = size * (k < 0.16 ? 2 - smooth(k / 0.16) : 1); s.scale.set(z * 2, z, 1); s.position.y = pos.y + Math.max(0, k - 0.5) * 0.22; s.material.opacity = Math.min(1, k * 12) * (1 - smooth((k - 0.7) / 0.3)); } });
  }
  // flat shockwave on the felt
  function ring(pos, color, r1, delay = 0, dur = 0.6, opacity = 0.85) {
    const m = new THREE.Mesh(sharedGeo('fx:ring', () => new THREE.RingGeometry(0.86, 1, 56)), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos);
    addItem({ obj: m, delay, dur, step: k => { const e = 1 - (1 - k) * (1 - k); m.scale.setScalar(0.12 + (r1 - 0.12) * e); m.material.opacity = opacity * (1 - k); } });
  }
  function particles(pos, colors, n, o = {}) {
    const { speed = 1.5, up = 1.7, size = 0.05, dur = 1.1, delay = 0, gravity = 3.4 } = o;
    const p = new Float32Array(n * 3), c = new Float32Array(n * 3), v = [], col = new THREE.Color();
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = speed * (0.35 + Math.random() * 0.65); v.push([Math.cos(a) * s, up * (0.5 + Math.random() * 0.7), Math.sin(a) * s]); col.set(colors[i % colors.length]).toArray(c, i * 3); p.set([pos.x, pos.y, pos.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, toneMapped: false })); m.frustumCulled = false;
    addItem({ obj: m, delay, dur, step: k => { const t = k * dur; for (let i = 0; i < n; i++) { p[i * 3] = pos.x + v[i][0] * t; p[i * 3 + 1] = Math.max(TABLE.top + 0.01, pos.y + v[i][1] * t - gravity * t * t / 2); p[i * 3 + 2] = pos.z + v[i][2] * t; } g.attributes.position.needsUpdate = true; m.material.opacity = 1 - smooth((k - 0.55) / 0.45); } });
  }

  // --- the pops ---
  const pileTop = () => V3(piles.discard.position.x, TABLE.top + 0.035, 0);
  function colorBurst(color, rainbow) {
    const c = pileTop(), f = fillOf(color);
    ring(c, f, 1.25, 0, 0.75); ring(c, f, 0.85, 0.12, 0.7, 0.6);
    if (rainbow) ALL_FILLS.forEach((x, i) => ring(c, x, 0.7 + i * 0.22, 0.05 * i, 0.8, 0.7));
    particles(c, rainbow ? ALL_FILLS : [f, f, f, '#ffffff'], 70);
    piles.colorPop = 1;
  }
  function reverseFlourish(dir, hot) {
    dirFx.anim = { t: 0, from: -dir, to: dir };
    const col = hot ? '#ff9d5c' : '#7fe9ff', g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    for (let i = 0; i < 2; i++) {
      const arm = new THREE.Group(); arm.rotation.z = i * Math.PI;
      arm.add(new THREE.Mesh(sharedGeo('fx:arc', () => new THREE.RingGeometry(0.95, 1.05, 48, 1, 0, 2.2)), mat));
      arm.add(new THREE.Mesh(sharedGeo('fx:arrow', () => { const s = new THREE.Shape(); s.moveTo(0.82, 0.01); s.lineTo(1.18, 0.01); s.lineTo(1, -0.28); s.closePath(); return new THREE.ShapeGeometry(s); }), mat));
      g.add(arm);
    }
    // the arcs are drawn for clockwise travel; mirrored for counter-clockwise
    g.rotation.x = -Math.PI / 2; g.position.set(0.1, TABLE.top + 0.05, 0); 
    addItem({ obj: g, dur: 1.15, step: (k, dt) => { g.scale.set(1, dir, 1); g.rotation.z -= dir * dt * (2 + 7 * Math.sin(Math.PI * k)); mat.opacity = 0.9 * Math.sin(Math.PI * Math.min(1, k * 1.05)); g.position.y = TABLE.top + 0.05 + 0.1 * Math.sin(Math.PI * k); } });
  }
  // the threat travels from the pile to whoever has to answer it
  function streak(id, color, delay, onHit) {
    const to = headPos(id); if (!to) return; const from = pileTop();
    const g = new THREE.Group(), balls = [];
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color, transparent: true, opacity: 0.95 - i * 0.14, depthWrite: false, toneMapped: false })); s.scale.setScalar(0.17 - i * 0.02); g.add(s); balls.push(s); }
    addItem({ obj: g, delay, dur: 0.42, step: k => balls.forEach((s, i) => { const e = smooth(k - i * 0.05); s.position.lerpVectors(from, to, e); s.position.y += 1.2 * e * (1 - e); }), end: onHit });
  }
  function hitSeat(id, power, text) {
    const pos = headPos(id); if (!pos) return;
    if (id === state.cur.youId) shakeCam(0.02 + power * 0.05);
    else { const seat = state.seats.get(id); if (seat) seat.shake = Math.max(seat.shake || 0, 0.35 + power * 0.65); }
    if (text) popText(text, '#ff5a2c', V3(pos.x, pos.y + 0.12, pos.z), (0.3 + power * 0.12) * (id === state.cur.youId ? 0.6 : 1));
    particles(pos, ['#ff5a2c', '#ffb02e', '#ffe27a'], 22, { speed: 1, up: 1.1, size: 0.04, dur: 0.7 });
  }
  const powerOf = n => Math.min(1, n / 12);
  function slam(value, total, target) {
    const c = pileTop(), p = powerOf(value);
    ring(c, '#ff7a3c', 0.9 + p * 0.6, 0, 0.55); ring(c, '#ffd23a', 0.6 + p * 0.4, 0.08, 0.5);
    if (!total) popText('+' + value, '#ff5a2c', V3(c.x, c.y + 0.3, c.z + 0.12), 0.34 + p * 0.12, 0, 0.95); // otherwise the running total slams in
    particles(c, ['#ff7a3c', '#ffd23a'], 26, { speed: 1.3, up: 1.2, size: 0.04, dur: 0.7 });
    shakeCam(0.012 + p * 0.04);
    if (target) streak(target, '#ff7a3c', 0.22, () => hitSeat(target, p * 0.5, total > value ? '+' + total + '!' : null));
  }
  function skipStamp(id, delay) {
    const pos = headPos(id); if (!pos) return;
    after(delay, () => { const seat = state.seats.get(id); if (seat) seat.shake = Math.max(seat.shake || 0, 0.4); });
    popText('SKIP', '#ff4d4d', pos, 0.26, delay, 1.15);
  }
  function tornado(dir) {
    const g = new THREE.Group(), rings = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(sharedGeo('fx:swirl', () => new THREE.TorusGeometry(1, 0.035, 6, 40, 4.4)), new THREE.MeshBasicMaterial({ color: ['#c8fff8', '#7fe9ff', '#ffffff', '#5fd3c6'][i % 4], transparent: true, depthWrite: false, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; m.position.y = i * 0.12; m.userData.r = 0.14 + i * 0.07; m.rotation.z = i * 1.3; g.add(m); rings.push(m);
    }
    g.position.set(0, TABLE.top + 0.05, 0);
    addItem({ obj: g, dur: 2, step: (k, dt) => {
      const env = smooth(k / 0.15) * (1 - smooth((k - 0.8) / 0.2));
      rings.forEach((m, i) => { m.rotation.z -= dir * dt * (13 - i); m.scale.setScalar(m.userData.r * (0.4 + 0.6 * env)); m.position.x = Math.sin(clock.t * 5 + i * 0.6) * 0.03 * i; m.material.opacity = 0.8 * env; });
    } });
    shakeCam(0.02);
  }

  // running draw-stack total, always readable above the discard pile while a stack is live
  const stackFx = { sprite: null, value: 0, pop: 0, size: 0.3 };
  function updateStackCounter() {
    const n = shown.pendingDraw | 0;
    if (!stackFx.sprite) { if (!n) return; stackFx.sprite = textSprite('+' + n, '#ffb02e'); stackFx.sprite.renderOrder = 19; piles.group.add(stackFx.sprite); }
    stackFx.sprite.visible = n > 0;
    if (!n) { stackFx.value = 0; return; }
    if (n !== stackFx.value) { stackFx.value = n; stackFx.pop = 1; stackFx.size = 0.27 + powerOf(n) * 0.1; stackFx.sprite.material.map = textTexture('+' + n, n >= 12 ? '#ff2a1a' : n >= 6 ? '#ff5a2c' : '#ffb02e'); stackFx.sprite.scale.set(stackFx.size * 2, stackFx.size, 1); }
    stackFx.sprite.position.set(piles.discard.position.x, TABLE.top + 0.42, -0.3);
  }

  // --- turning game log lines into motion ---
  function newLogLines(a, b) {
    for (let k = Math.min(a.length, b.length); k > 0; k--) if (a.slice(a.length - k).every((x, i) => x === b[i])) return b.slice(k);
    return a.length ? b : [];
  }
  const KIND_LABEL = { skip: 'Skip', reverse: 'Reverse', draw2: 'Draw 2', draw4: 'Draw 4', discardAll: 'Discard All', universalDump: 'Match-Wide Dump', skipAll: 'Skip Everyone', wildRevDraw4: 'Wild Reverse Draw 4', wildDraw6: 'Wild Draw 6', wildDraw10: 'Wild Draw 10', wildRoulette: 'Wild Roulette', colorSwap: 'Color Swap', handReset: 'Storm Reset' };
  const labelOf = c => ((PALETTE[c.color] ? PALETTE[c.color].label + ' ' : '') + (KIND_LABEL[c.kind] || (c.value ?? 'card')));
  const nextFrom = (s, id, dir) => { const P = s.players, n = P.length; let i = P.findIndex(p => p.id === id); if (i < 0) return null; for (let k = 0; k < n; k++) { i = (i + dir + n) % n; if (!P[i].out) return P[i].id; } return null; };
  const stagger = n => (state.cur.instant ? 0.03 : n <= 4 ? 0.2 : n <= 10 ? 0.14 : 0.09);

  function sendDraws(id, n, T, from, swirl) {
    const seat = state.seats.get(id); if (!seat || n <= 0) return 0;
    const st = stagger(n), dur = state.cur.instant ? 0.32 : DRAW_T;
    seat.inbound = (seat.inbound || 0) + n;
    for (let i = 0; i < n; i++) fly({ from: from ? from() : deckPose(), to: () => fanPose(id), delay: T + i * st, dur: swirl ? 1.3 : dur, swirl, lane: i % 3, flip: swirl ? Math.PI * 2 : 0,
      onLand: () => { if (seat.inbound > 0) seat.inbound--; seat.shake = Math.max(seat.shake || 0, 0.14); rebuildSeatFan(seat); updateBadge(seat); } });
    return (n - 1) * st + dur;
  }
  // cards leaving a hand face down (or face up when they are ours) toward the pile or another seat
  function sendCards(from, cards, n, to, T, o = {}) { for (let i = 0; i < n; i++) { const own = cards && cards[i]; fly({ card: own && o.faces ? own.card : null, from: own ? own.pose : from, to, delay: T + i * 0.05, dur: 0.5, flip: own ? 0 : Math.PI, ...o }); } return n ? (n - 1) * 0.05 : 0; }

  // Runs before the table is rebuilt for `cur`; returns when our own new cards should start flying and from where.
  function runEvents(prev, cur) {
    const me = cur.youId, ids = new Map(); cur.players.forEach(p => { if (!ids.has(p.name)) ids.set(p.name, p.id); });
    const idOf = n => ids.get(n) ?? null, countOf = (s, id) => s.players.find(p => p.id === id)?.handCount ?? 0;
    const kept = new Set(cur.hand.map(c => c.id));
    const gone = state.handCards.filter(m => !kept.has(m.userData.cardId)).map(m => ({ card: m.userData.card, pose: poseOf(m) }));
    let lines = newLogLines(prev.log, cur.log);
    if (!cur.log.length) { // no table log on screen: infer the basics from the card counts
      const topNew = cur.top && cardKey(cur.top) !== cardKey(prev.top);
      const actor = topNew && cur.players.find(p => countOf(prev, p.id) > p.handCount);
      if (actor) lines = [actor.name + ' played ' + labelOf(cur.top)];
      else lines = cur.players.filter(p => p.id !== me && p.handCount > countOf(prev, p.id) && prev.players.length === cur.players.length).map(p => p.name + ' drew ' + (p.handCount - countOf(prev, p.id)) + ' card(s)');
    }
    const plays = lines.filter(l => / played /.test(l)).length;
    const turn = cur.players.find(p => p.isTurn)?.id ?? null;
    let T = 0, seen = 0, landed = false, m;
    const launch = (who, label, delay, last) => {
      const mine = who === me;
      let from = null, card = last ? cur.top : (opts.parseLabel ? opts.parseLabel(label) : null);
      if (mine) { let i = gone.findIndex(g => cardKey(g.card) === cardKey(card)); if (i < 0) i = 0; from = gone.length ? gone.splice(i, 1)[0].pose : myPose(); }
      else from = fanPose(who);
      const snap = last ? snapOf(cur) : null; if (snap) fx.live = snap;
      const land = () => {
        if (snap) { const before = shown.activeColor; commitTable(snap); if (fx.live === snap) fx.live = null; if (before !== shown.activeColor) piles.colorPop = 1; }
        const c = pileTop(); ring(c, '#fff4d8', 0.42, 0, 0.35, 0.5);
        const wild = /^(Wild|Color Swap|Storm Reset)/.test(label), dm = label.match(/Draw (\d+)$/);
        if (wild && !/Roulette/.test(label)) colorBurst(cur.activeColor, /^(Color Swap|Storm Reset)/.test(label));
        if (/Reverse/.test(label)) reverseFlourish(cur.direction, prev.pendingDraw > 0);
        if (dm) slam(+dm[1], cur.pendingDraw, turn !== who ? turn : null);
        if (/Skip Everyone$/.test(label)) cur.players.filter(p => p.id !== who && !p.out).forEach((p, i) => skipStamp(p.id, i * 0.09));
        else if (/Skip$/.test(label)) { const t = nextFrom(prev, who, prev.direction); if (t) skipStamp(t, 0.05); }
      };
      if (!from) { land(); return; }
      fly({ card, from, to: () => pilePose(), delay, dur: PLAY_T, arc: mine ? 0.22 : 0.42, flip: mine ? Math.PI * 2 : Math.PI, onLand: land });
      landed = true;
    };
    for (const line of lines) {
      if (/^First card:/.test(line)) { // fresh round: deal every hand from the deck, one card per seat at a time
        flushFx(); commitTable(snapOf(cur));
        const opp = cur.players.filter(p => p.id !== me && !p.out && state.seats.has(p.id)), N = opp.length + 1;
        opp.forEach((p, s) => { const seat = state.seats.get(p.id); seat.inbound = p.handCount; for (let i = 0; i < p.handCount; i++) fly({ from: deckPose(), to: () => fanPose(p.id), delay: (i * N + s + 1) * 0.034, dur: 0.38, onLand: () => { if (seat.inbound > 0) seat.inbound--; rebuildSeatFan(seat); updateBadge(seat); } }); });
        return { T: 0, step: N * 0.034, from: deckPose };
      }
      if ((m = line.match(/^(.+) played (.+)$/))) {
        const who = idOf(m[1]), label = m[2]; seen++; if (!who) continue;
        // extra cards of a Discard All / match-wide dump slide in first so the played card ends on top
        let extra = 0; const ex = lines.find(l => l.startsWith(m[1] + ' discarded '));
        if (/^MATCH-WIDE/m.test(lines.join('\n')) && /Match-Wide/.test(label)) {
          for (const p of cur.players) { const n = Math.min(8, Math.max(0, countOf(prev, p.id) - p.handCount - (p.id === who ? 1 : 0))); if (!n) continue;
            if (p.id === me) { const rest = gone.filter(g => g.card.kind !== 'universalDump' || who !== me); extra = Math.max(extra, sendCards(null, rest, Math.min(n, rest.length), () => pilePose(true), T, { faces: true })); } else extra = Math.max(extra, sendCards(fanPose(p.id), null, n, () => pilePose(true), T)); }
        } else if (ex && / Discard All$/.test(label)) {
          const n = +(ex.match(/discarded (\d+)/) || [0, 0])[1];
          if (who === me) { const rest = gone.filter(g => cardKey(g.card) !== cardKey(cur.top)); extra = sendCards(null, rest, rest.length, () => pilePose(true), T, { faces: true }); }
          else extra = sendCards(fanPose(who), null, Math.min(10, n), () => pilePose(true), T);
        }
        launch(who, label, T + extra, seen === plays);
        T += extra + PLAY_T;
      } else if ((m = line.match(/^(.+) takes the stack: \+(\d+)$/)) || (m = line.match(/^(.+) drew (\d+) card/)) || (m = line.match(/^.+ caught (.+) without a STORM! call: \+(\d+)$/))) {
        const who = idOf(m[1]), n = +m[2]; if (!who) continue;
        if (who === me) fx.mySource = null;
        if (!/ drew /.test(line)) after(T + 0.3, () => hitSeat(who, powerOf(n), '+' + n));
        T += who === me ? 0 : sendDraws(who, Math.min(25, n), T);
      } else if ((m = line.match(/^(.+) named (\w+) and flipped (\d+)/))) {
        const who = idOf(m[1]); after(T, () => colorBurst(cur.activeColor));
        if (who === me) fx.mySource = null; else if (who) T += sendDraws(who, Math.min(25, +m[3]), T + 0.15);
      } else if ((m = line.match(/^(.+) triggered STORM RESET! Discarded (\d+) and drew (\d+)$/))) {
        const who = idOf(m[1]); if (!who) continue;
        if (who === me) { fx.mySource = null; T += sendCards(null, gone, gone.length, () => pilePose(true), T, { faces: true }); }
        else { T += sendCards(fanPose(who), null, Math.min(8, +m[2]), () => pilePose(true), T) + 0.4; T += sendDraws(who, Math.min(25, +m[3]), T); }
      } else if ((m = line.match(/^(.+) swapped hands with (.+)$/))) {
        const a = idOf(m[1]), b = idOf(m[2]); if (!a || !b) continue;
        for (const [x, y] of [[a, b], [b, a]]) {
          const n = Math.min(6, countOf(prev, x)), src = seatPose(x);
          if (y === me) { fx.mySource = { pose: src }; if (x !== me) continue; }
          if (x === me) { gone.slice(0, 6).forEach(g => { g.pose = src; }); }
          const seat = state.seats.get(y); if (!seat) continue;
          sendDraws(y, Math.min(n, countOf(cur, y)), T, () => src);
        }
        T += 0.4;
      } else if ((m = line.match(/^Everyone passes their hand (forward|backward)$/)) || /^COLOR SWAP! All hands scrambled!/.test(line)) {
        const dir = cur.direction, step = m ? (m[1] === 'forward' ? 1 : -1) : dir;
        const at = T; after(at, () => tornado(dir));
        for (const p of prev.players.filter(q => !q.out)) {
          const to = nextFrom(prev, p.id, step), src = seatPose(p.id); if (!to || !src) continue;
          if (to === me) { fx.mySource = { pose: { p: V3(0, TABLE.top + 0.6, 0), q: src.q, s: 0.7 } }; for (let i = 0; i < 3; i++) fly({ from: src, to: myPose, delay: at + i * 0.1, dur: 1.3, swirl: dir, lane: i, flip: Math.PI * 2 }); continue; }
          sendDraws(to, Math.min(3, countOf(prev, p.id), countOf(cur, to)), at, () => src, dir);
        }
        T += 1.1;
      } else if (/^Fresh deck shuffled in!$/.test(line)) { after(T, () => { piles.deckPop = 1; ring(V3(piles.deck.position.x, TABLE.top + 0.03, 0), '#7fe9ff', 0.8); }); }
      else if ((m = line.match(/^(.+) hit \d+ cards and is KNOCKED OUT$/))) {
        const who = idOf(m[1]); if (!who) continue; const src = seatPose(who);
        after(T, () => { hitSeat(who, 1, 'KO!'); }); if (src && who !== me) sendCards(src, null, 12, () => pilePose(true), T);
      } else if ((m = line.match(/^(.+) wins \(/))) { after(T, () => { particles(V3(0, TABLE.top + 0.3, 0), [...ALL_FILLS, '#ffffff'], 160, { speed: 2.4, up: 3, size: 0.06, dur: 2 }); }); }
    }
    if (!landed && fx.live) Object.assign(fx.live, snapOf(cur));       // a card is still in the air: land with the newest state
    else if (!landed) { if (shown.activeColor !== cur.activeColor) piles.colorPop = 1; commitTable(snapOf(cur)); }
    return { T, step: stagger(2), from: fx.mySource ? () => fx.mySource.pose : deckPose };
  }
  // our own drawn cards: each new card flies from its source and turns face up into its slot
  function flyMine(fresh, plan) {
    const quick = state.cur.instant;
    fresh.forEach((id, i) => {
      const mesh = state.handCards.find(m => m.userData.cardId === id); if (!mesh) return;
      mesh.visible = false;
      fly({ card: mesh.userData.card, from: plan.from(), to: () => slotPose(id), delay: plan.T + i * (quick ? 0.03 : plan.step), dur: quick ? 0.32 : DRAW_T, arc: 0.12, onLand: () => { const m = state.handCards.find(x => x.userData.cardId === id); if (m) m.visible = true; } });
    });
  }

  // ---------- overlay projection ----------
  let tmpV = null;
  function projectToOverlay(v) {
    tmpV.copy(v).project(camera);
    const w = container.clientWidth, h = container.clientHeight;
    return { x: (tmpV.x * 0.5 + 0.5) * w, y: (-tmpV.y * 0.5 + 0.5) * h, behind: tmpV.z > 1 };
  }

  let localBubble = null;
  function updateLocalEmote(list, now) {
    if (!overlay) return;
    if (!localBubble || !localBubble.isConnected) {
      localBubble = document.createElement('div'); localBubble.className = 'hs3d-emote hs3d-emote-local';
      Object.assign(localBubble.style, { position: 'absolute', display: 'none', padding: '6px 10px', borderRadius: '16px', background: '#fff', color: '#111', fontSize: '30px', boxShadow: '0 6px 18px rgba(0,0,0,.4)', border: '2px solid #1b2031', zIndex: '7', transformOrigin: '100% 100%' });
      overlay.appendChild(localBubble);
    }
    const e = [...list].reverse().find(x => x.seatId === state.cur.youId);
    if (e && (!e.at || now - e.at < 3500)) {
      paintBubble(localBubble, e);
      localBubble.style.display = 'block';
      const W = container.clientWidth, H = container.clientHeight;
      const bw = localBubble.offsetWidth || 60;
      localBubble.style.right = ''; 
      localBubble.style.left = Math.max(bw + 6, W - 26 - bw) + 'px';
      localBubble.style.top = Math.max(6, H - 150 - (localBubble.offsetHeight || 40)) + 'px';
    } else localBubble.style.display = 'none';
  }
  function paintBubble(b, e) {
    if (e.kind === 'gif') { if (b.dataset.v !== e.value) { b.innerHTML = ''; const img = document.createElement('img'); img.src = e.value; img.alt = 'Reaction GIF'; img.style.cssText = 'display:block;max-width:140px;max-height:110px;border-radius:10px'; img.onerror = () => { b.textContent = '\u{1F602}'; }; b.appendChild(img); b.dataset.v = e.value; } b.style.padding = '4px'; }
    else { if (b.dataset.v !== e.value) { b.textContent = e.value; b.dataset.v = e.value; } b.style.padding = e.kind === 'quip' ? '6px 12px' : '6px 10px'; b.style.fontSize = e.kind === 'quip' ? '18px' : '30px'; b.style.fontWeight = '800'; }
  }
  function updateEmotes() {
    const now = Date.now();
    const list = state.cur.emotes || [];
    updateLocalEmote(list, now);
    for (const seat of state.seats.values()) {
      const e = [...list].reverse().find(x => x.seatId === seat.p.id);
      const b = seat.bubble; if (!b) continue;
      if (e && (!e.at || now - e.at < 3500)) {
        if (e.kind === 'gif') { if (b.dataset.v !== e.value) { b.innerHTML = ''; const img = document.createElement('img'); img.src = e.value; img.alt = 'Reaction GIF'; img.style.cssText = 'display:block;max-width:140px;max-height:110px;border-radius:10px'; img.onerror = () => { b.textContent = '\u{1F602}'; }; b.appendChild(img); b.dataset.v = e.value; } b.style.padding = '4px'; }
        else { if (b.dataset.v !== e.value) { b.textContent = e.value; b.dataset.v = e.value; } b.style.padding = e.kind === 'quip' ? '6px 12px' : '6px 10px'; b.style.fontSize = e.kind === 'quip' ? '18px' : '30px'; b.style.fontWeight = '800'; }
        b.style.display = 'block';
      } else { b.style.display = 'none'; }
    }
  }

  // ---------- loop ----------
  function frame() {
    if (disposed || !visible) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const now = performance.now(); const real = (now - clock.last) / 1000, dt = Math.min(0.05, real); clock.last = now; clock.t += dt;
    const t = clock.t, tags = [];
    for (const seat of state.seats.values()) {
      if (seat.mixer) seat.mixer.update(reduced ? 0 : dt);
      // subtle breathing + idle sway, pivoting on the cushion so the hips never lift off it
      if (seat.modelHolder && !reduced) { const sy = 1 + Math.sin(t * 1.6 + seat.phase) * 0.012; seat.modelHolder.scale.y = sy; seat.modelHolder.position.y = seat.cushionY * (1 - sy); seat.modelHolder.rotation.y = Math.sin(t * 0.5 + seat.phase) * 0.05;
        const sh = seat.shake || 0, rz = Math.sin(t * 34) * 0.09 * sh, rx = -0.16 * sh, c = seat.cushionY;
        seat.modelHolder.rotation.z = rz; seat.modelHolder.rotation.x = rx; seat.modelHolder.position.x = Math.sin(rz) * c; seat.modelHolder.position.z = -Math.sin(rx) * c;
        seat.shake = sh > 0.01 ? sh * Math.exp(-dt * 5) : 0; }
      if (seat.model) {
        if (seat.arms) applyHoldPose(seat);
        else if (seat.legs) { seat.model.updateWorldMatrix(true, false); applySitPose(seat, seat.model.getWorldQuaternion(new THREE.Quaternion())); plantSeat(seat); }
        seat.fan.visible = !seat.p.out; if (!seat.p.out) placeHeldFan(seat, t);
      } else seat.fan.visible = false;
      const on = seat.p.isTurn && !seat.p.out;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
      seat.glow.material.opacity = on ? 0.85 + pulse * 0.15 : 0;
      seat.aura.intensity = on ? 4 + pulse * 2 : 0;
      if (seat.halo) { seat.halo.material.opacity = on ? 0.7 + pulse * 0.3 : 0; const sc = 1.85 + pulse * 0.25; seat.halo.scale.set(sc, sc, 1); }
      if (seat.turnRing) { seat.turnRing.material.opacity = on ? 0.65 + pulse * 0.35 : 0; const rs = 1 + pulse * 0.12; seat.turnRing.scale.set(rs, rs, 1); seat.turnRing.rotation.z = t * 0.8; }
      if (seat.badge) { seat.badge.style.boxShadow = on ? '0 0 0 3px #ffd23a, 0 0 22px 6px rgba(255,200,40,.85)' : '0 4px 14px rgba(0,0,0,.45)'; seat.badge.style.background = on ? 'rgba(60,42,4,.92)' : 'rgba(10,12,20,.78)'; }
      // badges
      const head = new THREE.Vector3(); seat.root.getWorldPosition(head); head.y += (seat.cal ? seat.cal.top : SEAT_Y + CHAR_H) + 0.1;
      const pr = projectToOverlay(head);
      const W = container.clientWidth, H = container.clientHeight;
      let bx = pr.x;
      if (seat.badge) {
        seat.badge.style.display = pr.behind ? 'none' : 'block';
        const bw = seat.badge.offsetWidth || 90, bh = seat.badge.offsetHeight || 40;
        bx = Math.max(bw / 2 + 4, Math.min(W - bw / 2 - 4, pr.x));
        seat.badge.style.left = bx + 'px'; const by = Math.max(bh + 4, pr.y); seat.badge.style.top = by - (seat.badgeLift || 0) + 'px';
        if (!pr.behind) tags.push({ seat, x: bx, y: by, w: bw, h: bh });
      }
      if (seat.bubble) {
        // COD-398: emote/GIF bubble directly over the top of this opponent's head (stacked above the name badge)
        const bbw = seat.bubble.offsetWidth || 60, bbh = seat.bubble.offsetHeight || 40;
        const badgeH = seat.badge && seat.badge.style.display !== 'none' ? (seat.badge.offsetHeight || 40) : 0;
        const ux = Math.max(bbw / 2 + 6, Math.min(W - bbw / 2 - 6, pr.x));
        let uy = pr.y - (seat.badgeLift || 0) - badgeH - 10;
        if (uy - bbh < 4) uy = pr.y + bbh + 6; // no room above: tuck just under the head anchor instead of leaving the viewport
        uy = Math.max(bbh + 4, Math.min(H - 4, uy));
        seat.bubble.style.left = ux + 'px'; seat.bubble.style.top = uy + 'px';
        if (pr.behind) seat.bubble.style.display = 'none';
        seat.bubble.style.zIndex = '6';
      }
      
    }
    // narrow screens: raise a name badge just enough to clear its neighbours
    tags.sort((a, b) => a.x - b.x).forEach((g, i) => {
      let y = g.y; for (let pass = 0; pass < 3; pass++) for (let j = 0; j < i; j++) { const o = tags[j]; if (Math.abs(o.x - g.x) < (o.w + g.w) / 2 + 3 && Math.abs(o.py - y) < Math.max(o.h, g.h) + 3) y = o.py - Math.max(o.h, g.h) - 4; }
      g.py = Math.max(g.h + 4, y); g.seat.badgeLift = g.y - g.py;
    });
    easeHand(dt); updateFx(Math.min(0.12, real));
    updateEmotes();
    if (felt.rgb.visible && felt.rgbUniform) felt.rgbUniform.value = reduced ? 0 : t;
    updateDirFx(dt);
    updateRimFx(dt, t);
    const myTurn = state.cur.players.find(p => p.id === state.cur.youId)?.isTurn;
    piles.deckGlow.material.opacity = (myTurn && state.cur.canDraw) ? 0.45 + Math.sin(t * 4) * 0.25 : 0;
    renderer.render(scene, camera);
  }
  function start() { if (!raf && renderer) { clock.last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; if (fx.group && !disposed) { flushFx(); commitTable(snapOf(state.cur)); for (const seat of state.seats.values()) { rebuildSeatFan(seat); updateBadge(seat); } } }

  // ---------- public API ----------
  const api = {
    ready,
    update(next) {
      if (disposed) return;
      const prev = state.cur; state.cur = normalizeState(next);
      if (!scene) { ready.then(() => {}); return; }
      if (prev.theme !== state.cur.theme || !felt.tex) applyTheme(state.cur.theme);
      let plan = null, fresh = [];
      if (fxOn() && prev.players.length && prev.youId === state.cur.youId) {
        if (fx.flights.length > 90) flushFx();
        const had = new Set(prev.hand.map(c => c.id)); fresh = state.cur.hand.filter(c => !had.has(c.id)).map(c => c.id);
        plan = runEvents(prev, state.cur);
      } else { flushFx(); commitTable(snapOf(state.cur)); }
      rebuildSeats(); rebuildHand();
      if (plan && fresh.length) flyMine(fresh, plan);
      rebuildPiles();
    },
    setTheme(id) { state.cur.theme = id; applyTheme(id); },
    setVisible(v) {
      if (disposed) return;
      visible = !!v;
      ready.then(() => { if (disposed) return; canvas.style.display = visible ? 'block' : 'none'; overlay.style.display = visible ? 'block' : 'none'; if (visible) { resize(); start(); } else stop(); });
    },
    isVisible() { return visible; },
    showEmote(seatId, kind, value) { state.cur.emotes = [...(state.cur.emotes || []), { seatId, kind, value, at: Date.now() }]; },
    screenshot() { renderer.render(scene, camera); return canvas.toDataURL('image/png'); },
    debug() { return { panels: panels.items.map(x => ({ id: x.id, name: x.name, a: x.a, x: x.x, bounds: x.bounds, size: x.size })), rim: rimFx.band ? { visible: rimFx.band.visible, color: '#' + rimFx.cur.getHexString(), rgb: rgbRimActive() } : null,  seats: [...state.seats.values()].map(s => ({ id: s.p.id, char: s.charId, loaded: !!s.model, cal: s.cal, pos: s.root.position.toArray() })), camera: camera?.position.toArray(), hand: state.handCards.length, theme: state.cur.theme }; },
    // QA: re-measure every seated character live; gap = pelvis/thigh underside minus cushion top (metres, about -0.01 = snug)
    measureSeats() {
      return [...state.seats.values()].filter(s => s.model).map(s => {
        const inv = s.root.matrixWorld.clone().invert(), parts = sampleParts(s.model); for (const v of parts.all) v.applyMatrix4(inv);
        return { char: s.charId, method: s.cal.method, cushion: +s.cushionY.toFixed(3), gap: +((s.legs ? seatUnderside(parts, s.cal.kneeZ) : pct(parts.all, 'y', 0)) - s.cushionY).toFixed(4), shoulder: +s.cal.shoulderY.toFixed(3), top: +s.cal.top.toFixed(3), fanY: +s.fan.position.y.toFixed(3), backClip: +(pct([...parts.pelvis, ...parts.torso], 'z', 0.03) - s.cal.backZ).toFixed(3) };
      });
    },
    get internals() { return { scene, camera, renderer, THREE, state }; }, // QA only
    fxState() { return { flights: fx.flights.length, items: fx.items.length, objects: fx.group ? fx.group.children.length : 0, inbound: [...state.seats.values()].reduce((n, s) => n + (s.inbound || 0), 0), hidden: state.handCards.filter(m => !m.visible).length, shown: { ...shown }, stack: stackFx.sprite?.visible ? stackFx.value : 0 }; },
    memory() { return { ...renderer.info.memory, calls: renderer.info.render.calls }; },
    dispose() {
      disposed = true; visible = false; stop(); listeners.forEach(f => f()); listeners.length = 0;
      window.removeEventListener('hs-host-bg-change', onHostBgChange);
      for (const seat of state.seats.values()) { seat.badge?.remove(); seat.bubble?.remove(); }
      state.seats.clear();
      // release GPU geometries, materials and textures
      if (scene) scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        for (const m of mats) { for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); } m.dispose(); }
        if (o.isSprite && o.material) o.material.dispose();
      });
      for (const g of shared.geo.values()) g.dispose(); for (const m of shared.mat.values()) m.dispose();
      for (const tx of faceTexCache.values()) tx.dispose(); backTex?.dispose(); haloTex?.dispose(); fx.dot?.dispose(); for (const tx of fx.text.values()) tx.dispose();
      shared.geo.clear(); shared.mat.clear(); faceTexCache.clear();
      for (const pr of loaders.models.values()) pr.then(m => m.gltf.scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(x => { x.map?.dispose(); x.dispose(); }); } }), () => {});
      loaders.models.clear();
      if (scene) { scene.clear(); if (scene.environment) scene.environment.dispose?.(); }
      if (felt.tex) { felt.tex.dispose(); felt.tex = null; }
      toggleBtn?.remove(); renderer?.dispose(); renderer?.forceContextLoss?.(); canvas?.remove(); overlay?.remove();
      renderer = null; scene = null;
    },
  };

  // optional built-in 2D/3D toggle button
  if (opts.toggle !== false) {
    toggleBtn = document.createElement('button');
    toggleBtn.className = 'hs3d-toggle';
    toggleBtn.type = 'button';
    Object.assign(toggleBtn.style, { position: 'absolute', zIndex: '40', right: '10px', top: '52px', padding: '8px 12px', borderRadius: '999px', border: '1px solid rgba(255,255,255,.25)', background: 'rgba(12,14,24,.82)', color: '#fff', fontWeight: '800', fontSize: '16px', cursor: 'pointer', pointerEvents: 'auto' });
    const sync = () => { toggleBtn.textContent = visible ? '\u{1F5BC} 2D View' : '\u{1F3B2} 3D Table'; toggleBtn.setAttribute('aria-pressed', String(visible)); };
    toggleBtn.addEventListener('click', () => { api.setVisible(!visible); saveViewMode(visible ? '3d' : '2d'); sync(); opts.onToggle && opts.onToggle(visible ? '3d' : '2d'); });
    (opts.toggleParent || container).appendChild(toggleBtn);
    api.setVisible(opts.startVisible ?? false); sync();
    api.syncToggle = sync;
  } else api.setVisible(opts.startVisible ?? false);

  api.pickAt = (x, y) => { const h = pick({ clientX: x, clientY: y }); return h ? h.type + ':' + (h.mesh?.userData.cardId ?? '') : null; };
  return api;
}

// Creates just the toggle button for hosts that manage their own 2D/3D switching.
export function createViewToggle(parent, onChange, initial = getSavedViewMode()) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'hs3d-toggle';
  let mode = initial;
  const sync = () => { b.textContent = mode === '3d' ? '\u{1F5BC} 2D View' : '\u{1F3B2} 3D Table'; b.setAttribute('aria-pressed', String(mode === '3d')); };
  Object.assign(b.style, { padding: '8px 12px', borderRadius: '999px', border: '1px solid rgba(255,255,255,.25)', background: 'rgba(12,14,24,.82)', color: '#fff', fontWeight: '800', cursor: 'pointer' });
  b.addEventListener('click', () => { mode = mode === '3d' ? '2d' : '3d'; saveViewMode(mode); sync(); onChange && onChange(mode); });
  sync(); parent.appendChild(b); return { el: b, get mode() { return mode; } };
}
