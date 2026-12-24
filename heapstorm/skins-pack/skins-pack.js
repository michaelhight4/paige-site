/* Heapstorm: No Quarter — Skins Pack add-on (COD-394)
 * Adds Pink & Black Cheetah + Charcoal & Black Cheetah personal background slices (Table Wedges)
 * and 9 matching card sleeves (Cheetah, Pink & Black Cheetah, Charcoal & Black Cheetah, Leopard,
 * Tiger, Zebra, Cowhide, Giraffe, Chasing RGB) to the Storm Store — without touching the app bundle.
 *
 * Three independent slots (changing one never overwrites another):
 *   1. Personal background slice  -> hs_profile_v1.wedgeId (native) OR hs_skins_pack_v1.wedge (this pack)
 *   2. Card sleeve                -> hs_profile_v1.sleeveId (native) OR hs_skins_pack_v1.sleeve (this pack)
 *   3. Host table surface         -> host-bg module (hs_host_table_bg_*), never read or written here.
 *
 * Storm Points: pack purchases are kept in a separate ledger (hs_skins_pack_v1.spent). The spendable
 * balance shown/checked = hs_profile_v1.points - ledger.spent, so the game's profile sync
 * (which keeps max(local, remote) points) can never refund a pack purchase, and the native balance
 * is never rewritten by this module.
 */
(function () {
  'use strict';
  if (window.__hsSkinsPackLoaded) return;
  window.__hsSkinsPackLoaded = true;

  var KEY = 'hs_skins_pack_v1';
  var PROFILE = 'hs_profile_v1';
  var SVGNS = 'http://www.w3.org/2000/svg';

  var WEDGES = [
    { id: 'animal-cheetah-pink', kind: 'wedge', name: 'Pink & Black Cheetah', price: 75, tier: 'animal', accent: '#ff4fb3',
      desc: 'Hot bubblegum-pink felt with crisp black cheetah spots.' },
    { id: 'animal-cheetah-charcoal', kind: 'wedge', name: 'Charcoal & Black Cheetah', price: 75, tier: 'animal', accent: '#8b909c',
      desc: 'Sleek charcoal-slate felt with glossy jet-black cheetah spots.' },
    // COD-399: pink & charcoal variants of the other real animal prints
    { id: 'animal-zebra-pink', kind: 'wedge', name: 'Pink & Black Zebra', price: 75, tier: 'animal', accent: '#ff4fb3',
      desc: 'Vivid hot-pink felt with deep black zebra stripes.' },
    { id: 'animal-zebra-charcoal', kind: 'wedge', name: 'Charcoal & Black Zebra', price: 75, tier: 'animal', accent: '#8b909c',
      desc: 'Sleek charcoal-gray felt with deep black zebra stripes.' },
    { id: 'animal-tiger-pink', kind: 'wedge', name: 'Pink & Black Tiger', price: 75, tier: 'animal', accent: '#ff4fb3',
      desc: 'Vivid hot-pink felt with deep black tiger stripes.' },
    { id: 'animal-tiger-charcoal', kind: 'wedge', name: 'Charcoal & Black Tiger', price: 75, tier: 'animal', accent: '#8b909c',
      desc: 'Sleek charcoal-gray felt with deep black tiger stripes.' },
    { id: 'animal-leopard-pink', kind: 'wedge', name: 'Pink & Black Leopard', price: 75, tier: 'animal', accent: '#ff4fb3',
      desc: 'Vivid hot-pink felt with deep black leopard rosettes.' },
    { id: 'animal-leopard-charcoal', kind: 'wedge', name: 'Charcoal & Black Leopard', price: 75, tier: 'animal', accent: '#8b909c',
      desc: 'Sleek charcoal-gray felt with deep black leopard rosettes.' },
    { id: 'animal-cowhide-pink', kind: 'wedge', name: 'Pink & Black Cowhide', price: 75, tier: 'animal', accent: '#ff4fb3',
      desc: 'Vivid hot-pink felt with deep black cowhide patches.' },
    { id: 'animal-cowhide-charcoal', kind: 'wedge', name: 'Charcoal & Black Cowhide', price: 75, tier: 'animal', accent: '#8b909c',
      desc: 'Sleek charcoal-gray felt with deep black cowhide patches.' },
    { id: 'animal-giraffe-pink', kind: 'wedge', name: 'Pink & Black Giraffe', price: 75, tier: 'animal', accent: '#ff4fb3',
      desc: 'Vivid hot-pink felt with deep black giraffe patches.' },
    { id: 'animal-giraffe-charcoal', kind: 'wedge', name: 'Charcoal & Black Giraffe', price: 75, tier: 'animal', accent: '#8b909c',
      desc: 'Sleek charcoal-gray felt with deep black giraffe patches.' }
  ];
  var SLEEVES = [
    { id: 'sleeve-cheetah', kind: 'sleeve', name: 'Cheetah Print', price: 60, tier: 'animal', accent: '#d9a13b', desc: 'Golden-amber card back with dark cheetah spots.' },
    { id: 'sleeve-cheetah-pink', kind: 'sleeve', name: 'Pink & Black Cheetah', price: 75, tier: 'animal', accent: '#ff4fb3', desc: 'Hot pink card back with crisp black cheetah spots.' },
    { id: 'sleeve-cheetah-charcoal', kind: 'sleeve', name: 'Charcoal & Black Cheetah', price: 75, tier: 'animal', accent: '#8b909c', desc: 'Charcoal card back with glossy jet-black cheetah spots.' },
    { id: 'sleeve-leopard', kind: 'sleeve', name: 'Leopard Print', price: 60, tier: 'animal', accent: '#c8923a', desc: 'Golden-tan card back with dark leopard rosettes.' },
    { id: 'sleeve-tiger', kind: 'sleeve', name: 'Tiger Stripe', price: 60, tier: 'animal', accent: '#e0762a', desc: 'Burnt-orange card back with bold tiger stripes.' },
    { id: 'sleeve-zebra', kind: 'sleeve', name: 'Zebra Stripe', price: 60, tier: 'animal', accent: '#d8d3c8', desc: 'Cream card back with charcoal zebra stripes.' },
    { id: 'sleeve-cowhide', kind: 'sleeve', name: 'Cowhide', price: 60, tier: 'animal', accent: '#e9e2d0', desc: 'Cream card back with playful black cowhide patches. Moo!' },
    { id: 'sleeve-giraffe', kind: 'sleeve', name: 'Giraffe Print', price: 60, tier: 'animal', accent: '#d8a64a', desc: 'Sandy-gold card back with warm brown giraffe patches.' },
    // COD-399: pink & charcoal variants
    { id: 'sleeve-zebra-pink', kind: 'sleeve', name: 'Pink & Black Zebra', price: 75, tier: 'animal', accent: '#ff4fb3', desc: 'Hot pink card back with deep black zebra stripes.' },
    { id: 'sleeve-zebra-charcoal', kind: 'sleeve', name: 'Charcoal & Black Zebra', price: 75, tier: 'animal', accent: '#8b909c', desc: 'Charcoal card back with deep black zebra stripes.' },
    { id: 'sleeve-tiger-pink', kind: 'sleeve', name: 'Pink & Black Tiger', price: 75, tier: 'animal', accent: '#ff4fb3', desc: 'Hot pink card back with deep black tiger stripes.' },
    { id: 'sleeve-tiger-charcoal', kind: 'sleeve', name: 'Charcoal & Black Tiger', price: 75, tier: 'animal', accent: '#8b909c', desc: 'Charcoal card back with deep black tiger stripes.' },
    { id: 'sleeve-leopard-pink', kind: 'sleeve', name: 'Pink & Black Leopard', price: 75, tier: 'animal', accent: '#ff4fb3', desc: 'Hot pink card back with deep black leopard rosettes.' },
    { id: 'sleeve-leopard-charcoal', kind: 'sleeve', name: 'Charcoal & Black Leopard', price: 75, tier: 'animal', accent: '#8b909c', desc: 'Charcoal card back with deep black leopard rosettes.' },
    { id: 'sleeve-cowhide-pink', kind: 'sleeve', name: 'Pink & Black Cowhide', price: 75, tier: 'animal', accent: '#ff4fb3', desc: 'Hot pink card back with deep black cowhide patches.' },
    { id: 'sleeve-cowhide-charcoal', kind: 'sleeve', name: 'Charcoal & Black Cowhide', price: 75, tier: 'animal', accent: '#8b909c', desc: 'Charcoal card back with deep black cowhide patches.' },
    { id: 'sleeve-giraffe-pink', kind: 'sleeve', name: 'Pink & Black Giraffe', price: 75, tier: 'animal', accent: '#ff4fb3', desc: 'Hot pink card back with deep black giraffe patches.' },
    { id: 'sleeve-giraffe-charcoal', kind: 'sleeve', name: 'Charcoal & Black Giraffe', price: 75, tier: 'animal', accent: '#8b909c', desc: 'Charcoal card back with deep black giraffe patches.' },
    { id: 'sleeve-chasing-rgb', kind: 'sleeve', name: 'Chasing RGB', price: 150, tier: 'rgb', accent: '#ff3df0', desc: 'Obsidian card back with a rainbow RGB glow chasing around the edge.' }
  ];
  // Keep each animal's classic / pink / charcoal variants next to each other.
  var ANIMAL_ORDER = ['cheetah', 'leopard', 'tiger', 'zebra', 'cowhide', 'giraffe'];
  function animalRank(it) {
    var p = it.id.split('-'), a = ANIMAL_ORDER.indexOf(p[1]);
    return a === -1 ? 99 : a * 3 + (p[2] === 'pink' ? 1 : p[2] === 'charcoal' ? 2 : 0);
  }
  [WEDGES, SLEEVES].forEach(function (l) { l.sort(function (a, b) { return animalRank(a) - animalRank(b); }); });
  var ALL = WEDGES.concat(SLEEVES);
  var BY_ID = {}; ALL.forEach(function (i) { BY_ID[i.id] = i; });
  // native animal names -> used only to detect duplicates if a later bundle adds the same item
  function norm(s) { return String(s || '').toLowerCase().replace(/print|stripe|pattern/g, '').replace(/[^a-z&]+/g, ' ').trim(); }

  // ---------------- storage ----------------
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function state() {
    var s = {};
    try { s = JSON.parse(ls(KEY) || '{}') || {}; } catch (e) { s = {}; }
    return {
      owned: Array.isArray(s.owned) ? s.owned.filter(function (x) { return BY_ID[x]; }) : [],
      spent: Math.max(0, Math.floor(Number(s.spent) || 0)),
      wedge: BY_ID[s.wedge] && BY_ID[s.wedge].kind === 'wedge' ? s.wedge : null,
      sleeve: BY_ID[s.sleeve] && BY_ID[s.sleeve].kind === 'sleeve' ? s.sleeve : null
    };
  }
  function save(s) { lsSet(KEY, JSON.stringify(s)); }
  function profile() { try { return JSON.parse(ls(PROFILE) || 'null') || {}; } catch (e) { return {}; } }
  // Storm Points already spent on 3D Chibi Characters (their own ledger hs_3d_characters_v1), read-only here.
  function charSpent() {
    try {
      var c = JSON.parse(ls('hs_3d_characters_v1') || 'null');
      var led = c && c.ledger && typeof c.ledger === 'object' ? c.ledger : {};
      var t = 0; Object.keys(led).forEach(function (k) { t += Math.max(0, Math.floor(Number(led[k] && led[k].price) || 0)); });
      return t;
    } catch (e) { return 0; }
  }
  function balance() { return Math.max(0, Math.floor(Number(profile().points) || 0) - state().spent - charSpent()); }

  // ---------------- real animal-print textures (COD-396) ----------------
  var TEX_BASE = '/heapstorm/skins-pack/textures/';
  var REAL_TEX = {
    'animal-cheetah': 'cheetah', 'animal-cheetah-pink': 'cheetah-pink', 'animal-cheetah-charcoal': 'cheetah-charcoal',
    'animal-leopard': 'leopard', 'animal-tiger': 'tiger', 'animal-zebra': 'zebra', 'animal-cowhide': 'cowhide', 'animal-giraffe': 'giraffe',
    'sleeve-cheetah': 'cheetah', 'sleeve-cheetah-pink': 'cheetah-pink', 'sleeve-cheetah-charcoal': 'cheetah-charcoal',
    'sleeve-leopard': 'leopard', 'sleeve-tiger': 'tiger', 'sleeve-zebra': 'zebra', 'sleeve-cowhide': 'cowhide', 'sleeve-giraffe': 'giraffe',
    // COD-399
    'animal-zebra-pink': 'zebra-pink', 'animal-zebra-charcoal': 'zebra-charcoal', 'sleeve-zebra-pink': 'zebra-pink', 'sleeve-zebra-charcoal': 'zebra-charcoal',
    'animal-tiger-pink': 'tiger-pink', 'animal-tiger-charcoal': 'tiger-charcoal', 'sleeve-tiger-pink': 'tiger-pink', 'sleeve-tiger-charcoal': 'tiger-charcoal',
    'animal-leopard-pink': 'leopard-pink', 'animal-leopard-charcoal': 'leopard-charcoal', 'sleeve-leopard-pink': 'leopard-pink', 'sleeve-leopard-charcoal': 'leopard-charcoal',
    'animal-cowhide-pink': 'cowhide-pink', 'animal-cowhide-charcoal': 'cowhide-charcoal', 'sleeve-cowhide-pink': 'cowhide-pink', 'sleeve-cowhide-charcoal': 'cowhide-charcoal',
    'animal-giraffe-pink': 'giraffe-pink', 'animal-giraffe-charcoal': 'giraffe-charcoal', 'sleeve-giraffe-pink': 'giraffe-pink', 'sleeve-giraffe-charcoal': 'giraffe-charcoal'
  };
  // Native Store animal slices (Cheetah, Leopard, Tiger, Zebra, Cowhide, Giraffe) are drawn by the app bundle as
  // SVG <pattern id="...-animal-<name>-an"> blob tiles. Swap the pattern contents for the real texture image.
  function retileNative() {
    var pats = document.querySelectorAll('pattern[id$="-an"]');
    for (var i = 0; i < pats.length; i++) {
      var pat = pats[i];
      var m = /(animal-[a-z]+)-an$/.exec(pat.id);
      if (!m || !REAL_TEX[m[1]]) continue;
      var img = pat.querySelector(':scope > image[data-hs-real-tex]');
      // One copy of the print covers the whole slice / thumb. The pattern cell is the owner SVG's viewBox in user
      // units (not a 1x1 bounding box, which would squash the print to the box's aspect ratio).
      var vb = pat.ownerSVGElement && pat.ownerSVGElement.viewBox.baseVal;
      var w = String((vb && vb.width) || 110), h = String((vb && vb.height) || 80);
      if (img && pat.children.length === 1 && img.getAttribute('width') === w && img.getAttribute('height') === h) continue;
      pat.setAttribute('patternUnits', 'userSpaceOnUse');
      pat.setAttribute('patternContentUnits', 'userSpaceOnUse');
      pat.setAttribute('width', w); pat.setAttribute('height', h);
      pat.removeAttribute('patternTransform');
      while (pat.firstChild) pat.removeChild(pat.firstChild);
      img = document.createElementNS(SVGNS, 'image');
      img.setAttribute('data-hs-real-tex', REAL_TEX[m[1]]);
      img.setAttribute('href', TEX_BASE + REAL_TEX[m[1]] + '.webp');
      img.setAttribute('width', w); img.setAttribute('height', h);
      img.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      pat.appendChild(img);
    }
  }

  // ---------------- patterns ----------------
  function grain(id) {
    return '<filter id="' + id + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>';
  }
  var CHEETAH_SPOTS = [[18, 16, 6, 4.5, -20], [52, 10, 4.5, 5.5, 15], [88, 22, 6.5, 4.5, 30], [34, 44, 5, 6, -10], [70, 52, 6, 4.5, 25],
    [106, 60, 5, 5.5, 0], [12, 70, 5.5, 4, 40], [50, 80, 6, 4, -30], [90, 84, 4.5, 5, 10]];
  function cheetahTile(base, spot, gloss) {
    var s = '<rect width="120" height="90" fill="' + base + '"/>';
    CHEETAH_SPOTS.forEach(function (p) {
      s += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="' + p[2] + '" ry="' + p[3] + '" fill="' + spot + '" transform="rotate(' + p[4] + ' ' + p[0] + ' ' + p[1] + ')"/>';
      if (gloss) s += '<ellipse cx="' + (p[0] - p[2] * 0.3) + '" cy="' + (p[1] - p[3] * 0.35) + '" rx="' + (p[2] * 0.35) + '" ry="' + (p[3] * 0.22) + '" fill="#ffffff" fill-opacity="0.16" transform="rotate(' + p[4] + ' ' + p[0] + ' ' + p[1] + ')"/>';
    });
    s += '<circle cx="72" cy="30" r="2.6" fill="' + spot + '"/><circle cx="26" cy="28" r="2.2" fill="' + spot + '"/>';
    return s;
  }
  function leopardTile() {
    var R = function (x, y, s, rot) {
      return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + s + ')"><path d="M-9 -2 C-10 -8 -3 -10 1 -8 C7 -10 11 -4 8 1 C10 6 4 10 -1 8 C-6 10 -11 5 -9 -2Z" fill="none" stroke="#2a1a0c" stroke-opacity=".85" stroke-width="3.2"/><ellipse rx="3.2" ry="2.6" fill="#8a5a22" fill-opacity=".55"/></g>';
    };
    return '<rect width="140" height="110" fill="#c69a55"/>' + R(24, 22, 1, 10) + R(78, 16, .85, -25) + R(120, 44, 1, 40) + R(46, 64, .9, 60) + R(96, 80, 1, -15) + R(14, 92, .8, 30) + R(132, 100, .7, 0);
  }
  function tigerTile() {
    var st = function (d, o) { return '<path d="' + d + '" fill="#1a0f08" fill-opacity="' + o + '"/>'; };
    return '<rect width="150" height="120" fill="#c9651f"/>' +
      st('M8 0 C14 18 6 34 16 52 C10 60 12 66 6 74 L20 70 C22 56 16 40 22 24 C20 14 18 6 20 0Z', .85) +
      st('M52 120 C48 100 58 86 50 66 C56 58 52 50 58 42 L44 48 C42 64 50 80 42 98 C46 108 46 114 44 120Z', .85) +
      st('M96 0 C90 14 100 30 92 46 C98 54 94 62 100 70 L86 64 C84 50 92 36 86 18 C88 10 90 4 88 0Z', .82) +
      st('M132 120 C138 104 128 90 136 74 C130 66 134 58 128 50 L142 56 C144 70 136 86 142 104Z', .85) +
      st('M70 30 C76 34 80 32 84 28 C80 36 74 38 70 30Z', .6);
  }
  function zebraTile() {
    var st = function (d) { return '<path d="' + d + '" fill="#1b1b1f" fill-opacity=".9"/>'; };
    return '<g transform="rotate(18 60 60)"><rect x="-40" y="-40" width="200" height="200" fill="#e6e1d6"/>' +
      st('M6 -20 C12 20 2 40 12 62 C6 84 14 100 8 140 L24 140 C28 100 20 82 26 60 C18 40 26 20 20 -20Z') +
      st('M46 -20 C40 22 52 40 44 60 C52 82 42 100 48 140 L60 140 C56 100 64 80 56 60 C64 40 54 20 58 -20Z') +
      st('M84 -20 C92 18 80 42 90 64 C82 84 92 102 86 140 L100 140 C104 100 96 82 102 62 C94 42 104 20 98 -20Z') + '</g>';
  }
  function cowhideTile() {
    return '<rect width="180" height="140" fill="#efe9dc"/>' +
      '<path d="M10 20 C30 4 62 8 70 26 C80 44 60 60 40 58 C18 58 0 40 10 20Z" fill="#1c1a1a"/>' +
      '<path d="M110 10 C130 0 165 6 172 26 C178 44 150 52 132 46 C112 40 96 20 110 10Z" fill="#232020"/>' +
      '<path d="M96 78 C112 62 150 66 160 86 C170 106 140 126 118 120 C98 114 82 92 96 78Z" fill="#1c1a1a"/>' +
      '<path d="M4 92 C18 80 44 84 50 100 C56 116 30 132 14 126 C0 120 -8 102 4 92Z" fill="#232020"/>';
  }
  function giraffeTile() {
    var p = function (d) { return '<path d="' + d + '" fill="#8a5424" fill-opacity=".9" stroke="#e9c27a" stroke-width="3" stroke-linejoin="round"/>'; };
    return '<rect width="150" height="120" fill="#d8a64a"/>' +
      p('M8 8 L40 4 L46 30 L30 40 L6 32Z') + p('M62 10 L96 6 L104 26 L88 40 L60 32Z') + p('M118 14 L146 10 L148 40 L124 44Z') +
      p('M20 54 L50 50 L56 78 L34 90 L14 76Z') + p('M74 56 L104 52 L110 80 L86 92 L68 78Z') + p('M124 60 L148 58 L146 92 L120 90Z') +
      p('M40 100 L70 96 L74 120 L36 120Z') + p('M92 102 L120 100 L122 120 L90 120Z');
  }
  var TILES = {
    'animal-cheetah-pink': { w: 120, h: 90, body: cheetahTile('#ff4fb3', '#0c0c0e', false) },
    'animal-cheetah-charcoal': { w: 120, h: 90, body: cheetahTile('#3a3e48', '#050507', true) },
    'sleeve-cheetah': { w: 120, h: 90, body: cheetahTile('#c9902f', '#1d120a', false) },
    'sleeve-cheetah-pink': { w: 120, h: 90, body: cheetahTile('#ff4fb3', '#0c0c0e', false) },
    'sleeve-cheetah-charcoal': { w: 120, h: 90, body: cheetahTile('#3a3e48', '#050507', true) },
    'sleeve-leopard': { w: 140, h: 110, body: leopardTile() },
    'sleeve-tiger': { w: 150, h: 120, body: tigerTile() },
    'sleeve-zebra': { w: 120, h: 120, body: zebraTile() },
    'sleeve-cowhide': { w: 180, h: 140, body: cowhideTile() },
    'sleeve-giraffe': { w: 150, h: 120, body: giraffeTile() },
    'sleeve-chasing-rgb': { w: 100, h: 150, body: '<rect width="100" height="150" fill="#0d0f16"/><circle cx="50" cy="75" r="30" fill="none" stroke="#ff3df0" stroke-opacity=".55" stroke-width="3"/><circle cx="50" cy="75" r="20" fill="none" stroke="#00d4ff" stroke-opacity=".55" stroke-width="3"/><path d="M52 52 L38 78 L49 78 L46 98 L62 70 L51 70Z" fill="#ffe600" fill-opacity=".9"/>' }
  };
  var FRAMES = {
    'sleeve-cheetah': '#f2c144', 'sleeve-cheetah-pink': '#ffd1ec', 'sleeve-cheetah-charcoal': '#9aa0ad', 'sleeve-leopard': '#e0b766',
    'sleeve-tiger': '#ffb347', 'sleeve-zebra': '#f1f1f1', 'sleeve-cowhide': '#d9b48a', 'sleeve-giraffe': '#f0c46a', 'sleeve-zebra-pink': '#ffd1ec', 'sleeve-zebra-charcoal': '#9aa0ad', 'sleeve-tiger-pink': '#ffd1ec', 'sleeve-tiger-charcoal': '#9aa0ad', 'sleeve-leopard-pink': '#ffd1ec', 'sleeve-leopard-charcoal': '#9aa0ad', 'sleeve-cowhide-pink': '#ffd1ec', 'sleeve-cowhide-charcoal': '#9aa0ad', 'sleeve-giraffe-pink': '#ffd1ec', 'sleeve-giraffe-charcoal': '#9aa0ad', 'sleeve-chasing-rgb': '#ffffff'
  };

  function ensureDefs() {
    if (document.getElementById('hs-sp-defs')) return;
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.id = 'hs-sp-defs';
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    var d = '<defs>' + grain('hs-sp-grain');
    d += '<linearGradient id="hs-sp-rgb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2d55"/><stop offset=".2" stop-color="#ffe600"/><stop offset=".4" stop-color="#34c759"/><stop offset=".6" stop-color="#00d4ff"/><stop offset=".8" stop-color="#5856d6"/><stop offset="1" stop-color="#ff2fd0"/></linearGradient>';
    svg.innerHTML = d + '</defs>';
    (document.body || document.documentElement).appendChild(svg);
  }
  // Sleeve art pattern, created only when a sleeve is actually worn so unused prints are never downloaded.
  function ensurePattern(id) {
    ensureDefs();
    if (document.getElementById('hs-sp-pat-' + id)) return;
    var t = TILES[id], d;
    if (REAL_TEX[id]) {
      // pattern cell == the 90x140 art area of the 100x150 card: one cropped, un-warped copy of the print
      d = '<pattern id="hs-sp-pat-' + id + '" x="5" y="5" width="90" height="140" patternUnits="userSpaceOnUse">' +
        '<image href="' + TEX_BASE + REAL_TEX[id] + '.webp" width="90" height="140" preserveAspectRatio="xMidYMid slice"/></pattern>';
    } else {
      d = '<pattern id="hs-sp-pat-' + id + '" width="' + t.w + '" height="' + t.h + '" patternUnits="userSpaceOnUse">' + t.body +
        '<rect width="' + t.w + '" height="' + t.h + '" filter="url(#hs-sp-grain)" opacity="0.10"/></pattern>';
    }
    document.querySelector('#hs-sp-defs > defs').insertAdjacentHTML('beforeend', d);
  }

  // ---------------- card backs ----------------
  function skinCardBack(svg, sleeve) {
    if (svg.getAttribute('data-hs-sp') === sleeve) return;
    ensurePattern(sleeve);
    // drop old layer
    var old = svg.querySelector(':scope > .hs-sp-layer');
    if (old) old.remove();
    svg.setAttribute('data-hs-sp', sleeve);
    svg.classList.add('hs-sp-skinned');
    var g = document.createElementNS(SVGNS, 'g');
    g.setAttribute('class', 'hs-sp-layer');
    var frame = FRAMES[sleeve] || '#f2c144';
    var rgb = sleeve === 'sleeve-chasing-rgb';
    g.innerHTML =
      '<rect x="1.5" y="1.5" width="97" height="147" rx="11" fill="#0e1424" stroke="' + (rgb ? 'url(#hs-sp-rgb)' : frame) + '" stroke-width="3"/>' +
      '<rect x="5" y="5" width="90" height="140" rx="8" fill="url(#hs-sp-pat-' + sleeve + ')"/>' +
      '<rect x="5" y="5" width="90" height="140" rx="8" fill="none" stroke="#ffffff" stroke-opacity=".22" stroke-width="1.2"/>' +
      (rgb ? '<rect class="hs-sp-rgb-chase" x="2.5" y="2.5" width="95" height="145" rx="10" fill="none" stroke="url(#hs-sp-rgb)" stroke-width="4" stroke-dasharray="26 14" pathLength="200"/>' +
             '<rect class="hs-sp-rgb-glow" x="1.5" y="1.5" width="97" height="147" rx="11" fill="none" stroke="url(#hs-sp-rgb)" stroke-width="6" stroke-opacity=".55"/>' : '');
    svg.appendChild(g);
  }
  function unskinCardBack(svg) {
    var old = svg.querySelector(':scope > .hs-sp-layer');
    if (old) old.remove();
    svg.removeAttribute('data-hs-sp');
    svg.classList.remove('hs-sp-skinned');
  }
  function applySleeves(sleeve) {
    var backs = document.querySelectorAll('svg.card.back');
    for (var i = 0; i < backs.length; i++) {
      // Store previews must keep showing their own art, never the equipped sleeve
      if (sleeve && !backs[i].closest('.store-grid')) skinCardBack(backs[i], sleeve); else if (backs[i].hasAttribute('data-hs-sp')) unskinCardBack(backs[i]);
    }
    var root = document.documentElement;
    if (sleeve) {
      root.classList.add('hs-sp-sleeve');
      var url = patternDataUrl(sleeve);
      if (root.style.getPropertyValue('--hs-sp-deck') !== url) root.style.setProperty('--hs-sp-deck', url);
      root.style.setProperty('--hs-sp-frame', FRAMES[sleeve] || '#f2c144');
      root.classList.toggle('hs-sp-sleeve-rgb', sleeve === 'sleeve-chasing-rgb');
    } else {
      root.classList.remove('hs-sp-sleeve', 'hs-sp-sleeve-rgb');
    }
  }
  var urlCache = {};
  function patternDataUrl(id) {
    if (urlCache[id]) return urlCache[id];
    if (REAL_TEX[id]) return (urlCache[id] = 'url("' + TEX_BASE + REAL_TEX[id] + '.webp")');
    var t = TILES[id];
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + t.w + '" height="' + t.h + '" viewBox="0 0 ' + t.w + ' ' + t.h + '">' + t.body + '</svg>';
    return (urlCache[id] = 'url("data:image/svg+xml;utf8,' + encodeURIComponent(s) + '")');
  }

  // ---------------- personal wedge slice ----------------
  function applyWedge(wedge) {
    var slices = document.querySelectorAll('svg.table-wedges > g.wedge-slice');
    for (var i = 0; i < slices.length; i++) {
      var g = slices[i];
      var mine = i === 0; // the wedge renderer rotates the seat list so the local player is first
      var layer = g.querySelector(':scope > .hs-sp-wedge');
      if (mine && wedge) {
        if (!layer) {
          layer = document.createElementNS(SVGNS, 'image');
          layer.setAttribute('class', 'hs-sp-wedge');
          layer.setAttribute('x', '0'); layer.setAttribute('y', '0');
          layer.setAttribute('width', '100%'); layer.setAttribute('height', '100%');
          layer.setAttribute('preserveAspectRatio', 'xMidYMid slice');
          g.appendChild(layer);
        }
        var href = TEX_BASE + REAL_TEX[wedge] + '.webp';
        if (layer.getAttribute('href') !== href) layer.setAttribute('href', href);
        g.classList.add('hs-sp-wedge-on');
      } else if (layer) {
        layer.remove();
        g.classList.remove('hs-sp-wedge-on');
      }
    }
    // home screen store card preview
    var prev = document.querySelector('.home-store-card .hsc-wedge');
    if (prev) {
      var pv = prev.querySelector('.hs-sp-prev');
      if (wedge) {
        if (!pv) { pv = document.createElement('span'); pv.className = 'hs-sp-prev'; prev.appendChild(pv); }
        var bg = patternDataUrl(wedge);
        if (pv.getAttribute('data-hs-id') !== wedge) { pv.setAttribute('data-hs-id', wedge); pv.style.backgroundImage = bg; }
      } else if (pv) pv.remove();
    }
    syncHomeNames();
  }
  function equippedName(kind) { var id = state()[kind]; return id ? BY_ID[id].name : null; }
  // Home Store card caption: the app only knows its own items, so show the pack names when they are equipped.
  function syncHomeNames() {
    var small = document.querySelector('.home-store-card .hsc-info > small:not(.hs-sp-names)');
    if (!small) return;
    var mine = small.parentNode.querySelector('.hs-sp-names');
    var sl = equippedName('sleeve'), we = equippedName('wedge');
    small.classList.toggle('hs-sp-hide', !!(sl || we));
    if (!sl && !we) { if (mine) mine.remove(); return; }
    if (!mine) { mine = document.createElement('small'); mine.className = 'hs-sp-names'; small.parentNode.appendChild(mine); }
    var nat = small.textContent.split(' · ');
    var txt = (sl || nat[0]) + ' · ' + (we || nat[1] || '');
    if (mine.textContent !== txt) mine.textContent = txt;
  }

  // Art area of the equipped card back as a drawable for the other table view (null = default back).
  function sleeveImage(cb) {
    var id = state().sleeve;
    var draw = function (src, sx, sy, sw, sh) {
      var cv = document.createElement('canvas'); cv.width = 368; cv.height = 568; // 92:142
      var g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
      g.drawImage(src, sx, sy, sw, sh, 0, 0, 368, 568); cb(cv);
    };
    var load = function (url, done) { var im = new Image(); im.onload = function () { done(im); }; im.onerror = function () { cb(null); }; im.src = url; };
    if (id && REAL_TEX[id]) {
      load(TEX_BASE + REAL_TEX[id] + '.webp', function (im) { var w = im.naturalHeight * 92 / 142; draw(im, (im.naturalWidth - w) / 2, 0, w, im.naturalHeight); });
      return;
    }
    if (id) { load(patternDataUrl(id).slice(5, -2), function (im) { draw(im, 0, 0, im.naturalWidth, im.naturalHeight); }); return; }
    cb(null); // the app's own sleeves leave the draw pile on the default back in 2D as well
  }
  var sleeveSig = null;
  function announceSleeve() {
    var sig = state().sleeve || 'default';
    if (sig === sleeveSig) return;
    sleeveSig = sig;
    window.dispatchEvent(new CustomEvent('hs-sleeve-change'));
  }

  // ---------------- store ----------------
  function nativeNames(grid) {
    var names = [];
    grid.querySelectorAll(':scope > .store-item:not(.hs-sp-item) .store-name').forEach(function (n) {
      var c = n.cloneNode(true); var t = c.querySelector('.tier'); if (t) t.remove();
      names.push(norm(c.textContent));
    });
    return names;
  }
  function activeTab(modal) {
    var on = modal.querySelector('.store-tabs button.on');
    var t = on ? on.textContent : '';
    if (/sleeve/i.test(t)) return 'sleeve';
    if (/wedge|background|table/i.test(t)) return 'wedge';
    return null;
  }
  function previewHtml(item) {
    var rgb = item.id === 'sleeve-chasing-rgb';
    if (rgb) {
      ensurePattern(item.id);
      return '<svg class="hs-sp-thumb" viewBox="0 0 100 150" width="54" height="81" aria-hidden="true">' +
        '<rect x="1.5" y="1.5" width="97" height="147" rx="11" fill="#0e1424" stroke="url(#hs-sp-rgb)" stroke-width="3"/>' +
        '<rect x="5" y="5" width="90" height="140" rx="8" fill="url(#hs-sp-pat-' + item.id + ')"/>' +
        '<rect class="hs-sp-rgb-chase" x="2.5" y="2.5" width="95" height="145" rx="10" fill="none" stroke="url(#hs-sp-rgb)" stroke-width="4" stroke-dasharray="26 14" pathLength="200"/></svg>';
    }
    var img = '<img alt="" loading="lazy" decoding="async" draggable="false" src="' + TEX_BASE + REAL_TEX[item.id] + '.webp"';
    return item.kind === 'sleeve'
      ? '<span class="hs-sp-thumb hs-sp-card" style="--hs-sp-f:' + FRAMES[item.id] + '">' + img + '></span>'
      : img + ' class="hs-sp-thumb hs-sp-slice">';
  }
  // ---------- My Locker: the same Store lists, showing only what you own ----------
  var lockerOn = false;
  function syncLocker(modal) {
    var head = modal.querySelector('.store-head'), bal = head && head.querySelector('.store-bal');
    if (!bal) return;
    var b = head.querySelector('.hs-sp-locker-btn');
    if (!b) {
      lockerOn = false; // a freshly opened Store always starts on the full catalogue
      b = document.createElement('button');
      b.type = 'button'; b.className = 'hs-sp-locker-btn'; b.textContent = 'My Locker';
      b.title = 'Show only the sleeves and wedges you own';
      b.addEventListener('click', function () {
        lockerOn = !lockerOn; syncLocker(modal);
        var g = modal.querySelector('.store-grid'); if (g) g.scrollTop = 0;
      });
      head.insertBefore(b, bal);
    }
    if (b.getAttribute('aria-pressed') !== String(lockerOn)) b.setAttribute('aria-pressed', String(lockerOn));
    if (modal.classList.contains('hs-sp-locker') !== lockerOn) modal.classList.toggle('hs-sp-locker', lockerOn);
  }
  // Store copy never mentions the table view mode; the character panel is rendered by another module.
  function tidyStoreText() {
    var roots = document.querySelectorAll('.store-modal .hs3d-store-tab, .store-modal .hs3d-char-panel');
    for (var i = 0; i < roots.length; i++) {
      var w = document.createTreeWalker(roots[i], NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) {
        var t = n.nodeValue.replace(/3D version of the/g, 'Matches the').replace(/3D stand-in for the/g, 'Pairs with the')
          .replace(/\b(?:Wide )?3D\s*/g, '').replace(/(Available: ⚡ )\d+/, '$1' + balance());
        if (t !== n.nodeValue) n.nodeValue = t;
      }
    }
  }
  function renderStore() {
    var modal = document.querySelector('.store-modal');
    if (!modal) return;
    ensureDefs();
    var grid = modal.querySelector('.store-grid');
    if (!grid) return;
    var tab = activeTab(modal);
    if (modal.classList.contains('hs3d-chars-open')) tab = null;
    var st = state();
    var bal = balance();
    var prof = profile();
    syncLocker(modal);

    // balance display = native points - pack ledger
    var balEl = modal.querySelector('.store-bal');
    if (balEl && st.spent + charSpent() > 0) {
      var want = '⚡ ' + bal + ' pts';
      if (balEl.textContent !== want) balEl.textContent = want;
    }

    var list = tab === 'sleeve' ? SLEEVES : tab === 'wedge' ? WEDGES : [];
    var names = nativeNames(grid);
    list = list.filter(function (it) {
      // zero duplicates: skip if the bundle itself already lists this id or name
      if (grid.querySelector('[data-native-id="' + it.id + '"]')) return false;
      return names.indexOf(norm(it.name)) === -1;
    });
    var sig = tab + '|' + list.map(function (i) { return i.id; }).join(',') + '|' + st.owned.join(',') + '|' + st.wedge + '|' + st.sleeve + '|' + prof.sleeveId + '|' + prof.wedgeId + '|' + bal;
    var existing = grid.querySelectorAll(':scope > .hs-sp-item');
    if (grid.getAttribute('data-hs-sp-sig') === sig && existing.length === list.length) { syncNativeEquipped(modal, st); guardNativeButtons(modal, bal); return; }
    existing.forEach(function (e) { e.remove(); });
    grid.setAttribute('data-hs-sp-sig', sig);
    var anchor = grid.firstChild;
    list.forEach(function (it) {
      var owned = st.owned.indexOf(it.id) !== -1;
      var eq = it.kind === 'sleeve' ? st.sleeve === it.id : st.wedge === it.id;
      var div = document.createElement('div');
      div.className = 'store-item hs-sp-item' + (it.kind === 'wedge' ? ' is-wedge' : '') + (eq ? ' eq' : '');
      div.setAttribute('data-hs-sp-id', it.id);
      var act = eq ? '<button class="mini on" disabled>Equipped ✓</button>'
        : owned ? '<button class="mini" data-hs-sp-act="equip">Equip</button>'
        : '<button class="mini buy' + (bal >= it.price ? '' : ' locked') + '" data-hs-sp-act="buy"' + (bal >= it.price ? '' : ' disabled') + '>Buy · ⚡ ' + it.price + '</button>';
      div.innerHTML = '<div class="store-prev">' + previewHtml(it) + '</div>' +
        '<div class="store-info"><div class="store-name">' + it.name + ' <span class="tier t-' + it.tier + '">' + it.tier + '</span></div>' +
        '<div class="store-desc">' + it.desc + '</div></div>' +
        '<div class="store-act">' + act + '</div>';
      grid.insertBefore(div, anchor);
    });
    // tab counts
    modal.querySelectorAll('.store-tabs button').forEach(function (b) {
      var m = /^(.*\()(\d+)(\).*)$/.exec(b.getAttribute('data-hs-sp-base') || b.textContent);
      if (!m) return;
      if (!b.getAttribute('data-hs-sp-base')) b.setAttribute('data-hs-sp-base', b.textContent);
      var extra = /sleeve/i.test(m[1]) ? SLEEVES.length : WEDGES.length;
      // recount extras actually shown is complex across tabs; use catalog size minus duplicates by name
      var txt = m[1] + (Number(m[2]) + extra) + m[3];
      if (b.textContent !== txt && b.getAttribute('data-hs-sp-base')) b.textContent = txt;
    });
    syncNativeEquipped(modal, st);
    guardNativeButtons(modal, bal);
  }
  function syncNativeEquipped(modal, st) {
    var grid = modal.querySelector('.store-grid');
    if (!grid) return;
    // when a pack skin overrides a slot, the native "Equipped" item of that slot becomes re-equippable
  modal.classList.toggle('hs-sp-wedge-override', !!st.wedge);
  modal.classList.toggle('hs-sp-sleeve-override', !!st.sleeve);
  grid.querySelectorAll(':scope > .store-item:not(.hs-sp-item).eq .store-act button').forEach(function (nb) {
    var kind = nb.closest('.store-item').classList.contains('is-wedge') ? 'wedge' : 'sleeve';
    var over = kind === 'wedge' ? !!st.wedge : !!st.sleeve;
    if (over) {
      if (!nb.hasAttribute('data-hs-sp-native')) { nb.setAttribute('data-hs-sp-native', nb.textContent); nb.textContent = 'Equip'; }
      nb.disabled = false;
      nb.classList.add('hs-sp-reequip');
    } else if (nb.hasAttribute('data-hs-sp-native')) {
      nb.textContent = nb.getAttribute('data-hs-sp-native');
      nb.removeAttribute('data-hs-sp-native');
      nb.classList.remove('hs-sp-reequip');
      nb.disabled = true;
    }
  });
  }
  function guardNativeButtons(modal, bal) {
    modal.querySelectorAll('.store-grid > .store-item:not(.hs-sp-item) .store-act button.buy').forEach(function (b) {
      var m = /(\d+)/.exec(b.textContent || '');
      if (!m) return;
      var price = Number(m[1]);
      if (price > bal && !b.disabled) { b.disabled = true; b.classList.add('locked', 'hs-sp-guard'); }
      else if (price <= bal && b.classList.contains('hs-sp-guard')) { b.disabled = false; b.classList.remove('locked', 'hs-sp-guard'); }
    });
  }
  function toast(msg) {
    var t = document.getElementById('hs-sp-toast');
    if (!t) { t = document.createElement('div'); t.id = 'hs-sp-toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function buy(id) {
    var it = BY_ID[id]; if (!it) return;
    var st = state();
    if (st.owned.indexOf(id) !== -1) return equip(id);
    if (balance() < it.price) { toast('Not enough Storm Points (' + balance() + ' / ' + it.price + ')'); return; }
    st.owned.push(id);
    st.spent += it.price;
    if (it.kind === 'sleeve') st.sleeve = id; else st.wedge = id;
    save(st);
    toast('Unlocked & equipped ' + it.name + '!');
    schedule();
  }
  function equip(id) {
    var it = BY_ID[id]; if (!it) return;
    var st = state();
    if (st.owned.indexOf(id) === -1) return;
    if (it.kind === 'sleeve') st.sleeve = id; else st.wedge = id;
    save(st);
    schedule();
  }

  // Same rule as the app's own buttons: only a short, still tap counts (never the end of a drag or a long press).
  var press = null;
  document.addEventListener('pointerdown', function (e) { press = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
  function stillTap(e) {
    var p = press; press = null;
    return !!p && !e.button && performance.now() - p.t < 450 && Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 8;
  }
  function onActivate(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (e.type === 'pointerup' && !stillTap(e)) return;
    var b = t.closest('.hs-sp-item [data-hs-sp-act]');
    if (b) {
      e.preventDefault(); e.stopPropagation();
      var id = b.closest('.hs-sp-item').getAttribute('data-hs-sp-id');
      if (b.getAttribute('data-hs-sp-act') === 'buy') buy(id); else equip(id);
      return;
    }
    // Native store buy/equip in a slot clears ONLY that slot's pack override.
    var nb = t.closest('.store-modal .store-grid > .store-item:not(.hs-sp-item) .store-act button');
    if (nb && !nb.disabled) {
      var item = nb.closest('.store-item');
      var kind = item.classList.contains('is-wedge') ? 'wedge' : 'sleeve';
      if (nb.classList.contains('locked')) return;
      setTimeout(function () {
        var st = state();
        if (kind === 'wedge' && st.wedge) { st.wedge = null; save(st); }
        if (kind === 'sleeve' && st.sleeve) { st.sleeve = null; save(st); }
        schedule();
      }, 60);
      setTimeout(schedule, 600);
    }
  }
  document.addEventListener('pointerup', onActivate, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') onActivate(e); }, true);
  // The character panel does not know about pack purchases; stop it from spending points that are already gone.
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('.hs3d-char-act');
    var m = b && /^⚡ (\d+)$/.exec(b.textContent.trim());
    if (!m || Number(m[1]) <= balance()) return;
    e.preventDefault(); e.stopPropagation();
    toast('Not enough Storm Points (' + balance() + ' / ' + m[1] + ')');
  }, true);

  // ---------------- main loop ----------------
  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () { scheduled = false; try { refresh(); } catch (e) { console.warn('[skins-pack]', e); } }, 40);
  }
  function refresh() {
    ensureDefs();
    retileNative();
    var st = state();
    var spent = st.spent + charSpent();
    applySleeves(st.sleeve);
    applyWedge(st.wedge);
    renderStore();
    announceSleeve();
    var nav = document.querySelector('.store-nav');
    if (nav && spent > 0) {
      for (var k = 0; k < nav.childNodes.length; k++) {
        var n = nav.childNodes[k];
        if (n.nodeType === 3 && /^\s*\d+\s*$/.test(n.nodeValue) && n.nodeValue.trim() !== String(balance())) n.nodeValue = String(balance());
      }
    }
    if (spent > 0) {
      var want = String(balance());
      document.querySelectorAll('.hud-pts').forEach(function (el) {
        for (var k = 0; k < el.childNodes.length; k++) {
          var n = el.childNodes[k];
          if (n.nodeType === 3 && /\d/.test(n.nodeValue)) { var w = n.nodeValue.replace(/\d+/, want); if (n.nodeValue !== w) n.nodeValue = w; }
        }
      });
      document.querySelectorAll('button.big.alt').forEach(function (el) {
        if (el.textContent.indexOf('Storm Store') === -1) return;
        for (var k2 = 0; k2 < el.childNodes.length; k2++) {
          var n2 = el.childNodes[k2];
          if (n2.nodeType === 3 && /^\s*\d+\s*$/.test(n2.nodeValue) && n2.nodeValue.trim() !== want) n2.nodeValue = want;
        }
      });
    }
    var hp = document.querySelector('.home-store-card .hsc-pts');
    if (hp && spent > 0) { var w = '⚡ ' + balance() + ' pts'; if (hp.textContent !== w) hp.textContent = w; }
  }
  function boot() {
    new MutationObserver(function () { tidyStoreText(); schedule(); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'viewBox'] });
    window.addEventListener('storage', schedule);
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.HSSkinsPack = {
    state: state, balance: balance, buy: buy, equip: equip,
    wedges: WEDGES.map(function (w) { return w.id; }), sleeves: SLEEVES.map(function (s) { return s.id; }),
    refresh: refresh, equippedName: equippedName, sleeveImage: sleeveImage
  };
})();
