/* Heapstorm Expansion Packs overlay: Double Down Pack (Storm Tokens + 24 cards) and Friends Pack.
 * Self-contained: never edits the app bundle. Server authority stays in heapstorm-api.
 * Lobby pack switches are host-only and sync to everyone through room.settings in the normal snapshot.
 */
(function () {
  'use strict';
  if (window.__hsExpansions) return;
  window.__hsExpansions = true;

  var API = 'https://svsvjhertztdubbhidxf.supabase.co/functions/v1/heapstorm-api';
  var KEY = '';
  var snap = null;
  var snapAt = 0;
  var createSel = loadSel('hs_pack_create');
  var soloSel = loadSel('hs_pack_solo');
  var expanded = {};
  var seenEvent = 0, seenReveal = 0, seenRecolor = 0, seenHandReveal = 0;
  var sidePromptDismissed = '';

  var PACKS = {
    doubleDown: {
      name: 'Double Down Pack', badge: '×2', count: '24 cards + Storm Tokens',
      desc: 'Storm Tokens, Wild Reverse +8, 10 Again, Wild Pick-a-Colour Dump, Wild Final Blow and Wild Brink.',
      cards: [
        ['stormToken', 'Storm Token', 'One per player, once per hand. Second Wind: fresh 7 cards. Overcharge: double your draw card.'],
        ['reverseDraw8', 'Wild Reverse +8', '4 copies · Reverse, then the next player faces +8'],
        ['tenAgain', '10 Again', '8 copies · A coloured 10, and you play again'],
        ['wildDiscardAll', 'Wild Pick-a-Colour Dump', '8 copies · Dump one chosen colour from your hand'],
        ['finalBlow', 'Wild Final Blow', '2 copies · Next player draws 1 per action/wild in your hand'],
        ['brink', 'Wild Brink', '2 copies · Everyone draws up to 24 cards']
      ]
    },
    friends: {
      name: 'Friends Pack', badge: '★', count: 'Custom cards',
      desc: "Tristen's, Aaron's, Rosa Yerk's, Targeted +2, Gary Card, Carlie Card and Neil's Card.",
      cards: [
        ['hellNah', "Tristen's Card", '3 copies · Rejects a draw stack, roulette or Gary Card, but you lose your turn'],
        ['aaronCard', "Aaron's Card", '3 copies · Doubles a draw stack and sends it to a player you choose'],
        ['rosaCard', "Rosa Yerk's Card", '1 copy · Reverse +10'],
        ['targetDraw2', 'Targeted +2', '8 copies · +2 aimed at any player (on unless turned off)'],
        ['garyCard', 'Gary Card', '4 copies · Next player flips until a wild card'],
        ['carlieCard', 'Carlie Card', '2 copies · Dump your hand, draw 1, STORM! called for you'],
        ['neilsCard', "Neil's Card", "3 copies · Turn a player's coloured cards to one colour"]
      ]
    }
  };
  var DEFAULTS = { hellNah: false, aaronCard: false, rosaCard: false, targetDraw2: true, garyCard: false, carlieCard: false, neilsCard: false, doubleWilds: false, doubleColourCards: false, stormToken: false, reverseDraw8: false, tenAgain: false, wildDiscardAll: false, finalBlow: false, brink: false };
  var COLORS = [['coral', 'Red'], ['teal', 'Blue'], ['violet', 'Green'], ['amber', 'Yellow']]; // ids match the card art: teal is drawn blue, violet is drawn green
  var COLOR_FILL = { teal: '#14b8a6', coral: '#f4654a', violet: '#8b5cf6', amber: '#f5a623' };

  function loadSel(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function saveSel(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function val(st, k) { if (!st || typeof st[k] !== 'boolean') return DEFAULTS[k]; return st[k]; }

  var nativeFetch = window.fetch.bind(window);
  function headers() { return { 'content-type': 'application/json', apikey: KEY, authorization: 'Bearer ' + KEY }; }
  function api(path, body) {
    return nativeFetch(API + path, { method: body === undefined ? 'GET' : 'POST', headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status)); return j; }); });
  }
  function roomCode() {
    var q = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (q.length === 5) return q;
    var el = document.querySelector('.lobby .roomcode');
    var t = el ? el.textContent.trim().toUpperCase() : '';
    return /^[A-Z0-9]{5}$/.test(t) ? t : (snap && snap.room ? snap.room.code : '');
  }
  function token(code) { try { return localStorage.getItem('hs_token_' + code) || ''; } catch (e) { return ''; } }

  function isSnapshot(j) { return j && j.room && typeof j.room === 'object' && 'settings' in j.room; }
  function takeSnap(j) { if (isSnapshot(j)) { snap = j; snapAt = Date.now(); schedule(); } }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var isApi = url.indexOf('/functions/v1/heapstorm-api') !== -1;
    if (isApi) {
      try {
        var h = (init && init.headers) || (input && input.headers);
        var k = h && (typeof h.get === 'function' ? h.get('apikey') : (h.apikey || h['apikey']));
        if (k) KEY = k;
      } catch (e) {}
      var path = url.slice(url.indexOf('/heapstorm-api') + '/heapstorm-api'.length);
      var method = ((init && init.method) || 'GET').toUpperCase();
      if (method === 'POST' && /^\/rooms\/?(\?|$)/.test(path) && init && typeof init.body === 'string') {
        try {
          var b = JSON.parse(init.body);
          var sel = document.querySelector('.hsx-packs[data-screen="solo"]') ? soloSel : createSel;
          b.settings = Object.assign({}, b.settings || {}, sel);
          init = Object.assign({}, init, { body: JSON.stringify(b) });
        } catch (e) {}
      }
    }
    var p = nativeFetch(input, init);
    if (isApi) p.then(function (r) { if (r.ok) r.clone().json().then(takeSnap).catch(function () {}); }).catch(function () {});
    return p;
  };

  // ---------- lobby UI ----------
  function packState(st, id) {
    var cards = PACKS[id].cards;
    var on = cards.filter(function (c) { return val(st, c[0]); }).length;
    return on === cards.length ? 'on' : on === 0 ? 'off' : 'partial';
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function renderPacks(host, st, editable, onChange, screen) {
    host.innerHTML = '';
    host.setAttribute('data-screen', screen || '');
    if (!editable) host.classList.add('hsx-ro'); else host.classList.remove('hsx-ro');
    host.appendChild(el('h4', '', 'Expansion Packs'));
    Object.keys(PACKS).forEach(function (id) {
      var P = PACKS[id];
      var state = packState(st, id);
      var card = el('div', 'hsx-pack ' + id + (state === 'on' ? ' on' : state === 'partial' ? ' partial' : ''));
      var head = el('div', 'hsx-pack-head');
      head.appendChild(el('div', 'hsx-badge', P.badge));
      var copy = el('div', 'hsx-pack-copy');
      copy.appendChild(el('strong', '', P.name));
      copy.appendChild(el('small', '', P.count + ' · ' + P.desc));
      head.appendChild(copy);
      head.appendChild(el('span', 'hsx-state', state === 'on' ? 'ON' : state === 'partial' ? 'PARTIAL' : 'OFF'));
      var sw = el('span', 'hsx-switch'); sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', state === 'on' ? 'true' : 'false'); sw.setAttribute('aria-label', P.name);
      head.appendChild(sw);
      if (editable) head.addEventListener('click', function () {
        var turnOn = state !== 'on';
        var patch = {};
        P.cards.forEach(function (c) { patch[c[0]] = turnOn; });
        onChange(patch);
      });
      card.appendChild(head);
      var exp = el('button', 'hsx-expand', (expanded[id] ? '▾' : '▸') + ' Cards in this pack');
      exp.type = 'button';
      exp.addEventListener('click', function (e) { e.stopPropagation(); expanded[id] = !expanded[id]; schedule(); });
      card.appendChild(exp);
      if (expanded[id]) {
        var list = el('div', 'hsx-cards');
        P.cards.forEach(function (c) {
          var on = val(st, c[0]);
          var row = el('div', 'hsx-card' + (on ? ' on' : ''));
          var cc = el('div', 'hsx-card-copy');
          cc.appendChild(el('strong', '', c[1]));
          cc.appendChild(el('small', '', c[2]));
          row.appendChild(cc);
          row.appendChild(el('span', 'hsx-state', on ? 'ON' : 'OFF'));
          var s2 = el('span', 'hsx-switch'); s2.setAttribute('role', 'switch'); s2.setAttribute('aria-label', c[1]);
          row.appendChild(s2);
          if (editable) row.addEventListener('click', function () { var patch = {}; patch[c[0]] = !on; onChange(patch); });
          list.appendChild(row);
        });
        card.appendChild(list);
      }
      host.appendChild(card);
    });
    renderDeckSize(host, st, editable, onChange);
    if (!editable) host.appendChild(el('p', 'hsx-note', 'Only the host can change packs or deck size.'));
  }


  var FRIEND_NATIVE = [
    ["Tristen's Card", 'hellNah', '__hsCreateHellNah', '__hsSoloHellNah'],
    ["Aaron's Card", 'aaronCard', '__hsCreateAaronCard', '__hsSoloAaronCard'],
    ["Rosa Yerk's Card", 'rosaCard', '__hsCreateRosaCard', '__hsSoloRosaCard']
  ];
  function applyNativeFriends(group, sel, screen) {
    if (!group) return;
    FRIEND_NATIVE.forEach(function (row) {
      var input = group.querySelector('input[aria-label="' + row[0] + '"]');
      if (!input) return;
      var on = val(sel, row[1]);
      if (input.checked !== on) input.checked = on;
      window[screen === 'solo' ? row[3] : row[2]] = on;
    });
  }
  document.addEventListener('change', function (e) {
    var input = e.target;
    if (!input || !input.getAttribute || input.getAttribute('role') !== 'switch') return;
    var label = input.getAttribute('aria-label') || '';
    var row = FRIEND_NATIVE.find(function (r) { return r[0] === label; });
    if (!row) return;
    var group = input.closest('.hs-photo-card-toggles');
    if (!group) return;
    var screen = screenOf(group);
    if (screen === 'skip' || screen === 'between') return;
    var sel = screen === 'solo' ? soloSel : createSel;
    sel[row[1]] = !!input.checked;
    saveSel(screen === 'solo' ? 'hs_pack_solo' : 'hs_pack_create', sel);
    window[screen === 'solo' ? row[3] : row[2]] = !!input.checked;
    var panel = group.nextElementSibling;
    if (panel && panel.classList && panel.classList.contains('hsx-packs')) panel.__sig = '';
    schedule();
  }, true);

  // Mirrors buildDeck in heapstorm-api/engine.ts. Prefer that engine when the local module has loaded.
  function deckStats(st) {
    st = st || {};
    if (typeof window.__hsDeckStats === 'function') return window.__hsDeckStats(st);
    var coloured = 152 + (val(st, 'targetDraw2') ? 8 : 0) + (val(st, 'tenAgain') ? 8 : 0);
    var wild = 32;
    var extra = { hellNah: 3, aaronCard: 3, rosaCard: 1, garyCard: 4, carlieCard: 2, neilsCard: 3, reverseDraw8: 4, wildDiscardAll: 8, finalBlow: 2, brink: 2 };
    Object.keys(extra).forEach(function (k) { if (val(st, k)) wild += extra[k]; });
    if (st.doubleWilds === true) wild *= 2;
    if (st.doubleColourCards === true) coloured *= 2;
    return { total: coloured + wild, wild: wild, coloured: coloured, wildPercent: wild * 100 / (coloured + wild) };
  }

  function renderDeckSize(host, st, editable, onChange) {
    var section = el('div', 'hsx-deck-size');
    section.appendChild(el('h4', '', 'Deck Size'));
    var grid = el('div', 'hsx-deck-grid');
    [
      ['doubleWilds', 'Double Wilds', '✦', 'Twice as many wild cards, including wilds from your packs.'],
      ['doubleColourCards', 'Double Colour Cards', '×2', 'Twice as many number cards and coloured action cards.']
    ].forEach(function (d) {
      var on = !!st && st[d[0]] === true;
      var card = el('div', 'hsx-pack hsx-deck-option ' + d[0] + (on ? ' on' : ''));
      var head = el('div', 'hsx-pack-head');
      head.appendChild(el('div', 'hsx-badge', d[2]));
      var copy = el('div', 'hsx-pack-copy');
      copy.appendChild(el('strong', '', d[1]));
      copy.appendChild(el('small', '', d[3]));
      head.appendChild(copy);
      head.appendChild(el('span', 'hsx-state', on ? 'ON' : 'OFF'));
      var sw = el('span', 'hsx-switch');
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', on ? 'true' : 'false');
      sw.setAttribute('aria-disabled', editable ? 'false' : 'true');
      sw.setAttribute('aria-label', d[1]);
      head.appendChild(sw);
      if (editable) {
        var toggle = function () { var patch = {}; patch[d[0]] = !on; onChange(patch); };
        head.addEventListener('click', toggle);
        sw.tabIndex = 0;
        sw.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
        });
      }
      card.appendChild(head);
      grid.appendChild(card);
    });
    section.appendChild(grid);
    var stats = deckStats(st);
    var summary = el('div', 'hsx-deck-summary');
    summary.setAttribute('aria-live', 'polite');
    var line = el('div', 'hsx-deck-totals');
    var total = el('strong', 'hsx-deck-total', stats.total + ' cards');
    var pct = el('strong', 'hsx-deck-wild', Number(stats.wildPercent.toFixed(1)) + '% wild');
    line.appendChild(total); line.appendChild(pct);
    summary.appendChild(line);
    var bar = el('div', 'hsx-deck-bar');
    bar.setAttribute('aria-hidden', 'true');
    var col = el('span', 'hsx-deck-colour-part'); col.style.width = (100 - stats.wildPercent) + '%';
    var wild = el('span', 'hsx-deck-wild-part'); wild.style.width = stats.wildPercent + '%';
    bar.appendChild(col); bar.appendChild(wild);
    summary.appendChild(bar);
    summary.appendChild(el('small', '', stats.coloured + ' coloured · ' + stats.wild + ' wild'));
    section.appendChild(summary);
    host.appendChild(section);
  }

  function screenOf(g) {
    if (g.closest('.lobby') || g.closest('.advbody')) return 'skip';
    if (g.closest('.endbtns')) return 'between';
    var node = g.parentElement;
    for (var i = 0; i < 6 && node; i++) {
      var txt = node.textContent || '';
      if (/You vs AI bots/i.test(txt)) return 'solo';
      if (/Create Room|Same Room|Host \/ Open Table/i.test(txt)) return 'create';
      node = node.parentElement;
    }
    return 'create';
  }
  function syncPreGame() {
    var groups = document.querySelectorAll('.hs-photo-card-toggles');
    groups.forEach(function (g) {
      var screen = screenOf(g);
      if (screen === 'skip') return;
      if (screen === 'between') {
        var nextB = g.nextElementSibling;
        var panelB = nextB && nextB.classList && nextB.classList.contains('hsx-packs') ? nextB : null;
        if (!snap || !snap.room || snap.room.status === 'playing') { if (panelB) panelB.remove(); return; }
        if (!panelB) { panelB = el('div', 'hsx-packs'); g.parentNode.insertBefore(panelB, g.nextSibling); }
        var hostB = snap.room.hostId === snap.you;
        var stB = snap.room.settings || {};
        var sigB = 'between' + JSON.stringify(stB) + hostB + JSON.stringify(expanded);
        if (panelB.__sig === sigB) return;
        panelB.__sig = sigB;
        renderPacks(panelB, stB, hostB, function (patch) {
          var code = snap.room.code;
          api('/rooms/' + code + '/settings', { token: token(code), settings: patch }).then(takeSnap).catch(function (e) { console.warn('packs', e.message); });
        }, 'between');
        return;
      }
      var next = g.nextElementSibling;
      var panel = next && next.classList && next.classList.contains('hsx-packs') ? next : null;
      if (!panel) { panel = el('div', 'hsx-packs'); g.parentNode.insertBefore(panel, g.nextSibling); }
      var sel = screen === 'solo' ? soloSel : createSel;
      var sig = screen + JSON.stringify(sel) + JSON.stringify(expanded);
      if (panel.__sig === sig) return;
      panel.__sig = sig;
      renderPacks(panel, sel, true, function (patch) {
        Object.assign(sel, patch);
        saveSel(screen === 'solo' ? 'hs_pack_solo' : 'hs_pack_create', sel);
        applyNativeFriends(g, sel, screen);
        panel.__sig = '';
        schedule();
      }, screen);
      applyNativeFriends(g, sel, screen);
    });
  }
  function isSoloScreen(g) {
    var root = g.closest('section, .panel, .app') || document.body;
    var txt = root.textContent || '';
    return /bots/i.test(txt) && !/Create/i.test((g.parentNode && g.parentNode.textContent) || '');
  }

  function syncLobby() {
    var lobby = document.querySelector('.lobby');
    if (!lobby || !snap || !snap.room || snap.room.status !== 'lobby') return;
    var isHost = snap.room.hostId === snap.you;
    var adv = lobby.querySelector('.adv');
    var anchor = adv || lobby.querySelector('.seats');
    if (!anchor) return;
    var panel = lobby.querySelector('.hsx-packs');
    if (!panel) { panel = el('div', 'hsx-packs'); anchor.parentNode.insertBefore(panel, adv ? adv.nextSibling : anchor.nextSibling); }
    var st = snap.room.settings || {};
    var sig = JSON.stringify(st) + isHost + JSON.stringify(expanded);
    if (panel.__sig === sig) return;
    panel.__sig = sig;
    renderPacks(panel, st, isHost, function (patch) {
      var code = snap.room.code;
      api('/rooms/' + code + '/settings', { token: token(code), settings: patch }).then(takeSnap).catch(function (e) { console.warn('packs', e.message); });
    }, 'lobby');
  }

  // ---------- in-game ----------
  function view() { return snap && snap.view; }
  function me() { return snap && snap.you; }
  function myTurn() { var v = view(); return v && v.current === me(); }
  function localMode() {
    return /vs bots/i.test((document.body && document.body.innerText) || '');
  }
  function localStore() {
    return {
      load: async function () { try { var d = JSON.parse(localStorage.getItem('hs_local_game') || 'null'); return d ? d.room : null; } catch (e) { return null; } },
      exists: async function () { return !!localStorage.getItem('hs_local_game'); },
      save: async function (room, expectRev) { var d = JSON.parse(localStorage.getItem('hs_local_game') || 'null') || {}; if (expectRev != null && d.room && (d.room.rev || 0) !== expectRev) return false; d.room = room; localStorage.setItem('hs_local_game', JSON.stringify(d)); return true; },
      leaderboard: async function () { return null; },
      saveLeaderboard: async function () {}
    };
  }
  function localToken() {
    try { var d = JSON.parse(localStorage.getItem('hs_local_game') || 'null'); return d && d.token; } catch (e) { return ''; }
  }
  function send(action) {
    if (localMode() && window.__hsLocalRooms) {
      var code = (snap && snap.room && snap.room.code) || 'LOCAL';
      return Promise.resolve(window.__hsLocalRooms(window.__hsLocalStore || localStore(), { method: 'POST', path: '/rooms/' + code + '/action', query: {}, body: { token: localToken(), action: action } })).then(function () {
        var local = readLocalSnap();
        if (local) snap = local;
        refreshApp();
        schedule();
      }).catch(function (e) { toast(e.message || String(e)); });
    }
    var code = snap.room.code;
    return api('/rooms/' + code + '/action', { token: token(code), action: action }).then(function (j) { takeSnap(j); refreshApp(); }).catch(function (e) { toast(e.message); });
  }
  function refreshApp() { try { window.dispatchEvent(new Event('hsx-refresh')); window.dispatchEvent(new Event('focus')); } catch (e) {} }
  function toast(msg) {
    var t = el('div', 'hsx-prompt', msg); t.style.bottom = '20%'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
  }
  function nameOf(id) { var s = (snap.seats || []).find(function (x) { return x.id === id; }); return s ? s.name : ''; }

  function placeAboveHand(node) {
    var cards = document.querySelectorAll('.hcard');
    var top = window.innerHeight;
    cards.forEach(function (c) { var r = c.getBoundingClientRect(); if (r.height > 0 && r.top < top) top = r.top; });
    if (!cards.length) {
      var hand = document.querySelector('.hand');
      if (hand) { var hr = hand.getBoundingClientRect(); if (hr.height > 0) top = hr.top; }
    }
    var bottom = Math.max(120, window.innerHeight - top + 14);
    node.style.bottom = bottom + 'px';
  }

  function syncGame() {
    var v = view();
    var playing = snap && snap.room && snap.room.status === 'playing' && v && v.phase !== 'finished';
    var tokens = document.getElementById('hsx-tokens');
    var prompt = document.getElementById('hsx-prompt');
    if (!playing) { if (tokens) tokens.remove(); if (prompt) prompt.remove(); document.querySelectorAll('.hsx-seat-token').forEach(function (x) { x.remove(); }); return; }
    syncTokens(v);
    syncSeatTokens(v);
    syncPrompt(v);
    syncCallouts(v);
  }

  function syncTokens(v) {
    var box = document.getElementById('hsx-tokens');
    if (!v.tokens || !v.tokens[me()]) { if (box) box.remove(); return; }
    if (!box) { box = el('div', 'hsx-tokens'); box.id = 'hsx-tokens'; document.body.appendChild(box); }
    var t = v.tokens[me()];
    var sig = JSON.stringify(t) + JSON.stringify(v.overchargeOffer) + v.current + v.phase + window.innerWidth;
    placeAboveHand(box);
    box.style.left = '10px';
    if (box.__sig === sig) return;
    box.__sig = sig;
    box.innerHTML = '';
    var b = el('button', 'hsx-token ' + (t.used ? 'used' : t.side === 'overcharge' ? 'overcharge' : t.side === 'secondWind' ? '' : 'unset'));
    b.type = 'button';
    b.innerHTML = (t.side === 'overcharge' ? '×2' : t.side === 'secondWind' ? '7' : '7|×2');
    b.title = t.used ? 'Storm Token used' : 'Storm Token';
    b.setAttribute('aria-label', 'Storm Token');
    b.addEventListener('click', function () {
      if (t.used) return;
      if (!t.side) { sidePromptDismissed = ''; schedule(); return; }
      if (t.side === 'secondWind') send({ type: 'useToken' });
      else if (v.overchargeOffer && v.overchargeOffer.playerId === me()) send({ type: 'overcharge' });
      else toast('Overcharge works right after you play a draw card.');
    });
    box.appendChild(b);
    box.appendChild(el('span', 'hsx-token-label', t.used ? 'Token used' : 'Storm Token'));
  }

  function syncSeatTokens(v) {
    if (!v.tokens) { document.querySelectorAll('.hsx-seat-token').forEach(function (x) { x.remove(); }); return; }
    Object.keys(v.tokens).forEach(function (pid) {
      var seat = document.querySelector('[data-seat="' + (window.CSS && CSS.escape ? CSS.escape(pid) : pid) + '"]');
      if (!seat) return;
      var t = v.tokens[pid];
      var mark = seat.querySelector('.hsx-seat-token');
      if (!mark) { mark = el('span', 'hsx-seat-token'); seat.appendChild(mark); if (getComputedStyle(seat).position === 'static') seat.style.position = 'relative'; mark.style.right = '2px'; mark.style.top = '2px'; }
      mark.className = 'hsx-seat-token' + (t.side === 'overcharge' ? ' overcharge' : '') + (t.used ? ' used' : '');
      mark.textContent = t.side === 'overcharge' ? '×2' : t.side === 'secondWind' ? '7' : '?';
      mark.title = nameOf(pid) + ' Storm Token';
    });
  }

  function promptBox() {
    var p = document.getElementById('hsx-prompt');
    if (!p) { p = el('div', 'hsx-prompt'); p.id = 'hsx-prompt'; document.body.appendChild(p); }
    placeAboveHand(p);
    return p;
  }
  function clearPrompt() { var p = document.getElementById('hsx-prompt'); if (p) p.remove(); }
  function btn(label, cls, fn) { var b = el('button', 'hsx-btn ' + (cls || ''), label); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function colorButtons(type) {
    return COLORS.map(function (c) { return btn(c[1], c[0], function () { send({ type: type, color: c[0] }); }); });
  }

  function syncPrompt(v) {
    var id = me();
    var mine = v.current === id;
    var t = v.tokens && v.tokens[id];
    var kind = null;
    // Required choices come first; the optional Storm Token side prompt must never hide them
    if (v.overchargeOffer && v.overchargeOffer.playerId === id) kind = 'overcharge';
    else if (mine && v.phase === 'garyFlip') kind = 'gary';
    else if (mine && v.phase === 'chooseDumpColor') kind = 'dump';
    else if (mine && v.phase === 'chooseNextColor') kind = 'next';
    else if (mine && v.phase === 'chooseNeilTarget') kind = 'neil';
    else if (t && !t.used && !t.side && sidePromptDismissed !== handKey()) kind = 'side';
    if (!kind) { clearPrompt(); return; }
    var p = promptBox();
    var sig = kind + v.version + handKey();
    if (p.__sig === sig) return;
    p.__sig = sig;
    p.innerHTML = '';
    var btns = el('div', 'hsx-btns');
    if (kind === 'side') {
      p.appendChild(el('div', 'hsx-title', 'Pick your Storm Token side'));
      btns.appendChild(btn('7 · Second Wind', '', function () { send({ type: 'pickTokenSide', side: 'secondWind' }); }));
      btns.appendChild(btn('×2 · Overcharge', 'red', function () { send({ type: 'pickTokenSide', side: 'overcharge' }); }));
      btns.appendChild(btn('Later', 'ghost', function () { sidePromptDismissed = handKey(); clearPrompt(); }));
      p.appendChild(btns);
      p.appendChild(el('div', 'hsx-note', 'Locked for this hand. Each token works once.'));
    } else if (kind === 'overcharge') {
      var added = v.overchargeOffer.added;
      p.appendChild(el('div', 'hsx-title', 'Overcharge your +' + added + '?'));
      btns.appendChild(btn('×2 Overcharge → +' + (added * 2), 'red', function () { send({ type: 'overcharge' }); }));
      btns.appendChild(btn('No', 'ghost', function () { send({ type: 'passOvercharge' }); }));
      p.appendChild(btns);
    } else if (kind === 'gary') {
      p.appendChild(el('div', 'hsx-title', 'Gary Card: flip until a wild card'));
      btns.appendChild(btn('Flip cards', '', function () { send({ type: 'garyFlip' }); }));
      p.appendChild(btns);
      var hand = snap.hand || [];
      if (hand.some(function (c) { return c.kind === 'hellNah'; }) && snap.room.settings.hellNah) p.appendChild(el('div', 'hsx-note', "Or play Tristen's Card to reject it."));
    } else if (kind === 'dump') {
      p.appendChild(el('div', 'hsx-title', 'Pick a colour to dump from your hand'));
      colorButtons('dumpColor').forEach(function (b) { btns.appendChild(b); });
      p.appendChild(btns);
    } else if (kind === 'next') {
      p.appendChild(el('div', 'hsx-title', 'Pick the colour that continues play'));
      colorButtons('nextColor').forEach(function (b) { btns.appendChild(b); });
      p.appendChild(btns);
    } else if (kind === 'neil') {
      p.appendChild(el('div', 'hsx-title', "Neil's Card: pick whose cards change colour"));
      v.players.filter(function (x) { return !x.out; }).forEach(function (x) {
        btns.appendChild(btn(x.id === id ? 'Yourself' : x.name, 'ghost', function () { send({ type: 'neilTarget', targetId: x.id }); }));
      });
      p.appendChild(btns);
    }
  }
  function handKey() { return snap.room.code + ':' + snap.room.handNumber; }

  // ---------- callouts ----------
  function obstacles() {
    var sel = '.hand, .hcard, .seat, .opp, .player, .nametag, .emote, .hs3d-emote, .hs3d-badge, [data-seat], .quickacts, .hud, .pile, .discard, .deck3d';
    return Array.prototype.slice.call(document.querySelectorAll(sel)).map(function (e) { return e.getBoundingClientRect(); }).filter(function (r) { return r.width > 4 && r.height > 4; });
  }
  function overlapArea(a, b) {
    var w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    var h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return w > 0 && h > 0 ? w * h : 0;
  }
  function showCallout(kind, main, sub, flips) {
    document.querySelectorAll('.hsx-callout').forEach(function (x) { x.remove(); });
    var c = el('div', 'hsx-callout ' + kind);
    c.appendChild(el('div', 'hsx-co-main', main));
    if (sub) c.appendChild(el('div', 'hsx-co-sub', sub));
    if (flips && flips.length) {
      var f = el('div', 'hsx-flips');
      flips.forEach(function (card, i) {
        var d = el('div', 'hsx-flip', card.kind === 'number' ? String(card.value) : card.kind === 'tenAgain' ? '10' : '★');
        d.style.background = card.color ? COLOR_FILL[card.color] : '#1c2030';
        d.style.animationDelay = (i * 0.12) + 's';
        if (i === flips.length - 1 && card.kind !== 'number' && card.kind !== 'tenAgain') d.classList.add('hit');
        f.appendChild(d);
      });
      c.appendChild(f);
    }
    document.body.appendChild(c);
    // choose the vertical spot with the least overlap against hands, seats, nametags and emotes
    var obs = obstacles();
    var best = null;
    [0.58, 0.62, 0.54, 0.66, 0.22, 0.18, 0.36, 0.30].forEach(function (frac) {
      c.style.top = (frac * 100) + '%';
      var r = c.getBoundingClientRect();
      var score = obs.reduce(function (s, o) { return s + overlapArea(r, o); }, 0);
      if (best === null || score < best.score) best = { frac: frac, score: score };
    });
    c.style.top = (best.frac * 100) + '%';
    requestAnimationFrame(function () { c.classList.add('show'); });
    setTimeout(function () { c.classList.remove('show'); setTimeout(function () { c.remove(); }, 300); }, flips && flips.length ? 4200 : 2800);
  }

  function syncCallouts(v) {
    var e = v.packEvent;
    if (e && e.id > seenEvent) {
      seenEvent = e.id;
      var who = e.playerName;
      if (e.kind === 'overcharge') showCallout('overcharge', 'OVERCHARGED +' + e.amount + '!', who + ' doubled it · stack now +' + e.after);
      else if (e.kind === 'secondWind') showCallout('secondWind', 'SECOND WIND!', who + ' dropped ' + e.before + ' and drew ' + e.amount + ' fresh' + (e.detail ? ' · ' + e.detail : ''));
      else if (e.kind === 'finalBlow') showCallout('finalBlow', 'FINAL BLOW!', e.detail === 'big' ? e.targetName + ' draws 25 · everyone else draws 5' : e.targetName + ' draws ' + e.amount);
      else if (e.kind === 'brink') showCallout('brink', 'WILD BRINK!', 'Everyone draws up to 24 cards');
      else if (e.kind === 'reverseDraw8') showCallout('reverseDraw8', 'REVERSE +8!', who + ' reversed · ' + (e.targetName || 'next player') + ' faces +' + e.amount);
      else if (e.kind === 'carlieCard') showCallout('carlieCard', 'CARLIE CARD!', who + ' dumped ' + e.amount + ', drew 1 and called STORM!');
      else if (e.kind === 'tenAgain') showCallout('tenAgain', '10 AGAIN!', who + ' plays again');
      else if (e.kind === 'neilsCard') { /* handled by recolor event */ }
    }
    var g = v.garyReveal;
    if (g && g.id !== seenReveal) {
      seenReveal = g.id;
      showCallout('garyCard', 'GARY CARD!', g.playerName + ' flipped ' + g.cards.length + ' card' + (g.cards.length === 1 ? '' : 's') + (g.ko ? ' and is knocked out' : ''), g.cards);
    }
    var rc = v.recolorEvent;
    if (rc && rc.id !== seenRecolor) {
      seenRecolor = rc.id;
      var colourName = ({ teal: 'Blue', coral: 'Red', violet: 'Green', amber: 'Yellow' })[rc.color] || rc.color;
      showCallout('neilsCard', "NEIL'S CARD!", (rc.targetId === rc.byId ? rc.byName + "'s own" : rc.targetName + "'s") + ' coloured cards are now ' + colourName + ' (' + rc.count + ')');
      recolorBurst(rc);
    }
  }
  function recolorBurst(rc) {
    var layer = el('div', 'hsx-recolor');
    var seat = document.querySelector('[data-seat="' + (window.CSS && CSS.escape ? CSS.escape(rc.targetId) : rc.targetId) + '"]');
    var r = seat ? seat.getBoundingClientRect() : { left: window.innerWidth / 2 - 40, top: window.innerHeight / 2, width: 80, height: 40 };
    for (var i = 0; i < 10; i++) {
      var d = document.createElement('i');
      d.style.left = (r.left + Math.random() * r.width) + 'px';
      d.style.top = (r.top + Math.random() * r.height) + 'px';
      d.style.background = COLOR_FILL[rc.color];
      d.style.animationDelay = (i * 0.06) + 's';
      layer.appendChild(d);
    }
    document.body.appendChild(layer);
    setTimeout(function () { layer.remove(); }, 2200);
  }

  function readLocalSnap() {
    try {
      var raw = localStorage.getItem('hs_local_game');
      if (!raw) return null;
      var data = JSON.parse(raw);
      var room = data && data.room;
      if (!room || !room.game) return null;
      if (!document.querySelector('.hand')) return null;
      var g = room.game;
      var you = room.hostId;
      var meP = (g.players || []).find(function (p) { return p.id === you; });
      return {
        room: { code: room.code, status: room.status, hostId: room.hostId, handNumber: room.handNumber, settings: room.settings || {}, mode: room.mode },
        seats: (room.seats || []).map(function (s) { return { id: s.id, name: s.name, bot: !!s.bot }; }),
        you: you,
        hand: meP ? meP.hand : [],
        view: {
          players: (g.players || []).map(function (p) { return { id: p.id, name: p.name, handCount: p.hand.length, out: p.out, calledLast: p.calledLast }; }),
          current: g.players[g.current] ? g.players[g.current].id : null,
          phase: g.phase,
          version: g.version,
          tokens: g.tokens || null,
          overchargeOffer: g.overchargeOffer ? { playerId: g.overchargeOffer.playerId, added: g.overchargeOffer.added } : null,
          packEvent: g.packEvent || null,
          garyReveal: g.garyReveal || null,
          recolorEvent: g.recolorEvent || null,
          handReveal: g.handReveal || null
        }
      };
    } catch (e) { return null; }
  }
  var queued = false;
  function schedule() { if (queued) return; queued = true; setTimeout(function () { queued = false; try { var local = readLocalSnap(); if (local && document.body && /vs bots/i.test(document.body.innerText || '')) { snap = local; } syncPreGame(); syncLobby(); syncGame(); } catch (e) { console.warn('expansions', e); } }, 60); }
  var mo = new MutationObserver(function () { schedule(); });
  function start() { mo.observe(document.body, { childList: true, subtree: true }); schedule(); setInterval(schedule, 1500); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.addEventListener('resize', schedule);
})();
