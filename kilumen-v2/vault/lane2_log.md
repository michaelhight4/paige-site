# Kilumen V2 — Lane 2 log

Append progress and `[BOT-DECIDED]` entries here (question — options considered — choice).

## Progress (Dec 23, 2026)

**Audio engine** (`src/audio/v2/`, mounted by `src/audio/audio.js`): own Web Audio synth + worker. 135 layered cues (218 variants), a hit and a cast cue for each of the 24 elements, footsteps for 12 terrains, 9 ambience beds + wildlife one-shots, room / cave / hall space.
Music: approved recordings stay the lead; synced pad / percussion stems sit under them, plus a low-HP tension layer in battle and 9 new original songs for places that only had random placeholder loops. Measured: every track -16.2 to -17.9 LUFS, peaks -2.4 dB or lower, spread 1.7 LU (`node tools/v2_audio_fx/measure_mix.mjs`).

**FX** (`src/fx/`): pixel particle engine; per-element hit + cast recipes; hit-stop, whole-pixel shake, recoil, 1-2 frame flash, damage / crit / heal numbers; pixel-diamond battle wipe (replaces the white flash); footstep dust, hop landings, water rings, petals / leaves / snow / embers / spores / fireflies / dust motes.
**Options:** new rows Ambience volume, Screen shake, Reduce flashing.

**Checks:** full suite 913 tests, 888 pass, 25 fail; the same 25 failed before this lane started (mostly python missing on this PC). New: `tests/v2_audio.test.mjs` (11), `tests/v2_fx.test.mjs` (13). Played live in Chrome from a real save: wild win, full trainer win, capture, ledge hop, real-time battle, heal machine, evolution, reduced motion, 5 other maps; no console errors; 99-144 fps at 1920x1080, 104-144 fps at 1280x800. Screenshots: `shots/v2_audio_fx/` (`node tools/v2_audio_fx/shots.mjs`).

**Not checked:** nobody has listened to the sound yet. It is verified by measurement (loudness, peaks, loop length, clicks) and by which cues fire, not by ear. The badge jingle was triggered directly, not by beating a Master. Bike, rail and fishing sounds are wired but were not played live.

## QA + polish pass (Dec 23, 2026, second session)

**Correction to the entry above:** it read as if the whole cue list was in the game. It was not: `pickup`, `coin`, `tab`, `door_shop` were in the bank but never played, `stairs` was almost never heard, `error` only played in battle, and the trainer "spotted" moment asked for a cue that did not exist. All are wired now, and a test fails if a cue is missing or unused.

**Fixed**
- 26 rooms were treated as outdoors (3 town shops, the 9 Aurelith arena maps, lighthouse and lab floors and others): birds, wind, leaves and fireflies indoors. Rooms are now recognised from their floor / wall tiles (`placeOf` in `scape.js`), not only from the map name.
- Snowfields without "snow" in the name (Cloudway, Cloudline, Cairnfold, First Lab grounds) get snow, not petals.
- Caves other than Greystone played town / trail music; they now play the cave song.
- Landing in water never drew its ring (the code sat behind a comment).
- Staircases and cave mouths played a door creak.
**Added:** hall song "trial" (original, A minor, 100 BPM, -17.8 LUFS) for Masters' halls, arena and stadium; trainer-spotted sting; shop door chime; coin / refusal sounds in shops; menu tab sound; found-item and prize sounds.
**Visual polish:** one-pixel keyline on battle particles; an impact core for dark, devil, mystic, spirit and rain (they were almost empty on the frame the hit-stop holds); fuller grass hit; damage numbers sit above the head; fireflies glow yellow-green.

**Checks:** 919 tests, 894 pass, 25 fail: the same 25 as before this lane, from this PC (python3 and the `ngraph.graph` package missing, tests that build Windows paths wrongly) plus `visitor_pc` and other checks not looked into. New live check `node tools/v2_audio_fx/live_check.mjs` (real game): bike, rail ride, fishing cast, trainer spotting, shop, stairs, cave mouth, hall, snowfield all pass, no console errors. Loudness: every track -16.2 to -17.9 LUFS, spread 1.7 LU. 144 fps at 1280x800 and 1920x1080. New evidence: `shots/v2_audio_fx/elements_sheet.png` (all 24 elements, `node tools/v2_audio_fx/sheet.mjs`).

**Still not checked:** nobody has listened to any of it. The badge jingle was again triggered directly, not by beating a Master. The water-landing ring was triggered by calling the landing code on a water cell. A full fish catch was not played (only the cast). Not captured at 1280x720 or 2560x1440. No 10-minute keyboard / gamepad playtest.

- [BOT-DECIDED] How to tell rooms from outdoors? - longer name list / the map's no-bike flag / ground tiles - tiles: Gullhaven is outdoors with no bike, while rooms are 84-100% floor + wall tiles and everything else is under 10%.
- [BOT-DECIDED] Hall music - keep the shop tune / battle loop / new song - new song in the battle key at the town tempo (vault: halls tense).
- [BOT-DECIDED] Cinder towns use mud tiles - squelch / dry steps - dry path steps.
- [BOT-DECIDED] Dark elements' outline - dark / light - light, or they vanish on dark creatures.
- [BOT-DECIDED] Where to add the new sounds - in each screen's file / in `src/fx/v2_fx.js` - the hook file, to avoid merge conflicts; one guarded line in `overworld.js` startWarp picks door / stairs / cave.

**For other lanes**
- Lane 3 (gameplay, also in V1): a trainer only spots you if you stop on a watched square; holding a direction walks straight past (`src/overnight/sight.js` tick returns while moving). Not changed.
- Lane 1: `src/overworld/clock.js` INDOOR_OR_CAVE misses the same 26 rooms, so they likely get night colouring indoors. `placeOf(map).indoor` can be reused.

## QA + polish pass 2 (Dec 23, 2026, third session)

The lane list was already complete, so this was a QA pass on the items the last entry listed as not checked.

**Fixed**
- Landing and step dust were flat cream blocks: now small shaded clouds that hollow out and break up (path, sand, snow, hard floors).
- Hit shapes that bunched up now burst evenly (normal, light, dark, devil, mystic, spirit, rain, legendary, crits). Demon claws are three clean slashes instead of three random ones, one of them beside the creature.
- Creature flash is limited to 3 a second, as the vault asks; before, nothing stopped a fast multi-hit going over.
- Two level-ups in a row: the music came back up in the middle of the second jingle.
- With all 28 voices busy, a new sound fell back to the V1 sound on top of the V2 mix. Now hits, jingles and menu sounds replace a footstep or bird, and footsteps / birds are skipped.

**Added:** `node tools/v2_audio_fx/listen.mjs` prints the address of a soundboard with every cue, song and ambience bed, for a person to listen to. `node tools/v2_audio_fx/deep_check.mjs` (fish catch, gamepad, soak; about a minute). `shots.mjs` takes window sizes.

**Checks:** 922 tests, 897 pass, 25 fail: the same 25 as before. Run once with a temporary loader (not in the repo) that fixes Windows import paths, 12 of those 25 passed; the other 13 are missing python3 / playwright / `ngraph.graph`, Windows paths, or files checked out with Windows line endings (`visitor_pc`), not this lane's code. That loader run was before this session's changes.
Live: `live_check` 27 of 27; full fish catch into battle; a wild battle won with gamepad A only; 50 s soak at 1920x1080 (11 map changes, 6 battles) at 124-144 fps with no pile-up; no console errors. Loudness spread 1.7 LU. New sizes captured: 1280x720 (144 fps) and 2560x1440 (97 fps world, 144 battle).

**Still not checked:** nobody has listened to it. The gamepad was simulated, not a real one. The soak is 50 seconds of random input, not a 10-minute playtest. The badge jingle is still triggered directly, not by beating a Master.

**For Lane 3:** Start on a gamepad never opens the main menu. `src/ui/ui.js` `_input` reads Start only while a menu is already open, and `_wrapStep` calls it only then. Same code on the Lane 3 branch. Not changed here (Lane 3's file); `deep_check` prints it as KNOWN.

- [BOT-DECIDED] Sounds when all voices are busy - drop the new one / steal the oldest / steal by importance - by importance: a hit matters more than a footstep.
- [BOT-DECIDED] Flash limit - per creature / whole battle - whole battle, because the 3 Hz rule is about what the eye sees.
- [BOT-DECIDED] Gamepad Start bug - fix here / hand over - handed to Lane 3 (their file, open changes on their branch).

## QA + polish pass 3: capture, evolution, status moments (Dec 23, 2026, fourth session)

The lane list was already complete. Earlier passes checked that capture and evolution played, not how they looked frame by frame. This pass recorded them (upgrade plan, Audio/FX item 4).

**Fixed**
- Capture: the success stars burst on the empty platform where the creature had been, and the break-free burst came after the creature was already back. Both now happen at the crystal in the trainer's hand, on the right frame, once. The absorb particles were never triggered; they are now.
- Evolution: about five seconds were silent between the first and last sound, and stopping it with B made no sound. Each stage now has its own sound (rising pulse, reveal, stop), and the jingle lands on the burst instead of a second after it. The area music steps back for the whole scene.
- Fainting was almost invisible: now rising wisps and dust. Stat arrows and the drowsy Z were too small to read on a dark creature: larger, evenly spaced, Z redrawn.
**Added:** evolution particles in the new form's element (flames, drops, leaves...), sound only under reduced motion (`src/fx/v2_evo_fx.js`). Three new sounds. `node tools/v2_audio_fx/film.mjs [clip ...]` records a sequence in the real game as a contact sheet.

**Checks:** 925 tests, 900 pass, 25 fail: the same 25 by name as before this session. `live_check` now also plays the game's own evolution scene (finished and stopped with B) and a crystal from the pack (broke free and caught): all pass, no console errors. For the caught case the test page makes the catch roll treat the creature as worn out. `deep_check` passes; soak at 1920x1080 117-144 fps. Music loudness unchanged (spread 1.7 LU). Evidence: `shots/v2_audio_fx/film_{evolve,caught,breakout,faint}_{1280x800,1920x1080}.png`.

**Still not checked:** nobody has listened to it, including the three new sounds. No real gamepad, no 10-minute playtest, no Master beaten for the badge jingle. The new effects were not filmed at 1280x720 or 2560x1440. Evolution was filmed for fire and water only; the other elements are covered by a unit test.

**Merging (dry run with `git merge-tree`, nothing merged):** two conflicts, both "keep both sides".
- `src/battle/ui_sd.js` with Lane 1: keep `kilumen?.fx?.opened?.(root)` and `attachBattleShadows(root)`.
- `src/ui/ui_tools2.js` with Lane 3: `OPTION_ICONS` needs Lane 3's list plus `'Ambience volume': 'cloud', 'Screen shake': 'zap', 'Reduce flashing': 'sun'`.
- Lane 3 rebuilt `sw.js` on its branch; it must be rebuilt again after the merge to include `src/fx/` and `src/audio/v2/`.

- [BOT-DECIDED] Evolution jingle - after the burst with the text / on the burst - on the burst, so sound and picture hit together.
- [BOT-DECIDED] Evolution colours - one fixed colour / the old form's / the new form's element - the new form's element.
- [BOT-DECIDED] Where capture bursts come from - the battle screen / the capture player - the capture player (`src/ui/fx_art.js`), which knows the frame and the hand position.
- [BOT-DECIDED] `01 Ruleset.md` is only in `vault/setup_starter/` - read that one; its "no AI signatures in commits" rule was followed.

## QA + polish pass 4: Games, derby, garden, storms, town crowds (Dec 23, 2026, fifth session)

The lane list was already complete. This pass looked for places in the game that were silent or broken.

**Fixed**
- The Aurelith Games screen could not open at all: `majorIntro()` in `src/sports/town_ui.js` used a variable that does not exist there. The stray "Town Games" button line that caused it was removed.
- Every {town} Games race was silent: its sounds went through two audio functions that never existed.
- Games menu beeps ignored mute and the volume sliders (they used their own audio context).
- A battle in a storm showed rain and lightning but sounded like fair weather. Now there is rain, and thunder follows each strike.
- Snow played two crunches per step (the V1 one under the V2 one).
- Races ignored the "Reduce flashing" and "Screen shake" options.

**Added**
- An original Games song (D major, 132 BPM) with an extra layer for the final stretch, and a crowd in the stands.
- Sounds for the race, the six town events, the Fernwick meet and podium, the Gullhaven derby, and garden digging, watering and harvest.
- A quiet, wordless murmur where several townspeople stand together.
- `node tools/v2_audio_fx/games_check.mjs [name]`: checks all of the above in the real game (about 40 s). `src/fx/v2_games_fx.js` holds the event-to-sound rules, tested in `tests/v2_games.test.mjs`.

**Checks:** 936 tests, 911 pass, 25 fail: the same 25 by name as before this session. `games_check` 50 of 50, no console errors. `live_check` 43 of 43 and `deep_check` (soak 116-144 fps, no pile-up) passed just before the last two small edits (button sound after a drag, race flash options); after those, the full test suite and `games_check` were run again. Loudness spread 1.7 LU, Games song -17.6 LUFS. Screenshots: `shots/v2_audio_fx/aurelith_games_{1280x800,1920x1080}.png`.

**Still not checked:** nobody has listened to it, including everything new here. The two options in races are not checked live. The garden sounds are wired but were not triggered in a live check. The Aurelith Games screen opens, but a full Games day was not played. No real gamepad, no 10-minute playtest, no Master beaten for the badge jingle.

**Merging (dry run, nothing merged):** no new conflicts; still only `src/battle/ui_sd.js` (Lane 1) and `src/ui/ui_tools2.js` (Lane 3), both described under pass 3. `town_ui.js` merges cleanly with Lane 3 and keeps the crash fix. `sw.js` must be rebuilt after the merge so it includes `src/fx/v2_games_fx.js`.

- [BOT-DECIDED] Aurelith Games crash - hand to Lane 3 / fix here - fixed here: the screen could not open, and its sound could not be checked without it.
- [BOT-DECIDED] Final stretch - speed the song up / add a layer - a layer, so key and tempo stay fixed.
- [BOT-DECIDED] Games song - reuse the battle song / new song - new original song.
- [BOT-DECIDED] Derby and garden - own set of sounds / share the Games cues - derby shares them and adds a scale; garden has its own dig and pour.
- [BOT-DECIDED] Town murmur - words / wordless - wordless, so it never competes with dialog.
- [BOT-DECIDED] Commit messages - tool default AI co-author line / Ruleset 9 forbids it - followed the ruleset.

## QA + polish pass 5: story climax, puzzles, options everywhere (Dec 23, 2026, sixth session)

The lane list was already complete. This pass worked through what pass 4 listed as not checked, then looked for scenes that had no sound or ignored the options.

**Fixed**
- The Wellspire story climax was silent. Now heard: the quake, the clouds parting, the Guardian, the crystal tank breaking, the slip through time, the memory fading.
- On the summit the towering Guardian's head was cut off the top of the screen, and he changed size in plain view. The camera now frames his face, and he grows while the flash covers the screen.
- "Reduce flashing" and "Screen shake" were ignored by real-time battles, the story scenes and the Games podium. All follow them now. A reduced story flash becomes a soft tint; quakes are still heard with shake off.
- Real-time battles: white hit flashes had no limit (now 3 a second at most, two frames each) and the shake moved by part pixels (now whole pixels).
- Switching between turn-based and real-time was a full-screen white flash, which the vault forbids. Now a dark band behind the words, with a sound.
**Added:** 16 sounds (the bank now has 176): boulders (with dust), floor plates, gates opening and shutting, prisms, tide currents, Frostspire lamps, new / finished task, Skylift ride, and the story sounds above. Daily bonus, merit points, milestones and the town errands' right / wrong answers use existing sounds.

**Checks:** 940 tests, 915 pass, 25 fail: the same 25 by name as before this session. New `node tools/v2_audio_fx/story_check.mjs [name]` (59 of 59, about 45 s) plays in the real game, no console errors. It covers these items from the old "not checked" list for the first time:
- a Master beaten in a real battle (level 70 test creature): badge jingle, coin, music steps back;
- garden planting, watering and harvest;
- both options in a race, in real-time battles and on the summit;
- a full Aurelith Games day, three rounds to the champion screen (the test sets the scores and shortens each round).
`live_check` 43 of 43, `games_check` 50 of 50, `deep_check` 14 of 14. `deep_check.mjs long`: four different 100 s soaks at 1920x1080, mostly 144 fps (lowest sample 67), memory does not climb. Fixed a race in the test browser that could leave a finished check hanging. Evidence: `shots/v2_audio_fx/film_summit_{1280x800,1920x1080}.png`.

**Still not checked:** nobody has listened to it, including everything new here. No real gamepad and no person playing for 10 minutes (the soaks are random input). The Skylift, daily bonus, merit, milestone, tide current, task and errand-answer sounds are wired but were not triggered live. The Games podium's reduced flash was not looked at live.

**Merging:** `sw.js` still has to be rebuilt after the merge. Dry run with `git merge-tree` against both lanes as committed today, nothing merged. Three conflicts:
- `src/battle/ui_sd.js` (Lane 1) and `src/ui/ui_tools2.js` (Lane 3): as described under pass 3.
- `src/sports/town_ui.js` (Lane 3), new, from newer Lane 3 work: in `majorFinale` take this lane's `st.phase = 'major_final'; if (res.place !== 1) ...result(false);` line and Lane 3's `who` line with `speciesName(...)`.
- The words on the battle mode switch are tiny on this branch; Lane 3 already fixed that font.

- [BOT-DECIDED] Guardian too tall for the screen - zoom out / shrink him / move the camera to his face - move the camera: pixels stay whole and he still towers.
- [BOT-DECIDED] Reduced story flash - none / soft tint - soft tint (30%, slower), so the story beat is still visible.
- [BOT-DECIDED] Slow story fades under Reduce flashing - tint / keep - keep: 1.4 s is a fade, not a flash.
- [BOT-DECIDED] Brush-cutting, cracked rocks and the older reed-lamp puzzle - add sounds / leave - left alone: no map has those tiles and every hall uses the newer puzzle code, so nobody would hear them.
- [BOT-DECIDED] Milestone pop - new jingle / the Games record jingle - reuse the record jingle.
- [BOT-DECIDED] Commit messages - tool default AI co-author line / Ruleset 9 forbids it - followed the ruleset.

## QA + polish pass 6: creature cries, menus, feeding, big screens (Dec 23, 2026, seventh session)

**Fixed:**
- Creatures were silent in battle. They now call out when sent out, when they faint (lower and duller) and in their new form after evolving, in turn-based and real-time battles.
- The trainer in the capture scene was half size at 2560x1440 (a 300 px cap). He now stays at about 40% of the screen height, in whole art pixels.
- Feeding sounds went around the game's mixer, so mute and the volume sliders did not reach them. They do now.
- Skipping the train or Skylift ride left its sound running. It stops now.
**Added:** 11 sounds: train ride, give / take a held item, Storage drop off / pick up, new skill, phone ping, munching, and three feeding reactions (likes it, fine, dislikes it). Shut Hall gates and milestone claims use existing sounds.
**How cries work:** `src/audio/v2/cry.js` plays Gary's approved `kilu_cry` recording, with its two chirps re-ordered and pitched per family. Grown and heavy forms are lower. The bedroom companion still plays his file unchanged.

**Checks:**
- 946 tests, 921 pass, 25 fail: the same 25 by name as before this session. The 6 new tests are in `tests/v2_cry.test.mjs`.
- In the real game: `live_check` 43 of 43, new `menu_check` 46 of 46 (about 35 s), `games_check` 50 of 50, `story_check` 59 of 59, `deep_check` all ok (soak 126-144 fps, nothing piles up).
- Run `live_check` and `menu_check` on their own. Beside each other or a film recording they fail now and then, on different items each time (seven different ones seen). Alone they pass. The likely reason is that they press keys on fixed timings, but that was not proven. Retries and longer waits added to three `live_check` items did not cure it.
- Skylift, daily bonus, merit points, milestone, tide current, tasks and errand answers were heard by the engine live for the first time (open since pass 5).
- Capture films viewed at 1280x800, 1920x1080 and 2560x1440, evolution films for six elements. Evidence: `shots/v2_audio_fx/film_caught_*`, `film_breakout_*`, `film_evolve_*`, `evolve_elements_1280x800.png`.

**Still not checked:** nobody has listened to any of it; `tools/v2_audio_fx/soundboard.html` now has a creature-cries group for that. No real gamepad, no person playing for 10 minutes. The contact ping, the shut-gate sound and the podium's reduced flash are covered by unit tests only.

**For Lane 3:** `.b-trainer-fig` in `ui.css` has a similar size cap (340 / 250 px), so battle trainers probably look small on large screens too. Start on a gamepad still does not open the menu.

**Merging:** `sw.js` still has to be rebuilt after the merge (now also for `src/audio/v2/cry.js`). Dry run with `git merge-tree` against both lanes as committed today, nothing merged. Two conflicts, the old `ui_tools2.js` one is gone:
- `src/battle/ui_sd.js` (Lane 1): keep both sides, this lane's `fx?.opened?.(root)` and Lane 1's `attachBattleShadows(root)`; write `root = layer.firstElementChild;` once.
- `src/sports/town_ui.js` (Lane 3): as described under pass 5.

- [BOT-DECIDED] Creature cries - one sound for all (Gary, Nov 1 2026: "just one sound for all of them for now") / one per family (vault) - his one recording, voiced per family. To undo: use the first `CALLS` entry at rate 1 for every species.
- [BOT-DECIDED] Feeding sounds - own audio context / game mixer - game mixer, so mute and volume work.
- [BOT-DECIDED] Capture trainer size - fixed cap / share of the screen - 40% of the height, rounded to whole multiples of his 96 px art.
- [BOT-DECIDED] Skipped rides - let the sound finish / stop it - stop it.
- [BOT-DECIDED] Commit messages - AI co-author line / Ruleset 9 forbids it - followed the ruleset.

## QA + polish pass 7: credits, choice boxes, first screens, feeder (Dec 23, 2026, eighth session)

The lane list was already complete. This pass looked for screens outside the main menu loop that were silent or broken.

**Fixed**
- The credits asked for the title song, but the music follower switched back to the map's song within half a second, so the ending rolled over the tense hall loop. They now have their own song until they close.
- Every pop-up choice box in the menus (use item, held item, shop amounts and so on) was silent. Moving, choosing and cancelling are heard, by keys and mouse.
- Silent until now: starter pick (the one you choose calls out), name and model choice, train destination list, feeder tabs / planting / harvest, rests without the machine (arena, tower top, "rest and go"), the companion joining.
- Feeder, Grow tab: a click was lost when the once-a-second redraw fell inside it (0 of 3 worked in a forced test, now 3 of 3).
- Credits and starter pick used a plain serif font; now the game font. Credits creatures are drawn at their real 128 px (they were squeezed to 112), the title reads KILUMEN V2, and the credits and feeder hints are readable.
**Added:** song "credits" (original, F major, 100 BPM, -17.4 LUFS). `node tools/v2_audio_fx/screens_check.mjs` (about 25 s). `node tools/v2_audio_fx/check_all.mjs` runs every live check in safe pairs, just under three minutes. `games_check` only saves screenshots with `--shots`.

**Checks:** 950 tests, 925 pass, 25 fail: the same 25 by name as before this session. `check_all`: 263 live checks pass (59 + 50 + 43 + 14 + 51 + 46), no console errors, soak 97-144 fps at 1920x1080. Loudness spread 1.7 LU over 18 tracks. The podium's reduced flash was measured in the browser for the first time. Evidence: `shots/v2_audio_fx/credits_*`, `starter_pick_*` at 1280x800 and 1920x1080.
- Earlier runs this session had failures. Three causes were in the checks (blind key presses at a timing bar, polling for a short music layer, opening Storage before it had loaded) and one was the feeder bug above.
- One is unexplained: the name screen did not close within 5 s, once. 56 more tries under load all closed. The check now prints the screen's state if it happens again.

**Still not checked:** nobody has listened to any of it, including the new song (it is on the soundboard: `listen.mjs`). No real gamepad, no person playing for 10 minutes. The arena rest and the companion joining were triggered through their log entries, not by playing to them. The credits were opened directly, not by finishing the game.

**For Lane 3:** at 1920x1080 the dark layer behind a choice box stops short of the screen edges on this branch. Start on a gamepad still does not open the menu here.

**Merging (dry run with `git merge-tree`, nothing merged):** the same two conflicts as pass 6, no new ones: `src/battle/ui_sd.js` (Lane 1) and `src/sports/town_ui.js` (Lane 3). `sw.js` still has to be rebuilt after the merge.

- [BOT-DECIDED] Credits music - town theme / new song - new song in the town's key and tempo, so the ending feels like coming home.
- [BOT-DECIDED] Choice box sounds - edit `ui.js` / hook from `v2_fx.js` - hook: Lane 3 is changing `ui.js`.
- [BOT-DECIDED] Starter calls - on every look / only the chosen one - only the chosen one, so browsing stays calm.
- [BOT-DECIDED] Credits title - KILUMEN / KILUMEN V2 - KILUMEN V2, the locked name of this game.
- [BOT-DECIDED] Presses held over 300 ms in the feeder - accept / ignore - still ignored (Gary's rule, Oct 30 2026).
- [BOT-DECIDED] Commit messages - AI co-author line / Ruleset 9 forbids it - followed the ruleset.

## Decisions

- [BOT-DECIDED] How to upgrade the approved music? - rewrite the tunes / re-record / keep the recordings and add synced stems - kept the recordings as lead + stems (identity, keys and tempos cannot drift).
- [BOT-DECIDED] Battle backing - full chords / percussion only - percussion + a tension layer; the battle tune is already dense.
- [BOT-DECIDED] Ship audio files or synthesize? - rendered files / runtime synth in a worker - runtime synth: original by construction, no downloads, V1 path kept as fallback.
- [BOT-DECIDED] Placeholder tracks - keep / replace - replaced with original songs in the town family (100 BPM); far towns share one tune in different arrangements.
- [BOT-DECIDED] Night music - new tracks / colour change - same tune, darker colour, no restart at dusk.
- [BOT-DECIDED] Title screen - silent as in V1 / town theme - plays the town theme.
- [BOT-DECIDED] Kilu cry - new sound / keep - kept Gary's approved shared file.
- [BOT-DECIDED] Ambience loudness - part of Effects / own slider - own slider, default 70%.
- [BOT-DECIDED] "A clean hit!" / weak-spot lines appeared before the hit landed - keep / move - now shown right after the hit they describe. Text unchanged, order only.
- [BOT-DECIDED] What shakes? - whole screen / scene only - backdrop and creatures only; cards, text and menus stay still.
- [BOT-DECIDED] Hit-stop and particles - freeze at spawn / let them open first - burst opens for 0.07 s, then holds, so a crit freezes as a full shape.
- [BOT-DECIDED] Real-time battle visuals - rebuild / keep - kept its existing bursts and hit-stop, added the layered sounds.
- [BOT-DECIDED] Live checks - no playwright on this PC - small Chrome driver in `tools/v2_audio_fx/`.
- [BOT-DECIDED] Commit messages - tool default adds an AI co-author line / lane rule forbids it - followed the lane rule.

## For the release / merge step

- `sw.js` is NOT rebuilt: it lists hashed source files and needs `workbox-build`, which is not installed here. Run `tools/sw/build_sw.mjs` after all lanes merge, or returning players can get old files and offline play will miss `src/fx/` and `src/audio/v2/`.
- `tools/sw/build_sw.mjs` still has `/kilumen/` in `navigateFallbackAllowlist`; V2 probably needs `/kilumen-v2/`. Left alone (not this lane's file).
