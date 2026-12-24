/* Heapstorm: No Quarter — 3D first-person table bridge (modular, no bundle edits).
   Adds a 2D/3D toggle, mounts the Three.js seated-at-the-table view over the 2D arena,
   mirrors the live 2D table (read from the DOM) into 3D, forwards 3D card/draw taps to the
   real 2D controls, and adds a "Characters" tab to the Store. Leaves portraits.js alone. */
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
  // 3D roster matched to the 2D pop-out portraits (Quaternius CC0 models). price 0 = free to equip for everyone.
  const PORTRAIT_CHARS = [
    { id: 'knight',       name: 'Knight',        price: 0, thumb: '../portraits/knight.webp',       desc: 'Golden-armoured knight.', accent: '#d4af37' },
    { id: 'pirate',       name: 'Pirate',        price: 0, thumb: '../portraits/pirate.webp',       desc: 'Tricorn swashbuckler.', accent: '#d94b4b' },
    { id: 'samurai',      name: 'Samurai',       price: 0, thumb: '../portraits/samurai.webp',      desc: 'Kimono warrior.', accent: '#c93b44' },
    { id: 'farmer',       name: 'Farmer',        price: 0, thumb: '../portraits/farmer.webp',       desc: 'Straw-hat farmhand.', accent: '#e39a2b' },
    { id: 'viking',       name: 'Viking',        price: 0, thumb: '../portraits/viking.webp',       desc: 'Horned-helm raider.', accent: '#d97236' },
    { id: 'cowboy',       name: 'Cowboy',        price: 0, thumb: '../portraits/cowboy.webp',       desc: 'Hat, bandana and vest.', accent: '#b5763a' },
    { id: 'ninja',        name: 'Ninja',         price: 0, thumb: '../portraits/ninja.webp',        desc: 'Shadow shinobi.', accent: '#3c4666' },
    { id: 'chef',         name: 'Chef',          price: 0, thumb: '../portraits/chef.webp',         desc: 'Tall chef hat.', accent: '#e8e2d0' },
    { id: 'witch',        name: 'Witch',         price: 0, thumb: '../portraits/witch.webp',        desc: 'Pointed hat spellcaster.', accent: '#7b4fd6' },
    { id: 'detective',    name: 'Detective',     price: 0, thumb: '../portraits/detective.webp',    desc: 'Suited sleuth.', accent: '#a8895a' },
    { id: 'madscientist', name: 'Mad Scientist', price: 0, thumb: '../portraits/madscientist.webp', desc: 'Lab-coated scientist.', accent: '#5fd36b' },
    { id: 'cow',          name: 'Barnyard Cow',  price: 0, thumb: '../portraits/cow.webp',          desc: 'Upright cow.', accent: '#9c6b4e' },
    { id: 'shiba',        name: 'Shiba Dog',     price: 0, thumb: '../portraits/shiba.webp',        desc: 'Upright pup.', accent: '#e0a04a' },
    { id: 'goblin',       name: 'Grumpy Goblin', price: 0, thumb: '../portraits/goblin.webp',       desc: 'Pointy-eared goblin.', accent: '#6f9a3a' },
    { id: 'skeleton',     name: 'Skeleton',      price: 0, thumb: '../portraits/skeleton.webp',     desc: 'Shambling bones.', accent: '#cfd6e0' },
    { id: 'elf',          name: 'Elf',           price: 0, thumb: 'models3d/thumb_elf.webp',         desc: 'Pointy-eared elf in green.', accent: '#3f8f5a' },
    { id: 'casual',       name: 'Casual Guy',    price: 0, thumb: 'models3d/thumb_casual.webp',      desc: 'Everyday card-night regular.', accent: '#4f86f7' },
    // [BOT-DECIDED] Split mismatched stand-ins into their own characters. Q: should Shiba Dog / Skeleton lose their 3D stand-in? Options: (a) keep the stand-in until a matching 3D model exists, (b) remove it. Chose (a): Shiba Dog and Skeleton keep their 2D portrait + name unchanged; the pug and zombie ALSO appear as their own 'Suited Pug' and 'Zombie' entries with rendered portraits.
    { id: 'suited-pug',   name: 'Suited Pug',    price: 0, thumb: 'models3d/portrait_suited_pug.webp', desc: 'Pug in a black suit and tie.', accent: '#3a3a44' },
    { id: 'zombie',       name: 'Zombie',        price: 0, thumb: 'models3d/portrait_zombie.webp',    desc: 'Green shambling zombie with an exposed brain.', accent: '#6f9a3a' },
    // Gary's custom Meshy 3D characters (own rendered portraits)
    { id: 'meshy-adventurer-model-t-pose', name: "Adventurer", price: 0, thumb: 'models3d/portrait_meshy_adventurer_model_t_pose.webp', desc: "Custom character: Adventurer.", accent: '#7c5cff' },
    { id: 'meshy-asylum-patient', name: "Asylum Patient", price: 0, thumb: 'models3d/portrait_meshy_asylum_patient.webp', desc: "Custom character: Asylum Patient.", accent: '#7c5cff' },
    { id: 'meshy-azure-whiskers-in-a-white-dress', name: "Azure Whiskers", price: 0, thumb: 'models3d/portrait_meshy_azure_whiskers_in_a_white_dress.webp', desc: "Custom character: Azure Whiskers.", accent: '#7c5cff' },
    { id: 'meshy-burlap-forest-sprite', name: "Burlap Forest Sprite", price: 0, thumb: 'models3d/portrait_meshy_burlap_forest_sprite.webp', desc: "Custom character: Burlap Forest Sprite.", accent: '#7c5cff' },
    { id: 'meshy-candy-golem', name: "Candy Golem", price: 0, thumb: 'models3d/portrait_meshy_candy_golem.webp', desc: "Custom character: Candy Golem.", accent: '#7c5cff' },
    { id: 'meshy-cartoon-fox', name: "Cartoon Fox", price: 0, thumb: 'models3d/portrait_meshy_cartoon_fox.webp', desc: "Custom character: Cartoon Fox.", accent: '#7c5cff' },
    { id: 'meshy-chronos-minecraft-boss', name: "Chronos Construct", price: 0, thumb: 'models3d/portrait_meshy_chronos_minecraft_boss.webp', desc: "Custom character: Chronos Construct.", accent: '#7c5cff' },
    { id: 'meshy-clover-the-cow-panda', name: "Clover the Cow Panda", price: 0, thumb: 'models3d/portrait_meshy_clover_the_cow_panda.webp', desc: "Custom character: Clover the Cow Panda.", accent: '#7c5cff' },
    { id: 'meshy-crimson-aristocrat', name: "Crimson Aristocrat", price: 0, thumb: 'models3d/portrait_meshy_crimson_aristocrat.webp', desc: "Custom character: Crimson Aristocrat.", accent: '#7c5cff' },
    { id: 'meshy-crimson-autumn-archer', name: "Crimson Autumn Archer", price: 0, thumb: 'models3d/portrait_meshy_crimson_autumn_archer.webp', desc: "Custom character: Crimson Autumn Archer.", accent: '#7c5cff' },
    { id: 'meshy-crimson-rift-wraith', name: "Crimson Rift Wraith", price: 0, thumb: 'models3d/portrait_meshy_crimson_rift_wraith.webp', desc: "Custom character: Crimson Rift Wraith.", accent: '#7c5cff' },
    { id: 'meshy-crimson-shadow-rogue-armor', name: "Crimson Shadow Rogue", price: 0, thumb: 'models3d/portrait_meshy_crimson_shadow_rogue_armor.webp', desc: "Custom character: Crimson Shadow Rogue.", accent: '#7c5cff' },
    { id: 'meshy-crimson-eyed-cat-mystic', name: "Crimson-Eyed Cat Mystic", price: 0, thumb: 'models3d/portrait_meshy_crimson_eyed_cat_mystic.webp', desc: "Custom character: Crimson-Eyed Cat Mystic.", accent: '#7c5cff' },
    { id: 'meshy-crystal-hat-mage', name: "Crystal Hat Mage", price: 0, thumb: 'models3d/portrait_meshy_crystal_hat_mage.webp', desc: "Custom character: Crystal Hat Mage.", accent: '#7c5cff' },
    { id: 'meshy-crystalhorn-shaman', name: "Crystalhorn Shaman", price: 0, thumb: 'models3d/portrait_meshy_crystalhorn_shaman.webp', desc: "Custom character: Crystalhorn Shaman.", accent: '#7c5cff' },
    { id: 'meshy-dark-fantasy-ranger', name: "Dark Fantasy Ranger", price: 0, thumb: 'models3d/portrait_meshy_dark_fantasy_ranger.webp', desc: "Custom character: Dark Fantasy Ranger.", accent: '#7c5cff' },
    { id: 'meshy-ember-fox-rogue', name: "Ember Fox Rogue", price: 0, thumb: 'models3d/portrait_meshy_ember_fox_rogue.webp', desc: "Custom character: Ember Fox Rogue.", accent: '#7c5cff' },
    { id: 'meshy-ethereal-forest-fairy', name: "Ethereal Forest Fairy", price: 0, thumb: 'models3d/portrait_meshy_ethereal_forest_fairy.webp', desc: "Custom character: Ethereal Forest Fairy.", accent: '#7c5cff' },
    { id: 'meshy-the-faceless-harvest', name: "Faceless Harvest", price: 0, thumb: 'models3d/portrait_meshy_the_faceless_harvest.webp', desc: "Custom character: Faceless Harvest.", accent: '#7c5cff' },
    { id: 'meshy-frostbite-jack', name: "Frostbite Jack", price: 0, thumb: 'models3d/portrait_meshy_frostbite_jack.webp', desc: "Custom character: Frostbite Jack.", accent: '#7c5cff' },
    { id: 'meshy-frosthorn-horror', name: "Frosthorn Horror", price: 0, thumb: 'models3d/portrait_meshy_frosthorn_horror.webp', desc: "Custom character: Frosthorn Horror.", accent: '#7c5cff' },
    { id: 'meshy-ghostfigure-8k', name: "Ghost Figure", price: 0, thumb: 'models3d/portrait_meshy_ghostfigure_8k.webp', desc: "Custom character: Ghost Figure.", accent: '#7c5cff' },
    { id: 'meshy-gingerbread-bot', name: "Gingerbread Bot", price: 0, thumb: 'models3d/portrait_meshy_gingerbread_bot.webp', desc: "Custom character: Gingerbread Bot.", accent: '#7c5cff' },
    { id: 'meshy-goblin-shadowblade', name: "Goblin Shadowblade", price: 0, thumb: 'models3d/portrait_meshy_goblin_shadowblade.webp', desc: "Custom character: Goblin Shadowblade.", accent: '#7c5cff' },
    { id: 'meshy-grinning-nightwalker', name: "Grinning Nightwalker", price: 0, thumb: 'models3d/portrait_meshy_grinning_nightwalker.webp', desc: "Custom character: Grinning Nightwalker.", accent: '#7c5cff' },
    { id: 'meshy-haloed-sentinel', name: "Haloed Sentinel", price: 0, thumb: 'models3d/portrait_meshy_haloed_sentinel.webp', desc: "Custom character: Haloed Sentinel.", accent: '#7c5cff' },
    { id: 'meshy-heart-reaper', name: "Heart Reaper", price: 0, thumb: 'models3d/portrait_meshy_heart_reaper.webp', desc: "Custom character: Heart Reaper.", accent: '#7c5cff' },
    { id: 'meshy-hooded-feline-rogue', name: "Hooded Feline Rogue", price: 0, thumb: 'models3d/portrait_meshy_hooded_feline_rogue.webp', desc: "Custom character: Hooded Feline Rogue.", accent: '#7c5cff' },
    { id: 'meshy-hooded-frog-ranger', name: "Hooded Frog Ranger", price: 0, thumb: 'models3d/portrait_meshy_hooded_frog_ranger.webp', desc: "Custom character: Hooded Frog Ranger.", accent: '#7c5cff' },
    { id: 'meshy-hooded-hazard-operative', name: "Hooded Hazard Operative", price: 0, thumb: 'models3d/portrait_meshy_hooded_hazard_operative.webp', desc: "Custom character: Hooded Hazard Operative.", accent: '#7c5cff' },
    { id: 'meshy-rpg-rogue', name: "Hooded Rogue", price: 0, thumb: 'models3d/portrait_meshy_rpg_rogue.webp', desc: "Custom character: Hooded Rogue.", accent: '#7c5cff' },
    { id: 'meshy-kemonoprotogenmodel', name: "Kemono Protogen", price: 0, thumb: 'models3d/portrait_meshy_kemonoprotogenmodel.webp', desc: "Custom character: Kemono Protogen.", accent: '#7c5cff' },
    { id: 'meshy-lavender-ribbon-seraph', name: "Lavender Ribbon Seraph", price: 0, thumb: 'models3d/portrait_meshy_lavender_ribbon_seraph.webp', desc: "Custom character: Lavender Ribbon Seraph.", accent: '#7c5cff' },
    { id: 'meshy-midnight-corsair', name: "Midnight Corsair", price: 0, thumb: 'models3d/portrait_meshy_midnight_corsair.webp', desc: "Custom character: Midnight Corsair.", accent: '#7c5cff' },
    { id: 'meshy-monster', name: "Monster", price: 0, thumb: 'models3d/portrait_meshy_monster.webp', desc: "Custom character: Monster.", accent: '#7c5cff' },
    { id: 'meshy-mythical-wander', name: "Mythical Wanderer", price: 0, thumb: 'models3d/portrait_meshy_mythical_wander.webp', desc: "Custom character: Mythical Wanderer.", accent: '#7c5cff' },
    { id: 'meshy-patchwork-bunny', name: "Patchwork Bunny", price: 0, thumb: 'models3d/portrait_meshy_patchwork_bunny.webp', desc: "Custom character: Patchwork Bunny.", accent: '#7c5cff' },
    { id: 'meshy-pixel-bunny-mecha', name: "Pixel Bunny Mecha", price: 0, thumb: 'models3d/portrait_meshy_pixel_bunny_mecha.webp', desc: "Custom character: Pixel Bunny Mecha.", accent: '#7c5cff' },
    { id: 'meshy-prismatic-slime-wraith', name: "Prismatic Slime Wraith", price: 0, thumb: 'models3d/portrait_meshy_prismatic_slime_wraith.webp', desc: "Custom character: Prismatic Slime Wraith.", accent: '#7c5cff' },
    { id: 'meshy-radiant-resolve', name: "Radiant Resolve", price: 0, thumb: 'models3d/portrait_meshy_radiant_resolve.webp', desc: "Custom character: Radiant Resolve.", accent: '#7c5cff' },
    { id: 'meshy-the-ragged-colossus', name: "Ragged Colossus", price: 0, thumb: 'models3d/portrait_meshy_the_ragged_colossus.webp', desc: "Custom character: Ragged Colossus.", accent: '#7c5cff' },
    { id: 'meshy-rustcap-wanderer', name: "Rustcap Wanderer", price: 0, thumb: 'models3d/portrait_meshy_rustcap_wanderer.webp', desc: "Custom character: Rustcap Wanderer.", accent: '#7c5cff' },
    { id: 'meshy-scarab-wraith', name: "Scarab Wraith", price: 0, thumb: 'models3d/portrait_meshy_scarab_wraith.webp', desc: "Custom character: Scarab Wraith.", accent: '#7c5cff' },
    { id: 'meshy-shadow-wolf-adventurer', name: "Shadow Wolf Adventurer", price: 0, thumb: 'models3d/portrait_meshy_shadow_wolf_adventurer.webp', desc: "Custom character: Shadow Wolf Adventurer.", accent: '#7c5cff' },
    { id: 'meshy-sporeveil-enchanter', name: "Sporeveil Enchanter", price: 0, thumb: 'models3d/portrait_meshy_sporeveil_enchanter.webp', desc: "Custom character: Sporeveil Enchanter.", accent: '#7c5cff' },
    { id: 'meshy-wraith-of-the-tattered-veil', name: "Tattered Veil Wraith", price: 0, thumb: 'models3d/portrait_meshy_wraith_of_the_tattered_veil.webp', desc: "Custom character: Tattered Veil Wraith.", accent: '#7c5cff' },
    { id: 'meshy-the-watcher', name: "The Watcher", price: 0, thumb: 'models3d/portrait_meshy_the_watcher.webp', desc: "Custom character: The Watcher.", accent: '#7c5cff' },
    { id: 'meshy-veiled-sentinel', name: "Veiled Sentinel", price: 0, thumb: 'models3d/portrait_meshy_veiled_sentinel.webp', desc: "Custom character: Veiled Sentinel.", accent: '#7c5cff' },
    { id: 'meshy-violet-wraith', name: "Violet Wraith", price: 0, thumb: 'models3d/portrait_meshy_violet_wraith.webp', desc: "Custom character: Violet Wraith.", accent: '#7c5cff' },
    { id: 'meshy-whiskerwarden', name: "Whiskerwarden", price: 0, thumb: 'models3d/portrait_meshy_whiskerwarden.webp', desc: "Custom character: Whiskerwarden.", accent: '#7c5cff' },
    { id: 'meshy-white-eclipse', name: "White Eclipse", price: 0, thumb: 'models3d/portrait_meshy_white_eclipse.webp', desc: "Custom character: White Eclipse.", accent: '#7c5cff' },
    { id: 'meshy-a-lean-white-furred-predator-with', name: "White-Furred Predator", price: 0, thumb: 'models3d/portrait_meshy_a_lean_white_furred_predator_with.webp', desc: "Custom character: White-Furred Predator.", accent: '#7c5cff' },
  ];
  CHARACTERS.push(...PORTRAIT_CHARS);
  const BOT_CHARS = ['chibi-rogue', 'chibi-wizard', 'chibi-monk', 'chibi-ranger', 'chibi-cleric', ...PORTRAIT_CHARS.map(c => c.id)];

  // ---------- storage ----------
  const readJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : d; } catch { return d; } };
  const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  function charState() {
    const s = readJSON(CHAR_KEY, {});
    const owned = new Set([DEFAULT_CHAR, ...PORTRAIT_CHARS.filter(c => c.price === 0).map(c => c.id), ...(Array.isArray(s.owned) ? s.owned : [])]);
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
  // match the 3D model to the opponent's 2D pop-out portrait when it has one
  const portraitOf = seatEl => { const img = seatEl.querySelector('.avatar img.hs-portrait-img, img.hs-portrait-img'); return img && img.dataset.charId ? img.dataset.charId : null; };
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
  let view = null, viewLoading = null, viewGen = 0, host = null, toggle = null, failed = false;
  const emoteSeen = new Map(); // seatId -> {sig, at}

  function prof0Wedge() { const pk = readJSON('hs_skins_pack_v1', {}); return pk.wedge || readJSON(PROFILE_KEY, {}).wedgeId || 'slate'; }

  // ---------- COD-398: emotes in 3D (bots occasionally emote; test hook) ----------
  const BOT_EMOJIS = ['😂', '😱', '🔥', '💀', '😈', '👑', '😭', '👏'];
  const BOT_QUIPS = ['NO WAY', 'RIP', 'PAYBACK', 'TOO EASY'];
  const synthEmotes = []; // {seatId, kind, value, at}
  let nextBotEmoteAt = 0;
  function pushEmote(seatId, kind, value) {
    synthEmotes.push({ seatId, kind: kind || 'emoji', value: value || '😂', at: Date.now() });
    if (synthEmotes.length > 20) synthEmotes.splice(0, synthEmotes.length - 20);
    lastSig = ''; sync();
  }
  function botEmotes(st) {
    const now = Date.now();
    for (let i = synthEmotes.length - 1; i >= 0; i--) if (now - synthEmotes[i].at > 3600) synthEmotes.splice(i, 1);
    const bots = st.players.filter(p => p.bot && !p.out);
    if (bots.length) {
      if (!nextBotEmoteAt) nextBotEmoteAt = now + 3500;
      if (now >= nextBotEmoteAt) {
        nextBotEmoteAt = now + 7000 + Math.random() * 6000;
        const b = bots[Math.floor(Math.random() * bots.length)];
        const quip = Math.random() < 0.25;
        synthEmotes.push({ seatId: b.id, kind: quip ? 'quip' : 'emoji', value: quip ? BOT_QUIPS[Math.floor(Math.random() * BOT_QUIPS.length)] : BOT_EMOJIS[Math.floor(Math.random() * BOT_EMOJIS.length)], at: now });
      }
    }
    return synthEmotes;
  }

  function gameRoot() { return document.querySelector('.app.game'); }
  function isTableScreen() { const g = gameRoot(); return !!(g && (g.classList.contains('table-screen') || !g.querySelector('.hand'))); }

  function readState() {
    const g = gameRoot(); if (!g) return null;
    const me = g.querySelector('.me-seat');
    const youId = (me && me.getAttribute('data-seat')) || 'me';
    const cs = charState();
    const players = [];
    // COD-398: personal background slices (2D wedge renderer rotates the seat list so the local player is first)
    const wedgeIds = [...document.querySelectorAll('svg.table-wedges > g.wedge-slice')].map(gg => { const m = /(?:^|\s)wedge-([a-z0-9-]+?)(?=\s|$)/.exec((gg.getAttribute('class') || '').replace(/wedge-slice/, '')); return m ? m[1] : null; });
    players.push({ id: youId, wedgeId: wedgeIds[0] || prof0Wedge(), name: (me && me.querySelector('.oname') && me.querySelector('.oname').textContent.replace(/\s*⛈\s*$/, '')) || 'You', handCount: g.querySelectorAll('.hand .hcard').length, isTurn: !!(me && me.classList.contains('turn')), characterId: modelKey(cs.equipped) });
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
      players.push({ wedgeId: wedgeIds[i + 1] || null, id, name: nm ? nm.textContent.replace(/\s*⛈\s*$/, '') : 'Player ' + (i + 1), handCount: m ? +m[0] : 0, isTurn: s.classList.contains('turn'), out: s.classList.contains('out'), bot: !!(s.querySelector('.avatar span') && /🤖/.test(s.querySelector('.avatar span').textContent)), characterId: portraitOf(s) || modelKey(BOT_CHARS[hashStr(id) % BOT_CHARS.length]), calledLast: !!(nm && /⛈/.test(nm.textContent)) });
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
      theme: packWedge() || prof.wedgeId || 'slate', youId, players, hand, top, trail, drawCount: dm ? +dm[1] : 0, activeColor: LABEL_COLOR[activeName] || null,
      pendingDraw: pending ? 1 : 0, canDraw: !!g.querySelector('.pile.deck3d.can'), direction: g.querySelector('.dir-ring.ccw') ? -1 : 1, emotes: emotes.concat(synthEmotes),
    };
  }

  // COD-399: Skins Pack personal slices (pink/charcoal animal variants) live in their own slot hs_skins_pack_v1.wedge
  function packWedge() { const p = readJSON('hs_skins_pack_v1', null); return p && typeof p.wedge === 'string' && /^animal-[a-z]+-(pink|charcoal)$/.test(p.wedge) ? p.wedge : null; }

  // ---------- host overlay ----------
  function layoutHost() {
    if (!host) return;
    const hud = document.querySelector('.app.game .hud');
    const top = hud ? Math.max(0, Math.round(hud.getBoundingClientRect().bottom + 2)) : 0;
    host.style.top = top + 'px';
  }
  // Tell the table where the page's own controls are, so the fanned hand never sits under them.
  function layoutControls() {
    const root = document.documentElement;
    if (!host || !root.classList.contains('hs3d-on')) return;
    const h = host.getBoundingClientRect(); if (!h.height) return;
    root.classList.toggle('hs3d-tall', h.width / h.height < 0.9);   // same limit as the upright camera in heapstorm-3d.js
    if (!view || !view.setControls) return;
    view.setControls(boxes('.app.game .quickacts > *, .hs3d-mycount, .hs3d-toggle').filter(r => r.top > h.top + h.height / 2));
  }

  // ---------- room for pop-ups and card effects, in both views ----------
  // The Roulette reveal, the emote picker and the effect texts are placed in space that is really free: measured off the hand, the
  // name tags and the buttons. Effects are drawn behind tags, prompts and hand instead of over them.
  const boxes = (q, root) => [...(root || document).querySelectorAll(q)].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
  const box = (left, top, right, bottom) => ({ left, top, right, bottom });
  const touch = (a, b, g) => a.left < b.right + g && b.left < a.right + g && a.top < b.bottom + g && b.top < a.bottom + g;
  const mid = (lo, v, hi) => Math.max(lo, Math.min(hi, v));
  const PROMPTS = '.swap-pick-prompt, .app.game > .roulette-pop, .app.game .endpanel, .app.game > .modal > .panel, .your-turn-pop, #hs-catch-pill.show, .roulette-strip, .emote-panel, .take-btn, button.catch:not(.ho-catch)';
  function readRoom() {
    const g = gameRoot(); if (!g || g.classList.contains('hand-only')) return null;
    const three = document.documentElement.classList.contains('hs3d-on'), hud = g.querySelector('.hud');
    const o = { three, g, top: hud ? hud.getBoundingClientRect().bottom : 0, hand: null, tags: [], seats: [] };
    if (three) {
      const a = view && view.freeArea && view.freeArea(), h = host && host.getBoundingClientRect(); if (!a || !h) return null;
      if (a.hand) o.hand = box(a.hand.left + h.left, a.hand.top + h.top, a.hand.right + h.left, innerHeight);
      o.tags = o.seats = boxes('.hs3d-badge', host);
    } else {
      const h = g.querySelector('.bottomseat .hand'), r = h && h.getBoundingClientRect();
      if (r && r.height) o.hand = box(r.left, r.top, r.right, innerHeight);
      o.tags = boxes('.seat.opp .nameplate', g); o.seats = boxes('.seat.opp', g);
    }
    o.controls = boxes('.app.game .quickacts > *, .hs3d-mycount, #hs-my-count.show, .hs3d-toggle, .app.game .me-seat').filter(r => !three || r.top > o.top);
    return o;
  }
  // all largest empty boxes between the obstacles
  function freeBoxes(room, obstacles, gap) {
    const css = getComputedStyle(room.g), L = Math.max(8, parseFloat(css.paddingLeft) || 0), E = Math.max(8, parseFloat(css.paddingRight) || 0);   // the padding holds the phone's safe area
    const obs = obstacles.filter(Boolean).map(r => box(r.left - gap, r.top - gap, r.right + gap, r.bottom + gap));
    const xs = [L, ...obs.map(r => r.right)].filter(x => x >= L), xe = [innerWidth - E, ...obs.map(r => r.left)].filter(x => x <= innerWidth - E), out = [];
    const floor = innerHeight - Math.max(6, parseFloat(css.paddingBottom) || 0);
    for (const l of new Set(xs)) for (const r of new Set(xe)) {
      if (r - l < 60) continue;
      let y = room.top + 4;
      for (const b of obs.filter(b => b.left < r - 0.5 && b.right > l + 0.5).sort((a, b) => a.top - b.top)) { if (b.top - y > 24) out.push(box(l, y, r, b.top)); y = Math.max(y, b.bottom); }
      if (floor - y > 24) out.push(box(l, y, r, floor));
    }
    return out;
  }
  // where a w x h panel sits in a free box, as near as possible to the point (x, y); null when it does not fit
  function seatIn(b, w, h, x, y) {
    if (b.right - b.left < w - 0.5 || b.bottom - b.top < h - 0.5) return null;
    const cx = mid(b.left + w / 2, x, b.right - w / 2), cy = mid(b.top + h / 2, y, b.bottom - h / 2);
    return { left: cx - w / 2, top: cy - h / 2, right: cx + w / 2, bottom: cy + h / 2, far: Math.hypot(cx - x, cy - y), room: b };
  }
  const nearest = list => list.filter(Boolean).sort((a, b) => a.far - b.far)[0] || null;
  function tableMid(room) {
    if (room.three) { const b = Math.max(room.top, ...room.tags.map(r => r.bottom)); return { x: innerWidth / 2, y: (b + (room.hand ? room.hand.top : innerHeight)) / 2 }; }
    const f = boxes('.table.felt', room.g)[0]; return f ? { x: (f.left + f.right) / 2, y: (f.top + f.bottom) / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
  }

  // Roulette reveal: largest cards that fit. The heading goes above the cards, or beside them where that makes the cards larger (low screens).
  // [BOT-DECIDED] What may a reveal cover? Options: nothing, seats, hand. Never the hand or the buttons. In the table view never a name tag. In the 2D
  // view the seats fill the sides, so when the free space would give cards under 32 px it may cover seat pictures, and names only as the last step.
  // [BOT-DECIDED] Larger cards on a 320 px high phone? Options: smaller hand, cover tags, or heading beside the cards. Chose the heading at the side, where
  // the words "is flipping for" are left out on the lowest screens (name, colour, counter and result stay); the button keeps its 44 px.
  const SIDE = 124, GAP = 6;
  function fitReveal(b, total, hd, pad) {
    const inner = Math.min(680, b.right - b.left) - pad.x - 8, tall = b.bottom - b.top - pad.y; let best = null;
    for (const side of [false, true]) {
      const lines = hd.title > inner ? 2 : 1;
      const headH = side ? 0 : (hd.title + hd.meta + 10 <= inner ? Math.max(hd.th, hd.mh) : hd.th * lines + hd.mh + 10) + pad.gap;
      if (side ? tall < hd.side : hd.meta > inner) continue;
      const rw = inner - (side ? SIDE + 12 : 0), rh = tall - headH - 11; if (rw < 24 || rh < 36) continue;
      let w = 68, rows; const need = () => (rows = Math.ceil(total / Math.max(1, Math.floor((rw + GAP) / (w + GAP))))) * (w * 1.5 + GAP) - GAP;
      while (w > 22 && need() > rh) w--;
      const fits = need() <= rh; if (!fits) { w = mid(24, Math.floor((rh - GAP) / 3), 30); need(); }   // too many: the list scrolls, with at least the newest one or two rows in view
      const seen = fits ? 0 : Math.floor((rw + GAP) / (w + GAP)) * Math.max(1, Math.floor((rh + GAP) / (w * 1.5 + GAP)));
      const h = Math.min(rh, need()) + 11;
      // no wider than its contents, in steps of 40 px so that it does not twitch when the heading changes
      const cards = Math.min(total, Math.floor((rw + GAP) / (w + GAP))) * (w + GAP), line = hd.title + hd.meta + 30, text = side ? cards + SIDE + 12 : Math.max(cards, line <= inner ? line : 0);
      const width = Math.min(680, b.right - b.left, Math.max(280, Math.ceil((text + pad.x + 14) / 40) * 40));
      if (!best || (fits - best.fits || seen - best.seen || w - best.w - 1) > 0) best = { w, side, width, tall: tall >= 108, fits, seen, height: Math.min(b.bottom - b.top, Math.max(h + headH, side ? (tall >= 108 ? 108 : hd.side) : 0) + pad.y) };
    }
    return best;
  }
  function layoutReveal(room) {
    const ov = room.g.querySelector(':scope > .roulette-overlay'); if (!ov) return;
    const strip = ov.querySelector('.roulette-strip'), head = ov.querySelector('.roulette-head'), title = ov.querySelector('.roulette-title'), meta = ov.querySelector('.roulette-meta'), cards = ov.querySelector('.roulette-cards');
    if (!strip || !head || !title || !meta || !cards) return;
    // the total is known from the start ("3 / 12"), so the size does not change while cards are flipped
    const total = Math.max(1, +((ov.querySelector('.roulette-count') || {}).textContent || '').split('/')[1] || cards.childElementCount);
    const sig = [total, innerWidth, innerHeight, room.three, title.textContent.length].join(), fixed = [room.hand, ...room.controls], old = ov.hsPlace;
    const inWay = l => [...fixed, ...l].filter(Boolean);
    if (!old || old.sig !== sig || inWay(old.level === 0 ? room.seats : old.level === 1 ? room.tags : []).some(r => touch(r, old.at, 0))) {
      ov.classList.remove('hs-side'); ov.classList.add('hs-measure');
      const cs = getComputedStyle(strip), px = v => parseFloat(v) || 0, badge = meta.querySelector('.roulette-badge') ? 0 : 56;   // room for the HIT or KO sign that comes last
      const pad = { x: px(cs.paddingLeft) + px(cs.paddingRight) + 2, y: px(cs.paddingTop) + px(cs.paddingBottom) + 2, gap: px(cs.rowGap) };
      const hd = { title: title.offsetWidth, th: title.offsetHeight, meta: meta.offsetWidth + badge, mh: meta.offsetHeight, side: 86 };
      ov.classList.remove('hs-measure');
      const c = tableMid(room); let best = null;
      for (const [level, obs] of (room.three ? [[0, room.seats]] : [[0, room.seats], [1, room.tags], [2, []]])) {
        let top = null;
        for (const b of freeBoxes(room, inWay(obs), 6)) {
          const f = fitReveal(b, total, hd, pad); if (!f) continue;
          const at = seatIn(b, f.width, f.height, c.x, c.y); if (!at) continue;
          const size = (b.right - b.left) * (b.bottom - b.top), more = top && (f.fits - top.fits || f.seen - top.seen || f.w - top.w || (f.fits ? top.at.far - at.far : size - top.size));
          if (!top || more > 0) top = { ...f, at, level, size };
        }
        if (top && (!best || top.fits > best.fits || top.fits === best.fits && top.w > best.w + 5)) best = top;
        if (best && best.fits && best.w >= 32) break;
      }
      if (!best) { const at = box(8, room.top + 4, innerWidth - 8, Math.max(room.top + 120, (room.hand ? room.hand.top : innerHeight) - 6)); best = { w: 24, side: false, fits: false, at, level: 2 }; }
      ov.hsPlace = { ...best, sig }; cards.dataset.n = '';   // scroll to the newest card again
      const a = best.at;
      Object.assign(ov.style, { top: Math.floor(a.top) + 'px', bottom: Math.floor(innerHeight - a.bottom) + 'px', left: Math.floor(a.left) + 'px', right: Math.floor(innerWidth - a.right) + 'px' });
      ov.style.setProperty('--hs3d-rc', best.w + 'px');
    }
    ov.classList.toggle('hs-side', !!ov.hsPlace.side); ov.classList.toggle('hs-tall', !!ov.hsPlace.tall);
    if (cards.dataset.n !== String(cards.childElementCount)) { cards.dataset.n = cards.childElementCount; cards.scrollTop = cards.scrollHeight; }
  }

  // Emote picker: the round one where it fits, else a small grid, else a flat bar, else (narrow phones) all buttons in three rows.
  // [BOT-DECIDED] Small screens: shrink the picker, scroll it, or change its shape? Changed the shape, so all emotes stay visible at 44 px or more.
  // It never covers the hand or the buttons; names (and in 2D the seat pictures) are only covered when no shape fits beside them.
  const PICKER = [['hs-ep-full', 0], ['hs-ep-grid', 330], ['hs-ep-grid', 300], ['hs-ep-bar', 440], ['hs-ep-bar', 374], ['hs-ep-flow', 288]];
  function layoutPicker(room) {
    const p = room.g.querySelector('.bottomseat .emote-panel'); if (!p) return;
    const btn = boxes('.quickacts .emote-open', room.g)[0]; if (!btn) return;
    const gif = !!p.querySelector('.gif-grid'), sig = [innerWidth, innerHeight, room.three, gif].join(), old = p.hsPlace, fixed = [room.hand, ...room.controls];
    if (old && old.sig === sig && !fixed.filter(Boolean).some(r => touch(r, old.at, 0))) return;   // stays put while it is open
    const shape = ([cls, w]) => { p.classList.remove('hs-ep-full', 'hs-ep-grid', 'hs-ep-bar', 'hs-ep-flow'); p.classList.add('hs-ep', cls); p.style.width = w ? w + 'px' : ''; p.style.height = ''; };
    const big = innerWidth >= 900 && innerHeight >= 600;   // the larger desktop picker
    const sizes = PICKER.map(v => gif && v[0] === 'hs-ep-flow' ? ['hs-ep-bar', v[1]] : big && v[0] === 'hs-ep-grid' ? [v[0], v[1] + 130] : v).filter(v => !gif || v[0] !== 'hs-ep-grid').map(v => { shape(v); return { v, w: p.offsetWidth, h: gif ? (v[0] === 'hs-ep-bar' ? 116 : 280) : p.offsetHeight, max: gif ? (v[0] === 'hs-ep-bar' ? 200 : 460) : 0 }; });
    const x = btn.right - 40, y = btn.top - 40; let best = null;
    for (const obs of [room.seats, room.tags]) {
      const free = freeBoxes(room, [...fixed, ...obs], 5);
      for (const s of sizes) { best = nearest(free.map(b => seatIn(b, s.w, s.h, x, y))); if (best) { best.s = s; break; } }
      if (best) break;
    }
    if (!best) {   // no place beside the names: the shape and spot that cover the least of them
      const hides = a => room.tags.reduce((n, r) => n + Math.max(0, Math.min(a.right, r.right) - Math.max(a.left, r.left)) * Math.max(0, Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top)), 0);
      for (const b of freeBoxes(room, fixed, 5)) for (const s of sizes) for (const px of [x, 0, innerWidth / 2, innerWidth]) for (const py of [y, 0, ...room.tags.map(r => r.bottom + 4 + s.h / 2)]) {
        const a = seatIn(b, s.w, s.h, px, py); if (!a) continue;
        a.s = s; a.room = gif ? box(a.left, a.top, a.right, a.bottom) : b; a.far = hides(a) * 10 + Math.hypot((a.left + a.right) / 2 - x, (a.top + a.bottom) / 2 - y); if (!best || a.far < best.far) best = a;
      }
    }
    if (!best) { const s = sizes[sizes.length - 1], t = room.top + 4; best = { left: Math.max(4, btn.right - s.w), top: t, right: btn.right, bottom: t + s.h, room: box(0, t, innerWidth, t + s.h), s }; }
    shape(best.s.v);
    let { top, bottom } = best;
    if (gif) { const h = Math.min(best.s.max, best.room.bottom - best.room.top); top = mid(best.room.top, bottom - h, best.room.bottom - h); bottom = top + h; p.style.height = Math.floor(h) + 'px'; }
    p.hsPlace = { sig, at: box(best.left, top, best.right, bottom) };
    Object.assign(p.style, { left: Math.round(best.left) + 'px', top: Math.round(top) + 'px', right: 'auto', bottom: 'auto' });
  }

  // Card effects (flying card, skip signs, storm, banners, KO and win texts): same effects, same length, but behind tags, prompts and hand.
  // [BOT-DECIDED] Shorten the effects, remove them on phones, or put them behind? Put behind: nothing is lost and nothing is covered, not even for a moment.
  // Only a card you play yourself is drawn over your hand, because it starts there (0.4 s).
  function layoutEffects(room) {
    const fx = room.g.querySelector(':scope > .fxlayer'), fly = document.querySelector('body > .fly-layer'), storm = document.getElementById('hs-storm-vfx'), cel = room.g.querySelector(':scope > .celebrate');
    const mini = storm && storm.querySelector('.hsv-mini'), stormOn = storm && (storm.classList.contains('on') || mini && mini.classList.contains('go')), pop = document.querySelector('.your-turn-pop');
    const live = [fx && fx.childElementCount ? fx : null, fly, stormOn ? storm : null, cel].filter(Boolean);
    for (const e of [fx, storm]) if (e && !live.includes(e) && e.hsMask) { e.hsMask = ''; e.style.clipPath = e.style.maskImage = e.style.webkitMaskImage = ''; }
    if (!live.length && !pop) return false;
    const c = tableMid(room), popBox = pop && pop.getBoundingClientRect();
    if (pop && !pop.hsPlaced) {   // "YOUR TURN": off the hand and the tags
      const at = nearest(freeBoxes(room, [room.hand, ...room.controls, ...room.tags], 4).map(b => seatIn(b, pop.offsetWidth, pop.offsetHeight, innerWidth / 2, popBox.top + popBox.height / 2)));
      if (at && at.far > 1) { pop.style.setProperty('left', (at.left + at.right) / 2 + 'px', 'important'); pop.style.setProperty('bottom', innerHeight - at.bottom + 'px', 'important'); }
      pop.hsPlaced = true;
    }
    if (!live.length) return true;
    const prompts = boxes(PROMPTS), solid = [...room.tags, ...room.controls, ...prompts];
    // texts have to be readable, so they move to a free place; scaled down when it is small
    const text = (e, x, y, scaled) => {
      if (e.hsPlaced && !(e.hsAt && prompts.some(q => touch(q, e.hsAt, 0)))) return;   // moves again only when a prompt or a reveal opens on top of it
      e.hsPlaced = true; e.hsAt = null;
      const w = e.offsetWidth, h = e.offsetHeight, free = freeBoxes(room, [room.hand, ...solid], 4); if (!w || !h) return;
      let k = 1, at = null; for (; k > 0.3 && !(at = nearest(free.map(b => seatIn(b, w * k, h * k, x, y)))); k -= scaled ? 0.05 : 1);
      if (!at) return;
      e.hsAt = at; e.style.left = (at.left + at.right) / 2 - (w - w * k) / 2 + 'px'; e.style.top = (at.top + at.bottom) / 2 - (h - h * k) / 2 + 'px'; e.style.scale = k < 1 ? String(k) : '';
    };
    if (fx) {
      if (room.three && view.seatPoints) {   // the page places skip signs by its own (hidden) 2D seats: move them to the character at the table
        const pts = view.seatPoints(), h = host.getBoundingClientRect(), flat = [...room.g.querySelectorAll('.seat.opp')].map(s => { const r = s.getBoundingClientRect(); return { id: s.getAttribute('data-seat'), x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        fx.querySelectorAll('.fx-skip').forEach(e => {
          if (!e.hsSeat) { const x = parseFloat(e.style.left), y = parseFloat(e.style.top); const s = flat.map(s => ({ ...s, far: Math.hypot(s.x - x, s.y - y) })).sort((a, b) => a.far - b.far)[0]; e.hsSeat = s && s.far < 60 ? s.id : '-'; }
          const q = pts[e.hsSeat]; if (q) { e.style.left = q.x + h.left + 'px'; e.style.top = q.y + h.top + 46 + 'px'; }
        });
      }
      fx.querySelectorAll('.fx-banner.big').forEach(e => text(e, parseFloat(e.style.left), room.three ? c.y : parseFloat(e.style.top)));
    }
    if (stormOn) {
      const b = storm.querySelector('.hsv-banner'), tag = mini && mini.querySelector('.hsv-mini-tag'), who = storm.getAttribute('data-who');
      const again = (e, on, key) => { if (e && on && e.hsKey !== key) { e.hsKey = key; e.hsPlaced = false; e.hsAt = null; e.style.left = e.style.top = e.style.scale = ''; } if (e && !on) e.hsKey = null; if (e && on) text(e, c.x, c.y, true); };
      again(b, storm.classList.contains('on'), who + innerWidth + 'x' + innerHeight); again(tag, mini && mini.classList.contains('go'), tag && tag.textContent + innerWidth);
    }
    if (cel && !cel.hsPlaced) {   // KO and win texts: centred in free space, smaller when there is little of it
      cel.hsPlaced = true; const big = [...cel.children].filter(e => !e.classList.contains('confetti')), size = big.map(e => parseFloat(getComputedStyle(e).fontSize));
      // no room on a low screen: over the open prompt then, but not over its buttons, the hand or a name that is still visible
      const names = room.tags.filter(r => !prompts.some(q => touch(q, r, 0)));
      let at = null;
      for (const over of [null, [...names, ...room.controls, ...boxes('.endbtns, .spp-btns, .wheel')]]) for (let k = 1, free = freeBoxes(room, [room.hand, ...(over || solid)], 4); k > 0.45 && !at; k -= 0.09) { cel.hsOver = over; big.forEach((e, i) => { e.style.width = 'max-content'; e.style.fontSize = size[i] * k + 'px'; }); at = nearest(free.map(b => seatIn(b, Math.max(...big.map(e => e.offsetWidth)), big.reduce((s, e) => s + e.offsetHeight, 0), c.x, c.y))); }
      if (at) Object.assign(cel.style, { boxSizing: 'border-box', padding: `${at.top}px ${innerWidth - at.right}px ${innerHeight - at.bottom}px ${at.left}px` });
      else big.forEach(e => { e.style.width = e.style.fontSize = ''; });
    }
    const W = innerWidth, H = innerHeight;
    // cut-outs may not overlap in an even-odd path: a box that touches an earlier one only adds the parts outside it
    const outline = list => {
      let d = ''; const done = [];
      for (const r of list) {
        let parts = [r];
        for (const m of done) parts = parts.flatMap(p => !touch(p, m, 0) ? [p] : [box(p.left, p.top, p.right, m.top), box(p.left, m.bottom, p.right, p.bottom), box(p.left, Math.max(p.top, m.top), m.left, Math.min(p.bottom, m.bottom)), box(m.right, Math.max(p.top, m.top), p.right, Math.min(p.bottom, m.bottom))].filter(q => q.right > q.left && q.bottom > q.top));
        for (const p of parts) {
          const k = parts[0] === r ? Math.min(10, (p.bottom - p.top) / 2) : 0, w = p.right - p.left - 2 * k, h = p.bottom - p.top - 2 * k, a = (x, y) => 'a' + k + ' ' + k + ' 0 0 1 ' + x + ' ' + y;
          d += 'M' + (p.left + k).toFixed(1) + ' ' + p.top.toFixed(1) + 'h' + w.toFixed(1) + a(k, k) + 'v' + h.toFixed(1) + a(-k, k) + 'h' + (-w).toFixed(1) + a(-k, -k) + 'v' + (-h).toFixed(1) + a(k, -k) + 'z';
        }
        done.push(r);
      }
      return 'path(evenodd, "M0 0H' + W + 'V' + H + 'H0z' + d + '")';
    };
    const clip = outline(solid);
    const y = room.hand ? Math.round(room.hand.top) : 0, fade = y ? `linear-gradient(180deg,#000 ${y - 14}px,transparent ${y + (room.three ? 4 : 14)}px)` : '';
    for (const e of live) {
      const mask = e === cel && cel.hsOver ? outline(cel.hsOver) : clip, f = e === fly ? '' : fade, key = mask + f;
      if (e.hsMask !== key) { e.hsMask = key; e.style.clipPath = mask; e.style.maskImage = e.style.webkitMaskImage = f; }
    }
    return true;
  }
  // tags and hand can still move while something is open: follow them every frame until it closes
  let popRaf = 0;
  function layoutPopups() {
    const room = readRoom(); if (!room) return;
    layoutReveal(room); layoutPicker(room); const fx = layoutEffects(room);
    if (!popRaf && (fx || room.g.querySelector(':scope > .roulette-overlay, .bottomseat > .emote-panel'))) popRaf = requestAnimationFrame(() => { popRaf = 0; layoutControls(); layoutPopups(); });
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
  // Zero 3D in 2D mode: fully tear down the Three.js view (WebGL context, GPU resources, listeners, DOM)
  function disposeView() {
    viewGen++;
    const v = view; view = null; viewLoading = null;
    if (v && v.dispose) { try { v.dispose(); } catch (e) { console.warn('[heapstorm-3d] dispose failed', e); } }
    document.querySelectorAll('.hs3d-canvas, .hs3d-overlay').forEach(el => el.remove());
    if (host) { host.remove(); host = null; }
  }
  async function ensureView() {
    if (view || failed) return view;
    if (!viewLoading) { const gen = viewGen; viewLoading = (async () => {
      try {
        const mod = await import(BASE + '3d/heapstorm-3d.js?v=20261224u1');
        if (gen !== viewGen || mode !== '3d') return null; // switched back to 2D while loading: never build 3D
        const h = ensureHost(); if (!h) return null;
        const created = mod.createHeapstorm3D({
          container: h, assetBase: BASE + '3d/', threeBase: BASE + '3d/vendor/three/', toggle: false, startVisible: true,
          onPlayCard: (id) => { const el = document.querySelector('.app.game .hand .hcard[data-card="' + CSS.escape(id) + '"]'); tapElement(el); setTimeout(sync, 60); },
          onDraw: () => { tapElement(document.querySelector('.app.game .pile.deck3d')); setTimeout(sync, 60); },
        });
        await created.ready;
        if (gen !== viewGen || mode !== '3d') { // superseded or back in 2D: drop this instance only
          try { created.dispose(); } catch {}
          if (gen === viewGen) disposeView();
          return null;
        }
        view = created;
      } catch (e) { console.warn('[heapstorm-3d] failed to start, staying in 2D', e); failed = true; setMode('2d'); }
      return view;
    })(); }
    return viewLoading;
  }

  let lastSig = '';
  function sync() {
    const g = gameRoot();
    const active = mode === '3d' && g && !isTableScreen() && !failed;
    document.documentElement.classList.toggle('hs3d-on', !!active);
    syncMyCount(active);
    if (toggle) toggle.style.display = g && !isTableScreen() ? '' : 'none';
    if (!active) {
      if (mode !== '3d') disposeView();            // 2D mode: zero 3D rendering and zero lingering WebGL memory
      else if (view) view.setVisible(false);       // 3D mode but not at the table: pause only
      return;
    }
    const h = ensureHost(); if (!h) return;
    ensureView().then(v => {
      if (!v || mode !== '3d') return;
      v.setVisible(true);
      const st = readState(); if (!st) return;
      botEmotes(st); st.emotes = st.emotes.concat([]);
      { const fresh = readState(); if (fresh) st.emotes = fresh.emotes; }
      const sig = JSON.stringify({ ...st, hand: st.hand.map(c => [c.id, c.playable]) });
      if (sig !== lastSig) { lastSig = sig; v.update(st); }
      layoutControls(); layoutPopups();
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

  // ---------- Store: Characters tab ----------
  let storeTab = 'native';
  function renderCharPanel(modal) {
    let panel = modal.querySelector('.hs3d-char-panel');
    if (!panel) { panel = document.createElement('div'); panel.className = 'hs3d-char-panel'; const gridEl = modal.querySelector(':scope > .store-grid'); if (gridEl) modal.insertBefore(panel, gridEl); else modal.appendChild(panel); }
    const { cs, available } = reconcile();
    const sig = JSON.stringify([cs.owned, cs.equipped, available, storeTab]);
    if (panel.dataset.sig === sig && panel.childElementCount) { panel.style.display = storeTab === 'chars' ? '' : 'none'; return; }
    panel.innerHTML = '';
    const head = document.createElement('div'); head.className = 'hs3d-char-head';
    head.innerHTML = '<b>Chibi Characters</b><span>Sit at the table as your chibi. Available: ⚡ ' + available + '</span>';
    panel.appendChild(head);
    const grid = document.createElement('div'); grid.className = 'hs3d-char-grid';
    CHARACTERS.forEach(c => {
      const owned = cs.owned.includes(c.id), eq = cs.equipped === c.id;
      const card = document.createElement('div'); card.className = 'hs3d-char-card' + (eq ? ' equipped' : ''); card.style.setProperty('--acc', c.accent);
      card.innerHTML = '<div class="hs3d-char-thumb"><img alt="' + c.name + '" loading="lazy" src="' + (c.thumb ? (c.thumb.startsWith('../') ? BASE + c.thumb.slice(3) : BASE + '3d/' + c.thumb + '?v=20261224s1') : BASE + '3d/models3d/thumb_' + c.file + '.webp') + '"></div>' +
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
      t = document.createElement('button'); t.type = 'button'; t.className = 'hs3d-store-tab'; t.textContent = 'Characters';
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
  function schedule() { if (scheduled) return; scheduled = true; requestAnimationFrame(() => { scheduled = false; ensureToggle(); sync(); syncStore(); layoutPopups(); }); }
  function boot() {
    // an effect or a reveal that just appeared is laid out at once, before its first frame is drawn; everything else waits for the next frame
    const fresh = () => [...document.querySelectorAll('.app.game > .fxlayer, body > .fly-layer, #hs-storm-vfx.on, #hs-storm-vfx:has(.hsv-mini.go), .app.game > .celebrate')].some(e => !e.hsMask && (e.childElementCount || !e.matches('.fxlayer'))) || [...document.querySelectorAll('.app.game > .roulette-overlay, .bottomseat > .emote-panel')].some(e => !e.hsPlace);
    new MutationObserver(() => { schedule(); if (fresh()) layoutPopups(); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-label'] });
    window.addEventListener('resize', () => { layoutHost(); schedule(); });
    setInterval(() => { if (mode === '3d') { lastSig = ''; sync(); } }, 700); // catches emote expiry
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.Heapstorm3DBridge = { showEmote: pushEmote, get view() { return view; }, setMode, get mode() { return mode; }, readState, charState, reconcile, buyCharacter, equipCharacter, CHARACTERS };
})();
