/* Heapstorm: No Quarter — 3D first-person table bridge (modular, no bundle edits).
   Adds a 2D/3D toggle, mounts the Three.js seated-at-the-table view over the 2D arena,
   mirrors the live 2D table (read from the DOM) into 3D, forwards 3D card/draw taps to the
   real 2D controls, and adds a "3D Characters" tab to the Store. Leaves portraits.js alone. */
(function () {
  'use strict';
  if (window.__hs3dBridge) return; window.__hs3dBridge = true;

  const SCRIPT = (document.currentScript && document.currentScript.src) || location.href;
  const BASE = SCRIPT.replace(/3d\/[^/]*$/, '');           // .../heapstorm/
  const VIEW_KEY = 'hs_view_mode';
  const CHAR_KEY = 'hs_3d_characters_v1';
  const PROFILE_KEY = 'hs_profile_v1';

  const CHARACTERS = [
    { id: 'chibi-warrior', name: 'Warrior', price: 0,   file: 'warrior', desc: 'Steel-helmed champion with a broadsword. Free starter character.', accent: '#b8bcc8' },
    { id: 'chibi-rogue',   name: 'Rogue',   price: 150, file: 'rogue',   desc: 'Crimson-hooded trickster with twin daggers.', accent: '#c8322e' },
    { id: 'chibi-ranger',  name: 'Ranger',  price: 150, file: 'ranger',  desc: 'Green-hooded archer with a bow across the back.', accent: '#3f8f5a' },
    { id: 'chibi-monk',    name: 'Monk',    price: 200, file: 'monk',    desc: 'Bald, bearded martial artist in a tan gi.', accent: '#c9a36a' },
    { id: 'chibi-wizard',  name: 'Wizard',  price: 250, file: 'wizard',  desc: 'White-bearded storm mage in blue robes with a staff.', accent: '#3b6fd8' },
    { id: 'chibi-cleric',  name: 'Cleric',  price: 250, file: 'cleric',  desc: 'Silver-haired holy knight in pale plate with a staff.', accent: '#e6e2d6' },
  ];
  const DEFAULT_CHAR = 'chibi-warrior';
  const BOT_CHARS = ['chibi-rogue', 'chibi-wizard', 'chibi-monk', 'chibi-ranger', 'chibi-cleric'];

  // ---------- storage ----------
  const readJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : d; } catch { return d; } };
  const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  function charState() {
    const s = readJSON(CHAR_KEY, {});
    const owned = new Set([DEFAULT_CHAR, ...(Array.isArray(s.owned) ? s.owned : [])]);
    const equipped = owned.has(s.equipped) && CHARACTERS.some(c => c.id === s.equipped) ? s.equipped : DEFAULT_CHAR;
    return { owned: [...owned], equipped, ledger: s.ledger && typeof s.ledger === 'object' ? s.ledger : {} };
  }
  function profilePoints() { const p = readJSON(PROFILE_KEY, null); return p && Number.isFinite(+p.points) ? Math.max(0, Math.floor(+p.points)) : 50; }
  // Points the 2D store can still spend = profile points minus what was spent on 3D characters.
  // The ledger records the profile balance right after each character purchase; if the profile later
  // drops below that (2D purchase / server sync of a lower value) the ledger follows it down, and if it
  // rises (win reward) the spend stays fixed, so rewards are kept.
  function reconcile() {
    const cs = charState(); const pts = profilePoints();
    let spent = 0;
    for (const id of Object.keys(cs.ledger)) {
      const e = cs.ledger[id];
      if (pts < e.after) e.after = pts;
      spent += e.price;
    }
    writeJSON(CHAR_KEY, cs);
    return { cs, available: Math.max(0, pts - spent), spent };
  }
  function buyCharacter(id) {
    const item = CHARACTERS.find(c => c.id === id); if (!item) return 'Unknown character';
    const { cs, available } = reconcile();
    if (cs.owned.includes(id)) { cs.equipped = id; writeJSON(CHAR_KEY, cs); return null; }
    if (available < item.price) return 'Not enough Storm Points (' + available + ' / ' + item.price + ')';
    cs.owned.push(id); cs.equipped = id;
    cs.ledger[id] = { price: item.price, after: Math.max(0, profilePoints() - (reconcile().spent) - item.price) };
    writeJSON(CHAR_KEY, cs);
    return null;
  }
  function equipCharacter(id) { const cs = charState(); if (!cs.owned.includes(id)) return; cs.equipped = id; writeJSON(CHAR_KEY, cs); }
  const modelKey = id => String(id || DEFAULT_CHAR).replace(/^chibi-/, '');

  // ---------- helpers ----------
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const LABEL_COLOR = { Red: 'coral', Blue: 'teal', Green: 'violet', Yellow: 'amber' };
  const LABEL_KIND = [
    [/Match-Wide Dump/, 'universalDump'], [/Discard All/, 'discardAll'], [/Skip Everyone/, 'skipAll'], [/Wild Reverse Draw 4/, 'wildRevDraw4'],
    [/Wild Draw 6/, 'wildDraw6'], [/Wild Draw 10/, 'wildDraw10'], [/Roulette/, 'wildRoulette'], [/Color Swap/, 'colorSwap'], [/Storm Reset/, 'handReset'],
    [/Draw 2/, 'draw2'], [/Draw 4/, 'draw4'], [/Reverse/, 'reverse'], [/Skip/, 'skip'],
  ];
  function parseLabel(label, id) {
    label = label || '';
    let color = null; const cm = label.match(/^(Red|Blue|Green|Yellow)\b/); if (cm) color = LABEL_COLOR[cm[1]];
    let kind = 'number', value;
    for (const [re, k] of LABEL_KIND) if (re.test(label)) { kind = k; break; }
    if (kind === 'number') { const vm = label.match(/(\d+)\s*$/); value = vm ? +vm[1] : 0; }
    if (/^(Wild|Color Swap|Storm Reset)/.test(label)) color = null;
    return { id, kind, color, value };
  }
  function tapElement(el) {
    if (!el) return;
    const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const base = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0 };
    try {
      el.dispatchEvent(new PointerEvent('pointerdown', { ...base, buttons: 1 }));
      el.dispatchEvent(new PointerEvent('pointerup', { ...base, buttons: 0 }));
    } catch { el.click(); }
  }

  // ---------- state ----------
  let mode = (() => { try { return localStorage.getItem(VIEW_KEY) === '3d' ? '3d' : '2d'; } catch { return '2d'; } })();
  let view = null, viewLoading = null, host = null, toggle = null, failed = false;
  const emoteSeen = new Map(); // seatId -> {sig, at}

  function gameRoot() { return document.querySelector('.app.game'); }
  function isTableScreen() { const g = gameRoot(); return !!(g && (g.classList.contains('table-screen') || !g.querySelector('.hand'))); }

  function readState() {
    const g = gameRoot(); if (!g) return null;
    const me = g.querySelector('.me-seat');
    const youId = (me && me.getAttribute('data-seat')) || 'me';
    const cs = charState();
    const players = [];
    players.push({ id: youId, name: (me && me.querySelector('.oname') && me.querySelector('.oname').textContent.replace(/\s*⛈\s*$/, '')) || 'You', handCount: g.querySelectorAll('.hand .hcard').length, isTurn: !!(me && me.classList.contains('turn')), characterId: modelKey(cs.equipped) });
    const opps = [...g.querySelectorAll('.seat.opp')];
    const emotes = [];
    const collectEmote = (seatEl, id) => {
      const b = seatEl.querySelector('.emote-bubble');
      if (!b) { return; }
      const kind = b.classList.contains('b-gif') ? 'gif' : b.classList.contains('b-quip') ? 'quip' : 'emoji';
      const img = b.querySelector('img');
      const value = kind === 'gif' && img ? img.src : b.textContent;
      emotes.push({ seatId: id, kind, value, at: Date.now() + 60000 }); // DOM controls lifetime
    };
    opps.forEach((s, i) => {
      const id = s.getAttribute('data-seat') || ('opp' + i);
      const cnt = s.querySelector('.ocount b');
      const m = cnt && cnt.textContent.match(/\d+/);
      const nm = s.querySelector('.oname');
      players.push({ id, name: nm ? nm.textContent.replace(/\s*⛈\s*$/, '') : 'Player ' + (i + 1), handCount: m ? +m[0] : 0, isTurn: s.classList.contains('turn'), out: s.classList.contains('out'), bot: !!(s.querySelector('.avatar span') && /🤖/.test(s.querySelector('.avatar span').textContent)), characterId: modelKey(BOT_CHARS[hashStr(id) % BOT_CHARS.length]), calledLast: !!(nm && /⛈/.test(nm.textContent)) });
      collectEmote(s, id);
    });
    if (me) collectEmote(me.parentElement || me, youId);
    const hand = [...g.querySelectorAll('.hand .hcard')].map((el, i) => ({ ...parseLabel(el.getAttribute('aria-label'), el.getAttribute('data-card') || ('h' + i)), playable: el.classList.contains('ok') || el.classList.contains('must'), el }));
    const pop = g.querySelector('.discard .pop');
    const top = pop ? parseLabel(pop.getAttribute('aria-label') || (pop.querySelector('[aria-label]') && pop.querySelector('[aria-label]').getAttribute('aria-label')), 'top') : null;
    const trail = [...g.querySelectorAll('.discard .under')].map((u, i) => parseLabel(u.getAttribute('aria-label') || (u.querySelector('[aria-label]') && u.querySelector('[aria-label]').getAttribute('aria-label')), 'tr' + i));
    const deckTxt = (g.querySelector('.pile.deck3d') || {}).textContent || '';
    const dm = deckTxt.match(/(\d+)\s*$/);
    const active = g.querySelector('.discard .activecol');
    const activeName = active ? active.textContent.trim().split(/\s+/).pop() : '';
    const prof = readJSON(PROFILE_KEY, {});
    const pending = /Take \+/.test(deckTxt);
    return {
      theme: prof.wedgeId || 'slate', youId, players, hand, top, trail, drawCount: dm ? +dm[1] : 0, activeColor: LABEL_COLOR[activeName] || null,
      pendingDraw: pending ? 1 : 0, canDraw: !!g.querySelector('.pile.deck3d.can'), direction: g.querySelector('.dir-ring.ccw') ? -1 : 1, emotes,
    };
  }

  // ---------- host overlay ----------
  function layoutHost() {
    if (!host) return;
    const hud = document.querySelector('.app.game .hud');
    const top = hud ? Math.max(0, Math.round(hud.getBoundingClientRect().bottom + 2)) : 0;
    host.style.top = top + 'px';
  }
  function ensureHost() {
    const g = gameRoot(); if (!g) return null;
    if (host && host.isConnected && host.parentElement === document.body) { layoutHost(); return host; }
    host = document.createElement('div');
    host.className = 'hs3d-host';
    document.body.appendChild(host);
    layoutHost();
    return host;
  }
  async function ensureView() {
    if (view || failed) return view;
    if (!viewLoading) viewLoading = (async () => {
      try {
        const mod = await import(BASE + '3d/heapstorm-3d.js');
        const h = ensureHost(); if (!h) return null;
        view = mod.createHeapstorm3D({
          container: h, assetBase: BASE + '3d/', threeBase: BASE + '3d/vendor/three/', toggle: false, startVisible: true,
          onPlayCard: (id) => { const el = document.querySelector('.app.game .hand .hcard[data-card="' + CSS.escape(id) + '"]'); tapElement(el); setTimeout(sync, 60); },
          onDraw: () => { tapElement(document.querySelector('.app.game .pile.deck3d')); setTimeout(sync, 60); },
        });
        await view.ready;
      } catch (e) { console.warn('[heapstorm-3d] failed to start, staying in 2D', e); failed = true; setMode('2d'); }
      return view;
    })();
    return viewLoading;
  }

  let lastSig = '';
  function sync() {
    const g = gameRoot();
    const active = mode === '3d' && g && !isTableScreen() && !failed;
    document.documentElement.classList.toggle('hs3d-on', !!active);
    syncMyCount(active);
    if (toggle) toggle.style.display = g && !isTableScreen() ? '' : 'none';
    if (!active) { if (view) view.setVisible(false); return; }
    const h = ensureHost(); if (!h) return;
    ensureView().then(v => {
      if (!v || mode !== '3d') return;
      v.setVisible(true);
      const st = readState(); if (!st) return;
      const sig = JSON.stringify({ ...st, hand: st.hand.map(c => [c.id, c.playable]) });
      if (sig !== lastSig) { lastSig = sig; v.update(st); }
    });
  }

  function setMode(m) {
    mode = m === '3d' ? '3d' : '2d';
    try { localStorage.setItem(VIEW_KEY, mode); } catch {}
    updateToggle(); lastSig = ''; sync();
  }
  function updateToggle() {
    if (!toggle) return;
    toggle.textContent = mode === '3d' ? '🖼 2D View' : '🎲 3D Table';
    toggle.setAttribute('aria-pressed', String(mode === '3d'));
    toggle.title = mode === '3d' ? 'Switch back to the classic 2D table' : 'Switch to the 3D first-person table';
  }
  function ensureToggle() {
    if (toggle && toggle.isConnected) return;
    toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'hs3d-toggle';
    toggle.addEventListener('click', e => { e.stopPropagation(); setMode(mode === '3d' ? '2d' : '3d'); });
    document.body.appendChild(toggle);
    updateToggle();
  }

  // ---------- Store: 3D Characters tab ----------
  let storeTab = 'native';
  function renderCharPanel(modal) {
    let panel = modal.querySelector('.hs3d-char-panel');
    if (!panel) { panel = document.createElement('div'); panel.className = 'hs3d-char-panel'; const gridEl = modal.querySelector(':scope > .store-grid'); if (gridEl) modal.insertBefore(panel, gridEl); else modal.appendChild(panel); }
    const { cs, available } = reconcile();
    const sig = JSON.stringify([cs.owned, cs.equipped, available, storeTab]);
    if (panel.dataset.sig === sig && panel.childElementCount) { panel.style.display = storeTab === 'chars' ? '' : 'none'; return; }
    panel.innerHTML = '';
    const head = document.createElement('div'); head.className = 'hs3d-char-head';
    head.innerHTML = '<b>3D Chibi Characters</b><span>Sit at the 3D table as your chibi. Available: ⚡ ' + available + '</span>';
    panel.appendChild(head);
    const grid = document.createElement('div'); grid.className = 'hs3d-char-grid';
    CHARACTERS.forEach(c => {
      const owned = cs.owned.includes(c.id), eq = cs.equipped === c.id;
      const card = document.createElement('div'); card.className = 'hs3d-char-card' + (eq ? ' equipped' : ''); card.style.setProperty('--acc', c.accent);
      card.innerHTML = '<div class="hs3d-char-thumb"><img alt="' + c.name + '" loading="lazy" src="' + BASE + '3d/models3d/thumb_' + c.file + '.webp"></div>' +
        '<div class="hs3d-char-name">' + c.name + '</div><div class="hs3d-char-desc">' + c.desc + '</div>';
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'hs3d-char-act';
      btn.textContent = eq ? '✓ Equipped' : owned ? 'Equip' : '⚡ ' + c.price;
      btn.disabled = eq;
      btn.addEventListener('click', () => {
        if (owned) equipCharacter(c.id); else { const err = buyCharacter(c.id); if (err) { let m = panel.querySelector('.hs3d-char-msg'); if (!m) { m = document.createElement('div'); m.className = 'hs3d-char-msg'; panel.appendChild(m); } m.textContent = err; return; } }
        renderCharPanel(modal); lastSig = ''; sync();
      });
      card.appendChild(btn); grid.appendChild(card);
    });
    panel.appendChild(grid);
    panel.dataset.sig = sig;
    panel.style.display = storeTab === 'chars' ? '' : 'none';
  }
  function syncStore() {
    const tabsEl = document.querySelector('.modal .store-tabs'); const modal = tabsEl ? (tabsEl.closest('.store-modal') || tabsEl.parentElement) : null;
    if (!modal) { storeTab = 'native'; return; }
    const tabs = modal.querySelector('.store-tabs');
    let t = tabs.querySelector('.hs3d-store-tab');
    if (!t) {
      t = document.createElement('button'); t.type = 'button'; t.className = 'hs3d-store-tab'; t.textContent = '3D Characters';
      t.addEventListener('click', e => { e.stopPropagation(); storeTab = 'chars'; syncStore(); });
      tabs.appendChild(t);
      tabs.querySelectorAll('button:not(.hs3d-store-tab)').forEach(b => b.addEventListener('click', () => { storeTab = 'native'; setTimeout(syncStore, 0); }));
    }
    t.classList.toggle('on', storeTab === 'chars');
    renderCharPanel(modal);
    modal.classList.toggle('hs3d-chars-open', storeTab === 'chars');
  }

  // ---------- local player's own live card-count badge ----------
  let myCount = null, myCountPrev = -1;
  function syncMyCount(active) {
    if (!myCount || !myCount.isConnected) {
      myCount = document.createElement('div'); myCount.className = 'hs3d-mycount'; myCount.setAttribute('aria-live', 'polite');
      document.body.appendChild(myCount);
    }
    const g = gameRoot();
    if (!active || !g) { myCount.style.display = 'none'; return; }
    const n = g.querySelectorAll('.hand .hcard').length;
    const me = g.querySelector('.me-seat');
    const turn = !!(me && me.classList.contains('turn'));
    myCount.style.display = '';
    myCount.innerHTML = '<span class="hs3d-mycount-ico">\u{1F0CF}</span><b>' + n + '</b><span>' + (n === 1 ? 'card' : 'cards') + '</span>' + (n === 1 ? '<em>LAST CARD!</em>' : '');
    myCount.classList.toggle('last', n === 1);
    myCount.classList.toggle('turn', turn);
    if (n !== myCountPrev) { myCount.classList.remove('bump'); void myCount.offsetWidth; myCount.classList.add('bump'); myCountPrev = n; }
  }

  // ---------- boot ----------
  let scheduled = false;
  function schedule() { if (scheduled) return; scheduled = true; requestAnimationFrame(() => { scheduled = false; ensureToggle(); sync(); syncStore(); }); }
  function boot() {
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-label'] });
    window.addEventListener('resize', () => { layoutHost(); schedule(); });
    setInterval(() => { if (mode === '3d') { lastSig = ''; sync(); } }, 700); // catches emote expiry
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.Heapstorm3DBridge = { setMode, get mode() { return mode; }, readState, charState, reconcile, buyCharacter, equipCharacter, CHARACTERS };
})();
