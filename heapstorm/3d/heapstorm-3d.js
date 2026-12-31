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
  // Split-out Quaternius models whose look did not match the 2D portrait they stood in for (own name + own rendered portrait)
  { id: 'suited-pug',   name: 'Suited Pug',    file: 'models3d/uac_pug.glb',                idle: ['Idle'] },
  { id: 'zombie',       name: 'Zombie',        file: 'models3d/uac_zombie_male.glb',        idle: ['Idle'] },
  // Gary's custom Meshy characters, rigged and web-optimised by tools/meshy_rig (Blender 5.3: ~20k tris, 1024px WebP, Draco, Quaternius bone names, feet at y=0, height 1.7, faces +Z)
  { id: 'meshy-adventurer-model-t-pose', name: "Adventurer", file: 'models3d/meshy_adventurer_model_t_pose.glb', idle: ['Idle'] },
  { id: 'meshy-asylum-patient', name: "Asylum Patient", file: 'models3d/meshy_asylum_patient.glb', idle: ['Idle'] },
  { id: 'meshy-azure-whiskers-in-a-white-dress', name: "Azure Whiskers", file: 'models3d/meshy_azure_whiskers_in_a_white_dress.glb', idle: ['Idle'] },
  { id: 'meshy-burlap-forest-sprite', name: "Burlap Forest Sprite", file: 'models3d/meshy_burlap_forest_sprite.glb', idle: ['Idle'] },
  { id: 'meshy-candy-golem', name: "Candy Golem", file: 'models3d/meshy_candy_golem.glb', idle: ['Idle'] },
  { id: 'meshy-cartoon-fox', name: "Cartoon Fox", file: 'models3d/meshy_cartoon_fox.glb', idle: ['Idle'] },
  { id: 'meshy-chronos-minecraft-boss', name: "Chronos Construct", file: 'models3d/meshy_chronos_minecraft_boss.glb', idle: ['Idle'] },
  { id: 'meshy-clover-the-cow-panda', name: "Clover the Cow Panda", file: 'models3d/meshy_clover_the_cow_panda.glb', idle: ['Idle'] },
  { id: 'meshy-crimson-aristocrat', name: "Crimson Aristocrat", file: 'models3d/meshy_crimson_aristocrat.glb', idle: ['Idle'] },
  { id: 'meshy-crimson-autumn-archer', name: "Crimson Autumn Archer", file: 'models3d/meshy_crimson_autumn_archer.glb', idle: ['Idle'] },
  { id: 'meshy-crimson-rift-wraith', name: "Crimson Rift Wraith", file: 'models3d/meshy_crimson_rift_wraith.glb', idle: ['Idle'] },
  { id: 'meshy-crimson-shadow-rogue-armor', name: "Crimson Shadow Rogue", file: 'models3d/meshy_crimson_shadow_rogue_armor.glb', idle: ['Idle'] },
  { id: 'meshy-crimson-eyed-cat-mystic', name: "Crimson-Eyed Cat Mystic", file: 'models3d/meshy_crimson_eyed_cat_mystic.glb', idle: ['Idle'] },
  { id: 'meshy-crystal-hat-mage', name: "Crystal Hat Mage", file: 'models3d/meshy_crystal_hat_mage.glb', idle: ['Idle'] },
  { id: 'meshy-crystalhorn-shaman', name: "Crystalhorn Shaman", file: 'models3d/meshy_crystalhorn_shaman.glb', idle: ['Idle'] },
  { id: 'meshy-dark-fantasy-ranger', name: "Dark Fantasy Ranger", file: 'models3d/meshy_dark_fantasy_ranger.glb', idle: ['Idle'] },
  { id: 'meshy-ember-fox-rogue', name: "Ember Fox Rogue", file: 'models3d/meshy_ember_fox_rogue.glb', idle: ['Idle'] },
  { id: 'meshy-ethereal-forest-fairy', name: "Ethereal Forest Fairy", file: 'models3d/meshy_ethereal_forest_fairy.glb', idle: ['Idle'] },
  { id: 'meshy-the-faceless-harvest', name: "Faceless Harvest", file: 'models3d/meshy_the_faceless_harvest.glb', idle: ['Idle'] },
  { id: 'meshy-frostbite-jack', name: "Frostbite Jack", file: 'models3d/meshy_frostbite_jack.glb', idle: ['Idle'] },
  { id: 'meshy-frosthorn-horror', name: "Frosthorn Horror", file: 'models3d/meshy_frosthorn_horror.glb', idle: ['Idle'] },
  { id: 'meshy-ghostfigure-8k', name: "Ghost Figure", file: 'models3d/meshy_ghostfigure_8k.glb', idle: ['Idle'] },
  { id: 'meshy-gingerbread-bot', name: "Gingerbread Bot", file: 'models3d/meshy_gingerbread_bot.glb', idle: ['Idle'] },
  { id: 'meshy-goblin-shadowblade', name: "Goblin Shadowblade", file: 'models3d/meshy_goblin_shadowblade.glb', idle: ['Idle'] },
  { id: 'meshy-grinning-nightwalker', name: "Grinning Nightwalker", file: 'models3d/meshy_grinning_nightwalker.glb', idle: ['Idle'] },
  { id: 'meshy-haloed-sentinel', name: "Haloed Sentinel", file: 'models3d/meshy_haloed_sentinel.glb', idle: ['Idle'] },
  { id: 'meshy-heart-reaper', name: "Heart Reaper", file: 'models3d/meshy_heart_reaper.glb', idle: ['Idle'] },
  { id: 'meshy-hooded-feline-rogue', name: "Hooded Feline Rogue", file: 'models3d/meshy_hooded_feline_rogue.glb', idle: ['Idle'] },
  { id: 'meshy-hooded-frog-ranger', name: "Hooded Frog Ranger", file: 'models3d/meshy_hooded_frog_ranger.glb', idle: ['Idle'] },
  { id: 'meshy-hooded-hazard-operative', name: "Hooded Hazard Operative", file: 'models3d/meshy_hooded_hazard_operative.glb', idle: ['Idle'] },
  { id: 'meshy-rpg-rogue', name: "Hooded Rogue", file: 'models3d/meshy_rpg_rogue.glb', idle: ['Idle'] },
  { id: 'meshy-kemonoprotogenmodel', name: "Kemono Protogen", file: 'models3d/meshy_kemonoprotogenmodel.glb', idle: ['Idle'] },
  { id: 'meshy-lavender-ribbon-seraph', name: "Lavender Ribbon Seraph", file: 'models3d/meshy_lavender_ribbon_seraph.glb', idle: ['Idle'] },
  { id: 'meshy-midnight-corsair', name: "Midnight Corsair", file: 'models3d/meshy_midnight_corsair.glb', idle: ['Idle'] },
  { id: 'meshy-monster', name: "Monster", file: 'models3d/meshy_monster.glb', idle: ['Idle'] },
  { id: 'meshy-mythical-wander', name: "Mythical Wanderer", file: 'models3d/meshy_mythical_wander.glb', idle: ['Idle'] },
  { id: 'meshy-patchwork-bunny', name: "Patchwork Bunny", file: 'models3d/meshy_patchwork_bunny.glb', idle: ['Idle'] },
  { id: 'meshy-pixel-bunny-mecha', name: "Pixel Bunny Mecha", file: 'models3d/meshy_pixel_bunny_mecha.glb', idle: ['Idle'] },
  { id: 'meshy-prismatic-slime-wraith', name: "Prismatic Slime Wraith", file: 'models3d/meshy_prismatic_slime_wraith.glb', idle: ['Idle'] },
  { id: 'meshy-radiant-resolve', name: "Radiant Resolve", file: 'models3d/meshy_radiant_resolve.glb', idle: ['Idle'] },
  { id: 'meshy-the-ragged-colossus', name: "Ragged Colossus", file: 'models3d/meshy_the_ragged_colossus.glb', idle: ['Idle'] },
  { id: 'meshy-rustcap-wanderer', name: "Rustcap Wanderer", file: 'models3d/meshy_rustcap_wanderer.glb', idle: ['Idle'] },
  { id: 'meshy-scarab-wraith', name: "Scarab Wraith", file: 'models3d/meshy_scarab_wraith.glb', idle: ['Idle'] },
  { id: 'meshy-shadow-wolf-adventurer', name: "Shadow Wolf Adventurer", file: 'models3d/meshy_shadow_wolf_adventurer.glb', idle: ['Idle'] },
  { id: 'meshy-sporeveil-enchanter', name: "Sporeveil Enchanter", file: 'models3d/meshy_sporeveil_enchanter.glb', idle: ['Idle'] },
  { id: 'meshy-wraith-of-the-tattered-veil', name: "Tattered Veil Wraith", file: 'models3d/meshy_wraith_of_the_tattered_veil.glb', idle: ['Idle'] },
  { id: 'meshy-the-watcher', name: "The Watcher", file: 'models3d/meshy_the_watcher.glb', idle: ['Idle'] },
  { id: 'meshy-veiled-sentinel', name: "Veiled Sentinel", file: 'models3d/meshy_veiled_sentinel.glb', idle: ['Idle'] },
  { id: 'meshy-violet-wraith', name: "Violet Wraith", file: 'models3d/meshy_violet_wraith.glb', idle: ['Idle'] },
  { id: 'meshy-whiskerwarden', name: "Whiskerwarden", file: 'models3d/meshy_whiskerwarden.glb', idle: ['Idle'] },
  { id: 'meshy-white-eclipse', name: "White Eclipse", file: 'models3d/meshy_white_eclipse.glb', idle: ['Idle'] },
  { id: 'meshy-a-lean-white-furred-predator-with', name: "White-Furred Predator", file: 'models3d/meshy_a_lean_white_furred_predator_with.glb', idle: ['Idle'] },
];
// 2D portrait ids -> 3D model ids (portraits without a rigged 3D match yet fall back to a close archetype)
export const PORTRAIT_TO_3D = {
  knight: 'knight', pirate: 'pirate', samurai: 'samurai', farmer: 'farmer', wizard: 'wizard', viking: 'viking', rogue: 'rogue',
  cowboy: 'cowboy', ninja: 'ninja', chef: 'chef', witch: 'witch', detective: 'detective', madscientist: 'madscientist',
  cow: 'cow', shiba: 'shiba', goblin: 'goblin', skeleton: 'skeleton',
  lumberjack: 'farmer', astronaut: 'casual', jester: 'elf', alien: 'elf', robot: 'cleric',
  chicken: 'cow', fish: 'cow', frog: 'goblin', penguin: 'shiba', raccoon: 'goblin', wizardcat: 'shiba', duck: 'cow', dragon: 'goblin',
};
const SEAT_Y = 0.46;   // chair seat height
const CHAR_H = 1.22;   // chibi height in metres
const TARGET_SEATED_H = 1.00; // target seated height (chair cushion -> head top) for rigged Meshy models
const MODEL_V = '?v=20261224r2'; // bump when any models3d/*.glb changes, the file names stay the same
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
    case 'targetDraw2': return { big: '+2', icon: 'targetDraw2' };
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
    case 'hellNah': return { icon: 'hellNah', sub: "Tristen's Card" };
    case 'aaronCard': return { icon: 'aaronCard', sub: "Aaron's Card" };
    case 'rosaCard': return { icon: 'rosaCard', sub: "Rosa Yerk's Card" };
    case 'reverseDraw8': return { big: '+8', icon: 'reverse' };
    case 'tenAgain': return { big: '10', sub: 'AGAIN' };
    case 'wildDiscardAll': return { icon: 'discardAll', sub: 'PICK & DUMP' };
    case 'finalBlow': return { icon: 'finalBlow', sub: 'FINAL BLOW' };
    case 'brink': return { big: '24', sub: 'BRINK' };
    case 'garyCard': return { icon: 'packPhoto', sub: 'Gary Card' };
    case 'carlieCard': return { icon: 'packPhoto', sub: 'Carlie Card' };
    case 'neilsCard': return { icon: 'packPhoto', sub: "Neil's Card" };
    default: return { big: '?' };
  }
}
const CORNER = { skip: '\u2298', reverse: '\u21C4', draw2: '+2', targetDraw2: '+2\u2191', draw4: '+4', discardAll: 'ALL', universalDump: 'MW', skipAll: '\u2298\u2298', wildRevDraw4: '+4', wildDraw6: '+6', wildDraw10: '+10', wildRoulette: '\u25CE', colorSwap: '\u21C4', handReset: '\u21BB7', tenAgain: '10', reverseDraw8: '+8', wildDiscardAll: 'ALL', finalBlow: 'FB', brink: '24', garyCard: 'G', carlieCard: '1', neilsCard: 'N', hellNah: '!', aaronCard: '×2', rosaCard: '+10' };
const cornerOf = c => c.kind === 'number' ? String(c.value ?? '') : (CORNER[c.kind] ?? '');

let tristenPhoto = null;
let tristenPhotoReady = false;
const tristenPhotoListeners = new Set();
function loadTristenPhoto() {
  if (tristenPhoto || typeof Image === 'undefined') return;
  try {
    const img = new Image();
    tristenPhoto = img;
    img.decoding = 'async';
    let attempts = 0;
    const start = () => {
      attempts++;
      img.src = '/heapstorm/assets/tristen-face-364086f74d.webp' + (attempts > 1 ? '?retry=' + attempts : '');
    };
    img.onload = () => {
      tristenPhotoReady = true;
      for (const fn of [...tristenPhotoListeners]) { try { fn(); } catch (_) {} }
      tristenPhotoListeners.clear();
    };
    img.onerror = () => { if (attempts < 3) setTimeout(start, 1000 * attempts); };
    start();
  } catch (_) { /* Keep the card frame if the image cannot load. */ }
}
let aaronPhoto = null;
let aaronPhotoReady = false;
const aaronPhotoListeners = new Set();

// Expansion photo cards (Gary, Carlie, Neil). Neil's art is swappable via window.HS_NEILS_CARD_ART.
const packPhotos = {};
const packPhotoListeners = new Set();
function packPhotoSrc(kind) {
  if (kind === 'garyCard') return '/heapstorm/assets/gary-card.webp';
  if (kind === 'carlieCard') return '/heapstorm/assets/carlie-card.webp';
  if (kind === 'neilsCard') return (typeof window !== 'undefined' && window.HS_NEILS_CARD_ART) || '/heapstorm/assets/neil-card.webp';
  return '';
}
function loadPackPhoto(kind) {
  if (packPhotos[kind] || typeof Image === 'undefined') return;
  const img = new Image();
  packPhotos[kind] = { img, ready: false };
  img.onload = () => { packPhotos[kind].ready = true; for (const fn of [...packPhotoListeners]) { try { fn(); } catch (_) {} } /* keep listeners so later photo cards still redraw */ };
  img.src = packPhotoSrc(kind);
}
function packPhotoReady(kind) { return !!(packPhotos[kind] && packPhotos[kind].ready); }
function loadAaronPhoto() {
  if (aaronPhoto || typeof Image === 'undefined') return;
  try {
    const img = new Image();
    aaronPhoto = img;
    img.decoding = 'async';
    let attempts = 0;
    const start = () => {
      attempts++;
      img.src = '/heapstorm/assets/aaron-card-7b1080cf9e.webp' + (attempts > 1 ? '?retry=' + attempts : '');
    };
    img.onload = () => {
      aaronPhotoReady = true;
      for (const fn of [...aaronPhotoListeners]) { try { fn(); } catch (_) {} }
      aaronPhotoListeners.clear();
    };
    img.onerror = () => { if (attempts < 3) setTimeout(start, 1000 * attempts); };
    start();
  } catch (_) { /* Keep the card frame if the image cannot load. */ }
}
let rosaPhoto = null;
let rosaPhotoReady = false;
const rosaPhotoListeners = new Set();
function loadRosaPhoto() {
  if (rosaPhoto || typeof Image === 'undefined') return;
  try {
    const img = new Image();
    rosaPhoto = img;
    img.decoding = 'async';
    let attempts = 0;
    const start = () => {
      attempts++;
      img.src = '/heapstorm/assets/rosa-card-b4598e6615.webp' + (attempts > 1 ? '?retry=' + attempts : '');
    };
    img.onload = () => {
      rosaPhotoReady = true;
      for (const fn of [...rosaPhotoListeners]) { try { fn(); } catch (_) {} }
      rosaPhotoListeners.clear();
    };
    img.onerror = () => { if (attempts < 3) setTimeout(start, 1000 * attempts); };
    start();
  } catch (_) { /* Keep the card frame if the image cannot load. */ }
}
function drawIcon(ctx, kind, color, card) {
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
  } else if (kind === 'rosaCard') {
    loadRosaPhoto();
    ctx.beginPath(); ctx.arc(50, 60, 32, 0, Math.PI * 2); ctx.fillStyle = '#3b2360'; ctx.fill();
    ctx.strokeStyle = '#f5d28a'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(50, 60, 30.3, 0, Math.PI * 2); ctx.fillStyle = '#6c459b'; ctx.fill();
    ctx.strokeStyle = '#ff9bdf'; ctx.lineWidth = .8; ctx.stroke();
    if (rosaPhotoReady) { try { ctx.drawImage(rosaPhoto, 21, 31, 58, 58); } catch (_) {} }
    rr(ctx, 30, 85, 40, 11.5, 5.5); ctx.fillStyle = '#f5d28a'; ctx.fill();
    ctx.strokeStyle = '#3b2360'; ctx.lineWidth = 1; ctx.stroke();
    ctx.font = '900 8.5px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#2b1846'; ctx.fillText('⟲ +10', 50, 93.5);
  } else if (kind === 'aaronCard') {
    loadAaronPhoto();
    rr(ctx, 8, 28, 84, 68, 8); ctx.fillStyle = '#24301d'; ctx.fill();
    ctx.strokeStyle = '#f5d28a'; ctx.lineWidth = 1.4; ctx.stroke();
    rr(ctx, 9.3, 29.3, 81.4, 65.4, 7); ctx.fillStyle = '#465535'; ctx.fill();
    ctx.strokeStyle = '#ff5968'; ctx.lineWidth = .8; ctx.stroke();
    if (aaronPhotoReady) {
      try { ctx.drawImage(aaronPhoto, 10.5, 30, 79, 64.19); } catch (_) {}
    }
  } else if (kind === 'hellNah') {
    loadTristenPhoto();
    rr(ctx, 17, 28, 66, 69, 10); ctx.fillStyle = '#4a0510'; ctx.fill();
    ctx.strokeStyle = '#f5d28a'; ctx.lineWidth = 1.4; ctx.stroke();
    rr(ctx, 18.8, 29.3, 62.4, 66.4, 8.5); ctx.fillStyle = '#b91c32'; ctx.fill();
    ctx.strokeStyle = '#ff5968'; ctx.lineWidth = .8; ctx.stroke();
    if (tristenPhotoReady) {
      try { ctx.drawImage(tristenPhoto, 20, 30, 60, 65); } catch (_) {}
    }
  } else if (kind === 'packPhoto') {
    const pk = (card ? card.kind : '');
    loadPackPhoto(pk);
    rr(ctx, 8, 28, 84, 68, 8); ctx.fillStyle = '#1b1430'; ctx.fill();
    ctx.strokeStyle = '#f5d28a'; ctx.lineWidth = 1.4; ctx.stroke();
    rr(ctx, 9.3, 29.3, 81.4, 65.4, 7); ctx.fillStyle = '#2c2150'; ctx.fill();
    ctx.strokeStyle = '#ff5968'; ctx.lineWidth = .8; ctx.stroke();
    if (packPhotoReady(pk)) {
      ctx.save(); rr(ctx, 10.5, 30, 79, 64.19, 6); ctx.clip();
      try { ctx.drawImage(packPhotos[pk].img, 10.5, 30, 79, 64.19); } catch (_) {}
      ctx.restore();
    }
  } else if (kind === 'finalBlow') {
    ctx.save();
    ctx.translate(50, 70); ctx.rotate(Math.PI); ctx.translate(-50, -70);
    ctx.beginPath(); ctx.moveTo(50, 44); ctx.lineTo(74, 62); ctx.lineTo(64, 62); ctx.lineTo(64, 92); ctx.lineTo(36, 92); ctx.lineTo(36, 62); ctx.lineTo(26, 62); ctx.closePath();
    ctx.fillStyle = '#ffb830'; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(30, 100); ctx.lineTo(70, 100); ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
  } else if (kind === 'targetDraw2') {
    const g = ctx.createLinearGradient(0, 35, 0, 76);
    g.addColorStop(0, color); g.addColorStop(0.56, color);
    ctx.save(); ctx.globalAlpha = 1;
    // convert hex color to rgba for smooth fade-out at bottom of stem
    const hex = String(color).replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16) || 255, gr = parseInt(hex.slice(2, 4), 16) || 255, bl = parseInt(hex.slice(4, 6), 16) || 255;
    g.addColorStop(0.82, 'rgba(' + r + ',' + gr + ',' + bl + ',0.32)');
    g.addColorStop(1, 'rgba(' + r + ',' + gr + ',' + bl + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(50, 35); ctx.lineTo(66, 53); ctx.lineTo(56, 53); ctx.lineTo(56, 76); ctx.lineTo(44, 76); ctx.lineTo(44, 53); ctx.lineTo(34, 53); ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (kind === 'handReset') {
    ctx.strokeStyle = '#7fe9ff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(50, 72, 26, -Math.PI / 2, Math.atan2(-7, -25), false); ctx.stroke();
    ctx.fillStyle = '#7fe9ff'; ctx.beginPath(); ctx.moveTo(22, 52); ctx.lineTo(34, 63); ctx.lineTo(18, 68); ctx.closePath(); ctx.fill();
    // COD-409: 2D Storm Reset also has the gold lower arc (bundle Zx handReset)
    ctx.save(); ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 5; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(50, 72, 26, Math.PI / 2, Math.PI * 0.91, false); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = '900 28px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('7', 50, 80.4);
  }
  ctx.restore();
}


// COD-409 (Gary): Color Swap shows the Heapstorm storm emblem in 2D (bundle component Qf); draw the same emblem here.
const EMBLEM_GRADS = { grad0: ['#ff6f60', '#e53935', '#b71c1c'], grad1: ['#64b5f6', '#1e88e5', '#0d47a1'], grad2: ['#66bb6a', '#2e9e4f', '#1b5e20'], grad3: ['#ffd54f', '#f4b400', '#c49000'] };
const EMBLEM_PATHS = [{ d: 'M 68.3,-18.3 L 70.2,-15.0 L 72.0,-11.5 L 73.6,-7.9 L 75.1,-4.2 L 76.3,-0.3 L 77.3,3.6 L 78.1,7.7 L 78.7,11.9 L 79.0,16.1 L 79.0,20.4 L 78.8,24.8 L 78.2,29.1 L 77.5,33.4 L 76.4,37.8 L 75.1,42.0 L 73.5,46.3 L 71.6,50.4 L 69.5,54.5 L 67.1,58.4 L 64.5,62.3 L 61.6,65.9 L 58.5,69.5 L 55.2,72.8 L 51.6,76.0 L 47.9,79.0 L 44.0,81.7 L 39.9,84.3 L 35.7,86.6 L 31.3,88.7 L 26.8,90.5 L 22.2,92.2 L 17.5,93.5 L 12.7,94.6 L 7.9,95.5 L 2.9,96.1 L -2.0,96.4 L -7.0,96.5 L -12.0,96.3 L -17.0,95.9 L -21.6,93.5 L -21.6,93.5 L -16.2,91.6 L -11.3,91.0 L -6.5,90.2 L -1.9,89.1 L 2.7,87.9 L 7.1,86.4 L 11.4,84.6 L 15.5,82.7 L 19.4,80.7 L 23.2,78.4 L 26.8,76.0 L 30.3,73.5 L 33.6,70.8 L 36.7,68.1 L 39.6,65.2 L 42.3,62.2 L 44.9,59.2 L 47.3,56.1 L 49.5,53.0 L 51.5,49.7 L 53.4,46.5 L 55.1,43.2 L 56.7,39.9 L 58.1,36.6 L 59.4,33.3 L 60.5,29.9 L 61.5,26.6 L 62.4,23.2 L 63.1,19.8 L 63.7,16.5 L 64.2,13.1 L 64.5,9.8 L 64.7,6.4 L 64.8,3.1 L 64.8,-0.3 L 64.7,-3.6 L 64.4,-6.9 L 64.0,-10.3 L 63.6,-13.6 L 63.0,-16.9 Z', g: 'grad0', sw: 2.5 },{ d: 'M 26.5,9.7 L 26.8,11.5 L 27.1,13.5 L 27.2,15.5 L 27.1,17.6 L 26.9,19.8 L 26.6,21.9 L 26.0,24.1 L 25.3,26.2 L 24.4,28.4 L 23.4,30.5 L 22.1,32.5 L 20.7,34.5 L 19.2,36.4 L 17.4,38.2 L 15.5,39.9 L 13.5,41.5 L 11.3,42.9 L 9.0,44.2 L 6.6,45.4 L 4.1,46.3 L 1.4,47.2 L -1.3,47.8 L -4.0,48.3 L -6.8,48.6 L -9.7,48.7 L -12.6,48.6 L -15.5,48.3 L -18.4,47.9 L -21.3,47.2 L -24.1,46.4 L -27.0,45.4 L -29.8,44.2 L -32.5,42.8 L -35.2,41.3 L -37.9,39.5 L -40.4,37.7 L -42.8,35.6 L -45.2,33.4 L -47.4,31.1 L -48.5,28.0 L -48.5,28.0 L -44.8,29.4 L -42.1,31.1 L -39.3,32.7 L -36.5,34.0 L -33.7,35.2 L -30.9,36.1 L -28.0,36.9 L -25.2,37.4 L -22.5,37.8 L -19.8,38.0 L -17.1,38.0 L -14.5,37.9 L -12.0,37.6 L -9.6,37.2 L -7.3,36.6 L -5.1,35.9 L -2.9,35.2 L -0.9,34.3 L 1.0,33.4 L 2.8,32.4 L 4.5,31.3 L 6.1,30.2 L 7.7,29.1 L 9.1,27.9 L 10.4,26.7 L 11.6,25.4 L 12.7,24.2 L 13.8,23.0 L 14.8,21.7 L 15.7,20.4 L 16.5,19.2 L 17.3,17.9 L 18.1,16.7 L 18.8,15.5 L 19.4,14.2 L 20.0,13.0 L 20.6,11.8 L 21.2,10.6 L 21.7,9.3 L 22.3,8.1 Z', g: 'grad0', sw: 2.2 },{ d: 'M 18.3,68.3 L 15.0,70.2 L 11.5,72.0 L 7.9,73.6 L 4.2,75.1 L 0.3,76.3 L -3.6,77.3 L -7.7,78.1 L -11.9,78.7 L -16.1,79.0 L -20.4,79.0 L -24.8,78.8 L -29.1,78.2 L -33.4,77.5 L -37.8,76.4 L -42.0,75.1 L -46.3,73.5 L -50.4,71.6 L -54.5,69.5 L -58.4,67.1 L -62.3,64.5 L -65.9,61.6 L -69.5,58.5 L -72.8,55.2 L -76.0,51.6 L -79.0,47.9 L -81.7,44.0 L -84.3,39.9 L -86.6,35.7 L -88.7,31.3 L -90.5,26.8 L -92.2,22.2 L -93.5,17.5 L -94.6,12.7 L -95.5,7.9 L -96.1,2.9 L -96.4,-2.0 L -96.5,-7.0 L -96.3,-12.0 L -95.9,-17.0 L -93.5,-21.6 L -93.5,-21.6 L -91.6,-16.2 L -91.0,-11.3 L -90.2,-6.5 L -89.1,-1.9 L -87.9,2.7 L -86.4,7.1 L -84.6,11.4 L -82.7,15.5 L -80.7,19.4 L -78.4,23.2 L -76.0,26.8 L -73.5,30.3 L -70.8,33.6 L -68.1,36.7 L -65.2,39.6 L -62.2,42.3 L -59.2,44.9 L -56.1,47.3 L -53.0,49.5 L -49.7,51.5 L -46.5,53.4 L -43.2,55.1 L -39.9,56.7 L -36.6,58.1 L -33.3,59.4 L -29.9,60.5 L -26.6,61.5 L -23.2,62.4 L -19.8,63.1 L -16.5,63.7 L -13.1,64.2 L -9.8,64.5 L -6.4,64.7 L -3.1,64.8 L 0.3,64.8 L 3.6,64.7 L 6.9,64.4 L 10.3,64.0 L 13.6,63.6 L 16.9,63.0 Z', g: 'grad1', sw: 2.5 },{ d: 'M -9.7,26.5 L -11.5,26.8 L -13.5,27.1 L -15.5,27.2 L -17.6,27.1 L -19.8,26.9 L -21.9,26.6 L -24.1,26.0 L -26.2,25.3 L -28.4,24.4 L -30.5,23.4 L -32.5,22.1 L -34.5,20.7 L -36.4,19.2 L -38.2,17.4 L -39.9,15.5 L -41.5,13.5 L -42.9,11.3 L -44.2,9.0 L -45.4,6.6 L -46.3,4.1 L -47.2,1.4 L -47.8,-1.3 L -48.3,-4.0 L -48.6,-6.8 L -48.7,-9.7 L -48.6,-12.6 L -48.3,-15.5 L -47.9,-18.4 L -47.2,-21.3 L -46.4,-24.1 L -45.4,-27.0 L -44.2,-29.8 L -42.8,-32.5 L -41.3,-35.2 L -39.5,-37.9 L -37.7,-40.4 L -35.6,-42.8 L -33.4,-45.2 L -31.1,-47.4 L -28.0,-48.5 L -28.0,-48.5 L -29.4,-44.8 L -31.1,-42.1 L -32.7,-39.3 L -34.0,-36.5 L -35.2,-33.7 L -36.1,-30.9 L -36.9,-28.0 L -37.4,-25.2 L -37.8,-22.5 L -38.0,-19.8 L -38.0,-17.1 L -37.9,-14.5 L -37.6,-12.0 L -37.2,-9.6 L -36.6,-7.3 L -35.9,-5.1 L -35.2,-2.9 L -34.3,-0.9 L -33.4,1.0 L -32.4,2.8 L -31.3,4.5 L -30.2,6.1 L -29.1,7.7 L -27.9,9.1 L -26.7,10.4 L -25.4,11.6 L -24.2,12.7 L -23.0,13.8 L -21.7,14.8 L -20.4,15.7 L -19.2,16.5 L -17.9,17.3 L -16.7,18.1 L -15.5,18.8 L -14.2,19.4 L -13.0,20.0 L -11.8,20.6 L -10.6,21.2 L -9.3,21.7 L -8.1,22.3 Z', g: 'grad1', sw: 2.2 },{ d: 'M -68.3,18.3 L -70.2,15.0 L -72.0,11.5 L -73.6,7.9 L -75.1,4.2 L -76.3,0.3 L -77.3,-3.6 L -78.1,-7.7 L -78.7,-11.9 L -79.0,-16.1 L -79.0,-20.4 L -78.8,-24.8 L -78.2,-29.1 L -77.5,-33.4 L -76.4,-37.8 L -75.1,-42.0 L -73.5,-46.3 L -71.6,-50.4 L -69.5,-54.5 L -67.1,-58.4 L -64.5,-62.3 L -61.6,-65.9 L -58.5,-69.5 L -55.2,-72.8 L -51.6,-76.0 L -47.9,-79.0 L -44.0,-81.7 L -39.9,-84.3 L -35.7,-86.6 L -31.3,-88.7 L -26.8,-90.5 L -22.2,-92.2 L -17.5,-93.5 L -12.7,-94.6 L -7.9,-95.5 L -2.9,-96.1 L 2.0,-96.4 L 7.0,-96.5 L 12.0,-96.3 L 17.0,-95.9 L 21.6,-93.5 L 21.6,-93.5 L 16.2,-91.6 L 11.3,-91.0 L 6.5,-90.2 L 1.9,-89.1 L -2.7,-87.9 L -7.1,-86.4 L -11.4,-84.6 L -15.5,-82.7 L -19.4,-80.7 L -23.2,-78.4 L -26.8,-76.0 L -30.3,-73.5 L -33.6,-70.8 L -36.7,-68.1 L -39.6,-65.2 L -42.3,-62.2 L -44.9,-59.2 L -47.3,-56.1 L -49.5,-53.0 L -51.5,-49.7 L -53.4,-46.5 L -55.1,-43.2 L -56.7,-39.9 L -58.1,-36.6 L -59.4,-33.3 L -60.5,-29.9 L -61.5,-26.6 L -62.4,-23.2 L -63.1,-19.8 L -63.7,-16.5 L -64.2,-13.1 L -64.5,-9.8 L -64.7,-6.4 L -64.8,-3.1 L -64.8,0.3 L -64.7,3.6 L -64.4,6.9 L -64.0,10.3 L -63.6,13.6 L -63.0,16.9 Z', g: 'grad2', sw: 2.5 },{ d: 'M -26.5,-9.7 L -26.8,-11.5 L -27.1,-13.5 L -27.2,-15.5 L -27.1,-17.6 L -26.9,-19.8 L -26.6,-21.9 L -26.0,-24.1 L -25.3,-26.2 L -24.4,-28.4 L -23.4,-30.5 L -22.1,-32.5 L -20.7,-34.5 L -19.2,-36.4 L -17.4,-38.2 L -15.5,-39.9 L -13.5,-41.5 L -11.3,-42.9 L -9.0,-44.2 L -6.6,-45.4 L -4.1,-46.3 L -1.4,-47.2 L 1.3,-47.8 L 4.0,-48.3 L 6.8,-48.6 L 9.7,-48.7 L 12.6,-48.6 L 15.5,-48.3 L 18.4,-47.9 L 21.3,-47.2 L 24.1,-46.4 L 27.0,-45.4 L 29.8,-44.2 L 32.5,-42.8 L 35.2,-41.3 L 37.9,-39.5 L 40.4,-37.7 L 42.8,-35.6 L 45.2,-33.4 L 47.4,-31.1 L 48.5,-28.0 L 48.5,-28.0 L 44.8,-29.4 L 42.1,-31.1 L 39.3,-32.7 L 36.5,-34.0 L 33.7,-35.2 L 30.9,-36.1 L 28.0,-36.9 L 25.2,-37.4 L 22.5,-37.8 L 19.8,-38.0 L 17.1,-38.0 L 14.5,-37.9 L 12.0,-37.6 L 9.6,-37.2 L 7.3,-36.6 L 5.1,-35.9 L 2.9,-35.2 L 0.9,-34.3 L -1.0,-33.4 L -2.8,-32.4 L -4.5,-31.3 L -6.1,-30.2 L -7.7,-29.1 L -9.1,-27.9 L -10.4,-26.7 L -11.6,-25.4 L -12.7,-24.2 L -13.8,-23.0 L -14.8,-21.7 L -15.7,-20.4 L -16.5,-19.2 L -17.3,-17.9 L -18.1,-16.7 L -18.8,-15.5 L -19.4,-14.2 L -20.0,-13.0 L -20.6,-11.8 L -21.2,-10.6 L -21.7,-9.3 L -22.3,-8.1 Z', g: 'grad2', sw: 2.2 },{ d: 'M -18.3,-68.3 L -15.0,-70.2 L -11.5,-72.0 L -7.9,-73.6 L -4.2,-75.1 L -0.3,-76.3 L 3.6,-77.3 L 7.7,-78.1 L 11.9,-78.7 L 16.1,-79.0 L 20.4,-79.0 L 24.8,-78.8 L 29.1,-78.2 L 33.4,-77.5 L 37.8,-76.4 L 42.0,-75.1 L 46.3,-73.5 L 50.4,-71.6 L 54.5,-69.5 L 58.4,-67.1 L 62.3,-64.5 L 65.9,-61.6 L 69.5,-58.5 L 72.8,-55.2 L 76.0,-51.6 L 79.0,-47.9 L 81.7,-44.0 L 84.3,-39.9 L 86.6,-35.7 L 88.7,-31.3 L 90.5,-26.8 L 92.2,-22.2 L 93.5,-17.5 L 94.6,-12.7 L 95.5,-7.9 L 96.1,-2.9 L 96.4,2.0 L 96.5,7.0 L 96.3,12.0 L 95.9,17.0 L 93.5,21.6 L 93.5,21.6 L 91.6,16.2 L 91.0,11.3 L 90.2,6.5 L 89.1,1.9 L 87.9,-2.7 L 86.4,-7.1 L 84.6,-11.4 L 82.7,-15.5 L 80.7,-19.4 L 78.4,-23.2 L 76.0,-26.8 L 73.5,-30.3 L 70.8,-33.6 L 68.1,-36.7 L 65.2,-39.6 L 62.2,-42.3 L 59.2,-44.9 L 56.1,-47.3 L 53.0,-49.5 L 49.7,-51.5 L 46.5,-53.4 L 43.2,-55.1 L 39.9,-56.7 L 36.6,-58.1 L 33.3,-59.4 L 29.9,-60.5 L 26.6,-61.5 L 23.2,-62.4 L 19.8,-63.1 L 16.5,-63.7 L 13.1,-64.2 L 9.8,-64.5 L 6.4,-64.7 L 3.1,-64.8 L -0.3,-64.8 L -3.6,-64.7 L -6.9,-64.4 L -10.3,-64.0 L -13.6,-63.6 L -16.9,-63.0 Z', g: 'grad3', sw: 2.5 },{ d: 'M 9.7,-26.5 L 11.5,-26.8 L 13.5,-27.1 L 15.5,-27.2 L 17.6,-27.1 L 19.8,-26.9 L 21.9,-26.6 L 24.1,-26.0 L 26.2,-25.3 L 28.4,-24.4 L 30.5,-23.4 L 32.5,-22.1 L 34.5,-20.7 L 36.4,-19.2 L 38.2,-17.4 L 39.9,-15.5 L 41.5,-13.5 L 42.9,-11.3 L 44.2,-9.0 L 45.4,-6.6 L 46.3,-4.1 L 47.2,-1.4 L 47.8,1.3 L 48.3,4.0 L 48.6,6.8 L 48.7,9.7 L 48.6,12.6 L 48.3,15.5 L 47.9,18.4 L 47.2,21.3 L 46.4,24.1 L 45.4,27.0 L 44.2,29.8 L 42.8,32.5 L 41.3,35.2 L 39.5,37.9 L 37.7,40.4 L 35.6,42.8 L 33.4,45.2 L 31.1,47.4 L 28.0,48.5 L 28.0,48.5 L 29.4,44.8 L 31.1,42.1 L 32.7,39.3 L 34.0,36.5 L 35.2,33.7 L 36.1,30.9 L 36.9,28.0 L 37.4,25.2 L 37.8,22.5 L 38.0,19.8 L 38.0,17.1 L 37.9,14.5 L 37.6,12.0 L 37.2,9.6 L 36.6,7.3 L 35.9,5.1 L 35.2,2.9 L 34.3,0.9 L 33.4,-1.0 L 32.4,-2.8 L 31.3,-4.5 L 30.2,-6.1 L 29.1,-7.7 L 27.9,-9.1 L 26.7,-10.4 L 25.4,-11.6 L 24.2,-12.7 L 23.0,-13.8 L 21.7,-14.8 L 20.4,-15.7 L 19.2,-16.5 L 17.9,-17.3 L 16.7,-18.1 L 15.5,-18.8 L 14.2,-19.4 L 13.0,-20.0 L 11.8,-20.6 L 10.6,-21.2 L 9.3,-21.7 L 8.1,-22.3 Z', g: 'grad3', sw: 2.2 }];
function drawStormEmblem(ctx) {
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.fillStyle = '#0d1324'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#f5ebd6'; ctx.stroke();
  const bg = ctx.createRadialGradient(0, 0, 0, 0, 0, 108); bg.addColorStop(0, '#1f2d56'); bg.addColorStop(1, '#0b1020');
  ctx.beginPath(); ctx.arc(0, 0, 108, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill();
  for (const p of EMBLEM_PATHS) {
    const path = new Path2D(p.d);
    const nums = p.d.match(/-?\d+\.?\d*/g).map(Number);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i + 1 < nums.length; i += 2) { minX = Math.min(minX, nums[i]); maxX = Math.max(maxX, nums[i]); minY = Math.min(minY, nums[i + 1]); maxY = Math.max(maxY, nums[i + 1]); }
    // SVG linearGradient default gradientUnits=objectBoundingBox, (0%,0%) -> (100%,100%)
    const g = ctx.createLinearGradient(minX, minY, maxX, maxY); const c = EMBLEM_GRADS[p.g];
    g.addColorStop(0, c[0]); g.addColorStop(0.55, c[1]); g.addColorStop(1, c[2]);
    ctx.fillStyle = g; ctx.fill(path); ctx.lineWidth = p.sw; ctx.strokeStyle = '#0b1020'; ctx.stroke(path);
  }
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fillStyle = '#0d1324'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#f5ebd6'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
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
    else if (card.kind === 'targetDraw2') { /* positioned directly above +2 */ }else if (card.kind === 'hellNah' || card.kind === 'aaronCard' || card.kind === 'rosaCard' || card.kind === 'garyCard' || card.kind === 'carlieCard' || card.kind === 'neilsCard') { /* portrait uses card coordinates */ }
    else if (f.big) ctx.translate(0, -14);
    else { ctx.translate(50, 70); ctx.scale(0.8, 0.8); ctx.translate(-50, -72); }
    drawIcon(ctx, f.icon, pal ? pal.fill : '#ffffff', card); ctx.restore();
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  if (f.big) { const L = f.big.length; const size = card.kind === 'targetDraw2' ? 30 : f.icon ? 26 : L >= 3 ? 30 : L === 2 ? 36 : 48; ctx.font = '900 ' + size + 'px system-ui, sans-serif'; ctx.fillStyle = pal ? pal.ink : '#fff'; ctx.fillText(f.big, 50, card.kind === 'targetDraw2' ? 105 : f.icon ? 108 : 90); }
  if (f.sub && !(f.big && f.icon)) {
    if (card.kind === 'hellNah' || card.kind === 'aaronCard' || card.kind === 'rosaCard' || card.kind === 'garyCard' || card.kind === 'carlieCard' || card.kind === 'neilsCard') {
      rr(ctx, 10, 98, 80, 15, 4); ctx.fillStyle = '#35101e'; ctx.fill(); ctx.strokeStyle = '#f5d28a'; ctx.lineWidth = .8; ctx.stroke();
      ctx.font = '800 9.5px system-ui, sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(f.sub, 50, 108.8, 74);
    } else { ctx.font = '800 9px system-ui, sans-serif'; ctx.fillStyle = pal ? pal.ink : '#fff'; ctx.fillText(f.sub, 50, card.kind === 'universalDump' ? 114 : f.big ? 60 : 107); }
  }
  if (f.swap) {
    // COD-409: same logo as the 2D Color Swap card: storm emblem at translate(50 68) scale(0.31) + stroked COLOR SWAP label
    ctx.save(); ctx.translate(50, 68); ctx.scale(0.31, 0.31); drawStormEmblem(ctx); ctx.restore();
    ctx.font = '900 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#0b0e18'; ctx.lineJoin = 'round'; ctx.strokeText('COLOR SWAP', 50, 118);
    ctx.fillStyle = '#ffffff'; ctx.fillText('COLOR SWAP', 50, 118);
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
    ctx.font = '900 16px system-ui, sans-serif';
    if (card.kind === 'rosaCard') {
      ctx.font = '900 10px system-ui, sans-serif'; ctx.fillText('⟲+10', 12, 22);
    } else if (card.kind === 'aaronCard') {
      ctx.font = '900 12px system-ui, sans-serif'; ctx.fillText('×2', 12, 24);
    } else if (card.kind === 'hellNah') {
      ctx.save(); rr(ctx, 11.5, 11, 13, 14, 3); ctx.fillStyle = '#35101e'; ctx.fill();
      ctx.strokeStyle = '#f5d28a'; ctx.lineWidth = .8; ctx.stroke();
      if (tristenPhotoReady) { try { ctx.drawImage(tristenPhoto, 12.5, 12, 11, 11.92); } catch (_) {} }
      ctx.restore();
    } else ctx.fillText(cornerOf(card), 12, 24);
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
import { createStormWraiths } from './storm-wraiths.js?v=20261224s431d'; // COD-414
import { poseSeat as companionPoseSeat } from './companion-preview.js?v=20261224s432'; // COD-419 companion preview + character moves

export function normalizeState(s = {}) {
  const players = Array.isArray(s.players) ? s.players : [];
  return {
    theme: s.theme || 'slate',
    youId: s.youId ?? null,
    players: players.map((p, i) => ({ id: p.id ?? String(i), name: p.name ?? 'Player', handCount: p.handCount ?? 0, isTurn: !!p.isTurn, out: !!p.out, bot: !!p.bot, characterId: p.characterId || null, wedgeId: p.wedgeId || null, sleeveId: typeof p.sleeveId === 'string' && p.sleeveId ? p.sleeveId : null, sleeveArt: typeof p.sleeveArt === 'string' && p.sleeveArt ? p.sleeveArt : null, score: p.score ?? 0, calledLast: !!p.calledLast })),
    hand: (s.hand || []).map(c => ({ ...c, playable: c.playable !== false })),
    top: s.top || null,
    trail: s.trail || [],
    drawCount: s.drawCount ?? 0,
    activeColor: s.activeColor || null,
    pendingDraw: s.pendingDraw ?? 0,
    canDraw: s.canDraw !== false,
    direction: s.direction ?? 1,
    emotes: s.emotes || [],
    sleeveId: s.sleeveId || 'classic',
    deckSleeve: s.deckSleeve && typeof s.deckSleeve === 'object' ? { sleeveId: s.deckSleeve.sleeveId || 'classic', sleeveArt: s.deckSleeve.sleeveArt || null, pack: !!s.deckSleeve.pack } : null,
  };
}

// ---------- main ----------
export function createHeapstorm3D(opts) {
  const container = opts.container;
  const assetBase = opts.assetBase ?? '/heapstorm/';
  const threeBase = (opts.threeBase ?? (assetBase + 'vendor/three/')).replace(/\/?$/, '/');
  let THREE, GLTFLoader, DRACOLoader, SkeletonUtils;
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
    ({ DRACOLoader } = await import(/* @vite-ignore */ threeBase + 'addons/loaders/DRACOLoader.js'));
    SkeletonUtils = await import(/* @vite-ignore */ threeBase + 'addons/utils/SkeletonUtils.js');
    if (disposed) return;
    build();
  })();

  function on(el, ev, fn, o) { el.addEventListener(ev, fn, o); listeners.push(() => el.removeEventListener(ev, fn, o)); }

  // COD-403: shared GPU resources. Card geometry + edge material are shared by every card mesh; card face/back
  // textures are cached by key. Transient meshes are disposed through releaseGroup() instead of leaking.
  let CARD_GEO = null, CARD_SIDE_MAT = null, GLOW_GEO = null, GLOW_MAT = null;
  const seatFanCache = new Map(); // handCount -> array of fan card meshes (shared templates are cloned per seat)
  function releaseObject(root) {
    root.traverse(o => {
      if (!o.isMesh && !o.isSprite) return;
      if (o.geometry && o.geometry !== CARD_GEO && o.geometry !== GLOW_GEO) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for (const m of new Set(mats)) if (m && m !== CARD_SIDE_MAT && m !== GLOW_MAT && !isSleeveMat(m)) m.dispose(); // textures + COD-406 sleeve materials are cached/shared: never disposed here
    });
  }
  function releaseGroup(g) { if (!g) return; for (const c of [...g.children]) { releaseObject(c); g.remove(c); } }
  function releaseSeatModel(seat) {
    if (!seat.modelHolder) return;
    for (const c of [...seat.modelHolder.children]) {
      c.traverse(o => { if (o.isMesh && o.material) { for (const m of (Array.isArray(o.material) ? o.material : [o.material])) m.dispose(); } }); // geometry + textures belong to the cached GLTF
      seat.modelHolder.remove(c);
    }
    if (seat.mixer) { try { seat.mixer.stopAllAction(); seat.mixer.uncacheRoot(seat.mixer.getRoot()); } catch {} }
  }

  const IS_MOBILE = (() => { try { return (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 1024) || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); } catch { return false; } })();
  function build() {
    canvas = document.createElement('canvas');
    canvas.className = 'hs3d-canvas';
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'none' });
    overlay = document.createElement('div');
    overlay.className = 'hs3d-overlay';
    Object.assign(overlay.style, { position: 'absolute', inset: '0', pointerEvents: 'none', overflow: 'hidden', fontFamily: 'system-ui, sans-serif' });
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(canvas); container.appendChild(overlay);
    installContextRecovery(canvas);
    canvas.__hs3dDebug = () => api.debug();

    // COD-403: lean mobile GPU budget (Gary: white flash / dead [x_x] canvas on Chrome Android = GPU process killed)
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !IS_MOBILE, alpha: false, powerPreference: IS_MOBILE ? 'default' : 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b0e18');
    scene.fog = new THREE.Fog('#0b0e18', 9, 18);
    camera = new THREE.PerspectiveCamera(55, 1, 0.15, 60);

    // warm room lighting
    scene.add(new THREE.HemisphereLight('#ffe9cf', '#2a1d16', 1.35));
    const key = new THREE.DirectionalLight('#fff1dc', 1.9); key.position.set(-1.8, 4.2, 2.6); key.castShadow = true;
    key.shadow.mapSize.set(IS_MOBILE ? 512 : 1024, IS_MOBILE ? 512 : 1024); key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4; key.shadow.bias = -0.0008;
    scene.add(key);
    const rim = new THREE.DirectionalLight('#9fc4ff', 0.55); rim.position.set(2.5, 2.5, -3.5); scene.add(rim);
    const lamp = new THREE.PointLight('#ffd9a0', 6, 9, 1.6); lamp.position.set(0, 2.6, -0.2); scene.add(lamp);

    buildRoom();
    buildTable();
    buildPiles();
    buildRimFx(); buildDirFx();
    buildBuzzers(); // COD-411
    // COD-414: Call Storm horror wraiths (own module). Preloads lazily in the background.
    stormWraiths = createStormWraiths({ THREE, scene, camera, renderer, assetBase, SkeletonUtils, getLoader: () => {
      if (!loaders.gltf) { loaders.draco = new DRACOLoader().setDecoderPath(threeBase + 'addons/libs/draco/').setWorkerLimit(2); loaders.gltf = new GLTFLoader().setDRACOLoader(loaders.draco); }
      return loaders.gltf;
    } });
    handGroup = new THREE.Group(); camera.add(handGroup); scene.add(camera);

    tmpV = new THREE.Vector3(); raycaster.rc = new THREE.Raycaster(); raycaster.ndc = new THREE.Vector2();
    on(canvas, 'pointermove', onPointerMove);
    on(canvas, 'pointerdown', onPointerDown);
    on(canvas, 'pointerleave', () => { setHover(null); buzz.hover = false; });
    // COD-409: right-click a 3D hand card -> open the same React card info panel (.inspector) as right-clicking the 2D card
    on(canvas, 'contextmenu', (ev) => {
      if (!visible) return;
      const h = pick(ev);
      if (!h || h.type !== 'card') return;
      ev.preventDefault();
      // COD-409: the browser fires contextmenu BEFORE the right button is released; the React .inspector
      // closes on pointerup, so opening it now would let that same right-click's release close it again
      // (right-click info looked broken/flaky). Open it right after the button is released instead.
      const id = h.mesh.userData.cardId;
      let done = false;
      const open = () => { if (done) return; done = true; window.removeEventListener('pointerup', up, true); clearTimeout(tm); setTimeout(() => opts.onInspectCard && opts.onInspectCard(id), 0); };
      const up = (e) => { if (e.pointerType !== 'mouse' || e.button === 2) open(); };
      const tm = setTimeout(open, 1500);
      window.addEventListener('pointerup', up, true);
    });
    on(window, 'resize', resize);
    resize();
    applyTheme(state.cur.theme);
    rebuildSeats(); rebuildHand();
    if (visible) start();
  }

  let handGroup;
  let stormWraiths = null; // COD-414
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
    if (!faceTexCache.has(k)) {
      const tex = cardTexture(ctx => drawCardFace(ctx, card));
      faceTexCache.set(k, tex);
      if (card.kind === 'hellNah' && !tristenPhotoReady) {
        tristenPhotoListeners.add(() => {
          if (disposed) return;
          const ctx = tex.image.getContext('2d');
          ctx.clearRect(0, 0, tex.image.width, tex.image.height);
          drawCardFace(ctx, card);
          tex.needsUpdate = true;
        });
      }
      if (card.kind === 'aaronCard' && !aaronPhotoReady) {
        aaronPhotoListeners.add(() => {
          if (disposed) return;
          const ctx = tex.image.getContext('2d');
          ctx.clearRect(0, 0, tex.image.width, tex.image.height);
          drawCardFace(ctx, card);
          tex.needsUpdate = true;
        });
      }
      if ((card.kind === 'garyCard' || card.kind === 'carlieCard' || card.kind === 'neilsCard') && !packPhotoReady(card.kind)) {
        packPhotoListeners.add(() => {
          if (disposed) return;
          const ctx = tex.image.getContext('2d');
          ctx.clearRect(0, 0, tex.image.width, tex.image.height);
          drawCardFace(ctx, card);
          tex.needsUpdate = true;
        });
      }
      if (card.kind === 'rosaCard' && !rosaPhotoReady) {
        rosaPhotoListeners.add(() => {
          if (disposed) return;
          const ctx = tex.image.getContext('2d');
          ctx.clearRect(0, 0, tex.image.width, tex.image.height);
          drawCardFace(ctx, card);
          tex.needsUpdate = true;
        });
      }
    }
    return faceTexCache.get(k);
  }
  let backTex = null; let haloTex = null;
  function makeHaloTexture() { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); const g = c.createRadialGradient(128,128,10,128,128,126); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.35,'rgba(255,220,90,.75)'); g.addColorStop(0.7,'rgba(255,170,30,.25)'); g.addColorStop(1,'rgba(255,150,0,0)'); c.fillStyle = g; c.fillRect(0,0,256,256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
  function backTexture() { if (!backTex) backTex = cardTexture(ctx => drawCardBack(ctx)); return backTex; }

  // ---------- COD-406: per-seat card sleeves on the 3D opponent hand fans ----------
  // One cached CanvasTexture + material per unique sleeveId (256x384, same as the card textures). The art is the
  // seat's own 2D sleeve SVG (snapshotted by the bridge), so native SVG sleeves, Quaternius image sleeves, the
  // classic storm back and Skins Pack sleeves all look exactly like they do in 2D. Images referenced by the SVG
  // are inlined as data URLs because an SVG loaded through <img> cannot fetch external resources.
  const SLEEVE_W = 256, SLEEVE_H = 384;
  const sleeveCache = new Map(); // key -> { key, id, tex, mat, canvas, sig, gen, ready }
  const sleeveImgData = new Map(); // absolute url -> Promise<dataURL|null>
  function sleeveImageData(url) {
    if (!sleeveImgData.has(url)) sleeveImgData.set(url, fetch(url).then(r => r.ok ? r.blob() : null).then(b => b && new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(b); })).catch(() => null));
    return sleeveImgData.get(url);
  }
  const SVG_NS = 'http://www.w3.org/2000/svg';
  async function standaloneSleeveSvg(art) {
    const doc = new DOMParser().parseFromString(art, 'image/svg+xml');
    const svg = doc.documentElement;
    if (!svg || svg.nodeName !== 'svg' || doc.querySelector('parsererror')) return null;
    svg.setAttribute('xmlns', SVG_NS);
    svg.setAttribute('width', String(SLEEVE_W)); svg.setAttribute('height', String(SLEEVE_H));
    if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', '0 0 100 150');
    // pull in any paint servers / clip paths defined elsewhere in the document (e.g. shared <defs> holders)
    const refs = new Set();
    for (const m of art.matchAll(/url\(\s*["']?#([^"')\s]+)["']?\s*\)/g)) refs.add(m[1]);
    for (const id of refs) {
      let present = false; svg.querySelectorAll('[id]').forEach(n => { if (n.id === id) present = true; });
      if (present) continue;
      const ext = document.getElementById(id);
      if (!ext) continue;
      let defs = svg.querySelector('defs');
      if (!defs) { defs = doc.createElementNS(SVG_NS, 'defs'); svg.insertBefore(defs, svg.firstChild); }
      defs.appendChild(doc.importNode(ext, true));
    }
    const imgs = [...svg.querySelectorAll('image')];
    await Promise.all(imgs.map(async im => {
      const h = im.getAttribute('href') || im.getAttribute('xlink:href');
      if (!h || /^data:/.test(h)) return;
      const d = await sleeveImageData(new URL(h, location.href).href);
      if (d) { im.setAttribute('href', d); im.removeAttribute('xlink:href'); }
    }));
    return new XMLSerializer().serializeToString(svg);
  }
  function svgToImage(text) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('sleeve svg decode failed')); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text); });
  }
  // Skins Pack sleeves (animal prints + Chasing RGB) are not in the 2D seat markup of other players; paint them from the pack textures.
  const PACK_FRAMES = { cheetah: '#f2c144', 'cheetah-pink': '#ffd1ec', 'cheetah-charcoal': '#9aa0ad', leopard: '#e0b766', tiger: '#ffb347', zebra: '#f1f1f1', cowhide: '#d9b48a', giraffe: '#f0c46a' };
  function packSleeveTex(id) {
    const m = /^sleeve-(cheetah|leopard|tiger|zebra|cowhide|giraffe)(?:-(pink|charcoal))?$/.exec(id || '');
    if (m) return { tex: m[1] + (m[2] ? '-' + m[2] : ''), frame: PACK_FRAMES[m[1] + (m[2] ? '-' + m[2] : '')] || '#f2c144' };
    return id === 'sleeve-chasing-rgb' ? { tex: null, frame: null, rgb: true } : null;
  }
  function loadImageEl(url) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; }); }
  async function paintPackSleeve(entry, spec) {
    const cv = entry.canvas, ctx = cv.getContext('2d'); const k = SLEEVE_W / 100;
    ctx.save(); ctx.scale(k, k);
    rr(ctx, 1.5, 1.5, 97, 147, 11); ctx.fillStyle = '#0e1424'; ctx.fill();
    if (spec.rgb) {
      const g = ctx.createLinearGradient(0, 0, 100, 150); [['#ff2d55', 0], ['#ffe600', .2], ['#34c759', .4], ['#00d4ff', .6], ['#5856d6', .8], ['#ff2fd0', 1]].forEach(([c, o]) => g.addColorStop(o, c));
      ctx.lineWidth = 3; ctx.strokeStyle = g; rr(ctx, 1.5, 1.5, 97, 147, 11); ctx.stroke();
      rr(ctx, 5, 5, 90, 140, 8); ctx.fillStyle = '#0d0f16'; ctx.fill();
      ctx.lineWidth = 3; ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ff3df0'; ctx.beginPath(); ctx.arc(50, 75, 30, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#00d4ff'; ctx.beginPath(); ctx.arc(50, 75, 20, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,230,0,.9)'; ctx.beginPath(); ctx.moveTo(52, 52); ctx.lineTo(38, 78); ctx.lineTo(49, 78); ctx.lineTo(46, 98); ctx.lineTo(62, 70); ctx.lineTo(51, 70); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = g; ctx.setLineDash([19.5, 10.5]); rr(ctx, 2.5, 2.5, 95, 145, 10); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.lineWidth = 3; ctx.strokeStyle = spec.frame; rr(ctx, 1.5, 1.5, 97, 147, 11); ctx.stroke();
      const im = await loadImageEl(assetBase.replace(/3d\/$/, '') + 'skins-pack/textures/' + spec.tex + '.webp').catch(() => null);
      if (im) { // single stretch across the card back (objectBoundingBox pattern in 2D), centre-cropped like xMidYMid slice
        ctx.save(); rr(ctx, 5, 5, 90, 140, 8); ctx.clip();
        const bw = 90, bh = 140, sc = Math.max(bw / im.width, bh / im.height), dw = im.width * sc, dh = im.height * sc;
        ctx.drawImage(im, 5 + (bw - dw) / 2, 5 + (bh - dh) / 2, dw, dh); ctx.restore();
      }
      ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.22)'; rr(ctx, 5, 5, 90, 140, 8); ctx.stroke();
    }
    ctx.restore();
  }
  function sleeveEntry(id, art, pack) {
    id = id || 'classic';
    const key = pack ? 'pack:' + id : id;
    let e = sleeveCache.get(key);
    const sig = art || '';
    if (e && (e.sig === sig || !sig)) return e;
    if (!e) {
      const cv = document.createElement('canvas'); cv.width = SLEEVE_W; cv.height = SLEEVE_H;
      drawCardBack(cv.getContext('2d'), SLEEVE_W, SLEEVE_H); // placeholder until the sleeve art is painted
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      e = { key, id, canvas: cv, tex, mat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }), sig: '', gen: 0, ready: false };
      sleeveCache.set(key, e);
    }
    e.sig = sig;
    const gen = ++e.gen;
    const done = () => { if (disposed || e.gen !== gen || sleeveCache.get(key) !== e) return; e.tex.needsUpdate = true; e.mat.needsUpdate = true; e.ready = true; };
    const spec = pack || /^sleeve-/.test(id) ? packSleeveTex(id) : null;
    if (spec && !art) { paintPackSleeve(e, spec).then(done, () => {}); return e; }
    if (!art) { if (id === 'classic') { const ctx = e.canvas.getContext('2d'); ctx.clearRect(0, 0, SLEEVE_W, SLEEVE_H); drawCardBack(ctx, SLEEVE_W, SLEEVE_H); e.ready = true; e.tex.needsUpdate = true; } return e; }
    standaloneSleeveSvg(art).then(text => text && svgToImage(text)).then(im => {
      if (!im || disposed || e.gen !== gen || sleeveCache.get(key) !== e) return;
      const ctx = e.canvas.getContext('2d'); ctx.clearRect(0, 0, SLEEVE_W, SLEEVE_H);
      ctx.drawImage(im, 0, 0, SLEEVE_W, SLEEVE_H);
      done();
    }).catch(() => {});
    return e;
  }
  function seatSleeveMaterial(p) {
    if (!p || !p.sleeveId) return null;
    return sleeveEntry(p.sleeveId, p.sleeveArt, false).mat;
  }
  function deckBackMaterial() {
    const d = state.cur.deckSleeve;
    if (!d) return null;
    return sleeveEntry(d.sleeveId, d.sleeveArt, d.pack).mat;
  }
  function isSleeveMat(m) { for (const e of sleeveCache.values()) if (e.mat === m) return true; return false; }
  function disposeSleeveCache() {
    for (const e of sleeveCache.values()) { e.gen++; e.tex.dispose(); e.mat.dispose(); e.canvas.width = e.canvas.height = 0; }
    sleeveCache.clear(); sleeveImgData.clear();
  }

  const CARD = { w: 0.2, h: 0.3, t: 0.004 };
  const PILE_SCALE = 2.0;
  function makeCardMesh(card, faceUp = true, backMat = null) {
    if (!CARD_SIDE_MAT) CARD_SIDE_MAT = new THREE.MeshStandardMaterial({ color: '#f4efe4', roughness: 0.6 });
    const side = CARD_SIDE_MAT;
    const front = !faceUp && backMat ? backMat : new THREE.MeshStandardMaterial({ map: card ? faceTexture(card) : backTexture(), roughness: 0.55 });
    const back = backMat || new THREE.MeshStandardMaterial({ map: backTexture(), roughness: 0.55 });
    // face-down card with its own sleeve: the hidden front side shows the same sleeve back (shared cached material)
    const hidden = !faceUp && backMat ? backMat : front;
    // BoxGeometry material order: +x, -x, +y, -y, +z, -z
    if (!CARD_GEO) CARD_GEO = new THREE.BoxGeometry(CARD.w, CARD.h, CARD.t);
    const geo = CARD_GEO;
    const mesh = new THREE.Mesh(geo, [side, side, side, side, faceUp ? front : back, faceUp ? back : hidden]);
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
    releaseGroup(piles.deck);
    const n = Math.max(1, Math.min(14, Math.ceil(s.drawCount / 6)));
    const deckMat = deckBackMaterial();
    for (let i = 0; i < n; i++) { const m = makeCardMesh(null, false, deckMat); m.rotation.x = -Math.PI / 2; m.position.set((i % 2) * 0.003, 0.003 + i * (CARD.t + 0.0006), 0); m.rotation.z = (i % 3 - 1) * 0.01; piles.deck.add(m); }
    releaseGroup(piles.discard);
    const trail = (s.trail || []).slice(-2);
    trail.forEach((c, i) => { const m = makeCardMesh(c, true); m.rotation.x = -Math.PI / 2; m.rotation.z = i === 0 ? 0.22 : -0.14; m.position.set(i === 0 ? -0.02 : 0.02, 0.003 + i * 0.005, i === 0 ? 0.01 : -0.01); piles.discard.add(m); });
    if (s.top) { const m = makeCardMesh(s.top, true); m.rotation.x = -Math.PI / 2; m.rotation.z = 0.05; m.position.set(0, 0.004 + trail.length * 0.005, 0); piles.discard.add(m); }
    const col = s.activeColor && PALETTE[s.activeColor] ? PALETTE[s.activeColor].fill : '#777';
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
      const a = n <= 2 ? Math.PI : a0 + (frac * n - 1) / (n - 2) * (Math.PI * 2 - 2 * a0);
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
    if (!loaders.gltf) {
      loaders.draco = new DRACOLoader().setDecoderPath(threeBase + 'addons/libs/draco/').setWorkerLimit(2);
      loaders.gltf = new GLTFLoader().setDRACOLoader(loaders.draco); // Meshy characters are Draco-compressed
    }
    const pr = loaders.gltf.loadAsync(assetBase + def.file + MODEL_V).then(g => {
      // normalise: feet at y=0, height ~ 1.0 (ignore weapon meshes hidden at the table)
      g.scene.updateWorldMatrix(true, true);
      const box = new THREE.Box3();
      g.scene.traverse(o => {
        if (o.isMesh && !/(sword|staff|dagger|weapon)/i.test(o.name)) box.expandByObject(o);
      });
      if (box.isEmpty()) box.setFromObject(g.scene);
      const h = Math.max(0.01, box.max.y - box.min.y);
      return { gltf: g, height: h, minY: box.min.y, maxY: box.max.y };
    });
    loaders.models.set(id, pr); return pr;
  }

  function makeBadge(seat) {
    const el = document.createElement('div');
    el.className = 'hs3d-badge';
    Object.assign(el.style, { position: 'absolute', transform: 'translate(-50%,-100%)', padding: '4px 10px', borderRadius: '12px', background: 'rgba(10,12,20,.78)', color: '#fff', fontSize: '16px', lineHeight: '1.2', whiteSpace: 'nowrap', border: '1px solid rgba(255,255,255,.18)', textAlign: 'center', boxShadow: '0 4px 14px rgba(0,0,0,.45)' });
    const ld = document.createElement('div'); // COD-403: thin leader tick from a staggered tag down to its seat
    ld.className = 'hs3d-leader';
    Object.assign(ld.style, { position: 'absolute', width: '2px', display: 'none', pointerEvents: 'none', background: 'linear-gradient(180deg, rgba(255,255,255,.55), rgba(255,255,255,.12))', borderRadius: '1px' });
    overlay.appendChild(ld); seat.leader = ld;
    overlay.appendChild(el);
    const bub = document.createElement('div');
    bub.className = 'hs3d-emote';
    Object.assign(bub.style, { position: 'absolute', transform: 'translate(-50%,-100%)', display: 'none', padding: '6px 10px', borderRadius: '16px', background: '#fff', color: '#111', fontSize: '30px', boxShadow: '0 6px 18px rgba(0,0,0,.4)', transition: 'opacity .2s' });
    overlay.appendChild(bub);
    seat.badge = el; seat.bubble = bub;
  }

  function updateBadge(seat) {
    const p = seat.p; if (!seat.badge) return;
    seat.badge.dataset.seat = String(p.id);
    if (seat.charId) { seat.badge.dataset.model = seat.charId; seat.badge.dataset.loaded = seat.model ? '1' : '0'; }
    if (seat.badge.dataset.compact === '1') {
      // COD-403 compact pill (5+ opponents): one line, tiny robot glyph, ellipsised long names, tight count chip
      const st = (p.calledLast ? ' ⛈' : '') + (p.out ? ' KO' : '') + (p.isTurn ? ' ▶' : '');
      seat.badge.innerHTML = '<span class="hs3d-badge-name">' + (p.bot ? '<i class="hs3d-badge-bot">\u{1F916}</i>' : '') + escapeHtml(p.name) + '</span><span class="hs3d-badge-count' + (p.handCount === 1 && !p.out ? ' last' : '') + '">' + p.handCount + '</span>' + (st ? '<span class="hs3d-badge-st">' + st.trim() + '</span>' : '');
      seat.badge.style.borderColor = p.isTurn ? '#ffe27a' : 'rgba(255,255,255,.18)';
      seat.badge.style.opacity = p.out ? '0.5' : '1';
      return;
    }
    seat.badge.innerHTML = '<b>' + escapeHtml((p.bot ? '\u{1F916} ' : '') + p.name) + (p.calledLast ? ' \u26C8' : '') + '</b><br><span style="opacity:.85">\u{1F0A0} ' + p.handCount + (p.out ? ' \u00B7 KO' : '') + (p.isTurn ? ' \u00B7 <span style="color:#ffe27a">\u25B6 TURN</span>' : '') + '</span>';
    seat.badge.style.borderColor = p.isTurn ? '#ffe27a' : 'rgba(255,255,255,.18)';
    seat.badge.style.opacity = p.out ? '0.5' : '1';
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function rebuildSeats() {
    if (!scene) return;
    const { out } = seatLayout();
    const keep = new Set(out.map(o => o.p.id));
    for (const [id, seat] of state.seats) if (!keep.has(id)) { releaseSeatModel(seat); releaseGroup(seat.fan); releaseObject(seat.root); scene.remove(seat.root); seat.badge?.remove(); seat.bubble?.remove(); seat.leader?.remove(); state.seats.delete(id); }
    out.forEach(({ p, a, k }, idx) => {
      let seat = state.seats.get(p.id);
      if (!seat) {
        seat = { p, root: new THREE.Group(), mixer: null, charId: null, phase: Math.random() * 6.28 };
        // chair
        const chairMat = new THREE.MeshStandardMaterial({ color: '#3b2618', roughness: 0.7 });
        const chair = seat.chairBase = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.46, 20), chairMat); chair.position.y = SEAT_Y / 2; chair.scale.y = SEAT_Y / 0.46; chair.castShadow = true; seat.root.add(chair);
        const back = seat.chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.07), chairMat); back.position.set(0, SEAT_Y + 0.28, -0.27); back.castShadow = true; seat.root.add(back);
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
      // COD-411: the camera sits at +Z looking toward -Z, so +X is SCREEN RIGHT. Negate X so the next player in
      // clockwise turn order (k = 1) sits on SCREEN LEFT, exactly where 2D puts them (2D: angle 90deg + k*360/n).
      seat.root.position.set(-Math.sin(a) * rx, 0, Math.cos(a) * rz);
      seat.root.lookAt(0, 0, 0);
      // card fan is held in the character's hands (placeHeldFan); never park it behind the chair
      if (seat.model && seat.arms && !p.out) placeHeldFan(seat, clock.t || 0);
      const cid = characterFor(p, idx);
      if (seat.charId !== cid) { seat.charId = cid; attachCharacter(seat, cid); }
      rebuildSeatFan(seat);
      updateBadge(seat);
    });
    rebuildPanels();
    layoutBuzzers(); // COD-411
  }

  // ---------- COD-411: 3D emote buzzers on the felt, centred in front of every seat ----------
  // Gary (Dec 24): yellow dome with a laughing face WRAPPED around the curved dome (not a stamped decal), seated in a
  // sleek dark-metal/chrome bezel ring, slightly smaller than the first red version, and centred in front of every player
  // including yourself. Your own buzzer (near felt, dead centre) opens the Emote picker; any seat's buzzer presses down +
  // flashes when that player emotes.
  const buzz = { group: null, items: new Map(), local: null, geo: null, mats: null, tex: null, faceTex: null, hover: false, seen: new Map(), presses: 0, lastPress: null };
  // High-res laughing-emoji texture. It is projected onto the dome from above (planar XZ UVs), so the drawing follows the
  // dome's curvature: features toward the rim bend around the slope and the lower part of the face foreshortens on the
  // near slope, exactly like a face printed on a curved button.
  function buzzerFaceTexture() {
    const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
    const cx = S / 2, cy = S / 2;
    // glossy yellow emoji body: bright highlight upper-left, warm golden rim
    const g = c.createRadialGradient(S * 0.40, S * 0.33, S * 0.04, cx, cy, S * 0.52);
    g.addColorStop(0, '#fff4a0'); g.addColorStop(0.28, '#ffd93b'); g.addColorStop(0.62, '#f7b916'); g.addColorStop(0.86, '#e0950a'); g.addColorStop(1, '#b86f04');
    c.fillStyle = g; c.fillRect(0, 0, S, S);
    // subtle warm shading on the lower rim (curved depth)
    const sh = c.createRadialGradient(cx, cy, S * 0.36, cx, cy, S * 0.5);
    sh.addColorStop(0, 'rgba(150,80,0,0)'); sh.addColorStop(1, 'rgba(120,60,0,.28)'); c.fillStyle = sh; c.fillRect(0, 0, S, S);
    const ink = '#4a2a06';
    // rosy cheeks
    for (const sx of [-1, 1]) {
      const bx = cx + sx * S * 0.285, by = cy + S * 0.085;
      const bl = c.createRadialGradient(bx, by, 4, bx, by, S * 0.085);
      bl.addColorStop(0, 'rgba(255,120,60,.55)'); bl.addColorStop(1, 'rgba(255,120,60,0)'); c.fillStyle = bl;
      c.beginPath(); c.ellipse(bx, by, S * 0.09, S * 0.06, 0, 0, Math.PI * 2); c.fill();
    }
    // happy squinting crescent eyes (^ ^): thick upward arcs with rounded ends
    c.strokeStyle = ink; c.lineWidth = S * 0.058; c.lineCap = 'round';
    for (const sx of [-1, 1]) {
      const ex = cx + sx * S * 0.175, ey = cy - S * 0.07;
      c.beginPath(); c.arc(ex, ey + S * 0.06, S * 0.095, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    }
    // wide open laughing mouth: rounded D-shape, dark inside, teeth band on top, tongue at the bottom
    c.save();
    const mw = S * 0.235, mTop = cy + S * 0.045, mBot = cy + S * 0.33;
    c.beginPath();
    c.moveTo(cx - mw, mTop);
    c.quadraticCurveTo(cx, mTop - S * 0.035, cx + mw, mTop);
    c.bezierCurveTo(cx + mw * 1.02, mBot, cx - mw * 1.02, mBot, cx - mw, mTop);
    c.closePath();
    c.fillStyle = '#5a1d08'; c.fill();
    c.clip();
    // teeth
    c.fillStyle = '#fffaf0';
    c.beginPath(); c.moveTo(cx - mw * 1.2, mTop - S * 0.05); c.lineTo(cx + mw * 1.2, mTop - S * 0.05); c.lineTo(cx + mw * 1.2, mTop + S * 0.055);
    c.quadraticCurveTo(cx, mTop + S * 0.085, cx - mw * 1.2, mTop + S * 0.055); c.closePath(); c.fill();
    // tongue
    c.fillStyle = '#ff6b5a';
    c.beginPath(); c.ellipse(cx, mBot - S * 0.005, mw * 0.62, S * 0.075, 0, Math.PI, Math.PI * 2); c.fill();
    c.restore();
    // (re-trace the mouth outline; the current path after the tongue fill is the tongue ellipse)
    c.beginPath();
    c.moveTo(cx - mw, mTop);
    c.quadraticCurveTo(cx, mTop - S * 0.035, cx + mw, mTop);
    c.bezierCurveTo(cx + mw * 1.02, mBot, cx - mw * 1.02, mBot, cx - mw, mTop);
    c.closePath();
    c.lineWidth = S * 0.022; c.strokeStyle = ink; c.stroke();
    // glossy specular highlight (soft oval upper-left + small crisp glint)
    c.save(); c.translate(S * 0.33, S * 0.2); c.rotate(-0.55);
    const hl = c.createRadialGradient(0, 0, 2, 0, 0, S * 0.16);
    hl.addColorStop(0, 'rgba(255,255,255,.85)'); hl.addColorStop(0.6, 'rgba(255,255,255,.28)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    c.scale(1.25, 0.7); c.fillStyle = hl; c.beginPath(); c.arc(0, 0, S * 0.16, 0, Math.PI * 2); c.fill(); c.restore();
    const gl = c.createRadialGradient(S * 0.27, S * 0.27, 1, S * 0.27, S * 0.27, S * 0.035);
    gl.addColorStop(0, 'rgba(255,255,255,.95)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gl; c.fillRect(0, 0, S, S);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  // planar top-down projection UVs so the canvas art wraps over the dome cap instead of following the sphere's polar UVs
  const FACE_SHIFT = 0.18; // push the face slightly toward the near slope so the eyes sit on the visible crown, not the far rim
  function projectDomeUVs(geo, radius) {
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      // flipY canvas textures: v = 1 is the canvas top. Canvas top should face away from the camera (-z) so the face is upright.
      uv.setXY(i, 0.5 + x / (2 * radius), 0.5 - z / (2 * radius) + FACE_SHIFT);
    }
    uv.needsUpdate = true;
  }
  function buzzerMetalTexture() {
    const W = 256, H = 64, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    c.fillStyle = '#3b3f4a'; c.fillRect(0, 0, W, H);
    const rnd = mulberry(411);
    for (let i = 0; i < 900; i++) { const y = rnd() * H; c.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.18)'; c.beginPath(); c.moveTo(rnd() * W, y); c.lineTo(rnd() * W, y); c.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function buildBuzzers() {
    buzz.group = new THREE.Group(); scene.add(buzz.group);
    buzz.tex = buzzerMetalTexture(); buzz.faceTex = buzzerFaceTexture();
    buzz.geo = {
      foot: new THREE.CylinderGeometry(1.0, 1.08, 0.05, 48),
      ring: new THREE.TorusGeometry(0.9, 0.12, 14, 48),
      well: new THREE.CylinderGeometry(0.8, 0.8, 0.05, 40),
      dome: new THREE.SphereGeometry(0.74, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.5),
      skirt: new THREE.CylinderGeometry(0.74, 0.76, 0.09, 40),
      glow: new THREE.RingGeometry(1.02, 1.3, 48),
      hit: new THREE.CylinderGeometry(1.15, 1.15, 0.5, 24),
    };
    projectDomeUVs(buzz.geo.dome, 0.74);
    buzz.mats = {
      metal: new THREE.MeshStandardMaterial({ color: '#8a909c', map: buzz.tex, metalness: 0.95, roughness: 0.28 }),
      well: new THREE.MeshStandardMaterial({ color: '#15171d', metalness: 0.6, roughness: 0.6 }),
    };
  }
  function makeBuzzer(id, local) {
    const root = new THREE.Group(); root.name = 'hs3d-buzzer';
    const foot = new THREE.Mesh(buzz.geo.foot, buzz.mats.metal); foot.position.y = 0.025; foot.receiveShadow = true; root.add(foot);
    const ring = new THREE.Mesh(buzz.geo.ring, buzz.mats.metal); ring.rotation.x = Math.PI / 2; ring.position.y = 0.07; ring.castShadow = true; root.add(ring);
    const well = new THREE.Mesh(buzz.geo.well, buzz.mats.well); well.position.y = 0.05; root.add(well);
    const cap = new THREE.Group(); root.add(cap);
    // yellow glossy emoji dome: the laughing face is the dome's own surface texture (wrapped), not a separate decal
    const domeMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: buzz.faceTex, roughness: 0.24, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.08, emissive: '#ffffff', emissiveMap: buzz.faceTex, emissiveIntensity: 0.18 });
    const dome = new THREE.Mesh(buzz.geo.dome, domeMat); dome.position.y = 0.1; dome.scale.y = 0.7; dome.castShadow = true; cap.add(dome);
    const skirtMat = new THREE.MeshPhysicalMaterial({ color: '#d9920a', roughness: 0.3, metalness: 0.0, clearcoat: 0.8, clearcoatRoughness: 0.12, emissive: '#c9850a', emissiveIntensity: 0.18 });
    const skirt = new THREE.Mesh(buzz.geo.skirt, skirtMat); skirt.position.y = 0.075; cap.add(skirt);
    const glow = new THREE.Mesh(buzz.geo.glow, new THREE.MeshBasicMaterial({ color: '#ffd75a', transparent: true, opacity: local ? 0.42 : 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.004; root.add(glow);
    const hit = new THREE.Mesh(buzz.geo.hit, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
    hit.position.y = 0.2; hit.userData.buzzer = true; hit.userData.local = local; root.add(hit);
    buzz.group.add(root);
    const b = { id, local, root, cap, domeMat, skirtMat, glow, hit, press: -1, flash: 0, hoverAmt: 0 };
    hit.userData.b = b;
    return b;
  }
  function triggerEmoteBuzzer(playerId) {
    const id = String(playerId);
    const b = (buzz.local && String(state.cur.youId) === id) ? buzz.local : [...buzz.items.values()].find(x => String(x.id) === id);
    if (!b) return false;
    b.press = 0; b.flash = 1; buzz.presses++; buzz.lastPress = id;
    return true;
  }
  // world-space layout: opponents on the felt in front of their seat; you on the near felt between the centre piles and your hand
  function layoutBuzzers() {
    if (!buzz.group || !camera) return;
    const portrait = camera.aspect < 0.9;
    const { out } = seatLayout();
    const keep = new Set(out.map(o => String(o.p.id)));
    for (const [id, b] of buzz.items) if (!keep.has(id)) { buzz.group.remove(b.root); buzz.items.delete(id); }
    const n = Math.max(2, state.cur.players.length);
    const oppScale = (portrait ? 0.148 : 0.164) * (n > 7 ? 0.85 : 1); // ~22% smaller (Gary, Dec 24)
    const k = portrait ? 0.70 : 0.72;
    out.forEach(({ p, a }) => {
      const id = String(p.id);
      let b = buzz.items.get(id);
      if (!b) { b = makeBuzzer(id, false); buzz.items.set(id, b); }
      const bx = -Math.sin(a) * TABLE.rx * k, bz = Math.cos(a) * TABLE.rz * k;
      b.root.position.set(bx, TABLE.top, bz);
      // Gary (Dec 24): each buzzer's laughing face turns outward to face its own seated player (the unrotated face looks toward +z, you).
      // Outward = the buzzer's own radial direction on the oval table, from the table centre through the buzzer to its seat.
      b.cap.rotation.y = Math.atan2(bx, bz);
      b.root.scale.setScalar(oppScale);
    });
    if (!buzz.local) { buzz.local = makeBuzzer(String(state.cur.youId), true); }
    buzz.local.id = String(state.cur.youId);
    // Gary (Dec 24): your buzzer is centred in front of you, dead centre on the near felt (replaces the earlier left-of-centre spot).
    buzz.local.root.position.set(0, TABLE.top, portrait ? 0.84 : 0.86);
    buzz.local.cap.rotation.y = 0; // your buzzer's face looks toward you (+z)
    // Gary (Dec 24): slightly smaller than the first chunky version (~22% down), still comfortably clickable/tappable
    buzz.local.root.scale.setScalar(portrait ? 0.172 : 0.195);
  }
  function updateBuzzers(dt, t) {
    const all = [...buzz.items.values()]; if (buzz.local) all.push(buzz.local);
    for (const b of all) {
      let down = 0;
      if (b.press >= 0) {
        b.press += dt;
        const T = b.press;
        if (reduced) down = T < 0.35 ? 1 : 0;
        else if (T < 0.09) down = T / 0.09;
        else if (T < 0.6) { const u = (T - 0.09) / 0.51; down = Math.cos(u * Math.PI * 2.2) * Math.exp(-u * 4.2); }
        if (T >= 0.6) { b.press = -1; down = 0; }
      }
      if (b.local) {
        const target = buzz.hover ? 1 : 0;
        b.hoverAmt += (target - b.hoverAmt) * Math.min(1, dt * 12);
      }
      b.cap.position.y = -0.045 * down + 0.012 * b.hoverAmt;
      b.flash = Math.max(0, b.flash - dt * 1.6);
      const idle = b.local ? 0.28 + 0.08 * Math.sin(t * 2.4) : 0.22;
      b.domeMat.emissiveIntensity = idle + b.flash * 1.6 + b.hoverAmt * 0.3;
      if (b.skirtMat) b.skirtMat.emissiveIntensity = idle + b.flash * 1.6 + b.hoverAmt * 0.3;
      b.glow.material.opacity = (b.local ? 0.4 : 0.2) + b.flash * 0.6 + b.hoverAmt * 0.25;
      const gs = 1 + b.flash * 0.12; b.glow.scale.set(gs, gs, 1);
    }
  }
  // detect new emotes (DOM bubbles keep a moving timestamp, so compare kind+value signatures per seat)
  function detectEmoteBuzzers() {
    const now = Date.now();
    const active = new Map();
    for (const e of state.cur.emotes || []) {
      if (e.at && now - e.at >= 3500) continue;
      active.set(String(e.seatId), e.kind + '|' + e.value);
    }
    for (const [id, sig] of active) if (buzz.seen.get(id) !== sig) triggerEmoteBuzzer(id);
    buzz.seen = active;
  }
  function buzzerDebug() {
    const one = (b) => {
      if (!b) return null;
      b.root.updateWorldMatrix(true, true);
      const c = new THREE.Vector3(); b.root.getWorldPosition(c);
      const R = b.root.scale.x * 1.08;
      const pts = [c.clone(), c.clone().add(new THREE.Vector3(R, 0, 0)), c.clone().add(new THREE.Vector3(-R, 0, 0)), c.clone().add(new THREE.Vector3(0, 0, R)), c.clone().add(new THREE.Vector3(0, 0, -R)), c.clone().add(new THREE.Vector3(0, 0.2 * b.root.scale.x, 0))].map(v => projectToOverlay(v));
      const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
      const hostTop = container.getBoundingClientRect().top;
      return { id: b.id, local: b.local, center: [Math.round(pts[0].x), Math.round(pts[0].y + hostTop)], rect: [Math.min(...xs), Math.min(...ys) + hostTop, Math.max(...xs), Math.max(...ys) + hostTop].map(Math.round), press: b.press, flash: +b.flash.toFixed(2), capY: +b.cap.position.y.toFixed(4), emissive: +b.domeMat.emissiveIntensity.toFixed(2) };
    };
    return { local: one(buzz.local), opponents: [...buzz.items.values()].map(one), presses: buzz.presses, lastPress: buzz.lastPress };
  }

  function rebuildSeatFan(seat) {
    releaseGroup(seat.fan);
    const sleeveMat = seatSleeveMaterial(seat.p);
    const n = Math.min(12, Math.max(0, seat.p.handCount));
    seat.fanCount = n;
    const arc = Math.min(1.15, 0.13 * n);           // total fan spread in radians
    const step = n > 1 ? Math.min(0.05, 0.42 / (n - 1)) : 0;
    for (let i = 0; i < n; i++) {
      const m = makeCardMesh(null, false, sleeveMat); m.scale.setScalar(0.5);
      const t = n > 1 ? i / (n - 1) - 0.5 : 0;
      // upright in the hands: card back (+Z of the mesh) faces the table centre / camera, face toward the character
      m.rotation.x = -0.18;
      m.rotation.z = -t * arc;
      // Z step (0.0055) > scaled card thickness (0.002) so adjacent cards never intersect or z-fight when viewed straight-on
      m.position.set(t * step * (n - 1), -Math.abs(t) * 0.025, i * 0.0055);
      m.renderOrder = i;
      seat.fan.add(m);
    }
  }

  // COD-406: fan placement for characters without a usable arm rig (baked Meshy GLBs are a single mesh)
  function placeStaticFan(seat, t) {
    seat.fan.position.set(0, TABLE.top + 0.31 + Math.sin(t * 1.6 + seat.phase) * 0.006, 0.40);
    seat.fan.rotation.set(-0.12, 0, 0);
  }

  // ---------- card-holding pose ----------
  // After the Idle mixer step, aim the upper arms / forearms forward so both hands meet in front of the chest,
  // like a person holding a fan of cards at the table. Works for Quaternius rigs (UpperArm.L / LowerArm.L / Fist.L)
  // and Mixamo/Meshy rigs (LeftArm / LeftForeArm / LeftHand, mixamorigLeftArm ...).
  const ARM_NAMES = {
    L: { upper: ['UpperArmL', 'UpperArm.L', 'LeftArm', 'upperarm_l', 'UpperArm_L'], lower: ['LowerArmL', 'LowerArm.L', 'LeftForeArm', 'lowerarm_l', 'LowerArm_L'], hand: ['FistL', 'Fist.L', 'LeftHand', 'hand_l', 'Hand_L'] },
    R: { upper: ['UpperArmR', 'UpperArm.R', 'RightArm', 'upperarm_r', 'UpperArm_R'], lower: ['LowerArmR', 'LowerArm.R', 'RightForeArm', 'lowerarm_r', 'LowerArm_R'], hand: ['FistR', 'Fist.R', 'RightHand', 'hand_r', 'Hand_R'] },
  };
  function findBone(root, names) {
    let hit = null;
    root.traverse(o => {
      if (hit || !o.isBone) return;
      const nm = o.name.replace(/^mixamorig[:_]?/i, '');
      if (names.includes(o.name) || names.includes(nm)) hit = o;
    });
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
  let _v1, _v2, _v3, _q1, _q2, _q3, _hold = null;
  function ensureTmp() {
    if (_v1) return;
    _v1 = new THREE.Vector3(); _v2 = new THREE.Vector3(); _v3 = new THREE.Vector3();
    _q1 = new THREE.Quaternion(); _q2 = new THREE.Quaternion(); _q3 = new THREE.Quaternion();
    _hold = {
      upperL: new THREE.Vector3(-0.20, -0.45, 0.87).normalize(), lowerL: new THREE.Vector3(-0.50, 0.30, 0.80).normalize(),
      upperR: new THREE.Vector3(0.20, -0.45, 0.87).normalize(), lowerR: new THREE.Vector3(0.50, 0.30, 0.80).normalize(),
    };
  }
  // rotate `bone` so the direction bone->child points along worldDir (blended by w)
  function aimBone(bone, child, worldDir, w = 1) {
    bone.updateWorldMatrix(true, false);
    bone.getWorldPosition(_v1); child.getWorldPosition(_v2);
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
  // Meshy characters carry their own arm directions and seat measurements in the .glb (node extras "hs", written by
  // tools/meshy_rig/rig.py), because body width and arm length differ per model. Everything else uses _hold.
  function rigData(model) {
    if (model.userData.hsRig === undefined) { let d = null; model.traverse(o => { if (o.userData.hs) d = o.userData.hs; }); model.userData.hsRig = d; }
    return model.userData.hsRig;
  }
  function holdFor(model) {
    const d = rigData(model); if (!d) return _hold;
    const v = a => new THREE.Vector3(...a);
    return { upperL: v(d.uL), lowerL: v(d.lL), upperR: v(d.uR), lowerR: v(d.lR) };
  }
  // raise the chair to the sitter's thighs so the shoulders clear the table rim (rigs without "hs" keep the standard chair)
  function fitChair(seat, scale, m) {
    const d = rigData(seat.model);
    const y = d ? Math.min(0.68, Math.max(SEAT_Y, TABLE.top + 0.25 - (d.shoulder - d.under) * scale)) : SEAT_Y;
    seat.sitY = d ? y - 0.008 - d.under * scale : null;
    seat.fanFwd = d ? Math.min(0.32, d.reach * scale + 0.012) : 0.25;
    const modelBaseY = seat.sitY ?? (SEAT_Y - m.minY * scale - SIT_DROP);
    seat.headTopY = modelBaseY + m.maxY * scale;
    seat.chairBase.scale.y = y / 0.46; seat.chairBase.position.y = y / 2; seat.chairBack.position.y = y + 0.28;
    if (seat.halo) seat.halo.position.y = (y + seat.headTopY) * 0.5;
  }
  function applyHoldPose(seat) {
    const b = seat.arms; if (!b || !seat.model) return;
    ensureTmp();
    // directions are in the character's model space (faces +Z); convert to world through the model holder
    seat.model.updateWorldMatrix(true, false);
    seat.model.getWorldQuaternion(_q3);
    const mq = _q3.clone(), H = holdFor(seat.model);
    aimBone(b.L.upper, b.L.lower, H.upperL.clone().applyQuaternion(mq), 0.92);
    aimBone(b.L.lower, b.L.hand, H.lowerL.clone().applyQuaternion(mq), 1);
    aimBone(b.R.upper, b.R.lower, H.upperR.clone().applyQuaternion(mq), 0.92);
    aimBone(b.R.lower, b.R.hand, H.lowerR.clone().applyQuaternion(mq), 1);
    applySitPose(seat, mq);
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
      out[side] = { upper, lower, foot };
    }
    return out;
  }
  function applySitPose(seat, mq) {
    const lg = seat.legs; if (!lg) return;
    const thigh = new THREE.Vector3(0, -Math.cos(THREE.MathUtils.degToRad(85)), Math.sin(THREE.MathUtils.degToRad(85))).normalize().applyQuaternion(mq);
    const shin = new THREE.Vector3(0, -Math.sin(THREE.MathUtils.degToRad(83)), Math.cos(THREE.MathUtils.degToRad(83)) * 0.35).normalize().applyQuaternion(mq);
    for (const side of ['L', 'R']) {
      aimBone(lg[side].upper, lg[side].lower, thigh, 1);
      aimBone(lg[side].lower, lg[side].foot, shin, 1);
    }
    alignChestToTable(seat);
  }
  // normalise chest/shoulder height relative to the table rim (taller/shorter rigs may shift vertically)
  const CHEST_TARGET_Y = TABLE.top + 0.36;
  const SIT_DROP = 0.14; // lowers the seated model so the pelvis rests on the chair seat surface
  function alignChestToTable(seat) {
    const chest = seat.arms && seat.arms.chest; if (!chest || !seat.model) return;
    if (seat.baseModelY == null) seat.baseModelY = seat.model.position.y;
    seat.model.position.y = seat.baseModelY;
    seat.model.updateWorldMatrix(true, true);
    chest.getWorldPosition(_v1);
    const dy = CHEST_TARGET_Y - _v1.y;
    // Gary: characters were floating above the chair cushion (chest-height normalisation lifted them).
    // Seat the hips/thighs firmly on the chair seat; upper body and held fan stay above the table rim.
    seat.model.position.y = seat.sitY ?? seat.baseModelY - SIT_DROP;
    seat.model.updateWorldMatrix(true, true);
  }
  function placeHeldFan(seat, t) {
    const b = seat.arms;
    if (!b || !seat.model) return;
    ensureTmp();
    seat.root.updateWorldMatrix(true, true);
    b.L.hand.getWorldPosition(_v1); b.R.hand.getWorldPosition(_v2);
    _v3.addVectors(_v1, _v2).multiplyScalar(0.5);
    // push slightly toward the table centre so the fan sits in front of the fists, not inside them
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(seat.root.getWorldQuaternion(new THREE.Quaternion()));
    // COD-398: push the fan well forward of the fists (toward the table centre) and drop it a little so the
    // hands grip the bottom/back edge from behind and no finger or wrist pokes through the card faces
    _v3.addScaledVector(fwd, seat.fanFwd ?? 0.25);
    _v3.y += 0.045 + Math.sin(t * 1.6 + seat.phase) * 0.006;
    seat.root.worldToLocal(_v3);
    seat.fan.position.copy(_v3);
    seat.fan.quaternion.identity();
    // face the fan toward the table centre: seat.root already looks at the centre, so local +Z is toward the camera side
  }

  async function attachCharacter(seat, cid) {
    try {
      const m = await loadModel(cid);
      if (disposed || seat.charId !== cid) return;
      releaseSeatModel(seat);
      const clone = SkeletonUtils.clone(m.gltf.scene);
      const d = rigData(clone);
      const baseScale = CHAR_H / m.height;
      const scale = d
        ? Math.max(baseScale * 0.92, Math.min(baseScale * 1.68, TARGET_SEATED_H / Math.max(0.45, m.maxY - d.under)))
        : baseScale;
      clone.scale.setScalar(scale);
      clone.position.y = SEAT_Y - m.minY * scale; // seated: hips on chair seat
      clone.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material) { o.material = o.material.clone(); if (o.material.isMeshStandardMaterial && !o.material.map) { o.material.emissive = o.material.color.clone(); o.material.emissiveIntensity = 0.38; } } } });
      // Quaternius RPG characters face +Z in glTF; seat.root.lookAt faces its +Z toward the centre.
      seat.modelHolder.add(clone);
      seat.model = clone; fitChair(seat, scale, m);
      const mixer = new THREE.AnimationMixer(clone);
      const clips = m.gltf.animations || [];
      const idle = clips.find(c => c.name === 'Idle') || clips.find(c => /idle/i.test(c.name));
      if (idle) { const act = mixer.clipAction(idle); act.play(); act.time = Math.random() * idle.duration; }
      seat.mixer = mixer; seat.clips = clips;
      
      seat.arms = findArmBones(clone);
      seat.legs = findLegBones(clone); seat.baseModelY = null;
      // weapons held in the hands would poke through the card fan: tuck them away
      clone.traverse(o => { if (o.isMesh && /(sword|staff|dagger|weapon)/i.test(o.name)) o.visible = false; });
      seat.fanPlaced = false;
      updateBadge(seat);
    } catch (e) {
      // COD-403: a GLB that fails to load (network / decode) falls back to the free starter Warrior
      // instead of leaving an empty chair. Drop the rejected promise so a later retry can re-fetch.
      console.warn('[heapstorm-3d] model load failed', cid, e);
      loaders.models.delete(cid);
      if (disposed || seat.charId !== cid || cid === 'warrior') return;
      seat.charId = 'warrior'; seat.fellBackFrom = cid;
      attachCharacter(seat, 'warrior');
    }
  }

  // ---------- your hand ----------
  function rebuildHand() {
    if (!handGroup) return;
    releaseGroup(handGroup); state.handCards = [];
    const hand = state.cur.hand; const n = hand.length;
    hand.forEach((c, i) => {
      const m = makeCardMesh(c, true);
      m.userData.handIndex = i; m.userData.cardId = c.id; m.userData.playable = c.playable;
      if (c.playable) {
        if (!GLOW_GEO) GLOW_GEO = new THREE.PlaneGeometry(CARD.w + 0.025, CARD.h + 0.025);
        if (!GLOW_MAT) GLOW_MAT = new THREE.MeshBasicMaterial({ color: '#8dff9a', transparent: true, opacity: 0.55, depthWrite: false });
        const glow = new THREE.Mesh(GLOW_GEO, GLOW_MAT);
        glow.position.z = -CARD.t; m.add(glow);
      }
      handGroup.add(m); state.handCards.push(m);
    });
    layoutHand(true);
  }

  function layoutHand() {
    const n = state.handCards.length; if (!camera) return;
    const aspect = camera.aspect;
    const portrait = aspect < 0.9;
    const dist = portrait ? 0.62 : 0.58;           // distance in front of camera
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
    const halfW = halfH * aspect;
    const spread = Math.min(halfW * (portrait ? 1.42 : 1.7), n * (portrait ? 0.058 : 0.105));
    const arcDeg = Math.min(46, 5.5 * n);
    state.handCards.forEach((m, i) => {
      const t = n > 1 ? i / (n - 1) - 0.5 : 0;
      const ang = -t * THREE.MathUtils.degToRad(arcDeg);
      const x = t * spread;
      const y = -halfH + (portrait ? 0.2 : 0.07) - Math.abs(t) * 0.06 + (m.userData.lift || 0);
      m.userData.base = { x, y: -halfH + (portrait ? 0.2 : 0.07) - Math.abs(t) * 0.06, ang, z: -dist + i * 0.003 };
      m.position.set(x, y, -dist + i * 0.003);
      m.rotation.set(-0.32, 0, ang);   // tilted back slightly, as if held up in front of you
      m.scale.setScalar(portrait ? 0.43 : 0.56);
    });
  }

  // ---------- interaction ----------
  function pick(ev) {
    const r = canvas.getBoundingClientRect();
    raycaster.ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raycaster.rc.setFromCamera(raycaster.ndc, camera);
    const hits = raycaster.rc.intersectObjects(state.handCards, false);
    // COD-409: hovering lifts a card by 0.06; near its lower edge the lifted card slides out from under the pointer,
    // so it dropped, un-lifted, got hit again... (flicker). Keep the hovered card while the pointer is still over the
    // spot it occupied at rest, and treat the lift gap under a lifted card as part of that card.
    const hov = state.hover;
    if (hov && hov.parent && (hov.userData.lift || 0) > 0 && pointerOverRestingCard(hov)) return { type: 'card', mesh: hov };
    if (hits.length) return { type: 'card', mesh: hits[0].object };
    if (hov && hov.parent && pointerOverLiftGap(hov, ev)) return { type: 'card', mesh: hov };
    const dh = raycaster.rc.intersectObject(piles.deckHit, false);
    if (dh.length) return { type: 'draw' };
    if (buzz.local && buzz.local.hit) { const bh = raycaster.rc.intersectObject(buzz.local.hit, false); if (bh.length) return { type: 'buzzer' }; } // COD-411
    return null;
  }
  let _hv = null;
  function pointerOverRestingCard(mesh) {
    const lift = mesh.userData.lift || 0; if (!lift) return false;
    mesh.position.y -= lift; mesh.updateMatrixWorld(true);
    const hit = raycaster.rc.intersectObject(mesh, false).length > 0;
    mesh.position.y += lift; mesh.updateMatrixWorld(true);
    return hit;
  }
  function pointerOverLiftGap(mesh, ev) {
    // pointer between the resting bottom edge and the lifted bottom edge, within the card's horizontal span (screen space)
    const lift = mesh.userData.lift || 0; if (!lift || !mesh.geometry) return false;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!_hv) _hv = new THREE.Vector3();
    const bb = mesh.geometry.boundingBox; const r = canvas.getBoundingClientRect();
    const saved = mesh.position.y; let minX = Infinity, maxX = -Infinity, restBottom = -Infinity, liftBottom = -Infinity;
    for (const pass of [0, 1]) {
      mesh.position.y = saved - (pass === 0 ? lift : 0); mesh.updateMatrixWorld(true);
      for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) {
        _hv.set(x, y, z).applyMatrix4(mesh.matrixWorld).project(camera);
        const sx = (_hv.x * 0.5 + 0.5) * r.width + r.left, sy = (-_hv.y * 0.5 + 0.5) * r.height + r.top;
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
        if (pass === 0) restBottom = Math.max(restBottom, sy); else liftBottom = Math.max(liftBottom, sy);
      }
    }
    mesh.position.y = saved; mesh.updateMatrixWorld(true);
    return ev.clientX >= minX && ev.clientX <= maxX && ev.clientY >= liftBottom - 2 && ev.clientY <= restBottom + 2;
  }
  function setHover(mesh) {
    if (state.hover === mesh) return;
    if (state.hover) state.hover.userData.lift = 0;
    state.hover = mesh;
    if (mesh) mesh.userData.lift = 0.06;
    canvas.style.cursor = mesh || false ? 'pointer' : 'default';
    layoutHand();
  }
  function onPointerMove(ev) { if (!visible) return; const h = pick(ev); setHover(h && h.type === 'card' ? h.mesh : null); const bz = !!(h && h.type === 'buzzer'); buzz.hover = bz; if (h && (h.type === 'draw' || bz)) canvas.style.cursor = 'pointer'; else if (!state.hover) canvas.style.cursor = 'default'; }
  function onPointerDown(ev) {
    if (!visible) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return; // COD-409: right-click opens card info instead of playing
    const h = pick(ev); if (!h) return;
    if (h.type === 'draw') { opts.onDraw && opts.onDraw(); return; }
    if (h.type === 'buzzer') { // COD-411: your table buzzer -> springy press + open/toggle the Emote picker
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      triggerEmoteBuzzer(state.cur.youId);
      opts.onEmote && opts.onEmote();
      return;
    }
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
    loaders.texLoader.load(assetBase.replace(/3d\/$/, '') + 'skins-pack/textures/' + tex + '.webp', t => {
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
    camera.lookAt(0.0, TABLE.top + (portrait ? -0.05 : 0.02), -0.35);
    camera.updateProjectionMatrix();
  }

  function resize() {
    if (!renderer) return;
    const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; placeCamera(); layoutHand(); rebuildPanels(); layoutBuzzers();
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
      const PBASE = IS_MOBILE ? 512 : 768, PMAX = IS_MOBILE ? 1024 : 2048; // COD-403: smaller procedural panel canvases on mobile
      if (arcLen >= H) { ch = PBASE; cw = Math.round(PBASE * arcLen / H); if (cw > PMAX) { cw = PMAX; ch = Math.round(PMAX * H / arcLen); } }
      else { cw = PBASE; ch = Math.round(PBASE * H / arcLen); if (ch > PMAX) { ch = PMAX; cw = Math.round(PMAX * arcLen / H); } }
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
    const ac = state.cur.activeColor;
    const hex = ac && RIM_COLORS[ac] ? RIM_COLORS[ac] : '#c4b5fd';
    rimFx.target.set(hex);
    rimFx.cur.lerp(rimFx.target, reduced ? 1 : Math.min(1, dt * 4.5));
    const pulse = reduced ? 1 : 0.86 + 0.14 * Math.sin(t * 2.4);
    rimFx.band.material.color.copy(rimFx.cur).multiplyScalar(1.25 * pulse);
    rimFx.glow.material.color.copy(rimFx.cur);
    rimFx.glow.material.opacity = 0.34 * pulse;
  }

  // ---------- COD-398: direction arrows orbiting the outer edge of the felt ----------
  const dirFx = { group: null, arrows: [], phase: 0, flip: 1 };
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
    const d = state.cur.direction === -1 ? -1 : 1;
    dirFx.flip = d;
    dirFx.phase += (reduced ? 0 : dt) * 0.22 * d;
    const ax = TABLE.rx - 0.11, az = TABLE.rz - 0.11;
    const N = dirFx.arrows.length;
    dirFx.arrows.forEach((g, i) => {
      const th = dirFx.phase + (i / N) * Math.PI * 2;
      const x = Math.cos(th) * ax, z = Math.sin(th) * az;
      g.position.set(x, TABLE.top + 0.003, z);
      // tangent in direction of increasing theta: (-ax sin th, az cos th); flip for reverse
      const tx = -ax * Math.sin(th) * d, tz = az * Math.cos(th) * d;
      // shape lies in local XY; after rotation.x=-90 local +X stays world +X and local +Y maps to world -Z
      const ang = Math.atan2(-tz, tx);
      g.rotation.set(-Math.PI / 2, 0, ang);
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

  // ---------- COD-403: opponent name-tag layout (no overlaps at any player count / viewport) ----------
  // 1) 5+ opponents -> compact one-line pills (smaller font/padding, tiny bot glyph, ellipsised names, tight count chip).
  // 2) Tags are staggered over alternating rows above the avatars: 2 rows for 5-7 opponents, and for 8+ whenever
  //    two rows cannot fit the widths; otherwise 3 rows (narrow portrait + 8-10 bots).
  // 3) A 2D spacing pass then pushes any still-overlapping pills apart (left/right within the viewport), and each
  //    tag that moved off its seat, or sits on an upper row, gets a thin leader tick down toward its own avatar.
  let badgeModeSig = '';
  function layoutBadges(anchors) {
    if (!overlay) return;
    const W = container.clientWidth, H = container.clientHeight;
    const n = anchors.length;
    const compact = n >= 5;
    const narrow = W < 560;
    const modeSig = (compact ? 'c' : 'n') + (narrow ? 'N' : 'w');
    for (const { seat } of anchors) {
      const b = seat.badge; if (!b) continue;
      if ((b.dataset.compact === '1') !== compact) {
        b.dataset.compact = compact ? '1' : '0';
        b.classList.toggle('compact', compact);
        b.style.padding = compact ? '' : '4px 10px';
        b.style.fontSize = compact ? '' : '16px';
        b.style.borderRadius = compact ? '' : '12px';
        updateBadge(seat);
      }
      b.classList.toggle('narrow', compact && narrow);
    }
    badgeModeSig = modeSig;
    const vis = [];
    for (const { seat, pr } of anchors) {
      const b = seat.badge; if (!b) continue;
      if (pr.behind) { b.style.display = 'none'; if (seat.leader) seat.leader.style.display = 'none'; continue; }
      b.style.display = compact ? 'flex' : 'block';
      vis.push({ seat, b, ax: pr.x, ay: pr.y });
    }
    if (!vis.length) return;
    vis.sort((p, q) => p.ax - q.ax);
    for (const t of vis) { t.w = t.b.offsetWidth || 60; t.h = t.b.offsetHeight || 24; }
    const gap = compact ? 4 : 6;
    const baseBottom = Math.min(...vis.map(t => t.ay));
    // choose row count
    const fitsRows = (rows) => {
      for (let r = 0; r < rows; r++) {
        const row = vis.filter((_, i) => i % rows === r);
        const need = row.reduce((s, t) => s + t.w, 0) + gap * Math.max(0, row.length - 1);
        if (need > W - 8) return false;
      }
      return true;
    };
    let rows = 1;
    if (n >= 5) rows = fitsRows(2) ? 2 : 3;
    if (n >= 3 && n < 5 && !fitsRows(1)) rows = 2;
    if (rows > 1 && !fitsRows(rows) && rows < 3) rows = 3;
    const rowH = Math.max(...vis.map(t => t.h)) + (compact ? 4 : 6);
    // keep the whole stack inside the overlay: if the top row would clip, push the base down a little
    let base = baseBottom;
    const topNeeded = (rows - 1) * rowH + Math.max(...vis.map(t => t.h)) + 4;
    if (base < topNeeded) base = topNeeded;
    vis.forEach((t, i) => {
      t.row = i % rows;
      t.cx = Math.max(t.w / 2 + 4, Math.min(W - t.w / 2 - 4, t.ax));
      t.bottom = base - t.row * rowH;
    });
    // spacing pass per row: resolve horizontal overlaps, keep order, stay inside viewport
    for (let r = 0; r < rows; r++) {
      const row = vis.filter(t => t.row === r);
      for (let it = 0; it < 24; it++) {
        let moved = false;
        for (let i = 1; i < row.length; i++) {
          const a = row[i - 1], c = row[i];
          const overlap = (a.cx + a.w / 2 + gap) - (c.cx - c.w / 2);
          if (overlap > 0.01) { a.cx -= overlap / 2; c.cx += overlap / 2; moved = true; }
        }
        for (const t of row) t.cx = Math.max(t.w / 2 + 4, Math.min(W - t.w / 2 - 4, t.cx));
        if (!moved) break;
      }
      // left-to-right clamp sweep, then right-to-left, in case clamping reintroduced overlaps
      for (let i = 1; i < row.length; i++) { const minCx = row[i - 1].cx + row[i - 1].w / 2 + gap + row[i].w / 2; if (row[i].cx < minCx) row[i].cx = minCx; }
      for (let i = row.length - 1; i >= 0; i--) {
        const maxCx = i === row.length - 1 ? W - row[i].w / 2 - 4 : row[i + 1].cx - row[i + 1].w / 2 - gap - row[i].w / 2;
        if (row[i].cx > maxCx) row[i].cx = maxCx;
        row[i].cx = Math.max(row[i].w / 2 + 4, row[i].cx);
      }
    }
    // final safety: if any cross-row pair still overlaps (different heights), lift the upper one
    for (let it = 0; it < 6; it++) {
      let any = false;
      for (let i = 0; i < vis.length; i++) for (let k = i + 1; k < vis.length; k++) {
        const a = vis[i], c = vis[k];
        const ox = Math.min(a.cx + a.w / 2, c.cx + c.w / 2) - Math.max(a.cx - a.w / 2, c.cx - c.w / 2);
        const oy = Math.min(a.bottom, c.bottom) - Math.max(a.bottom - a.h, c.bottom - c.h);
        if (ox > 0.5 && oy > 0.5 && a.row !== c.row) { const up = a.bottom < c.bottom ? a : c; up.bottom -= oy + 2; any = true; }
      }
      if (!any) break;
    }
    for (const t of vis) {
      t.b.style.left = t.cx.toFixed(1) + 'px';
      t.b.style.top = Math.max(t.h + 2, t.bottom).toFixed(1) + 'px';
      t.b.dataset.row = String(t.row);
      const ld = t.seat.leader;
      if (ld) {
        const top = t.bottom, endY = t.ay + 2;
        const dx = t.ax - t.cx, dy = endY - top;
        if ((t.row > 0 || Math.abs(dx) > 6) && dy > 6) {
          const len = Math.hypot(dx, dy);
          ld.style.display = 'block';
          ld.style.left = t.cx.toFixed(1) + 'px';
          ld.style.top = top.toFixed(1) + 'px';
          ld.style.height = len.toFixed(1) + 'px';
          ld.style.transformOrigin = '50% 0';
          ld.style.transform = 'translateX(-50%) rotate(' + (-Math.atan2(dx, dy) * 180 / Math.PI).toFixed(2) + 'deg)';
        } else ld.style.display = 'none';
      }
    }
  }

  // ---------- loop ----------
  function frame() {
    if (disposed || !visible) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const now = performance.now(); const dt = Math.min(0.05, (now - clock.last) / 1000); clock.last = now; clock.t += dt;
    const t = clock.t;
    const badgeAnchors = [];
    for (const seat of state.seats.values()) {
      if (seat.mixer) seat.mixer.update(reduced ? 0 : dt);
      if (seat.model && seat.arms) {
        applyHoldPose(seat);
        companionPoseSeat(seat); // COD-419: character moves / reactions play on top of the seated pose
        if (!seat.p.out) { seat.fan.visible = true; placeHeldFan(seat, t); } else seat.fan.visible = false;
      } else if (seat.model && !seat.arms) {
        // COD-406: unrigged (baked, bone-less) Meshy characters have no hand bones, so their fan was left at the
        // seat origin on the floor and hidden. Hold it up in front of the character, facing the table centre.
        if (!seat.p.out) { seat.fan.visible = true; placeStaticFan(seat, t); } else seat.fan.visible = false;
      }
      // subtle breathing + idle sway
      if (seat.modelHolder && !reduced) { seat.modelHolder.scale.y = 1 + Math.sin(t * 1.6 + seat.phase) * 0.012; seat.modelHolder.rotation.y = Math.sin(t * 0.5 + seat.phase) * 0.05; }
      const on = seat.p.isTurn && !seat.p.out;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
      seat.glow.material.opacity = on ? 0.85 + pulse * 0.15 : 0;
      seat.aura.intensity = on ? 4 + pulse * 2 : 0;
      if (seat.halo) { seat.halo.material.opacity = on ? 0.7 + pulse * 0.3 : 0; const sc = 1.85 + pulse * 0.25; seat.halo.scale.set(sc, sc, 1); }
      if (seat.turnRing) { seat.turnRing.material.opacity = on ? 0.65 + pulse * 0.35 : 0; const rs = 1 + pulse * 0.12; seat.turnRing.scale.set(rs, rs, 1); seat.turnRing.rotation.z = t * 0.8; }
      if (seat.badge && seat._badgeOn !== on) { seat._badgeOn = on; seat.badge.style.boxShadow = on ? '0 0 0 3px #ffd23a, 0 0 22px 6px rgba(255,200,40,.85)' : '0 4px 14px rgba(0,0,0,.45)'; seat.badge.style.background = on ? 'rgba(60,42,4,.92)' : 'rgba(10,12,20,.78)'; }
      if (seat.model) seat.model.traverse(o => { if (o.isMesh && o.material && 'emissive' in o.material === false) {} });
      // badges (COD-403: anchors are collected here, laid out together after the seat loop)
      const head = new THREE.Vector3(); seat.root.getWorldPosition(head); head.y += (seat.headTopY ?? (SEAT_Y + CHAR_H * 0.85)) + 0.14;
      const pr = projectToOverlay(head);
      const W = container.clientWidth, H = container.clientHeight;
      badgeAnchors.push({ seat, pr });
      if (seat.bubble && seat.bubble.style.display !== 'none') {
        // COD-398: emote/GIF bubble directly over the top of this opponent's head (stacked above the name badge)
        const bbw = seat.bubble.offsetWidth || 60, bbh = seat.bubble.offsetHeight || 40;
        const badgeH = seat.badge && seat.badge.style.display !== 'none' ? (seat.badge.offsetHeight || 40) : 0;
        const ux = Math.max(bbw / 2 + 6, Math.min(W - bbw / 2 - 6, pr.x));
        let uy = pr.y - badgeH - 10;
        if (uy - bbh < 4) uy = pr.y + bbh + 6; // no room above: tuck just under the head anchor instead of leaving the viewport
        uy = Math.max(bbh + 4, Math.min(H - 4, uy));
        seat.bubble.style.left = ux + 'px'; seat.bubble.style.top = uy + 'px';
        if (pr.behind) seat.bubble.style.display = 'none';
        seat.bubble.style.zIndex = '6';
      }
      
    }
    layoutBadges(badgeAnchors);
    updateBuzzers(dt, t); // COD-411
    // hover lift easing
    updateEmotes();
    detectEmoteBuzzers(); // COD-411: a seat's buzzer presses + flashes when its emote bubble appears
    if (felt.rgb.visible && felt.rgbUniform) felt.rgbUniform.value = reduced ? 0 : t;
    updateDirFx(dt);
    updateRimFx(dt, t);
    stormWraiths?.update(); // COD-414
    const myTurn = state.cur.players.find(p => p.id === state.cur.youId)?.isTurn;
    piles.deckGlow.material.opacity = (myTurn && state.cur.canDraw) ? 0.45 + Math.sin(t * 4) * 0.25 : 0;
    renderer.render(scene, camera);
  }
  function start() { if (!raf && renderer && !contextLost) { clock.last = performance.now(); raf = requestAnimationFrame(frame); } }

  // ---------- COD-403: WebGL context loss recovery ----------
  // Recoverable loss: pause rendering, and on restore re-upload every texture (scene + cached card/felt/backdrop/avatar
  // maps), rebuild the procedural felt/panels and re-sync the current game state.
  // Permanent death (no restore within 2.5 s): ask the bridge to remount the 3D view once; if that also dies, the
  // bridge falls back to 2D View with a toast so nobody is stuck on a white dead canvas.
  let contextLost = false, restoreTimer = 0, lostCount = 0;
  function installContextRecovery(cv) {
    const onLost = (e) => {
      e.preventDefault();
      if (disposed) return;
      contextLost = true; lostCount++; stop();
      clearTimeout(restoreTimer);
      restoreTimer = setTimeout(() => {
        if (disposed || !contextLost) return;
        window.dispatchEvent(new CustomEvent('hs3d-context-dead', { detail: { lostCount } }));
      }, 2500);
    };
    const onRestored = () => {
      if (disposed) return;
      clearTimeout(restoreTimer);
      contextLost = false;
      try { recoverGpuResources(); } catch (err) { console.warn('[heapstorm-3d] context recovery failed', err); }
      if (visible) { resize(); start(); }
    };
    cv.addEventListener('webglcontextlost', onLost, false);
    cv.addEventListener('webglcontextrestored', onRestored, false);
    listeners.push(() => { cv.removeEventListener('webglcontextlost', onLost, false); cv.removeEventListener('webglcontextrestored', onRestored, false); clearTimeout(restoreTimer); });
  }
  function recoverGpuResources() {
    const seen = new Set();
    const touch = (t) => { if (t && t.isTexture && !seen.has(t)) { seen.add(t); t.needsUpdate = true; } };
    const touchMat = (m) => { if (!m) return; for (const k in m) { const v = m[k]; if (v && v.isTexture) touch(v); } if (Array.isArray(m.uniforms)) {} m.needsUpdate = true; };
    if (scene) scene.traverse(o => {
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      mats.forEach(touchMat);
      if (o.isSprite && o.material) touchMat(o.material);
    });
    for (const t of faceTexCache.values()) touch(t);
    touch(backTex); touch(haloTex); touch(felt.tex);
    for (const e of sleeveCache.values()) touch(e.tex); // COD-406 sleeve backs
    for (const pr of loaders.models.values()) Promise.resolve(pr).then(m => { if (disposed || !m || !m.gltf) return; m.gltf.scene.traverse(o => { if (o.isMesh && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(touchMat); }); }).catch(() => {});
    if (scene) { scene.background && scene.background.isTexture && touch(scene.background); scene.environment && touch(scene.environment); }
    // rebuild procedural surfaces from their source canvases and re-sync the live game state
    panels.sig = '';
    applyTheme(state.cur.theme);
    for (const seat of state.seats.values()) { seat.fanCount = -1; }
    rebuildSeats(); rebuildHand(); rebuildPiles();
    if (renderer) { renderer.shadowMap.needsUpdate = true; renderer.resetState(); }
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  // ---------- public API ----------
  const api = {
    ready,
    update(next) {
      if (disposed) return;
      const prev = state.cur; state.cur = normalizeState(next);
      if (!scene) { ready.then(() => {}); return; }
      if (prev.theme !== state.cur.theme || !felt.tex) applyTheme(state.cur.theme);
      rebuildSeats(); rebuildHand(); rebuildPiles();
      layoutBuzzers();
    },
    setTheme(id) { state.cur.theme = id; applyTheme(id); },
    setVisible(v) {
      if (disposed) return;
      visible = !!v;
      ready.then(() => { if (disposed) return; canvas.style.display = visible ? 'block' : 'none'; overlay.style.display = visible ? 'block' : 'none'; if (visible) { resize(); start(); } else stop(); });
    },
    isVisible() { return visible; },
    triggerEmoteBuzzer(playerId) { return triggerEmoteBuzzer(playerId); },
    triggerStormWraiths(who) { return stormWraiths ? stormWraiths.trigger(who) : ready.then(() => stormWraiths && stormWraiths.trigger(who)); }, // COD-414
    stormWraiths() { return stormWraiths ? stormWraiths.debug() : null; },
    buzzers() { return buzzerDebug(); },
    showEmote(seatId, kind, value) { state.cur.emotes = [...(state.cur.emotes || []), { seatId, kind, value, at: Date.now() }]; },
    screenshot() { renderer.render(scene, camera); return canvas.toDataURL('image/png'); },
    debug() { return { panels: panels.items.map(x => ({ id: x.id, name: x.name, a: x.a, x: x.x, bounds: x.bounds, size: x.size })), rim: rimFx.band ? { visible: rimFx.band.visible, color: '#' + rimFx.cur.getHexString(), rgb: rgbRimActive() } : null,  sleeves: [...sleeveCache.values()].map(e => ({ key: e.key, ready: e.ready })), seatSleeves: [...state.seats.values()].map(s => ({ id: s.p.id, sleeveId: s.p.sleeveId, fan: s.fan.children.map(m => { const a = Array.isArray(m.material) ? m.material[4] : m.material; return a && a.map && a.map.image ? a.map.image.width + 'x' + a.map.image.height : null; }) })), seats: [...state.seats.values()].map(s => ({ id: s.p.id, char: s.charId, loaded: !!s.model, pos: s.root.position.toArray() })), camera: camera?.position.toArray(), hand: state.handCards.length, theme: state.cur.theme }; },
    dispose() {
      disposed = true; visible = false; stop(); listeners.forEach(f => f()); listeners.length = 0;
      window.removeEventListener('hs-host-bg-change', onHostBgChange);
      for (const seat of state.seats.values()) { seat.badge?.remove(); seat.bubble?.remove(); seat.leader?.remove(); }
      state.seats.clear();
      // release GPU geometries, materials and textures
      if (scene) scene.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
        for (const m of mats) { for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); } m.dispose(); }
        if (o.isSprite && o.material) o.material.dispose();
      });
      if (scene) { scene.clear(); if (scene.environment) scene.environment.dispose?.(); }
      if (felt.tex) { felt.tex.dispose(); felt.tex = null; }
      disposeSleeveCache(); // COD-406: release cached per-sleeve textures/materials (incl. ones still loading)
      stormWraiths?.dispose(); stormWraiths = null; // COD-414
      loaders.draco?.dispose(); toggleBtn?.remove(); renderer?.dispose(); renderer?.forceContextLoss?.(); canvas?.remove(); overlay?.remove();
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
