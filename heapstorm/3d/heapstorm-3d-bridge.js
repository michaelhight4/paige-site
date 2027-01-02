/* Heapstorm: No Quarter — 3D first-person table bridge (modular, no bundle edits).
   Adds a 2D/3D toggle, mounts the Three.js seated-at-the-table view over the 2D arena,
   mirrors the live 2D table (read from the DOM) into 3D, forwards 3D card/draw taps to the
   real 2D controls, and adds a "3D Characters" tab to the Store. Leaves portraits.js alone. */
(function () {
  'use strict';
  // COD-419: PC bottom-left companion preview + character moves (module boots itself; 3D only)
  let companion = null;
  import('./companion-preview.js?v=20261224s432').then(m => { companion = m; }).catch(e => console.warn('[heapstorm-3d] companion failed', e));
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
    { id: 'knight',       name: 'Knight',        price: 0, thumb: '../portraits/knight.webp',       desc: 'Golden-armoured knight. 3D version of the Knight portrait.', accent: '#d4af37' },
    { id: 'pirate',       name: 'Pirate',        price: 0, thumb: '../portraits/pirate.webp',       desc: 'Tricorn swashbuckler. 3D version of the Pirate portrait.', accent: '#d94b4b' },
    { id: 'samurai',      name: 'Samurai',       price: 0, thumb: '../portraits/samurai.webp',      desc: 'Kimono warrior. 3D stand-in for the Samurai portrait.', accent: '#c93b44' },
    { id: 'farmer',       name: 'Farmer',        price: 0, thumb: '../portraits/farmer.webp',       desc: 'Straw-hat farmhand. 3D version of the Farmer portrait.', accent: '#e39a2b' },
    { id: 'viking',       name: 'Viking',        price: 0, thumb: '../portraits/viking.webp',       desc: 'Horned-helm raider. 3D version of the Viking portrait.', accent: '#d97236' },
    { id: 'cowboy',       name: 'Cowboy',        price: 0, thumb: '../portraits/cowboy.webp',       desc: 'Hat, bandana and vest. 3D version of the Cowboy portrait.', accent: '#b5763a' },
    { id: 'ninja',        name: 'Ninja',         price: 0, thumb: '../portraits/ninja.webp',        desc: 'Shadow shinobi. 3D version of the Ninja portrait.', accent: '#3c4666' },
    { id: 'chef',         name: 'Chef',          price: 0, thumb: '../portraits/chef.webp',         desc: 'Tall chef hat. 3D version of the Chef portrait.', accent: '#e8e2d0' },
    { id: 'witch',        name: 'Witch',         price: 0, thumb: '../portraits/witch.webp',        desc: 'Pointed hat spellcaster. 3D version of the Witch portrait.', accent: '#7b4fd6' },
    { id: 'detective',    name: 'Detective',     price: 0, thumb: '../portraits/detective.webp',    desc: 'Suited sleuth. 3D stand-in for the Detective portrait.', accent: '#a8895a' },
    { id: 'madscientist', name: 'Mad Scientist', price: 0, thumb: '../portraits/madscientist.webp', desc: 'Lab-coated scientist. 3D stand-in for the Mad Scientist portrait.', accent: '#5fd36b' },
    { id: 'cow',          name: 'Barnyard Cow',  price: 0, thumb: '../portraits/cow.webp',          desc: 'Upright cow. 3D version of the Barnyard Cow portrait.', accent: '#9c6b4e' },
    { id: 'shiba',        name: 'Shiba Dog',     price: 0, thumb: '../portraits/shiba.webp',        desc: 'Upright pup. 3D stand-in for the Shiba Dog portrait.', accent: '#e0a04a' },
    { id: 'goblin',       name: 'Grumpy Goblin', price: 0, thumb: '../portraits/goblin.webp',       desc: 'Pointy-eared goblin. 3D version of the Grumpy Goblin portrait.', accent: '#6f9a3a' },
    { id: 'skeleton',     name: 'Skeleton',      price: 0, thumb: '../portraits/skeleton.webp',     desc: 'Shambling bones. 3D stand-in for the Skeleton portrait.', accent: '#cfd6e0' },
    { id: 'elf',          name: 'Elf',           price: 0, thumb: 'models3d/thumb_elf.webp',         desc: 'Pointy-eared elf in green.', accent: '#3f8f5a' },
    { id: 'casual',       name: 'Casual Guy',    price: 0, thumb: 'models3d/thumb_casual.webp',      desc: 'Everyday card-night regular.', accent: '#4f86f7' },
    // [BOT-DECIDED] Split mismatched stand-ins into their own characters. Q: should Shiba Dog / Skeleton lose their 3D stand-in? Options: (a) keep the stand-in until a matching 3D model exists, (b) remove it. Chose (a): Shiba Dog and Skeleton keep their 2D portrait + name unchanged; the pug and zombie ALSO appear as their own 'Suited Pug' and 'Zombie' entries with rendered portraits.
    { id: 'suited-pug',   name: 'Suited Pug',    price: 0, thumb: 'models3d/portrait_suited_pug.webp', desc: 'Pug in a black suit and tie.', accent: '#3a3a44' },
    { id: 'zombie',       name: 'Zombie',        price: 0, thumb: 'models3d/portrait_zombie.webp',    desc: 'Green shambling zombie with an exposed brain.', accent: '#6f9a3a' },
    // Gary's custom Meshy 3D characters (own rendered portraits)
    { id: 'meshy-adventurer-model-t-pose', name: "Adventurer", price: 0, thumb: 'models3d/portrait_meshy_adventurer_model_t_pose.webp', desc: "Custom Meshy 3D character: Adventurer.", accent: '#7c5cff' },
    { id: 'meshy-asylum-patient', name: "Asylum Patient", price: 0, thumb: 'models3d/portrait_meshy_asylum_patient.webp', desc: "Custom Meshy 3D character: Asylum Patient.", accent: '#7c5cff' },
    { id: 'meshy-azure-whiskers-in-a-white-dress', name: "Azure Whiskers", price: 0, thumb: 'models3d/portrait_meshy_azure_whiskers_in_a_white_dress.webp', desc: "Custom Meshy 3D character: Azure Whiskers.", accent: '#7c5cff' },
    { id: 'meshy-burlap-forest-sprite', name: "Burlap Forest Sprite", price: 0, thumb: 'models3d/portrait_meshy_burlap_forest_sprite.webp', desc: "Custom Meshy 3D character: Burlap Forest Sprite.", accent: '#7c5cff' },
    { id: 'meshy-candy-golem', name: "Candy Golem", price: 0, thumb: 'models3d/portrait_meshy_candy_golem.webp', desc: "Custom Meshy 3D character: Candy Golem.", accent: '#7c5cff' },
    { id: 'meshy-cartoon-fox', name: "Cartoon Fox", price: 0, thumb: 'models3d/portrait_meshy_cartoon_fox.webp', desc: "Custom Meshy 3D character: Cartoon Fox.", accent: '#7c5cff' },
    { id: 'meshy-chronos-minecraft-boss', name: "Chronos Construct", price: 0, thumb: 'models3d/portrait_meshy_chronos_minecraft_boss.webp', desc: "Custom Meshy 3D character: Chronos Construct.", accent: '#7c5cff' },
    { id: 'meshy-clover-the-cow-panda', name: "Clover the Cow Panda", price: 0, thumb: 'models3d/portrait_meshy_clover_the_cow_panda.webp', desc: "Custom Meshy 3D character: Clover the Cow Panda.", accent: '#7c5cff' },
    { id: 'meshy-crimson-aristocrat', name: "Crimson Aristocrat", price: 0, thumb: 'models3d/portrait_meshy_crimson_aristocrat.webp', desc: "Custom Meshy 3D character: Crimson Aristocrat.", accent: '#7c5cff' },
    { id: 'meshy-crimson-autumn-archer', name: "Crimson Autumn Archer", price: 0, thumb: 'models3d/portrait_meshy_crimson_autumn_archer.webp', desc: "Custom Meshy 3D character: Crimson Autumn Archer.", accent: '#7c5cff' },
    { id: 'meshy-crimson-rift-wraith', name: "Crimson Rift Wraith", price: 0, thumb: 'models3d/portrait_meshy_crimson_rift_wraith.webp', desc: "Custom Meshy 3D character: Crimson Rift Wraith.", accent: '#7c5cff' },
    { id: 'meshy-crimson-shadow-rogue-armor', name: "Crimson Shadow Rogue", price: 0, thumb: 'models3d/portrait_meshy_crimson_shadow_rogue_armor.webp', desc: "Custom Meshy 3D character: Crimson Shadow Rogue.", accent: '#7c5cff' },
    { id: 'meshy-crimson-eyed-cat-mystic', name: "Crimson-Eyed Cat Mystic", price: 0, thumb: 'models3d/portrait_meshy_crimson_eyed_cat_mystic.webp', desc: "Custom Meshy 3D character: Crimson-Eyed Cat Mystic.", accent: '#7c5cff' },
    { id: 'meshy-crystal-hat-mage', name: "Crystal Hat Mage", price: 0, thumb: 'models3d/portrait_meshy_crystal_hat_mage.webp', desc: "Custom Meshy 3D character: Crystal Hat Mage.", accent: '#7c5cff' },
    { id: 'meshy-crystalhorn-shaman', name: "Crystalhorn Shaman", price: 0, thumb: 'models3d/portrait_meshy_crystalhorn_shaman.webp', desc: "Custom Meshy 3D character: Crystalhorn Shaman.", accent: '#7c5cff' },
    { id: 'meshy-dark-fantasy-ranger', name: "Dark Fantasy Ranger", price: 0, thumb: 'models3d/portrait_meshy_dark_fantasy_ranger.webp', desc: "Custom Meshy 3D character: Dark Fantasy Ranger.", accent: '#7c5cff' },
    { id: 'meshy-ember-fox-rogue', name: "Ember Fox Rogue", price: 0, thumb: 'models3d/portrait_meshy_ember_fox_rogue.webp', desc: "Custom Meshy 3D character: Ember Fox Rogue.", accent: '#7c5cff' },
    { id: 'meshy-ethereal-forest-fairy', name: "Ethereal Forest Fairy", price: 0, thumb: 'models3d/portrait_meshy_ethereal_forest_fairy.webp', desc: "Custom Meshy 3D character: Ethereal Forest Fairy.", accent: '#7c5cff' },
    { id: 'meshy-the-faceless-harvest', name: "Faceless Harvest", price: 0, thumb: 'models3d/portrait_meshy_the_faceless_harvest.webp', desc: "Custom Meshy 3D character: Faceless Harvest.", accent: '#7c5cff' },
    { id: 'meshy-frostbite-jack', name: "Frostbite Jack", price: 0, thumb: 'models3d/portrait_meshy_frostbite_jack.webp', desc: "Custom Meshy 3D character: Frostbite Jack.", accent: '#7c5cff' },
    { id: 'meshy-frosthorn-horror', name: "Frosthorn Horror", price: 0, thumb: 'models3d/portrait_meshy_frosthorn_horror.webp', desc: "Custom Meshy 3D character: Frosthorn Horror.", accent: '#7c5cff' },
    { id: 'meshy-ghostfigure-8k', name: "Ghost Figure", price: 0, thumb: 'models3d/portrait_meshy_ghostfigure_8k.webp', desc: "Custom Meshy 3D character: Ghost Figure.", accent: '#7c5cff' },
    { id: 'meshy-gingerbread-bot', name: "Gingerbread Bot", price: 0, thumb: 'models3d/portrait_meshy_gingerbread_bot.webp', desc: "Custom Meshy 3D character: Gingerbread Bot.", accent: '#7c5cff' },
    { id: 'meshy-goblin-shadowblade', name: "Goblin Shadowblade", price: 0, thumb: 'models3d/portrait_meshy_goblin_shadowblade.webp', desc: "Custom Meshy 3D character: Goblin Shadowblade.", accent: '#7c5cff' },
    { id: 'meshy-grinning-nightwalker', name: "Grinning Nightwalker", price: 0, thumb: 'models3d/portrait_meshy_grinning_nightwalker.webp', desc: "Custom Meshy 3D character: Grinning Nightwalker.", accent: '#7c5cff' },
    { id: 'meshy-haloed-sentinel', name: "Haloed Sentinel", price: 0, thumb: 'models3d/portrait_meshy_haloed_sentinel.webp', desc: "Custom Meshy 3D character: Haloed Sentinel.", accent: '#7c5cff' },
    { id: 'meshy-heart-reaper', name: "Heart Reaper", price: 0, thumb: 'models3d/portrait_meshy_heart_reaper.webp', desc: "Custom Meshy 3D character: Heart Reaper.", accent: '#7c5cff' },
    { id: 'meshy-hooded-feline-rogue', name: "Hooded Feline Rogue", price: 0, thumb: 'models3d/portrait_meshy_hooded_feline_rogue.webp', desc: "Custom Meshy 3D character: Hooded Feline Rogue.", accent: '#7c5cff' },
    { id: 'meshy-hooded-frog-ranger', name: "Hooded Frog Ranger", price: 0, thumb: 'models3d/portrait_meshy_hooded_frog_ranger.webp', desc: "Custom Meshy 3D character: Hooded Frog Ranger.", accent: '#7c5cff' },
    { id: 'meshy-hooded-hazard-operative', name: "Hooded Hazard Operative", price: 0, thumb: 'models3d/portrait_meshy_hooded_hazard_operative.webp', desc: "Custom Meshy 3D character: Hooded Hazard Operative.", accent: '#7c5cff' },
    { id: 'meshy-rpg-rogue', name: "Hooded Rogue", price: 0, thumb: 'models3d/portrait_meshy_rpg_rogue.webp', desc: "Custom Meshy 3D character: Hooded Rogue.", accent: '#7c5cff' },
    { id: 'meshy-kemonoprotogenmodel', name: "Kemono Protogen", price: 0, thumb: 'models3d/portrait_meshy_kemonoprotogenmodel.webp', desc: "Custom Meshy 3D character: Kemono Protogen.", accent: '#7c5cff' },
    { id: 'meshy-lavender-ribbon-seraph', name: "Lavender Ribbon Seraph", price: 0, thumb: 'models3d/portrait_meshy_lavender_ribbon_seraph.webp', desc: "Custom Meshy 3D character: Lavender Ribbon Seraph.", accent: '#7c5cff' },
    { id: 'meshy-midnight-corsair', name: "Midnight Corsair", price: 0, thumb: 'models3d/portrait_meshy_midnight_corsair.webp', desc: "Custom Meshy 3D character: Midnight Corsair.", accent: '#7c5cff' },
    { id: 'meshy-monster', name: "Monster", price: 0, thumb: 'models3d/portrait_meshy_monster.webp', desc: "Custom Meshy 3D character: Monster.", accent: '#7c5cff' },
    { id: 'meshy-mythical-wander', name: "Mythical Wanderer", price: 0, thumb: 'models3d/portrait_meshy_mythical_wander.webp', desc: "Custom Meshy 3D character: Mythical Wanderer.", accent: '#7c5cff' },
    { id: 'meshy-patchwork-bunny', name: "Patchwork Bunny", price: 0, thumb: 'models3d/portrait_meshy_patchwork_bunny.webp', desc: "Custom Meshy 3D character: Patchwork Bunny.", accent: '#7c5cff' },
    { id: 'meshy-pixel-bunny-mecha', name: "Pixel Bunny Mecha", price: 0, thumb: 'models3d/portrait_meshy_pixel_bunny_mecha.webp', desc: "Custom Meshy 3D character: Pixel Bunny Mecha.", accent: '#7c5cff' },
    { id: 'meshy-prismatic-slime-wraith', name: "Prismatic Slime Wraith", price: 0, thumb: 'models3d/portrait_meshy_prismatic_slime_wraith.webp', desc: "Custom Meshy 3D character: Prismatic Slime Wraith.", accent: '#7c5cff' },
    { id: 'meshy-radiant-resolve', name: "Radiant Resolve", price: 0, thumb: 'models3d/portrait_meshy_radiant_resolve.webp', desc: "Custom Meshy 3D character: Radiant Resolve.", accent: '#7c5cff' },
    { id: 'meshy-the-ragged-colossus', name: "Ragged Colossus", price: 0, thumb: 'models3d/portrait_meshy_the_ragged_colossus.webp', desc: "Custom Meshy 3D character: Ragged Colossus.", accent: '#7c5cff' },
    { id: 'meshy-rustcap-wanderer', name: "Rustcap Wanderer", price: 0, thumb: 'models3d/portrait_meshy_rustcap_wanderer.webp', desc: "Custom Meshy 3D character: Rustcap Wanderer.", accent: '#7c5cff' },
    { id: 'meshy-scarab-wraith', name: "Scarab Wraith", price: 0, thumb: 'models3d/portrait_meshy_scarab_wraith.webp', desc: "Custom Meshy 3D character: Scarab Wraith.", accent: '#7c5cff' },
    { id: 'meshy-shadow-wolf-adventurer', name: "Shadow Wolf Adventurer", price: 0, thumb: 'models3d/portrait_meshy_shadow_wolf_adventurer.webp', desc: "Custom Meshy 3D character: Shadow Wolf Adventurer.", accent: '#7c5cff' },
    { id: 'meshy-sporeveil-enchanter', name: "Sporeveil Enchanter", price: 0, thumb: 'models3d/portrait_meshy_sporeveil_enchanter.webp', desc: "Custom Meshy 3D character: Sporeveil Enchanter.", accent: '#7c5cff' },
    { id: 'meshy-wraith-of-the-tattered-veil', name: "Tattered Veil Wraith", price: 0, thumb: 'models3d/portrait_meshy_wraith_of_the_tattered_veil.webp', desc: "Custom Meshy 3D character: Tattered Veil Wraith.", accent: '#7c5cff' },
    { id: 'meshy-the-watcher', name: "The Watcher", price: 0, thumb: 'models3d/portrait_meshy_the_watcher.webp', desc: "Custom Meshy 3D character: The Watcher.", accent: '#7c5cff' },
    { id: 'meshy-veiled-sentinel', name: "Veiled Sentinel", price: 0, thumb: 'models3d/portrait_meshy_veiled_sentinel.webp', desc: "Custom Meshy 3D character: Veiled Sentinel.", accent: '#7c5cff' },
    { id: 'meshy-violet-wraith', name: "Violet Wraith", price: 0, thumb: 'models3d/portrait_meshy_violet_wraith.webp', desc: "Custom Meshy 3D character: Violet Wraith.", accent: '#7c5cff' },
    { id: 'meshy-whiskerwarden', name: "Whiskerwarden", price: 0, thumb: 'models3d/portrait_meshy_whiskerwarden.webp', desc: "Custom Meshy 3D character: Whiskerwarden.", accent: '#7c5cff' },
    { id: 'meshy-white-eclipse', name: "White Eclipse", price: 0, thumb: 'models3d/portrait_meshy_white_eclipse.webp', desc: "Custom Meshy 3D character: White Eclipse.", accent: '#7c5cff' },
    { id: 'meshy-a-lean-white-furred-predator-with', name: "White-Furred Predator", price: 0, thumb: 'models3d/portrait_meshy_a_lean_white_furred_predator_with.webp', desc: "Custom Meshy 3D character: White-Furred Predator.", accent: '#7c5cff' },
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
  function notifyCharChange(id) {
    try { const P = window.HeapstormPortraits; if (P && P.broadcastChar) P.broadcastChar(true); } catch {}
    try { window.dispatchEvent(new CustomEvent('hs-char-change', { detail: { charId: id } })); } catch {}
    lastSig = ''; sync();
  }
  function buyCharacter(id) {
    const item = CHARACTERS.find(c => c.id === id); if (!item) return 'Unknown character';
    const { cs, available } = reconcile();
    if (cs.owned.includes(id)) { cs.equipped = id; writeJSON(CHAR_KEY, cs); linkPortrait(id); notifyCharChange(id); return null; } // COD-430/432: keep the 2D portrait linked & broadcast immediately
    if (available < item.price) return 'Not enough Storm Points (' + available + ' / ' + item.price + ')';
    cs.owned.push(id); cs.equipped = id;
    cs.ledger[id] = { price: item.price, after: Math.max(0, profilePoints() - (reconcile().spent) - item.price) };
    writeJSON(CHAR_KEY, cs);
    linkPortrait(id); // COD-430: free/new 3D characters stay linked to their 2D portrait (no snap-back on reload)
    notifyCharChange(id);
    return null;
  }
  function equipCharacter(id) { const cs = charState(); if (!cs.owned.includes(id)) return; cs.equipped = id; writeJSON(CHAR_KEY, cs); linkPortrait(id); notifyCharChange(id); }
  // COD-403: equipping a 3D character that has a 2D portrait also equips that portrait on the 2D side
  function linkPortrait(id) {
    const P = window.HeapstormPortraits; if (!P || !P.threeDToPortrait || !P.setSelected) return;
    const pid = P.threeDToPortrait(id);
    if (pid && P.getSelected() !== pid) P.setSelected(pid, { from3D: true });
  }
  // ...and a 2D portrait saved from an earlier visit becomes the 3D character on load when they differ
  function syncEquipFromPortrait() {
    const P = window.HeapstormPortraits; if (!P || !P.portraitTo3D) return;
    const c3 = P.portraitTo3D(P.getSelected()); if (!c3) return;
    const cs = charState();
    if (cs.equipped !== c3 && cs.owned.includes(c3)) { cs.equipped = c3; writeJSON(CHAR_KEY, cs); }
  }
  const modelKey = id => String(id || DEFAULT_CHAR).replace(/^chibi-/, '');

  // ---------- helpers ----------
  // match the 3D model to the opponent's 2D pop-out portrait when it has one
  // COD-430: online opponents show the character THEY equipped (synced over the room channel by portraits.js),
  // never the local seat+name hash stand-in. Bots keep their local portraits.
  function remoteCharOf(seatEl) {
    const R = window.__hsRemoteChars; if (!R) return null;
    const av = seatEl.querySelector('.avatar');
    const nm = seatEl.querySelector('.oname, .name');
    const nameTxt = nm && nm.textContent ? nm.textContent.replace(/\s*⛈\s*$/, '').trim() : '';
    const seatKey = seatEl.getAttribute('data-seat') || '';
    if ((av && (av.textContent || '').includes('🤖')) || /bot/i.test(nameTxt) || /^bot/i.test(seatKey)) return null;
    if (seatKey && R.bySeat && R.bySeat[seatKey]) return modelKey(R.bySeat[seatKey]);
    const nn = nameTxt.toLowerCase();
    if (nn && R.byName && R.byName[nn]) return modelKey(R.byName[nn]);
    return null;
  }
  const portraitOf = seatEl => { const img = seatEl.querySelector('.avatar img.hs-portrait-img, img.hs-portrait-img'); return img && img.dataset.charId ? img.dataset.charId : null; };
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const LABEL_COLOR = Object.fromEntries(Object.values(window.HS_COLORS.table).map(c => [c.name, c.id]));
  const LABEL_KIND = [
    [/Gary Card/, 'garyCard'], [/Carlie Card/, 'carlieCard'], [/Neil's Card/, 'neilsCard'],
    [/Wild Reverse \+8|Reverse \+8/, 'reverseDraw8'], [/10 Again/, 'tenAgain'], [/Pick-a-Colour Dump|Pick-a-Color Dump/, 'wildDiscardAll'],
    [/Final Blow/, 'finalBlow'], [/Brink/, 'brink'],
    [/Match-Wide Dump/, 'universalDump'], [/Discard All/, 'discardAll'], [/Skip Everyone/, 'skipAll'], [/Wild Reverse Draw 4/, 'wildRevDraw4'],
    [/Wild Draw 6/, 'wildDraw6'], [/Wild Draw 10/, 'wildDraw10'], [/Roulette/, 'wildRoulette'], [/Color Swap/, 'colorSwap'], [/Storm Reset/, 'handReset'],
    [/Rosa Yerk's Card/, 'rosaCard'], [/Aaron's Card/, 'aaronCard'], [/Tristen's Card|Hell Nah/, 'hellNah'], [/Target Draw 2/, 'targetDraw2'], [/Draw 2/, 'draw2'], [/Draw 4/, 'draw4'], [/Reverse/, 'reverse'], [/Skip/, 'skip'],
  ];
  function parseLabel(label, id) {
    label = label || '';
    let color = null; const cm = label.match(/^(Red|Blue|Green|Yellow)\b/); if (cm) color = LABEL_COLOR[cm[1]];
    let kind = 'number', value;
    for (const [re, k] of LABEL_KIND) if (re.test(label)) { kind = k; break; }
    if (kind === 'number') { const vm = label.match(/(\d+)\s*$/); value = vm ? +vm[1] : 0; }
    if (/^(Wild|Color Swap|Storm Reset|Rosa Yerk's Card|Aaron's Card|Tristen's Card|Hell Nah|Gary Card|Carlie Card|Neil's Card)/.test(label) || /Wild (Reverse \+8|Final Blow|Brink|Pick-a-Colou?r Dump)/.test(label)) color = null;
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


  // COD-406: per-seat card sleeves. The 2D table renders each seat's equipped sleeve inside its .sleevefan
  // (native SVG sleeves, Quaternius image sleeves, classic storm back). Read the seat's OWN sleeve id from the
  // SVG class and snapshot that sleeve's 2D markup so the 3D hand fan can paint exactly the same back.
  const sleeveArtCache = new Map(); // sleeveId -> serialized standalone SVG
  function svgSleeveId(svg) {
    if (!svg) return null;
    const m = /(?:^|\s)sleeve-([a-z0-9-]+?)(?=\s|$)/.exec((svg.getAttribute('class') || '').replace(/\bhs-sp-skinned\b/, ''));
    return m ? m[1] : 'classic';
  }
  function serializeSleeve(svg) {
    const c = svg.cloneNode(true);
    // a local Skins Pack sleeve re-skins every 2D back; drop that overlay so each seat keeps its own sleeve
    c.querySelectorAll('.hs-sp-layer').forEach(n => n.remove());
    c.removeAttribute('data-hs-sp');
    c.setAttribute('class', (c.getAttribute('class') || '').replace(/\bhs-sp-skinned\b/, '').trim());
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    c.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    c.setAttribute('width', '100'); c.setAttribute('height', '150');
    c.querySelectorAll('image').forEach(im => {
      const h = im.getAttribute('href') || im.getAttribute('xlink:href');
      if (h && !/^data:/.test(h)) { try { im.setAttribute('href', new URL(h, location.href).href); } catch {} }
    });
    return new XMLSerializer().serializeToString(c);
  }
  function sleeveOfSeat(seatEl) {
    const svg = seatEl && seatEl.querySelector('.sleevefan svg');
    const id = svgSleeveId(svg);
    if (!svg || !id) return { sleeveId: null, sleeveArt: null };
    const skinned = svg.hasAttribute('data-hs-sp') || !!svg.querySelector('.hs-sp-layer');
    let art = sleeveArtCache.get(id);
    if (!art || !skinned) { art = serializeSleeve(svg); sleeveArtCache.set(id, art); }
    return { sleeveId: id, sleeveArt: art };
  }
  function localSleeve() {
    // COD-432: Skins Pack sleeve override applies immediately mid-match
    if (document.documentElement.classList.contains('hs-sp-sleeve')) {
      const pack = readJSON('hs_skins_pack_v1', null);
      if (pack && typeof pack.sleeve === 'string') return { sleeveId: pack.sleeve, sleeveArt: null };
    }
    // your own equipped sleeve: the face-down backs in your hand (drawn cards) carry it
    const svg = document.querySelector('.app.game .hand svg.card.back') || document.querySelector('.app.game .me-seat .sleevefan svg');
    if (svg) { const id = svgSleeveId(svg); const skinned = svg.hasAttribute('data-hs-sp'); if (!sleeveArtCache.get(id) || !skinned) sleeveArtCache.set(id, serializeSleeve(svg)); return { sleeveId: id, sleeveArt: sleeveArtCache.get(id) }; }
    const prof = readJSON(PROFILE_KEY, {});
    const id = typeof prof.sleeveId === 'string' ? prof.sleeveId : 'classic';
    return { sleeveId: id, sleeveArt: sleeveArtCache.get(id) || null };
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
    players.push({ id: youId, wedgeId: wedgeIds[0] || prof0Wedge(), name: (me && me.querySelector('.oname') && me.querySelector('.oname').textContent.replace(/\s*⛈\s*$/, '')) || 'You', handCount: g.querySelectorAll('.hand .hcard').length, isTurn: !!(me && me.classList.contains('turn')), characterId: modelKey(cs.equipped), ...localSleeve() });
    const oppsDom = [...g.querySelectorAll('.seat.opp')];
    // COD-411: .seat.opp DOM order is the raw players[] order minus you, NOT clockwise turn order from you, so when you
    // are not players[0] the 3D seats (and their wedges) were shuffled around the table (turns jumped left -> right -> across).
    // The 2D seat style encodes its ring angle: left = 50% + rx*cos(A), top = 50% + ry*sin(A), A = 90deg + k*360/n with k
    // the clockwise turn-order offset from you. Sort opponents by that clockwise offset so players[k] is the k-th seat
    // clockwise from you, and give each its own wedge slice (wedge slices are in the same rotated order, you first).
    const cwOffset = (s) => {
      const st = s.getAttribute('style') || '';
      const lm = /left:[^;]*?\*\s*(-?[\d.]+)\)/.exec(st), tm = /top:[^;]*?\*\s*(-?[\d.]+)\)/.exec(st);
      if (!lm || !tm) return null;
      const a = Math.atan2(+tm[1], +lm[1]) - Math.PI / 2;
      return (a % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    };
    const keyed = oppsDom.map((s, i) => ({ s, i, k: cwOffset(s) }));
    const opps = keyed.every(o => o.k !== null) ? keyed.slice().sort((a, b) => a.k - b.k || a.i - b.i) : keyed;
    const emotes = [];
    const collectEmote = (seatEl, id) => {
      const b = seatEl.querySelector('.emote-bubble');
      if (!b) { return; }
      const kind = b.classList.contains('b-gif') ? 'gif' : b.classList.contains('b-quip') ? 'quip' : 'emoji';
      const img = b.querySelector('img');
      const value = kind === 'gif' && img ? img.src : b.textContent;
      emotes.push({ seatId: id, kind, value, at: Date.now() + 60000 }); // DOM controls lifetime
    };
    // COD-403: fallback bot 3D characters (used only if the 2D portrait engine has not tagged a seat):
    // shuffled, non-repeating draw from the FULL 3D roster including Gary's custom Meshy models.
    const onlineCode = (window.HeapstormPortraits && window.HeapstormPortraits.roomCode && window.HeapstormPortraits.roomCode()) || '';
    const botFallback = (() => {
      const pool = onlineCode ? BOT_CHARS.slice() : BOT_CHARS.filter(c => modelKey(c) !== modelKey(cs.equipped));
      const seed = onlineCode
        ? hashStr('hs-room-bots:' + onlineCode)
        : hashStr(oppsDom.map((s, i) => s.getAttribute('data-seat') || ('opp' + i)).join('|') + '|' + oppsDom.length);
      let a = seed; const rnd = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      // custom Meshy models first so bots visibly use the new roster, classics after
      return [...pool.filter(c => c.startsWith('meshy-')), ...pool.filter(c => !c.startsWith('meshy-'))].map(modelKey);
    })();
    let botFallbackIdx = 0;
    const usedChars = new Set([modelKey(cs.equipped)]);
    opps.forEach((o, k) => {
      const s = o.s, i = o.i;
      const id = s.getAttribute('data-seat') || ('opp' + i);
      const cnt = s.querySelector('.ocount b');
      const m = cnt && cnt.textContent.match(/\d+/);
      const nm = s.querySelector('.oname');
      players.push({ wedgeId: wedgeIds[k + 1] || wedgeIds[i + 1] || null, id, name: nm ? nm.textContent.replace(/\s*⛈\s*$/, '') : 'Player ' + (i + 1), handCount: m ? +m[0] : 0, isTurn: s.classList.contains('turn'), out: s.classList.contains('out'), bot: !!(s.querySelector('.avatar span') && /🤖/.test(s.querySelector('.avatar span').textContent)), characterId: (() => { const synced = remoteCharOf(s); if (synced) { usedChars.add(synced); return synced; } const pid = portraitOf(s); if (pid) { usedChars.add(pid); return pid; } let c = botFallback[botFallbackIdx++ % botFallback.length]; for (let g = 0; usedChars.has(c) && g < botFallback.length; g++) c = botFallback[botFallbackIdx++ % botFallback.length]; usedChars.add(c); return c; })(), calledLast: !!(nm && /⛈/.test(nm.textContent)), ...sleeveOfSeat(s) });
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
      pendingDraw: pending ? 1 : 0, canDraw: !!g.querySelector('.pile.deck3d.can'), deckSleeve: deckSleeve(), direction: g.querySelector('.dir-ring.ccw') ? -1 : 1, emotes: emotes.concat(synthEmotes),
    };
  }


  // COD-406: the centre draw pile keeps the table/host deck back (classic, or the local Skins Pack sleeve shown on the 2D deck)
  function deckSleeve() {
    const root = document.documentElement;
    if (root.classList.contains('hs-sp-sleeve')) {
      const pack = readJSON('hs_skins_pack_v1', null);
      if (pack && typeof pack.sleeve === 'string') return { sleeveId: pack.sleeve, sleeveArt: null, pack: true };
    }
    const svg = document.querySelector('.app.game .pile.deck3d svg.card.back');
    if (!svg) return null;
    const id = svgSleeveId(svg);
    const skinned = svg.hasAttribute('data-hs-sp');
    if (!sleeveArtCache.get('deck:' + id) || !skinned) sleeveArtCache.set('deck:' + id, serializeSleeve(svg));
    return { sleeveId: id, sleeveArt: sleeveArtCache.get('deck:' + id) };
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
        const mod = await import(BASE + '3d/heapstorm-3d.js?v=20270102p1');
        if (gen !== viewGen || mode !== '3d') return null; // switched back to 2D while loading: never build 3D
        const h = ensureHost(); if (!h) return null;
        const created = mod.createHeapstorm3D({
          container: h, assetBase: BASE + '3d/', threeBase: BASE + '3d/vendor/three/', toggle: false, startVisible: true,
          onPlayCard: (id) => { const el = document.querySelector('.app.game .hand .hcard[data-card="' + CSS.escape(id) + '"]'); tapElement(el); setTimeout(sync, 60); },
          onDraw: () => { tapElement(document.querySelector('.app.game .pile.deck3d')); setTimeout(sync, 60); },
          // COD-411: your 3D table emote buzzer toggles the game's Emote picker (same pointerdown/pointerup tap the 2D button uses)
          onEmote: () => { const btn = document.querySelector('.app.game .bottomseat .emote-open'); if (btn) tapElement(btn); setTimeout(sync, 60); },
          onInspectCard: (id) => { const el = document.querySelector('.app.game .hand .hcard[data-card="' + CSS.escape(id) + '"]'); if (el) el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 })); },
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
    // COD-411: while the 3D table (with its own emote buzzers) is showing, hide the redundant 2D Emote button; the picker panel stays
    document.documentElement.classList.toggle('hs3d-buzzers', !!active && !!(view && view.buzzers));
    syncMyCount(active);
    updateActionPrompts(active);
    if (toggle) toggle.style.display = g && !isTableScreen() ? '' : 'none';
    if (!active) {
      if (mode !== '3d') { disposeView(); if (companion) companion.onViewDisposed(); } // 2D mode: zero 3D rendering and zero lingering WebGL memory (COD-419 clears moves)
      else if (view) view.setVisible(false);       // 3D mode but not at the table: pause only
      return;
    }
    const h = ensureHost(); if (!h) return;
    ensureView().then(v => {
      if (!v || mode !== '3d') return;
      v.setVisible(true);
      const st = readState(); if (!st) return;
      if (companion) companion.onTableState(st, v); // COD-419
      botEmotes(st); st.emotes = st.emotes.concat([]);
      { const fresh = readState(); if (fresh) st.emotes = fresh.emotes; }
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
      card.innerHTML = '<div class="hs3d-char-thumb"><img alt="' + c.name + '" loading="lazy" src="' + (c.thumb ? (c.thumb.startsWith('../') ? BASE + c.thumb.slice(3) + '?v=20261224r2' : BASE + '3d/' + c.thumb + '?v=20261224r2') : BASE + '3d/models3d/thumb_' + c.file + '.webp?v=20261224r2') + '"></div>' +
        '<div class="hs3d-char-name">' + c.name + '</div><div class="hs3d-char-desc">' + c.desc + '</div>';
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'hs3d-char-act';
      btn.textContent = eq ? '✓ Equipped' : owned ? 'Equip' : '⚡ ' + c.price;
      btn.disabled = eq;
      btn.addEventListener('click', () => {
        if (owned) equipCharacter(c.id); else { const err = buyCharacter(c.id); if (!err) linkPortrait(c.id); if (err) { let m = panel.querySelector('.hs3d-char-msg'); if (!m) { m = document.createElement('div'); m.className = 'hs3d-char-msg'; panel.appendChild(m); } m.textContent = err; return; } }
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

  // COD-403: permanent WebGL context death -> remount the 3D view once; if it dies again, fall back to 2D with a toast
  let remounts = 0, lastRemountAt = 0;
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'hs3d-toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.classList.add('show'), 20); setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 5200);
  }
  window.addEventListener('hs3d-context-dead', () => {
    if (mode !== '3d') return;
    const now = Date.now();
    if (now - lastRemountAt > 60000) remounts = 0; // a fresh incident later gets its own remount attempt
    lastRemountAt = now;
    disposeView();
    if (remounts < 1) { remounts++; failed = false; lastSig = ''; sync(); }
    else { setMode('2d'); toast('3D graphics ran out of memory on this device, so the 2D table is shown. Tap the 3D Table button to try 3D again.'); }
  });


  // ---------- COD-409: bold 3D action callouts, dancing Draw button, emote bubbles above nametags, quick actions off the hand ----------
  // Gary: pending draw stacks ("Stack +2+, play Red Reverse, or take +4") showed only as a tiny pill on the 3D table rim,
  // and drawing (incl. when you have no playable card) needs a big centre-screen prompt that is impossible to miss.
  const callout = { el: null, kind: '', key: '', toastEl: null, toastTimer: 0, lastTop: null, topSeen: false };
  function deckEl() { return document.querySelector('.app.game .pile.deck3d'); }
  function topLabel(g) {
    const pop = g.querySelector('.discard .pop'); if (!pop) return '';
    return pop.getAttribute('aria-label') || (pop.querySelector('[aria-label]') && pop.querySelector('[aria-label]').getAttribute('aria-label')) || '';
  }
  function ensureCallout() {
    if (callout.el && callout.el.isConnected) return callout.el;
    const el = document.createElement('div');
    el.className = 'hs3d-callout'; el.hidden = true;
    el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-live', 'assertive');
    el.innerHTML = '<div class="hs3d-callout-card"><div class="hs3d-callout-kicker"></div><div class="hs3d-callout-badge"></div><div class="hs3d-callout-sub"></div><button type="button" class="hs3d-callout-btn"></button></div>';
    const btn = el.querySelector('.hs3d-callout-btn');
    const fire = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (btn.disabled) return;
      btn.disabled = true; setTimeout(() => { btn.disabled = false; }, 450); // no double draws from a double tap
      const deck = deckEl();
      if (deck) tapElement(deck);            // same pointerdown/pointerup path the 3D deck tap uses -> React draw handler
      setTimeout(() => { lastSig = ''; sync(); }, 80);
    };
    btn.addEventListener('click', fire);
    document.body.appendChild(el);
    callout.el = el;
    return el;
  }
  function handTopEstimate() {
    // the 3D hand fan rises roughly 80-90px above the (hidden) 2D hand box
    const hand = document.querySelector('.app.game .bottomseat .hand') || document.querySelector('.app.game .bottomseat');
    const r = hand ? hand.getBoundingClientRect() : null;
    let top = r && r.height > 0 ? r.top - 92 : window.innerHeight * 0.6;
    const qa = document.querySelector('.app.game .bottomseat .quickacts');
    if (qa && document.documentElement.classList.contains('hs3d-on')) { const q = qa.getBoundingClientRect(); if (q.height > 0 && q.top < top && q.bottom > top - 200) top = Math.min(top, q.top); }
    return top;
  }
  function placeCallout(el) {
    const hud = document.querySelector('.app.game .hud');
    const topLimit = (hud ? Math.max(0, hud.getBoundingClientRect().bottom) : 52) + 10;
    const card = el.querySelector('.hs3d-callout-card');
    card.style.transform = '';
    const h = card.offsetHeight || 200;
    const bottomLimit = Math.max(topLimit + h + 24, handTopEstimate() - 14);
    let cy = window.innerHeight * 0.45;
    cy = Math.min(cy, bottomLimit - h / 2);
    cy = Math.max(cy, topLimit + h / 2);
    el.style.top = Math.round(cy) + 'px';
    el.style.left = Math.round(window.innerWidth / 2) + 'px';
    // very short viewports: scale down so it still fits between the top bar and the hand
    const avail = bottomLimit - topLimit;
    const sc = avail < h ? Math.max(0.62, avail / h) : 1;
    card.style.setProperty('--fit', sc.toFixed(3));
  }
  function showCallout(kind, badge, sub, btnText, key) {
    const el = ensureCallout();
    clearActionToast(); // COD-409: never let a special-card toast sit on top of the big callout
    const changed = callout.key !== key || callout.kind !== kind || el.hidden;
    el.classList.toggle('stack', kind === 'stack');
    el.classList.toggle('draw', kind === 'draw');
    el.dataset.kind = kind;
    if (changed) {
      el.querySelector('.hs3d-callout-kicker').textContent = kind === 'stack' ? '⚠ DRAW STACK ON YOU' : 'YOUR TURN';
      el.querySelector('.hs3d-callout-badge').textContent = badge;
      el.querySelector('.hs3d-callout-sub').textContent = sub;
      const btn = el.querySelector('.hs3d-callout-btn'); btn.textContent = btnText; btn.disabled = false;
      btn.setAttribute('aria-label', btnText + ' (same as tapping the deck)');
      el.hidden = false;
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    }
    callout.kind = kind; callout.key = key;
    document.documentElement.classList.add('hs3d-callout-on');
    placeCallout(el);
  }
  function hideCallout() {
    if (callout.el && !callout.el.hidden) callout.el.hidden = true;
    callout.kind = ''; callout.key = '';
    document.documentElement.classList.remove('hs3d-callout-on');
  }
  const SPECIAL_RE = /Draw 2|Draw 4|Draw 6|Draw 10|Skip|Reverse|Wild|Roulette|Storm Reset|Color Swap|Discard All|Match-Wide Dump/i;
  function actionToast(text, tone) {
    if (callout.toastEl) callout.toastEl.remove();
    clearTimeout(callout.toastTimer);
    const t = document.createElement('div');
    t.className = 'hs3d-action-toast' + (tone ? ' ' + tone : ''); t.setAttribute('role', 'status'); t.textContent = text;
    document.body.appendChild(t);
    const hud = document.querySelector('.app.game .hud');
    t.style.top = Math.round((hud ? hud.getBoundingClientRect().bottom : 52) + 14) + 'px';
    requestAnimationFrame(() => t.classList.add('show'));
    callout.toastEl = t;
    callout.toastTimer = setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); if (callout.toastEl === t) callout.toastEl = null; }, 1800);
  }
  function clearActionToast() { clearTimeout(callout.toastTimer); if (callout.toastEl) { callout.toastEl.remove(); callout.toastEl = null; } }
  function updateActionPrompts(active) {
    const g = gameRoot();
    if (!active || !g) { hideCallout(); clearActionToast(); callout.topSeen = false; callout.lastTop = null; placeQuickacts(false); return; }
    placeQuickacts(true);
    // COD-432: .hs3d-callout lives on document.body at z-index 66, above .app.game (z-index 4), so it would cover
    // .app.game > .modal (Wild color picker when stacking +10/+6/+4 on a Draw Stack, and the Store modal).
    if (document.querySelector('.modal')) { hideCallout(); clearActionToast(); return; }
    const deck = deckEl();
    const status = g.querySelector('.arena .status');
    const statusTxt = status ? status.textContent.trim() : '';
    const mine = !!(status && status.classList.contains('mine'));
    const take = !!(deck && deck.classList.contains('take'));
    const pulse = !!(deck && deck.classList.contains('pulse'));
    const can = !!(deck && deck.classList.contains('can'));
    const ended = !!g.querySelector('.endpanel');
    if (!ended && take) {
      const deckTxt = deck.textContent || '';
      const m = /Take \+(\d+)/.exec(deckTxt) || /take \+(\d+)/i.exec(statusTxt);
      const n = m ? m[1] : '';
      const sub = /^(Stack|Take) /.test(statusTxt) ? statusTxt : ('Take +' + n);
      const canStack = /^Stack /.test(statusTxt);
      showCallout('stack', '+' + n + ' INCOMING!', sub + (canStack ? ' — tap a glowing card to stack, or:' : ''), '🔥 Take +' + n, 'stack|' + n + '|' + sub);
    } else if (!ended && can && pulse && !take) {
      showCallout('draw', 'DRAW CARD!', 'No playable card — draw from the deck', '🂠 DRAW CARD!', 'draw');
    } else hideCallout();
    // brief high-visibility toast when a special action card lands while it is not your forced response
    const lbl = topLabel(g);
    if (callout.topSeen && lbl && lbl !== callout.lastTop && SPECIAL_RE.test(lbl) && !callout.kind) {
      const who = mine ? '' : '';
      actionToast('⚡ ' + lbl.replace(/\s+/g, ' ').trim().toUpperCase() + ' PLAYED!', /Draw|Skip/.test(lbl) ? 'danger' : '');
    }
    if (lbl) { callout.lastTop = lbl; callout.topSeen = true; }
  }

  // Emote / Playable (and Draw / Call) quick actions: lift them clear above the 3D hand fan, pinned to the right edge.
  function placeQuickacts(active) {
    const qa = document.querySelector('.app.game .bottomseat .quickacts');
    if (!qa) return;
    if (!active) { if (qa.dataset.hs3dLift) { qa.style.removeProperty('bottom'); delete qa.dataset.hs3dLift; } return; }
    const hand = document.querySelector('.app.game .bottomseat .hand') || document.querySelector('.app.game .bottomseat');
    if (!hand) return;
    const hr = hand.getBoundingClientRect(); if (!hr.height) return;
    const fanTop = hr.top - 92;
    const pb = window.innerHeight; // quickacts is position:fixed in 3D (heapstorm-3d.css)
    const bottom = Math.round(pb - fanTop + 10);
    qa.dataset.hs3dLift = '1';
    if (qa.style.bottom !== bottom + 'px') qa.style.bottom = bottom + 'px';
  }

  // Emote bubbles: larger, with a tail, anchored ABOVE the speaker's final (possibly staggered) nametag with a gap,
  // clamped below the top edge; if there is no room above, park beside the nametag instead of covering it.
  function rectsOverlap(a, b, pad) { pad = pad || 0; return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad; }
  function placeEmoteBubbles() {
    if (!document.documentElement.classList.contains('hs3d-on')) return;
    const overlay = document.querySelector('.hs3d-overlay'); if (!overlay) return;
    const or = overlay.getBoundingClientRect();
    const badges = [...overlay.querySelectorAll('.hs3d-badge')].filter(b => b.style.display !== 'none').map(b => b.getBoundingClientRect());
    const wants = [];
    overlay.querySelectorAll('.hs3d-emote:not(.hs3d-emote-local)').forEach(bub => {
      if (bub.style.display === 'none') return;
      const badge = bub.previousElementSibling;
      if (!badge || !badge.classList.contains('hs3d-badge')) return;
      bub.classList.toggle('quip', bub.style.fontSize === '18px');
      bub.classList.add('hs3d-emote-lifted');
      const W = overlay.clientWidth, H = overlay.clientHeight;
      const bw = bub.offsetWidth || 60, bh = bub.offsetHeight || 40;
      const own = badge.getBoundingClientRect();
      const gap = 12;
      let cx = (own.left + own.right) / 2 - or.left;
      cx = Math.max(bw / 2 + 4, Math.min(W - bw / 2 - 4, cx));
      let bottom = own.top - or.top - gap; // bubble bottom edge (bubble uses translate(-50%,-100%))
      const boxAt = (cx, bottom) => ({ left: or.left + cx - bw / 2, right: or.left + cx + bw / 2, top: or.top + bottom - bh, bottom: or.top + bottom });
      // lift above any other nametag the bubble would cover
      for (let it = 0; it < 6; it++) {
        const box = boxAt(cx, bottom);
        const hit = badges.find(b => rectsOverlap(box, b, 4));
        if (!hit) break;
        bottom = hit.top - or.top - gap;
      }
      let side = false;
      if (bottom - bh < 4) {
        // no room above: place beside the nametag
        side = true;
        const rightCx = own.right - or.left + 10 + bw / 2, leftCx = own.left - or.left - 10 - bw / 2;
        cx = rightCx + bw / 2 <= W - 4 ? rightCx : leftCx;
        cx = Math.max(bw / 2 + 4, Math.min(W - bw / 2 - 4, cx));
        bottom = own.bottom - or.top + (bh - own.height) / 2;
        bottom = Math.max(bh + 4, Math.min(H - 4, bottom));
      }
      bub.classList.toggle('side', side);
      bub.__want = { cx, bottom, bw, bh, or };
      wants.push(bub);
    });
    // COD-409/COD-433: resolve all bubble-vs-bubble overlaps BEFORE writing style.left/top once.
    // Writing unlifted coords in loop 1 and lifted coords in loop 2 ping-ponged the style MutationObserver
    // into an infinite synchronous microtask loop ("This page isn't responding") whenever 2+ bubbles overlapped.
    wants.sort((a, b) => a.__want.cx - b.__want.cx);
    const placed = [];
    for (const bub of wants) {
      const w = bub.__want; const { bw, bh, or } = w;
      const box = () => ({ left: or.left + w.cx - bw / 2, right: or.left + w.cx + bw / 2, top: or.top + w.bottom - bh, bottom: or.top + w.bottom });
      for (let it = 0; it < 8; it++) {
        const hit = placed.find(q => rectsOverlap(box(), q, 5));
        if (!hit) break;
        const nb = hit.top - or.top - 8;
        if (nb - bh < 2) {
          const hc = (hit.left + hit.right) / 2; const b = box();
          w.cx += (or.left + w.cx) < hc ? -(b.right - hit.left + 6) : (hit.right - b.left + 6);
          w.cx = Math.max(bw / 2 + 4, Math.min(overlay.clientWidth - bw / 2 - 4, w.cx));
          break;
        }
        w.bottom = nb;
      }
      placed.push(box());
      const curL = parseFloat(bub.style.left), curT = parseFloat(bub.style.top);
      if (!bub.style.left || !Number.isFinite(curL) || Math.abs(curL - w.cx) > 0.6) bub.style.left = w.cx.toFixed(1) + 'px';
      if (!bub.style.top || !Number.isFinite(curT) || Math.abs(curT - w.bottom) > 0.6) bub.style.top = w.bottom.toFixed(1) + 'px';
    }
  }
  // COD-433: guard re-entrancy, only react to .hs3d-emote/.hs3d-badge style changes, and drain our own
  // records with takeRecords() so placeEmoteBubbles() can never re-trigger itself in a microtask loop.
  let placingEmotes = false;
  function runPlaceEmoteBubbles() {
    if (placingEmotes) return;
    placingEmotes = true;
    try { placeEmoteBubbles(); }
    finally {
      try { emoteObs.takeRecords(); } catch {}
      placingEmotes = false;
    }
  }
  const emoteObs = new MutationObserver((muts) => {
    if (placingEmotes) return;
    for (let i = 0; i < muts.length; i++) {
      const t = muts[i].target;
      if (t && t.nodeType === 1 && (t.classList.contains('hs3d-emote') || t.classList.contains('hs3d-badge'))) {
        runPlaceEmoteBubbles();
        return;
      }
    }
  });
  emoteObs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style'] });
  (function emoteLoop() { runPlaceEmoteBubbles(); requestAnimationFrame(emoteLoop); })();

  // ---------- boot ----------
  let scheduled = false;
  // COD-414: every Storm call (you, a bot, or an online opponent) fires storm-vfx.js's "hs-storm-vfx" event.
  // In 3D mode, pass it to the view so the horror wraiths appear behind the table and players.
  let lastWraithFire = 0;
  function fireWraiths(who) {
    if (mode !== '3d' || !view || !view.isVisible || !view.isVisible() || !view.triggerStormWraiths) return false;
    try { view.triggerStormWraiths(who); lastWraithFire = Date.now(); return true; } catch (err) { console.warn('[storm-wraiths] trigger failed', err); return false; }
  }
  window.addEventListener('hs-storm-vfx', e => { fireWraiths(e.detail && e.detail.who); });
  // COD-431: rock-solid fallback. Watch every seat's calledLast badge (opponent "Name ⛈", or the
  // "STORM! ⛈" seat callout, which is how YOUR OWN call shows since your nameplate has no ⛈).
  // When any seat flips not-called -> called and the horror crowd was not started in the last 1.5 s,
  // start it here, so a missed hs-storm-vfx event can never hide the crowd.
  let calledPrevSeats = null;
  function checkCalledFallback() {
    const seats = document.querySelectorAll('.app.game .seat');
    if (!seats.length) { calledPrevSeats = null; return; }
    const now = new Set(); let flipped = null;
    seats.forEach((s, i) => {
      const key = s.getAttribute('data-seat') || ('s' + i);
      const nm = s.querySelector('.oname');
      const called = !!(nm && /⛈/.test(nm.textContent)) || !!s.querySelector('.seat-callout.c-storm');
      if (!called) return;
      now.add(key);
      if (calledPrevSeats && !calledPrevSeats.has(key) && flipped === null) flipped = nm ? nm.textContent.replace(/\s*⛈\s*$/, '') : '';
    });
    const hadBaseline = !!calledPrevSeats;
    calledPrevSeats = now;
    if (hadBaseline && flipped !== null && Date.now() - lastWraithFire > 1500) fireWraiths(flipped);
  }
  setInterval(checkCalledFallback, 200);
  new MutationObserver(checkCalledFallback).observe(document.body, { childList: true, subtree: true, characterData: true });

  function schedule() { if (scheduled) return; scheduled = true; requestAnimationFrame(() => { scheduled = false; ensureToggle(); sync(); syncStore(); }); }
  function forceSync() { lastSig = ''; sync(); }
  function boot() {
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-label'] });
    window.addEventListener('resize', () => { layoutHost(); schedule(); });
    // COD-432: immediate mid-game sync for remote/local 3D character swaps and all cosmetic changes
    ['hs-remote-char', 'hs-char-change', 'hs-skins-pack-change', 'hs-host-bg-change'].forEach(ev => window.addEventListener(ev, forceSync));
    window.addEventListener('storage', e => { if (!e || !e.key || /hs_(3d_characters|avatar|profile|skins_pack|host_table_bg)/.test(e.key)) forceSync(); });
    document.addEventListener('click', e => {
      if (e.target && e.target.closest && e.target.closest('.store-modal .store-act button')) {
        setTimeout(forceSync, 80);
        setTimeout(forceSync, 450);
      }
    }, true);
    setInterval(() => { if (mode === '3d') { lastSig = ''; sync(); } }, 700); // catches emote expiry
    schedule();
    syncEquipFromPortrait();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.Heapstorm3DBridge = { showEmote: pushEmote, triggerStormWraiths: who => !!(view && view.triggerStormWraiths && view.triggerStormWraiths(who)), get view() { return view; }, setMode, get mode() { return mode; }, readState, charState, reconcile, buyCharacter, equipCharacter, CHARACTERS };
})();
