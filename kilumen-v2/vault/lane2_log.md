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
