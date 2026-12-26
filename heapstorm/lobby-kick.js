/* Heapstorm COD-441: Public/Private lobby toggle, live Public Lobbies browser, and host Kick
 * (waiting lobby + mid-match, 2D and 3D). Self-contained overlay: it never edits the app bundle.
 * Server authority lives in heapstorm-api (/rooms/public, /rooms/:code/visibility, /rooms/:code/kick).
 */
(function () {
  'use strict';
  if (window.__hsLobbyKick) return;
  window.__hsLobbyKick = true;

  var API = 'https://svsvjhertztdubbhidxf.supabase.co/functions/v1/heapstorm-api';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN2c3ZqaGVydHp0ZHViYmhpZHhmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNzY3NTEsImV4cCI6MjExMjk1Mjc1MX0.b--ADSPqZsf-SfJJYa8Afq4eUie7qncToO4_m0JbHuQ';
  var wantPublic = true;      // Create Lobby toggle choice (default Public)
  var snap = null;            // latest room snapshot seen from the API
  var snapCode = '';
  var leftRoomKey = '';       // code:token already sent to /leave (avoids duplicate keepalive leaves)
  var kickedNotice = '';

  // ---- API key: reuse the anon key the app bundle already ships (read from any request it makes) ----
  var nativeFetch = window.fetch.bind(window);
  function headers() { return { 'content-type': 'application/json', apikey: KEY, authorization: 'Bearer ' + KEY }; }
  function api(path, body) {
    return nativeFetch(API + path, { method: body === undefined ? 'GET' : 'POST', headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || ('HTTP ' + r.status)); e.status = r.status; throw e; } return j; }); });
  }

  function roomCode() {
    var q = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (q.length === 5) return q;
    var el = document.querySelector('.lobby .roomcode');
    var t = el ? el.textContent.trim().toUpperCase() : '';
    return /^[A-Z0-9]{5}$/.test(t) ? t : '';
  }
  function token(code) { try { return localStorage.getItem('hs_token_' + code) || ''; } catch (e) { return ''; } }

  // ---- watch the app's own API traffic: learn the key, add isPublic on create, keep the latest snapshot ----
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
        try { var b = JSON.parse(init.body); b.isPublic = wantPublic; init = Object.assign({}, init, { body: JSON.stringify(b) }); } catch (e) {}
      }
      var p = nativeFetch(input, init);
      if (method === 'POST' && /^\/rooms\/([A-Z0-9]{5})\/leave\b/i.test(path)) {
        var leaveCode = path.match(/^\/rooms\/([A-Z0-9]{5})\/leave\b/i)[1].toUpperCase();
        leftRoomKey = leaveCode + ':' + token(leaveCode);
        if (snapCode === leaveCode) { snap = null; snapCode = ''; }
        p.then(function () { if (typeof refreshList === 'function') refreshList(true); }).catch(function () {});
      }
      if (/^\/rooms\/[A-Z0-9]{5}\//i.test(path) && path.indexOf('/leave') === -1) {
        p.then(function (r) {
          if (!r.ok) return;
          r.clone().json().then(function (j) {
            if (j && j.room && j.room.code && Array.isArray(j.seats)) { snap = j; snapCode = j.room.code; leftRoomKey = ''; schedule(); }
          }).catch(function () {});
        }).catch(function () {});
      }
      // a kicked player: the app already returns to the menu on "Unknown player"; show the host-removal notice
      if (/\/me\?/.test(path)) {
        p.then(function (r) {
          if (r.status !== 403) return;
          r.clone().json().then(function (j) {
            if (j && /removed from the lobby by the host/.test(j.error || '')) showKickedNotice('You were removed from the lobby by the host');
          }).catch(function () {});
        }).catch(function () {});
      }
      if (/\/join$/.test(path)) {
        p.then(function (r) {
          if (r.status !== 403) return;
          r.clone().json().then(function (j) {
            if (j && /cannot rejoin/.test(j.error || '')) showKickedNotice('You cannot rejoin this lobby');
          }).catch(function () {});
        }).catch(function () {});
      }
      return p;
    }
    return nativeFetch(input, init);
  };

  // ---------- UI helpers ----------
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function showKickedNotice(msg) {
    kickedNotice = msg;
    var n = document.getElementById('hslk-notice');
    if (!n) { n = el('div', '', ''); n.id = 'hslk-notice'; n.setAttribute('role', 'alert'); document.body.appendChild(n); }
    n.textContent = msg;
    n.hidden = false;
    clearTimeout(showKickedNotice.t);
    showKickedNotice.t = setTimeout(function () { n.hidden = true; }, 7000);
  }

  function toast(msg) {
    var n = document.getElementById('hslk-toast');
    if (!n) { n = el('div'); n.id = 'hslk-toast'; document.body.appendChild(n); }
    n.textContent = msg; n.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { n.hidden = true; }, 3500);
  }

  // ---------- 1. Public / Private toggle on the Create screen ----------
  function toggleEl(id, isPublic, onPick, label) {
    var wrap = document.getElementById(id);
    if (!wrap) {
      wrap = el('div', 'hslk-vis'); wrap.id = id;
      wrap.appendChild(el('span', 'hslk-vis-label', label));
      var seg = el('div', 'hslk-seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Lobby visibility');
      [['public', '🌐 Public'], ['private', '🔒 Private']].forEach(function (o) {
        var b = el('button', 'hslk-opt', o[1]); b.type = 'button'; b.dataset.v = o[0]; b.setAttribute('role', 'radio');
        b.addEventListener('click', function (ev) { ev.preventDefault(); onPick(o[0] === 'public'); });
        seg.appendChild(b);
      });
      wrap.appendChild(seg);
      wrap.appendChild(el('small', 'hslk-vis-hint', ''));
    }
    wrap.querySelectorAll('.hslk-opt').forEach(function (b) {
      var on = (b.dataset.v === 'public') === !!isPublic;
      b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    wrap.querySelector('.hslk-vis-hint').textContent = isPublic ? 'Listed under Public Lobbies so anyone can join.' : 'Hidden. Only people with the code or invite link can join.';
    return wrap;
  }

  function findButton(text) {
    var bs = document.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) if (bs[i].textContent.trim() === text) return bs[i];
    return null;
  }

  function renderCreateToggles() {
    [['Create Room', 'hslk-create-vis'], ['📺 Host / Open Table Screen', 'hslk-same-vis']].forEach(function (pair) {
      var btn = findButton(pair[0]);
      var existing = document.getElementById(pair[1]);
      if (!btn) { if (existing) existing.remove(); return; }
      var t = toggleEl(pair[1], wantPublic, function (v) { wantPublic = v; schedule(); }, 'Lobby visibility');
      if (t.nextSibling !== btn || t.parentNode !== btn.parentNode) btn.parentNode.insertBefore(t, btn);
    });
  }

  // ---------- 2. Public Lobbies browser on the Join screen ----------
  var lobbies = null, lastListAt = 0, listBusy = false;
  function joinScreenAnchor() {
    var code = document.querySelector('section.panel.home input.code');
    return code ? code.closest('.row') : null;
  }
  function refreshList(force) {
    if (listBusy || (!force && Date.now() - lastListAt < 4000)) return;
    listBusy = true; lastListAt = Date.now();
    api('/rooms/public').then(function (j) { lobbies = Array.isArray(j.lobbies) ? j.lobbies : []; renderList(); })
      .catch(function () {}).then(function () { listBusy = false; });
  }
  function setReactValue(input, value) {
    var setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function joinLobby(code) {
    // Use the app's own Join button so the app enters the room exactly as a manual code join does.
    var row = joinScreenAnchor();
    var input = row && row.querySelector('input.code');
    var btn = row && row.querySelector('button');
    if (!input || !btn) { toast('Open Play Online to join'); return; }
    setReactValue(input, code);
    setTimeout(function () {
      // app buttons activate on pointer down+up (tap helper), not on click
      var opts = { bubbles: true, cancelable: true, pointerType: 'mouse', button: 0, clientX: 1, clientY: 1 };
      btn.dispatchEvent(new PointerEvent('pointerdown', opts));
      btn.dispatchEvent(new PointerEvent('pointerup', opts));
      setTimeout(function () { refreshList(true); }, 1500);
    }, 80);
  }
  function renderList() {
    var anchor = joinScreenAnchor();
    var box = document.getElementById('hslk-public');
    // only on the player join screen (not the tabletop-device join)
    var tabletop = anchor && /Tabletop/.test((anchor.querySelector('button') || {}).textContent || '');
    if (!anchor || tabletop) { if (box) box.remove(); return; }
    if (!box) {
      box = el('section', 'hslk-public'); box.id = 'hslk-public';
      var head = el('div', 'hslk-public-head');
      head.appendChild(el('strong', '', '🌐 Public Lobbies'));
      var rb = el('button', 'hslk-refresh', '↻'); rb.type = 'button'; rb.title = 'Refresh'; rb.setAttribute('aria-label', 'Refresh public lobbies');
      rb.addEventListener('click', function () { refreshList(true); });
      head.appendChild(rb);
      box.appendChild(head);
      box.appendChild(el('div', 'hslk-public-rows'));
    }
    if (box.previousSibling !== anchor || box.parentNode !== anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling);
    var rows = box.querySelector('.hslk-public-rows');
    var list = lobbies || [];
    // prefix distinguishes 'not loaded yet' (lobbies === null) from 'loaded, none open' ([])
    var sig = (lobbies ? '1:' : '0:') + JSON.stringify(list);
    if (rows.dataset.sig === sig) return;
    rows.dataset.sig = sig;
    rows.textContent = '';
    if (!list.length) { rows.appendChild(el('p', 'hslk-empty', 'Looking for a lobby…')); return; }
    list.forEach(function (l) {
      var r = el('div', 'hslk-row');
      r.appendChild(el('span', 'hslk-code', l.code));
      var info = el('span', 'hslk-info');
      info.appendChild(el('span', 'hslk-host', l.hostName + (l.sameRoom ? ' · Same Room' : '')));
      info.appendChild(el('span', 'hslk-count', l.players + '/' + l.maxPlayers + ' players'));
      r.appendChild(info);
      var j = el('button', 'hslk-join', 'Join'); j.type = 'button';
      j.addEventListener('click', function () { j.disabled = true; joinLobby(l.code); });
      r.appendChild(j);
      rows.appendChild(r);
    });
  }

  // ---------- room state helpers ----------
  function currentSnap() {
    var code = roomCode();
    return snap && code && snapCode === code ? snap : null;
  }
  function isHost(s) { return !!(s && s.you && s.room.hostId === s.you && !s.table); }
  var lastMeAt = 0;
  function ensureSnap() {
    var code = roomCode();
    if (!code || !token(code)) return;
    if (Date.now() - lastMeAt < 5000) return;
    lastMeAt = Date.now();
    api('/rooms/' + code + '/me?token=' + encodeURIComponent(token(code))).then(function (j) {
      if (j && j.room) { snap = j; snapCode = j.room.code; schedule(); }
    }).catch(function (e) {
      if (/removed from the lobby by the host/.test(e.message || '')) showKickedNotice('You were removed from the lobby by the host');
    });
  }

  function setVisibility(v) {
    var s = currentSnap(); if (!s) return;
    api('/rooms/' + s.room.code + '/visibility', { token: token(s.room.code), isPublic: v }).then(function (j) {
      if (j && j.room) { snap = j; snapCode = j.room.code; }
      toast(v ? 'Lobby is Public' : 'Lobby is Private'); schedule();
    }).catch(function (e) { toast(e.message); });
  }

  // ---------- 3. Host visibility toggle + Kick buttons in the waiting lobby ----------
  function renderLobby() {
    var lobby = document.querySelector('section.panel.lobby');
    var s = currentSnap();
    var vis = document.getElementById('hslk-lobby-vis');
    if (!lobby || !s || !lobby.querySelector('.roomcode')) {
      if (vis) vis.remove();
      document.querySelectorAll('ul.seats .hslk-kick-inline').forEach(function (b) { b.remove(); });
      return;
    }
    var host = isHost(s);
    if (host) {
      var t = toggleEl('hslk-lobby-vis', s.room.isPublic === true, setVisibility, 'This lobby is');
      var seats = lobby.querySelector('ul.seats');
      if (seats && (t.nextSibling !== seats || t.parentNode !== seats.parentNode)) seats.parentNode.insertBefore(t, seats);
    } else if (vis) vis.remove();

    var lis = lobby.querySelectorAll('ul.seats > li');
    var people = s.seats.concat((s.spectators || []).map(function (x) { return { id: x.id, name: x.name, spectator: true }; }));
    lis.forEach(function (li, i) {
      var p = people[i];
      var btn = li.querySelector('.hslk-kick-inline');
      var show = host && p && p.id !== s.you && !p.bot;
      if (!show) { if (btn) btn.remove(); return; }
      if (!btn) {
        btn = el('button', 'hslk-kick-inline', 'Kick'); btn.type = 'button';
        li.appendChild(btn);
      }
      btn.dataset.id = p.id; btn.dataset.name = p.name;
      armKick(btn);
    });
  }

  // two-tap confirm: first tap turns the button into "Confirm?", second tap kicks (resets after 3 s)
  function armKick(btn) {
    if (btn.dataset.armedBound) return;
    btn.dataset.armedBound = '1';
    btn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (btn.dataset.armed !== '1') {
        btn.dataset.armed = '1'; btn.dataset.label = btn.textContent; btn.textContent = 'Confirm?'; btn.classList.add('armed');
        clearTimeout(btn._t);
        btn._t = setTimeout(function () { btn.dataset.armed = ''; btn.textContent = btn.dataset.label || 'Kick'; btn.classList.remove('armed'); }, 3000);
        return;
      }
      clearTimeout(btn._t);
      btn.disabled = true;
      doKick(btn.dataset.id, btn.dataset.name);
    });
  }

  function doKick(id, name) {
    var s = currentSnap(); if (!s) return;
    api('/rooms/' + s.room.code + '/kick', { token: token(s.room.code), targetSeatId: id }).then(function (j) {
      if (j && j.room) { snap = j; snapCode = j.room.code; }
      toast((name || 'Player') + ' was removed');
      closePanel(); schedule();
    }).catch(function (e) { toast(e.message || 'Kick failed'); schedule(); });
  }

  // ---------- 4. Mid-match host Kick (2D + 3D): small header button + player list panel ----------
  function matchActive() {
    var s = currentSnap();
    return !!(s && s.room.status !== 'lobby' && document.querySelector('.app.game, .seat.opp, .hs3d-canvas, canvas'));
  }
  function renderMatchKick() {
    var s = currentSnap();
    var nav = document.querySelector('nav.hud-nav') || document.querySelector('header.top nav');
    var btn = document.getElementById('hslk-match-btn');
    var show = !!(nav && s && isHost(s) && s.room.status !== 'lobby' && !document.querySelector('section.panel.lobby'));
    if (!show) { if (btn) btn.remove(); closePanel(); return; }
    if (!btn) {
      btn = el('button', 'hslk-match-btn', 'Kick'); btn.type = 'button'; btn.id = 'hslk-match-btn';
      btn.title = 'Host: remove a player';
      btn.addEventListener('click', function (ev) { ev.preventDefault(); togglePanel(); });
    }
    if (btn.parentNode !== nav) nav.insertBefore(btn, nav.firstChild);
  }
  function closePanel() { var p = document.getElementById('hslk-panel'); if (p) p.remove(); }
  function togglePanel() { if (document.getElementById('hslk-panel')) closePanel(); else openPanel(); }
  function openPanel() {
    var s = currentSnap(); if (!s) return;
    closePanel();
    var p = el('div', 'hslk-panel'); p.id = 'hslk-panel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Remove a player');
    var head = el('div', 'hslk-panel-head');
    var title = el('strong', '', 'Remove a player'); title.className = 'hslk-panel-title'; head.appendChild(title);
    var x = el('button', 'hslk-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', closePanel);
    head.appendChild(x);
    p.appendChild(head);
    var others = s.seats.filter(function (q) { return q.id !== s.you && !q.bot; })
      .concat((s.spectators || []).filter(function (q) { return q.id !== s.you; }).map(function (q) { return { id: q.id, name: q.name + ' (watching)' }; }));
    if (!others.length) p.appendChild(el('p', 'hslk-empty', 'No other players to remove.'));
    others.forEach(function (q) {
      var r = el('div', 'hslk-prow');
      r.appendChild(el('span', 'hslk-pname', q.name));
      var k = el('button', 'hslk-kick-inline', 'Kick'); k.type = 'button'; k.dataset.id = q.id; k.dataset.name = q.name;
      armKick(k);
      r.appendChild(k);
      p.appendChild(r);
    });
    p.appendChild(el('small', 'hslk-panel-hint', 'Tap Kick, then Confirm. Removed players cannot rejoin this room.'));
    document.body.appendChild(p);
    placePanel(p);
  }

  // Place the kick panel where it covers no seat, nameplate, badge, emote, turn callout, hand card or
  // the 3D toggle. Keeps the original spot when that spot is already clear; otherwise picks the clear
  // spot closest to it (ties prefer higher, then more to the left).
  var OBSTACLES = '.status, .quickacts, .sort-toggle, .mini-log, header.hud, header.top, .hs-comp-pill, .hs-comp-card, .seat, .nameplate, .hs3d-badge, .hs3d-emote, .emote-bubble, .emote-btn, .your-turn-pop, .seat-callout, .pile-callout, .hs3d-callout, .hand, [data-card], .hs3d-toggle, .modal';
  function visibleRect(e) {
    var cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) return null;
    var r = e.getBoundingClientRect();
    return (r.width > 0 && r.height > 0) ? r : null;
  }
  // In 3D the DOM hand is opacity:0 and the visible hand is drawn on the canvas, reaching higher than the DOM rects
  // (~70px on phones, ~20px on wider screens). Treat that taller band as the hand.
  function hand3dRect() {
    if (!document.documentElement.classList.contains('hs3d-on')) return null;
    var cards = document.querySelectorAll('.app.game .hand .hcard');
    var top = Infinity, left = Infinity, right = -Infinity, bottom = -Infinity;
    cards.forEach(function (e) { var r = e.getBoundingClientRect(); if (!r.width) return; top = Math.min(top, r.top); left = Math.min(left, r.left); right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom); });
    if (top === Infinity) return null;
    var lift = window.innerWidth < 700 ? 76 : 28;
    return { left: Math.min(left, 0), top: top - lift, right: Math.max(right, window.innerWidth), bottom: bottom };
  }
  function obstacleRects() {
    var out = [];
    document.querySelectorAll(OBSTACLES).forEach(function (e) {
      if (e.closest && e.closest('#hslk-panel')) return;
      // In 3D the 2D .seat boxes are transparent placeholders; the visible players are the 3D models + .hs3d-badge labels
      if (document.documentElement.classList.contains('hs3d-on') && e.matches('.seat, .nameplate')) return;
      var r = visibleRect(e); if (r) out.push(r);
    });
    var h3 = hand3dRect(); if (h3) out.push(h3);
    // "Your turn" / "<name>'s turn" status text (class names differ between 2D and 3D)
    document.querySelectorAll('div, span, p, strong').forEach(function (e) {
      if (e.children.length || (e.closest && e.closest('#hslk-panel'))) return;
      if (!/^\s*(Your turn|.+'s turn)\s*$/.test(e.textContent || '')) return;
      var r = visibleRect(e); if (r) out.push(r);
    });
    return out;
  }
  function overlapArea(a, b, pad) {
    var w = Math.min(a.right, b.right + pad) - Math.max(a.left, b.left - pad);
    var h = Math.min(a.bottom, b.bottom + pad) - Math.max(a.top, b.top - pad);
    return (w > 0 && h > 0) ? w * h : 0;
  }
  function placePanel(p) {
    var bar = document.querySelector('header.hud') || document.querySelector('header.top');
    var bottom = bar ? bar.getBoundingClientRect().bottom : 44;
    var top = bottom + 6;
    var phone = window.innerWidth <= 700;
    var on3d = document.documentElement.classList.contains('hs3d-on');
    // preferred spot (original placement)
    var prefLeft = 8;
    if (phone && !on3d) {
      // 2D phone layout: the opponent seat sits at the top centre, so drop the panel just below it
      document.querySelectorAll('.seat.opp').forEach(function (seat) {
        var r = seat.getBoundingClientRect();
        if (r.width && r.right > 8 && r.left < 236) top = Math.max(top, r.bottom + 8);
      });
      // phones: 2D uses the open right side between the table and the hand
      var table = document.querySelector('.table');
      var top2 = table ? table.getBoundingClientRect().bottom - 4 : bottom + 6;
      top = top2;
      prefLeft = window.innerWidth - 6 - p.getBoundingClientRect().width;
    }
    var W = p.getBoundingClientRect().width, H = p.getBoundingClientRect().height;
    var vw = window.innerWidth, vh = window.innerHeight;
    prefLeft = Math.max(4, Math.min(prefLeft, vw - W - 4));
    top = Math.max(4, Math.min(top, vh - H - 4));
    var obs = obstacleRects();
    function cost(x, y) {
      var a = { left: x, top: y, right: x + W, bottom: y + H };
      var c = 0;
      for (var i = 0; i < obs.length; i++) c += overlapArea(a, obs[i], 4);
      return c;
    }
    var best = { x: prefLeft, y: top, c: cost(prefLeft, top) };
    if (best.c > 0) {
      var bestD = Infinity;
      var minY = Math.max(4, Math.round(bottom + 4));
      for (var y = minY; y + H <= vh - 4; y += 4) {
        for (var x = 4; x + W <= vw - 4; x += 4) {
          var c = cost(x, y);
          if (c > best.c) continue;
          var d = Math.abs(x - prefLeft) + Math.abs(y - top);
          if (c < best.c || d < bestD) { best = { x: x, y: y, c: c }; bestD = d; }
        }
      }
    }
    p.style.bottom = 'auto';
    p.style.right = 'auto';
    p.style.left = Math.round(best.x) + 'px';
    p.style.top = Math.round(best.y) + 'px';
    p.dataset.overlap = String(Math.round(best.c));
  }

  // ---------- main loop ----------
  var queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; render(); }); }
  function render() {
    try {
      renderCreateToggles();
      if (joinScreenAnchor()) refreshList(false);
      renderList();
      ensureSnap();
      renderLobby();
      renderMatchKick();
    } catch (e) { console.warn('lobby-kick', e); }
  }
  var mo = new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var t = muts[i].target;
      if (t && t.closest && t.closest('#hslk-public, #hslk-panel, .hslk-vis, #hslk-notice, #hslk-toast')) continue;
      schedule(); return;
    }
  });
  function leaveWaitingLobbyOnUnload() {
    var code = roomCode() || snapCode;
    if (!code) return;
    // Only auto-leave on tab close / navigation when sitting in a waiting lobby (never mid-match)
    var inLobby = (snap && snapCode === code && snap.room && snap.room.status === 'lobby') || !!document.querySelector('.lobby .roomcode');
    if (!inLobby) return;
    var tok = token(code);
    if (!tok) return;
    var key = code + ':' + tok;
    if (leftRoomKey === key) return;
    leftRoomKey = key;
    try {
      nativeFetch(API + '/rooms/' + code + '/leave', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ token: tok }),
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }
  function start() {
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('pagehide', leaveWaitingLobbyOnUnload);
    window.addEventListener('beforeunload', leaveWaitingLobbyOnUnload);
    render();
    setInterval(function () { if (joinScreenAnchor()) refreshList(false); render(); }, 4000);
    // live refresh: any cg_rooms change (created, joined, started, closed) re-reads the filtered public list
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });
    document.addEventListener('pointerdown', function (e) {
      var p = document.getElementById('hslk-panel');
      if (p && !p.contains(e.target) && !(e.target.closest && e.target.closest('#hslk-match-btn'))) closePanel();
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
