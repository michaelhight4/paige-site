/* Heapstorm: No Quarter — Host Table Background
 * Lets the room host put their own image on the card table for everyone in the room.
 * Strictly separate from each player's personal background (Store wedge in hs_profile_v1):
 * this module never writes hs_profile_v1 or calls the store endpoints.
 *
 * Online rooms: stored on the room by heapstorm-api (POST /rooms/:code/hostbg, host-only) and read back
 *   from every room snapshot (room.hostTableBg) that the game already fetches / refreshes via Realtime.
 * Vs-bots (local) games: stored locally under hs_host_table_bg_local.
 * 3D table: announces changes with window CustomEvent 'hs-host-bg-change' { detail: { url, fit } }.
 */
(function () {
  'use strict';
  if (window.__hsHostBgLoaded) return;
  window.__hsHostBgLoaded = true;

  var LOCAL_KEY = 'hs_host_table_bg_local';
  var MAX_W = 1024, MAX_H = 1024, TARGET_CHARS = 200000, HARD_CHARS = 390000;
  var WEDGE_NAMES = {
    slate: 'Slate Storm', crimson: 'Crimson Ember', indigo: 'Royal Indigo', emerald: 'Emerald Grove', solar: 'Solar Gold',
    cyber: 'Cyber Teal', underwater: 'Underwater', desert: 'Desert Temple', volcanic: 'Volcanic Forge', void: 'Starlit Void',
    forest: 'Enchanted Forest', 'q-belltowers': 'Starlit Belltowers', 'q-treasure': 'Abyssal Treasure', 'q-cult': 'Monolith Shrine',
    'q-seamonster': 'Kraken Bay', 'animal-cheetah': 'Cheetah', 'animal-leopard': 'Leopard Print', 'animal-tiger': 'Tiger Print',
    'animal-zebra': 'Zebra Print', 'animal-cowhide': 'Cowhide', 'animal-giraffe': 'Giraffe Print', 'chasing-rgb': 'Chasing RGB'
  };

  var rooms = {};          // code -> { you, hostId, bg, isTable }
  var applied = { sig: null };

  // ---------- built-in table skins (drawn as tiling SVG patterns, same art as the Store animal prints) ----------
  var SKINS = [
    { id: 'classic-green', name: 'Classic Green Felt / Off' },
    { id: 'animal-cheetah', name: 'Cheetah' },
    { id: 'animal-cheetah-pink', name: 'Pink & Black Cheetah' },
    { id: 'animal-cheetah-charcoal', name: 'Charcoal & Black Cheetah' },
    { id: 'animal-leopard', name: 'Leopard' },
    { id: 'animal-tiger', name: 'Tiger' },
    { id: 'animal-zebra', name: 'Zebra' },
    { id: 'animal-cowhide', name: 'Cowhide' },
    { id: 'animal-giraffe', name: 'Giraffe' },
    // COD-399: pink & charcoal variants of the other real animal prints
    { id: 'animal-zebra-pink', name: 'Pink & Black Zebra' },
    { id: 'animal-zebra-charcoal', name: 'Charcoal & Black Zebra' },
    { id: 'animal-tiger-pink', name: 'Pink & Black Tiger' },
    { id: 'animal-tiger-charcoal', name: 'Charcoal & Black Tiger' },
    { id: 'animal-leopard-pink', name: 'Pink & Black Leopard' },
    { id: 'animal-leopard-charcoal', name: 'Charcoal & Black Leopard' },
    { id: 'animal-cowhide-pink', name: 'Pink & Black Cowhide' },
    { id: 'animal-cowhide-charcoal', name: 'Charcoal & Black Cowhide' },
    { id: 'animal-giraffe-pink', name: 'Pink & Black Giraffe' },
    { id: 'animal-giraffe-charcoal', name: 'Charcoal & Black Giraffe' },
    { id: 'chasing-rgb', name: 'Chasing RGB' }
  ];
  var SKIN_MAP = {}; SKINS.forEach(function (s) { SKIN_MAP[s.id] = s; });
  function E(cx, cy, rx, ry, fill, op, rot) { return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '" fill-opacity="' + op + '"' + (rot ? ' transform="rotate(' + rot + ' ' + cx + ' ' + cy + ')"' : '') + '/>'; }
  function C(cx, cy, r, fill, op) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" fill-opacity="' + op + '"/>'; }
  function cheetah(base, s1, s2) {
    return { w: 120, h: 90, body: '<rect width="120" height="90" fill="' + base + '"/>' + E(18, 16, 6, 4.5, s1, .78, -20) + E(52, 10, 4.5, 5.5, s2, .75, 15) + E(88, 22, 6.5, 4.5, s1, .8, 30) + E(34, 44, 5, 6, s2, .75, -10) + E(70, 52, 6, 4.5, s1, .8, 25) + E(106, 60, 5, 5.5, s2, .75) + E(12, 70, 5.5, 4, s1, .78, 40) + E(50, 80, 6, 4, s2, .75, -30) + E(90, 84, 4.5, 5, s1, .75, 10) + C(72, 30, 2.6, s2, .6) + C(26, 28, 2.2, s1, .55) };
  }
  function skinTile(id) {
    var R = function (x, y, s, rot) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + s + ')"><path d="M-9 -2 C-10 -8 -3 -10 1 -8 C7 -10 11 -4 8 1 C10 6 4 10 -1 8 C-6 10 -11 5 -9 -2Z" fill="none" stroke="#2a1a0c" stroke-opacity=".8" stroke-width="3.2"/>' + E(0, 0, 3.2, 2.6, '#8a5a22', .55) + '</g>'; };
    switch (id) {
      case 'animal-cheetah': return cheetah('#c9902f', '#1d120a', '#241609');
      case 'animal-cheetah-pink': return cheetah('#f08ac0', '#0b0b0d', '#161618');
      case 'animal-cheetah-charcoal': return cheetah('#4a4d55', '#050506', '#101114');
      case 'animal-leopard': return { w: 140, h: 110, body: '<rect width="140" height="110" fill="#c69a55"/>' + R(24, 22, 1, 10) + R(78, 16, .85, -25) + R(120, 44, 1, 40) + R(46, 64, .9, 60) + R(96, 80, 1, -15) + R(14, 92, .8, 30) + R(132, 100, .7, 0) };
      case 'animal-tiger': return { w: 150, h: 120, body: '<rect width="150" height="120" fill="#c9651f"/><path d="M8 0 C14 18 6 34 16 52 C10 60 12 66 6 74 L20 70 C22 56 16 40 22 24 C20 14 18 6 20 0Z" fill="#1a0f08" fill-opacity=".82"/><path d="M52 120 C48 100 58 86 50 66 C56 58 52 50 58 42 L44 48 C42 64 50 80 42 98 C46 108 46 114 44 120Z" fill="#1a0f08" fill-opacity=".82"/><path d="M96 0 C90 14 100 30 92 46 C98 54 94 62 100 70 L86 64 C84 50 92 36 86 18 C88 10 90 4 88 0Z" fill="#1a0f08" fill-opacity=".8"/><path d="M132 120 C138 104 128 90 136 74 C130 66 134 58 128 50 L142 56 C144 70 136 86 142 104Z" fill="#1a0f08" fill-opacity=".82"/><path d="M70 30 C76 34 80 32 84 28 C80 36 74 38 70 30Z" fill="#1a0f08" fill-opacity=".6"/>' };
      case 'animal-zebra': return { w: 120, h: 120, rot: 18, body: '<rect width="120" height="120" fill="#e6e1d6"/><path d="M6 0 C12 20 2 40 12 62 C6 84 14 100 8 120 L24 120 C28 100 20 82 26 60 C18 40 26 20 20 0Z" fill="#1b1b1f" fill-opacity=".88"/><path d="M46 0 C40 22 52 40 44 60 C52 82 42 100 48 120 L60 120 C56 100 64 80 56 60 C64 40 54 20 58 0Z" fill="#1b1b1f" fill-opacity=".88"/><path d="M84 0 C92 18 80 42 90 64 C82 84 92 102 86 120 L100 120 C104 100 96 82 102 62 C94 42 104 20 98 0Z" fill="#1b1b1f" fill-opacity=".88"/><path d="M30 24 L40 30 L31 34Z M66 80 L78 86 L67 90Z M108 44 L118 50 L108 54Z" fill="#1b1b1f" fill-opacity=".7"/>' };
      case 'animal-cowhide': return { w: 180, h: 140, body: '<rect width="180" height="140" fill="#efe9dc"/><path d="M10 20 C30 4 62 8 70 26 C80 44 60 60 40 58 C18 58 0 40 10 20Z" fill="#17171a" fill-opacity=".88"/><path d="M110 10 C130 0 160 12 166 30 C172 48 150 56 132 50 C112 46 98 22 110 10Z" fill="#17171a" fill-opacity=".88"/><path d="M96 76 C112 64 140 70 150 88 C160 108 136 128 116 124 C94 120 82 90 96 76Z" fill="#17171a" fill-opacity=".88"/><path d="M14 90 C26 80 48 86 52 102 C56 118 36 132 22 126 C6 120 2 100 14 90Z" fill="#17171a" fill-opacity=".88"/>' + E(84, 44, 7, 5, '#17171a', .8, 20) + E(170, 110, 8, 5, '#17171a', .8, -30) };
      case 'animal-giraffe': return { w: 150, h: 120, body: '<rect width="150" height="120" fill="#e0b25a"/><path d="M8 8 L40 4 L46 30 L30 40 L6 32Z M60 14 L92 10 L98 36 L74 44 L56 32Z M110 6 L142 12 L138 38 L112 36Z M14 58 L44 52 L50 80 L24 90 L8 76Z M66 60 L100 56 L104 86 L78 94 L60 80Z M116 56 L146 62 L142 92 L114 88Z M40 100 L70 98 L72 120 L38 120Z M90 102 L124 100 L126 120 L88 120Z" fill="#8a4f1f" fill-opacity=".82" stroke="#e0b25a" stroke-width="2" stroke-linejoin="round"/>' };
      case 'chasing-rgb': return { w: 92, h: 92, body: '<rect width="92" height="92" fill="#14161d"/><path d="M0 0 H92 M0 46 H92 M0 0 V92 M46 0 V92" stroke="#ffffff" stroke-opacity=".05" stroke-width="2"/>' };
    }
    return null;
  }
  var skinUrlCache = {};
  // scale: tile size multiplier (felt uses ~1.6 so spots read well on the big table)
  // COD-396: real photographic animal-print textures (shared with the Store slices + card sleeves)
  var FELT_TILE = '420px 420px';
  var REAL_TEX = {
    'animal-cheetah': 'cheetah', 'animal-cheetah-pink': 'cheetah-pink', 'animal-cheetah-charcoal': 'cheetah-charcoal',
    'animal-leopard': 'leopard', 'animal-tiger': 'tiger', 'animal-zebra': 'zebra', 'animal-cowhide': 'cowhide', 'animal-giraffe': 'giraffe',
    'animal-zebra-pink': 'zebra-pink', 'animal-zebra-charcoal': 'zebra-charcoal', 'animal-tiger-pink': 'tiger-pink', 'animal-tiger-charcoal': 'tiger-charcoal', 'animal-leopard-pink': 'leopard-pink', 'animal-leopard-charcoal': 'leopard-charcoal', 'animal-cowhide-pink': 'cowhide-pink', 'animal-cowhide-charcoal': 'cowhide-charcoal', 'animal-giraffe-pink': 'giraffe-pink', 'animal-giraffe-charcoal': 'giraffe-charcoal'
  };
  var TEX_BASE = '/heapstorm/skins-pack/textures/';
  function skinUrl(id, scale) {
    if (REAL_TEX[id]) return TEX_BASE + REAL_TEX[id] + '.webp';
    var key = id + '@' + scale;
    if (skinUrlCache[key]) return skinUrlCache[key];
    var t = skinTile(id); if (!t) return null;
    var w = Math.round(t.w * scale), h = Math.round(t.h * scale);
    var inner = t.rot ? '<g transform="rotate(' + t.rot + ' ' + (t.w / 2) + ' ' + (t.h / 2) + ')">' + t.body + '</g>' : t.body;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + t.w + ' ' + t.h + '">' + inner + '</svg>';
    return (skinUrlCache[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  }
  // Rasterize a skin into a PNG data URL (for the 3D felt texture) on a 1024x768 canvas.
  var skinRasterCache = {};
  function skinRaster(id, cb) {
    if (skinRasterCache[id]) { cb(skinRasterCache[id]); return; }
    var u = skinUrl(id, 1.6); if (!u) { cb(null); return; }
    var img = new Image();
    img.onload = function () {
      try {
        var cv = document.createElement('canvas'); cv.width = 1024; cv.height = 768;
        var g = cv.getContext('2d');
        if (REAL_TEX[id] && img.naturalWidth) {
          // COD-399: one single high-res stretch of the print covers the whole felt (no tiling / seams)
          var iw = img.naturalWidth, ih = img.naturalHeight, kk = Math.max(1024 / iw, 768 / ih);
          g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
          g.drawImage(img, (1024 - iw * kk) / 2, (768 - ih * kk) / 2, iw * kk, ih * kk);
        } else {
          var pat = g.createPattern(img, 'repeat');
          g.fillStyle = pat; g.fillRect(0, 0, 1024, 768);
        }
        skinRasterCache[id] = cv.toDataURL('image/png'); cb(skinRasterCache[id]);
      } catch (e) { cb(null); }
    };
    img.onerror = function () { cb(null); };
    img.src = u;
  }

  var modal = null, busy = false;
  var apiBase = null, apiHeaders = null;

  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

  var SLEEVE_NAMES = { classic: 'Classic Storm', arcane: 'Arcane Sigil', dragonscale: 'Obsidian Dragonscale', knight: 'Gilded Knight Crest', astrolabe: 'Celestial Astrolabe', kraken: 'Coral Kraken', sunfire: 'Sunfire Pyramid', 'q-cardback': 'Royal Emerald Crest', 'q-lightning': 'Stormcaller', 'q-book': 'Forbidden Grimoire', 'q-bloodring': 'Crimson Signet', 'q-mimic': 'Cursed Mimic' };
  function personalSleeveName() {
    var id = 'classic';
    try { var p = JSON.parse(ls('hs_profile_v1') || 'null'); if (p && typeof p.sleeveId === 'string') id = p.sleeveId; } catch (e) {}
    return SLEEVE_NAMES[id] || id;
  }
  function personalBgName() {
    var id = 'slate';
    try { var p = JSON.parse(ls('hs_profile_v1') || 'null'); if (p && typeof p.wedgeId === 'string') id = p.wedgeId; } catch (e) {}
    return WEDGE_NAMES[id] || id;
  }

  // ---------- where are we? ----------
  function urlRoom() {
    try {
      var q = new URLSearchParams(location.search).get('room');
      if (q && /^[A-Za-z0-9]{5}$/.test(q)) return q.toUpperCase();
      var h = location.hash.match(/room=([A-Za-z0-9]{5})/);
      if (h) return h[1].toUpperCase();
    } catch (e) {}
    return null;
  }
  function ctx() {
    var app = document.querySelector('.app');
    if (!app) return null;
    var lobby = app.querySelector('.panel.lobby');
    var setup = !lobby && app.querySelector('.bot-pick') ? app.querySelector('.panel.home') : null; // vs-bots setup screen
    var game = app.classList.contains('game');
    if (!lobby && !game && !setup) return null;
    var isTable = app.classList.contains('table-screen') || app.classList.contains('table-lobby');
    var local = !!setup || !!app.querySelector('.hud-vsbots') || (!!lobby && /^Play vs Bots/.test((lobby.querySelector('h2') || {}).textContent || ''));
    if (local) return { mode: 'local', where: game ? 'game' : 'lobby', isHost: true, code: null };
    var codeEl = app.querySelector('.hud-code, .roomcode');
    var code = codeEl ? (codeEl.textContent || '').trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{5}$/.test(code)) code = urlRoom() || (ls('hs_room') || '').toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(code)) return null;
    var r = rooms[code];
    var isHost = false;
    if (isTable) isHost = false; // Tabletop / TV screens only display
    else if (r && r.you) isHost = r.you === r.hostId;
    else if (lobby) isHost = !!lobby.querySelector('.adv'); // "Advanced Settings (host)" only renders for the host
    return { mode: 'online', where: lobby ? 'lobby' : 'game', isHost: isHost, code: code, isTable: isTable };
  }

  function currentBg(c) {
    if (!c) return null;
    if (c.mode === 'local') {
      try { var b = JSON.parse(ls(LOCAL_KEY) || 'null'); return norm(b); } catch (e) { return null; }
    }
    var r = rooms[c.code];
    return r ? norm(r.bg) : null;
  }
  function norm(b) {
    if (!b) return null;
    if (b.skin && SKIN_MAP[b.skin] && b.skin !== 'classic-green') return { skin: b.skin, fit: 'cover' };
    if (b.url && /^data:image\/(webp|jpeg|png);base64,/.test(b.url)) return { url: b.url, fit: b.fit === 'center' ? 'center' : 'cover' };
    return null;
  }
  function bgSig(bg) { return bg ? (bg.skin ? 'skin:' + bg.skin : bg.url) + '|' + (bg.fit || 'cover') : null; }

  // ---------- apply ----------
  var dispatchSeq = 0;
  function dispatch(bg) {
    var seq = ++dispatchSeq;
    var send = function (url) {
      if (seq !== dispatchSeq) return;
      var detail = { url: url, fit: bg ? (bg.fit || 'cover') : null, skin: bg && bg.skin ? bg.skin : null };
      window.__hsHostBg = detail;
      try { window.dispatchEvent(new CustomEvent('hs-host-bg-change', { detail: detail })); } catch (e) {}
      // Optional direct hook if a 3D view exposes one
      try {
        var v = window.Heapstorm3D;
        if (v && typeof v.setHostBackground === 'function') v.setHostBackground(detail.url, detail.fit);
      } catch (e) {}
    };
    if (bg && bg.skin) skinRaster(bg.skin, function (png) { send(png || skinUrl(bg.skin, 1.6)); });
    else send(bg ? bg.url : null);
  }

  var SKIN_CLASSES = SKINS.map(function (x) { return 'hs-host-skin-' + x.id; });
  function paintFelts(bg) {
    var felts = document.querySelectorAll('.table.felt');
    // 3D mode draws the host background on the 3D felt. The 2D oval is painted with an inline
    // background-image !important, which beats the stylesheet rule that hides it, so leave the
    // 2D felt unpainted while the 3D table is showing.
    if (document.documentElement.classList.contains('hs3d-on')) bg = null;
    for (var i = 0; i < felts.length; i++) {
      var f = felts[i];
      if (bg) {
        var want, size, repeat;
        if (bg.skin) {
          want = 'url("' + skinUrl(bg.skin, 1.6) + '")';
          // COD-399: real animal prints stretch once across the whole table (cover, no repeat)
          if (REAL_TEX[bg.skin]) { size = 'cover'; repeat = 'no-repeat'; } else { size = 'auto'; repeat = 'repeat'; }
        } else {
          want = 'url("' + bg.url + '")'; size = bg.fit === 'center' ? 'contain' : 'cover'; repeat = 'no-repeat';
        }
        if (f.style.getPropertyValue('background-image') !== want) f.style.setProperty('background-image', want, 'important');
        if (f.style.getPropertyValue('background-size') !== size) f.style.setProperty('background-size', size, 'important');
        if (f.style.getPropertyValue('background-repeat') !== repeat) f.style.setProperty('background-repeat', repeat, 'important');
        f.classList.add('hs-host-bg');
        f.classList.toggle('hs-host-bg-center', !bg.skin && bg.fit === 'center');
        for (var k = 0; k < SKIN_CLASSES.length; k++) f.classList.toggle(SKIN_CLASSES[k], !!bg.skin && SKIN_CLASSES[k] === 'hs-host-skin-' + bg.skin);
      } else if (f.classList.contains('hs-host-bg')) {
        f.classList.remove('hs-host-bg', 'hs-host-bg-center');
        for (var k2 = 0; k2 < SKIN_CLASSES.length; k2++) f.classList.remove(SKIN_CLASSES[k2]);
        f.style.removeProperty('background-image');
        f.style.removeProperty('background-size');
        f.style.removeProperty('background-repeat');
      }
    }
  }

  new MutationObserver(function () { refresh(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  function refresh() {
    var c = ctx();
    var bg = c ? currentBg(c) : null;
    // Only the game table shows the felt; lobby has none.
    paintFelts(bg);
    var sig = bgSig(bg);
    var key = c ? c.mode + ':' + (c.code || '') : null;
    if (sig !== applied.sig) { applied.sig = sig; dispatch(bg); }
    applied.key = key;
    syncButtons(c, bg);
    if (modal && !modal.hidden) renderModal();
  }

  // ---------- buttons ----------
  function mkBtn(kind) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'hs-hbg-btn hs-hbg-btn-' + kind;
    b.setAttribute('data-hs-hbg', kind);
    b.title = 'Host Table Background — your own image on the table for everyone (separate from your personal background)';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openModal(); });
    return b;
  }
  function syncButtons(c, bg) {
    var show = !!(c && c.isHost);
    var label = '🖼 Host Table BG' + (bg ? ' ✓' : '');
    var want = null, host = null;
    if (show && c.where === 'lobby') {
      host = document.querySelector('.app .panel.lobby') || (document.querySelector('.bot-pick') && document.querySelector('.app .panel.home'));
      want = 'lobby';
    } else if (show && c.where === 'game') {
      host = document.querySelector('.app.game .hud .hud-nav');
      want = host ? 'hud' : 'float';
      if (!host) host = document.body;
    }
    var existing = document.querySelectorAll('.hs-hbg-btn');
    var kept = null;
    for (var i = 0; i < existing.length; i++) {
      var el = existing[i];
      if (!kept && want && el.getAttribute('data-hs-hbg') === want && el.parentNode === host) kept = el;
      else el.remove();
    }
    if (!want) return;
    if (!kept) {
      kept = mkBtn(want);
      if (want === 'lobby') host.appendChild(kept);
      else if (want === 'hud') host.insertBefore(kept, host.firstChild);
      else host.appendChild(kept);
    }
    if (kept.textContent !== label) kept.textContent = label;
    kept.classList.toggle('hs-hbg-on', !!bg);
  }

  // ---------- image compression ----------
  function loadImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { res({ img: img, url: url }); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('That file is not a readable image.')); };
      img.src = url;
    });
  }
  function compress(file) {
    return loadImage(file).then(function (o) {
      var img = o.img;
      var scale = Math.min(1, MAX_W / img.naturalWidth, MAX_H / img.naturalHeight);
      var out = null;
      for (var pass = 0; pass < 5; pass++) {
        var w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var g = cv.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, w, h);
        var qs = [0.86, 0.78, 0.7, 0.6, 0.5];
        for (var i = 0; i < qs.length; i++) {
          var d = cv.toDataURL('image/webp', qs[i]);
          if (d.indexOf('data:image/webp') !== 0) d = cv.toDataURL('image/jpeg', qs[i]);
          out = d;
          if (d.length <= TARGET_CHARS) { URL.revokeObjectURL(o.url); return { url: d, w: w, h: h }; }
        }
        scale *= 0.75;
      }
      URL.revokeObjectURL(o.url);
      if (out && out.length <= HARD_CHARS) return { url: out, w: 0, h: 0 };
      throw new Error('Image is too detailed to compress small enough. Try a simpler or smaller image.');
    });
  }

  // ---------- saving ----------
  function save(bg) {
    var c = ctx();
    if (!c || !c.isHost) return Promise.reject(new Error('Only the host can change the room table background.'));
    if (c.mode === 'local') {
      lsSet(LOCAL_KEY, bg ? JSON.stringify(bg.skin ? { skin: bg.skin, fit: 'cover' } : { url: bg.url, fit: bg.fit || 'cover' }) : null);
      refresh();
      return Promise.resolve();
    }
    var token = ls('hs_token_' + c.code);
    if (!token || !apiBase) return Promise.reject(new Error('Could not find your room session. Rejoin the room and try again.'));
    return fetch(apiBase + '/rooms/' + c.code + '/hostbg', {
      method: 'POST', headers: apiHeaders || { 'content-type': 'application/json' },
      body: JSON.stringify({ token: token, hostTableBg: bg ? (bg.skin ? { skin: bg.skin } : { url: bg.url, fit: bg.fit || 'cover' }) : null })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || ('Server error ' + r.status));
        noteSnapshot(j, c.code);
        refresh();
      });
    });
  }

  // ---------- modal ----------
  var pendingFit = null;
  function buildModal() {
    modal = document.createElement('div');
    modal.className = 'hs-hbg-modal';
    modal.hidden = true;
    modal.innerHTML =
      '<div class="hs-hbg-panel" role="dialog" aria-modal="true" aria-labelledby="hs-hbg-title">' +
      '<button type="button" class="hs-hbg-close" aria-label="Close">✕</button>' +
      '<h3 id="hs-hbg-title">Host Table Background</h3>' +
      '<p class="hs-hbg-sub">Pick a table skin or upload your own image for the card table surface. Online, everyone in the room sees it. Your personal slice background and card sleeve stay exactly as you chose them.</p>' +
      '<div class="hs-hbg-states">' +
      '<div class="hs-hbg-state"><b>Your Personal Slice (Wedge):</b><span data-hs="personal"></span></div>' +
      '<div class="hs-hbg-state"><b>Your Card Sleeve:</b><span data-hs="sleeve"></span></div>' +
      '<div class="hs-hbg-state"><b>Room Table Background (Host):</b><span data-hs="room"></span></div>' +
      '</div>' +
      '<div class="hs-hbg-preview" data-hs="preview" aria-hidden="true"></div>' +
      '<div class="hs-hbg-label">Table skins</div>' +
      '<div class="hs-hbg-skins" data-hs="skins" role="group" aria-label="Table skins">' +
      SKINS.map(function (x) {
        var style = x.id === 'classic-green' ? '' : ' style="background-image:url(&quot;' + skinUrl(x.id, 0.7) + '&quot;)"';
        return '<button type="button" class="hs-hbg-skin' + (x.id === 'classic-green' ? ' hs-hbg-skin-green' : '') + (x.id === 'chasing-rgb' ? ' hs-hbg-skin-rgb' : '') + '" data-skin="' + x.id + '" aria-pressed="false"' + style + '><span>' + x.name + '</span></button>';
      }).join('') +
      '</div>' +
      '<div class="hs-hbg-label">Or upload your own</div>' +
      '<div class="hs-hbg-row">' +
      '<label class="hs-hbg-file-label"><button type="button" class="primary" data-hs="upload">⬆ Upload Custom Image</button></label>' +
      '<input type="file" accept="image/*" class="hs-hbg-file" data-hs="file" aria-label="Upload custom table background image">' +
      '</div>' +
      '<div class="hs-hbg-row"><span>Fit:</span>' +
      '<button type="button" data-hs="fit-cover" aria-pressed="true">Cover</button>' +
      '<button type="button" data-hs="fit-center" aria-pressed="false">Center</button>' +
      '</div>' +
      '<div class="hs-hbg-row"><button type="button" class="danger" data-hs="clear">Use Personal / Classic Green Felt (Off)</button></div>' +
      '<p class="hs-hbg-msg" data-hs="msg" aria-live="polite"></p>' +
      '</div>';
    document.body.appendChild(modal);
    var q = function (k) { return modal.querySelector('[data-hs="' + k + '"]'); };
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    modal.querySelector('.hs-hbg-close').addEventListener('click', closeModal);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal && !modal.hidden) closeModal(); });
    q('upload').addEventListener('click', function () { q('file').click(); });
    q('file').addEventListener('change', function () {
      var f = q('file').files && q('file').files[0];
      q('file').value = '';
      if (!f) return;
      if (!/^image\//.test(f.type || '')) { msg('Please choose an image file.', true); return; }
      setBusy(true); msg('Preparing image…');
      compress(f).then(function (r) {
        var c = ctx(), cur = currentBg(c);
        return save({ url: r.url, fit: pendingFit || (cur && cur.fit) || 'cover' }).then(function () {
          msg('Host table background set (' + Math.round(r.url.length * 0.75 / 1024) + ' KB). Your personal background is unchanged.');
        });
      }).catch(function (e) { msg(e.message || String(e), true); }).then(function () { setBusy(false); });
    });
    q('skins').addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('[data-skin]');
      if (!btn || busy) return;
      var id = btn.getAttribute('data-skin');
      setBusy(true);
      save(id === 'classic-green' ? null : { skin: id }).then(function () {
        pendingFit = null;
        msg(id === 'classic-green' ? 'Room table background off. Everyone sees their own table look again.' : 'Table skin set: ' + SKIN_MAP[id].name + '. Your personal slice and card sleeve are unchanged.');
      }).catch(function (er) { msg(er.message || String(er), true); }).then(function () { setBusy(false); renderModal(); });
    });
    q('fit-cover').addEventListener('click', function () { setFit('cover'); });
    q('fit-center').addEventListener('click', function () { setFit('center'); });
    q('clear').addEventListener('click', function () {
      setBusy(true);
      save(null).then(function () { pendingFit = null; msg('Room table background cleared. Everyone sees their own personal background again.'); })
        .catch(function (e) { msg(e.message || String(e), true); }).then(function () { setBusy(false); });
    });
  }
  function q(k) { return modal.querySelector('[data-hs="' + k + '"]'); }
  function msg(t, err) { var m = q('msg'); m.textContent = t || ''; m.classList.toggle('err', !!err); }
  function setBusy(b) { busy = b; ['upload', 'clear', 'fit-cover', 'fit-center'].forEach(function (k) { q(k).disabled = b; }); }
  function setFit(fit) {
    pendingFit = fit;
    var cur = currentBg(ctx());
    if (cur && !cur.skin) { setBusy(true); save({ url: cur.url, fit: fit }).catch(function (e) { msg(e.message, true); }).then(function () { setBusy(false); }); }
    else renderModal();
  }
  function renderModal() {
    var c = ctx(), bg = currentBg(c);
    var fit = (bg && bg.fit) || pendingFit || 'cover';
    q('personal').textContent = personalBgName() + ' (untouched)';
    q('sleeve').textContent = personalSleeveName() + ' (untouched)';
    var suffix = c && c.mode === 'local' ? ' (vs bots)' : '';
    q('room').textContent = bg ? (bg.skin ? SKIN_MAP[bg.skin].name : 'Custom Image') + suffix : 'None (Classic Green Felt)';
    var pv = q('preview');
    pv.style.backgroundImage = bg ? 'url("' + (bg.skin ? skinUrl(bg.skin, 1) : bg.url) + '")' : '';
    pv.style.backgroundRepeat = bg && bg.skin && !REAL_TEX[bg.skin] ? 'repeat' : 'no-repeat';
    pv.style.backgroundSize = bg && bg.skin ? (REAL_TEX[bg.skin] ? 'cover' : 'auto') : '';
    pv.style.backgroundPosition = 'center';
    pv.classList.toggle('hs-hbg-has', !!bg);
    pv.classList.toggle('hs-hbg-center', !!bg && !bg.skin && fit === 'center');
    pv.classList.toggle('hs-hbg-rgb', !!bg && bg.skin === 'chasing-rgb');
    var tiles = modal.querySelectorAll('[data-skin]');
    for (var i = 0; i < tiles.length; i++) {
      var id = tiles[i].getAttribute('data-skin');
      var on = bg ? (bg.skin === id) : id === 'classic-green';
      tiles[i].setAttribute('aria-pressed', String(on && !(bg && !bg.skin)));
      tiles[i].disabled = busy;
    }
    var fitOff = !!(bg && bg.skin);
    q('fit-cover').disabled = busy || fitOff; q('fit-center').disabled = busy || fitOff;
    q('fit-cover').setAttribute('aria-pressed', String(fit === 'cover'));
    q('fit-center').setAttribute('aria-pressed', String(fit === 'center'));
    q('clear').disabled = busy || !bg;
  }
  function openModal() { if (!modal) buildModal(); modal.hidden = false; msg(''); renderModal(); }
  function closeModal() { if (modal) modal.hidden = true; }

  // ---------- observe room snapshots from the game's own API traffic ----------
  function noteSnapshot(j, codeHint) {
    if (!j || typeof j !== 'object' || !j.room || typeof j.room !== 'object') return;
    var code = (j.room.code || codeHint || '').toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(code)) return;
    if (!('hostTableBg' in j.room) && !('hostId' in j.room)) return;
    var r = rooms[code] || (rooms[code] = {});
    if ('hostTableBg' in j.room) r.bg = j.room.hostTableBg || null;
    if (j.room.hostId) r.hostId = j.room.hostId;
    if (j.you) r.you = j.you;
    if (j.table) r.isTable = true;
    schedule();
  }
  var API_RE = /\/functions\/v1\/heapstorm-api(\/[^?#]*)?/;
  var origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var m = API_RE.exec(url);
      if (m && !apiBase) {
        apiBase = url.slice(0, m.index) + '/functions/v1/heapstorm-api';
        try {
          var h = (init && init.headers) || (input && input.headers);
          if (h) { apiHeaders = {}; new Headers(h).forEach(function (v, k) { apiHeaders[k] = v; }); }
        } catch (e) { apiHeaders = null; }
      }
      var p = origFetch.apply(this, arguments);
      if (m) {
        var codeM = /\/rooms\/([A-Za-z0-9]{5})/.exec(m[1] || '');
        p.then(function (res) {
          try { res.clone().json().then(function (j) { noteSnapshot(j, codeM && codeM[1]); }, function () {}); } catch (e) {}
        }, function () {});
      }
      return p;
    };
  }

  // ---------- DOM watcher ----------
  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () { scheduled = false; try { refresh(); } catch (e) { console.warn('[host-bg]', e); } }, 50);
  }
  function boot() {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('storage', schedule);
    window.addEventListener('popstate', schedule);
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  // Small debug/API surface (read-only for other modules)
  window.HSHostBg = { refresh: refresh, open: openModal, current: function () { return currentBg(ctx()); }, context: ctx };
})();
