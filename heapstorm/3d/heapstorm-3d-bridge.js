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
  const EMOTE_MS = 3500;    // as long as the table view shows one
  let nextBotEmoteAt = 0;
  function addEmote(seatId, kind, value) { synthEmotes.push({ seatId, kind, value, at: Date.now() }); setTimeout(schedule, EMOTE_MS + 20); }   // looked at again when it is over: words may be waiting behind it
  function pushEmote(seatId, kind, value) {
    addEmote(seatId, kind || 'emoji', value || '😂');
    if (synthEmotes.length > 20) synthEmotes.splice(0, synthEmotes.length - 20);
    lastSig = ''; sync();
  }
  function botEmotes(st) {
    const now = Date.now();
    for (let i = synthEmotes.length - 1; i >= 0; i--) if (now - synthEmotes[i].at >= EMOTE_MS) synthEmotes.splice(i, 1);
    const bots = st.players.filter(p => p.bot && !p.out);
    if (bots.length) {
      if (!nextBotEmoteAt) nextBotEmoteAt = now + 3500;
      if (now >= nextBotEmoteAt) {
        nextBotEmoteAt = now + 7000 + Math.random() * 6000;
        const b = bots[Math.floor(Math.random() * bots.length)];
        const quip = Math.random() < 0.25;
        addEmote(b.id, quip ? 'quip' : 'emoji', quip ? BOT_QUIPS[Math.floor(Math.random() * BOT_QUIPS.length)] : BOT_EMOJIS[Math.floor(Math.random() * BOT_EMOJIS.length)]);
      }
    }
    return synthEmotes;
  }

  function gameRoot() { return document.querySelector('.app.game'); }
  function isTableScreen() { const g = gameRoot(); return !!(g && (g.classList.contains('table-screen') || !g.querySelector('.hand'))); }

  // Card sleeves: the 3D cards of an opponent get the picture of the 2D card back at that seat, so both views always show the same one (Store sleeves and Skins Pack).
  const sleeveArt = new Map(); // sleeve id -> Promise of a picture
  function sleeveOf(svg) {   // a 2D card back
    if (!svg) return 'classic';
    const id = svg.getAttribute('data-hs-sp') || (/^(\S+) card sleeve$/.exec(svg.getAttribute('aria-label') || '') || [])[1] || 'classic';
    if (id !== 'classic' && !sleeveArt.has(id)) { const p = sleevePicture(svg); sleeveArt.set(id, p); p.catch(() => sleeveArt.delete(id)); }   // failed: tried again later
    return id;
  }
  async function sleevePicture(svg) {
    const k = svg.cloneNode(true), NS = 'http://www.w3.org/2000/svg', layer = k.querySelector(':scope > .hs-sp-layer');
    if (layer) [...k.children].forEach(e => e !== layer && e.remove());   // a Skins Pack sleeve hides the one below it
    k.setAttribute('xmlns', NS); k.setAttribute('width', 256); k.setAttribute('height', 384);
    // a picture cannot reach the page: bring along the patterns it uses from elsewhere, and the image files
    const defs = k.insertBefore(document.createElementNS(NS, 'defs'), k.firstChild), have = new Set([...k.querySelectorAll('[id]')].map(e => e.id));
    for (let more = true; more;) { more = false; for (const [, id] of k.outerHTML.matchAll(/url\((?:&quot;|["'])?#([^)"'&]+)/g)) if (!have.has(id)) { have.add(id); const e = document.getElementById(id); if (e) { defs.appendChild(e.cloneNode(true)); more = true; } } }
    const css = document.createElementNS(NS, 'style'); css.textContent = '.hs-sp-rgb-glow{filter:blur(2px)}'; defs.appendChild(css);
    await Promise.all([...k.querySelectorAll('image')].map(async e => {
      const r = await fetch(e.getAttribute('href')); if (!r.ok) throw new Error('sleeve image ' + r.status); const b = await r.blob();
      e.setAttribute('href', await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }));
    }));
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(k)); await img.decode();
    return img;
  }

  const GAME_BUBBLE = '.emote-bubble:not(.hs-kept):not([data-hs-taken])';   // the game's own; the others belong to keepWords()
  function bubbleSays(b) {
    const img = b.querySelector('img');   // a GIF that failed to load has become an emoji; mark: the emoji a kept GIF has taken in
    return img ? { kind: 'gif', value: img.src, mark: b.textContent } : { kind: b.classList.contains('b-quip') ? 'quip' : 'emoji', value: b.textContent };
  }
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
      const b = seatEl.querySelector('.hs-kept[data-hs-with]') || seatEl.querySelector(GAME_BUBBLE) || seatEl.querySelector('.hs-kept');
      if (b) emotes.push({ seatId: id, ...bubbleSays(b), at: Date.now() + 60000 }); // DOM controls lifetime
    };
    opps.forEach((s, i) => {
      const id = s.getAttribute('data-seat') || ('opp' + i);
      const cnt = s.querySelector('.ocount b');
      const m = cnt && cnt.textContent.match(/\d+/);
      const nm = s.querySelector('.oname');
      players.push({ wedgeId: wedgeIds[i + 1] || null, sleeveId: sleeveOf(s.querySelector('.sleevefan svg.card.back')), id, name: nm ? nm.textContent.replace(/\s*⛈\s*$/, '') : 'Player ' + (i + 1), handCount: m ? +m[0] : 0, isTurn: s.classList.contains('turn'), out: s.classList.contains('out'), bot: !!(s.querySelector('.avatar span') && /🤖/.test(s.querySelector('.avatar span').textContent)), characterId: portraitOf(s) || modelKey(BOT_CHARS[hashStr(id) % BOT_CHARS.length]), calledLast: !!(nm && /⛈/.test(nm.textContent)) });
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
      pendingDraw: pending ? 1 : 0, canDraw: !!g.querySelector('.pile.deck3d.can'), direction: g.querySelector('.dir-ring.ccw') ? -1 : 1, emotes: emotes.concat(synthEmotes.filter(q => !g.querySelector('.seat[data-seat="' + CSS.escape(q.seatId) + '"] > .hs-kept[data-hs-with]'))),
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
  let countRight = 0;   // right edge of your card count at its usual width
  // 320 px wide upright phones, a reveal together with the swap choice, the round end or the emote picker: the panels fill the screen down to your hand. Two rows of bubbles then have their place in the corner below the hand, beside
  // the buttons, and your card count is a small chip there (css: hs3d-corner), as beside a reveal in one low row.
  const cornerOpen = () => innerWidth <= 340 && innerWidth < innerHeight && !!document.querySelector('.app.game > .roulette-overlay') && !!document.querySelector('.arena > .swap-pick-prompt, .arena > .endpanel, .bottomseat > .emote-panel');
  function layoutControls() {
    const root = document.documentElement;
    if (!host || !root.classList.contains('hs3d-on')) return;
    const h = host.getBoundingClientRect(); if (!h.height) return;
    root.classList.toggle('hs3d-tall', h.width / h.height < 0.9);   // same limit as the upright camera in heapstorm-3d.js
    root.classList.toggle('hs3d-corner', cornerOpen());
    if (!view || !view.setControls) return;
    const all = boxes('.app.game .quickacts > *, .hs3d-toggle'), [count] = boxes('.hs3d-mycount'), chip = root.classList.contains('hs3d-corner') || !!document.querySelector('.app.game > .roulette-overlay.hs-low');
    if (count) { if (!chip) countRight = count.right; all.push(box(count.left, count.top, Math.max(count.right, countRight), count.bottom)); }   // beside a reveal in one low row, or with cornerOpen, the count is a small chip (css): the hand stays where it is, the room is for bubbles
    const low = r => r.top > h.top + h.height / 2; view.setControls(all.filter(low), all.find(r => !low(r)));   // the second one: "2D View" in the top corner, the name tags keep off it
  }

  // ---------- room for pop-ups and card effects, in both views ----------
  // The Roulette reveal, the emote picker and the effect texts are placed in space that is really free: measured off the hand, the
  // name tags and the buttons. Effects are drawn behind tags, prompts and hand instead of over them.
  const boxes = (q, root) => [...(root || document).querySelectorAll(q)].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
  const box = (left, top, right, bottom) => ({ left, top, right, bottom });
  const touch = (a, b, g) => a.left < b.right + g && b.left < a.right + g && a.top < b.bottom + g && b.top < a.bottom + g;
  const mid = (lo, v, hi) => Math.max(lo, Math.min(hi, v));
  const PROMPTS = '.swap-pick-prompt, .app.game > .roulette-pop, .app.game .endpanel, .app.game > .modal > .panel, .your-turn-pop, #hs-catch-pill.show, .roulette-strip, .emote-panel, .take-btn, button.catch:not(.ho-catch)';
  // Same Room TV: the banner lay over the card count of the lowest seat. A seat that reaches the banner moves up, just as far as needed.
  // [BOT-DECIDED] Banner or seat? Options: banner into a corner, banner on the table, or seat up. Seat up: the banner stays in the middle, where everybody looks for it,
  // and does not jump with each text. On low screens that seat is also laid out in one row (CSS), because it was cut off by the edge of the screen.
  let banner = { key: '', w: 0 };
  function raiseTvSeats(g) {
    const b = boxes('.tv-banner', g)[0]; if (!b) return; const key = innerWidth + 'x' + innerHeight, mid = (b.left + b.right) / 2;
    banner = { key, w: Math.max(b.right - b.left, banner.key === key ? banner.w : 0) };   // the widest text so far, so seats do not move with the text
    for (const e of g.querySelectorAll('.tv-seat')) {
      const r = e.getBoundingClientRect(), up = e.hsUp || 0, reach = !e.hasAttribute('data-hs-dock') && r.left < mid + banner.w / 2 + 4 && r.right > mid - banner.w / 2 - 4;
      const ko = reach && e.querySelector(':scope > .ko'), low = ko ? Math.max(r.bottom, ko.getBoundingClientRect().bottom) : r.bottom;
      const v = reach ? Math.max(0, Math.ceil(low + up - b.top + 4)) : e.hasAttribute('data-hs-dock') ? up : 0; if (v !== up) { e.hsUp = v; e.style.translate = v ? '0 -' + v + 'px' : ''; }
    }
  }
  // a seat with what hangs below it: TURN and KO sign, Catch! and Pick button
  const SEAT_PARTS = '.seat.opp, .tv-turn-tag, .seat.opp > .ko, .seat.opp > button.catch';
  function readRoom() {
    const g = gameRoot(); if (!g || g.classList.contains('hand-only')) return null;
    const three = document.documentElement.classList.contains('hs3d-on'), hud = g.querySelector('.hud');
    const h0 = hud && hud.getBoundingClientRect(), bar = h0 && { ...box(h0.left, h0.top, h0.right, h0.bottom), round: 99 }, o = { three, g, bar, top: bar ? bar.bottom : 0, hand: null, tags: [], names: [], seats: [], tv: isTableScreen() };
    if (three) {
      const a = view && view.freeArea && view.freeArea(), h = host && host.getBoundingClientRect(); if (!a || !h) return null;
      if (a.hand) o.hand = box(a.hand.left + h.left, a.hand.top + h.top, a.hand.right + h.left, innerHeight);   // down to the edge of the screen: only bubbles may stand below the cards (o.corner)
    } else {
      const h = g.querySelector('.bottomseat .hand'), r = h && h.getBoundingClientRect();
      if (r && r.height) o.hand = box(r.left, r.top, r.right, innerHeight);
    }
    if (o.tv) raiseTvSeats(g);
    // tags: the names where they are now; names: where they belong, also while one has stepped aside for a pop-up
    o.plates = [...(three ? host : g).querySelectorAll(three ? '.hs3d-badge' : '.seat.opp .nameplate')].map(e => { const at = e.getBoundingClientRect(), [x, y] = e.hsShift || [0, 0]; return { e, at, base: box(at.left - x, at.top - y, at.right - x, at.bottom - y) }; }).filter(q => q.at.width && q.at.height);
    o.tags = o.plates.map(q => q.at); o.names = o.plates.map(q => q.base); o.seats = three ? o.names : boxes(SEAT_PARTS, g);
    o.controls = boxes('.app.game .quickacts > *, .hs3d-mycount, #hs-my-count.show, .hs3d-toggle' + (three ? '' : ', .app.game .me-seat')).filter(r => !three || r.top > o.top);   // table view: your own 2D seat is there, but not drawn
    if (three && o.hand && document.documentElement.classList.contains('hs3d-corner')) {   // what the bubbles keep off (layoutBubbles): the cards as they are, and the small card count. For everything else the count keeps its usual width, so no panel moves
      o.corner = { hand: { ...o.hand, bottom: view.freeArea().hand.bottom + host.getBoundingClientRect().top }, controls: o.controls }; const [chip] = boxes('.hs3d-mycount');
      if (chip) o.controls = o.controls.map(r => r.left === chip.left && r.top === chip.top ? box(r.left, r.top, Math.max(r.right, countRight), r.bottom) : r);
    }
    if (o.tv) o.controls.push(...boxes('.tv-banner', g));   // Same Room TV: the line that says whose turn it is stays readable (the TURN sign belongs to its seat)
    // the round is over: its buttons stay free
    o.end = boxes('.endpanel', g)[0] || null; o.endBtns = boxes('.endpanel .endbtns button', g);
    return o;
  }
  // Table view: when a reveal, the swap choice or the round-end panel has no good place beside the name tags, all tags close up into small one-line tags in rows below the
  // top bar (left to right as they sit) and go back when the panel closes. The names are whole there, also those that the table itself has to shorten.
  // [BOT-DECIDED] Name tags under the swap or round-end panel in the table view? Options: leave them (lane 10), hide them, move each to a free spot, or close them up.
  // Close up: in most sizes the single spots did not suffice for all of them, and a hidden name is a lost name. It also makes the reveal's cards larger.
  let tagDock = null;   // { w, h, sig, home }: home = where each tag belongs
  const badges = () => host ? [...host.querySelectorAll('.hs3d-badge')].filter(e => e.offsetWidth) : [];
  const tagSig = room => [innerWidth, innerHeight, ...room.controls.map(r => [r.left, r.top, r.right, r.bottom].map(Math.round))].join('|') + badges().map(e => e.textContent).join('|');
  function tagRows(room) {   // the places, in the order of room.plates; null when there is no room. 11 px instead of 12 px print where that saves a third row, on low phones wherever one row is not enough
    const a = tagRowsAt(room, ''), n = r => r ? new Set(r.map(b => b.top)).size : 99, low = innerHeight <= 350; if (n(a) < (low ? 2 : 3)) return a; const b = tagRowsAt(room, 's'); return n(b) < n(a) || low && b ? b : a;
  }
  function tagRowsAt(room, print) {
    const { L, E } = edges(room), R = innerWidth - E, G = 5, all = room.plates; if (!room.three || !all.length) return null;
    const was = all.map(q => q.e.dataset.hsMini); all.forEach(q => { q.e.dataset.hsMini = print; }); const size = all.map(q => [q.e.offsetWidth, q.e.offsetHeight]); all.forEach((q, i) => { if (was[i] === undefined) delete q.e.dataset.hsMini; else q.e.dataset.hsMini = was[i]; });
    const home = tagDock ? tagDock.home : new Map(all.map(q => [q.e, q.base])), x = q => { const b = home.get(q.e) || q.base; return b.left + b.right; };
    const order = all.map((_, i) => i).sort((a, b) => x(all[a]) - x(all[b])), H = Math.max(...size.map(s => s[1])), out = [], stop = (room.hand ? room.hand.top : innerHeight) - 90; let k = 0;
    for (let y = room.top + 4; k < order.length; y += H + 4) {
      if (y + H > stop) return null;
      let from = L; const spans = []; for (const r of room.controls.filter(r => r.top < y + H + 3 && r.bottom > y - 3).sort((a, b) => a.left - b.left)) { spans.push([from, r.left - 5]); from = Math.max(from, r.right + 5); } spans.push([from, R]);
      for (const [a, b] of spans) {
        const row = []; let w = 0; while (k < order.length && w + size[order[k]][0] + (row.length ? G : 0) <= b - a) { w += size[order[k]][0] + (row.length ? G : 0); row.push(order[k++]); }
        const gap = Math.min(18, (b - a - w) / (row.length + 1)); let at = a + (b - a - w - gap * (row.length - 1)) / 2; for (const i of row) { out[i] = box(at, y, at + size[i][0], y + H); at += size[i][0] + G + gap; }
      }
    }
    out.print = print; return out;
  }
  // [BOT-DECIDED] Low phones with 7 and more opponents: closed-up tags take two or three rows, and the scores (or the swap list) do not fit below them. Options: scroll, hide the tags, or one row of short tags.
  // One row (data-hs-mini="n"): the name alone, in one line of 11 or 10 px where all names fit so, else on two lines of 9 px, each tag as wide as its name needs; what is too long there ends in "...". Only beside a panel that lists every player with the whole name.
  function tagShort(room) {
    const { L, E } = edges(room), all = room.plates, G = 3, EDGE = 7, LEAST = 40, SLIM = 0.8, H = 22, y = room.top + 3, n = all.length, W = innerWidth - E - L - G * (n - 1); if (!room.three || !n || room.controls.some(r => r.top < y + H && r.bottom > y)) return null;
    const pen = document.createElement('canvas').getContext('2d'); const long = t => Math.ceil(pen.measureText(t).width) + 1, font = px => { pen.font = '700 ' + px + 'px ' + getComputedStyle(all[0].e).fontFamily; }, sum = l => l.reduce((a, b) => a + b, 0), names = all.map(q => shortName(q.e));
    let size, print = 0; for (const px of [11, 10]) if (!print) { font(px); size = names.map(t => Math.max(LEAST, long(t) + EDGE)); if (sum(size) <= W) print = px; }
    const least = []; if (!print) { font(print = 9); size = names.map((t, i) => { const w = t.split(/\s+/); least[i] = Math.max(LEAST, Math.max(...w.map(long)) + EDGE); return Math.max(LEAST, Math.min(...w.map((_, k) => Math.max(long(w.slice(0, k + 1).join(' ')), long(w.slice(k + 1).join(' '))))) + EDGE); }); }
    let slim = 1; if (least.length && sum(least) > W) { const words = least.map(w => w - EDGE); slim = Math.max(SLIM, (W - n * EDGE) / sum(words)); size = least.map((w, i) => Math.max(LEAST, Math.floor(words[i] * slim) + EDGE)); }   // not even the first words fit beside each other (nine long names): narrower letters
    for (let over = sum(size) - W; over > 0; over--) { let k = 0; const spare = i => size[i] - least[i]; for (let i = 1; i < n; i++) if (spare(i) > Math.max(0, spare(k)) || spare(k) <= 0 && spare(i) <= 0 && size[i] > size[k]) k = i; size[k]--; }   // too wide together: first the names that have a third line, then the widest
    const home = tagDock ? tagDock.home : new Map(all.map(q => [q.e, q.base])), x = i => { const b = home.get(all[i].e) || all[i].base; return b.left + b.right; }, gap = Math.min(18, (W - sum(size)) / (n + 1)), out = [];
    let at = (innerWidth - E + L - sum(size) - (G + gap) * (n - 1)) / 2; for (const i of all.map((_, i) => i).sort((a, b) => x(a) - x(b))) { out[i] = box(at, y, at + size[i], y + H); at += size[i] + G + gap; }
    out.print = 'n'; out.px = print; out.slim = slim; return out;
  }
  const shortName = e => e.querySelector('b').textContent.replace(/^\u{1F916}\s*/u, '').trim();
  function dockTags(room, rows) {
    const h = host.getBoundingClientRect(), home = tagDock ? tagDock.home : new Map(room.plates.map(q => [q.e, q.base]));
    room.plates.forEach((q, i) => { shift(q.e, null); pointer(q.e, null); q.e.dataset.hsMini = rows.print || ''; if (rows.print === 'n') { q.e.dataset.hsName = shortName(q.e); q.e.style.setProperty('--hst-w', (rows[i].right - rows[i].left).toFixed(1) + 'px'); q.e.style.setProperty('--hst-f', rows.px + 'px'); q.e.style.setProperty('--hst-k', rows.slim.toFixed(3)); } q.e.style.setProperty('--hst-x', (rows[i].left - h.left).toFixed(1) + 'px'); q.e.style.setProperty('--hst-y', (rows[i].top - h.top).toFixed(1) + 'px'); q.at = q.base = rows[i]; });
    tagDock = { w: innerWidth, h: innerHeight, sig: tagSig(room), home, print: rows.print }; room.tags = room.names = room.seats = rows;
  }
  function undockTags(room) {
    if (!tagDock) return; const { home } = tagDock; tagDock = null;
    for (const e of document.querySelectorAll('.hs3d-badge[data-hs-mini]')) { delete e.dataset.hsMini; delete e.dataset.hsName; for (const k of ['x', 'y', 'w', 'f', 'k']) e.style.removeProperty('--hst-' + k); }
    if (room && room.three) { room.plates.forEach(q => { q.at = q.base = home.get(q.e) || q.base; }); room.tags = room.names = room.seats = room.plates.map(q => q.base); }   // the table puts them there in its next frame
  }
  function checkTags(room) {
    if (!tagDock) return; const rv = revealOf(room), open = rv || pair || room.g.querySelector('.bottomseat > .emote-panel');
    const all = room.plates.every(q => q.e.hasAttribute('data-hs-mini')), same = room.three && tagDock.w === innerWidth && tagDock.h === innerHeight && all;
    if (open && same) {   // a count or the turn sign changed: the rows are set again, the panels stay where they are
      if (tagSig(room) === tagDock.sig) return; const rows = tagDock.print === 'n' ? tagShort(room) : tagRows(room), panels = popPanels(room); if (rows && !rows.some(r => panels.some(p => touch(p, r, 0)))) { dockTags(room, rows); return; }
    }
    undockTags(room); if (open) { dropPair(); if (rv) rv.hsPlace = null; const q = promptOf(room); if (q) q.e.hsTried = ''; }
  }
  // the space inside the screen edges; the padding of the page holds the phone's safe area
  function edges(room) { const css = getComputedStyle(room.g), v = k => parseFloat(css[k]) || 0; return { L: Math.max(8, v('paddingLeft')), E: Math.max(8, v('paddingRight')), floor: innerHeight - Math.max(6, v('paddingBottom')) }; }
  // all largest empty boxes between the obstacles
  function freeBoxes(room, obstacles, gap, min = 60) {
    const { L, E, floor } = edges(room);
    const list = obstacles.filter(Boolean), inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
    const obs = list.filter((r, i) => !list.some((o, j) => j !== i && inside(r, o) && (j < i || !inside(o, r)))).map(r => box(r.left - gap, r.top - gap, r.right + gap, r.bottom + gap));
    const xs = [L, ...obs.map(r => r.right)].filter(x => x >= L), xe = [innerWidth - E, ...obs.map(r => r.left)].filter(x => x <= innerWidth - E), out = [];
    for (const l of new Set(xs)) for (const r of new Set(xe)) {
      if (r - l < min) continue;
      let y = room.top + 4;
      for (const b of obs.filter(b => b.left < r - 0.5 && b.right > l + 0.5).sort((a, b) => a.top - b.top)) { if (b.top - y > Math.min(min, 24)) out.push(box(l, y, r, b.top)); y = Math.max(y, b.bottom); }
      if (floor - y > Math.min(min, 24)) out.push(box(l, y, r, floor));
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
    if (room.three) { const b = Math.max(room.top, ...room.names.map(r => r.bottom)); return { x: innerWidth / 2, y: (b + (room.hand ? room.hand.top : innerHeight)) / 2 }; }
    const f = boxes('.table.felt', room.g)[0]; return f ? { x: (f.left + f.right) / 2, y: (f.top + f.bottom) / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
  }

  // Long pop-ups in the 2D view (and on the Same Room TV): when a reveal or the picker has no good place beside the seats, all opponents close up into
  // small cards (picture, name, card count, points) along the edge, in playing order, and go back when it closes. Nothing of a seat is covered then.
  // [BOT-DECIDED] Seat pictures and card counts under long 2D reveals? Options: move only the names (lane 8), smaller cards, or move whole seats as small cards.
  // Chose whole seats: a name alone lost its picture and count, and had no place on the smallest screens. It also leaves the largest space for the cards.
  // [BOT-DECIDED] Seats while you pick a player to swap with, on a small screen? Options: leave them open (lane 9), or close them up too. They close up as well when the
  // prompt or a reveal would cover a seat, but the Pick button then is the whole small card (44 px high), so it is easier to hit than before and stays on the seat.
  let docked = null;   // { w, h, n, mode, low, gap }: mode 'pop' (reveal or picker), 'pick' (swap choice), 'end' (round over, reveal still open)
  const dockMode = room => room.g.querySelector('.pick-btn') ? 'pick' : room.end ? 'end' : 'pop';
  const oppSeats = room => [...room.g.querySelectorAll('.seat.opp')];
  function readSeats(room) {
    room.plates = [...room.g.querySelectorAll('.seat.opp .nameplate')].map(e => { shift(e, null); pointer(e, null); const at = e.getBoundingClientRect(); return { e, at, base: at }; }).filter(q => q.at.width && q.at.height);
    room.tags = room.names = room.plates.map(q => q.at); room.seats = boxes(SEAT_PARTS, room.g);
  }
  function undock(room) {
    if (!docked) return; docked = null;
    for (const e of document.querySelectorAll('.seat[data-hs-dock]')) { delete e.dataset.hsDock; delete e.dataset.hsPick; delete e.dataset.hsLow; delete e.dataset.hsTwo; delete e.dataset.hsPts; delete e.dataset.hsWide; delete e.dataset.hsWon; for (const k of ['x', 'y', 'w', 'f', 'k']) e.style.removeProperty('--hsd-' + k); }
    if (room && !room.three) { openSeats(room.g); readSeats(room); }
  }
  // puts the seats where value(boxes of the seats) is highest; false when no place gives a value
  // low: 0 = two lines (34 px), 1 = the same, closer (28 px), 2 = one line (22 px: picture, name, count; no points), 3 = as 2, with 2 px between the cards instead of 4
  function dock(room, value, keep = [], low = 0) {
    const G = low === 3 ? 2 : 4; low = Math.min(low, 2);
    const arena = room.g.querySelector('.arena'), list = oppSeats(room), mode = dockMode(room); if (docked || !arena || !list.length) return false;
    const A = arena.getBoundingClientRect(), { L, E, floor } = edges(room), R = innerWidth - E, n = list.length;
    docked = { w: innerWidth, h: innerHeight, n, mode, low, gap: G }; list.forEach(e => { e.style.removeProperty('--hsd-w'); if (mode === 'pick') e.dataset.hsPick = ''; if (low) e.dataset.hsLow = low; });
    const wide = small => { list.forEach(e => { e.dataset.hsDock = small; }); return Math.ceil(Math.max(...list.map(e => e.offsetWidth))); }, own = wide(''), less = wide('s'), H = Math.ceil(Math.max(...list.map(e => e.offsetHeight))), top = room.top + 6;
    const fixed = [room.hand, ...room.controls, ...boxes('.arena > .status:not(.tv-banner)', room.g), ...keep].filter(Boolean), end = mode === 'pick' && room.hand ? Math.min(...ownRow(room).map(r => r.top)) : floor, clear = b => b.bottom <= Math.min(floor, end) && !fixed.some(r => touch(r, b, 3));
    const rows = w => {   // from the top down, spread over the width that is free in each row
      const out = [];
      for (let y = top; out.length < n; y += H + G) {
        if (y + H > floor || y > innerHeight * 0.6) return null;
        let x = L; const spans = [], add = to => { const k = Math.floor((to - x + G) / (w + G)); if (k > 0) spans.push([x, to, k]); };
        for (const r of fixed.filter(r => r.top < y + H + 3 && r.bottom > y - 3).sort((a, b) => a.left - b.left)) { add(Math.min(R, r.left - 4)); x = Math.max(x, r.right + 4); }
        add(R);
        for (const [a, b, most] of spans) { const k = Math.min(most, n - out.length), step = (b - a + G) / k; for (let i = 0; i < k; i++) out.push(box(a + i * step, y, a + i * step + w, y + H)); }
      }
      return out;
    };
    const column = (x, w, k) => { const out = []; for (let y = top; out.length < k; y += 2) { const b = box(x, y, x + w, y + H); if (b.bottom > floor) return null; if (clear(b)) { out.push(b); y = b.bottom + G - 2; } } return out; };
    let best = null;
    // full size, small print, and as the last step so narrow that long names take two lines. In the swap choice also 2 px narrower: five in a row on a 568 px wide phone with safe areas, so nine seats take two rows. 60: only where the cards of a reveal get their room from it
    for (const [cap, small, cost] of [[own, '', 0], [less, 's', 1], [Math.min(less, 102), 's', 5], ...(mode === 'pick' ? [[Math.min(less, 100), 's', 60]] : [])]) {
      const k = Math.ceil(n / 2), left = column(L, cap, k), right = column(R - cap, cap, n - k);   // the seats run clockwise from your left: up on the left, down on the right
      for (const at of [rows(cap), left && right && [...left.reverse(), ...right], column(L, cap, n), column(R - cap, cap, n)]) {
        if (!at || !at.every((b, i) => clear(b) && !at.some((o, j) => j > i && touch(b, o, 0)))) continue; const v = value(at) - cost; if (v > 0 && (!best || v > best.v)) best = { v, at, cap, small };
      }
    }
    if (!best) { undock(room); return false; }
    list.forEach((e, i) => { const b = best.at[i]; e.style.setProperty('--hsd-x', (b.left - A.left).toFixed(1) + 'px'); e.style.setProperty('--hsd-y', (b.top - A.top).toFixed(1) + 'px'); e.style.setProperty('--hsd-w', best.cap + 'px'); e.dataset.hsDock = best.small; });
    fitNames(list); readSeats(room); return true;
  }
  // [BOT-DECIDED] Long names on the small cards? Options: cut them (lane 9), wider cards, or smaller print and two lines. The last one: print down to 10 px on one line, then
  // two lines of 10 px, with narrower letters where they are still too long. The card keeps its size, so nothing beside it is covered and the reveal keeps its room.
  const NARROW = 0.5, WORDS = 0.68;   // the narrowest letters, as a part of their usual width: 24 times "W" just fits. On two lines a name breaks inside a word when its letters would be under WORDS
  const linesOf = text => new Set([...text.getClientRects()].filter(r => r.width).map(r => Math.round(r.top / 5))).size;
  // the widest letters, from their usual width down to least, at which the name is not over; false when there are none
  function narrow(over, set, least) { for (let k = 1; ; k = Math.max(least, Math.round((k - 0.04) * 100) / 100)) { set(k); if (!over()) return true; if (k <= least) return false; } }
  function fitNames(list) {
    for (const e of list) {
      const o = e.querySelector('.oname'); if (!o) continue; e.hsName = o.textContent; delete e.dataset.hsTwo; delete e.dataset.hsWide; e.style.removeProperty('--hsd-f'); e.style.removeProperty('--hsd-k');
      const f0 = parseFloat(getComputedStyle(o).fontSize), text = document.createRange(); text.selectNodeContents(o);
      const over = () => { const t = text.getBoundingClientRect(), r = o.getBoundingClientRect(); return t.width > r.width + 0.1 || e.hasAttribute('data-hs-two') && linesOf(text) > 2; }, size = f => e.style.setProperty('--hsd-f', f + 'px');
      let f = f0; const shrink = to => { while (over() && f > to) size(f = Math.max(to, f - 0.5)); }; shrink(10);
      // hsPts: the score has the second line (scoresOnSeats). There the count makes room for the name first (data-hs-wide), then the letters stand closer (b), then they are narrower at the same height (c: names in capitals), and only below NARROW the print gets smaller than 10 px
      if (e.dataset.hsPts && over()) { e.dataset.hsWide = ''; size(f = f0); shrink(10); if (over()) { e.dataset.hsWide = 'b'; if (over()) { e.style.setProperty('--hsd-k', Math.max(NARROW, Math.floor(o.getBoundingClientRect().width / text.getBoundingClientRect().width * 100) / 100)); e.dataset.hsWide = 'c'; shrink(7.5); } } }
      if (over() && !e.dataset.hsPts) { const slim = k => e.style.setProperty('--hsd-k', k); e.dataset.hsTwo = ''; size(f = 10); if (!narrow(over, slim, WORDS)) { e.dataset.hsTwo = 'b'; if (!narrow(over, slim, NARROW)) shrink(7.5); } }   // b: breaks inside a word
    }
  }
  // are the seats closed up, with a name on two lines or in print under 10 px? At the round end the score cards have more room for it
  const smallNames = room => !!docked && oppSeats(room).some(s => s.hasAttribute('data-hs-two') || parseFloat(getComputedStyle(s.querySelector('.oname')).fontSize) < 10);
  // Open seats in the 2D view and on the Same Room TV: long names whole too, in smaller print (down to 10 px), then in slightly narrower letters, then on two lines in little more than the height of one.
  function fitPlates(g) {
    for (const o of g.querySelectorAll('.seat.opp:not([data-hs-dock]) .oname')) {
      if (!o.offsetWidth) continue; const seat = o.closest('.seat'), key = [o.textContent, innerWidth, innerHeight, g.querySelectorAll('.seat.opp').length, seat.dataset.hsSnug].join('|'); if (o.hsFit === key) continue; o.hsFit = key;
      const text = document.createRange(); text.selectNodeContents(o); const clear = () => { o.removeAttribute('data-hs-wrap'); for (const k of ['f', 'k', 'w']) o.style.removeProperty('--hs-n' + k); }; o.style.maxWidth = '';
      const over = () => text.getBoundingClientRect().width > o.getBoundingClientRect().width + 0.1 || o.hasAttribute('data-hs-wrap') && o.scrollHeight > o.clientHeight + 1, size = f => o.style.setProperty('--hs-nf', f + 'px');
      const fit = () => {
        clear(); let f = parseFloat(getComputedStyle(o).fontSize); if (f >= 10 && !over()) return; o.dataset.hsWrap = '1'; size(f = Math.max(10, f));
        while (over() && f > 10) size(f = Math.max(10, f - 0.5)); if (!over()) return;
        const slim = k => { o.style.setProperty('--hs-nw', wide + 'px'); o.style.setProperty('--hs-nk', k); }; let wide = o.getBoundingClientRect().width;   // the room for the name: it stays the same, only the letters get narrower
        if (narrow(over, slim, 0.88)) return; o.style.removeProperty('--hs-nk'); o.style.removeProperty('--hs-nw'); o.dataset.hsWrap = '2'; wide = o.getBoundingClientRect().width;
        if (!narrow(over, slim, WORDS)) { o.dataset.hsWrap = '3'; if (!narrow(over, slim, NARROW)) while (over() && f > 7.5) size(f -= 0.5); }
      };
      fit(); if (!seat.matches('.tv-seat')) continue; const r = o.closest('.nameplate').getBoundingClientRect(), out = Math.max(3 - r.left, r.right - innerWidth + 3); if (out > 0) { o.style.maxWidth = Math.max(48, Math.floor(o.getBoundingClientRect().width - 2 * out)) + 'px'; fit(); }   // Same Room TV: seats at the edge of a narrow screen, the plate ran off it (the 2D view moves the seat)
    }
  }
  // the open 2D seats: names whole, and each seat where it lies on nothing (seats/seats.js)
  function openSeats(g) { fitPlates(g); if (window.HeapstormSeats && !isTableScreen()) window.HeapstormSeats.place(g, fitPlates); }
  // the seats go back when the last pop-up closes, and are placed again when the screen, the players or the controls change
  function checkDock(room) {
    if (!docked) return; const pops = room.g.querySelectorAll(':scope > .roulette-overlay, .bottomseat > .emote-panel'), list = oppSeats(room);
    const mode = dockMode(room);
    if (docked.mode === mode && (pops.length || mode === 'pick' || mode === 'end' && pair && pair.kind === 'end') && !room.three && docked.w === innerWidth && docked.h === innerHeight && docked.n === list.length && list.every(e => e.hasAttribute('data-hs-dock')) && !room.seats.some(s => [room.hand, ...room.controls].some(r => r && touch(r, s, 0)))) { const l = list.filter(e => e.hsName !== e.querySelector('.oname')?.textContent); if (l.length) fitNames(l); return; }
    undock(room); if (pair) { pair.e.hsTried = ''; dropPair(); } pops.forEach(e => { e.hsPlace = null; });
  }

  // Names step aside for an open reveal or picker: a name that would be covered moves to the nearest free place and goes back when the pop-up closes.
  // [BOT-DECIDED] Names under a pop-up on small screens? Options: smaller pop-up only, scroll it, or move the names. A pop-up first takes the place that covers
  // the fewest names; the rest move. Nothing is lost: touch targets keep 44 px and all cards and emotes stay in view.
  // 2D: your own row. Names go there only as the last step and bubbles never, because they would read as yours
  const ownRow = room => room.three || room.tv ? [] : boxes('.bottomseat', room.g).map(r => box(0, r.top, innerWidth, innerHeight));
  function findPlaces(room, panels) {
    const covered = room.plates.filter(q => panels.some(p => touch(p, q.base, 0))), fixed = [...panels, room.hand, ...room.controls, ...boxes('.arena > .status', room.g)], own = ownRow(room);
    const faces = room.three ? [] : boxes('.seat.opp .avatar, .seat.opp .ocount', room.g), done = room.plates.filter(q => !covered.includes(q)).map(q => q.base), to = new Map(); let lost = 0;
    for (const q of covered) {
      const r = q.base, w = r.right - r.left, h = r.bottom - r.top, x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
      const look = obs => nearest(freeBoxes(room, [...fixed, ...done, ...obs], 4, 20).map(b => seatIn(b, w, h, x, y)));
      const at = look([...faces, ...own]) || look(own) || look([]); if (at) { to.set(q.e, [at.left - r.left, at.top - r.top]); done.push(at); } else { lost++; done.push(r); }
    }
    return { to, lost, covered: covered.length };
  }
  // Where a panel that has to cover names goes. sizes: [{ w, h, cost, ... }]. Fewest names, then least of the seat pictures, then near (x, y); a place where the
  // covered names find no room to step aside comes last.
  function leastHiding(room, sizes, x, y) {
    const fixed = [room.hand, ...room.controls], free = freeBoxes(room, fixed, 5), faces = room.three ? [] : boxes('.seat.opp .avatar', room.g), all = [], seen = new Set();
    const area = (a, r) => Math.max(0, Math.min(a.right, r.right) - Math.max(a.left, r.left)) * Math.max(0, Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top));
    for (const s of sizes) for (const b of free) for (const px of [x, 0, innerWidth / 2, innerWidth]) for (const py of [y, 0, innerHeight, ...room.names.map(r => r.bottom + 3 + s.h / 2), ...room.names.map(r => r.top - 3 - s.h / 2), ...room.names.map(r => room.top + 8 + (r.bottom - r.top) + s.h / 2)]) {
      const a = seatIn(b, s.w, s.h, px, py), key = a && [s.w, s.h, Math.round(a.left), Math.round(a.top)].join(); if (!a || seen.has(key)) continue; seen.add(key);
      a.s = s; a.hides = room.names.filter(r => touch(a, r, 0)).length;
      a.far = (s.cost || 0) + a.hides * 400 + faces.reduce((n, r) => n + area(a, r), 0) * 0.04 + Math.hypot((a.left + a.right) / 2 - x, (a.top + a.bottom) / 2 - y) * 0.5; all.push(a);
    }
    all.sort((p, q) => p.far - q.far); let best = null;
    for (const a of all.filter((a, i) => i < 6 || i % Math.ceil(all.length / 16) === 0)) { a.lost = a.hides ? findPlaces(room, [a]).lost : 0; if (!best || a.lost < best.lost) best = a; if (!a.lost) break; }
    return best;
  }
  const textHigh = e => e.offsetHeight + parseFloat(getComputedStyle(e).fontSize) * 0.3;   // the letters reach a little beyond their line box
  const flat4 = r => [r.left, r.top, r.right, r.bottom].map(Math.round).join(), flatBox = e => flat4(e.getBoundingClientRect());
  const popPanels = room => [...room.g.querySelectorAll(':scope > .roulette-overlay .roulette-strip, .bottomseat > .emote-panel' + (room.three ? ', .arena > .swap-pick-prompt, .arena > .endpanel' : !pair ? '' : pair.kind === 'swap' ? ', .swap-pick-prompt' : pair.kind === 'end' && revealOf(room) ? ', .endpanel' : ''))].map(e => e.getBoundingClientRect()).filter(r => r.width);
  const shift = (e, d) => { if (String(e.hsShift || '') !== String(d || '')) { e.hsShift = d; e.style.translate = d ? d[0].toFixed(1) + 'px ' + d[1].toFixed(1) + 'px' : ''; } };
  // a moved name points to its own seat, so it is not taken for the one beside it
  const pointer = (e, d) => { const v = !d ? '' : Math.abs(d[0]) > Math.abs(d[1]) ? (d[0] > 0 ? 'left' : 'right') : (d[1] > 0 ? 'up' : 'down'); if ((e.dataset.hsAside || '') !== v) { if (v) e.dataset.hsAside = v; else delete e.dataset.hsAside; } };
  let asideSig = '', aside = null;
  function layoutAside(room) {
    const panels = popPanels(room), flat = flat4;
    if (!panels.length) { asideSig = ''; aside = null; room.plates.forEach(q => { shift(q.e, null); pointer(q.e, null); }); }
    else {
      const sig = [innerWidth, innerHeight, ...panels.map(flat), ...room.names.map(flat), ...room.controls.map(flat)].join('|');
      if (sig !== asideSig || room.plates.some(q => !aside.seen.has(q.e))) { asideSig = sig; aside = findPlaces(room, panels); aside.seen = new Set(room.plates.map(q => q.e)); }
      room.plates.forEach(q => { const d = aside.to.get(q.e) || null; shift(q.e, d); pointer(q.e, d); });
    }
    layoutBubbles(room, [...panels, ...boxes('.arena > .swap-pick-prompt, .arena > .endpanel', room.g)]); keepWords(room, !panels.length);
    room.tags = room.plates.map(q => q.e.getBoundingClientRect());
  }
  // Emote bubbles keep clear of an open reveal or picker too: beside the name they belong to, smaller when there is little room.
  // [BOT-DECIDED] Bubbles under a pop-up? Options: draw them on top of it, wait until it closes, or move them. Moved: on top they would hide cards and buttons.
  // [BOT-DECIDED] Many players emote at once? Options: shrink the bubbles (lane 9: down to half size), let them overlap, one after the other, or a compact bubble. Compact bubble:
  // less padding and 12 px (words) or 22 px (emoji) print, in free space or on the player's own small card. The usual bubble shrinks to 80% at most.
  // On its own card an emoji lies over the picture (at most 4 px out of the card, a panel may stand 5 px beside it) and words over the points (on the narrowest cards also the count), for the 3.5 seconds they last.
  // [BOT-DECIDED] A bubble that opens where a storm, win or KO text already stands? Options: move the text again, wait until the text is gone, or move the bubble. The bubble: the text would jump while
  // it is being read. It keeps its new place when the text goes. Only where there is no free place at all does it wait for the text (about 2 seconds).
  let texts = [];   // boxes of the effect texts on the screen now, kept by layoutEffects()
  const facts = room => room.three ? [] : boxes('.seat.opp .ocount, .activecol, .take-btn', room.g);   // a bubble that makes way for a text may not cover a card count (its own player's too), the colour in play or a forced draw instead
  const underText = b => !!b && texts.some(t => touch(t, b, 0));
  // [BOT-DECIDED] Table view, low screens: the names leave no room above them for the usual bubble, so it lay on the face. Options: leave it, lower the names, or look for a free place. A free place, the nearest
  // to the player's own name (above it as a compact bubble, else beside it). Characters are the first to give way: with no free place at a readable size a bubble may still cover one.
  // [BOT-DECIDED] Your own bubble on a character beside your hand (low screens)? Options: leave it, make it smaller, or move it like the others. Moved: the same rule for all bubbles, and it stays the nearest free place to its own.
  // [BOT-DECIDED] It is placed last, and with 9 opponents who all emote on a 568x320 phone no place was left for its longest words. Options: place it first, less room for the characters to sway, or the compact bubble as for the others.
  // The compact one, only where the usual one finds no place.
  // [BOT-DECIDED] A character swayed into a bubble that stood close above its head. Options: a fixed larger distance, let the bubble follow, or more room and a new place when it happens. The last one: first a place with room
  // to sway on all sides, also for a smaller bubble (compact, down to 80%, words to 90%), then a closer one; if a character still comes into the bubble, it looks for a place again. A bubble that follows would never be still.
  let crew = { view: null, until: 0, list: [] };
  function crewBoxes() {   // the characters and the cards in their hands; they sway, so 3 px less, and measured twice a second
    const now = performance.now(), size = innerWidth + 'x' + innerHeight; if (crew.view === view && crew.size === size && now < crew.until) return crew.list;
    const h = host.getBoundingClientRect(); crew = { view, size, until: now + 500, list: view.seatBoxes().map(b => box(b.left + h.left + 3, b.top + h.top + 3, b.right + h.left - 3, b.bottom + h.top - 3)) }; return crew.list;
  }
  // [BOT-DECIDED] Table view, many players emote on a low screen: a bubble lay on the piles. Options: leave it (lane 22), hide it, or move it like off a button. Moved. Characters give way first, then the piles:
  // where no place is left at a readable size, a bubble may still cover them. With a panel open the piles do not count, the panel lies over them anyway.
  const pilesOf = () => {   // both piles and the dot with the current colour
    const q = view && view.pileBoxes && view.pileBoxes(), l = q ? [q.deck, q.discard, q.color].filter(Boolean) : [], h = host.getBoundingClientRect();
    return l.length ? box(Math.min(...l.map(r => r.left)) + h.left, Math.min(...l.map(r => r.top)) + h.top, Math.max(...l.map(r => r.right)) + h.left, Math.max(...l.map(r => r.bottom)) + h.top) : null;
  };
  // [BOT-DECIDED] Table view: panels close one after the other, or a character has just loaded, and a GIF went 0.52 > 1 > 0.8 > 0.9 within half a second (lane 114). Options: a new place at once each time, one size until it goes, a slow change of size, or a rest after each change.
  // A rest: for CALM ms after it opened or changed its size a bubble stays as it is, but only while nothing touches it, it is not too high and it needs no name that it does not have, and not while a name is cut: then all look for room. Anything that comes into it still moves it at once,
  // to a place where it can keep its size if there is one. After that time it looks again, and gets the size that fits.
  const CALM = 1000;
  // [BOT-DECIDED] Both views: of two panels that close one just after the other the first one gave room, the bubbles took it, and the second one moved tags and seats, so they changed again within 0.1 s (lane 115). Options: a rest in 2D too, a hold after every panel, or a hold only while another panel is still open.
  // The last one: for SETTLE ms after a panel has closed beside another one, bubbles that wait go on waiting and the others stay as they are, unless something comes into them. When the last panel closes all look at once: nothing can follow, so nobody waits longer than before.
  const SETTLE = 200; let shut = { n: 0, until: 0 };
  function settles(room, open) {   // true: a panel has just closed, and another one is still open
    const n = room.g.querySelectorAll(':scope > .roulette-overlay, .bottomseat > .emote-panel, .arena > .swap-pick-prompt, .arena > .endpanel').length, now = Date.now(); if (n !== shut.n) shut = { n, until: n && n < shut.n ? now + SETTLE : 0 }; return open && now < shut.until;
  }
  let spread = false, crowd = false;   // bubbles would lie on each other without any pop-up: they are spread as well
  const bubKind = e => e.querySelector('img') ? 'g' : /[a-z]/i.test(e.textContent) ? 'q' : 'e';
  // [BOT-DECIDED] Table view, a panel open, and not all bubbles find a place? Options: smaller print, over names or scores, leave them out (lane 52), or in turns. In turns: each stands for at least TURN ms,
  // then makes way for one that nobody has seen yet. A bubble that still waits for its first turn stays past its usual 3.5 seconds, up to KEEP ms (hsUntil, read by updateEmotes in heapstorm-3d.js).
  // On each bubble: hsOn = since when it is shown (0: it waits), hsSeen = it has been shown for a whole turn (an emote lasts 3.5 seconds: what waits longer is a new one, unless it is a copy that was shown before: hsKept, set by keepWords), hsOff = since when it waits,
  // hsSince = since when it had waited before it opened: one that has to go before its turn is over gets its old place in the queue back.
  const LONG = 1300, SHORT = 1150, KEEP = 12000;
  let TURN = LONG;   // shorter while many wait: with their names on them, sometimes only one bubble has room
  let turns = false;   // from the first bubble that waits until the panel closes or all bubbles are gone
  let queue = false;   // in turns, and more than half of the bubbles waited at once: GIFs stay small, so two find room where a large one would stand alone (rowHeight). Until the turns end
  const fresh = e => e.hasAttribute('data-hs-wait') && !e.hsSeen;
  function takeTurns(list, open) {   // the order in which bubbles look for a place: those that stay, those not seen yet, those that make way, those that had their turn
    const now = Date.now(), theirs = list.filter(q => !q.mine), waiting = theirs.filter(q => fresh(q.e)).length; turns = open && theirs.length > 0 && (turns || waiting > 0); queue = turns && (queue || theirs.filter(q => q.e.hasAttribute('data-hs-wait')).length > theirs.length / 2); if (!turns) return;
    // [BOT-DECIDED] A player whose bubble waits, or who had none, sends something new? Options: it opens at once (it then pushed out one that had just opened, and that one came last), or it queues. It queues: like the others that wait, behind those that open now.
    const fromNow = e => !e.hsOn && !e.hasAttribute('data-hs-wait'); for (const { e } of theirs) if (fromNow(e)) e.hsOff = e.hsOff || now;
    const next = waiting > 0; TURN = waiting > 3 ? SHORT : LONG; const rank = ({ e, mine }) => mine ? 0 : fresh(e) || fromNow(e) ? 2 : e.hasAttribute('data-hs-wait') ? 4 : next && now - e.hsOn >= TURN ? 3 : 1;
    for (const q of list) { q.rank = rank(q); if (q.rank === 3) q.e.hsKey = ''; }
    list.sort((a, b) => a.rank - b.rank || (a.rank === 2 ? a.e.hsOff - b.e.hsOff : a.rank === 1 ? a.e.hsOn - b.e.hsOn : 0));
  }
  // A wide bubble could wait for ever while small ones took turns in the two halves of its place. When it has waited for two turns, no other one opens until those in view have had their turn.
  const holds = (q, list) => q.rank === 2 && q.e.hasAttribute('data-hs-wait') && Date.now() - q.e.hsOff > 2 * TURN && list.some(o => o.rank === 1);
  function noteTurn(q, held) {
    const { e } = q, now = Date.now();
    if (e.hasAttribute('data-hs-wait')) { if (e.hsOn && now - e.hsOn >= TURN) { e.hsSeen = true; e.hsSince = 0; } else if (e.hsOn) e.hsUntil = 0; e.hsOn = 0; e.hsOff = e.hsOff || e.hsSince || now; if (now - e.hsOff > 3500 && !e.hsKept) e.hsSeen = false; if (e.hsSeen) e.hsUntil = 0; else if (!e.hsUntil) e.hsUntil = now + KEEP; }
    else { if (!e.hsOn || q.rank === 3 && !held || q.moved) { e.hsOn = now; if (e.hsUntil) e.hsUntil = now + TURN; } e.hsSince = turns ? e.hsOff || e.hsSince : 0; e.hsOff = 0; }
  }
  // Whose bubble is it? One that stands away from its own tag (2D: seat), or closer to another one, carries the player's name (data-hs-who, drawn by the css): beside an emoji or a GIF, above words.
  // [BOT-DECIDED] How to show the owner of a moved bubble? Options: a line or an arrow to the tag, the same colour on both, or the name. The name: a line would cross scores and names, eight colours are hard to tell apart.
  const AWAY = 14;   // px between a bubble and its own tag from which on it needs the name
  const apart = (a, b) => Math.hypot(Math.max(0, b.left - a.right, a.left - b.right), Math.max(0, b.top - a.bottom, a.top - b.bottom));
  const ownTag = (room, e) => room.three ? e.previousElementSibling : e.closest('.seat');
  const ownName = (room, e) => { const t = ownTag(room, e), b = t && t.querySelector(room.three ? 'b' : '.oname'); return b ? b.textContent.replace(/^\u{1F916}\s*|\s*\u26C8$/gu, '').trim() : ''; };
  const pen = document.createElement('canvas').getContext('2d');   // measures text; also for ptsCut()
  const BREAK = '\u2010';   // the hyphen at the end of a line where a long word goes on in the next one; not the "-" a name can have itself
  const wholeFirst = list => [...list].sort((a, b) => a.text.includes('\u2026') - b.text.includes('\u2026'));   // where names are to be whole (layoutBubbles): every way to write the whole name comes before the ones that cut it
  const CUT = 1000;   // added to the distance of a place where the name is cut: there a whole name on a bubble of 90% wins, also further away
  function nameLabels(name, words, px, pic) {   // ways to write the name, the best one first: above words on one line, or before them where a place is low and the name short; beside a picture on up to three lines, above a GIF (pic) on one
    pen.font = '700 ' + px + 'px ' + getComputedStyle(document.body).fontFamily; const long = t => pen.measureText(t).width;
    const cut = (t, max) => { if (long(t) <= max) return t; while (t && long(t + '\u2026') > max) t = [...t].slice(0, -1).join('').trimEnd(); return t + '\u2026'; };
    const label = (at, lines) => ({ at, px, text: lines.join('\n'), w: Math.ceil(Math.max(...lines.map(long))) + 1, sizes: {} });
    const w = name.split(/\s+/), last = w[w.length - 1], tight = (at, lines, max) => Object.assign(label(at, lines.map(t => cut(t, px * max))), { tight: true });   // tight: shorter ones, only where names are to be whole (layoutBubbles), above all the two rows of bubbles below a reveal in one low row (rowHeight). A long name keeps its last word there: first words can be the same
    // [BOT-DECIDED] Long names in those two rows, beside a GIF or an emoji? Options: cut them short (lane 62), print under 9 px, or break a long word. Break it: "Stormbr‐ inger Max" takes three lines, no more room than "Stormb… Max", and is whole.
    const broken = (max, at = 'side', most = 3) => { const out = []; for (let t of w) { const k = out.length - 1; if (k >= 0 && long(out[k] + ' ' + t) <= max) { out[k] += ' ' + t; continue; } while (long(t) > max) { const c = [...t]; let i = c.length - 3; while (i > 2 && long(c.slice(0, i).join('') + BREAK) > max) i--; if (i < 3) return []; out.push(c.slice(0, i).join('') + BREAK); t = c.slice(i).join(''); } out.push(t); } return out.length > most ? [] : [Object.assign(label(at, out), { tight: true })]; };
    // [BOT-DECIDED] And above words? Options: cut them (lane 75), one long line, or the same break. The same break: on two lines above the words, or on up to three lines before them, which is no higher than a name beside a GIF.
    const halves = () => { const c = [...name]; let best = []; for (let i = 3; i < c.length - 2; i++) if (!/\s/.test(c.slice(i - 3, i + 3).join(''))) { const l = Object.assign(label('top', [c.slice(0, i).join('') + BREAK, c.slice(i).join('')]), { tight: true }); if (!best.length || l.w < best[0].w) best = [l]; } return best; };   // the narrowest two lines: "Captain Long‐ name Thunder"
    // [BOT-DECIDED] Words in a place too low for two lines of name (568x320, 21 px)? Options: cut the name (lane 78), print under 9 px, words on two lines, or a narrower letter. The narrower letter, as the last way before a cut: the whole name on one line, 9 px high, drawn at 88%, 76% or 66% of its width, the widest that fits.
    const slim = k => { const l = label('slim', [name]); return px < 10 && l.w * k <= px * 12 ? [Object.assign(l, { w: Math.ceil(l.w * k), slim: k, tight: true })] : []; };
    if (words) return [label('top', [cut(name, px * 10.5)]), ...(px < 10 && long(name) <= px * 8 ? [label('side', [name])] : []), ...(w.length > 1 ? [tight('top', [w.slice(0, -1).join(' '), last], 7.2)] : []), ...[8, 9.5].flatMap(k => broken(px * k, 'top', 2)), ...halves(), ...[4.5, 5.5].flatMap(k => broken(px * k)), ...[0.88, 0.76, 0.66].flatMap(slim), ...[8.5, 7.2].map(k => tight('top', [w.length > 2 && long(name) > px * k ? w[0] + '\u2026' + last : name], k))];
    const each = Math.max(...w.map(long)), lines = []; for (const t of w) { const k = lines.length - 1; if (k >= 0 && (k === 2 || long(lines[k] + ' ' + t) <= each)) lines[k] += ' ' + t; else lines.push(t); }
    // wide: not in the two low rows (layoutBubbles). "WILHELMINA THUNDERSTORMS" needs more width than the others, and two lines find a place where three do not. The last ones: two lines above a GIF
    const wide = px > 9 ? [] : [...[[7, 3], [8, 2], [9.5, 2], [11, 2]].flatMap(([k, most]) => broken(px * k, 'side', most)), ...(pic ? [7, 8, 9.5].flatMap(k => broken(px * k, 'top', 2)) : [])].map(l => Object.assign(l, { wide: true }));
    return [label('side', lines.map(t => cut(t, px * 7))), ...(pic ? [label('top', [cut(name, px * 9)])] : []), ...(pic ? [5.5, 4.5] : [6.3, 5]).flatMap(k => [...broken(px * k), tight('side', lines, k)]), ...wide];
  }
  function showName(e, l, k) {   // k: the bubble is drawn smaller, its name is not
    if (!l) { if (e.dataset.hsWho) { delete e.dataset.hsWho; delete e.dataset.hsWhoAt; for (const p of ['w', 'f', 'x']) e.style.removeProperty('--hsw-' + p); } return; }
    e.dataset.hsWho = l.text; e.dataset.hsWhoAt = l.at; e.style.setProperty('--hsw-w', (l.w / k).toFixed(2) + 'px'); e.style.setProperty('--hsw-f', (l.px / k).toFixed(2) + 'px'); e.style.setProperty('--hsw-x', l.slim || 1);
  }
  function sizeWithName(e, l, small, k) {   // on the screen; measured once for each size
    if (!l.sizes[k]) { const was = e.dataset.hsBub; if (small) e.dataset.hsBub = bubKind(e); else delete e.dataset.hsBub; showName(e, l, k); l.sizes[k] = [e.offsetWidth * k, e.offsetHeight * k]; showName(e, null); if (was) e.dataset.hsBub = was; else delete e.dataset.hsBub; }
    return l.sizes[k];
  }
  // Below a reveal in one low row (568x320), or below your hand on a 320 px wide phone (cornerOpen), there is room for two rows of bubbles, the lower one beside your card count. No bubble may be higher than its row, or it would take the turn of another one.
  // [BOT-DECIDED] GIFs there? Options: always one row high (26 px), always large and one at a time, or by the number of players who emote. The last one: up to FEW players get large GIFs, one after the other.
  const FEW = 3; let many = false;   // many: more than FEW emoted at once; until all their bubbles are gone, or the last ones would wait for large GIFs
  const GIF_LOW = 0.52;   // the smallest scale of a compact GIF (48 px) that takes turns: 25 px high. With no place for that it waits, unless it does not fit with all other bubbles gone either (not seen any more at 320x568 with two panels open: cornerOpen)
  // [BOT-DECIDED] Table view on low phones, no panel open, GIFs from many players, and no room left for a whole name on each? Options: cut or leave out names (lane 100), take turns, or smaller GIFs for all. Smaller, step by step and only as far as it takes:
  // without a panel there are no turns, and the first large GIFs took the room of the last ones. Never under GIF_LOW.
  const GIF_STEPS = [Infinity, 44, 36, 29, 27], GIF_SCALES = [[1, 0.9, 0.8], [0.9, 0.8, 0.7], [0.7, 0.6], [0.6, 0.56, GIF_LOW], [GIF_LOW]]; let gifStep = 0;   // the most a GIF with its name may be high, and the scales to try; back to 0 when the GIFs are gone or a panel opens
  function rowHeight(room, list) {   // { any, gif }: the most a bubble or a GIF may take; low: there are two such rows
    const strip = room.g.querySelector(':scope > .hs-low > .roulette-strip'), n = list.filter(q => !q.mine).length; many = n > FEW || many && n > 0;
    if (!room.three) return { any: Infinity, gif: innerHeight <= 350 && list.filter(q => bubKind(q.e) === 'g').length > FEW ? 54 : Infinity, low: false };   // 2D on low phones: with their names on them, more than FEW GIFs of full size leave no room for the last one
    if (!strip && !room.corner) return { any: Infinity, gif: many && queue ? 29 : GIF_STEPS[gifStep], low: false };
    const row = (edges(room).floor - (room.corner ? room.hand.bottom : strip.getBoundingClientRect().bottom) - 4) / 2; return { any: n > 1 ? row : Infinity, gif: many ? row : Infinity, low: true };
  }
  function layoutBubbles(room, panels) {
    const settle = settles(room, panels.length > 0); if (room.corner) room = { ...room, ...room.corner };
    const all = [...(room.three ? host : room.g).querySelectorAll(room.three ? '.hs3d-emote' : '.seat.opp .emote-bubble')], done = [], list = [];
    if (!room.three && all.length && all.every(e => e.hsWhat) && room.g.querySelector('.hs-storm-shake')) return;   // the storm shakes the table for half a second: bubbles shake along, but look for no new place
    const plain = e => { e.removeAttribute('data-hs-wait'); if (e.hsShift) { shift(e, null); e.style.scale = ''; } if (e.dataset.hsBub) delete e.dataset.hsBub; showName(e, null); e.hsKey = ''; };
    for (const e of all) {
      if (!e.offsetWidth || !e.offsetHeight) { plain(e); e.hsOn = e.hsOff = e.hsSince = e.hsUntil = 0; e.hsSeen = false; continue; }
      const mine = e.classList.contains('hs3d-emote-local'), pic = e.querySelector('img'), name = mine ? '' : ownName(room, e), what = e.innerHTML + innerWidth + (pic ? pic.naturalWidth : '') + name;   // naturalWidth: a GIF that has loaded. Not its width on the screen, which is smaller in a compact bubble
      const news = e.hsWhat !== what; if (news) {   // size as usual and as a compact bubble. In turns: a new text in an open bubble goes on with the same turn
        plain(e); e.hsFirst = e.hsCut = false; if (!turns) e.hsOn = 0; if (e.hsSeen) e.hsOff = e.hsSince = 0; e.hsUntil = 0; e.hsSeen = false; const n = [e.offsetWidth, e.offsetHeight]; let s = n;
        e.dataset.hsBub = bubKind(e); s = [e.offsetWidth, e.offsetHeight]; delete e.dataset.hsBub;
        e.hsWhat = what; e.hsSizes = { n, s }; const words = bubKind(e) === 'q'; e.hsNames = name ? { n: nameLabels(name, words, 11, !!pic), s: nameLabels(name, words, 9, !!pic) } : null;
      }
      const P = (e.offsetParent || room.g).getBoundingClientRect(), tag = room.three && !mine, [w, h] = e.hsSizes.n, l = P.left + e.offsetLeft - (tag ? w / 2 : 0), t = P.top + e.offsetTop - (tag ? h : e.offsetHeight ? h - e.offsetHeight : 0);
      list.push({ e, tag, mine, news, w, h, at: box(l, t, l + w, t + h) });
    }
    const people = room.three && list.length && !panels.length ? crewBoxes() : [], onPeople = b => people.some(p => touch(p, b, 0)), grown = d => people.map(p => box(p.left - d, p.top - d, p.right + d, p.bottom + d));
    const piles = room.three && list.length && !panels.length ? pilesOf() : null, onPiles = b => !!piles && touch(piles, b, 0);
    // without a pop-up they stay where the game puts them, unless one would lie on another, on a name (lane 10: only on another), on a button, on the top bar or run off the screen
    crowd = !panels.length && (crowd && list.some(q => q.e.hsShift) || list.some((a, i) => !a.mine && (a.at.left < 0 || a.at.right > innerWidth || a.at.top < room.top || room.controls.some(r => touch(r, a.at, 0)) || room.names.some(r => touch(r, a.at, 0)) || underText(a.at)) || onPeople(a.at) || onPiles(a.at) || list.some((b, j) => j > i && touch(a.at, b.at, 0))));
    spread = false; takeTurns(list, room.three && panels.length > 0); if (!panels.length && !crowd) { list.forEach(q => { plain(q.e); noteTurn(q); }); return; }
    // [BOT-DECIDED] No panel open, and other bubbles left no place for a whole name above words? Options: cut the name, wait for a turn, or look first. Look first (hsFirst, until the bubble shows something else): without a panel there is room for all, only the order was bad.
    if (!panels.length && list.some(q => q.e.hsFirst)) { const first = q => q.mine ? 2 : q.e.hsFirst ? 1 : 0; list.sort((a, b) => first(b) - first(a)); }
    const textKey = texts.map(flat4).join();
    const names = room.plates.map(q => { const [x, y] = q.e.hsShift || [0, 0]; return box(q.base.left + x, q.base.top + y, q.base.right + x, q.base.bottom + y); }), status = room.three ? [] : boxes('.arena > .status', room.g);
    const homes = room.three ? null : [...room.g.querySelectorAll('.seat.opp')], tags = homes ? homes.map(e => e.getBoundingClientRect()) : names;
    const place = room.three ? names : room.seats, seatKey = [...place, ...panels, ...(room.three && panels.length ? [...room.controls, room.hand].filter(Boolean) : [])].map(r => [r.left, r.top, r.right, r.bottom].map(Math.round).join()).join();
    if (panels.length || !list.some(q => !q.mine && bubKind(q.e) === 'g')) gifStep = 0; let crampedGif = false;   // crampedGif: a GIF has no whole name or is too small, although it was the first to look for a place
    const rows = rowHeight(room, list); const cut = list.some(q => q.e.hsCut); let held = false, resting = false, rested = false;   // rested: a bubble has kept its place for now (calm), so the GIFs do not get smaller yet. held: a bubble that has waited for long comes next (holds)
    for (const q of list) {
      const { e, w, h } = q, kind = bubKind(e), most = q.mine ? Infinity : kind === 'g' ? rows.gif : rows.any, seat = e.closest('.seat'), plate = seat && room.plates.find(q => q.e.closest('.seat') === seat), d = plate && plate.e.hsShift || [0, 0];
      // [BOT-DECIDED] An emoji with a name of 24 capitals beside it, no panel open ("STORMBRIN… MAXIMILIAN")? Options: a wider bubble, smaller print, or the ways to write it that are there for the two rows. Those: a long word is broken.
      // [BOT-DECIDED] The same beside a panel (swap choice, round end)? Options: leave it cut (lane 100), only the ways that fit without a wait, or whole like words there. Like words: whole, and where the other bubbles leave no room it waits for its turn (cutName).
      // [BOT-DECIDED] GIFs with no panel open? Options: leave them cut, or whole too. Whole, on smaller GIFs where it takes that (GIF_STEPS). Beside a panel GIFs stay as they were: large ones take turns there.
      const whole = rows.low || room.three && innerHeight <= 350 && (kind !== 'g' || !panels.length);   // names are written whole if there is any way to: in the two rows, and on a low phone above words and beside an emoji, with or without a panel, and on a GIF without one (on a compact bubble: a large one with two lines of name takes the turn of another one)
      // The table view puts a bubble higher or lower depending on its own height. While it is compact its usual place is the one measured before, else it would change size every frame.
      const base = [asideSig, seatKey, w, h, most].join(); if (!e.dataset.hsBub && !e.dataset.hsWho && !e.hasAttribute('data-hs-wait') || !e.hsHome || e.hsHome.base !== base) e.hsHome = { base, at: q.at };
      const at = e.hsHome.at, key = [base, people.length, Math.round(at.left), Math.round(at.top), d.join(), done.map(flat4).join(), held].join();   // whole boxes: a neighbour with longer words can keep its corner
      if (turns && e.hsBox && !e.hsTo) e.hsBox = at;   // in its usual place it moves along with its tag: the others keep off where it is now
      const stays = turns && q.rank === 1 && e.hsKey && e.hsBox && e.hsBase === base && !underText(e.hsBox) && !done.some(r => touch(r, e.hsBox, 1));   // in turns: it keeps its place when another one goes. 1: two bubbles whose boxes meet can be drawn half a pixel into each other
      const mark = ownTag(room, e), me = q.mine ? -1 : homes ? homes.indexOf(mark) : room.plates.findIndex(p => p.e === mark), away = b => me >= 0 && !!e.hsNames && (r => r > AWAY || tags.some((t, i) => i !== me && apart(b, t) <= r))(apart(b, tags[me]));
      const recent = room.three && !q.mine && !!e.hsKey && !!e.hsTo && !cut && !e.hasAttribute('data-hs-wait') && Date.now() - e.hsStill < CALM;   // hsKey is empty for a new text, and for a bubble that makes way in turns
      // others: closed-up seats count 4 px wider on both sides, that far an emoji on its own card can stick out
      const others = () => room.three ? [] : docked ? room.seats.map(r => box(r.left - 4, r.top, r.right + 4, r.bottom)) : [...room.g.querySelectorAll('.seat.opp .avatar, .seat.opp .ocount')].filter(a => !seat || !seat.contains(a)).map(a => a.getBoundingClientRect());
      const waits = e.hasAttribute('data-hs-wait'), hold = settle && !q.mine && !!e.hsBase && !q.news && (waits || !!e.hsBox);   // hold: see SETTLE
      const calm = () => hold && waits || (recent || hold) && (b => b.left >= 0 && b.right <= innerWidth && b.top >= room.top && b.bottom - b.top <= most + 0.5 && !underText(b) && !onPeople(b) && !onPiles(b)
        && ![...panels, ...names, ...others(), ...status, ...done, ...room.controls, room.hand].some(p => p && touch(p, b, 1)) && (!!e.dataset.hsWho || !away(b)))(e.hsTo ? e.hsBox : at);
      if (!stays && (e.hsKey !== key || e.hsTexts !== textKey && (e.hasAttribute('data-hs-wait') || underText(e.hsBox)) || e.hsBox && e.hsCrew !== crew && onPeople(e.hsBox)) && !(resting = calm())) {   // the last one: a character has swayed into it. Looked at once for each measuring (crewBoxes), so at most twice a second
        const keep = (recent || hold && !!e.hsTo) && { k: e.hsTo.k, small: !!e.dataset.hsBub }; e.hsKey = key; e.hsBase = base; e.hsTexts = textKey; e.hsCrew = crew; let to = null, k = 1, small = false, wait = false, label = null; const rest = others();
        const scales = kind === 'g' && !q.mine ? GIF_SCALES[gifStep] : [1, 0.9, 0.8];
        const blocked = gifStep && kind === 'g' && !q.mine && h > most || at.left < 0 || at.right > innerWidth || at.top < room.top || [...panels, ...names, ...rest, ...status, ...done, ...room.controls, ...texts].some(p => touch(p, at, 0)) || q.mine && room.hand && touch(room.hand, at, 0) || onPeople(at) || onPiles(at) || tagDock && away(at);
        place: if (blocked || keep) {   // the hand: your own bubble gets its height from the 3D view, for a moment still for the compact shape. The last one: its tag has moved up to the others
          const obs = [...panels, room.hand, ...room.controls, ...done, ...names, ...rest, ...status, ...ownRow(room), ...texts, ...(texts.length ? facts(room) : [])], tag = !q.mine && onPeople(at) && room.plates.find(p => p.e === e.previousElementSibling), x = tag ? (tag.at.left + tag.at.right) / 2 : at.left + w / 2 + d[0], y = tag ? (tag.at.top + tag.at.bottom) / 2 : at.top + h / 2 + d[1]; let far = Infinity, free, anon = false, step = 0;   // anon: also without the name
          const tryAt = (sw, sh, z, s, cost) => { const look = (w, h) => h > most + 0.5 ? null : nearest(free.map(b => seatIn(b, w, h, x, y))); let p = look(sw * z, sh * z), l = null; if (p && !anon && away(p)) { p = null; for (l of whole ? wholeFirst(e.hsNames[s ? 's' : 'n']) : e.hsNames[s ? 's' : 'n']) if ((!l.tight || rows.low || whole && s) && !(l.wide && rows.low) && (p = look(...sizeWithName(e, l, s, z)))) break; }
            if (l && whole && l.text.includes('\u2026')) cost += CUT * step;
            if (p && p.far + cost < far) { far = p.far + cost; to = p; k = z; small = s; label = l; } };
          const [cw, ch] = e.hsSizes.s;
          const heap = piles ? [piles] : [];   // what gives way: first the room for the characters to sway, then their whole boxes (crewBoxes are 3 px smaller), then the characters, then the piles
          if (keep) { free = freeBoxes(room, [...obs, ...people, ...heap], 2, 14); tryAt(...(keep.small ? [cw, ch] : [w, h]), keep.k, keep.small, 0); if (to && !(label && label.text.includes('\u2026'))) { resting = true; e.hsKey = key + ' kept'; } else { to = null; far = Infinity; label = null; } }   // ' kept': it looks again when its rest is over
          if (!to && !blocked) break place;   // no other place at its size, but its usual one is free
          for (const more of [...(people.length ? [5, 3].map(d => [...grown(d), ...heap]) : []), [...people, ...heap], ...(people.length ? [heap] : []), ...(heap.length ? [[]] : [])]) if (!to || whole && label && label.text.includes('\u2026')) {   // a name that is cut looks on, and stays where it was found first (step) if no place has room for all of it
            step++;
            free = freeBoxes(room, [...obs, ...more], 2, 14); for (const z of [1, 0.9, 0.8]) tryAt(w, h, z, false, (1 - z) * 260);
            if (!q.mine || !to) for (const z of gifStep && kind === 'g' ? scales : people.length && bubKind(e) !== 'q' ? [1, 0.9, 0.8] : [1, 0.9]) tryAt(cw, ch, z, true, 40 + (1 - z) * 400);   // words not under 90%: 10.8 px
          }
          const card = docked && seat && seat.getBoundingClientRect(), full = card && (docked.low === 2 || seat.hasAttribute('data-hs-two')) && kind !== 'e';   // a one-line card, or one with a name on two lines, has no room for words beside the name: they wait
          if (!(room.three && panels.length)) for (anon of full ? [false] : [false, true]) if (!to) { for (const z of scales) { tryAt(w, h, z, false, (1 - z) * 260); if (!q.mine && (kind !== 'q' || z > 0.8)) tryAt(cw, ch, z, true, 40 + (1 - z) * 400); } }   // no turns here: smaller (compact words not under 90%), and with no room for the name at all better without it than on something
          const line = full && !to;
          if (card && far > 70 && !full) {   // no free place close by: on its own card
            const pic = seat.querySelector('.avatar').getBoundingClientRect(), z = Math.min(1, (kind === 'q' ? card.bottom - card.top < 32 ? 13.2 : 15 : card.bottom - card.top + docked.gap) / ch, (kind === 'e' ? pic.right + 6.5 - card.left : card.right - card.left) / cw), W = cw * z, Hh = ch * z;
            to = kind === 'e' ? box(pic.right + 2.5 - W, (pic.top + pic.bottom - Hh) / 2, pic.right + 2.5, (pic.top + pic.bottom + Hh) / 2) : box(card.right - W - 1, card.bottom - Hh - (Hh < 14 ? 0 : 1), card.right - 1, card.bottom - (Hh < 14 ? 0 : 1)); k = z; small = true; label = null;
          }
          // [BOT-DECIDED] Closed-up tags, and no free place for a bubble at a readable size? Options: tiny print (7 px), over a name, over the panel, or on the own tag. An emoji lies on
          // the card count of its own tag; words would cover the name there, so they wait until there is room. With a reveal in one low row, with room below the hand (cornerOpen), and on low phones when another bubble has found a place, an emoji waits too: places change hands there (takeTurns). The last step, on the own tag, is for other narrow places.
          const own = !to && tagDock && room.three && !q.mine && e.previousElementSibling, t = own && own.matches('.hs3d-badge') && own.getBoundingClientRect(); wait = !!line;
          if (t && t.width && bubKind(e) === 'g') { for (const z of [0.8, 0.7, 0.6, 0.54, GIF_LOW, ...(done.length > list.filter(o => o.mine).length ? [] : [0.5, 0.45])]) if (!to) tryAt(cw, ch, z, true, 0); wait = !to; }   // a GIF can be made out when it is small
          else if (t && t.width) { if (bubKind(e) === 'q' || own.dataset.hsMini === 'n' || room.g.querySelector(':scope > .hs-low') || room.corner || innerHeight <= 350 && done.length) wait = true; else { const z = Math.min(0.9, (t.bottom - t.top + 2.2) / ch); to = box(t.right + 2 - cw * z, (t.top + t.bottom - ch * z) / 2, t.right + 2, (t.top + t.bottom + ch * z) / 2); k = z; small = true; } }
          const turn = kind === 'e' && !q.mine && room.three && panels.length && done.length > list.filter(o => o.mine).length;   // an emoji under 17 px beside a panel: it waits for its turn, unless it does not fit with the other bubbles gone either
          if (!wait && !turn) for (const z of [0.7, 0.6, kind === 'g' && room.three && panels.length ? GIF_LOW : 0.5]) if (!to && !q.mine) tryAt(e.hsSizes.s[0], e.hsSizes.s[1], z, true, 0); else if (!to) tryAt(w, h, z, false, 0);
          // [BOT-DECIDED] Words beside a panel, and between the other bubbles only a place too small for the whole name (81 x 21 px)? Options: cut the name (lane 80), a letter under 66% of its width, or wait. Wait for a turn, like the small emoji above, unless it does not fit with the other bubbles gone either.
          const cutName = (kind === 'q' || kind === 'e' && !rows.low) && whole && room.three && panels.length > 0 && !!label && label.text.includes('\u2026') && done.length > list.filter(o => o.mine).length;
          if (cutName || held && q.rank !== 1 && q.rank !== 3 || underText(to || at) || !to && room.three && !q.mine && panels.length) wait = true;   // never on a panel at the table: it waits for its turn
        }
        e.hsCut = !panels.length && whole && (label ? label.text.includes('\u2026') : !q.mine && away(to || at) || !to && [...names, ...done].some(p => touch(p, at, 0)) || kind === 'g' && !!to && k < GIF_LOW);   // cut, no room for the name or the bubble at all, or only for a GIF that is too small
        if (small && to) { if (!e.dataset.hsBub) e.dataset.hsBub = bubKind(e); } else if (e.dataset.hsBub) delete e.dataset.hsBub; showName(e, to && !wait && label, k);
        const old = e.hsBox; e.toggleAttribute('data-hs-wait', wait); e.hsBox = wait ? null : to || at; e.hsTo = to && { to, k };
        const far = (a, b) => ['left', 'top', 'right', 'bottom'].some(k => Math.abs(a[k] - b[k]) > 8);
        if (q.tag && panels.length && old && e.hsBox && far(old, e.hsBox)) { q.moved = true; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; }   // it moves: hidden until it is laid out there (hs3d-emote-in)
      }
      if (e.hsTo) {   // every frame, because its own top can change
        const { to, k } = e.hsTo;
        // centre of the bubble = its layout centre + translate + scale * its own transform (table view: -50%, -100%)
        const P = (e.offsetParent || room.g).getBoundingClientRect(), m = q.tag ? k : 0, w = e.offsetWidth, h = e.offsetHeight; e.style.transformOrigin = '50% 50%'; e.style.scale = k < 1 ? k.toFixed(2) : ''; shift(e, [(to.left + to.right) / 2 - (P.left + e.offsetLeft + w / 2 - m * w / 2), (to.top + to.bottom) / 2 - (P.top + e.offsetTop + h / 2 - m * h)]);
      } else { shift(e, null); e.style.scale = ''; }
      if (hold && resting && q.rank === 3) q.rank = 1;   // its turn is not counted anew
      rested = rested || resting; resting = false; const look = e.hasAttribute('data-hs-wait') ? '' : (e.dataset.hsBub || '') + (e.hsTo ? e.hsTo.k : ''); if (e.hsLook !== look) { e.hsLook = look; e.hsStill = Date.now(); }
      if (e.hsCut) { if (e.hsFirst && kind === 'g') crampedGif = true; e.hsFirst = true; }
      if (e.hsBox) done.push(e.hsBox); if (!q.mine) noteTurn(q, held); held = held || holds(q, list);
    }
    if (crampedGif && !rested && gifStep < GIF_STEPS.length - 1) gifStep++;   // all GIFs look again in the next frame
    spread = list.some(q => q.e.hsShift || !q.e.hsBox);
  }
  // Words (and GIFs) that wait for room must not run out unseen: the game takes its bubble away after 3.5 seconds, seen or not. So a copy at the player's seat (.hs-kept) takes over as soon as
  // they wait. layoutBubbles() places it like any other bubble, and the table view reads it from the seat (readState). Its 3.5 seconds (keepTime) start when it is seen, and start again if it has to wait for room again.
  // An emoji of the same player goes first: the words step aside and come back for the time they had left (hsLeft), or not at all if that is too short to read.
  // If the emojis do not stop, the words join them after JOIN_MS: one bubble with the newest emoji and the words (data-hs-with), in place of the emoji's own bubble.
  // A GIF does the same, with the emoji on the picture (.hs-mark): the bubble is no larger than the GIF alone. It stands in the middle, so that words in the corners and along all four edges can be read, and is small for 2 of every 3 seconds, so that the middle can be seen too (CSS).
  // [BOT-DECIDED] The same player sends something new while words wait? Options: the new one replaces them, a queue, or by kind. By kind: newer words replace them, an emoji is shown and the words come after it.
  // [BOT-DECIDED] A GIF and one emoji after another? Options: the emoji beside the picture, taking turns, or the emoji on the picture. On the picture: small screens have no room for a wider bubble, and in turns some emojis would be missed.
  // [BOT-DECIDED] One emoji after another? Options: words and emojis take turns, two bubbles side by side, or one bubble with both. One bubble: no emoji is hidden, and there is nothing that could overlap.
  // [BOT-DECIDED] Words had their turn beside an open panel (takeTurns) and make way for another bubble? Options: they are done, turn after turn, or one turn and then in full once there is room. The last one (hsKept, read by noteTurn):
  // after its turn (hsTurn) a copy waits without making others leave, or the same words would take turns until the panel closes.
  const WORDS_MS = 3500;   // as long as the game shows a bubble
  const REST_MS = 1000;    // words with less time left than this count as read
  const JOIN_MS = 3800;    // a little longer than one emoji lasts: a single emoji always stands alone
  const FRAME_MS = 100;    // a frame counts for no more than this: while the table view is built the page stands still for a second, and nobody sees the bubble
  function keepTime(copy) {   // the clock of a copy, in drawn frames. copy.hsIs, set by keepWords(): 'shown' (its time runs), 'waits' (it starts from the beginning, unless it waited only for a moment) or '' (the time stands still)
    let last = performance.now(), waited = 0; const step = () => {
      if (!copy.isConnected) return; const now = performance.now(), dt = Math.min(now - last, FRAME_MS); last = now; waited = copy.hsIs === 'waits' ? waited + dt : 0;
      if (waited > FRAME_MS) copy.hsLeft = WORDS_MS; else if (copy.hsIs === 'shown' && (copy.hsLeft -= dt) <= 0) { copy.remove(); return; }
      for (const a of copy.getAnimations()) { const at = a.effect.getTiming().duration - copy.hsLeft; if (Math.abs(a.currentTime - at) > FRAME_MS) a.currentTime = at; }   // 2D: the fade at the end (hs-kept in the CSS) runs on while the page stands still. It ends with the clock; after an emoji it is only as long as the time that was left
      requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  function keepWords(room, open) {   // open: no panel is in the way
    const now = performance.now();
    for (const seat of oppSeats(room)) {
      const id = seat.getAttribute('data-seat'), game = seat.querySelector(GAME_BUBBLE), kept = seat.querySelector('.hs-kept'), synth = room.three && synthEmotes.filter(q => q.seatId === id).pop();
      if (kept && room.three) kept.removeAttribute('data-hs-wait');   // left over from the 2D view: here the bubble at the table has the mark
      const news = synth || game && bubbleSays(game), emoji = news && news.kind === 'emoji' && news.value;
      const join = v => { kept.toggleAttribute('data-hs-with', !!v); kept.hsEmoji = v; if (kept.hsWords) kept.firstChild.textContent = (v ? v + ' ' : '') + kept.hsWords; else kept.lastChild.textContent = v; };
      if (kept && kept.hasAttribute('data-hs-with')) {
        if (news && !emoji) { kept.remove(); continue; }   // newer words: placed in the next frame
        if (emoji && kept.hsEmoji !== emoji) { join(emoji); continue; }
      } else if (kept && emoji) {
        kept.hsIs = ''; if (kept.hsLeft < REST_MS) { kept.remove(); continue; }
        kept.style.animationDuration = kept.hsLeft + 'ms'; kept.hsAside ||= now;
        if (open && now - kept.hsAside >= JOIN_MS) { join(emoji); kept.toggleAttribute('data-hs-wait', !room.three); }   // 2D: hidden for the one frame until it has its place
        continue;
      }
      const own = kept && (!news || kept.hasAttribute('data-hs-with')), says = own ? bubbleSays(kept) : news, e = room.three ? host.querySelector('.hs3d-emote[data-seat="' + CSS.escape(id || '') + '"]') : own ? kept : game;
      if (!says || !e || !e.offsetWidth || room.three && e.dataset.v !== says.value) { if (own) kept.hsIs = ''; continue; }   // not on the screen (yet)
      const waits = e.hasAttribute('data-hs-wait'); e.hsKept = !!own && !!kept.hsTurn;
      if (own) {   // the copy itself. At the table a bubble that moves cannot be seen for its first 0.1 seconds (hs3d-emote-in in the CSS): that does not count, a few moves would cost half a second
        if (waits) {   // no room (any more): an emoji is shown alone again
          kept.hsIs = 'waits'; kept.hsAside = 0; kept.style.animationDuration = '';
          if (kept.hasAttribute('data-hs-with')) { join(''); if (game && !room.three) game.setAttribute('data-hs-wait', ''); }
        } else { kept.hsIs = room.three && e.getAnimations().some(a => a.animationName === 'hs3d-emote-in') ? '' : 'shown'; kept.hsTurn = true; }
      } else if (!emoji) {
        if (kept) kept.remove();
        if (!waits) continue;
        const copy = document.createElement('div'); copy.className = 'emote-bubble hs-kept b-' + says.kind; copy.setAttribute('aria-live', 'polite'); copy.toggleAttribute('data-hs-wait', !room.three); copy.hsLeft = WORDS_MS;
        const inner = copy.appendChild(document.createElement(says.kind === 'gif' ? 'img' : 'span')); if (says.kind === 'gif') { inner.src = says.value; inner.alt = 'Reaction GIF'; inner.onerror = () => copy.remove(); copy.appendChild(document.createElement('span')).className = 'hs-mark'; } else inner.textContent = copy.hsWords = says.value;
        if (game) game.dataset.hsTaken = ''; for (let i = synthEmotes.length - 1; i >= 0; i--) if (synthEmotes[i].seatId === id) synthEmotes.splice(i, 1);
        seat.append(copy); keepTime(copy);
      }
    }
  }

  // Roulette reveal: largest cards that fit. The heading goes above the cards, or beside them where that makes the cards larger (low screens).
  // [BOT-DECIDED] What may a reveal cover? Options: nothing, seats, hand. Never the hand or the buttons. In the table view never a name tag. In the 2D
  // view the seats fill the sides, so when the free space would give cards under 32 px it may cover seat pictures, and names only as the last step.
  // [BOT-DECIDED] Larger cards on a 320 px high phone? Options: smaller hand, cover tags, or heading beside the cards. Chose the heading at the side, where
  // the words "is flipping for" are left out on the lowest screens (name, colour, counter and result stay); the button keeps its 44 px.
  // [BOT-DECIDED] Heading on narrow screens? Options: two lines of 70 px, one line that cuts the name (lane 8), or two short lines beside the button. Chose the last
  // (hs-duo): it is as low as one line and shows the whole name. "is flipping for" is left out only where it does not fit. Small cards also stand closer together.
  // [BOT-DECIDED] Long names in the heading on the narrowest places? Options: cut them (lane 10), a heading line more, or smaller print and two lines. The last one (fitWho): one line
  // down to 11 px, then two lines of 10 to 9 px in the height of one. A line more would cost a row of cards. With the heading at the side, its column grows for a long name, up to 40 px.
  const SIDE = 124, sideOf = hd => mid(SIDE, Math.ceil(hd.pill + 6 + (hd.who * 0.8 <= SIDE - hd.pill - 6 ? 0 : hd.who * 0.45)), SIDE + 40), gapOf = w => w > 40 ? 6 : w > 30 ? 4 : 3;
  function fitWho(ov) {
    const e = ov.querySelector('.roulette-who'); if (!e) return; const text = document.createRange(); text.selectNodeContents(e);
    ov.classList.remove('hs-who2', 'hs-who3'); ov.style.removeProperty('--hs3d-wf'); if (!ov.matches('.hs-duo, .hs-side, .hs-low')) return;
    const over = () => { const t = text.getBoundingClientRect(), r = e.getBoundingClientRect(); return t.width > r.width + 0.5 || t.height > r.height + 1 + parseFloat(getComputedStyle(e).fontSize) * 0.35; }, size = f => ov.style.setProperty('--hs3d-wf', f + 'px');
    let f = parseFloat(getComputedStyle(e).fontSize); while (over() && f > 11) size(f = Math.max(11, f - 0.5));
    if (over()) { ov.classList.add('hs-who2'); for (size(f = 10); over() && f > 9;) size(f -= 0.5); }
    if (over()) { ov.classList.add('hs-who3'); for (size(f = 10); over() && f > 8;) size(f -= 0.5); }   // breaks inside a word
  }
  // [BOT-DECIDED] 25 cards on the smallest screens? Options: scroll (lane 9), cards of 18 px, or let the rows overlap. Rows overlap: up to a third of a card lies under the next row,
  // so the number or sign in the middle of every card stays whole. Only when the cards would be under 28 px or not all fit.
  // [BOT-DECIDED] Still not all in view (320 px wide, beside another panel)? Options: scroll (lane 11), a "+15" counter, or cards that overlap sideways too. The last one, down to 17 px
  // wide: up to a quarter of a card lies under its right-hand neighbour, the middle stays whole. Scrolling a list of 80 px height hid most of the cards.
  const LAPS = [[0, 0], [0.2, 0], [0.28, 0], [0.34, 0], [0.34, 0.14], [0.34, 0.24]];
  function fitReveal(b, total, hd, pad) {
    const inner = Math.min(680, b.right - b.left) - pad.x - 8; let best = null;
    const grown = sideOf(hd);   // the wider column for a long name, or the usual one where that shows more or clearly larger cards
    for (const mode of ['', 'duo', 'side', ...(grown > SIDE ? ['slim'] : [])]) {
      const slim = mode === 'slim', side = slim || mode === 'side', col = slim ? SIDE : grown, padY = side ? pad.s : pad.y, tall = b.bottom - b.top - padY, duo = mode === 'duo', one = hd.title + hd.meta + 10 <= inner;
      if (!side && duo === one) continue;
      const headH = side ? 0 : (duo ? Math.max(hd.btnH, 44) : Math.max(hd.th, hd.mh)) + pad.gap;
      if (side ? tall < hd.side : inner < 205 || (duo ? hd.pill + 60 + hd.btn + 16 : hd.meta) > inner) continue;
      const rw = inner - (side ? col + 12 : 0), rh = tall - headH - 11; if (rw < 24 || rh < 33) continue;
      let w = 0, lap = 0, sl = 0; const cols = () => sl ? 1 + Math.max(0, Math.floor((rw - w) / (w * (1 - sl)))) : Math.max(1, Math.floor((rw + gapOf(w)) / (w + gapOf(w)))), high = rows => rows * w * 1.5 + (rows - 1) * (lap ? -lap * w * 1.5 : gapOf(w)), need = () => high(Math.ceil(total / cols()));
      let top = null; for ([lap, sl] of LAPS) { if (sl && top.ok) break; w = Math.min(68, Math.floor(rw)); while (w > (sl ? 17 : 22) && need() > rh) w--; const ok = need() <= rh; if (!top || ok && (!top.ok || w > top.w + 1)) top = { w, lap, sl, ok }; if (top.ok && top.w >= 28) break; }
      ({ w, lap, sl } = top); if (!top.ok) lap = sl = 0;
      const fits = top.ok; if (!fits) { w = rh >= 60 ? 24 : mid(22, Math.floor(rh / 1.5), 30); if (rh >= 60) lap = 0.34; }   // too many: the list scrolls, with at least the newest one or two rows in view
      const inView = 1 + Math.max(0, Math.floor((rh - w * 1.5) / (lap ? w * 1.5 * (1 - lap) : w * 1.5 + gapOf(w)))), seen = fits ? 0 : cols() * inView, h = (fits ? need() : Math.min(rh, high(inView))) + 11;   // whole rows
      // no wider than its contents, in steps of 40 px so that it does not twitch when the heading changes
      const cards = sl ? Math.min(total, cols()) * w * (1 - sl) + sl * w : Math.min(total, cols()) * (w + gapOf(w)), line = hd.title + hd.meta + 30, text = side ? cards + col + 12 : duo ? Math.min(inner, Math.max(cards, hd.title + hd.btn + 14)) : Math.max(cards, Math.min(inner, line));
      const width = Math.min(680, b.right - b.left, Math.max(280, Math.ceil((text + pad.x + 14) / 40) * 40));
      if (!best || (fits - best.fits || seen - best.seen || w - best.w - (slim ? 4 : 1)) > 0) best = { col, w, lap: lap * w * 1.5, sl: sl * w, list: h, side, duo, verb: !duo || hd.title + hd.btn + 10 <= Math.min(inner, width - pad.x), width, tall: tall >= 108, fits, seen, height: Math.min(b.bottom - b.top, Math.max(h + headH, side ? (tall >= 108 ? 108 : hd.side) : 0) + padY) };
    }
    return best;
  }
  // the heading alone: who, colour, count, result and button
  function fitHead(b, hd, pad) {
    const w = b.right - b.left, h = Math.max(hd.btnH, 44) + pad.y, inner = Math.min(680, w) - pad.x; if (h > b.bottom - b.top || inner < hd.pill + 60 + hd.btn + 16) return null;
    const verb = hd.title + hd.btn + 10 <= inner; return { w: 0, mini: true, duo: true, side: false, verb, fits: false, seen: 0, width: Math.min(w, 680, Math.max(280, hd.title + hd.btn + 14 + pad.x)), height: h };
  }

  // the whole reveal in one low row (hs-low): name, colour, count and result, then the cards, then the button. Only under a panel that needs the height (underPanel)
  function fitLow(b, total, hd, h) {
    const W = Math.min(680, b.right - b.left), rest = W - LOW_TEXT - hd.btn - (h < LOW_ROW ? 24 : 38), small = window.HeapstormSmallCards; if (b.bottom - b.top < h - 0.5 || rest < 60 || !small) return null;   // 38: edges and gaps (24: under '3l', see the CSS)
    const one = total * 34 <= rest, t = one ? null : small.tile(rest, h - 6, total); if (t && t.size < small.READABLE) return null;
    return { w: one ? 28 : 20, low: true, list: h - 4, fits: true, seen: total, side: false, duo: false, verb: false, print: one ? 99 : t.size, width: one ? Math.min(W, W - rest + Math.max(total, 3) * 34) : W, height: h };   // under 28 px the cards become tiles
  }

  // A reveal together with another panel: the swap prompt, the round-end panel or the emote picker. Both get their own part of the free space, and in the 2D view the
  // seats close up, so nothing lies on anything else. What was placed stays until that panel closes, also when the reveal goes away, so no button moves under a finger.
  // [BOT-DECIDED] Swap choice with a reveal open? Options: reveal on top (lane 9), close the reveal early, or room for both. Room for both. In the 2D view the prompt keeps its
  // title only, because the small seat cards are the Pick buttons; in the table view (no seat cards there) it keeps its list of players.
  // [BOT-DECIDED] Round end with a reveal open, where not all fits? The buttons and the winner always stay, the list of scores scrolls until the reveal closes, and as the last
  // step the reveal shows only its heading (who, colour, count, result, Continue). Then the panel grows upwards: its buttons stay where they are.
  // [BOT-DECIDED] Picker and reveal together? Options: reveal on top (lane 9), close the picker, or both. Both; when there is little room the picker becomes one row that is swiped sideways.
  let pair = null;   // { kind, e, w, h }
  const revealOf = room => room.g.querySelector(':scope > .roulette-overlay');
  function promptOf(room) {
    for (const [kind, q] of [['swap', '.arena > .swap-pick-prompt'], ['end', '.arena > .endpanel'], ['picker', '.bottomseat > .emote-panel']]) { const e = room.g.querySelector(q); if (e && e.offsetWidth) return { kind, e }; }
    return null;
  }
  function dropPair() {
    if (!pair) return; const { e, kind } = pair; pair = null;
    if (kind === 'picker') e.hsPlace = null; else { clearPicks(e); delete e.dataset.hsQ; e.removeAttribute('data-hs-cut'); delete e.dataset.hsTight; delete e.dataset.hsV; for (const k of ['x', 'y', 'b', 'w', 'h', 'f', 's', 't', 'n', 'c']) e.style.removeProperty('--hsq-' + k); }
  }
  // [BOT-DECIDED] Points on a second line in a narrow round-end panel? Options: leave out the rounds and games, wider panel, or smaller print. Smaller print, the same for all rows
  // (down to 12 px names and 10.5 px points), so that each player keeps one line. Only a name that is still too long takes two lines; the points never do.
  function fitScores(e) {
    const rows = [...e.querySelectorAll('.score-row')];
    for (const v of ['0', '1', '2', '3']) { e.dataset.hsFs = v; if (!rows.some(twoLines)) return v; }
    if ((e.dataset.hsV === 'ct' || /^3/.test(e.dataset.hsV)) && shortScores(e)) { e.dataset.hsFs = '4'; if (!rows.some(twoLines)) return '4'; e.dataset.hsFs = '3'; } return '3';
  }
  // [BOT-DECIDED] Two-digit rounds and games too wide even for '3c'? Options: print below 10 px, points on two lines, or shorter text. Shorter text for all rows (print '4'): "1045 pts" for "1045 / 1,000 pts".
  // Points, rounds and games stay. The CSS shows data-hs-short in place of the game's own text, which is not changed. False: there is nothing to leave out.
  function shortScores(e) {
    let any = false; for (const m of e.querySelectorAll('.score-meta')) { const t = m.textContent, s = t.replace(/ \/ [\d,]+ pts/, ' pts'); if (s !== t) any = true; if (m.dataset.hsShort !== s) m.dataset.hsShort = s; } return any;
  }
  const twoLines = r => { const n = r.firstElementChild, t = document.createRange(); t.selectNodeContents(n); return new Set([...t.getClientRects()].map(q => Math.round(q.top / 9))).size > 1 || r.scrollWidth > r.clientWidth + 1; };
  // The largest print at which no button of the swap list needs more than 44 px height, with every name whole and no word broken.
  // [BOT-DECIDED] Long names there? Options: higher buttons (the list scrolled), wider ones (small cards in the reveal), or less text. Less text: "Name (7)" for "⇄ Pick Name (7)" on all buttons (data-hs-names,
  // the title says what to do), down to 10 px; only names still too long then get narrower letters (--hsq-k), and as the last step break inside a word (data-hs-slim).
  function fitPicks(e) {
    const all = clearPicks(e), over = b => b.offsetHeight > 46 || b.scrollWidth > b.clientWidth; writePicks(e);
    for (const [names, f] of [[false, 13], [false, 12], [true, 13], [true, 12], [true, 11], [true, 10]]) { e.toggleAttribute('data-hs-names', names); e.style.setProperty('--hsq-f', f + 'px'); if (!all.some(over)) return f; }
    for (const b of all.filter(over)) { const set = k => b.style.setProperty('--hsq-k', (k * 0.97).toFixed(3)); if (!narrow(() => over(b), set, WORDS)) { b.dataset.hsSlim = ''; narrow(() => over(b), set, NARROW); } }   // 0.97: a little room at the edges
    return 10;
  }
  const titleCells = (e, v) => { const n = e.querySelectorAll('.spp-pick').length, k = v === 'tm' ? 3 : v === 't' && n > 8 ? 5 : 4; e.style.setProperty('--hsq-c', k); e.style.setProperty('--hsq-n', k - n % k); };   // how many columns the list has, and how many of them the title takes
  const writePicks = e => { for (const b of e.querySelectorAll('.spp-pick')) { const t = b.textContent.replace(/^⇄ Pick /, ''); if (b.dataset.hsName !== t) b.dataset.hsName = t; } };
  function clearPicks(e) { const all = [...e.querySelectorAll('.spp-pick')]; e.removeAttribute('data-hs-names'); for (const b of all) { delete b.dataset.hsName; delete b.dataset.hsSlim; b.style.removeProperty('--hsq-k'); } return all; }
  const WIDE = 540, WIDE3 = 520, LOW = ['2c', '3c', 'rt'];   // the widths of the round-end shapes '2c' and '3c'; the shapes that are only used with all scores in view (else the win text would stand on one)
  const LOW_ROW = 48, LEAST_ROW = 46, LOW_TEXT = 100;   // a reveal in one low row: its height (LEAST_ROW: under the shape '3l'; its button keeps 44 px), and the width of its words
  // The reveal has closed, and the scores need more height than there is: the panel grows to the left, with the scores in two columns, or else in three. Its buttons stay where they are.
  const widenEnd = (room, e, r, foot) => widenTo(room, e, r, foot, '2c', WIDE) || widenTo(room, e, r, foot, '3c', WIDE3);   // foot: where its buttons ended with the reveal open
  function widenTo(room, e, r, foot, shape, wide) {
    const css = e.style, was = [e.dataset.hsV, e.dataset.hsFs, css.getPropertyValue('--hsq-w'), css.getPropertyValue('--hsq-x')], spot = () => e.querySelector('.endbtns button').getBoundingClientRect(), first = () => spot().left, x = first(), low = r.bottom - foot, left = r.right - wide;
    if (left < edges(room).L) return false;
    e.dataset.hsV = shape; css.setProperty('--hsq-w', wide + 'px'); css.setProperty('--hsq-x', left + 'px'); css.setProperty('--hsq-h', 'none'); e.dataset.hsFs = fitScores(e); css.setProperty('--hsq-s', first() - x + 'px'); if (shape === '3c') css.setProperty('--hsq-t', Math.max(0, low - (e.getBoundingClientRect().bottom - spot().bottom)) + 'px');
    const cut = [...e.querySelectorAll('.score-row')].some(twoLines) || first() < e.querySelector('h3').getBoundingClientRect().right;
    const at = box(left, r.bottom - e.offsetHeight, r.right, r.bottom); if (!cut && at.top >= room.top + 4 && ![room.hand, ...room.controls, ...boxes('.hs3d-badge', host)].some(b => b && touch(b, at, 0))) return true;
    [e.dataset.hsV, e.dataset.hsFs] = was; css.setProperty('--hsq-w', was[2]); css.setProperty('--hsq-x', was[3]); css.removeProperty('--hsq-s'); css.removeProperty('--hsq-t'); return false;
  }
  // no room to grow sideways (the panel stands beside your hand): the lowest rows in one column ('ct'), when every player keeps one line and all scores fit
  function lowRows(e, r, foot, max) {
    const css = e.style, was = [e.dataset.hsV, e.dataset.hsFs], end = () => e.querySelector('.endbtns button').getBoundingClientRect().bottom; e.dataset.hsV = 'ct'; e.dataset.hsFs = fitScores(e);
    css.setProperty('--hsq-t', Math.max(0, r.bottom - foot - (e.getBoundingClientRect().bottom - end())) + 'px'); if (e.offsetHeight <= max && ![...e.querySelectorAll('.score-row')].some(twoLines)) return;
    [e.dataset.hsV, e.dataset.hsFs] = was; css.removeProperty('--hsq-t');
  }
  // the heights at which the round-end panel ends below a whole row of scores, from all rows to none (a row with a long name can be higher than the others)
  function rowCuts(e, h) {
    const rows = new Map(); for (const r of e.querySelectorAll('.score-row')) { const q = r.getBoundingClientRect(), y = Math.round(q.top); rows.set(y, Math.max(rows.get(y) || 0, q.height)); }
    const cuts = [h]; for (const q of [...rows.values()].reverse()) cuts.push(cuts[cuts.length - 1] - q); return cuts;
  }
  const atFoot = v => ['r', '2', '3'].includes(v[0]);   // round-end shapes with the winner's line at the foot, beside the buttons
  // the sizes a panel can take: { w, h, min (it scrolls below h), cost }
  function pairSizes(room, q) {
    const { e, kind } = q, wide = innerWidth - edges(room).L - edges(room).E;
    if (kind === 'picker') return pickerSizes(e, true).filter(s => s.w <= wide).map((s, i) => ({ ...s, min: s.h, some: s.h, h: Math.max(s.h, s.max || 0), cost: s.v[0] === 'hs-ep-strip' ? e.querySelector('.gif-grid') ? 70 : 170 : i * 5 }));   // 170: all emotes in view are worth more than larger cards
    delete e.dataset.hsTight; delete e.dataset.hsV; const title = titleOnly(kind, room), out = []; e.dataset.hsQ = title ? 'title' : kind; e.style.setProperty('--hsq-h', 'none');
    const inside = q => { const x = e.querySelector(q); return x ? x.offsetHeight : 0; }, cs = getComputedStyle(e), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 4;
    // [BOT-DECIDED] Not all players or scores in view? Options: scroll (lane 11), leave some out, or a lower shape. Swap list: print from 13 down to 10 px, so that every button keeps to 44 px. Round
    // end (data-hs-v): 'c' = rows closer together, 'r' = the winner's line beside the buttons as well, '2' = the scores in two columns too,
    // 'rc' = as 'r', the rows closer still and the bonus points under the winner's line (568x320 with 6 opponents). The usual shape comes first; the buttons keep 44 px.
    // Table view only, for low phones (568x320 with 6 opponents): '2c' = as '2', narrower, the rows and the bonus points as in 'rc'; 'rt' = as 'rc', the lowest rows, only where a name is too long for '2c';
    // '3c' = three columns, the points under each name, the seventh score and the winner's line beside the buttons: for 568x320 with safe areas, where the names take two rows; from eight scores on, the buttons have a row of their own.
    // 2D view only, for low phones: '3n' = as '3c', narrower, in two columns, beside the closed-up seats and only where not all scores are in view otherwise (underPanel).
    // '3l' = as '3n', the lowest rows, only where '3n' is too high: 568x320 with safe areas and 6 opponents, and without them with 7, when all names are 10 px or more (the last two scores then stand beside the buttons).
    // '3s' = your own score and the winner above the buttons, the other scores on the seat cards: when a name on the closed-up seats would be under 10 px, 7 opponents with safe areas, 8 and 9 (scoresOnSeats, not in this list).
    // Swap choice in the 2D view: 'low' = the title on two lines, 4 px lower, only beside a reveal in one low row (besideTitle).
    // Swap list: 't' = four columns (five for nine players, so that two rows are enough) with the title in the first cell, only above a reveal in one low row (underPanel) or below short tags (tagShort). 'tn' = four columns, narrower, 'tm' = with three columns: only where the usual shapes do not show the whole list, or leave the reveal cards under 28 px (844x390 with 9 opponents and long names).
    const shapes = title ? [[0, ''], [200, ''], [150, ''], [150, 'low']] : kind === 'swap' ? [...[460, 700, 580, 400, 360, 304, 250, 200].map(w => [w, '']), ...(room.three ? [[WIDE3, 't'], [400, 'tn'], [360, 'tn'], [304, 'tm']] : [])] : [...[460, 380, 320, 290, 270].flatMap(w => [[w, ''], [w, 'c']]), [540, 'r'], [460, 'r'], [410, 'r'], [460, 'rc'], [410, 'rc'], [720, '2'], [620, '2'], ...(room.three ? [[WIDE, '2c'], [400, 'rt'], [380, 'rt'], [WIDE3, '3c']] : innerHeight <= 350 ? [440, 426, 412].flatMap(w => [[w, '3n'], [w, '3l']]) : [])];
    for (const [w, v] of shapes) {
      if (w > wide || v === 'rt' && out.some(s => s.v === '2c')) continue; e.style.setProperty('--hsq-w', w ? w + 'px' : 'max-content'); if (v) e.dataset.hsV = v; else delete e.dataset.hsV; if (v[0] === 't') titleCells(e, v); const fs = kind === 'end' ? fitScores(e) : kind === 'swap' && !title ? fitPicks(e) : '', ow = Math.ceil(e.getBoundingClientRect().width); if (ow > wide) continue;
      const foot = atFoot(v);
      if (foot) { const t = e.querySelector('h3'); if (t && (t.scrollHeight > 58 || t.scrollWidth > t.clientWidth + 1) || '23'.includes(v[0]) && fs >= '3' && [...e.querySelectorAll('.score-row')].some(twoLines)) continue; }
      const h = e.offsetHeight;
      const row = e.querySelector('.endbtns'); if (row && [...row.children].reduce((n, b) => n + b.offsetWidth + 5, 0) > row.clientWidth + 5) continue;   // its buttons need the width
      // round end: at least one score in view, or (tight) only the winner and the buttons, without a strip of cut-off scores
      const base = title ? h : Math.min(h, pad + (kind === 'end' ? (foot ? 0 : inside('h3')) + inside('.endbtns') : inside('.spp-title') + 78)), cuts = kind === 'end' ? rowCuts(e, h) : null, some = cuts && h > base + 28 ? Math.min(...cuts.filter(c => c >= base + 28)) : h; let min = base;
      if (kind === 'end') { e.dataset.hsTight = ''; min = Math.min(h, e.offsetHeight); delete e.dataset.hsTight; }
      const grid = kind === 'swap' && !title && !v && e.querySelector('.spp-btns'), cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 1, holes = grid ? (cols - grid.childElementCount % cols) % cols : 0;
      if (v === 'c' && out.length && out[out.length - 1].at === w) out[out.length - 1].full = h;   // full: the height with all scores, rows closer together
      out.push({ w: ow, h, min, some, fs, v, at: w, full: h, cuts, cost: holes * 3 + (kind === 'end' ? [460, 380, 320, 290, 270].indexOf(w) * 4 + 4 + (v === 'c' ? 6 : v === 'rc' ? 20 : v === 'rt' ? 24 : v === '3c' ? 30 : v ? 14 : 0) : out.length * 4) + (kind === 'swap' ? title ? 0 : (13 - fs) * 3 : (+fs || 0) * 3) });
    }
    delete e.dataset.hsV; return out;
  }
  // [BOT-DECIDED] Low phones, and not all scores (or players to swap with) in view while a reveal is open? Options: scroll (lane 11), points on the name tags, fewer facts in the scores, or the reveal in one low row.
  // One low row under the whole panel: all scores stay whole, all cards stay in view as tiles, and nothing moves when the reveal closes.
  function underPanel(room, sizes, rv, obs, c, shapes = ['3c', 't']) {
    const fixed = [room.hand, ...room.controls, ...obs], floor = room.hand ? room.hand.top : edges(room).floor, row = shapes.includes('3l') ? LEAST_ROW : LOW_ROW; let best = null;
    for (const s of sizes.filter(s => shapes.includes(s.v))) for (const b of freeBoxes(room, fixed, 5)) for (const y of rv ? [b.bottom, floor - row - 10 - s.h / 2] : [0]) {   // as low as it goes, or just above the row; without a reveal at the top, so that the win text has room below
      const at = seatIn(b, s.w, s.h, c.x, y); if (!at) continue;
      if (!rv) { if (!best) best = { v: 100, s, at }; continue; }   // no reveal open: the panel alone
      for (const r of freeBoxes(room, [...fixed, at], 5, 46)) { const f = r.top > at.top && fitLow(r, rv.total, rv.hd, row), v = f && f.print; if (f && (!best || v > best.v + 0.5)) best = { v, s, f, later: true, at, show: seatIn(r, f.width, f.height, c.x, r.top) }; }
    }
    return best;
  }
  // [BOT-DECIDED] Swap choice in the 2D view on low phones, 7 to 9 opponents, a reveal open? Options: the heading of the reveal alone (lane 9), smaller Pick cards, or the reveal in one low row beside the
  // title. The last one, only where the heading alone would be left: all cards are in view as tiles, and the seat cards keep their 44 px.
  function besideTitle(room, sizes, rv, obs, c) {
    const fixed = [room.hand, ...room.controls, ...obs]; let best = null;
    for (const s of sizes) for (const b of freeBoxes(room, fixed, 5)) for (const x of [b.left, b.right]) {
      const at = seatIn(b, s.w, s.h, x, b.top); if (!at) continue;
      for (const r of freeBoxes(room, [...fixed, at], 5, 46)) { const f = fitLow(r, rv.total, rv.hd, LOW_ROW), v = f && 950 + Math.min(f.print, 40) - s.cost / 10; if (f && (!best || v > best.v)) best = { v, s, f, later: true, at, show: seatIn(r, f.width, f.height, c.x, r.top) }; }   // 950: between the heading alone and a reveal in its usual shape
    }
    return best;
  }
  // Low phones in the 2D view with so many players, or such long names, that seats, scores and a reveal do not fit beside each other: every score stands on the player's own closed-up seat card (data-hs-pts, drawn by the
  // CSS), and the panel (shape '3s') keeps your own score, the winner's line and the buttons. The seats stand in two columns of four on the left, a ninth one above the panel; the low row under
  // them belongs to the reveal and stays free without one, so nothing moves when it closes. Null when it does not fit: then the seats are as before.
  function scoresOnSeats(room, e, rv) {
    const list = oppSeats(room), arena = room.g.querySelector('.arena'), n = list.length, G = 4; if (docked || !arena || !room.hand || !n || n > 9 || !matchScores(e, list)) return null;
    const { L, E } = edges(room), R = innerWidth - E, top = room.top + 4, floor = room.hand.top - 5, row = floor - LEAST_ROW, A = arena.getBoundingClientRect(), css = e.style, rows = [...e.querySelectorAll('.score-row')];
    const inRow = room.controls.filter(r => r.top < floor && r.bottom > row), from = Math.max(L, ...inRow.filter(r => r.left < innerWidth / 2).map(r => r.right + 5)), to = Math.min(R, ...inRow.filter(r => r.left >= innerWidth / 2).map(r => r.left - 5));
    const f = rv && fitLow(box(from, row, to, floor), rv.total, rv.hd, LEAST_ROW); if (rv && !f) return null;
    const no = () => { undock(room); delete e.dataset.hsV; return null; }; e.dataset.hsV = '3s'; css.setProperty('--hsq-h', 'none'); css.setProperty('--hsq-w', 'max-content');
    const w = Math.max(190, [...e.querySelector('.endbtns').children].reduce((s, b) => s + b.offsetWidth + 5, 7)), W = Math.floor((R - L - w - 2 * G) / 2); css.setProperty('--hsq-w', w + 'px');   // 7: the edges of the panel, less one gap
    docked = { w: innerWidth, h: innerHeight, n, mode: dockMode(room), low: 2, gap: G }; list.forEach((s, i) => { s.dataset.hsLow = 2; s.dataset.hsDock = 's'; s.style.setProperty('--hsd-w', (i === 2 && n > 8 ? w : W) + 'px'); });
    // the points without the goal where they would be too long, the same for all
    let fs = '0'; for (const short of [false, true]) {
      if (short) shortScores(e); e.dataset.hsFs = fs = short ? '4' : '0'; writeScores(e);
      if (!list.some(ptsCut) && !rows.some(r => r.hasAttribute('data-hs-me') && twoLines(r))) break; if (short) return no();
    }
    const H = list[0].offsetHeight, extra = n > 8 ? 1 : 0, lines = Math.ceil((n - extra) / 2), high = e.offsetHeight, y0 = top + extra * (H + 2); if (Math.max(top + lines * (H + G) - G, y0 + high) > row - 2) return no();
    list.forEach((s, i) => {   // from left to right, from the top down; with nine the third one stands above the panel
      const k = extra && i > 2 ? i - 1 : i, third = extra && i === 2, x = third ? R - w : L + (k % 2) * (W + G), y = third ? top : top + (k >> 1) * (H + G);
      s.style.setProperty('--hsd-x', (x - A.left).toFixed(1) + 'px'); s.style.setProperty('--hsd-y', (y - A.top).toFixed(1) + 'px');
    });
    fitNames(list); readSeats(room);
    return { v: 100, s: { v: '3s', w, h: high, some: high, fs }, f, later: true, at: box(R - w, y0, R, y0 + high), show: f && seatIn(box(from, row, to, floor), f.width, f.height, (from + to) / 2, row) };
  }
  // finds the row of each player in the scores (the game sorts them): by name, and among equal names by points. False when a player has none
  function matchScores(e, list) {
    const name = t => t.replace(/^🤖 | (🏆|⛈)/gu, '').trim(), left = [...e.querySelectorAll('.score-row')], pts = s => parseInt(s, 10);
    left.forEach(r => { delete r.dataset.hsMe; r.hsSeat = null; });
    for (const s of list) {
      const who = name(s.querySelector('.oname').textContent), same = left.filter(r => name(r.firstElementChild.textContent) === who), p = pts((s.querySelector('.oscore') || {}).textContent), r = same.find(r => pts(r.querySelector('.score-meta').textContent) === p) || same[0];
      if (!r) return false; r.hsSeat = s; left.splice(left.indexOf(r), 1);
    }
    left.forEach(r => { r.dataset.hsMe = ''; }); return true;   // what is left is your own
  }
  // is the score wider than its card? Measured by itself: an emote bubble on the card would count in scrollWidth
  function ptsCut(s) { const css = getComputedStyle(s, '::after'), t = s.dataset.hsPts; pen.font = css.fontWeight + ' ' + css.fontSize + ' ' + css.fontFamily; return s.querySelector('.nameplate').offsetLeft + pen.measureText(t).width + t.length * (parseFloat(css.letterSpacing) || 0) > s.clientWidth; }
  function writeScores(e) {
    const short = e.dataset.hsFs === '4'; for (const r of e.querySelectorAll('.score-row')) { const s = r.hsSeat; if (!s) continue; const m = r.querySelector('.score-meta'), t = short ? m.dataset.hsShort : m.textContent; if (s.dataset.hsPts !== t) s.dataset.hsPts = t; s.toggleAttribute('data-hs-won', r.classList.contains('winner')); }
  }
  function pairUp(room, q, rv) {
    dropPair(); const { e, kind } = q, picker = kind === 'picker', sizes = pairSizes(room, q), fixed = [room.hand, ...room.controls], c = tableMid(room), memo = new Map();
    const dirs = kind === 'swap' ? ['top', 'left', 'right'] : kind === 'end' ? ['bottom', 'right', 'left'] : ['bottom', 'right', 'left', 'top'], G = 5;
    const fit = b => { const k = Math.floor(b.right - b.left) + 'x' + Math.floor(b.bottom - b.top); if (!memo.has(k)) memo.set(k, fitReveal(b, rv.total, rv.hd, rv.pad) || fitHead(b, rv.hd, rv.pad)); return memo.get(k); };
    const foot = s => kind === 'end' && atFoot(s.v);   // the winner's line at the foot lies on the last score when not all fit: the win text would stand on that score
    const later = (s, bh) => kind !== 'end' || s.full <= bh;   // round end: room for all scores once the reveal has closed, without moving the buttons
    let compact = false;   // the swap list may take the shapes 'tn' and 'tm'
    const solve = (obs, any) => {   // any: the swap list may take the shape 't' as well
      let best = null; const size = b => (b.right - b.left) * (b.bottom - b.top);
      for (const b of freeBoxes(room, [...fixed, ...obs], 5).sort((p, q) => size(q) - size(p)).slice(0, 6)) for (const s of sizes) {
        const bw = b.right - b.left, bh = b.bottom - b.top; if (s.v === 't' && !any || !compact && ['tn', 'tm'].includes(s.v) || ['3n', '3l', 'low'].includes(s.v) || s.w > bw || s.min > bh || LOW.includes(s.v) && s.h > bh || rv && (s.v === '2c' || s.v === '3c')) continue;   // these two with a reveal open would take the bubbles' room: the panel widens when the reveal closes (widenEnd)
        let tall = Math.min(s.h, bh); if (s.cuts && tall < s.h) tall = Math.max(Math.min(tall, s.some), ...s.cuts.filter(c => c <= tall));   // whole rows of scores
        if (!rv) { const at = seatIn(b, s.w, tall, c.x, titleOnly(kind, room) ? b.top : c.y), v = 1000 - s.cost - 250 * (1 - tall / s.h) - (tall < s.h - 1 ? 60 : 0) - (tall < s.some ? 200 : 0) - (tall < s.h - 1 && foot(s) ? 200 : 0); if (!best || v > best.v) best = { v, s, at }; continue; }
        for (const h of new Set([tall, Math.min(tall, s.some), s.min])) for (const dir of dirs) {
          const across = dir === 'left' || dir === 'right'; let part, rest;
          if (dir === 'top') { part = box(b.left, b.top, b.right, b.top + h); rest = box(b.left, part.bottom + G, b.right, b.bottom); }
          else if (dir === 'bottom') { part = box(b.left, b.bottom - h, b.right, b.bottom); rest = box(b.left, b.top, b.right, part.top - G); }
          else if (dir === 'left') { part = box(b.left, b.top, b.left + s.w, b.bottom); rest = box(part.right + G, b.top, b.right, b.bottom); }
          else { part = box(b.right - s.w, b.top, b.right, b.bottom); rest = box(b.left, b.top, part.left - G, b.bottom); }
          if (rest.right - rest.left < 60 || rest.bottom - rest.top < 40) continue; const f = fit(rest); if (!f) continue;
          const v = 1000 + (f.mini ? kind === 'swap' ? -300 : -150 : (f.fits ? 100 : 70 * f.seen / rv.total - 20) + Math.min(f.w, 40) * 3 - Math.max(0, 28 - f.w) * 6) - s.cost - (kind === 'swap' ? 500 : 60) * (1 - h / s.h) - (h < s.some ? 40 : 0) - (kind === 'swap' && h < s.h - 1 ? 100 : 0) - (later(s, bh) ? 0 : 90);
          if (!best || v > best.v) best = { v, s, f, later: later(s, bh), at: seatIn(part, s.w, h, picker ? innerWidth : c.x, kind === 'end' || picker ? b.bottom : across ? c.y : b.top), show: seatIn(rest, f.width, f.height, c.x, c.y) };
        }
      }
      return best;
    };
    const good = r => r && (rv ? r.later && !(picker && r.s.v[0] === 'hs-ep-strip') && r.f.fits && r.f.w >= 28 && r.at.bottom - r.at.top >= r.s.some : r.at.bottom - r.at.top >= r.s.h - 1); let best = null, level = 0;
    const besideTags = () => {   // beside the tags, else with the tags closed up, else over them
      undockTags(room); level = 0; best = solve(room.names);
      if (!good(best)) {
        const rows = tagRows(room), r = rows && solve(rows), o = r && good(r) ? null : solve([]), free = o && !findPlaces(room, [o.at, o.show].filter(Boolean)).lost;   // o: over some tags, when each of them finds a free spot beside the panels
        if (free && o.v > Math.max(best ? best.v + 60 : 0, r ? r.v + 25 : 0)) { best = o; level = 3; } else if (r && (!best || r.v > best.v + 15)) { best = r; dockTags(room, rows); }
      }
    };
    if (room.three) {
      const whole = () => best && best.at.bottom - best.at.top >= best.s.h - 1; besideTags();
      if (rv && !picker && innerHeight <= 350 && !whole()) {
        let o = underPanel(room, sizes, rv, room.names, c); if (!o && !tagDock) { const rows = tagRows(room); o = rows && underPanel(room, sizes, rv, rows, c); if (o) dockTags(room, rows); }
        if (o) { best = o; level = 0; }
      }
      if (!picker && innerHeight <= 350 && !whole()) {   // still not all in view: one row of short tags
        const rows = tagShort(room), o = rows && (rv ? underPanel(room, sizes, rv, rows, c) : solve(rows, true)); if (o && o.at.bottom - o.at.top >= o.s.h - 1) { best = o; level = 0; dockTags(room, rows); }
      }
      if (kind === 'swap' && (!whole() || rv && best.f.w < 28 && innerHeight > 350)) { compact = true; besideTags(); }   // last: on low phones the reveal in one low row and the short tags keep its card numbers larger
      if (!best) { best = solve([]); level = 3; }
    } else {
      // [BOT-DECIDED] Round-end panel over the seats in the 2D view? Options: leave it there (the game's own design, lane 11), a smaller panel, or the seats closed up at the edge as with a long
      // reveal. Beside open seats where all scores fit there, else the seats close up, in one line each where the scores or the reveal's cards need the room. Picture, name and count stay.
      if (kind !== 'swap') best = solve(room.seats);
      const swapAt = obs => { const r = solve(obs); return rv && kind === 'swap' && (!r || r.f.mini) && besideTitle(room, sizes, rv, obs, c) || r; }, seatsAt = at => { const r = swapAt(at); return r ? r.v : 0; };
      if (!good(best)) {
        let top = null; const enough = r => good(r) || rv && kind === 'swap' && r;
        for (const low of [0, 1, 2]) {
          if (dock(room, seatsAt, [], low)) { const r = swapAt(room.seats); if (r && (!top || r.v > top.v + 12)) top = { v: r.v, low }; if (enough(r)) break; undock(room); }
          if (kind === 'swap') break;
        }
        if (!docked && top) dock(room, seatsAt, [], top.low);
        if (docked) best = swapAt(room.seats); else if (kind === 'swap') best = null;
      }
      const allIn = best && best.at.bottom - best.at.top >= best.s.h - 1;
      if (kind === 'end' && innerHeight <= 350 && (!allIn || smallNames(room))) {   // all scores in view, above a reveal in one low row when one is open, with the seats closed up for that, and no name under 10 px; else as it was
        const was = docked && docked.low, under = (at, v) => underPanel(room, sizes, rv, at, c, [v]); undock(room);
        const inPanel = () => ['3n', '3l'].find(v => [0, 1, v === '3l' ? 3 : 2].some(low => dock(room, at => { const o = under(at, v); return o ? o.v : 0; }, [], low)));
        let v = !allIn && inPanel(), on = null;
        if (!v || smallNames(room)) { undock(room); on = scoresOnSeats(room, e, rv); if (on) v = null; else if (v) v = inPanel(); }   // the scores leave the panel when a name would be under 10 px beside it
        if (v) { best = under(room.seats, v); level = 0; } else if (on) { best = on; level = 0; } else if (was !== null) dock(room, seatsAt, [], was);
      }
      if (!best && kind !== 'swap') { best = solve([]); level = 3; }
    }
    pair = { kind, e, w: innerWidth, h: innerHeight, three: room.three, grown: !rv, around: aroundOf(room) };
    if (!best) { if (docked) undock(room); dropPair(); return null; }
    const a = best.at;
    if (picker) placePicker(e, best.s, a);
    else {
      const set = (k, v) => e.style.setProperty('--hsq-' + k, v + 'px'); if (best.s.v) e.dataset.hsV = best.s.v; set('w', best.s.w); if (kind === 'swap' && best.s.fs) { if (best.s.v) titleCells(e, best.s.v); fitPicks(e); } set('h', Math.floor(a.bottom - a.top + 0.01)); set('x', a.left);
      if (kind === 'end') { e.dataset.hsFs = best.s.fs; e.toggleAttribute('data-hs-tight', a.bottom - a.top < best.s.some - 1); set('b', innerHeight - a.bottom); } else set('y', a.top);
      const cut = () => { const l = e.querySelector('.spp-btns > :last-child'); e.toggleAttribute('data-hs-cut', !!l && l.getBoundingClientRect().bottom > e.getBoundingClientRect().bottom + 1); }; cut();   // more below: faded edge
      if (!e.hsCut) { e.hsCut = true; e.addEventListener('scroll', cut, { passive: true }); }
    }
    return { ...best.f, at: best.show, level };
  }
  const titleOnly = (kind, room) => kind === 'swap' && !room.three;
  // does the panel stand well where the game itself puts it?
  const standsFree = (room, q, r) => r.top >= room.top && r.bottom <= innerHeight && !(q.kind === 'end' && q.e.scrollHeight > q.e.clientHeight + 1) && ![room.hand, ...room.controls, ...room.seats].some(s => s && touch(s, r, 0));
  // the swap prompt without a reveal, and the round-end panel after the reveal has closed
  const aroundOf = room => [room.hand, ...room.controls].filter(Boolean).map(flat4).join('|');
  function layoutPrompt(room) {
    // low phones, 2D: the scores were placed while your hand or the buttons were still on their way (the phone was just turned): place them again
    if (pair && pair.kind === 'end' && !room.three && innerHeight <= 350 && pair.around !== aroundOf(room)) { const rv = revealOf(room); undock(room); pair.e.hsTried = ''; dropPair(); if (rv) rv.hsPlace = null; }
    if (pair && (!pair.e.isConnected || pair.w !== innerWidth || pair.h !== innerHeight || pair.three !== room.three)) { if (docked && docked.mode !== 'pop') undock(room); dropPair(); }
    if (revealOf(room)) return; const q = promptOf(room);
    if (pair) {
      if (pair.kind === 'end' && !pair.grown && pair.e.dataset.hsV !== '3s') {   // upwards, as far as the scores need; in the table view only up to the tags, which close up when that is not enough
        pair.grown = true; const { e } = pair, r = e.getBoundingClientRect(), low = e.querySelector('.endbtns button').getBoundingClientRect().bottom; delete e.dataset.hsTight; e.style.setProperty('--hsq-h', 'none'); const need = e.offsetHeight;
        const space = () => r.bottom - 4 - Math.max(room.top, ...[...room.controls, ...room.seats.filter(s => !touch(s, r, 0))].filter(c => c.top < r.top && c.left < r.right && c.right > r.left).map(c => c.bottom));
        if (room.three && !tagDock && space() < need) { const rows = tagRows(room); if (rows && !rows.some(q => touch(q, r, 0))) dockTags(room, rows); }
        const max = Math.floor(Math.max(r.bottom - r.top, space())); if (need > max && !e.dataset.hsV) { e.dataset.hsV = 'c'; e.dataset.hsFs = fitScores(e); }   // rows closer together: the buttons stay where they are
        const wider = e.offsetHeight > max && room.three && widenEnd(room, e, r, low); if (!wider && e.offsetHeight > max && room.three) lowRows(e, r, low, max);
        const high = e.offsetHeight, foot = e.querySelector('.endbtns').getBoundingClientRect().top, cuts = [...e.querySelectorAll('.score-row')].map(q => foot - q.getBoundingClientRect().bottom).filter(d => d >= high - max);   // cuts: how much lower the panel is when it ends below each row
        if (wider) e.style.setProperty('--hsq-h', e.offsetHeight + 'px');
        else e.style.setProperty('--hsq-h', (high > max && cuts.length ? high - Math.min(...cuts) : max) + 'px');   // whole rows of scores
      }
      if (pair.kind === 'end' && pair.e.dataset.hsFs === '4') shortScores(pair.e); if (pair.e.dataset.hsV === '3s') writeScores(pair.e); if (pair.e.hasAttribute('data-hs-names')) writePicks(pair.e);   // in case the scores or card counts change while the panel is open
      if (pair.kind === 'end') { const st = room.g.querySelector('.arena > .status'), r = st && st.getBoundingClientRect(); if (st) st.toggleAttribute('data-hs-under', [pair.e.getBoundingClientRect(), ...room.controls].some(b => touch(r, b, 0))); }
      return;
    }
    room.g.querySelector('.status[data-hs-under]')?.removeAttribute('data-hs-under');
    if (!q || q.kind === 'picker' || room.tv) return; const end = q.kind === 'end', key = [innerWidth, innerHeight, room.three].join(); if (q.e.hsTried === key) return;
    if (end) fitScores(q.e);
    // [BOT-DECIDED] The round-end panel without a reveal? On a 320x568 phone "Next Hand" lay below the edge of the panel, under the player's own controls. It is now placed like the others when
    // its list does not fit, or when it touches the hand, a button or a seat (table view: a name tag).
    if (standsFree(room, q, q.e.getBoundingClientRect())) return;
    q.e.hsTried = key; pairUp(room, q, null);
  }
  function layoutReveal(room) {
    const ov = revealOf(room); if (!ov) return;
    const strip = ov.querySelector('.roulette-strip'), head = ov.querySelector('.roulette-head'), title = ov.querySelector('.roulette-title'), meta = ov.querySelector('.roulette-meta'), cards = ov.querySelector('.roulette-cards');
    if (!strip || !head || !title || !meta || !cards) return;
    // the total is known from the start ("3 / 12"), so the size does not change while cards are flipped
    const total = Math.max(1, +((ov.querySelector('.roulette-count') || {}).textContent || '').split('/')[1] || cards.childElementCount);
    const q = promptOf(room), sig = [total, innerWidth, innerHeight, room.three, title.textContent.length, q && q.kind + !!q.e.querySelector('.gif-grid')].join(), old = ov.hsPlace;
    // [BOT-DECIDED] A reveal that is still open when the round ends? Options: close it, wait, or move it. Moved off the round-end panel, or, where there is no room
    // beside it, off its buttons: "Next Hand" works at once and the last cards can still be seen.
    const fixed = [room.hand, ...room.controls, ...room.endBtns], inWay = l => [...fixed, ...l].filter(Boolean);
    if (!old || old.sig !== sig || old.retry && performance.now() > old.retry || inWay(old.level === 0 ? room.seats : []).some(r => touch(r, old.at, 0))) {
      ov.classList.remove('hs-side', 'hs-duo', 'hs-noverb', 'hs-mini', 'hs-low'); ov.classList.add('hs-measure');
      const cs = getComputedStyle(strip), px = v => parseFloat(v) || 0, badge = meta.querySelector('.roulette-badge') ? 0 : 56;   // room for the HIT or KO sign that comes last
      const pad = { x: px(cs.paddingLeft) + px(cs.paddingRight) + 2, y: px(cs.paddingTop) + px(cs.paddingBottom) + 2, gap: px(cs.rowGap) }; pad.s = Math.min(pad.y, 8);   // 3 px above and below with the heading at the side (CSS)
      const hd = { title: title.offsetWidth, th: title.offsetHeight, meta: meta.offsetWidth + badge, mh: meta.offsetHeight, side: 82, who: (title.querySelector('.roulette-who') || {}).offsetWidth || 0, pill: (title.querySelector('.roulette-color-pill') || {}).offsetWidth || 60, btn: 64, btnH: 0 };
      const btn = meta.querySelector('.roulette-btn'); if (btn) { hd.btn = Math.max(76, btn.offsetWidth); hd.btnH = btn.offsetHeight; }   // 76: "Continue" follows "Skip"
      ov.classList.remove('hs-measure');
      const pk = q && q.kind === 'picker' ? q.e : null, loose = pk && !docked && !pair && pk.hsPlace;   // the picker stands beside open seats
      dropPair(); undockTags(room); if (docked) { undock(room); if (pk) pk.hsPlace = null; }   // choose again: another reveal can need other places
      const c = tableMid(room);
      const place = (obs, level) => {
        // seats in one column: the panel goes to the other side, so emote bubbles have room beside their seat
        let top = null; const x = !docked || level ? c.x : obs.every(r => r.right < innerWidth / 2) ? innerWidth : obs.every(r => r.left > innerWidth / 2) ? 0 : c.x;
        for (const b of freeBoxes(room, inWay(obs), 6)) {
          const f = fitReveal(b, total, hd, pad); if (!f) continue;
          const at = seatIn(b, f.width, f.height, x, c.y); if (!at) continue;
          const size = (b.right - b.left) * (b.bottom - b.top), more = top && (f.fits - top.fits || f.seen - top.seen || f.w - top.w || (f.fits ? top.at.far - at.far : size - top.size));
          if (!top || more > 0) top = { ...f, at, level, size };
        }
        return top;
      };
      let best = null; const qBox = q && (pk ? loose && loose.at : q.e.getBoundingClientRect());
      if (q) {   // beside the other panel as it is, else both together in the free space
        const clear = qBox && (pk ? qBox.top >= room.top && ![room.hand, ...room.controls, ...room.seats].some(r => r && touch(r, qBox, 0)) : standsFree(room, q, qBox));
        // [BOT-DECIDED] 2D swap choice, and the reveal fits beside the list only with small cards? Options: small cards beside open seats, or the seats closed up. Closed up below 56 px: the cards are twice as large there, and each seat keeps its Pick button.
        best = clear ? place([qBox, ...room.seats], 0) : null; if (best && !(best.fits && best.w >= (titleOnly(q.kind, room) ? 56 : 32))) best = null;
        if (!best) best = pairUp(room, q, { total, hd, pad });
      }
      const paired = !!best;
      if (!best) best = room.end ? place([room.end, ...room.seats], 3) : place(room.seats, 0);
      if (!paired && room.end && !(best && best.fits && best.w >= 32)) best = place([room.end], 3) || place([], 3);
      const worth = q => q ? (q.fits ? 1000 : q.seen) + q.w : 0;
      if (!paired && room.three && !(best && best.fits)) {   // table view, not all cards fit: with the tags closed up (only then: the place it takes is where emote bubbles go)
        const rows = tagRows(room), q = rows && place([...(room.end ? [room.end] : []), ...rows], 0); if (worth(q) > worth(best)) { best = q; dockTags(room, rows); }
      }
      // the seats close up; lower cards (28 px, 22 px) only where closing up does not get all cards of the reveal in view otherwise: 568x320 with safe areas and 7 to 9 opponents. Open seats with room for tiny cards only do not end the search: a reveal of 3 cards then looks like one of 14
      if (!paired && !room.three && !room.end && !(best && best.fits && best.w >= 32)) {
        const value = at => worth(place(at, 0)); let kept = -1;
        for (const low of [0, 1, 2]) {
          if (kept >= 0 && best.fits) break;
          const q = dock(room, value, [], low) && place(room.seats, 0); if (worth(q) > worth(best)) { best = q; kept = low; } undock(room);
        }
        if (kept >= 0) dock(room, value, [], kept);
      }
      if (!best && !room.three) {   // not even then: the place that covers the fewest names, and those step aside
        const sizes = freeBoxes(room, inWay([]), 6).map(b => fitReveal(b, total, hd, pad)).filter(Boolean).map(f => ({ w: f.width, h: f.height, cost: (f.fits ? 0 : 1500) + (68 - f.w) * 6, f })), at = leastHiding(room, sizes, c.x, c.y);
        if (at) best = { ...at.s.f, at, level: 2 };
      }
      if (!best) { const at = box(8, room.top + 4, innerWidth - 8, Math.max(room.top + 120, (room.hand ? room.hand.top : innerHeight) - 6)); best = { w: 24, side: false, fits: false, at, level: 2, retry: old && old.tries > 8 ? 0 : performance.now() + 300, tries: (old && old.tries || 0) + 1 }; }   // hand and tags can still be moving, for example after the phone was turned: look again
      ov.hsPlace = { ...best, sig }; cards.dataset.n = '';   // scroll to the newest card again
      const a = best.at;
      Object.assign(ov.style, { top: Math.floor(a.top) + 'px', bottom: Math.floor(innerHeight - a.bottom) + 'px', left: Math.floor(a.left) + 'px', right: Math.floor(innerWidth - a.right) + 'px' });
      ov.style.setProperty('--hs3d-rc', best.w + 'px'); ov.style.setProperty('--hs3d-rg', (best.sl ? 0 : gapOf(best.w)) + 'px'); ov.style.setProperty('--hs3d-sl', (best.sl || 0).toFixed(1) + 'px');
      ov.style.setProperty('--hs3d-lap', (best.lap || 0).toFixed(1) + 'px'); ov.style.setProperty('--hs3d-rh', best.fits || best.mini || !best.list ? 'none' : best.list + 'px');
    }
    ov.classList.toggle('hs-low', !!ov.hsPlace.low); ov.classList.toggle('hs-side', !!ov.hsPlace.side); ov.classList.toggle('hs-duo', !!ov.hsPlace.duo); ov.classList.toggle('hs-noverb', !!ov.hsPlace.duo && !ov.hsPlace.verb); ov.classList.toggle('hs-tall', !!ov.hsPlace.tall);
    const who = title.textContent; if (ov.hsWho !== ov.hsPlace || ov.hsWhoText !== who) { ov.hsWho = ov.hsPlace; ov.hsWhoText = who; ov.style.setProperty('--hs3d-side', (ov.hsPlace.col || SIDE) + 'px'); fitWho(ov); }
    ov.classList.toggle('hs-pair', !!pair); ov.classList.toggle('hs-lap', !!ov.hsPlace.lap); ov.classList.toggle('hs-mini', !!ov.hsPlace.mini); ov.classList.toggle('hs-scroll', !ov.hsPlace.fits && !ov.hsPlace.mini);
    if (cards.dataset.n !== String(cards.childElementCount)) { cards.dataset.n = cards.childElementCount; cards.scrollTop = cards.scrollHeight; }
    if (!ov.hsPlace.fits) {   // a list that scrolls says how many cards are above
      const more = () => { const y = cards.getBoundingClientRect().top + 6, n = cards.scrollTop < 3 ? 0 : [...cards.children].filter(s => { const r = s.getBoundingClientRect(); return (r.top + r.bottom) / 2 < y; }).length; if (strip.dataset.hsMore !== (n ? '▲ ' + n : '')) strip.dataset.hsMore = n ? '▲ ' + n : ''; };
      if (!cards.hsMore) { cards.hsMore = true; cards.addEventListener('scroll', more, { passive: true }); } more(); strip.style.setProperty('--hs3d-lt', cards.offsetTop - strip.scrollTop + 'px');
    } else if (strip.dataset.hsMore) strip.dataset.hsMore = '';
    if (window.HeapstormSmallCards) window.HeapstormSmallCards.update(ov, total, ov.hsPlace);   // very small cards become plain tiles (small-cards/small-cards.js)
  }

  // Emote picker: the round one where it fits, else a small grid, else a flat bar, else (narrow phones) all buttons in three rows.
  // [BOT-DECIDED] Small screens: shrink the picker, scroll it, or change its shape? Changed the shape, so all emotes stay visible at 44 px or more.
  // It never covers the hand or the buttons; names (and in 2D the seat pictures) are only covered when no shape fits beside them.
  const PICKER = [['hs-ep-full', 0], ['hs-ep-grid', 330], ['hs-ep-grid', 300], ['hs-ep-bar', 440], ['hs-ep-bar', 374], ['hs-ep-flow', 288]];
  // hs-ep-strip: one row that is swiped sideways, only while a reveal is open too
  const pickerShape = (p, [cls, w]) => { p.classList.remove('hs-ep-full', 'hs-ep-grid', 'hs-ep-bar', 'hs-ep-flow', 'hs-ep-strip'); p.classList.add('hs-ep', cls); p.style.width = w ? w + 'px' : ''; p.style.height = ''; };
  function pickerSizes(p, both) {
    const gif = !!p.querySelector('.gif-grid'), big = innerWidth >= 900 && innerHeight >= 600, bar = both ? 104 : 116;   // big: the larger desktop picker
    const list = PICKER.map(v => gif && v[0] === 'hs-ep-flow' ? ['hs-ep-bar', v[1]] : big && v[0] === 'hs-ep-grid' ? [v[0], v[1] + 130] : v);
    if (both) list.push(['hs-ep-strip', Math.min(560, innerWidth - 100)], ['hs-ep-strip', Math.min(400, innerWidth - 24)], ['hs-ep-strip', 250]);
    return list.filter(v => !gif || v[0] !== 'hs-ep-grid').map(v => { pickerShape(p, v); return { v, w: p.offsetWidth, h: gif && v[0] !== 'hs-ep-strip' ? (v[0] === 'hs-ep-bar' ? bar : 280) : p.offsetHeight, max: gif && v[0] !== 'hs-ep-strip' ? (v[0] === 'hs-ep-bar' ? 200 : 460) : 0 }; });
  }
  const pickerSig = (room, p) => [innerWidth, innerHeight, room.three, !!p.querySelector('.gif-grid')].join();
  function placePicker(p, s, at) {
    pickerShape(p, s.v); if (s.max) p.style.height = Math.floor(at.bottom - at.top) + 'px';
    p.hsPlace = { sig: pickerSig({ three: document.documentElement.classList.contains('hs3d-on') }, p), at: box(at.left, at.top, at.right, at.bottom) };
    Object.assign(p.style, { left: Math.round(at.left) + 'px', top: Math.round(at.top) + 'px', right: 'auto', bottom: 'auto' });
  }
  function layoutPicker(room) {
    const p = room.g.querySelector('.bottomseat .emote-panel'); if (!p) return;
    const btn = boxes('.quickacts .emote-open', room.g)[0]; if (!btn) return;
    const gif = !!p.querySelector('.gif-grid'), sig = pickerSig(room, p), old = p.hsPlace, fixed = [room.hand, ...room.controls];
    if (old && old.sig === sig && ![...fixed, ...(docked ? room.seats : [])].filter(Boolean).some(r => touch(r, old.at, 0))) return;   // stays put while it is open
    const shape = v => pickerShape(p, v), sizes = pickerSizes(p), others = [...boxes(':scope > .roulette-overlay .roulette-strip', room.g), ...boxes('.arena > .swap-pick-prompt', room.g)];
    const x = btn.right - 40, y = btn.top - 40; let best = null;
    const find = obs => { const free = freeBoxes(room, [...fixed, ...obs], 5); for (const s of sizes) { const q = nearest(free.map(b => seatIn(b, s.w, s.h, x, y))); if (q) { q.s = s; return q; } } return null; };
    // beside the seats, else (2D) with the seats closed up at the edge, else beside the names
    if (others.length) best = find([...room.seats, ...others]);
    if (!best) best = find(room.seats);
    if (!best && docked && docked.mode === 'pop' && !others.length) { undock(room); best = find(room.seats); }   // the seats still stand where a reveal needed them, and it has closed: place them again for the picker alone
    for (const low of [0, 1, 2]) if (!best && !room.three && dock(room, at => { const q = find(at); return q ? 100 - sizes.indexOf(q.s) * 10 - q.far / 1000 : 0; }, boxes(':scope > .roulette-overlay .roulette-strip', room.g), low)) best = find(room.seats);
    if (!best) best = find(room.names);
    if (!best) { best = leastHiding(room, sizes, x, y); if (best) best.room = gif ? box(best.left, best.top, best.right, best.bottom) : best.room; }   // no place beside the names: the shape and spot that cover the fewest, and those step aside
    if (!best) { const s = sizes[sizes.length - 1], t = room.top + 4; best = { left: Math.max(4, btn.right - s.w), top: t, right: btn.right, bottom: t + s.h, room: box(0, t, innerWidth, t + s.h), s }; }
    shape(best.s.v);
    let { top, bottom } = best;
    if (gif) { const h = Math.min(best.s.max, best.room.bottom - best.room.top); top = mid(best.room.top, bottom - h, best.room.bottom - h); bottom = top + h; p.style.height = Math.floor(h) + 'px'; }
    p.hsPlace = { sig, at: box(best.left, top, best.right, bottom) };
    Object.assign(p.style, { left: Math.round(best.left) + 'px', top: Math.round(top) + 'px', right: 'auto', bottom: 'auto' });
  }

  // Skip signs, each with its middle at (x, y) or as near as can be: beside the emote bubbles and the other signs, and whole on the screen.
  // [BOT-DECIDED] A skip sign where a bubble is open? Options: draw it behind the bubble, move the bubble, or move the sign. The sign goes to the nearest free place, a little smaller (55% at least)
  // where that keeps it closer to its player: behind a bubble it could not be recognised, and it is gone after 0.9 seconds.
  const SIGN = 74;   // the drawn circle, in the 84 px picture
  const around = (x, y, w, h) => box(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
  const fadeBox = room => room.hand && box(0, room.hand.top - 14, innerWidth, innerHeight);   // effects fade out above the hand
  // list: [sign, x, y] of every sign on the screen. First each one for itself; when two of them meet or "SKIP EVERYONE!" finds no place, all of them together.
  function placeSkips(room, list, bubs) {
    if (!list.length) return; const low = fadeBox(room), alls = list.map(([e]) => e.querySelector('.skipall')).filter(Boolean), all = alls[0], key = [room.three, innerWidth, innerHeight, ...list.flatMap(([, x, y]) => [Math.round(x), Math.round(y)]), ...[low, ...bubs, ...room.tags, ...room.controls].filter(Boolean).map(flat4)].join();
    if (list.every(([e]) => e.hsKey === key)) return; if (all) all.style.whiteSpace = '';
    const alone = list.map(([, x, y]) => signAlone(room, x, y, bubs, low)), twin = (i, j) => Math.hypot(list[i][1] - list[j][1], list[i][2] - list[j][2]) < 2;   // twin: two signs on one player lie on each other, as in the game
    let signs = alone, text = all && textAlone(room, all, alone, list.findIndex(([e]) => e.contains(all)), bubs, low);
    if (all && !text || alone.some((p, i) => alone.some((q, j) => j < i && !twin(i, j) && touch(p.at, q.at, -1)))) {
      const firsts = list.map((_, i) => list.findIndex((_, j) => twin(i, j))), own = [...new Set(firsts)], r = signsTogether(room, own.map(i => list[i].slice(1)), all, bubs, low);
      if (r) { signs = firsts.map(i => r.signs[own.indexOf(i)]); text = r.text; }
    }
    list.forEach(([e], i) => { const { cx, cy, k } = signs[i]; e.hsKey = key; e.style.left = cx - e.offsetWidth * (1 - k) / 2 + 'px'; e.style.top = cy - e.offsetHeight * (1 - k) / 2 + 'px'; e.style.scale = k < 1 ? String(k) : ''; });
    alls.forEach(e => { e.style.visibility = text && e === all ? '' : 'hidden'; }); if (!all || !text) return;   // two of them at once: the words are shown one time
    all.style.whiteSpace = text.line ? 'nowrap' : ''; const i = list.findIndex(([e]) => e.contains(all)), { cx, cy, k } = signs[i], w = all.offsetWidth, h = all.offsetHeight, s = text.z / k, y = cy + (list[i][0].offsetHeight + h) / 2 * k;   // y: its own place, right below the sign. The sign's scale k works on the text as well
    all.style.scale = s === 1 ? '' : String(s); all.style.translate = (((text.left + text.right) / 2 - cx) / k - w * (1 - s) / 2).toFixed(1) + 'px ' + (((text.top + text.bottom) / 2 - y) / k).toFixed(1) + 'px';
  }
  const signAt = (cx, cy, k) => ({ cx, cy, k, at: around(cx, cy, SIGN * k, SIGN * k) });
  function signAlone(room, x, y, bubs, low) {
    const at0 = around(x, y, SIGN, SIGN); if (at0.left >= 0 && at0.right <= innerWidth && !bubs.some(q => touch(q, at0, 0))) return signAt(x, y, 1);
    const free = freeBoxes(room, [...bubs, low, ...room.controls, ...(room.three ? room.tags : [])], 2, 24); let k = 1, at = null;
    for (const z of [1, 0.85, 0.7, 0.55]) { const p = nearest(free.map(b => seatIn(b, SIGN * z, SIGN * z, x, y))); if (p && (!at || p.far + (1 - z) * 90 < at.cost)) { at = p; at.cost = p.far + (1 - z) * 90; k = z; } }
    return at ? signAt((at.left + at.right) / 2, (at.top + at.bottom) / 2, k) : signAt(x, y, 1);
  }
  // "SKIP EVERYONE!" hangs below the first sign: off all signs, bubbles, names, buttons and the hand, where it would be cut off.
  function textAlone(room, all, signs, i, bubs, low) {
    const { cx, cy, k } = signs[i], w = all.offsetWidth, h = all.offsetHeight, y = cy + (all.parentElement.offsetHeight + h) / 2 * k, at0 = around(cx, y, w, h), obs = [...signs.map(q => q.at), ...bubs, low, ...room.controls, ...room.tags].filter(Boolean);
    if (at0.left >= 0 && at0.right <= innerWidth && !obs.some(q => touch(q, at0, 0))) return { ...at0, z: 1 };
    const free = freeBoxes(room, obs, 1, 24); for (const z of [1, 0.9, 0.8, 0.7]) { const p = nearest(free.map(b => seatIn(b, w * z, h * z, cx, y))); if (p) return { ...p, z }; } return null;
  }
  // [BOT-DECIDED] Low table view, 5 or more opponents with a bubble on each: signs on each other and no place for "SKIP EVERYONE!". Options: hide the bubbles for a moment, leave the text out (as before), or place all
  // of it together. Together: the text first, near the middle, on two lines or one; then the signs in one size around it, each near its player.
  // Of all ways the cheapest: a sign far from its player counts most (the way squared), then small print, a text off the middle and small signs.
  // Returns null when even the smallest signs do not fit: then the places of signAlone() stay.
  function signsTogether(room, homes, all, bubs, low) {
    const { L, E } = edges(room), solid = [...bubs, low, ...room.controls, ...(room.three ? room.tags : [])].filter(Boolean), floor = low ? low.top : innerHeight - 8, sizes = [1, 0.85, 0.7, 0.55, 0.45, 0.4], step = 3, spots = {};
    // every place for the middle of a sign of size k, for each player from near to far; sorted once, so that the search takes a few milliseconds
    const spotsOf = k => {
      if (spots[k]) return spots[k]; const r = SIGN * k / 2, walls = solid.map(q => box(q.left - r - 1, q.top - r - 1, q.right + r + 1, q.bottom + r + 1)), out = [];
      for (let y = room.top + 2 + r; y <= floor - r; y += step) { const row = walls.filter(q => y > q.top && y < q.bottom); for (let x = L + r; x <= innerWidth - E - r; x += step) if (!row.some(q => x > q.left && x < q.right)) out.push([x, y]); }
      return spots[k] = homes.map((_, i) => out.map(([x, y]) => [x, y, far(i, [x, y])]).filter(p => p[2] < 800).sort((a, b) => a[2] - b[2]));   // 800: 200 px
    };
    const order = homes.map((_, i) => i).sort((a, b) => homes[a][0] - homes[b][0]), far = (i, p) => ((p[0] - homes[i][0]) ** 2 + (p[1] - homes[i][1]) ** 2) / 50, small = k => homes.length * (1 - k) * 60;
    const fill = (k, text) => {
      const d = SIGN * k + 1, r = SIGN * k / 2 + 1, near = spotsOf(k), onText = q => text && q[0] > text.left - r && q[0] < text.right + r && q[1] > text.top - r && q[1] < text.bottom + r; let best = null;
      for (const turn of [order, [...order].reverse(), [...order].sort((a, b) => (near[b][0] || [0, 0, 1e9])[2] - (near[a][0] || [0, 0, 1e9])[2])]) {   // from the left, from the right, the one with the longest way first
        const put = []; for (const i of turn) { const p = near[i].find(q => !onText(q) && !put.some(o => o && Math.abs(o[0] - q[0]) < d && Math.abs(o[1] - q[1]) < d)); if (!p) break; put[i] = p; }
        if (turn.some(i => !put[i])) continue;
        for (let again = true, n = 0; again && n < 9; n++) { again = false; for (const i of turn) for (const j of turn) if (i < j && far(i, put[j]) + far(j, put[i]) < far(i, put[i]) + far(j, put[j]) - 0.1) { [put[i], put[j]] = [put[j], put[i]]; again = true; } }   // no two signs crosswise
        const cost = turn.reduce((s, i) => s + far(i, put[i]), 0); if (!best || cost < best.cost) best = { cost, put };
      }
      return best && { cost: best.cost + small(k), signs: best.put.map(([x, y]) => signAt(x, y, k)) };
    };
    if (all) {
      const looks = [false, true].map(line => { all.style.whiteSpace = line ? 'nowrap' : ''; return { line, w: all.offsetWidth, h: all.offsetHeight }; }), free = freeBoxes(room, [...solid, ...room.tags], 1, 20), c = tableMid(room); let best = null;
      const bare = sizes.map(k => ({ k, r: fill(k) })).filter(q => q.r);   // without the text: about the least that this size costs
      for (const z of [1, 0.9, 0.8, 0.7]) for (const { line, w, h } of looks) {
        const at = free.map(b => seatIn(b, w * z, h * z, c.x, c.y)).filter(Boolean).sort((a, b) => a.far - b.far).filter((p, i, l) => !i || p.far - l[i - 1].far > 1).slice(0, 6);
        for (const p of at) for (const { k, r: least } of bare) { const more = p.far + (1 - z) * 300; if (best && more + least.cost >= best.cost) continue; const r = fill(k, p); if (r && (!best || r.cost + more < best.cost)) best = { cost: r.cost + more, signs: r.signs, text: { ...p, z, line } }; }
      }
      if (best) return best;
    }
    return sizes.map(k => fill(k)).filter(Boolean).sort((a, b) => a.cost - b.cost)[0] || null;   // no text
  }

  // Card effects (flying card, skip signs, storm, banners, KO and win texts): same effects, same length, but behind tags, prompts and hand.
  // [BOT-DECIDED] Shorten the effects, remove them on phones, or put them behind? Put behind: nothing is lost and nothing is covered, not even for a moment.
  // Only a card you play yourself is drawn over your hand, because it starts there (0.4 s).
  // [BOT-DECIDED] A forced draw (a +2 to +10 stack is on you) was not shown at all in the table view, because "Take +N" lies on the hidden 2D table. Options: a new text of its own, the 2D
  // fire sign, or the game's own "Take +N" button, large, beside the piles. The button: it says what to do, answers to a tap, and all other texts already keep off it (PROMPTS).
  // [BOT-DECIDED] Low screens have no room below the piles, and above them the button covered the character across the table. Options: a small button, beside both piles (a fifth of the screen off the
  // middle), or over the draw pile. The draw pile: only card backs are covered, a tap on either draws the cards, and the top card, the colour and all characters stay in view.
  // [BOT-DECIDED] 320x568 with safe areas and 8 or 9 opponents: no place at all, so the button lay on characters. Options: smaller print, only the less high button below the piles, or that and smaller cards in your hand.
  // The last one: with 7 cards there are 38 px for its 35 px, but only 30 px with 22 cards and 12 px while a card is raised. The cards are smaller (0.36 instead of 0.43; 0.25 with 1 or 2 cards, where the call button takes a row) until the draw is over, and only where no other place is free.
  // [BOT-DECIDED] The same phone with 5 or 6 opponents: the nearest free place "on the draw pile" was at the top of the screen, above the characters. Options: a limit for the distance, or it has to touch the draw pile. It has to touch it.
  function layoutTake(room) {
    const e = room.g.querySelector('.take-btn'), size = innerWidth + 'x' + innerHeight, small = e && e.hsSmall && e.hsSmall.size === size ? e.hsSmall : null; if (view && view.setHandSmall) view.setHandSmall(small ? small.k : 0); layoutHint(room, e); if (!e) return; if (!room.three) return layoutFlatTake(room, e);
    const q = view.pileBoxes && view.pileBoxes(), h = host.getBoundingClientRect(); if (!q || !q.deck || room.g.querySelector('.hs-storm-shake')) return;
    const onPage = b => box(b.left + h.left, b.top + h.top, b.right + h.left, b.bottom + h.top), around = l => { const b = l.filter(Boolean); return onPage(box(Math.min(...b.map(r => r.left)), Math.min(...b.map(r => r.top)), Math.max(...b.map(r => r.right)), Math.max(...b.map(r => r.bottom)))); };
    const all = around([q.deck, q.discard]), deck = onPage(q.deck), face = q.discard ? around([q.discard, q.color]) : null;
    const fixed = [room.hand, ...room.controls, ...room.tags], key = [e.textContent, innerWidth, innerHeight, ...[...fixed, all].filter(Boolean).flatMap(r => [r.left, r.top, r.right, r.bottom].map(v => Math.round(v / 3)))].join();
    if (!e.hsTake || e.hsTake.key !== key || performance.now() > e.hsTake.until) {   // characters move a little and load late: looked at again every half second
      const people = crewBoxes(), whole = people.map(r => box(r.left - 3, r.top - 3, r.right + 3, r.bottom + 3)), old = e.hsTake, x = (all.left + all.right) / 2; let now = null;
      // look: '' = usual size, it pulses by 8%; 'pile' = only its glow pulses; 'low' = the same and less high. off: how far its middle may be from the middle of the screen
      const looks = [['', [all], false, 0.06], ['pile', [face], true, 0.16], ['low', [face], true, 0.16], ['low', [face, ...people], true, 0.16], ['low', [all, ...people], false, 0.06], ['', [all], false, 1]];   // below the piles; over the draw pile, close to your hand, so that the cards of the others can sway; the same without room to sway; less high below the piles, with smaller cards in your hand; as a last step over a character
      // a good place is kept while the characters sway: the button may not move under a finger. So it starts off their whole boxes (3 px larger than crewBoxes). One that loads late and stands under it makes it move once
      const good = old && old.key === key && old.rank < 5 && ![...fixed, ...looks[old.rank][1]].some(r => r && touch(r, old.at, -3)) && !(old.rank < 3 && people.some(r => touch(r, old.at, 0)));
      const find = (from, to) => { for (let rank = from; rank < to; rank++) {
        const [look, obs, over, off] = looks[rank];
        e.dataset.hsTake = look; const k = look ? 1 : 1.08, w = e.offsetWidth * k, t = e.offsetHeight * k, c = over ? [(deck.left + deck.right) / 2, room.hand ? room.hand.top : deck.bottom] : [x, all.bottom + t / 2 + 4];
        const at = nearest(freeBoxes(room, [...fixed, ...obs, ...(rank < 3 ? whole : [])], look ? 2 : 3, 30).map(b => seatIn(b, w, t, ...c)).filter(b => b && (rank === 5 || b.bottom > deck.top) && Math.abs((b.left + b.right - innerWidth) / 2) <= innerWidth * off)); if (at) return { rank, at };
      } return null; };
      if (good) now = old; else {
        const tall = innerHeight > innerWidth; now = small ? find(4, 5) : find(0, tall ? 3 : 4);
        if (tall) for (const k of [0.36, 0.25]) if (!now && !(small && small.k <= k)) { e.hsSmall = { size, k }; view.setHandSmall(k); const a = view.freeArea().hand; if (a) fixed[0] = room.hand = { ...onPage(a), bottom: innerHeight }; now = find(4, 5); }
        now = now || find(3, 6);
      }
      if (now && (!old || old.at !== now.at)) host.querySelectorAll('.hs3d-emote').forEach(b => { b.hsKey = ''; });   // open bubbles look for a place again
      e.hsTake = { ...now, key, until: performance.now() + 500 };
    }
    const { at } = e.hsTake; if (!at) return; room.controls.push(at); room.piles = pilesOf();   // emote bubbles keep off it like off any button, and off the piles (layoutPopups)
    const r = e.getBoundingClientRect(), [x, y] = e.hsShift || [0, 0]; shift(e, [Math.round((at.left + at.right) / 2 - (r.left + r.right) / 2 + x), Math.round((at.top + at.bottom) / 2 - (r.top + r.bottom) / 2 + y)]);
  }
  // [BOT-DECIDED] 2D: "Take +N" lay on the colour label ("Yellow") and on the words under the draw pile. Options: move the two labels, a smaller button, or move the button. The button, as in the table view: below
  // the labels in the middle where there is room, else on the draw pile. Only card backs are covered there, and a tap on either draws the cards.
  const PILE_SIGNS = '.felt .discard .activecol, .felt .pile > span:last-child';
  function layoutFlatTake(room, e) {
    const felt = room.g.querySelector('.felt .felt-inner'), deck = felt && boxes('.deck-stack', felt)[0]; if (!deck) return shift(e, null);
    if (room.g.querySelector('.hs-storm-shake') || felt.getAnimations().length) { if (e.hsTake && e.hsTake.at) room.controls.push(e.hsTake.at); return; }   // the table shakes for a moment
    const calm = q => { const r = q.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, w = q.offsetWidth / 2, h = q.offsetHeight / 2; return box(x - w, y - h, x + w, y + h); };   // without the pulse, which grows and shrinks around the middle
    const signs = boxes(PILE_SIGNS, room.g), fire = felt.querySelector('.stack.fire'), hint = hintOf(room), fixed = [room.hand, ...room.controls, ...room.seats, ...signs, ...boxes('.dstack', felt), fire && calm(fire), hint && hint.getBoundingClientRect()].filter(Boolean);
    const key = ['2D', e.textContent, innerWidth, innerHeight, ...[deck, ...fixed].flatMap(r => [r.left, r.top, r.right, r.bottom].map(v => Math.round(v / 3)))].join(), old = e.hsTake;
    if (!old || old.key !== key) {
      const low = Math.max(...signs.map(r => r.bottom)); let now = null;
      for (const [look, over] of [['', false], ['pile', true], ['low', true], ['low', false], ['two', false]]) {   // on the draw pile only the glow pulses, not the size; low: the same and less high (320 px wide phones); two: on two lines, between the lowest seats (9 opponents)
        e.dataset.hsTake = look; const k = look ? 1 : 1.08, w = e.offsetWidth * k, h = e.offsetHeight * k, c = over ? [(deck.left + deck.right) / 2, deck.bottom - h / 2] : [innerWidth / 2, low + h / 2 + 4];
        const at = nearest(freeBoxes(room, over ? fixed : [...fixed, deck], 2, 20).map(b => seatIn(b, w, h, ...c)).filter(b => b && b.far <= h)); if (at) { now = at; break; }
      }
      if (!now && hint && e.hsTight !== innerWidth) { e.hsTight = innerWidth; layoutHint(room, e); return layoutFlatTake(room, e); }   // 320 px wide phones: a hint on two lines takes the room of the button, so it gets the closer print on one line
      e.hsTake = { at: now, key }; room.g.querySelectorAll('.seat.opp .emote-bubble').forEach(b => { b.hsKey = ''; });   // open bubbles look for a place again
    }
    const { at } = e.hsTake; if (!at) return shift(e, null); room.controls.push(at); const r = calm(e), [x, y] = e.hsShift || [0, 0];
    shift(e, [Math.round((at.left + at.right) / 2 - (r.left + r.right) / 2 + x), Math.round((at.top + at.bottom) / 2 - (r.top + r.bottom) / 2 + y)]);
  }
  // [BOT-DECIDED] 2D, upright phones: the card count lay on the hint about a forced draw ("Stack +6+, play Red Reverse, or take +6"). Options: move the count, two lines, smaller print, or move the hint.
  // The hint, just as far up as needed: the count belongs to your own seat, and there is free space below the table.
  const hintOf = room => room.three || room.tv ? null : room.g.querySelector('.arena > .status');
  function layoutHint(room, take) {
    const e = room.g.querySelector('.arena > .status'); if (!e || room.tv) return; delete e.dataset.hsTight; if (!take || room.three) return shift(e, null);
    const obs = [room.hand, ...room.controls, ...room.seats, ...boxes('.stack.fire, .pile-callout, .felt .deck-stack, .felt .dstack, ' + PILE_SIGNS, room.g)], [x, y] = e.hsShift || [0, 0];   // not the button: that looks for its place after the hint. The piles count: a hint that went there gave its place to the seats and could not come back
    // [BOT-DECIDED] Low screens with 5 or 6 opponents: the ends of the hint touched a seat. Options: two lines, move the seats, or a closer print. Closer (11 px instead of 12, less space at its ends): there is no height for two lines. It may stand 1 px from its neighbours: with 9 opponents on a 320 px wide phone there is no more.
    for (const tight of take.hsTight === innerWidth ? [true] : [false, true]) {
      if (tight) e.dataset.hsTight = ''; const r = e.getBoundingClientRect(), home = box(r.left - x, r.top - y, r.right - x, r.bottom - y); if (!obs.some(q => q && touch(q, home, 0))) return shift(e, null);
      const at = nearest(freeBoxes(room, obs, tight ? 1 : 2, 16).map(b => seatIn(b, r.right - r.left, r.bottom - r.top, (home.left + home.right) / 2, (home.top + home.bottom) / 2))); if (at) return shift(e, [Math.round(at.left - home.left), Math.round(at.top - home.top)]);
    }
    delete e.dataset.hsTight; shift(e, null);
  }
  const FORCED = '.take-btn, .stack.fire, .pile-callout, ' + PILE_SIGNS;   // 2D: the signs of a forced draw in the middle
  const SWING = 12;   // px: the furthest a seat goes while a storm shakes the table (hsvShake in storm-vfx.css), its small turn included
  function layoutEffects(room) {
    const fx = room.g.querySelector(':scope > .fxlayer'), fly = document.querySelector('body > .fly-layer'), storm = document.getElementById('hs-storm-vfx'), cel = room.g.querySelector(':scope > .celebrate');
    const mini = storm && storm.querySelector('.hsv-mini'), stormOn = storm && (storm.classList.contains('on') || mini && mini.classList.contains('go')), pop = document.querySelector('.your-turn-pop');
    const live = [fx && fx.childElementCount ? fx : null, fly, stormOn ? storm : null, cel].filter(Boolean);
    for (const e of [fx, storm]) if (e && !live.includes(e) && e.hsMask) { e.hsMask = ''; e.style.clipPath = e.style.maskImage = e.style.webkitMaskImage = ''; }
    if (storm && !stormOn) storm.querySelectorAll('.hsv-banner, .hsv-mini-tag').forEach(e => { e.hsKey = null; });   // over: the next storm looks for a place again, also when the same player calls it (the names or the view can have changed)
    texts = []; if (!live.length && !pop) return false;
    const c = tableMid(room), popBox = pop && pop.getBoundingClientRect();
    // [BOT-DECIDED] "YOUR TURN" on top of an open prompt or a name? Options: leave it, move it, or leave it out. It moves; where there is no free place it is left out, because the prompt itself already asks you to act.
    const asks = pop ? [...document.querySelectorAll(PROMPTS)].filter(e => e !== pop).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height) : [], hint = pop && room.g.querySelector('.take-btn') && hintOf(room); if (hint) asks.push(hint.getBoundingClientRect(), ...boxes(FORCED, room.g));   // a forced draw: "+6!" and the hint stay readable
    const under = pop && [...asks, ...room.tags].some(q => touch(q, popBox, 0));   // a tag can also move there later
    if (pop && (!pop.hsPlaced || under)) {   // "YOUR TURN": off the hand, the tags and prompts
      const at = nearest(freeBoxes(room, [room.hand, ...room.controls, ...room.tags, ...asks], 4).map(b => seatIn(b, pop.offsetWidth, pop.offsetHeight, innerWidth / 2, popBox.top + popBox.height / 2)));
      if (at && at.far > 1) { pop.style.setProperty('left', (at.left + at.right) / 2 + 'px', 'important'); pop.style.setProperty('bottom', innerHeight - at.bottom + 'px', 'important'); }
      pop.hsPlaced = true; pop.style.visibility = under && !at ? 'hidden' : '';
    }
    if (!live.length) return true;
    const prompts = boxes(PROMPTS), solid = [...room.tags, ...room.controls, ...prompts], bubs = boxes(room.three ? '.hs3d-emote' : '.seat.opp .emote-bubble', room.three ? host : room.g);   // bubs: texts keep off emote bubbles too, unless that would make them much smaller
    // texts have to be readable, so they move to a free place; scaled down when it is small
    const text = (e, x, y, scaled) => { putText(e, x, y, scaled); if (e.hsAt) texts.push(e.hsAt); };
    const putText = (e, x, y, scaled) => {
      if (e.hsPlaced && !(e.hsAt && prompts.some(q => touch(q, e.hsAt, 0)))) return;   // moves again only when a prompt or a reveal opens on top of it
      e.hsPlaced = true; e.hsAt = null;
      const w = e.offsetWidth, h = e.offsetHeight; if (!w || !h) return;
      let k = 1, at = null; for (const [more, least, gap] of [...(scaled && !room.three && room.g.querySelector('.hs-storm-shake') ? [[bubs, 0.8, SWING]] : []), [bubs, 0.5, 4], [[], 0.3, 4]]) { if (at) break; const free = freeBoxes(room, [room.hand, ...solid, ...more], gap); for (k = 1; k > least && !(at = nearest(free.map(b => seatIn(b, w * k, h * k, x, y)))); k -= scaled ? 0.05 : 1); }
      if (!at) return;
      e.hsAt = at; e.style.left = (at.left + at.right) / 2 - (w - w * k) / 2 + 'px'; e.style.top = (at.top + at.bottom) / 2 - (h - h * k) / 2 + 'px'; e.style.scale = k < 1 ? String(k) : '';
    };
    if (fx) {
      const skips = [];
      if (room.three && view.seatPoints) {   // the page places skip signs by its own (hidden) 2D seats: move them to the character at the table
        const pts = view.seatPoints(), h = host.getBoundingClientRect(), flat = [...room.g.querySelectorAll('.seat.opp')].map(s => { const r = s.getBoundingClientRect(); return { id: s.getAttribute('data-seat'), x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        fx.querySelectorAll('.fx-skip').forEach(e => {
          if (!e.hsSeat) { const x = parseFloat(e.style.left), y = parseFloat(e.style.top); const s = flat.map(s => ({ ...s, far: Math.hypot(s.x - x, s.y - y) })).sort((a, b) => a.far - b.far)[0]; e.hsSeat = s && s.far < 60 ? s.id : '-'; }
          const q = pts[e.hsSeat]; if (!q) return; const x = q.x + h.left; let y = q.y + h.top + 46;
          for (let i = 0; i < 4; i++) { const t = room.tags.find(t => touch(t, box(x - 16, y - 16, x + 16, y + 16), 0)); if (!t) break; y = t.bottom + 17; }   // a name tag that stepped aside can stand here: the middle of the sign goes below it
          skips.push([e, x, y]);
        });
      } else fx.querySelectorAll('.fx-skip').forEach(e => skips.push([e, ...(e.hsHome ||= [parseFloat(e.style.left), parseFloat(e.style.top)])]));
      placeSkips(room, skips, bubs);
      fx.querySelectorAll('.fx-banner.big').forEach(e => text(e, parseFloat(e.style.left), room.three ? c.y : parseFloat(e.style.top)));
    }
    if (stormOn) {
      const b = storm.querySelector('.hsv-banner'), tag = mini && mini.querySelector('.hsv-mini-tag'), who = storm.getAttribute('data-who');
      const again = (e, on, key) => { if (e && on && e.hsKey !== key) { e.hsKey = key; e.hsPlaced = false; e.hsAt = null; e.style.left = e.style.top = e.style.scale = ''; } if (e && !on) e.hsKey = null; if (e && on) text(e, c.x, c.y, true); };
      again(b, storm.classList.contains('on'), who + room.three + innerWidth + 'x' + innerHeight); again(tag, mini && mini.classList.contains('go'), tag && tag.textContent + innerWidth);
    }
    // [BOT-DECIDED] "... wins the round!" on low screens? Options: over the scores for a moment (lane 11), leave it out, smaller, or on the panel's own first line, which says the same. That line: the scores,
    // buttons and seats stay free, and the bonus points in the text can still be read. The line itself is hidden for these 2.4 seconds.
    const endHead = cel && room.g.querySelector('.arena > .endpanel h3'), headAt = endHead && flatBox(endHead); if (cel && cel.hsHead && cel.hsHead !== headAt) cel.hsPlaced = false;
    if (cel && !cel.hsPlaced) {   // KO and win texts: centred in free space, smaller when there is little of it
      cel.hsPlaced = true; cel.hsHead = ''; delete cel.dataset.hsHead; cel.hsOver = null; cel.querySelectorAll('.burst,.ctext').forEach(e => { e.style.fontSize = e.style.width = e.style.display = ''; }); const big = [...cel.children].filter(e => !e.classList.contains('confetti')), size = big.map(e => parseFloat(getComputedStyle(e).fontSize));
      // no room on a low screen: over the open prompt then, but not over its buttons, the hand or a name that is still visible
      const names = room.tags.filter(r => !prompts.some(q => touch(q, r, 0))), clear = room.three ? solid : [...solid, ...room.seats];
      const last = [...names, ...room.controls, ...boxes('.endbtns, .spp-btns, .wheel')]; let at = null;
      const t = cel.querySelector('.ctext'), head = () => {
        if (!endHead || !t) return null; const p = endHead.parentElement.getBoundingClientRect(), h0 = endHead.getBoundingClientRect(), under = boxes('.arena > .endpanel .score-row', room.g).filter(q => q.left < h0.right && q.right > h0.left && q.top > h0.top + 1).map(q => q.top), h = endHead.closest('[data-hs-v^="3"]:not([data-hs-v="3s"])') ? box(h0.left, h0.top, h0.right, Math.min(p.bottom, ...under) - 1) : h0, bonus = endHead.closest('[data-hs-v=rc],[data-hs-v="2c"],[data-hs-v^="3"],[data-hs-v=rt]') && boxes('.arena > .endpanel .reward', room.g)[0], r = bonus && bonus.left < h.right ? box(h.left, h.top, h.right, Math.max(h.bottom, bonus.bottom)) : endHead.closest('[data-hs-v^=r],[data-hs-v^="2"],[data-hs-v^="3"]') ? h : box(p.left + 4, Math.max(p.top + 1, h.top - 5), p.right - 4, h.bottom - 1); if (h.top < p.top - 2 || h.bottom > p.bottom + 2) return null;
        cel.dataset.hsHead = ''; cel.hsHead = headAt; cel.hsOver = [...room.tags, ...room.controls, ...boxes('.endpanel .score-row, .endpanel .endbtns')]; t.style.width = r.right - r.left + 'px'; let f = 18; do t.style.fontSize = f + 'px'; while (textHigh(t) > r.bottom - r.top && (f -= 0.5) >= 9);
        if (f >= 10) return r; const over = cel.hsOver; delete cel.dataset.hsHead; const seated = endHead.closest('[data-hs-v="3s"]'), q = alone([...clear, ...bubs], 0.4) || seated && alone(clear, 0.4); if (q) { cel.hsHead = ''; cel.hsOver = null; return q; }   // with 8 scores that line is too low: on a free place without its picture, if there is one
        if (seated) { big.forEach(e => { e.style.display = 'none'; }); cel.hsHead = ''; cel.hsOver = null; return h0; }   // a reveal is open beside the scores on the seats: no free place, and the panel's own lines say the same (winner, bonus points)
        cel.dataset.hsHead = ''; cel.hsOver = over; t.style.width = r.right - r.left + 'px'; t.style.fontSize = Math.max(f, 9) + 'px'; return r;
      };
      // [BOT-DECIDED] A knock-out text without room for its picture (2D on the smallest phones, where the seats fill the sides)? Options: over names and buttons, smaller seats, or the text without the picture.
      // Without the picture, on one or two lines: the words say it all, and nothing is covered. Bubbles make way for it where there is no other place.
      const alone = (off, least = 0.5) => {
        const pic = cel.querySelector('.burst'); if (!t || !pic) return null; pic.style.display = 'none'; const free = freeBoxes(room, [room.hand, ...off], 4);
        for (let k = 1; k > least; k -= 0.09) for (const part of [1, 0.6]) {
          t.style.fontSize = size[big.indexOf(t)] * k + 'px'; t.style.width = 'max-content'; if (part < 1) t.style.width = Math.ceil(t.offsetWidth * part) + 'px';
          const p = nearest(free.map(b => seatIn(b, t.offsetWidth, t.offsetHeight, c.x, c.y))); if (p) return p;
        }
        pic.style.display = ''; return null;
      };
      // [BOT-DECIDED] Emote bubbles where a win or KO text goes? Options: over the bubbles (as before), hide them, or look for another place. Another place, in this order: free of everything; (2D) over
      // a card fan; the first line of the round-end panel; only then over a bubble; at last over the prompt. line: try the panel's first line before this step.
      const steps = [[null, [...clear, ...bubs], 0.6], ...(bubs.length && !room.three ? [[null, [...solid, ...bubs], 0.6]] : []), [null, clear, 0.45, bubs.length], [last, last, 0.45, true]];
      for (const [over, off, least, line] of steps) if (line && !at && (at = head())) break; else if (off === last && !at && !endHead && (at = alone([...solid, ...bubs]) || alone(solid))) { cel.hsOver = null; break; } else for (let k = 1, free = freeBoxes(room, [room.hand, ...off], 4); k > least && !at; k -= 0.09) { cel.hsOver = over; big.forEach((e, i) => { e.style.width = 'max-content'; e.style.fontSize = size[i] * k + 'px'; }); at = nearest(free.map(b => seatIn(b, Math.max(...big.map(e => e.offsetWidth)), big.reduce((s, e) => s + e.offsetHeight, 0), c.x, c.y))); }
      cel.hsAt = at; if (at) Object.assign(cel.style, { boxSizing: 'border-box', padding: `${at.top}px ${innerWidth - at.right}px ${innerHeight - at.bottom}px ${at.left}px` });
      else big.forEach(e => { e.style.width = e.style.fontSize = ''; });
    }
    if (cel && cel.hsAt) texts.push(cel.hsAt);
    const W = innerWidth, H = innerHeight;
    // cut-outs may not overlap in an even-odd path: a box that touches an earlier one only adds the parts outside it
    const outline = list => {
      let d = ''; const done = [];
      for (const r of list) {
        let parts = [r];
        for (const m of done) parts = parts.flatMap(p => !touch(p, m, 0) ? [p] : [box(p.left, p.top, p.right, m.top), box(p.left, m.bottom, p.right, p.bottom), box(p.left, Math.max(p.top, m.top), m.left, Math.min(p.bottom, m.bottom)), box(m.right, Math.max(p.top, m.top), p.right, Math.min(p.bottom, m.bottom))].filter(q => q.right > q.left && q.bottom > q.top));
        for (const p of parts) {
          const k = parts[0] === r ? Math.min(r.round || 10, (p.bottom - p.top) / 2) : 0, w = p.right - p.left - 2 * k, h = p.bottom - p.top - 2 * k, a = (x, y) => 'a' + k + ' ' + k + ' 0 0 1 ' + x + ' ' + y;
          d += 'M' + (p.left + k).toFixed(1) + ' ' + p.top.toFixed(1) + 'h' + w.toFixed(1) + a(k, k) + 'v' + h.toFixed(1) + a(-k, k) + 'h' + (-w).toFixed(1) + a(-k, -k) + 'v' + (-h).toFixed(1) + a(k, -k) + 'z';
        }
        done.push(r);
      }
      return 'path(evenodd, "M0 0H' + W + 'V' + H + 'H0z' + d + '")';
    };
    const clip = outline([room.bar, ...solid].filter(Boolean));   // the top bar comes first: whole, with its round ends
    const y = room.hand ? Math.round(room.hand.top) : 0, fade = y ? `linear-gradient(180deg,#000 ${y - 14}px,transparent ${y + (room.three ? 4 : 14)}px)` : '';
    for (const e of live) {
      const mask = e === cel && cel.hsOver ? outline([room.bar, ...cel.hsOver].filter(Boolean)) : clip, f = e === fly ? '' : fade, key = mask + f;
      if (e.hsMask !== key) { e.hsMask = key; e.style.clipPath = mask; e.style.maskImage = e.style.webkitMaskImage = f; }
    }
    return true;
  }
  // Same Room phone (hand only): the hand fills the screen, so effects only keep off the top bar there
  function handOnlyEffects() {
    const hud = document.querySelector('.app.game.hand-only .hud'), y = hud ? Math.round(hud.getBoundingClientRect().bottom) : 0; if (!y) return;
    for (const e of document.querySelectorAll('.app.game > .fxlayer, body > .fly-layer, #hs-storm-vfx, .app.game > .celebrate')) { const m = 'inset(' + y + 'px 0 0 0)'; if (e.hsMask !== m) { e.hsMask = m; e.style.clipPath = m; } }
  }
  // tags and hand can still move while something is open: follow them every frame until it closes
  let popRaf = 0;
  // [BOT-DECIDED] 2D: a reveal, picker or panel opens while a storm shakes the table (0.55 s), and the open bubbles kept their old places under it and on the names. Options: place the bubbles anew in every
  // frame, once, or stop the shake. Stop it: seats that swing against a panel that stands still can always touch it. The lightning, rain and text go on.
  const stopShake = g => { const e = g.querySelector('.hs-storm-shake'); if (e && g.querySelector(':scope > .roulette-overlay, .bottomseat > .emote-panel, .arena > .swap-pick-prompt, .arena > .endpanel')) e.classList.remove('hs-storm-shake'); };
  // [BOT-DECIDED] 2D: the storm text lay on bubbles for as long as the storm shook the table, because bubbles look for no new place meanwhile (layoutBubbles), and seats swung into a text close by. Options: a much smaller
  // text, bubbles placed anew in every frame, a text that swings along (then into the hand), or no shake where it is tight. The last one: bubbles make way at once. With room for the swing around the text (see putText) the table shakes as before.
  function calmStorm(room) {   // true: the shake has just been stopped
    const e = !room.three && texts.length && room.g.querySelector('.hs-storm-shake'); if (!e) return false;
    const m = new DOMMatrix(getComputedStyle(e).transform), near = r => texts.some(t => touch(t, box(r.left - m.e, r.top - m.f, r.right - m.e, r.bottom - m.f), SWING - 2));   // measured from where they stand without the swing
    if (!boxes('.seat.opp .nameplate, .seat.opp .emote-bubble', e).some(near)) return false;   // your hand and the buttons are not on the shaking table
    e.classList.remove('hs-storm-shake'); return true;
  }
  function layoutPopups() {
    const g = gameRoot(); if (g && !document.documentElement.classList.contains('hs3d-on')) { stopShake(g); openSeats(g); }
    if (g && view && view.setPanelOpen) view.setPanelOpen(!!g.querySelector('.endpanel, .swap-pick-prompt'));   // before the free room is measured
    const room = readRoom(); if (!room) { dropPair(); undock(); undockTags(); document.querySelectorAll('.hs-kept').forEach(e => { e.hsIs = ''; }); return handOnlyEffects(); }   // no room: also while the table view loads, then the time of kept words stands still
    checkDock(room); checkTags(room); layoutPrompt(room); layoutReveal(room); layoutPicker(room); layoutTake(room);
    const aside = () => { const n = room.controls.length; if (room.piles) room.controls.push(room.piles); layoutAside(room); room.controls.length = n; }; aside();   // the piles count for names and bubbles only: effects such as the flying card may cross them
    const fx = layoutEffects(room); if (calmStorm(room)) aside();   // the bubbles make way before the text is drawn
    if (!popRaf && (fx || pair || tagDock || crowd || spread || room.g.querySelector(':scope > .roulette-overlay, .bottomseat > .emote-panel'))) popRaf = requestAnimationFrame(() => { popRaf = 0; layoutControls(); layoutPopups(); });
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
        const mod = await import(BASE + '3d/heapstorm-3d.js?v=20261226lb115');
        if (gen !== viewGen || mode !== '3d') return null; // switched back to 2D while loading: never build 3D
        const h = ensureHost(); if (!h) return null;
        const created = mod.createHeapstorm3D({
          container: h, assetBase: BASE + '3d/', threeBase: BASE + '3d/vendor/three/', toggle: false, startVisible: true, sleeveArt: id => sleeveArt.get(id),
          onBubbles: () => { if (view) { layoutControls(); layoutPopups(); } },   // at once, so no frame shows a bubble on its neighbour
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
    window.addEventListener('resize', () => { layoutHost(); schedule(); setTimeout(schedule, 450); });   // again when your own card count (storm-vfx.js) has moved to its new place
    setInterval(() => { if (mode === '3d') { lastSig = ''; sync(); if (host && boxes('.hs3d-emote', host).length > 1) schedule(); } else if (gameRoot()) schedule(); }, 700); // catches emote expiry; 2D: your own card count moves with the hand, the seats keep off it
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.Heapstorm3DBridge = { showEmote: pushEmote, get view() { return view; }, setMode, get mode() { return mode; }, readState, charState, reconcile, buyCharacter, equipCharacter, CHARACTERS };
})();
