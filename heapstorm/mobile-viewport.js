/* COD-415: mobile top-bar guard. Works with mobile-viewport.css.
   1. --hs-vv-top is never negative (a negative visualViewport.offsetTop would drag the game shell up).
   2. If the game shell still sits above the visible top (rect.top < 0), push it down by that amount.
   Runs after portraits.js, on load, resize, visual-viewport changes, orientation change and when a match starts. */
(function () {
  var root = document.documentElement;
  var pending = false;

  function guard() {
    pending = false;
    var vv = window.visualViewport;
    var top = vv ? vv.offsetTop : 0;
    if (!(top > 0)) top = 0;                       // also catches NaN
    var h = vv && vv.height > 0 ? vv.height : window.innerHeight;
    root.style.setProperty('--hs-vv-top', Math.round(top) + 'px');
    root.style.setProperty('--hs-vv-h', Math.round(h) + 'px');

    var app = document.querySelector('.app.game');
    if (!app) return;
    var r = app.getBoundingClientRect();
    if (r.top < -0.5) {
      root.style.setProperty('--hs-vv-top', Math.round(top - r.top) + 'px');
    }
    if (window.scrollY) window.scrollTo(0, 0);
  }

  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(guard);
    setTimeout(guard, 250);                        // catch late browser-bar animations
  }

  function start() {
    schedule();
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('pageshow', schedule);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', schedule);
      window.visualViewport.addEventListener('scroll', schedule);
    }
    var obs = new MutationObserver(schedule);
    obs.observe(document.getElementById('root') || document.body, { childList: true, subtree: false });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();

/* Menu, join and lobby scrolling, including when the mobile keyboard is open. */
(function () {
  var root = document.documentElement;
  var previous = '';
  var queued = false;
  var timer = null;

  function menu() {
    return !document.querySelector('#root .app.game') && !!document.querySelector('#root .app:not(.game)');
  }
  function editable(e) {
    return e && e.matches && e.matches('#root .app:not(.game) input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]), #root .app:not(.game) textarea') && !e.closest('.modal');
  }
  function keepFocusedVisible() {
    if (!menu()) {
      root.style.removeProperty('--hs-keyboard-space');
      return;
    }
    var e = document.activeElement;
    var vv = window.visualViewport;
    if (!editable(e)) {
      root.style.removeProperty('--hs-keyboard-space');
      return;
    }
    var top = vv ? vv.offsetTop : 0;
    var height = vv ? vv.height : window.innerHeight;
    var bottom = top + height;
    var keyboard = Math.max(0, Math.max(window.innerHeight, root.clientHeight) - height);
    if (vv && vv.scale > 1.05) keyboard = 0;
    if (keyboard > 100) root.style.setProperty('--hs-keyboard-space', Math.round(keyboard) + 'px');
    else root.style.removeProperty('--hs-keyboard-space');

    var target = e;
    var row = e.closest('.row');
    if (e.classList.contains('code') && row) target = row;
    var r = target.getBoundingClientRect();
    if (r.bottom > bottom - 12 || r.top < top + 8) {
      var delta = r.bottom > bottom - 12 ? r.bottom - (bottom - 16) : r.top - (top + 12);
      if (r.top - delta < top + 8) delta = r.top - (top + 12);
      window.scrollBy(0, delta);
    }
  }
  function later() {
    clearTimeout(timer);
    timer = setTimeout(keepFocusedVisible, 120);
  }
  function screenChanged() {
    queued = false;
    var app = document.querySelector('#root .app');
    if (!app) return;
    var section = app.querySelector(':scope > section, :scope > .panel');
    var heading = section && section.querySelector(':scope > h2');
    var room = app.querySelector('.lobby .roomcode');
    var key = app.classList.contains('game') ? 'game' :
      app.className + '|' + (section ? section.className : '') + '|' +
      (heading ? heading.textContent : '') + '|' + (room ? room.textContent : '') + '|' +
      (section && section.querySelector(':scope > .join-as') ? 'online' : '');
    if (previous && key !== previous && !app.classList.contains('game')) {
      window.scrollTo(0, 0);
    }
    if (!menu()) root.style.removeProperty('--hs-keyboard-space');
    previous = key;
  }
  function start() {
    document.addEventListener('focusin', function (e) { if (editable(e.target)) later(); });
    document.addEventListener('focusout', later);
    window.addEventListener('resize', later);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', later);
    var mount = document.getElementById('root');
    if (mount) {
      new MutationObserver(function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(screenChanged);
      }).observe(mount, { childList: true, subtree: true });
      screenChanged();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
