/* Heapstorm: No Quarter — Storm call lightning + rain VFX/SFX.
   Triggers whenever the game shows "<Name> calls STORM!" (human, bot, local, online, table screen):
   the fx banner (.fx-banner.callb), the seat callout (.c-storm) or a new table-log line. */
(function () {
  "use strict";
  if (window.__hsStormVfx) return;
  window.__hsStormVfx = true;

  var RAIN_MS = 3100, TOTAL_MS = 4000;
  var layer = null, timers = [], lastFire = 0, lastWho = "";
  var audioCtx = null, noiseBuf = null;
  var SVGNS = "http://www.w3.org/2000/svg";

  function reduced() {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }
  function muted() {
    try { return localStorage.getItem("hs_muted") === "1"; } catch (e) { return false; }
  }

  /* ---------- audio: unlock on first gesture so later remote/bot calls can sound ---------- */
  function ctx() {
    if (audioCtx) return audioCtx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audioCtx = new AC(); } catch (e) { audioCtx = null; }
    return audioCtx;
  }
  function unlock() {
    var c = ctx();
    if (c && c.state === "suspended") { try { c.resume(); } catch (e) {} }
  }
  ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
    window.addEventListener(ev, unlock, { capture: true, passive: true });
  });

  function noise(c) {
    if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
    var len = Math.ceil(c.sampleRate * 4);
    var b = c.createBuffer(1, len, c.sampleRate);
    var d = b.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      // pink-ish noise (Paul Kellet approximation) blended with white for the crack
      b0 = 0.99765 * b0 + w * 0.0990460;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      var pink = (b0 + b1 + b2 + w * 0.1848) * 0.22;
      d[i] = pink * 0.7 + w * 0.3;
    }
    noiseBuf = b;
    return b;
  }

  function thunder(delay) {
    if (muted()) return;
    var c = ctx();
    if (!c) return;
    if (c.state === "suspended") { try { c.resume(); } catch (e) {} }
    var t = c.currentTime + (delay || 0);
    var out = c.createGain();
    out.gain.value = 1;
    out.connect(c.destination);

    // 1) electric zap: fast downward sweep + crackle
    var zap = c.createOscillator();
    zap.type = "sawtooth";
    zap.frequency.setValueAtTime(3200, t);
    zap.frequency.exponentialRampToValueAtTime(180, t + 0.16);
    var zg = c.createGain();
    zg.gain.setValueAtTime(0.0001, t);
    zg.gain.exponentialRampToValueAtTime(0.22, t + 0.008);
    zg.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    var zf = c.createBiquadFilter(); zf.type = "highpass"; zf.frequency.value = 600;
    zap.connect(zf).connect(zg).connect(out);
    zap.start(t); zap.stop(t + 0.22);

    // 2) sharp crack of the strike (high-passed noise burst)
    var crack = c.createBufferSource(); crack.buffer = noise(c);
    var cf = c.createBiquadFilter(); cf.type = "bandpass"; cf.Q.value = 0.8;
    cf.frequency.setValueAtTime(3800, t);
    cf.frequency.exponentialRampToValueAtTime(900, t + 0.35);
    var cg = c.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.exponentialRampToValueAtTime(0.85, t + 0.006);
    cg.gain.exponentialRampToValueAtTime(0.05, t + 0.28);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    crack.connect(cf).connect(cg).connect(out);
    crack.start(t); crack.stop(t + 0.55);

    // 3) rolling low-frequency thunder rumble (low-passed noise, slow swell + decay with wobble)
    var rum = c.createBufferSource(); rum.buffer = noise(c);
    var rf = c.createBiquadFilter(); rf.type = "lowpass"; rf.Q.value = 1.2;
    rf.frequency.setValueAtTime(420, t + 0.05);
    rf.frequency.exponentialRampToValueAtTime(110, t + 3.2);
    var rg = c.createGain();
    rg.gain.setValueAtTime(0.0001, t + 0.04);
    rg.gain.exponentialRampToValueAtTime(0.9, t + 0.22);
    rg.gain.exponentialRampToValueAtTime(0.45, t + 0.8);
    rg.gain.exponentialRampToValueAtTime(0.62, t + 1.25);
    rg.gain.exponentialRampToValueAtTime(0.25, t + 2.0);
    rg.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    rum.connect(rf).connect(rg).connect(out);
    rum.start(t + 0.03); rum.stop(t + 3.5);

    // 4) sub-bass boom
    var sub = c.createOscillator(); sub.type = "sine";
    sub.frequency.setValueAtTime(72, t + 0.05);
    sub.frequency.exponentialRampToValueAtTime(28, t + 2.2);
    var sg = c.createGain();
    sg.gain.setValueAtTime(0.0001, t + 0.05);
    sg.gain.exponentialRampToValueAtTime(0.75, t + 0.12);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    sub.connect(sg).connect(out);
    sub.start(t + 0.05); sub.stop(t + 2.7);

    // 5) rain hiss under the storm
    var rain = c.createBufferSource(); rain.buffer = noise(c); rain.loop = true;
    var rnf = c.createBiquadFilter(); rnf.type = "highpass"; rnf.frequency.value = 1800;
    var rng = c.createGain();
    rng.gain.setValueAtTime(0.0001, t + 0.2);
    rng.gain.exponentialRampToValueAtTime(0.07, t + 0.7);
    rng.gain.setValueAtTime(0.07, t + 2.2);
    rng.gain.exponentialRampToValueAtTime(0.0001, t + 3.3);
    rain.connect(rnf).connect(rng).connect(out);
    rain.start(t + 0.2); rain.stop(t + 3.4);
  }

  /* ---------- visuals ---------- */
  function jagged(x0, y0, x1, y1, segs, amp) {
    var pts = [[x0, y0]];
    var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len, ny = dx / len;
    for (var i = 1; i < segs; i++) {
      var f = i / segs;
      var off = (Math.random() - 0.5) * 2 * amp * Math.sin(Math.PI * f) + (Math.random() - 0.5) * amp * 0.6;
      pts.push([x0 + dx * f + nx * off, y0 + dy * f + ny * off]);
    }
    pts.push([x1, y1]);
    return pts;
  }
  function toD(pts) {
    return pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
  }
  function path(d, cls) {
    var p = document.createElementNS(SVGNS, "path");
    p.setAttribute("d", d); p.setAttribute("class", cls);
    return p;
  }
  function buildBolts(svg) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var W = window.innerWidth, H = window.innerHeight;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    var specs = [
      [W * 0.18, -20, W * 0.62, H * 0.95],
      [W * 0.86, -20, W * 0.40, H * 0.98],
      [W * 0.52, -20, W * 0.22, H * 0.80]
    ];
    specs.forEach(function (s, i) {
      var g = document.createElementNS(SVGNS, "g");
      g.setAttribute("class", "hsv-bolt b" + i);
      var pts = jagged(s[0], s[1], s[2], s[3], 16, Math.min(W, H) * 0.07);
      var d = toD(pts);
      g.appendChild(path(d, "glow"));
      g.appendChild(path(d, "mid"));
      g.appendChild(path(d, "core"));
      for (var k = 0; k < 3; k++) {
        var idx = 3 + Math.floor(Math.random() * (pts.length - 6));
        var p0 = pts[idx];
        var dir = Math.random() < 0.5 ? -1 : 1;
        var bx = p0[0] + dir * W * (0.06 + Math.random() * 0.10);
        var by = p0[1] + H * (0.08 + Math.random() * 0.14);
        g.appendChild(path(toD(jagged(p0[0], p0[1], bx, by, 6, Math.min(W, H) * 0.025)), "branch"));
      }
      svg.appendChild(g);
    });
  }

  function ensureLayer() {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement("div");
    layer.id = "hs-storm-vfx";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML =
      '<div class="hsv-vignette"></div>' +
      '<div class="hsv-rain"><i class="r2"></i><i class="r1"></i><i class="r3"></i><i class="sheet"></i></div>' +
      '<svg class="hsv-bolts" preserveAspectRatio="none"></svg>' +
      '<div class="hsv-flash"></div>' +
      '<div class="hsv-banner" role="status"><div class="hsv-title">\u26A1 STORM! \u26A1</div><div class="hsv-who"></div></div>';
    document.body.appendChild(layer);
    return layer;
  }

  function shake() {
    if (reduced()) return;
    var el = document.querySelector(".arena") || document.querySelector(".table") || document.getElementById("root");
    if (!el) return;
    el.classList.remove("hs-storm-shake");
    void el.offsetWidth;
    el.classList.add("hs-storm-shake");
    setTimeout(function () { el.classList.remove("hs-storm-shake"); }, 650);
  }

  function play(who, opts) {
    opts = opts || {};
    var now = Date.now();
    if (!opts.force && now - lastFire < 1400) return false;
    lastFire = now;
    timers.forEach(clearTimeout); timers = [];
    var L = ensureLayer();
    L.classList.remove("on", "strike", "out");
    void L.offsetWidth;
    buildBolts(L.querySelector(".hsv-bolts"));
    var name = (who || "").trim();
    L.querySelector(".hsv-who").textContent = name ? name + " CALLED STORM!" : "STORM CALLED!";
    L.classList.add("on", "strike");
    L.setAttribute("data-who", name);
    shake();
    if (!opts.silent) thunder(0);
    timers.push(setTimeout(function () { L.classList.add("out"); }, RAIN_MS));
    timers.push(setTimeout(function () {
      L.classList.remove("on", "strike", "out");
    }, TOTAL_MS));
    try {
      window.dispatchEvent(new CustomEvent("hs-storm-vfx", { detail: { who: name } }));
    } catch (e) {}
    return true;
  }

  /* ---------- detection ---------- */
  var CALL_RE = /^(.{1,60}?)\s+calls STORM!$/;
  function clean(s) { return (s || "").replace(/\s+/g, " ").replace(/^[\u26A1\u26C8\uFE0F\s]+|[\u26A1\u26C8\uFE0F\s]+$/g, "").trim(); }

  function scanNode(node) {
    if (!node || node.nodeType !== 1) return;
    var hits = [];
    if (node.matches) {
      if (node.matches(".fx-banner.callb")) hits.push(node);
      if (node.matches(".c-storm")) hits.push(node);
    }
    if (node.querySelectorAll) {
      node.querySelectorAll(".fx-banner.callb, .c-storm").forEach(function (n) { hits.push(n); });
    }
    hits.forEach(function (n) {
      if (n.__hsStormSeen) return;
      n.__hsStormSeen = true;
      if (n.classList.contains("callb")) {
        var m = clean(n.textContent).replace(/^\u26C8\uFE0F?\s*/, "").match(CALL_RE);
        if (m) play(m[1]);
      } else {
        // seat callout "STORM! ⛈" — the caller's name sits in the seat nameplate
        var seat = n.closest("[data-seat]");
        var nameEl = seat && seat.querySelector(".oname");
        play(nameEl ? clean(nameEl.textContent) : "");
      }
    });
  }

  // Table log fallback: catches calls if fx banners are ever skipped (e.g. batched updates).
  var logSeen = null;
  function logLines() {
    var body = document.querySelector(".logbody");
    if (!body) return null;
    return Array.prototype.map.call(body.children, function (d) { return clean(d.textContent); });
  }
  function checkLog() {
    var lines = logLines();
    if (lines === null) { logSeen = null; return; }
    var calls = lines.filter(function (l) { return CALL_RE.test(l); });
    if (logSeen === null) { logSeen = calls.length; return; } // baseline on first sight / rejoin
    if (calls.length > logSeen) {
      var m = calls[0].match(CALL_RE); // log is newest-first
      play(m ? m[1] : "");
    }
    logSeen = calls.length; // handles new-hand log resets (count drops)
  }


  // COD-431: polling fallback. The calledLast seat badge ("Name ⛈" on opponents) and any visible
  // .c-storm / .fx-banner.callb are checked every 250 ms, so a Call Storm that the MutationObserver
  // missed (reused nodes, class-only swaps, batched renders in 3D) still fires the lightning +
  // "hs-storm-vfx" (which drives the 3D horror crowd). play() itself de-dupes within 1400 ms.
  var calledPrev = null;
  function pollCalled() {
    var seats = document.querySelectorAll(".app.game .seat");
    if (!seats.length) { calledPrev = null; return; }
    var now = {}, fresh = null;
    seats.forEach(function (s, i) {
      var key = s.getAttribute("data-seat") || ("s" + i);
      var nm = s.querySelector(".oname");
      var called = !!(nm && /⛈/.test(nm.textContent)) || !!s.querySelector(".seat-callout.c-storm");
      if (called) {
        now[key] = true;
        if (calledPrev && !calledPrev[key] && fresh === null) fresh = nm ? clean(nm.textContent) : "";
      }
    });
    if (calledPrev && fresh !== null) play(fresh);
    calledPrev = now;
  }

  /* ================= Catch Storm helper + caught mini-flash ================= */
  var catchPill = null, catchTarget = null, catchCooldownUntil = 0, caughtSeen = new WeakSet(), caughtLogSeen = null, lastCaught = 0;

  function liveCatchButtons() {
    return Array.prototype.filter.call(document.querySelectorAll("button.catch"), function (b) {
      if (b.classList.contains("swap") || b.disabled) return false;
      if (b.offsetParent !== null) return true;
      try {
        var cs = getComputedStyle(b);
        return cs.display !== "none" && cs.position === "fixed";
      } catch (e) { return false; }
    });
  }
  function triggerCatchButton(btn) {
    if (!btn) return;
    // React's button.catch uses pointerdown+pointerup (no onClick handler), so .click() alone does nothing.
    var r = btn.getBoundingClientRect();
    var x = r.left + r.width / 2;
    var y = r.top + r.height / 2;
    var base = {
      bubbles: true, cancelable: true,
      clientX: x, clientY: y,
      pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0
    };
    try {
      if (typeof PointerEvent === "function") {
        btn.dispatchEvent(new PointerEvent("pointerdown", Object.assign({}, base, { buttons: 1 })));
        btn.dispatchEvent(new PointerEvent("pointerup", Object.assign({}, base, { buttons: 0 })));
        return;
      }
    } catch (err) {}
    try {
      btn.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    } catch (err) {}
    try { btn.click(); } catch (err) {}
  }
  function catchName(btn) {
    if (btn.classList.contains("ho-catch")) {
      var m = clean(btn.textContent).match(/^Catch\s+(.+?)!\s*\+2/i);
      if (m) return m[1];
    }
    var seat = btn.closest("[data-seat]");
    var nm = seat && seat.querySelector(".oname");
    return nm ? clean(nm.textContent) : "";
  }
  function ensureCatchPill() {
    if (catchPill && catchPill.isConnected) return catchPill;
    catchPill = document.createElement("button");
    catchPill.id = "hs-catch-pill";
    catchPill.type = "button";
    catchPill.setAttribute("aria-live", "polite");
    var lastPillFire = 0;
    function fireCatchFromPill(e) {
      var now = Date.now();
      if (now - lastPillFire < 900) return;
      lastPillFire = now;
      catchCooldownUntil = now + 900;
      if (e) { e.preventDefault(); e.stopPropagation(); }
      var btns = liveCatchButtons();
      var target = (catchTarget && btns.indexOf(catchTarget) >= 0) ? catchTarget : btns[0];
      if (catchPill) { catchPill.classList.remove("show"); catchPill.style.display = "none"; }
      if (target) triggerCatchButton(target);
      setTimeout(updateCatch, 950);
    }
    catchPill.addEventListener("pointerup", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      fireCatchFromPill(e);
    });
    catchPill.addEventListener("click", fireCatchFromPill);
    document.body.appendChild(catchPill);
    return catchPill;
  }
  function updateCatch() {
    var btns = liveCatchButtons();
    // mark the seat buttons so CSS can enlarge + glow them
    Array.prototype.forEach.call(document.querySelectorAll("button.catch.hs-catch-live"), function (b) {
      if (btns.indexOf(b) < 0) b.classList.remove("hs-catch-live");
    });
    btns.forEach(function (b) { if (!b.classList.contains("hs-catch-live")) b.classList.add("hs-catch-live"); });
    if (!btns.length || Date.now() < catchCooldownUntil) {
      if (catchPill) { catchPill.classList.remove("show"); catchPill.style.display = "none"; }
      if (!btns.length) catchTarget = null;
      return;
    }
    // Prefer a real seat .catch button as the click target; fall back to ho-catch
    catchTarget = btns.filter(function (b) { return !b.classList.contains("ho-catch"); })[0] || btns[0];
    var pill = ensureCatchPill();
    var nm = catchName(catchTarget) || btns.map(catchName).filter(Boolean)[0] || "";
    var label = "\u26A1 CATCH " + (nm ? nm.toUpperCase() : "THEM") + "! (+2)";
    if (pill.textContent !== label) pill.textContent = label;
    pill.style.display = "";
    if (!pill.classList.contains("show")) pill.classList.add("show");
    // place just above the player's hand, centered
    var hand = document.querySelector(".hand");
    var bottom = 150;
    if (hand) {
      var r = hand.getBoundingClientRect();
      if (r.height > 0) bottom = Math.max(12, window.innerHeight - r.top + 10);
    }
    pill.style.bottom = Math.round(bottom) + "px";
  }

  function caughtFlash(victim) {
    var now = Date.now();
    if (now - lastCaught < 1200) return;
    lastCaught = now;
    var L = ensureLayer();
    var mini = L.querySelector(".hsv-mini");
    if (!mini) {
      mini = document.createElement("div");
      mini.className = "hsv-mini";
      mini.innerHTML = '<div class="hsv-mini-flash"></div><svg class="hsv-mini-bolt" preserveAspectRatio="none"></svg><div class="hsv-mini-tag"></div>';
      L.appendChild(mini);
    }
    var svg = mini.querySelector(".hsv-mini-bolt");
    var W = window.innerWidth, H = window.innerHeight;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var d = toD(jagged(W * (0.35 + Math.random() * 0.3), -10, W * (0.35 + Math.random() * 0.3), H * 0.7, 12, Math.min(W, H) * 0.05));
    svg.appendChild(path(d, "glow")); svg.appendChild(path(d, "mid")); svg.appendChild(path(d, "core"));
    mini.querySelector(".hsv-mini-tag").textContent = "\u26A1 CAUGHT!" + (victim ? " " + victim.toUpperCase() + " +2" : " +2");
    mini.classList.remove("go"); void mini.offsetWidth; mini.classList.add("go");
    setTimeout(function () { mini.classList.remove("go"); }, 1300);
    if (!muted()) crack();
  }
  function crack() {
    var c = ctx(); if (!c) return;
    if (c.state === "suspended") { try { c.resume(); } catch (e) {} }
    var t = c.currentTime;
    var zap = c.createOscillator(); zap.type = "square";
    zap.frequency.setValueAtTime(2400, t); zap.frequency.exponentialRampToValueAtTime(220, t + 0.12);
    var zg = c.createGain(); zg.gain.setValueAtTime(0.0001, t);
    zg.gain.exponentialRampToValueAtTime(0.16, t + 0.006); zg.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    zap.connect(zg).connect(c.destination); zap.start(t); zap.stop(t + 0.18);
    var n = c.createBufferSource(); n.buffer = noise(c);
    var f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.4); f.Q.value = 0.9;
    var g = c.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    n.connect(f).connect(g).connect(c.destination); n.start(t); n.stop(t + 0.6);
  }

  var CAUGHT_BANNER_RE = /^CAUGHT!\s+(.+?)\s+forgot STORM!/i;
  var CAUGHT_LOG_RE = /^(.{1,60}?)\s+caught\s+(.{1,60}?)\s+without a STORM! call/i;
  var CAUGHT_SEAT_RE = /^CAUGHT!/i;
  function scanCaught(node) {
    if (!node || node.nodeType !== 1) return;
    var list = [];
    if (node.matches && node.matches(".fx-banner.warn, .seat-callout.c-skip")) list.push(node);
    if (node.querySelectorAll) node.querySelectorAll(".fx-banner.warn, .seat-callout.c-skip").forEach(function (n) { list.push(n); });
    list.forEach(function (n) {
      if (caughtSeen.has(n)) return;
      var txt = clean(n.textContent);
      var m = txt.match(CAUGHT_BANNER_RE);
      if (m) { caughtSeen.add(n); caughtFlash(m[1]); return; }
      if (n.classList.contains("seat-callout") && CAUGHT_SEAT_RE.test(txt)) {
        caughtSeen.add(n);
        var seat = n.closest("[data-seat]"); var nm = seat && seat.querySelector(".oname");
        caughtFlash(nm ? clean(nm.textContent) : "");
      }
    });
  }
  function checkCaughtLog() {
    var lines = logLines();
    if (lines === null) { caughtLogSeen = null; return; }
    var hits = lines.filter(function (l) { return CAUGHT_LOG_RE.test(l); });
    if (caughtLogSeen === null) { caughtLogSeen = hits.length; return; }
    if (hits.length > caughtLogSeen) {
      var m = hits[0].match(CAUGHT_LOG_RE);
      caughtFlash(m ? m[2] : "");
    }
    caughtLogSeen = hits.length;
  }

  /* ================= Local player's own live card-count badge ================= */
  var countBadge = null, lastCount = null;
  function myHandCount() {
    var hand = document.querySelector(".hand");
    if (!hand) return null;
    if (!document.querySelector(".me-seat") && !document.querySelector(".arena")) return null;
    var cards = hand.querySelectorAll(".hcard");
    return cards.length;
  }
  function ensureBadge() {
    if (countBadge && countBadge.isConnected) return countBadge;
    countBadge = document.createElement("div");
    countBadge.id = "hs-my-count";
    countBadge.setAttribute("aria-live", "polite");
    countBadge.innerHTML = '<span class="hsmc-ico" aria-hidden="true"></span><b class="hsmc-num">0</b><span class="hsmc-lbl">cards</span>';
    document.body.appendChild(countBadge);
    return countBadge;
  }
  function updateCount() {
    var n = myHandCount();
    var me = document.querySelector(".me-seat");
    if (n === null || !me) {
      if (countBadge) countBadge.classList.remove("show");
      lastCount = null;
      return;
    }
    var b = ensureBadge();
    if (n !== lastCount) {
      b.querySelector(".hsmc-num").textContent = String(n);
      b.querySelector(".hsmc-lbl").textContent = n === 1 ? "card" : "cards";
      b.setAttribute("aria-label", "You have " + n + (n === 1 ? " card" : " cards"));
      b.classList.toggle("one", n === 1);
      b.classList.toggle("two", n === 2);
      b.classList.toggle("zero", n === 0);
      if (lastCount !== null) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); }
      lastCount = n;
    }
    var r = me.getBoundingClientRect();
    var bw = b.offsetWidth || 90, bh = b.offsetHeight || 34;
    // Sit just above the local seat (never over the hand cards, which fan out to the right of it)
    var left = r.left + r.width / 2 - bw / 2;
    var top = r.top - bh - 8;
    var np = me.querySelector(".nameplate");
    if (np) { var nr = np.getBoundingClientRect(); if (nr.height) top = Math.min(top, nr.top - bh - 8); left = (nr.width ? nr.left + nr.width / 2 : r.left + r.width / 2) - bw / 2; }
    if (top < 4) { top = r.top; left = r.right + 8; }
    b.style.left = Math.round(Math.min(Math.max(4, left), window.innerWidth - bw - 4)) + "px";
    b.style.top = Math.round(Math.max(4, top)) + "px";
    if (!b.classList.contains("show")) b.classList.add("show");
  }

  function tick() { updateCatch(); updateCount(); }

  function isOwnNode(n) {
    var el = n && n.nodeType === 1 ? n : (n && n.parentElement);
    return !!(el && el.closest && el.closest("#hs-my-count, #hs-catch-pill, #hs-storm-vfx"));
  }
  function start() {
    var inMo = false;
    var mo = new MutationObserver(function (muts) {
      if (inMo) return;
      var external = false;
      for (var k = 0; k < muts.length; k++) {
        if (!isOwnNode(muts[k].target)) { external = true; break; }
      }
      if (!external) return;
      inMo = true;
      try {
        for (var i = 0; i < muts.length; i++) {
          var mu = muts[i];
          if (isOwnNode(mu.target)) continue;
          if (mu.type === "childList") {
            mu.addedNodes.forEach(scanNode);
            // COD-431: a reused callout/banner whose text node was replaced (added text node) still counts
            if (mu.target && mu.target.nodeType === 1) scanNode(mu.target);
          } else if (mu.type === "characterData" && mu.target.parentElement) {
            scanNode(mu.target.parentElement);
          }
        }
        for (var j = 0; j < muts.length; j++) {
          if (!isOwnNode(muts[j].target) && muts[j].type === "childList") muts[j].addedNodes.forEach(scanCaught);
        }
        checkLog();
        checkCaughtLog();
        tick();
      } finally {
        try { mo.takeRecords(); } catch (e) {}
        inMo = false;
      }
    });
    // COD-431: also watch class changes (a seat callout reused from SKIPPED -> "c-storm")
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class"] });
    checkLog();
    checkCaughtLog();
    tick();
    window.addEventListener("resize", tick);
    setInterval(tick, 400); // catches layout shifts (rotation, hand fan changes)
    setInterval(pollCalled, 250); // COD-431: fallback for Storm calls the observer missed
  }
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);

  window.HeapstormStormVFX = { play: play, isMuted: muted, caughtFlash: caughtFlash, refresh: tick };
})();
