/* Heapstorm: No Quarter — Pop-Out Chibi Character Portrait Engine */
(function () {
  'use strict';

  const STORAGE_KEY = 'hs_avatar_id';

  // Resolve base URL relative to this script so it works under /heapstorm/ or root
  const SCRIPT_URL = (document.currentScript && document.currentScript.src) || window.location.href;
  const BASE_DIR = SCRIPT_URL.replace(/[^/]*$/, '');

  const ROSTER = [
    { id: 'knight',  name: 'Knight',        group: 'archetype', accent: '#4f86f7', tag: 'Steel & crimson plume' },
    { id: 'pirate',  name: 'Pirate',        group: 'archetype', accent: '#d94b4b', tag: 'Tricorn swashbuckler' },
    { id: 'samurai', name: 'Samurai',       group: 'archetype', accent: '#c93b44', tag: 'Crimson kabuto crest' },
    { id: 'farmer',  name: 'Farmer',        group: 'archetype', accent: '#e39a2b', tag: 'Straw hat & overalls' },
    { id: 'wizard',  name: 'Wizard',        group: 'archetype', accent: '#6b63f5', tag: 'Starry arcane hat' },
    { id: 'viking',  name: 'Viking',        group: 'archetype', accent: '#d97236', tag: 'Horned helm & braids' },
    { id: 'rogue',   name: 'Rogue',         group: 'archetype', accent: '#2ea86f', tag: 'Hooded emerald cloak' },
    { id: 'alien',   name: 'Alien',         group: 'wild',      accent: '#46cf62', tag: 'Antennae & space suit' },
    { id: 'robot',   name: 'Robot',         group: 'wild',      accent: '#30b5c9', tag: 'Glowing visor bot' },
    { id: 'chicken', name: 'Chicken',       group: 'wild',      accent: '#e85a4f', tag: 'Bandana barnyard boss' },
    { id: 'fish',    name: 'Standing Fish', group: 'wild',      accent: '#2898e0', tag: 'Upright sailor fin' },
    { id: 'cow',     name: 'Barnyard Cow',  group: 'wild',      accent: '#9c6b4e', tag: 'Spotted vest & kerchief' },
    { id: 'cowboy',       name: 'Cowboy',         group: 'archetype', accent: '#b5763a', tag: 'Hat, bandana & spurs' },
    { id: 'ninja',        name: 'Ninja',          group: 'archetype', accent: '#3c4666', tag: 'Shadow shinobi mask' },
    { id: 'chef',         name: 'Chef',           group: 'archetype', accent: '#e8e2d0', tag: 'Tall hat & wooden spoon' },
    { id: 'astronaut',    name: 'Astronaut',      group: 'archetype', accent: '#d8dde8', tag: 'Puffy white spacesuit' },
    { id: 'jester',       name: 'Jester',         group: 'archetype', accent: '#e0487a', tag: 'Jingling three-point hat' },
    { id: 'witch',        name: 'Witch',          group: 'archetype', accent: '#7b4fd6', tag: 'Pointed hat & broom' },
    { id: 'lumberjack',   name: 'Lumberjack',     group: 'archetype', accent: '#c0392b', tag: 'Plaid shirt & axe' },
    { id: 'detective',    name: 'Detective',      group: 'archetype', accent: '#a8895a', tag: 'Trench coat & magnifier' },
    { id: 'madscientist', name: 'Mad Scientist',  group: 'archetype', accent: '#5fd36b', tag: 'Wild hair & green flask' },
    { id: 'frog',         name: 'Standing Frog',  group: 'wild',      accent: '#4cbf4a', tag: 'Tiny crown & royal vest' },
    { id: 'penguin',      name: 'Cool Penguin',   group: 'wild',      accent: '#3a4a6b', tag: 'Sunglasses & red bowtie' },
    { id: 'raccoon',      name: 'Raccoon Bandit', group: 'wild',      accent: '#6d7488', tag: 'Bandana & loot sack' },
    { id: 'shiba',        name: 'Shiba Dog',      group: 'wild',      accent: '#e0a04a', tag: 'Red bandana & collar' },
    { id: 'wizardcat',    name: 'Wizard Cat',     group: 'wild',      accent: '#8a5cf0', tag: 'Starry hat & cape' },
    { id: 'goblin',       name: 'Grumpy Goblin',  group: 'wild',      accent: '#6f9a3a', tag: 'Pointy ears, arms crossed' },
    { id: 'skeleton',     name: 'Skeleton',       group: 'wild',      accent: '#cfd6e0', tag: 'Friendly waving bones' },
    { id: 'duck',         name: 'Upright Duck',   group: 'wild',      accent: '#f2c230', tag: 'Captain hat quacker' },
    { id: 'dragon',       name: 'Chibi Dragon',   group: 'wild',      accent: '#3fae6a', tag: 'Tiny wings & smoke puff' }
  ];

  const ROSTER_MAP = Object.fromEntries(ROSTER.map(c => [c.id, c]));

  function imgUrl(id) {
    return BASE_DIR + id + '.webp';
  }

  function getSelected() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && ROSTER_MAP[saved]) return saved;
    } catch (_) {}
    return 'knight';
  }

  function setSelected(id) {
    if (!ROSTER_MAP[id]) return;
    try { localStorage.setItem(STORAGE_KEY, id); } catch (_) {}
    applyAll();
    if (modalEl) renderModalGrid();
  }

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function setPortraitOnAvatar(avatarEl, charId, isMe) {
    const ch = ROSTER_MAP[charId] || ROSTER[0];
    const url = imgUrl(ch.id);

    let img = avatarEl.querySelector(':scope > img.hs-portrait-img');
    if (!img) {
      img = document.createElement('img');
      img.className = 'hs-portrait-img';
      img.decoding = 'async';
      img.loading = 'eager';
      img.addEventListener('load', () => {
        avatarEl.classList.add('hs-has-portrait');
      });
      img.addEventListener('error', () => {
        avatarEl.classList.remove('hs-has-portrait');
      });
      avatarEl.appendChild(img);
    }

    if (img.dataset.charId !== ch.id) {
      img.dataset.charId = ch.id;
      img.alt = ch.name;
      img.src = url;
    }
    if (img.complete && img.naturalWidth > 0) {
      avatarEl.classList.add('hs-has-portrait');
    } else {
      avatarEl.classList.add('hs-has-portrait');
    }

    if (isMe && !avatarEl.dataset.hsPickerBound) {
      avatarEl.dataset.hsPickerBound = '1';
      avatarEl.title = 'Click to change your character portrait';
      avatarEl.setAttribute('role', 'button');
      avatarEl.setAttribute('tabindex', '0');
      avatarEl.addEventListener('click', (e) => {
        e.stopPropagation();
        openPicker();
      });
      avatarEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openPicker();
        }
      });
    }
  }

  function updateSeats() {
    const myId = getSelected();

    // 1) Self seat
    const meAvatars = document.querySelectorAll('.me-seat .avatar');
    meAvatars.forEach((av) => setPortraitOnAvatar(av, myId, true));

    // 2) Opponent & TV seats — guarantee distinct characters around the table
    const otherSeats = Array.from(document.querySelectorAll('.seat.opp, .tv-seat'));
    if (otherSeats.length === 0) return;

    const pool = ROSTER.filter((c) => c.id !== myId);
    const used = new Set([myId]);

    otherSeats.forEach((seat, idx) => {
      const av = seat.querySelector('.avatar');
      if (!av) return;
      const seatKey = seat.getAttribute('data-seat') || '';
      const nameEl = seat.querySelector('.name');
      const nameTxt = (nameEl && nameEl.textContent ? nameEl.textContent.trim() : '') || ('seat-' + idx);
      const isBot = (av.textContent || '').includes('🤖') || /bot/i.test(nameTxt) || /^bot/i.test(seatKey);

      let chosen = null;
      const startIdx = hashStr(seatKey + '|' + nameTxt) % pool.length;
      // Prefer wild roster or classic mix deterministically without duplicating on the same table
      for (let step = 0; step < pool.length; step++) {
        const cand = pool[(startIdx + step) % pool.length];
        if (!used.has(cand.id)) {
          // Slight fun bias: first bot often gets robot/alien/cow/chicken/fish
          chosen = cand;
          break;
        }
      }
      if (!chosen) chosen = pool[idx % pool.length];
      used.add(chosen.id);
      setPortraitOnAvatar(av, chosen.id, false);
    });
  }

  function syncPickerButtons() {
    const ch = ROSTER_MAP[getSelected()] || ROSTER[0];
    const url = imgUrl(ch.id);

    // Inject next to every .store-nav button (Home header & in-game topbar)
    document.querySelectorAll('.store-nav').forEach((storeBtn) => {
      const parent = storeBtn.parentElement;
      if (!parent) return;
      let btn = parent.querySelector(':scope > button.hs-char-nav');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hs-char-nav';
        btn.setAttribute('aria-label', 'Choose Character Portrait');
        btn.title = 'Choose Character Portrait';
        btn.innerHTML = '<span class="hs-char-nav-frame"><img alt="" /></span><span class="hs-char-nav-label"></span>';
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openPicker();
        });
        parent.insertBefore(btn, storeBtn);
      }
      const img = btn.querySelector('img');
      const lbl = btn.querySelector('.hs-char-nav-label');
      if (img && img.dataset.charId !== ch.id) {
        img.dataset.charId = ch.id;
        img.src = url;
        img.alt = ch.name;
      }
      if (lbl) lbl.textContent = ch.name;
    });

    // Inject a prominent button inside .home-util on the Main Menu
    document.querySelectorAll('.home-util').forEach((util) => {
      let btn = util.querySelector(':scope > button.hs-home-char-btn');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hs-home-char-btn';
        btn.innerHTML = '<span class="hs-char-nav-frame"><img alt="" /></span><span class="hs-char-nav-label"></span>';
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openPicker();
        });
        util.appendChild(btn);
      }
      const img = btn.querySelector('img');
      const lbl = btn.querySelector('.hs-char-nav-label');
      if (img && img.dataset.charId !== ch.id) {
        img.dataset.charId = ch.id;
        img.src = url;
        img.alt = ch.name;
      }
      if (lbl) lbl.textContent = 'Character: ' + ch.name;
    });
  }

  let modalEl = null;
  let activeTab = 'all';

  function renderModalGrid() {
    if (!modalEl) return;
    const grid = modalEl.querySelector('.hs-char-grid');
    if (!grid) return;
    const myId = getSelected();

    modalEl.querySelectorAll('.hs-char-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === activeTab);
    });

    const items = ROSTER.filter((c) => activeTab === 'all' || c.group === activeTab);
    grid.innerHTML = '';
    items.forEach((c) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'hs-char-card' + (c.id === myId ? ' selected' : '');
      card.dataset.charId = c.id;
      card.innerHTML =
        (c.id === myId ? '<span class="hs-card-badge">Equipped</span>' : '') +
        '<div class="hs-card-frame" style="--accent:' + c.accent + '">' +
          '<img src="' + imgUrl(c.id) + '" alt="' + c.name + '" />' +
        '</div>' +
        '<div class="hs-card-name">' + c.name + '</div>' +
        '<div class="hs-card-tag">' + c.tag + '</div>';
      card.addEventListener('click', () => {
        setSelected(c.id);
      });
      grid.appendChild(card);
    });
  }

  function openPicker() {
    if (modalEl) {
      renderModalGrid();
      return;
    }
    const backdrop = document.createElement('div');
    backdrop.className = 'hs-char-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Character Portrait Picker');
    backdrop.innerHTML =
      '<div class="hs-char-modal">' +
        '<div class="hs-char-head">' +
          '<div class="hs-char-title-wrap">' +
            '<h2>Choose Your Character</h2>' +
            '<p>Pick your pop-out table portrait — classic archetypes &amp; wild characters.</p>' +
          '</div>' +
          '<button type="button" class="hs-char-close" aria-label="Close">✕</button>' +
        '</div>' +
        '<div class="hs-char-tabs">' +
          '<button type="button" class="hs-char-tab active" data-tab="all">All Characters (' + ROSTER.length + ')</button>' +
          '<button type="button" class="hs-char-tab" data-tab="archetype">Classic Archetypes (' + ROSTER.filter(function (c) { return c.group === 'archetype'; }).length + ')</button>' +
          '<button type="button" class="hs-char-tab" data-tab="wild">Wild Roster (' + ROSTER.filter(function (c) { return c.group === 'wild'; }).length + ')</button>' +
        '</div>' +
        '<div class="hs-char-grid"></div>' +
      '</div>';

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closePicker();
    });
    backdrop.querySelector('.hs-char-close').addEventListener('click', closePicker);
    backdrop.querySelectorAll('.hs-char-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        activeTab = tabBtn.dataset.tab || 'all';
        renderModalGrid();
      });
    });

    document.body.appendChild(backdrop);
    modalEl = backdrop;
    renderModalGrid();
  }

  function closePicker() {
    if (!modalEl) return;
    modalEl.remove();
    modalEl = null;
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalEl) closePicker();
  });

  let rafPending = false;
  function scheduleApply() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      applyAll();
    });
  }

  function applyAll() {
    updateSeats();
    syncPickerButtons();
  }

  function init() {
    applyAll();
    const root = document.getElementById('root') || document.body;
    const obs = new MutationObserver(scheduleApply);
    obs.observe(root, { childList: true, subtree: true });
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY) applyAll();
    });
  }

  window.HeapstormPortraits = {
    roster: ROSTER,
    getSelected,
    setSelected,
    openPicker,
    closePicker,
    refresh: applyAll
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
