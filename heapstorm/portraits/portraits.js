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
    { id: 'dragon',       name: 'Chibi Dragon',   group: 'wild',      accent: '#3fae6a', tag: 'Tiny wings & smoke puff' },
    // COD-403: Gary's custom 3D characters (52 Meshy + Suited Pug + Zombie) are real equippable 2D portraits too
    { id: 'suited-pug', name: 'Suited Pug', group: 'custom', accent: '#3a3a44', tag: 'Pug in a black suit and tie', file: '../3d/models3d/portrait_suited_pug.webp' },
    { id: 'zombie', name: 'Zombie', group: 'custom', accent: '#6f9a3a', tag: 'Green shambling zombie', file: '../3d/models3d/portrait_zombie.webp' },
    { id: 'meshy-adventurer-model-t-pose', name: "Adventurer", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_adventurer_model_t_pose.webp' },
    { id: 'meshy-asylum-patient', name: "Asylum Patient", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_asylum_patient.webp' },
    { id: 'meshy-azure-whiskers-in-a-white-dress', name: "Azure Whiskers", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_azure_whiskers_in_a_white_dress.webp' },
    { id: 'meshy-burlap-forest-sprite', name: "Burlap Forest Sprite", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_burlap_forest_sprite.webp' },
    { id: 'meshy-candy-golem', name: "Candy Golem", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_candy_golem.webp' },
    { id: 'meshy-cartoon-fox', name: "Cartoon Fox", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_cartoon_fox.webp' },
    { id: 'meshy-chronos-minecraft-boss', name: "Chronos Construct", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_chronos_minecraft_boss.webp' },
    { id: 'meshy-clover-the-cow-panda', name: "Clover the Cow Panda", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_clover_the_cow_panda.webp' },
    { id: 'meshy-crimson-aristocrat', name: "Crimson Aristocrat", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_crimson_aristocrat.webp' },
    { id: 'meshy-crimson-autumn-archer', name: "Crimson Autumn Archer", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_crimson_autumn_archer.webp' },
    { id: 'meshy-crimson-rift-wraith', name: "Crimson Rift Wraith", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_crimson_rift_wraith.webp' },
    { id: 'meshy-crimson-shadow-rogue-armor', name: "Crimson Shadow Rogue", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_crimson_shadow_rogue_armor.webp' },
    { id: 'meshy-crimson-eyed-cat-mystic', name: "Crimson-Eyed Cat Mystic", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_crimson_eyed_cat_mystic.webp' },
    { id: 'meshy-crystal-hat-mage', name: "Crystal Hat Mage", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_crystal_hat_mage.webp' },
    { id: 'meshy-crystalhorn-shaman', name: "Crystalhorn Shaman", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_crystalhorn_shaman.webp' },
    { id: 'meshy-dark-fantasy-ranger', name: "Dark Fantasy Ranger", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_dark_fantasy_ranger.webp' },
    { id: 'meshy-ember-fox-rogue', name: "Ember Fox Rogue", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_ember_fox_rogue.webp' },
    { id: 'meshy-ethereal-forest-fairy', name: "Ethereal Forest Fairy", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_ethereal_forest_fairy.webp' },
    { id: 'meshy-the-faceless-harvest', name: "Faceless Harvest", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_the_faceless_harvest.webp' },
    { id: 'meshy-frostbite-jack', name: "Frostbite Jack", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_frostbite_jack.webp' },
    { id: 'meshy-frosthorn-horror', name: "Frosthorn Horror", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_frosthorn_horror.webp' },
    { id: 'meshy-ghostfigure-8k', name: "Ghost Figure", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_ghostfigure_8k.webp' },
    { id: 'meshy-gingerbread-bot', name: "Gingerbread Bot", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_gingerbread_bot.webp' },
    { id: 'meshy-goblin-shadowblade', name: "Goblin Shadowblade", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_goblin_shadowblade.webp' },
    { id: 'meshy-grinning-nightwalker', name: "Grinning Nightwalker", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_grinning_nightwalker.webp' },
    { id: 'meshy-haloed-sentinel', name: "Haloed Sentinel", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_haloed_sentinel.webp' },
    { id: 'meshy-heart-reaper', name: "Heart Reaper", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_heart_reaper.webp' },
    { id: 'meshy-hooded-feline-rogue', name: "Hooded Feline Rogue", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_hooded_feline_rogue.webp' },
    { id: 'meshy-hooded-frog-ranger', name: "Hooded Frog Ranger", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_hooded_frog_ranger.webp' },
    { id: 'meshy-hooded-hazard-operative', name: "Hooded Hazard Operative", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_hooded_hazard_operative.webp' },
    { id: 'meshy-rpg-rogue', name: "Hooded Rogue", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_rpg_rogue.webp' },
    { id: 'meshy-kemonoprotogenmodel', name: "Kemono Protogen", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_kemonoprotogenmodel.webp' },
    { id: 'meshy-lavender-ribbon-seraph', name: "Lavender Ribbon Seraph", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_lavender_ribbon_seraph.webp' },
    { id: 'meshy-midnight-corsair', name: "Midnight Corsair", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_midnight_corsair.webp' },
    { id: 'meshy-monster', name: "Monster", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_monster.webp' },
    { id: 'meshy-mythical-wander', name: "Mythical Wanderer", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_mythical_wander.webp' },
    { id: 'meshy-patchwork-bunny', name: "Patchwork Bunny", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_patchwork_bunny.webp' },
    { id: 'meshy-pixel-bunny-mecha', name: "Pixel Bunny Mecha", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_pixel_bunny_mecha.webp' },
    { id: 'meshy-prismatic-slime-wraith', name: "Prismatic Slime Wraith", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_prismatic_slime_wraith.webp' },
    { id: 'meshy-radiant-resolve', name: "Radiant Resolve", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_radiant_resolve.webp' },
    { id: 'meshy-the-ragged-colossus', name: "Ragged Colossus", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_the_ragged_colossus.webp' },
    { id: 'meshy-rustcap-wanderer', name: "Rustcap Wanderer", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_rustcap_wanderer.webp' },
    { id: 'meshy-scarab-wraith', name: "Scarab Wraith", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_scarab_wraith.webp' },
    { id: 'meshy-shadow-wolf-adventurer', name: "Shadow Wolf Adventurer", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_shadow_wolf_adventurer.webp' },
    { id: 'meshy-sporeveil-enchanter', name: "Sporeveil Enchanter", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_sporeveil_enchanter.webp' },
    { id: 'meshy-wraith-of-the-tattered-veil', name: "Tattered Veil Wraith", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_wraith_of_the_tattered_veil.webp' },
    { id: 'meshy-the-watcher', name: "The Watcher", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_the_watcher.webp' },
    { id: 'meshy-veiled-sentinel', name: "Veiled Sentinel", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_veiled_sentinel.webp' },
    { id: 'meshy-violet-wraith', name: "Violet Wraith", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_violet_wraith.webp' },
    { id: 'meshy-whiskerwarden', name: "Whiskerwarden", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_whiskerwarden.webp' },
    { id: 'meshy-white-eclipse', name: "White Eclipse", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_white_eclipse.webp' },
    { id: 'meshy-a-lean-white-furred-predator-with', name: "White-Furred Predator", group: 'custom', accent: '#7c5cff', tag: 'Custom 3D character', file: '../3d/models3d/portrait_meshy_a_lean_white_furred_predator_with.webp' },
  ];

  const ROSTER_MAP = Object.fromEntries(ROSTER.map(c => [c.id, c]));

  const PORTRAIT_V = '?v=20261224r2'; // bump when portrait images are re-rendered under the same file names
  function imgUrl(id) {
    const c = ROSTER_MAP[id];
    return BASE_DIR + (c && c.file ? c.file : id + '.webp') + PORTRAIT_V;
  }

  function getSelected() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && ROSTER_MAP[saved]) return saved;
    } catch (_) {}
    return 'knight';
  }

  // COD-403: 2D portrait <-> 3D character link. The 3D bridge keeps the equipped 3D character in
  // hs_3d_characters_v1.equipped; ids shared by both rosters stay in sync both ways.
  const CHAR3D_KEY = 'hs_3d_characters_v1';
  // 2D portrait id -> 3D character id (only ids with their own 3D model)
  const PORTRAIT_3D_IDS = new Set(['knight', 'pirate', 'samurai', 'farmer', 'viking', 'cowboy', 'ninja', 'chef', 'witch', 'detective', 'madscientist', 'cow', 'shiba', 'goblin', 'skeleton', 'suited-pug', 'zombie', ...ROSTER.filter(c => c.group === 'custom').map(c => c.id)]);
  const portraitTo3D = id => PORTRAIT_3D_IDS.has(id) ? id : (id === 'wizard' ? 'chibi-wizard' : id === 'rogue' ? 'chibi-rogue' : null);
  const threeDToPortrait = id => { const k = String(id || '').replace(/^chibi-/, ''); return ROSTER_MAP[k] && (PORTRAIT_3D_IDS.has(k) || k === 'wizard' || k === 'rogue') ? k : null; };
  function link3D(id) {
    const c3 = portraitTo3D(id); if (!c3) return;
    try { const s = JSON.parse(localStorage.getItem(CHAR3D_KEY) || '{}') || {}; if (s.equipped !== c3) { s.equipped = c3; localStorage.setItem(CHAR3D_KEY, JSON.stringify(s)); } } catch (_) {}
  }
  function setSelected(id, opts) {
    if (!ROSTER_MAP[id]) return;
    try { localStorage.setItem(STORAGE_KEY, id); } catch (_) {}
    if (!(opts && opts.from3D)) link3D(id);
    applyAll();
    if (modalEl) renderModalGrid();
    broadcastChar(true);
    try { window.dispatchEvent(new CustomEvent('hs-char-change', { detail: { charId: myCharId(), portraitId: id } })); } catch (_) {}
  }

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // COD-403: bots draw from the full roster INCLUDING the custom 3D-character portraits.
  // One shuffled, non-repeating order per match (seeded by the seat keys) so the same bot keeps its
  // portrait across re-renders and a 9-bot table shows a diverse mix with no duplicates.
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(list, seed) {
    const rnd = mulberry32(seed), a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function roomCode() {
    const RT = window.__hsRT;
    if (RT && typeof RT.topic === 'string' && RT.topic.indexOf('realtime:heapstorm-') === 0) {
      return RT.topic.slice('realtime:heapstorm-'.length).trim().toUpperCase();
    }
    try {
      const q = new URLSearchParams(window.location.search).get('room');
      if (q && q.trim()) return q.trim().toUpperCase();
    } catch (_) {}
    return '';
  }
  function botOrderForSeed(seed) {
    const custom = ROSTER.filter(c => c.group === 'custom');
    const classic = ROSTER.filter(c => c.group !== 'custom');
    // [BOT-DECIDED] Bot portrait mix. Q: should bots be all-custom or mixed? Options: (a) uniform over all ~84 portraits (~62% custom), (b) mostly custom. Chose (b): 2 of every 3 bot seats get a custom 3D-character portrait, 1 gets a classic one, so a 9-bot table always shows several custom characters while classics still appear.
    const cu = shuffled(custom, seed), cl = shuffled(classic, seed ^ 0x9e3779b9);
    const order = []; let ci = 0, li = 0;
    while (ci < cu.length || li < cl.length) {
      for (let k = 0; k < 2 && ci < cu.length; k++) order.push(cu[ci++]);
      if (li < cl.length) order.push(cl[li++]);
    }
    return order;
  }
  let botSeed = null;
  function botPortraitOrder(seatKeys) {
    // Re-seed only when a genuinely new table appears (seat keys change); keep stable otherwise.
    const key = seatKeys.join('|');
    if (botSeed === null || botSeed.key !== key) {
      if (botSeed === null) {
        let s = hashStr(key);
        try { const prev = sessionStorage.getItem('hs_bot_portrait_seed'); if (prev && prev.split(':')[0] === String(hashStr(key))) s = +prev.split(':')[1]; else { s = (Math.random() * 4294967296) >>> 0; sessionStorage.setItem('hs_bot_portrait_seed', hashStr(key) + ':' + s); } } catch (_) {}
        botSeed = { key, seed: s };
      } else botSeed = { key, seed: hashStr(key + '|' + botSeed.seed) };
    }
    return botOrderForSeed(botSeed.seed);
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


  // COD-430: online character sync. Each player's equipped character lives only in their own localStorage
  // (hs_3d_characters_v1.equipped / hs_avatar_id), so other clients used to hash seat+name to a stand-in.
  // Now every client broadcasts its equipped character on the room channel (hs_char) and asks for the
  // others' (hs_char_req) when it joins or a new seat appears. Remote picks override the hash fallback.
  const REMOTE = (window.__hsRemoteChars = window.__hsRemoteChars || { bySeat: {}, byName: {} });
  const normPlayer = (s) => String(s || '').replace(/\s*⛈\s*$/, '').trim().toLowerCase();
  function myIdentity() {
    const me = document.querySelector('.app.game .me-seat');
    let seatId = me && me.getAttribute('data-seat');
    if (!seatId || seatId === '__me' || seatId === 'me') seatId = null;
    const nm = me && me.querySelector('.oname');
    let name = nm ? nm.textContent.replace(/\s*⛈\s*$/, '').trim() : '';
    if (!name) { try { name = localStorage.getItem('hs_name') || ''; } catch (_) {} }
    return { seatId, name };
  }
  function myCharId() {
    try { const s = JSON.parse(localStorage.getItem(CHAR3D_KEY) || '{}') || {}; if (typeof s.equipped === 'string' && s.equipped) return s.equipped; } catch (_) {}
    const p3 = portraitTo3D(getSelected());
    return p3 || getSelected();
  }
  let lastSent = '';
  function broadcastChar(force) {
    const RT = window.__hsRT; if (!RT || !RT.ready || !RT.ready()) return false;
    const me = myIdentity();
    if (!me.seatId && !me.name) return false;
    const charId = myCharId();
    const sig = RT.topic + '|' + me.seatId + '|' + me.name + '|' + charId;
    if (!force && sig === lastSent) return false;
    if (RT.send('hs_char', { seatId: me.seatId, name: me.name, charId })) { lastSent = sig; return true; }
    return false;
  }
  function requestChars() {
    const RT = window.__hsRT; if (!RT || !RT.ready || !RT.ready()) return;
    const me = myIdentity();
    RT.send('hs_char_req', { seatId: me.seatId, name: me.name });
  }
  function isSelf(body) {
    const me = myIdentity();
    if (body.seatId && me.seatId && String(body.seatId) === String(me.seatId)) return true;
    if ((!body.seatId || !me.seatId) && body.name && me.name && normPlayer(body.name) === normPlayer(me.name)) return true;
    return false;
  }
  let remoteChanged = false;
  function onRoomEvent(ev, body) {
    if (!body || typeof body !== 'object') return;
    if (ev === 'hs_char') {
      if (!body.charId || isSelf(body)) return;
      const id = String(body.charId);
      let changed = false;
      if (body.seatId) { if (REMOTE.bySeat[String(body.seatId)] !== id) changed = true; REMOTE.bySeat[String(body.seatId)] = id; }
      const nn = normPlayer(body.name);
      if (nn) { if (REMOTE.byName[nn] !== id) changed = true; REMOTE.byName[nn] = id; }
      if (changed) {
        remoteChanged = true;
        applyAll();
        try { window.dispatchEvent(new CustomEvent('hs-remote-char', { detail: { seatId: body.seatId, name: body.name, charId: id } })); } catch (_) {}
      }
    } else if (ev === 'hs_char_req') {
      if (!isSelf(body)) broadcastChar(true);
    }
  }
  function remoteCharForSeat(seat, nameTxt) {
    const seatKey = seat.getAttribute('data-seat') || '';
    if (seatKey && REMOTE.bySeat[seatKey]) return REMOTE.bySeat[seatKey];
    const nn = normPlayer(nameTxt);
    if (nn && REMOTE.byName[nn]) return REMOTE.byName[nn];
    return null;
  }
  function remotePortraitId(charId) {
    if (!charId) return null;
    const pid = threeDToPortrait(charId);
    if (pid) return pid;
    return ROSTER_MAP[charId] ? charId : null;
  }
  // watch the room: announce ourselves, ask for others, notice new seats and character changes
  let knownSeats = '';
  let lastTopic = '';
  let lastReqAt = 0;
  function netTick() {
    const RT = window.__hsRT; if (!RT) return;
    if (!RT.ready || !RT.ready()) { lastSent = ''; knownSeats = ''; return; }
    if (RT.topic && RT.topic !== lastTopic) {
      lastTopic = RT.topic;
      lastSent = '';
      knownSeats = '';
      REMOTE.bySeat = {};
      REMOTE.byName = {};
    }
    const seats = Array.from(document.querySelectorAll('.app.game .seat.opp, .app.game .me-seat')).map(s => s.getAttribute('data-seat') || '').sort().join(',');
    const me = myIdentity();
    const joined = !lastSent;
    broadcastChar(false);
    const now = Date.now();
    if (me.seatId || me.name) {
      if (joined || (seats !== knownSeats && now - lastReqAt > 800)) { requestChars(); lastReqAt = now; }
    }
    if (seats) knownSeats = seats;
  }
  function startNet() {
    const RT = window.__hsRT; if (!RT || !RT.on) return;
    RT.on(onRoomEvent);
    if (RT.onJoin) {
      RT.onJoin(() => {
        lastSent = '';
        broadcastChar(true);
        requestChars();
      });
    }
    setInterval(netTick, 700);
    netTick();
  }

  function updateSeats() {
    const myId = getSelected();

    // 1) Self seat
    const meAvatars = document.querySelectorAll('.me-seat .avatar');
    meAvatars.forEach((av) => setPortraitOnAvatar(av, myId, true));

    // 2) Opponent & TV seats — guarantee distinct characters around the table
    const otherSeats = Array.from(document.querySelectorAll('.seat.opp, .tv-seat'));
    if (otherSeats.length === 0) return;

    const code = roomCode();
    const pool = ROSTER.filter((c) => c.id !== myId);
    const used = new Set([myId]);
    // COD-432: in an online room, assign every bot deterministically from roomCode + sorted bot seatKey
    // (never Math.random() and never excluding local myId), so EVERY device renders the exact same 3D model for every bot.
    const onlineBotMap = {};
    if (code) {
      const botMeta = [];
      otherSeats.forEach((seat, idx) => {
        const av = seat.querySelector('.avatar');
        if (!av) return;
        const seatKey = seat.getAttribute('data-seat') || ('seat-' + idx);
        const nameEl = seat.querySelector('.oname, .name');
        const nameTxt = (nameEl && nameEl.textContent ? nameEl.textContent.trim() : '') || ('seat-' + idx);
        const isBot = (av.textContent || '').includes('🤖') || /bot/i.test(nameTxt) || /^bot/i.test(seatKey);
        if (isBot) botMeta.push({ seatKey, nameTxt });
      });
      botMeta.sort((a, b) => a.seatKey.localeCompare(b.seatKey) || a.nameTxt.localeCompare(b.nameTxt));
      const roomOrder = botOrderForSeed(hashStr('hs-room-bots:' + code));
      const botUsed = new Set();
      botMeta.forEach((bm) => {
        const start = hashStr(code + '|' + bm.seatKey) % roomOrder.length;
        let pick = null;
        for (let step = 0; step < roomOrder.length; step++) {
          const cand = roomOrder[(start + step) % roomOrder.length];
          if (!botUsed.has(cand.id)) { pick = cand; break; }
        }
        if (pick) { botUsed.add(pick.id); onlineBotMap[bm.seatKey] = pick; }
      });
    }
    const botOrder = code ? [] : botPortraitOrder(otherSeats.map((s, i) => s.getAttribute('data-seat') || ('seat-' + i)));

    otherSeats.forEach((seat, idx) => {
      const av = seat.querySelector('.avatar');
      if (!av) return;
      const seatKey = seat.getAttribute('data-seat') || ('seat-' + idx);
      const nameEl = seat.querySelector('.oname, .name');
      const nameTxt = (nameEl && nameEl.textContent ? nameEl.textContent.trim() : '') || ('seat-' + idx);
      const isBot = (av.textContent || '').includes('🤖') || /bot/i.test(nameTxt) || /^bot/i.test(seatKey);

      let chosen = null;
      // COD-430: a synced remote character from a human opponent always wins over the local hash stand-in
      if (!isBot) {
        const synced = remotePortraitId(remoteCharForSeat(seat, nameTxt));
        if (synced && ROSTER_MAP[synced]) chosen = ROSTER_MAP[synced];
      }
      if (!chosen && isBot) {
        chosen = (code && onlineBotMap[seatKey]) || botOrder.find((c) => !used.has(c.id)) || null;
      }
      if (!chosen) {
        const startIdx = hashStr(seatKey + '|' + nameTxt) % pool.length;
        // Prefer wild roster or classic mix deterministically without duplicating on the same table
        for (let step = 0; step < pool.length; step++) {
          const cand = pool[(startIdx + step) % pool.length];
          if (!used.has(cand.id)) {
            chosen = cand;
            break;
          }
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
            '<p>Pick your pop-out table portrait — classic archetypes, wild characters &amp; custom 3D characters.</p>' +
          '</div>' +
          '<button type="button" class="hs-char-close" aria-label="Close">✕</button>' +
        '</div>' +
        '<div class="hs-char-tabs">' +
          '<button type="button" class="hs-char-tab active" data-tab="all">All Characters (' + ROSTER.length + ')</button>' +
          '<button type="button" class="hs-char-tab" data-tab="archetype">Classic Archetypes (' + ROSTER.filter(function (c) { return c.group === 'archetype'; }).length + ')</button>' +
          '<button type="button" class="hs-char-tab" data-tab="wild">Wild Roster (' + ROSTER.filter(function (c) { return c.group === 'wild'; }).length + ')</button>' +
          '<button type="button" class="hs-char-tab" data-tab="custom">Custom 3D Characters (' + ROSTER.filter(function (c) { return c.group === 'custom'; }).length + ')</button>' +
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

  // COD-403: follow the visual viewport (mobile browser bars showing/hiding, pinch) so the shell matches what is visible
  function syncVisualViewport() {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!vv) return;
    root.style.setProperty('--hs-vv-h', Math.round(vv.height) + 'px');
    root.style.setProperty('--hs-vv-top', Math.round(vv.offsetTop) + 'px');
    if (window.scrollY) window.scrollTo(0, 0);
  }
  function init() {
    syncVisualViewport();
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', syncVisualViewport); window.visualViewport.addEventListener('scroll', syncVisualViewport); }
    window.addEventListener('resize', syncVisualViewport);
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
    portraitTo3D,
    threeDToPortrait,
    getSelected,
    setSelected,
    openPicker,
    closePicker,
    refresh: applyAll,
    remoteChars: REMOTE,
    broadcastChar,
    roomCode
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  startNet();
})();
