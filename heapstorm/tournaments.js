/* Heapstorm: the next auto tournament on the home screen.
 * The server opens a free tournament every 6 hours (heapstorm-api GET /tournaments/next). This card shows a live
 * countdown, how the winner is paid, the last winner, and Join. Tournaments are played in the app, so Join opens
 * the store page. Self-contained overlay: it never edits the app bundle.
 */
(function () {
  'use strict';
  if (window.__hsTournaments) return;
  window.__hsTournaments = true;

  var API = 'https://svsvjhertztdubbhidxf.supabase.co/functions/v1/heapstorm-api';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN2c3ZqaGVydHp0ZHViYmhpZHhmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNzY3NTEsImV4cCI6MjExMjk1Mjc1MX0.b--ADSPqZsf-SfJJYa8Afq4eUie7qncToO4_m0JbHuQ';
  var STORE = 'https://play.google.com/store/apps/details?id=net.paigegames.heapstorm';
  var REFRESH_MS = 60000;

  var data = null, loadedAt = 0, busy = false;

  function load(force) {
    if (busy || (!force && Date.now() - loadedAt < REFRESH_MS)) return;
    busy = true; loadedAt = Date.now();
    fetch(API + '/tournaments/next', { headers: { apikey: KEY, authorization: 'Bearer ' + KEY } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j) { data = j; render(); } })
      .catch(function () {})
      .then(function () { busy = false; });
  }

  // "2h 05m", "14m 09s", "45s"
  function countdown(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    if (h > 0) return h + 'h ' + (m < 10 ? '0' : '') + m + 'm';
    if (m > 0) return m + 'm ' + (sec < 10 ? '0' : '') + sec + 's';
    return sec + 's';
  }
  function prizeLine(coins, why) {
    if (!coins) return 'no coins';
    return '+' + coins + (coins === 1 ? ' coin' : ' coins') + (why === 'bot_table' ? ' (bot table)' : '');
  }
  function localTime(iso) {
    try { return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; }
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function home() {
    var s = document.querySelector('section.panel.home');
    return s && !s.classList.contains('table-setup') && s.querySelector('h1') ? s : null;
  }

  function build() {
    var card = el('section', 'hstn-card'); card.id = 'hstn-card'; card.setAttribute('aria-live', 'polite');
    var head = el('div', 'hstn-head');
    head.appendChild(el('span', 'hstn-kicker', 'Next tournament'));
    head.appendChild(el('span', 'hstn-seats', ''));
    card.appendChild(head);
    var main = el('div', 'hstn-main');
    var info = el('div', 'hstn-info');
    info.appendChild(el('strong', 'hstn-name', ''));
    info.appendChild(el('span', 'hstn-when', ''));
    main.appendChild(info);
    var join = el('a', 'hstn-join', 'Join');
    join.href = STORE; join.target = '_blank'; join.rel = 'noopener';
    main.appendChild(join);
    card.appendChild(main);
    var prize = el('p', 'hstn-prize');
    prize.appendChild(el('b', 'hstn-coins', ''));
    prize.appendChild(el('span', 'hstn-rule', ''));
    card.appendChild(prize);
    card.appendChild(el('p', 'hstn-last', ''));
    card.appendChild(el('small', 'hstn-note', 'Tournaments are played in the Heapstorm app. Free entry; empty seats are filled with bots at the start.'));
    return card;
  }

  function render() {
    var anchor = home();
    var card = document.getElementById('hstn-card');
    var next = data && data.next, last = data && data.last;
    if (!anchor || (!next && !last)) { if (card) card.remove(); return; }
    if (!card) card = build();
    if (card.parentNode !== anchor) anchor.appendChild(card);

    var now = Date.now();
    var q = function (c) { return card.querySelector(c); };
    q('.hstn-main').hidden = !next;
    q('.hstn-prize').hidden = !next;
    q('.hstn-head').hidden = !next;
    if (next) {
      var starts = Date.parse(next.starts_at), opens = Date.parse(next.signup_opens_at || next.starts_at);
      q('.hstn-name').textContent = next.name;
      var when = starts > now ? 'Starts in ' + countdown(starts - now) + ' · ' + localTime(next.starts_at) : 'Starting now';
      if (opens > now) when = 'Sign-up opens in ' + countdown(opens - now) + ' · starts ' + localTime(next.starts_at);
      q('.hstn-when').textContent = when;
      q('.hstn-seats').textContent = next.entered + ' / ' + next.max_players + ' signed up';
      q('.hstn-coins').textContent = 'Winner: ' + next.coins_beat_player + ' coins';
      q('.hstn-rule').textContent = ' for beating a real player, ' + next.coins_bot_table + ' if every opponent is a bot';
      var j = q('.hstn-join');
      j.textContent = opens > now ? 'Get the app' : 'Join';
      j.setAttribute('aria-label', (opens > now ? 'Get the app for ' : 'Join ') + next.name + ' in the Heapstorm app');
    }
    var lastEl = q('.hstn-last');
    lastEl.hidden = !last;
    if (last) {
      lastEl.textContent = 'Last ' + last.name + ': won by ' + (last.champion || 'a player') +
        (last.champion_bot ? ' (bot)' : ' · ' + prizeLine(last.coins, last.why));
    }
  }

  var queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; render(); }); }

  function start() {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var t = muts[i].target;
        if (t && t.closest && t.closest('#hstn-card')) continue;
        schedule(); return;
      }
    }).observe(document.body, { childList: true, subtree: true });
    load(true);
    setInterval(function () {
      if (!home()) return;
      var next = data && data.next;
      // Past the start the next slot takes over; pick it up straight away.
      if (next && Date.parse(next.starts_at) <= Date.now()) load(Date.now() - loadedAt > 15000); else load(false);
      render();
    }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
