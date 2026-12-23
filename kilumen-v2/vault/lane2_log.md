# Kilumen V2 — Lane 2 log

Append progress and `[BOT-DECIDED]` entries here (question — options considered — choice).

## Progress (Dec 23, 2026)

**Audio engine** (`src/audio/v2/`, mounted by `src/audio/audio.js`): own Web Audio synth + worker. 135 layered cues (218 variants), a hit and a cast cue for each of the 24 elements, footsteps for 12 terrains, 9 ambience beds + wildlife one-shots, room / cave / hall space.
Music: approved recordings stay the lead; synced pad / percussion stems sit under them, plus a low-HP tension layer in battle and 9 new original songs for places that only had random placeholder loops. Measured: every track -16.2 to -17.9 LUFS, peaks -2.4 dB or lower, spread 1.7 LU (`node tools/v2_audio_fx/measure_mix.mjs`).

**FX** (`src/fx/`): pixel particle engine; per-element hit + cast recipes; hit-stop, whole-pixel shake, recoil, 1-2 frame flash, damage / crit / heal numbers; pixel-diamond battle wipe (replaces the white flash); footstep dust, hop landings, water rings, petals / leaves / snow / embers / spores / fireflies / dust motes.
**Options:** new rows Ambience volume, Screen shake, Reduce flashing.

**Checks:** full suite 913 tests, 888 pass, 25 fail; the same 25 failed before this lane started (mostly python missing on this PC). New: `tests/v2_audio.test.mjs` (11), `tests/v2_fx.test.mjs` (13). Played live in Chrome from a real save: wild win, full trainer win, capture, ledge hop, real-time battle, heal machine, evolution, reduced motion, 5 other maps; no console errors; 99-144 fps at 1920x1080, 104-144 fps at 1280x800. Screenshots: `shots/v2_audio_fx/` (`node tools/v2_audio_fx/shots.mjs`).

**Not checked:** nobody has listened to the sound yet. It is verified by measurement (loudness, peaks, loop length, clicks) and by which cues fire, not by ear. The badge jingle was triggered directly, not by beating a Master. Bike, rail and fishing sounds are wired but were not played live.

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
