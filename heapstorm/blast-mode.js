/* Heapstorm Blast Mode (COD-460): Classic vs ⚡ Blast Mode picker, public-lobby mode badges,
 * and the two-button Card Launcher (Yellow Hit + Red Overdrive) with card spray + Web Audio SFX.
 * Self-contained overlay: never edits the app bundle. Classic rooms are untouched (nothing renders unless room.mode === 'blast').
 * Server authority: heapstorm-api (/rooms mode, /rooms/:code/mode, /rooms/:code/launcher, snapshot view.blast + lastBlast).
 */
(function () {
  'use strict';
  if (window.__hsBlastMode) return;
  window.__hsBlastMode = true;

  var API = 'https://svsvjhertztdubbhidxf.supabase.co/functions/v1/heapstorm-api';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN2c3ZqaGVydHp0ZHViYmhpZHhmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNzY3NTEsImV4cCI6MjExMjk1Mjc1MX0.b--ADSPqZsf-SfJJYa8Afq4eUie7qncToO4_m0JbHuQ';
  var HINT = 'Two-button card launcher: press your luck instead of fixed draws';
  var wantMode = 'classic';
  try { wantMode = sessionStorage.getItem('hs_blast_want') === 'blast' ? 'blast' : 'classic'; } catch (e) {}
  var snap = null, snapCode = '';
  var publicModes = {};
  var publicAt = 0, publicBusy = false;
  var seenBlastId = 0, seenBlastRoom = '';
  var scheduled = false;
  var busy = false;

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  var nativeFetch = window.fetch.bind(window);
  function headers() { return { 'content-type': 'application/json', apikey: KEY, authorization: 'Bearer ' + KEY }; }
  function api(path, body) {
    return nativeFetch(API + path, { method: body === undefined ? 'GET' : 'POST', headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || ('HTTP ' + r.status)); e.status = r.status; throw e; } return j; }); });
  }
  function tableCode() {
    var q = new URLSearchParams(location.search);
    if (q.get('table') !== '1') return '';
    return (q.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  }
  function roomCode() {
    var t = tableCode(); if (t.length === 5) return t;
    var q = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (q.length === 5) return q;
    var e = document.querySelector('.lobby .roomcode');
    var s = e ? e.textContent.trim().toUpperCase() : '';
    return /^[A-Z0-9]{5}$/.test(s) ? s : '';
  }
  function token(code) { try { return localStorage.getItem('hs_token_' + code) || ''; } catch (e) { return ''; } }
  function tableToken(code) { try { return localStorage.getItem('hs_table_' + code) || ''; } catch (e) { return ''; } }
  function isTable() { return tableCode().length === 5; }

  function takeSnap(j) {
    if (!j || !j.room || !j.room.code || !Array.isArray(j.seats)) return;
    snap = j; snapCode = j.room.code;
    schedule();
  }

  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.indexOf('/functions/v1/heapstorm-api') === -1) return nativeFetch(input, init);
    try {
      var h = (init && init.headers) || (input && input.headers);
      var k = h && (typeof h.get === 'function' ? h.get('apikey') : (h.apikey || h['apikey']));
      if (k) KEY = k;
    } catch (e) {}
    var path = url.slice(url.indexOf('/heapstorm-api') + '/heapstorm-api'.length);
    var method = ((init && init.method) || 'GET').toUpperCase();
    if (method === 'POST' && /^\/rooms\/?(\?|$)/.test(path) && init && typeof init.body === 'string') {
      try { var b = JSON.parse(init.body); if (wantMode === 'blast') b.mode = 'blast'; init = Object.assign({}, init, { body: JSON.stringify(b) }); } catch (e) {}
    }
    var p = nativeFetch(input, init);
    if (/^\/rooms\/public\/?(\?|$)/.test(path)) {
      p.then(function (r) { if (r.ok) r.clone().json().then(notePublic).catch(function () {}); }).catch(function () {});
    }
    if (/^\/rooms\/[A-Z0-9]{5}\//i.test(path) && !/\/leave\b/i.test(path)) {
      p.then(function (r) { if (r.ok) r.clone().json().then(takeSnap).catch(function () {}); }).catch(function () {});
    }
    if (/^\/rooms\/[A-Z0-9]{5}\/leave\b/i.test(path)) {
      p.then(function () { snap = null; snapCode = ''; schedule(); }).catch(function () {});
    }
    return p;
  };
  function notePublic(j) {
    if (!j || !Array.isArray(j.lobbies)) return;
    publicModes = {};
    j.lobbies.forEach(function (l) { publicModes[l.code] = l.mode === 'blast' ? 'blast' : 'classic'; });
    publicAt = Date.now();
    schedule();
  }

  function toast(msg) {
    var n = document.getElementById('hsb-toast');
    if (!n) { n = el('div'); n.id = 'hsb-toast'; document.body.appendChild(n); }
    n.textContent = msg; n.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(function () { n.hidden = true; }, 3200);
  }

  function findButton(pred) {
    var bs = document.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) if (pred(bs[i].textContent.trim())) return bs[i];
    return null;
  }
  function modeSeg(id, current, onPick, locked) {
    var wrap = document.getElementById(id);
    if (!wrap) {
      wrap = el('div', 'hsb-mode'); wrap.id = id;
      wrap.appendChild(el('span', 'hsb-mode-label', 'Game mode'));
      var seg = el('div', 'hsb-seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Game mode');
      [['classic', 'Classic'], ['blast', '⚡ Blast Mode']].forEach(function (o) {
        var b = el('button', 'hsb-opt hsb-opt-' + o[0], o[1]); b.type = 'button'; b.dataset.v = o[0]; b.setAttribute('role', 'radio');
        b.addEventListener('click', function (ev) { ev.preventDefault(); if (b.disabled) return; if (wrap._pick) wrap._pick(o[0]); });
        seg.appendChild(b);
      });
      wrap.appendChild(seg);
      wrap.appendChild(el('small', 'hsb-mode-hint', ''));
    }
    wrap._pick = onPick;
    wrap.querySelectorAll('.hsb-opt').forEach(function (b) {
      var on = b.dataset.v === current;
      b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.disabled = !!locked && !on;
    });
    wrap.querySelector('.hsb-mode-hint').textContent = current === 'blast' ? '⚡ ' + HINT : 'Classic Heapstorm: fixed draw cards and draw-until-playable.';
    return wrap;
  }
  function setWant(m) { wantMode = m; try { sessionStorage.setItem('hs_blast_want', m); } catch (e) {} schedule(); }

  function renderCreatePickers() {
    var anchors = [
      ['hsb-create-mode', function (t) { return t === 'Create Room'; }],
      ['hsb-same-mode', function (t) { return /Host \/ Open Table Screen/.test(t); }]
    ];
    anchors.forEach(function (a) {
      var btn = findButton(a[1]);
      var existing = document.getElementById(a[0]);
      if (!btn) { if (existing) existing.remove(); return; }
      var w = modeSeg(a[0], wantMode, setWant, false);
      var ref = btn;
      var vis = btn.previousElementSibling;
      if (vis && vis.classList.contains('hslk-vis')) ref = vis;
      if (w.nextSibling !== ref || w.parentNode !== ref.parentNode) ref.parentNode.insertBefore(w, ref);
    });
  }

  function currentSnap() { var c = roomCode(); return snap && c && snapCode === c ? snap : null; }
  function renderLobbyMode() {
    var lobby = document.querySelector('section.panel.lobby');
    var s = currentSnap();
    var box = document.getElementById('hsb-lobby-mode');
    if (!lobby || !s || s.room.status !== 'lobby' || !lobby.querySelector('.roomcode')) { if (box) box.remove(); return; }
    var mode = s.room.mode === 'blast' ? 'blast' : 'classic';
    var host = s.you && s.room.hostId === s.you;
    var w = modeSeg('hsb-lobby-mode', mode, function (m) {
      if (!host || m === mode) return;
      api('/rooms/' + s.room.code + '/mode', { token: token(s.room.code), mode: m }).then(function (j) {
        takeSnap(j); toast(m === 'blast' ? '⚡ Blast Mode on' : 'Classic mode on');
      }).catch(function (e) { toast(e.message); });
    }, !host);
    w.classList.toggle('hsb-locked', !host);
    var anchor = lobby.querySelector('.hslk-lobby-vis') || lobby.querySelector('ul.seats');
    if (anchor) { if (w.nextSibling !== anchor || w.parentNode !== anchor.parentNode) anchor.parentNode.insertBefore(w, anchor); }
    else if (w.parentNode !== lobby) lobby.appendChild(w);
  }

  function refreshPublic() {
    if (publicBusy || Date.now() - publicAt < 5000) return;
    if (!document.querySelector('.hslk-public-rows')) return;
    publicBusy = true;
    api('/rooms/public').then(notePublic).catch(function () {}).then(function () { publicBusy = false; });
  }
  function renderBadges() {
    var rows = document.querySelectorAll('.hslk-public-rows .hslk-row');
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var codeEl = r.querySelector('.hslk-code');
      var code = codeEl ? codeEl.textContent.trim().toUpperCase() : '';
      var mode = publicModes[code] || 'classic';
      var badge = r.querySelector('.hsb-badge');
      if (!badge) { badge = el('span', 'hsb-badge'); var info = r.querySelector('.hslk-info') || r; info.appendChild(badge); }
      var txt = mode === 'blast' ? '⚡ Blast' : 'Classic';
      if (badge.textContent !== txt) badge.textContent = txt;
      badge.classList.toggle('blast', mode === 'blast');
      badge.classList.toggle('classic', mode !== 'blast');
    }
  }

  var LABEL = {
    'Draw 2': 'Blast 2', 'Draw 4': 'Blast 4', 'Wild Reverse Draw 4': 'Reverse Blast 4', 'Wild Draw 6': 'Wild Blast 6',
    'Wild Draw 10': 'Wild Overdrive', 'Wild Colour Roulette': 'Wild Duel'
  };
  function blastLabelFor(aria) {
    for (var k in LABEL) if (aria === k || aria.slice(-(k.length + 1)) === ' ' + k) return { from: k, to: LABEL[k] };
    return null;
  }
  function relabelCards(on) {
    var cards = document.querySelectorAll('svg.card');
    for (var i = 0; i < cards.length; i++) {
      var svg = cards[i];
      if (!on) { if (svg.dataset.hsbOrig) restoreCard(svg); continue; }
      var aria = svg.getAttribute('aria-label') || '';
      if (svg.dataset.hsbOrig && svg.dataset.hsbDone === '1') continue;
      var m = blastLabelFor(aria);
      if (!m) continue;
      svg.dataset.hsbOrig = aria;
      svg.setAttribute('aria-label', aria.replace(m.from, m.to));
      var texts = svg.querySelectorAll('text');
      var isRed = m.to === 'Wild Overdrive', isDuel = m.to === 'Wild Duel';
      for (var t = 0; t < texts.length; t++) {
        var tx = texts[t];
        if (tx.dataset.hsbT === undefined) tx.dataset.hsbT = tx.textContent;
        var v = tx.dataset.hsbT;
        if (isRed && v === '+10') { tx.textContent = 'OD'; tx.setAttribute('font-size', '30'); }
        else if (isDuel && v === 'ROULETTE') { tx.textContent = 'DUEL'; }
        else if (m.to === 'Reverse Blast 4' && v === 'REVERSE') { tx.textContent = 'REV BLAST'; }
      }
      if (!isRed && !isDuel && !svg.querySelector('.hsb-tag')) {
        var tag = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        tag.setAttribute('class', 'hsb-tag');
        tag.setAttribute('x', '50'); tag.setAttribute('y', m.to === 'Reverse Blast 4' ? '128' : '118');
        tag.setAttribute('text-anchor', 'middle'); tag.setAttribute('font-size', '11'); tag.setAttribute('font-weight', '900');
        tag.setAttribute('letter-spacing', '1'); tag.setAttribute('fill', '#1b1b1b'); tag.setAttribute('stroke', '#ffffff'); tag.setAttribute('stroke-width', '2.5'); tag.setAttribute('paint-order', 'stroke'); tag.setAttribute('font-family', 'system-ui, sans-serif');
        tag.textContent = 'BLAST';
        svg.appendChild(tag);
      }
      svg.classList.add('hsb-card');
      svg.classList.toggle('hsb-card-red', isRed || isDuel);
      svg.dataset.hsbDone = '1';
    }
    relabelText(on);
  }
  // 3D forced-action callout: rewrite classic draw-stack wording for the launcher.
  function relabelCallout(on) {
    var c = document.querySelector('.hs3d-callout');
    if (!c) return;
    var parts = c.querySelectorAll('.hs3d-callout-kicker, .hs3d-callout-badge, .hs3d-callout-sub, .hs3d-callout-btn, .hs3d-action-toast');
    var all = Array.prototype.slice.call(parts);
    var toasts = document.querySelectorAll('.hs3d-action-toast');
    for (var q = 0; q < toasts.length; q++) all.push(toasts[q]);
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (!on) {
        if (e.dataset.hsbC !== undefined && e.textContent !== e.dataset.hsbC) e.textContent = e.dataset.hsbC;
        if (e.dataset.hsbC !== undefined) delete e.dataset.hsbC;
        continue;
      }
      var cur = e.textContent;
      if (e.dataset.hsbC !== undefined && e.dataset.hsbOut === cur) continue;
      var src = cur;
      var red = false;
      var snapNow = currentSnap();
      var bl = snapNow && snapNow.view && snapNow.view.blast;
      if (bl && bl.forcedButton === 'red') red = true;
      var out = src;
      out = out.replace(/DRAW STACK ON YOU/g, red ? 'RED OVERDRIVE ON YOU' : 'BLAST STACK ON YOU');
      out = out.replace(/\+(\d+) INCOMING!/g, function (m, n) { return red ? 'RED OVERDRIVE!' : n + ' YELLOW PRESS' + (n === '1' ? '' : 'ES') + '!'; });
      out = out.replace(/Stack \+\d+\+, play ([A-Za-z]+) Reverse, or take \+(\d+)/g, function (m, col, n) {
        return red ? 'Stack a Wild Overdrive, or hold RED OVERDRIVE' : 'Stack a Blast card (+' + n + ' or higher), play ' + col + ' Reverse, or press YELLOW (' + n + ' press' + (n === '1' ? '' : 'es') + ')';
      });
      out = out.replace(/Take \+(\d+)/g, function (m, n) { return red ? 'Hold RED OVERDRIVE' : 'Press YELLOW (' + n + ' left)'; });
      out = out.replace(/take \+(\d+)/g, 'press the launcher');
      for (var sIdx = 0; sIdx < TEXT_SWAPS.length; sIdx++) out = out.replace(TEXT_SWAPS[sIdx][0], TEXT_SWAPS[sIdx][1]);
      e.dataset.hsbC = src;
      if (out !== cur) e.textContent = out;
      e.dataset.hsbOut = e.textContent;
      if (e.classList.contains('hs3d-callout-btn')) e.setAttribute('aria-label', e.textContent + ' (same as the launcher)');
    }
  }

  // Draw-pile caption ("Take +4 · 169") becomes the launcher prompt in Blast Mode.
  function relabelDeck(on) {
    var spans = document.querySelectorAll('button.pile > span:not(.deck-stack)');
    var snapNow = currentSnap();
    var bl = snapNow && snapNow.view && snapNow.view.blast;
    var red = !!(bl && bl.forcedButton === 'red');
    for (var i = 0; i < spans.length; i++) {
      var e = spans[i];
      if (!on) { if (e.dataset.hsbD !== undefined) { e.textContent = e.dataset.hsbD; delete e.dataset.hsbD; } continue; }
      var cur = e.textContent;
      if (e.dataset.hsbD !== undefined && e.dataset.hsbDOut === cur) continue;
      var m = /Take \+(\d+)/.exec(cur);
      var out = cur;
      if (m) out = (red ? 'Red OD · ' : 'Press · ') + m[1] + ' left';
      else if (/^Draw/.test(cur)) out = cur.replace(/^Draw/, 'Press');
      e.dataset.hsbD = cur;
      if (out !== cur) e.textContent = out;
      e.dataset.hsbDOut = e.textContent;
    }
    var ho = document.querySelectorAll('button.ho-draw');
    for (var j = 0; j < ho.length; j++) {
      var h = ho[j];
      if (!on) { if (h.dataset.hsbD !== undefined) { h.textContent = h.dataset.hsbD; delete h.dataset.hsbD; } continue; }
      var c2 = h.textContent;
      if (h.dataset.hsbD !== undefined && h.dataset.hsbDOut === c2) continue;
      var o2 = c2.replace(/Take \+(\d+)/, red ? 'Hold RED' : 'Press YELLOW ($1 left)').replace(/Draw$/, 'Press Yellow');
      h.dataset.hsbD = c2;
      if (o2 !== c2) h.textContent = o2;
      h.dataset.hsbDOut = h.textContent;
    }
  }

  function restoreCard(svg) {
    svg.setAttribute('aria-label', svg.dataset.hsbOrig);
    var texts = svg.querySelectorAll('text');
    for (var t = 0; t < texts.length; t++) if (texts[t].dataset.hsbT !== undefined) { texts[t].textContent = texts[t].dataset.hsbT; if (texts[t].dataset.hsbT === '+10') texts[t].setAttribute('font-size', '48'); }
    var tag = svg.querySelector('.hsb-tag'); if (tag) tag.remove();
    svg.classList.remove('hsb-card', 'hsb-card-red');
    delete svg.dataset.hsbOrig; delete svg.dataset.hsbDone;
  }
  var TEXT_SWAPS = [
    [/Wild Reverse Draw 4/g, 'Reverse Blast 4'], [/Wild Draw 10/g, 'Wild Overdrive'], [/Wild Draw 6/g, 'Wild Blast 6'],
    [/Wild Colour Roulette/g, 'Wild Duel'], [/\bDraw 2\b/g, 'Blast 2'], [/\bDraw 4\b/g, 'Blast 4']
  ];
  function relabelText(on) {
    if (!on) return;
    var roots = document.querySelectorAll('.log, .inspector, .toast, .fx-layer, .callout');
    for (var r = 0; r < roots.length; r++) {
      var walker = document.createTreeWalker(roots[r], NodeFilter.SHOW_TEXT, null);
      var n;
      while ((n = walker.nextNode())) {
        var v = n.nodeValue;
        if (!/Draw \d|Roulette/.test(v)) continue;
        var out = v;
        for (var s = 0; s < TEXT_SWAPS.length; s++) out = out.replace(TEXT_SWAPS[s][0], TEXT_SWAPS[s][1]);
        if (out !== v) n.nodeValue = out;
      }
    }
  }

  var launcher = null;
  function buildLauncher() {
    if (launcher) return launcher;
    var w = el('div', 'hsb-launcher'); w.id = 'hsb-launcher';
    w.setAttribute('aria-label', 'Card Launcher');
    w.appendChild(el('div', 'hsb-l-title', 'CARD LAUNCHER'));
    var body = el('div', 'hsb-l-body');
    var y = el('button', 'hsb-btn hsb-yellow'); y.type = 'button'; y.setAttribute('aria-label', 'Yellow Hit button');
    y.appendChild(el('span', 'hsb-btn-cap', 'HIT'));
    var ywrap = el('div', 'hsb-slot'); ywrap.appendChild(y); ywrap.appendChild(el('span', 'hsb-slot-label', 'YELLOW'));
    var r = el('button', 'hsb-btn hsb-red'); r.type = 'button'; r.setAttribute('aria-label', 'Red Overdrive button (hold to charge)');
    r.appendChild(el('span', 'hsb-btn-cap', 'OD'));
    var cover = el('div', 'hsb-cover'); cover.appendChild(el('span', '', 'SAFETY'));
    var rwrap = el('div', 'hsb-slot hsb-slot-red'); rwrap.appendChild(r); rwrap.appendChild(cover); rwrap.appendChild(el('span', 'hsb-slot-label', 'RED OVERDRIVE'));
    var meter = el('div', 'hsb-meter'); meter.appendChild(el('i'));
    rwrap.appendChild(meter);
    body.appendChild(ywrap); body.appendChild(rwrap);
    w.appendChild(body);
    var status = el('div', 'hsb-l-status', '');
    w.appendChild(status);
    document.body.appendChild(w);
    launcher = { root: w, yellow: y, red: r, cover: cover, meter: meter, status: status };

    y.addEventListener('click', function (ev) { ev.preventDefault(); press('yellow'); });
    var chargeStart = 0, chargeRAF = 0, charging = false;
    function setCharge(v) { meter.firstChild.style.width = Math.round(v * 100) + '%'; r.style.setProperty('--charge', v.toFixed(3)); }
    function tickCharge() {
      if (!charging) return;
      var t = (performance.now() - chargeStart) / 1800;
      setCharge(Math.min(1, t));
      hum(Math.min(1, t));
      chargeRAF = requestAnimationFrame(tickCharge);
    }
    function startCharge(ev) {
      if (r.disabled || charging) return;
      ev.preventDefault();
      charging = true; chargeStart = performance.now();
      r.classList.add('charging');
      try { r.setPointerCapture(ev.pointerId); } catch (e) {}
      tickCharge();
    }
    function endCharge() {
      if (!charging) return;
      charging = false; cancelAnimationFrame(chargeRAF);
      r.classList.remove('charging');
      var held = performance.now() - chargeStart;
      stopHum();
      setCharge(0);
      if (held < 400) { toast('Hold the Red Overdrive to charge, then release!'); sfxDeny(); return; }
      press('red', Math.round(held));
    }
    r.addEventListener('pointerdown', startCharge);
    r.addEventListener('pointerup', endCharge);
    r.addEventListener('pointercancel', function () { if (charging) { charging = false; cancelAnimationFrame(chargeRAF); r.classList.remove('charging'); stopHum(); setCharge(0); } });
    r.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    return launcher;
  }

  function seatOf(s, id) { return (s.seats || []).find(function (x) { return x.id === id; }) || {}; }
  function myTurnInfo() {
    var s = currentSnap();
    if (!s || !s.view || s.room.mode !== 'blast' || s.room.status !== 'playing') return null;
    var v = s.view, b = v.blast || {};
    var mine = !isTable() && !s.spectating && !!s.you && v.current === s.you && !seatOf(s, s.you).bot;
    var forced = b.forcedButton || null;
    var canVoluntary = mine && v.phase === 'playing' && !v.mustPlay && !(v.pendingDraw > 0);
    return { s: s, v: v, b: b, mine: mine, forced: forced, canVoluntary: canVoluntary };
  }

  function nudgeApp() {
    try { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); } catch (e) {}
  }
  var BLOCKING_PROMPTS = '.app.game .modal:not([hidden]), .app.game .roulette-pop:not(.roulette-duel-pop):not([hidden]), .app.game .swap-pick-prompt:not([hidden]), .app.game .ho-choose:not([hidden]), .app.game .endpanel:not([hidden]), .app.game .emote-panel:not([hidden]), .app.game [role="dialog"]:not([hidden]), .app.game [role="alertdialog"]:not([hidden]), #hsb-duel, .inspector';
  function blockingPromptOpen() {
    return Array.prototype.some.call(document.querySelectorAll(BLOCKING_PROMPTS), function (e) {
      return e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
    });
  }

  function press(button, chargeMs) {
    if (blockingPromptOpen()) return;
    var info = myTurnInfo();
    if (!info || busy) return;
    if (!info.mine) { toast('Wait for your turn'); return; }
    if (info.v.mustPlay) { toast('Play the card you got first'); return; }
    if (info.forced && info.forced !== button) { toast(info.forced === 'red' ? 'Hold the RED Overdrive!' : 'Press the YELLOW Hit button'); sfxDeny(); return; }
    if (!info.forced && button === 'red') { toast('Red Overdrive only fires on Overdrive or Duel cards'); sfxDeny(); return; }
    busy = true;
    var code = info.s.room.code;
    api('/rooms/' + code + '/launcher', { token: token(code), button: button, chargeMs: chargeMs || 0 }).then(function (j) {
      takeSnap(j);
      nudgeApp();
      setTimeout(refreshMe, 200);
    }).catch(function (e) { toast(e.message); refreshMe(); }).then(function () { busy = false; schedule(); });
  }
  var lastMe = 0;
  function refreshMe() {
    var code = roomCode(); if (!code) return;
    var path = isTable() ? '/rooms/' + code + '/table?tableToken=' + encodeURIComponent(tableToken(code)) : (token(code) ? '/rooms/' + code + '/me?token=' + encodeURIComponent(token(code)) : '');
    if (!path || Date.now() - lastMe < 700) return;
    lastMe = Date.now();
    api(path).then(takeSnap).catch(function () {});
  }

  function renderDuelPick(info) {
    var box = document.getElementById('hsb-duel');
    var need = info && info.mine && info.v.phase === 'chooseDuel';
    if (!need) { if (box) box.remove(); return; }
    if (!box) {
      box = el('div', 'hsb-duel'); box.id = 'hsb-duel';
      box.appendChild(el('strong', '', '⚔ WILD DUEL: pick an opponent'));
      box.appendChild(el('div', 'hsb-duel-opts'));
      document.body.appendChild(box);
    }
    var opts = box.querySelector('.hsb-duel-opts');
    var list = info.v.players.filter(function (p) { return !p.out && p.id !== info.s.you; });
    var sig = JSON.stringify(list.map(function (p) { return [p.id, p.name, p.handCount]; }));
    if (opts.dataset.sig === sig) return;
    opts.dataset.sig = sig;
    opts.textContent = '';
    list.forEach(function (p) {
      var b = el('button', 'hsb-duel-opt', p.name + ' · ' + p.handCount + ' cards'); b.type = 'button';
      b.addEventListener('click', function () {
        var code = info.s.room.code;
        api('/rooms/' + code + '/action', { token: token(code), action: { type: 'duelTarget', targetId: p.id } }).then(function (j) { takeSnap(j); nudgeApp(); }).catch(function (e) { toast(e.message); });
      });
      opts.appendChild(b);
    });
  }

  function nameOf(s, id) { var p = seatOf(s, id); return p.name || 'Player'; }

  function renderLauncher() {
    var s = currentSnap();
    var blastRoom = !!(s && s.room.mode === 'blast' && s.view);
    document.documentElement.classList.toggle('hsb-blast', blastRoom);
    relabelCards(blastRoom);
    relabelCallout(blastRoom);
    relabelDeck(blastRoom);
    var inGame = blastRoom && s.room.status !== 'lobby' && !!document.querySelector('.app.game, .hs3d-canvas, canvas, .table');
    if (!inGame) {
      if (launcher) launcher.root.hidden = true;
      var c0 = document.getElementById('hsb-callout'); if (c0) c0.hidden = true;
      var d0 = document.getElementById('hsb-duel'); if (d0) d0.remove();
      return;
    }
    var L = buildLauncher();
    L.root.hidden = false;
    var info = myTurnInfo();
    if (!info) { L.root.classList.add('spectator'); info = { s: s, v: s.view, b: s.view.blast || {}, mine: false, forced: (s.view.blast || {}).forcedButton || null, canVoluntary: false }; }
    var v = info.v, b = info.b;
    var finished = s.room.status === 'finished' || v.phase === 'finished';
    var redNeeded = info.forced === 'red';
    var yellowActive = info.mine && !finished && (info.forced === 'yellow' || info.canVoluntary);
    var redActive = info.mine && !finished && redNeeded;
    L.yellow.disabled = !yellowActive;
    L.red.disabled = !redActive;
    L.yellow.classList.toggle('armed', yellowActive);
    L.red.classList.toggle('armed', redActive);
    L.root.classList.toggle('cover-open', redNeeded && !finished);

    var left = b.remainingPresses || 0;
    var curName = nameOf(s, v.current);
    var st = '';
    if (finished) st = '';
    else if (v.phase === 'duelPress') st = info.mine ? 'DUEL: hold RED' : curName + ' is in the duel';
    else if (v.phase === 'chooseDuel') st = info.mine ? 'Pick a duel opponent' : curName + ' picks a duel opponent';
    else if (info.forced === 'red') st = info.mine ? 'HOLD RED OVERDRIVE' : curName + ' faces RED OVERDRIVE';
    else if (info.forced === 'yellow') st = (info.mine ? 'PRESS YELLOW' : curName + ': yellow') + ' (' + left + ' LEFT)';
    else if (info.canVoluntary) st = 'Play a card or press YELLOW';
    else if (v.mustPlay && info.mine) st = 'Play the card you got';
    else st = curName + "'s turn";
    if (L.status.textContent !== st) L.status.textContent = st;

    var call = document.getElementById('hsb-callout');
    var msg = '';
    if (!finished && info.forced) {
      if (v.phase === 'duelPress') msg = info.mine ? 'DUEL! HOLD RED OVERDRIVE!' : 'DUEL! ' + curName.toUpperCase() + ' HOLDS RED';
      else if (info.mine) msg = info.forced === 'red' ? 'HOLD RED OVERDRIVE!' : 'PRESS YELLOW (' + left + ' LEFT)';
      else msg = info.forced === 'red' ? curName.toUpperCase() + ': RED OVERDRIVE' : curName.toUpperCase() + ': YELLOW (' + left + ' LEFT)';
    } else if (!finished && info.mine && v.phase === 'chooseDuel') msg = 'WILD DUEL: PICK AN OPPONENT';
    if (msg) {
      if (!call) { call = el('div', 'hsb-callout'); call.id = 'hsb-callout'; document.body.appendChild(call); }
      if (call.textContent !== msg) call.textContent = msg;
      call.hidden = false;
      call.classList.toggle('red', info.forced === 'red');
      call.classList.toggle('mine', !!info.mine);
    } else if (call) call.hidden = true;

    renderDuelPick(info.mine ? info : null);
    placeLauncher(L.root);
    animateLastBlast(s);
  }

  function rectOf(sel) {
    var e = document.querySelector(sel);
    if (!e) return null;
    var r = e.getBoundingClientRect();
    return r.width > 2 && r.height > 2 ? r : null;
  }
  function overlapArea(a, b, pad) {
    pad = pad || 0;
    var w = Math.min(a.right, b.right + pad) - Math.max(a.left, b.left - pad);
    var h = Math.min(a.bottom, b.bottom + pad) - Math.max(a.top, b.top - pad);
    return w > 0 && h > 0 ? w * h : 0;
  }
  // Centre the launcher on the table, then slide it to the nearest spot that does not cover the
  // centre piles, the hand, opponent seats/nametags, buttons, emotes, or callouts.
  function placeLauncher(root) {
    var vw = window.innerWidth, vh = window.innerHeight;
    var phone = vw <= 700;
    root.classList.toggle('compact', phone || vh < 560);
    var obstacles = [];
    var sels = ['.roulette-pop', '.modal .panel', '.swap-pick-prompt', '.ho-choose', '.take-btn', '.endpanel', '.emote-panel', '#hsb-duel', '#hs-catch-pill', '.app.game .hand', '.hand', 'button.pile', '.pile', '.discard', '.seat', '.seat.opp', '.quickacts', '.emote-open',
      'header', '.hud', 'nav', '.hs3d-callout', '.hs3d-emote', '.hs3d-badge', '.status', '.tv-banner', '.hs3d-leader', '.emote-bar', '.emotes',
      '.hs3d-mycount', '#hsb-callout:not([hidden])', '.inspector', '.hs3d-callout:not([hidden]) .hs3d-callout-card', '.hs3d-callout:not([hidden])'];
    sels.forEach(function (sel) {
      var els = document.querySelectorAll(sel);
      for (var i = 0; i < els.length; i++) {
        var e = els[i];
        if (root.contains(e)) continue;
        var cs = getComputedStyle(e);
        if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') continue;
        var r = e.getBoundingClientRect();
        if (r.width > 2 && r.height > 2) obstacles.push(r);
      }
    });
    var w = root.offsetWidth, h = root.offsetHeight;
    var table = rectOf('.table');
    var piles = rectOf('button.pile') || rectOf('.pile');
    var baseX = table ? table.left + table.width / 2 : vw / 2;
    var baseY = piles ? piles.top + piles.height / 2 : (table ? table.top + table.height * 0.4 : vh * 0.4);
    var best = null;
    var step = 12;
    for (var dy = -Math.round(vh * 0.35); dy <= Math.round(vh * 0.35); dy += step) {
      for (var dx = -Math.round(vw * 0.4); dx <= Math.round(vw * 0.4); dx += step) {
        var cx = baseX + dx, cy = baseY + dy;
        var box = { left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2 };
        if (box.left < 4 || box.right > vw - 4 || box.top < 4 || box.bottom > vh - 4) continue;
        var pen = 0;
        for (var k = 0; k < obstacles.length; k++) pen += overlapArea(box, obstacles[k], 4);
        // prefer near the piles, slightly prefer staying horizontally centred, prefer above the piles over below
        var dist = Math.abs(dx) * 1.0 + Math.abs(dy) * 0.8 + (dy > 0 ? 40 : 0);
        var score = pen * 50 + dist;
        if (!best || score < best.score) best = { score: score, cx: cx, cy: cy, pen: pen };
        if (pen === 0 && dx === 0 && dy <= 0 && Math.abs(dy) < step) break;
      }
    }
    // Draw stacks and duel responses need both the decision prompt and the launcher.
    // Search the full viewport and keep the launcher clear of every required control.
    function visibleRects(selector) {
      return Array.prototype.filter.call(document.querySelectorAll(selector), function (e) {
        var cs = getComputedStyle(e), r = e.getBoundingClientRect();
        return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 2 && r.height > 2;
      }).map(function (e) {
        var r = e.getBoundingClientRect();
        if (e.classList.contains('hs3d-callout-card') && e.parentElement) {
          var outer = e.parentElement;
          var cx = parseFloat(outer.style.left), cy = parseFloat(outer.style.top);
          var ow = outer.offsetWidth, oh = outer.offsetHeight;
          if (isFinite(cx) && isFinite(cy) && ow && oh) {
            var pinned = window.innerWidth <= 700 && window.innerHeight > window.innerWidth;
            var left = pinned ? (window.innerWidth - ow) / 2 : cx - ow / 2;
            var top = pinned ? parseFloat(getComputedStyle(outer).top) : cy - oh / 2;
            return { left: left, right: left + ow, top: top, bottom: top + oh };
          }
        }
        return r;
      });
    }
    var shared = visibleRects('.app.game .roulette-duel-pop, .app.game .take-btn, .hs3d-callout:not([hidden]) .hs3d-callout-card, .app.game .ho-draw.take');
    if (shared.length) {
      var duelPrompt = document.querySelector('.app.game .roulette-duel-pop');
      var hud = rectOf('.app.game .hud');
      var coverSpace = root.classList.contains('cover-open') ? 28 : 0;
      var top = (hud ? Math.max(8, hud.bottom + 8) : 8) + coverSpace;
      shared = shared.concat(visibleRects('#hsb-callout:not([hidden]), .app.game .hand .hcard'));
      if (document.documentElement.classList.contains('hs3d-on')) {
        var hand3d = rectOf('.app.game .bottomseat .hand');
        if (hand3d) shared.push({ left: hand3d.left, right: hand3d.right, top: hand3d.top - 92, bottom: vh });
      }
      var chosen = null;
      var grid = phone ? 12 : 20;
      for (var yy = top + h / 2; yy <= vh - h / 2 - 8; yy += grid) {
        for (var xx = w / 2 + 8; xx <= vw - w / 2 - 8; xx += grid) {
          var bb = { left: xx - w / 2, right: xx + w / 2, top: yy - h / 2 - coverSpace, bottom: yy + h / 2 };
          var hard = 0, soft = 0;
          for (var si = 0; si < shared.length; si++) hard += overlapArea(bb, shared[si], 10);
          for (var oi = 0; oi < obstacles.length; oi++) soft += overlapArea(bb, obstacles[oi], 4);
          var preferredY = duelPrompt ? vh * 0.4 : baseY;
          var sc = hard * 100000 + soft * 50 + Math.abs(xx - vw / 2) + Math.abs(yy - preferredY) * 0.8;
          if (!chosen || sc < chosen.score) chosen = { score: sc, cx: xx, cy: yy, pen: soft };
        }
      }
      if (chosen) best = chosen;
    }
    if (!best) best = { cx: baseX, cy: Math.max(h / 2 + 50, baseY - h) };
    root.style.left = Math.round(best.cx) + 'px';
    root.style.top = Math.round(best.cy) + 'px';
  }

  function animateLastBlast(s) {
    var b = s.view && s.view.blast;
    var lb = b && b.lastBlast;
    if (seenBlastRoom !== s.room.code) { seenBlastRoom = s.room.code; seenBlastId = lb ? lb.id : 0; return; }
    if (!lb || lb.id === seenBlastId) return;
    seenBlastId = lb.id;
    if (Date.now() - (lb.at || 0) > 15000) return;
    fireFx(lb);
  }
  function fireFx(lb) {
    var L = launcher;
    var btn = L && (lb.button === 'red' ? L.red : L.yellow);
    if (btn) { btn.classList.remove('fired'); void btn.offsetWidth; btn.classList.add('fired'); }
    var who = lb.byName || 'Player';
    if (lb.count === 0) {
      sfxSafe(lb.button);
      popText(lb.button === 'red' ? 'LUCKY JAM! SAFE!' : 'SAFE!', 'safe');
    } else {
      sfxBlast(lb.button, lb.count);
      popText((lb.button === 'red' ? 'OVERDRIVE! ' : '') + 'BLASTED +' + lb.count + '!', 'blast');
      spray(lb.count, lb.button);
      shake(lb.button === 'red' ? 2 : 1);
    }
    var note = document.getElementById('hsb-note');
    if (!note) { note = el('div', 'hsb-note'); note.id = 'hsb-note'; document.body.appendChild(note); }
    note.textContent = who + (lb.count === 0 ? ' pressed ' + (lb.button === 'red' ? 'Red' : 'Yellow') + ': safe!' : ' got blasted +' + lb.count);
    note.hidden = false;
    clearTimeout(note.t); note.t = setTimeout(function () { note.hidden = true; }, 2600);
  }
  function popText(text, cls) {
    var p = el('div', 'hsb-pop ' + cls, text);
    var L = launcher;
    var x = window.innerWidth / 2, y = window.innerHeight * 0.3;
    if (L && !L.root.hidden) { var r = L.root.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top - 6; }
    p.style.left = x + 'px'; p.style.top = y + 'px';
    document.body.appendChild(p);
    setTimeout(function () { p.remove(); }, 1500);
  }
  function spray(count, button) {
    var L = launcher;
    var x = window.innerWidth / 2, y = window.innerHeight * 0.4;
    if (L && !L.root.hidden) { var r = L.root.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height * 0.35; }
    var n = Math.min(14, Math.max(3, count * 2));
    for (var i = 0; i < n; i++) {
      var c = el('i', 'hsb-spray' + (button === 'red' ? ' red' : ''));
      var ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
      var dist = 90 + Math.random() * 170;
      c.style.left = x + 'px'; c.style.top = y + 'px';
      c.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      c.style.setProperty('--dy', Math.round(Math.sin(ang) * dist + 120) + 'px');
      c.style.setProperty('--rot', Math.round((Math.random() - 0.5) * 720) + 'deg');
      c.style.animationDelay = (i * 45) + 'ms';
      document.body.appendChild(c);
      (function (node) { setTimeout(function () { node.remove(); }, 1400 + n * 45); })(c);
    }
  }
  function shake(level) {
    var t = document.querySelector('.app.game') || document.body;
    t.classList.remove('hsb-shake1', 'hsb-shake2'); void t.offsetWidth;
    t.classList.add('hsb-shake' + level);
    setTimeout(function () { t.classList.remove('hsb-shake1', 'hsb-shake2'); }, 600);
  }

  var actx = null, humOsc = null, humGain = null;
  function muted() { try { return localStorage.getItem('hs_muted') === '1'; } catch (e) { return false; } }
  function ac() {
    if (muted()) return null;
    try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume().catch(function () {}); return actx; } catch (e) { return null; }
  }
  function tone(freq, dur, type, gain, when, slideTo) {
    var a = ac(); if (!a) return;
    var t0 = a.currentTime + (when || 0);
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain || 0.15, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, gain, when, hp) {
    var a = ac(); if (!a) return;
    var t0 = a.currentTime + (when || 0);
    var buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    var d = buf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    var src = a.createBufferSource(); src.buffer = buf;
    var f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800;
    var g = a.createGain(); g.gain.value = gain || 0.2;
    src.connect(f); f.connect(g); g.connect(a.destination); src.start(t0);
  }
  function sfxSafe(button) { tone(button === 'red' ? 180 : 900, 0.05, 'square', 0.12); tone(1400, 0.12, 'triangle', 0.05, 0.05, 700); }
  function sfxBlast(button, count) {
    tone(button === 'red' ? 70 : 95, 0.45, 'sine', 0.5, 0, 35);
    var n = Math.min(12, Math.max(3, count * 2));
    for (var i = 0; i < n; i++) { noise(0.08, 0.18, 0.04 + i * 0.05, 1500); tone(300 + Math.random() * 200, 0.04, 'square', 0.05, 0.04 + i * 0.05); }
  }
  function sfxDeny() { tone(160, 0.12, 'sawtooth', 0.08); }
  function hum(level) {
    var a = ac(); if (!a) return;
    if (!humOsc) {
      humOsc = a.createOscillator(); humGain = a.createGain();
      humOsc.type = 'sawtooth'; humGain.gain.value = 0.0001;
      humOsc.connect(humGain); humGain.connect(a.destination); humOsc.start();
    }
    humOsc.frequency.setTargetAtTime(110 + level * 520, a.currentTime, 0.05);
    humGain.gain.setTargetAtTime(0.03 + level * 0.08, a.currentTime, 0.05);
  }
  function stopHum() { if (humGain && actx) humGain.gain.setTargetAtTime(0.0001, actx.currentTime, 0.03); }

  // Draw pile / Draw button in Blast Mode = Yellow launcher press (never the classic draw).
  document.addEventListener('pointerdown', function (ev) {
    var s = currentSnap();
    if (!s || s.room.mode !== 'blast' || !s.view || isTable()) return;
    var t = ev.target;
    var pile = t && t.closest ? t.closest('button.pile, button.ho-draw, .hs3d-callout-btn') : null;
    if (!pile) return;
    ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
    if (ev.type === 'click') return; // pointerdown already handled the press
    var info = myTurnInfo();
    if (!info || !info.mine) { toast('Wait for your turn'); return; }
    if (info.forced === 'red') { toast('Hold the RED Overdrive on the Card Launcher!'); return; }
    press('yellow');
  }, true);
  document.addEventListener('click', function (ev) {
    var s = currentSnap();
    if (!s || s.room.mode !== 'blast' || !s.view) return;
    var t = ev.target;
    if (t && t.closest && t.closest('button.pile, button.ho-draw, .hs3d-callout-btn')) { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); }
  }, true);

  function renderAll() {
    scheduled = false;
    try {
      renderCreatePickers();
      renderLobbyMode();
      refreshPublic();
      renderBadges();
      renderLauncher();
    } catch (e) { console.warn('[blast-mode]', e); }
  }
  function schedule() { if (scheduled) return; scheduled = true; setTimeout(renderAll, 60); }
  var mo = new MutationObserver(function () { schedule(); });
  function start() {
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', schedule);
    setInterval(function () {
      // keep our snapshot fresh in blast games even if the app polls without DOM changes
      var s = currentSnap();
      if (s && s.room.mode === 'blast' && s.room.status === 'playing') refreshMe();
      refreshPublic();
      schedule();
    }, 2500);
    schedule();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  window.HeapstormBlast = { get snap() { return snap; }, press: press };
})();
