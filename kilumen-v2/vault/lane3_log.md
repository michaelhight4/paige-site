# Kilumen V2 — Lane 3 log

Append progress and `[BOT-DECIDED]` entries here (question — options considered — choice).

## 1. V1 gap audit (Dec 23, 2026)
Checked in the running game at 1280x800 and 1920x1080 (keyboard, mouse, pad code paths). Status: **fixed** / **open** / **Lane 1** (flagged, not mine to draw).

| # | Area | Finding | Status |
|---|---|---|---|
| 1 | View | World zoom was cramped on desktop: about 10x6 tiles at 1280x800 and 15x8 at 1080p | fixed |
| 2 | View | Camera always centred the player, so map edges showed large black areas outdoors | fixed |
| 3 | Isolation | index.html wrote art into V1's cache name (`kilumen-rt-`); the V2 service worker builder would have deleted V1's caches | fixed |
| 4 | Isolation | V2 play time was counted as V1 play time (`game=kilumen`) | fixed (`game=kilumen-v2`) |
| 5 | PC only | Touch pad, rotate gate, phone layouts, haptics, iPhone hints all still shipped | fixed (removed) |
| 6 | Movement | ~125 ms stutter after the first run / bike step and at every change of direction (step repeat gate) | open |
| 7 | Movement | Walking into a wall locks input for 400 ms, even when turning away | open |
| 8 | Movement | A press of the action key in the middle of a step is lost | open |
| 9 | Movement | World moves in 60 Hz steps with no in-between frames: judder on 120 / 144 Hz screens | open |
| 10 | Dialogue | Pressing action while a line is still typing skips it unread | open |
| 11 | Dialogue | Text wraps at 40 characters, about 60% of the box | open |
| 12 | Menus | Dim backdrop is an inset rounded box, not the whole window | open |
| 13 | HUD | "I'm stuck" button sits on the HUD all the time | open |
| 14 | HUD | Quest tracker text is 12-14 px | open |
| 15 | Menus | Phone grid leaves one orphan tile on its last row | open |
| 16 | Map | A pin at the top edge is clipped | open |
| 17 | Text | Sports text uses a protected event name | open |
| 18 | Grid | Characters' feet sit at 0.97 of the tile, outside the 0.88-0.95 rule | open |
| 19 | Interiors | Furniture on the north wall is drawn inside the wall band; stray shadow bars above chairs and tables | Lane 1 |

## 2. Decisions
- [BOT-DECIDED] How much of the world should a desktop window show? — whole zooms 1x / 2x only; nearest-pixel 1.5x (uneven pixels); half steps drawn at the next whole zoom and scaled once — chose half steps, so 1280x800 and 1920x1080 both show about 20x11-12 tiles with even pixels.
- [BOT-DECIDED] Camera at map edges — always centre the player (a phone rule, so thumbs did not cover them); clamp to the map — chose clamp. Maps smaller than the window sit centred.
- [BOT-DECIDED] Full screen — phone chip; browser F11 only; Alt+Enter plus an Options row — chose Alt+Enter plus Options.
- [BOT-DECIDED] Phone code — hide it behind a flag; remove it — chose remove. V1 still has it.

## 3. Tests
- Changed for PC only: rtx_look, rtb_xy, caves_r78 (quest HUD), v0109_flicker_perf (fit check), touch_input_standard (chip).
- Made to run on Windows (file URLs, CRLF): 16 test files plus three encounter tools. They failed before any V2 change.
- Suite: `node --test --test-force-exit tests/*.test.mjs` — 1006 tests, 999 pass. The 7 left need tools missing on this PC (python3: density_balance, live_flags, town_liveliness, encounter check.py, tv/couch check; npm packages: dev_console_tabs needs playwright, world graph needs ngraph.graph).
- Browser tour: `KV2_PW=<dir with playwright-core> node tools/qa_v2/tour.mjs <outDir> [filter]`.

## 4. Notes for the merge
- `sw.js` is generated. Run `node tools/sw/build_sw.mjs` again after all lanes are merged, or new files are missing offline.
- Lane 1 commit d4fa6faa also changes `Overworld.resize()` (`look/view_scale.js`, `look/present.js`). Both solve the same framing problem. Keep Lane 1's block at the top of `resize()` and it takes over from `viewPlan`; the UI measures `#world` on screen, so it works with either.
