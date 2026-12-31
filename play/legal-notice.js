/* Copyright notice screen. Studio rule (Gary, Dec 31, 2026): the first thing on startup in every
   Paige Industries game and app. The text is read from LEGAL-NOTICE.txt in this folder, so it can be
   changed without touching code. The notice stays up for 3 seconds and ignores all input during that
   time. Then a prompt fades in and it waits for a tap, click, key or controller button from any player.
   While it is up, the game underneath is paused (timers held, animation frames held, audio suspended). */
(function () {
  'use strict';
  if (window.__paigeLegalNotice) return;
  window.__paigeLegalNotice = true;

  var MANDATORY_MS = 3000;
  var self = document.currentScript;
  var base = self && self.src ? self.src.replace(/[^\/]*$/, '') : '';
  var WORD = (self && self.getAttribute('data-word')) || 'game';

  var FALLBACK = [
    '\u00a9 2026 Paige Industries. All rights reserved.',
    'This ' + WORD + ', including all of its assets and code, is protected by United States copyright law and international treaties.',
    'Without a written license from Paige Industries, you may not:',
    '\u2022 Copy, upload, or redistribute this ' + WORD + ' or any part of it.',
    '\u2022 Sell, rent, or make money from this ' + WORD + ' or its assets.',
    '\u2022 Extract, rip, or reuse its art, models, music, sound, or code.',
    '\u2022 Use the Paige Industries or Paige Games name or logo to distribute this ' + WORD + ', or to suggest we approved, sponsored, or partnered with you.',
    'Unauthorized copying or distribution can lead to civil penalties and, in some cases, criminal prosecution under federal law (17 U.S.C. \u00a7 506; 18 U.S.C. \u00a7 2319). Removing or altering this notice is a separate violation (17 U.S.C. \u00a7 1202).',
    'Authorized retailers are listed at paigegames.net/retailers. No other site is authorized to distribute this ' + WORD + ' or is affiliated with Paige Industries.',
    'No AI or bot may train on, reference, or recreate this ' + WORD + ' or any of its content.'
  ].join('\n');

  // ---- Hold the game while the notice is up ----
  var holding = true;
  var t0 = performance.now();
  var realTimeout = window.setTimeout, realInterval = window.setInterval;
  var realClearTimeout = window.clearTimeout, realClearInterval = window.clearInterval;
  var realRAF = window.requestAnimationFrame;
  var held = [];
  var nextId = 900000000;
  function pausedFor() { return performance.now() - t0; }
  window.setTimeout = function (fn, delay) {
    if (!holding) return realTimeout.apply(window, arguments);
    var args = Array.prototype.slice.call(arguments, 2), id = ++nextId;
    held.push({ id: id, fn: fn, delay: +delay || 0, args: args, interval: false, cleared: false, queuedAt: performance.now() });
    return id;
  };
  window.setInterval = function (fn, delay) {
    if (!holding) return realInterval.apply(window, arguments);
    var args = Array.prototype.slice.call(arguments, 2), id = ++nextId;
    held.push({ id: id, fn: fn, delay: +delay || 0, args: args, interval: true, cleared: false, queuedAt: performance.now() });
    return id;
  };
  window.clearTimeout = function (id) {
    for (var i = 0; i < held.length; i++) if (held[i].id === id) { held[i].cleared = true; return; }
    return realClearTimeout.call(window, id);
  };
  window.clearInterval = window.clearTimeout;
  var realClearIntervalRef = realClearInterval;
  var rafQueue = [];
  window.requestAnimationFrame = function (cb) {
    if (!holding) return realRAF.call(window, cb);
    rafQueue.push(cb);
    return -1;
  };
  var audioContexts = [];
  ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
    var Real = window[name];
    if (typeof Real !== 'function') return;
    var Wrapped = function () {
      var ctx = new (Function.prototype.bind.apply(Real, [null].concat(Array.prototype.slice.call(arguments))))();
      audioContexts.push(ctx);
      try { ctx.suspend(); } catch (e) {}
      return ctx;
    };
    Wrapped.prototype = Real.prototype;
    try { window[name] = Wrapped; } catch (e) {}
  });
  function pauseMedia() {
    var m = document.querySelectorAll('audio,video');
    for (var i = 0; i < m.length; i++) { try { if (!m[i].paused) { m[i].setAttribute('data-paige-legal-resume', '1'); m[i].pause(); } } catch (e) {} }
  }
  var mediaTimer = realInterval.call(window, function () { if (holding) pauseMedia(); }, 200);

  function release() {
    holding = false;
    realClearInterval.call(window, mediaTimer);
    var shift = pausedFor();
    // Move game clocks forward by the time spent on the notice, so nothing thinks it stalled.
    held.forEach(function (h) {
      if (h.cleared) return;
      if (h.interval) realInterval.apply(window, [h.fn, h.delay].concat(h.args));
      else {
        realTimeout.apply(window, [h.fn, h.delay].concat(h.args));
      }
    });
    held = [];
    var q = rafQueue; rafQueue = [];
    q.forEach(function (cb) { realRAF.call(window, cb); });
    audioContexts.forEach(function (ctx) { try { if (ctx.state === 'suspended') ctx.resume(); } catch (e) {} });
    var m = document.querySelectorAll('[data-paige-legal-resume]');
    for (var i = 0; i < m.length; i++) { m[i].removeAttribute('data-paige-legal-resume'); try { var p = m[i].play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    window.__paigeLegalShift = shift;
  }

  // ---- Screen ----
  var css = '' +
    '#paige-legal{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
    'background:radial-gradient(120% 90% at 50% 40%,#17141f 0%,#0b0a0f 70%);color:#e8e4ee;padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));' +
    'box-sizing:border-box;font-family:"Segoe UI",Roboto,system-ui,-apple-system,sans-serif;-webkit-user-select:none;user-select:none;opacity:0;transition:opacity .4s ease;touch-action:none;cursor:default}' +
    '#paige-legal.on{opacity:1}#paige-legal.off{opacity:0;transition:opacity .35s ease}' +
    '#paige-legal *{box-sizing:border-box}' +
    '#paige-legal .pl-panel{position:relative;width:min(94vw,calc(86vh * 1.5));max-height:calc(100% - 4.2em);overflow:hidden;padding:clamp(16px,3.2vh,38px) clamp(18px,4vw,52px);' +
    'border-radius:14px;border:2px solid #3a3448;background:linear-gradient(165deg,#1c1926,#110f17);box-shadow:0 10px 0 rgba(0,0,0,.55),0 18px 50px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.07)}' +
    '#paige-legal .pl-panel:before{content:"";position:absolute;left:0;right:0;top:0;height:4px;background:linear-gradient(90deg,#8fd400,#c8ff2e,#8fd400)}' +
    '#paige-legal p{margin:0 0 .55em;font-size:var(--pl-size,16px);line-height:1.45}' +
    '#paige-legal p.pl-head{text-align:center;font-weight:800;color:#fff;font-size:calc(var(--pl-size,16px) * 1.3);margin-bottom:.8em;letter-spacing:.01em}' +
    '#paige-legal p.pl-bullet{position:relative;padding-left:1.5em}' +
    '#paige-legal p.pl-bullet:before{content:"";position:absolute;left:.25em;top:.55em;width:.45em;height:.45em;background:#c8ff2e;border-radius:2px;box-shadow:0 0 6px rgba(200,255,46,.5)}' +
    '#paige-legal .pl-prompt{margin-top:clamp(10px,2.4vh,26px);min-height:1.6em;font-weight:800;color:#c8ff2e;font-size:calc(var(--pl-size,16px) * 1.1);letter-spacing:.04em;opacity:0;transition:opacity .6s ease;text-shadow:0 0 14px rgba(200,255,46,.35)}' +
    '#paige-legal .pl-prompt.show{opacity:1;animation:pl-pulse 2s ease-in-out .6s infinite}' +
    '@keyframes pl-pulse{0%,100%{opacity:1}50%{opacity:.6}}';

  var root, promptEl, shownAt = 0, ready = false, done = false, touchUsed = false;
  var textPromise = fetch(base + 'LEGAL-NOTICE.txt', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .catch(function () { return FALLBACK; });

  function build(text) {
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    root = document.createElement('div');
    root.id = 'paige-legal';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Copyright notice');
    var panel = document.createElement('div');
    panel.className = 'pl-panel';
    var lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim().split('\n');
    var first = true;
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) return;
      var p = document.createElement('p');
      if (first) { p.className = 'pl-head'; first = false; }
      else if (line.charAt(0) === '\u2022') { p.className = 'pl-bullet'; line = line.slice(1).trim(); }
      p.textContent = line;
      panel.appendChild(p);
    });
    promptEl = document.createElement('div');
    promptEl.className = 'pl-prompt';
    root.appendChild(panel);
    root.appendChild(promptEl);
    document.body.appendChild(root);
    fit(panel);
    requestAnimationFrameReal(function () { root.classList.add('on'); });
    shownAt = performance.now();
    realTimeout.call(window, showPrompt, MANDATORY_MS);
  }
  function requestAnimationFrameReal(cb) { return realRAF.call(window, cb); }

  function fit(panel) {
    var size = Math.max(12, Math.min(24, Math.round(window.innerHeight * 0.0245)));
    root.style.setProperty('--pl-size', size + 'px');
    var guard = 0;
    while (panel.scrollHeight > panel.clientHeight + 1 && size > 9 && guard++ < 30) {
      size -= 1;
      root.style.setProperty('--pl-size', size + 'px');
    }
  }

  function isTouch() {
    return touchUsed || (navigator.maxTouchPoints > 0 && window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  }
  function showPrompt() {
    if (!promptEl) return;
    promptEl.textContent = isTouch() ? 'Tap to continue' : 'Press any button to continue';
    promptEl.classList.add('show');
    ready = true;
  }

  function finish() {
    if (done || !ready) return;
    done = true;
    root.classList.add('off');
    realTimeout.call(window, function () {
      if (root && root.parentNode) root.parentNode.removeChild(root);
      release();
      window.__paigeLegalDone = true;
      try { window.dispatchEvent(new Event('paige-legal-done')); } catch (e) {}
    }, 350);
  }

  // Swallow every input while the notice is up so nothing reaches the game. After 3 s, a fresh press continues.
  var swallow = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend', 'keydown', 'keyup', 'keypress'];
  swallow.forEach(function (type) {
    window.addEventListener(type, function (e) {
      if (done && (!root || !root.parentNode)) return;
      if (type === 'touchstart' || (e.pointerType === 'touch')) touchUsed = true;
      e.stopImmediatePropagation();
      if (e.cancelable && type !== 'touchstart') e.preventDefault();
      var fresh = type === 'pointerdown' || type === 'keydown' || (type === 'touchstart' && !window.PointerEvent);
      if (fresh && !e.repeat) finish();
    }, true);
  });

  // Controllers: any seat's pad. Ignore buttons already held when the prompt appears.
  var prevButtons = [];
  function pollPads() {
    if (done) return;
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var i = 0; i < pads.length; i++) {
      var gp = pads[i];
      if (!gp) continue;
      var was = prevButtons[i] || [];
      var now = [];
      var pressed = false;
      for (var b = 0; b < gp.buttons.length; b++) {
        var down = gp.buttons[b].pressed || gp.buttons[b].value > 0.6;
        now[b] = down;
        if (down && !was[b]) pressed = true;
      }
      for (var a = 0; a < gp.axes.length; a++) {
        var ax = Math.abs(gp.axes[a]) > 0.7;
        now[gp.buttons.length + a] = ax;
        if (ax && !was[gp.buttons.length + a]) pressed = true;
      }
      prevButtons[i] = now;
      if (pressed && ready) { finish(); return; }
    }
    realRAF.call(window, pollPads);
  }
  realRAF.call(window, pollPads);

  // A page may call window.stop() (Kilumen V2 does this on phones), which cancels the text fetch
  // and can keep DOMContentLoaded from firing. Show the notice anyway, with the built-in text if needed.
  var started = false;
  function start() {
    if (started || !document.body) return;
    started = true;
    var built = false;
    textPromise.then(function (t) { if (!built) { built = true; build(t); } });
    realTimeout.call(window, function () { if (!built) { built = true; build(FALLBACK); } }, 1500);
  }
  if (document.body) start();
  else {
    document.addEventListener('DOMContentLoaded', start);
    var waitBody = realInterval.call(window, function () { if (document.body) { realClearInterval.call(window, waitBody); start(); } }, 30);
  }
})();
