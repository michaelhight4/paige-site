# Lane 4 notes: custom characters rigged and smoothed (branch cc/hs-meshy-rig-smooth)

## Decisions
- [BOT-DECIDED] How to keep 20k-triangle files small? Options: plain glTF, Meshopt, Draco. Chose Draco with the r170 decoder vendored under `heapstorm/3d/vendor/three/addons/libs/draco`.
- [BOT-DECIDED] Where do per-model arm and seat values live? Options: a table in heapstorm-3d.js, a JSON file, data inside each `.glb`. Chose node extras `hs` inside the `.glb`, so other rigs and lanes are untouched.
- [BOT-DECIDED] Which skin weights? Options: heat only, distance only, best of both. Both are computed and the one that stretches less when seated is used.
- [BOT-DECIDED] Triangle budget? 20k in general; more for Candy Golem (34k), Kemono Protogen (28k) and Crimson-Eyed Cat Mystic (24k). Originals at or under 25k were not reduced.
- [BOT-DECIDED] Shading after reduction? Copied the original high-resolution normals onto the reduced meshes instead of recomputing them.
- [BOT-DECIDED] Weapons in the hands? Options: keep, delete, hide. Split into a `Weapon` mesh, which the table view already hides; portraits still show them.
- [BOT-DECIDED] Hands fused to laps, dresses or each other (Kemono Protogen, Radiant Resolve, Azure Whiskers, White Eclipse, Pixel Bunny, Corsair)? Cut the contact faces and closed the holes.
- [BOT-DECIDED] Odd source poses? Kemono Protogen re-stood, hunched creatures straightened a little, Autumn Archer turned 90 degrees to face front, White Eclipse's bench removed.
- [BOT-DECIDED] Prismatic Slime has no legs: it stands on the floor and swallows the chair instead of floating on the cushion.
- [BOT-DECIDED] Short `Idle` clip added to every model (small breathing and head sway).
- [BOT-DECIDED] Suited Pug: smooth the old mesh or rebuild? The head was about 100 vertices with the eyes hidden behind the ears, so the head was rebuilt; suit smoothed; skeleton and Idle kept. Shiba Dog uses the same file and also improves.
- [BOT-DECIDED] Browser caches: model and portrait names are unchanged, so their URLs now carry a version (`MODEL_V` in heapstorm-3d.js, `?v=` on portrait thumbs).
- [BOT-DECIDED] Audit statuses: "matched" means same idea and recognisable, not identical.

## Merging with lane 1 (cc/hs-3d-animations-polish)
Both branches edit heapstorm-3d.js. Prefer lane 1's measured seating, chair and fan placement over `fitChair` here; keep `rigData`/`holdFor`, the Draco loader and `MODEL_V`. Re-check the contact sheet after merging (`tools/meshy_rig/qa/contact.cjs`).

## Known leftovers
- Crimson Shadow Rogue has no head in the original file. Ember Fox Rogue has an extra foot behind it in the original.
- Azure Whiskers' tail is fused to the wrists in the original, so a little tail stays with the right hand.
- The Watcher and White-Furred Predator have very long claws that partly cover them from some seats.
- Older human characters (pirate, chef, detective and others) have near-black faces; already so before this branch.
- Store text still contains "3D" (section title and custom character descriptions); already so before this branch and not changed, as instructed.

## Triangles and file size per character (KB)
| character | triangles | KB |
|---|---|---|
| a_lean_white_furred_predator_with | 19999 | 689 |
| adventurer_model_t_pose | 20000 | 298 |
| asylum_patient | 19999 | 571 |
| azure_whiskers_in_a_white_dress | 19719 | 339 |
| burlap_forest_sprite | 20000 | 528 |
| candy_golem | 34000 | 651 |
| cartoon_fox | 10360 | 236 |
| chronos_minecraft_boss | 12747 | 451 |
| clover_the_cow_panda | 20000 | 479 |
| crimson_aristocrat | 19999 | 531 |
| crimson_autumn_archer | 19982 | 617 |
| crimson_eyed_cat_mystic | 24000 | 475 |
| crimson_rift_wraith | 19999 | 262 |
| crimson_shadow_rogue_armor | 19999 | 469 |
| crystal_hat_mage | 19999 | 344 |
| crystalhorn_shaman | 20000 | 362 |
| dark_fantasy_ranger | 10137 | 310 |
| ember_fox_rogue | 19999 | 491 |
| ethereal_forest_fairy | 20000 | 410 |
| frostbite_jack | 20000 | 395 |
| frosthorn_horror | 19999 | 606 |
| ghostfigure_8k | 20000 | 288 |
| gingerbread_bot | 20000 | 432 |
| goblin_shadowblade | 20000 | 437 |
| grinning_nightwalker | 5836 | 82 |
| haloed_sentinel | 20000 | 366 |
| heart_reaper | 19999 | 414 |
| hooded_feline_rogue | 19999 | 390 |
| hooded_frog_ranger | 20000 | 438 |
| hooded_hazard_operative | 20000 | 441 |
| kemonoprotogenmodel | 27845 | 645 |
| lavender_ribbon_seraph | 19999 | 515 |
| midnight_corsair | 19913 | 476 |
| monster | 19999 | 476 |
| mythical_wander | 20000 | 319 |
| patchwork_bunny | 20000 | 466 |
| pixel_bunny_mecha | 19981 | 396 |
| prismatic_slime_wraith | 13641 | 298 |
| radiant_resolve | 19819 | 431 |
| rpg_rogue | 15477 | 288 |
| rustcap_wanderer | 20000 | 417 |
| scarab_wraith | 19999 | 552 |
| shadow_wolf_adventurer | 20000 | 575 |
| sporeveil_enchanter | 20000 | 348 |
| the_faceless_harvest | 20000 | 269 |
| the_ragged_colossus | 20000 | 424 |
| the_watcher | 19945 | 537 |
| veiled_sentinel | 12449 | 287 |
| violet_wraith | 20000 | 553 |
| whiskerwarden | 12580 | 261 |
| white_eclipse | 17138 | 342 |
| wraith_of_the_tattered_veil | 20000 | 437 |
