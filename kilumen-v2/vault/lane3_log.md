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
| 6 | Movement | ~125 ms stutter after the first run / bike step and at every change of direction (step repeat gate) | fixed |
| 7 | Movement | Walking into a wall locks input for 400 ms, even when turning away | fixed |
| 8 | Movement | A press of the action key in the middle of a step is lost | fixed |
| 9 | Movement | World moves in 60 Hz steps with no in-between frames: judder on 120 / 144 Hz screens | fixed |
| 10 | Dialogue | Pressing action while a line is still typing skips it unread | fixed |
| 11 | Dialogue | Text wraps at 40 characters, about 60% of the box | fixed |
| 12 | Menus | Dim backdrop is an inset rounded box, not the whole window | fixed |
| 13 | HUD | "I'm stuck" button sits on the HUD all the time | fixed |
| 14 | HUD | Quest tracker text is 12-14 px | fixed |
| 15 | Menus | Phone grid leaves one orphan tile on its last row | fixed |
| 16 | Map | A pin at the top edge is clipped | fixed |
| 17 | Text | Sports text uses a protected event name | fixed |
| 18 | Grid | Characters' feet sit at 0.97 of the tile, outside the 0.88-0.95 rule | fixed |
| 19 | Interiors | Furniture on the north wall is drawn inside the wall band; stray shadow bars above chairs and tables | Lane 1 |

| 20 | Real-time battle | HUD text fell back to a serif font, stayed tiny at 1080p, and the help line ran under the skill panel | fixed |
| 21 | Real-time battle | The crystal tab covered both creatures; the exploration HUD showed under the bars | fixed |
| 22 | Fonts | `--ui-font` (a size) was used as a font family in the opening, feeding view, feed battle and mode switch | fixed |
| 23 | Interiors | The line where wall meets floor broke up beside and under furniture | fixed |
| 24 | HUD | A corner of the hidden place banner stayed visible at the left edge during dialogue | fixed |
| 25 | Menus | Third phone row clipped at 1280x800; Storage cursor covered the name; small text in Team details | fixed |
| 26 | Interiors | Chair, table and sofa tiles in `ix2_kit.png` have a faint shadow strip (alpha 72) baked into their top 4 rows: the "stray bars" of item 19 | Lane 1 |
| 27 | Interiors | 161 squares on 46 maps hold furniture whose lowest row is a wall square (sinks, stoves, bookcases, polishers). List: `node tools/qa_v2/placement.mjs` | Lane 1 |
| 28 | Audio | First key press drops one frame of about 400 ms (headless Chrome): audio unlock opens an audio context and ZzFX opens a second one | Lane 2 |
| 29 | Storage | Still V1's phone list; no way to trade places with a full team, move between boxes, sort or let go | fixed (team, 6x5 box, details) |
| 30 | Names | Renaming used the browser's prompt box: it leaves full screen and a gamepad cannot use it | fixed (name box in the game) |
| 31 | Saves | No way to move a save to another PC or keep a copy | fixed (Options, Save files) |
| 32 | Help | No list of controls anywhere in the game | fixed (Options, Controls) |
| 33 | Gamepad | The Menu button never opened the menu; on "Press Enter or Start" it closed the title; in a turn-based battle it closed the battle screen | fixed |
| 34 | Gamepad | Dash track, town events, Games, Feeds and the rail list needed a mouse | fixed (one cursor for keyboard and pad) |
| 35 | Gamepad | Crystals, team switch and leaving had no button in real-time battles | fixed (View, L3, hold Menu) |
| 36 | Menus | Labels of 9-11 px in many places; long names and "58/58" cut; Esc on two Team questions threw an error | fixed |
| 37 | Sports | Panels were monospace text on navy, unlike every other menu | fixed |
| 38 | Coins | The tug of war medal picture was missing (404); numbers sat beside their coins | fixed |
| 39 | Feeds | The panel keeps its 1280 size at 1920x1080 (readable, but small) | open |

Collision audit (`tools/qa_v2/placement.mjs`, all maps): no solid piece can be walked through. The "ghost" squares it lists are drawn by the engine (hall puzzle pieces, lab props), lie in forest, or are sealed on purpose (Aurelith 53,44, between three cafe tables; opening it fails the reachability test).

## 2. Decisions
- [BOT-DECIDED] How much of the world should a desktop window show? — whole zooms 1x / 2x only; nearest-pixel 1.5x (uneven pixels); half steps drawn at the next whole zoom and scaled once — chose half steps, so 1280x800 and 1920x1080 both show about 20x11-12 tiles with even pixels.
- [BOT-DECIDED] Camera at map edges — always centre the player (a phone rule, so thumbs did not cover them); clamp to the map — chose clamp. Maps smaller than the window sit centred.
- [BOT-DECIDED] Full screen — phone chip; browser F11 only; Alt+Enter plus an Options row — chose Alt+Enter plus Options.
- [BOT-DECIDED] Phone code — hide it behind a flag; remove it — chose remove. V1 still has it.
- [BOT-DECIDED] Walk-behind — ship my own version (one roof row, checked against every map); use Lane 1's (commit 08efcc19: two roof rows, tall indoor pieces, silhouette, same no-bypass check) — chose Lane 1's and dropped mine, so the merge has one system. **On this branch alone you cannot walk behind roofs**; it arrives with the merge.
- [BOT-DECIDED] Step repeat — 15 ticks as in V1; none; 9 ticks from standing still and none while already moving — chose the last: a tap still moves one square, holding never stutters.
- [BOT-DECIDED] In-between frames — sub-pixel positions; rounded to whole art pixels — chose rounded, so sprites stay sharp.
- [BOT-DECIDED] Feet — keep at 0.97 of the square; lift 2 px — chose 2 px, inside the 0.88-0.95 rule.
- [BOT-DECIDED] Action during a line — skip it; finish it, then turn the page — chose finish first. A click on the box does the same.
- [BOT-DECIDED] Mouse back — close button only; right-click — chose right-click plus the button.
- [BOT-DECIDED] "I'm stuck" — on the HUD; in Options with a question first — chose Options.
- [BOT-DECIDED] Key hints — Z / X; F and Enter, X and Esc — chose the second, the keys PC players find first.
- [BOT-DECIDED] Map dots — one dot style; you are here / visited / not visited yet — chose three.
- [BOT-DECIDED] Skill details in battle — pop-up over the field; inside the message box — chose the box, so nothing covers a creature.
- [BOT-DECIDED] Real-time crystal tab — centre; lower left — chose lower left, beside the fight.
- [BOT-DECIDED] Site card — edit `multimedia-data.js` (outside my files); add the card from `games.html` — chose `games.html`. The V2 card sits right after V1. The home page carousel reads `multimedia-data.js`, so V2 is not on it.
- [BOT-DECIDED] Card picture — new art; the V2 title screen — chose the title screen (`tools/qa_v2/card.mjs`).
- [BOT-DECIDED] Storage layout — list; one box at a time beside the team — chose the box. The element filter looks through every box at once.
- [BOT-DECIDED] Letting a creature go — only at the terminal, for gold; also in Storage, for nothing — chose both. "Keep it" is the first answer, a held item returns to the pack, and the last creature able to battle cannot leave.
- [BOT-DECIDED] Save copies — share codes; a file — chose a file, marked as V2 so a V1 save is refused. The save it replaces stays as that slot's backup. Nothing leaves the PC.
- [BOT-DECIDED] Tabs and boxes — Q / E, Page Up / Page Down, LB / RB everywhere.
- [BOT-DECIDED] Mouse-only panels — rewrite each; one cursor laid over them — chose the cursor (`src/ui/overlay_nav.js`), the panels keep their own code.
- [BOT-DECIDED] L3 toggled the debug grid on a gamepad — removed; F3 still does.
- [BOT-DECIDED] Tug of war medal — new frame; the game's own Saltmere medal with a new face — chose the second (`tools/art_v2/tug_medal.mjs`).

## 3. Tests
- Changed for PC only: rtx_look, rtb_xy, caves_r78 (quest HUD), v0109_flicker_perf (fit check), touch_input_standard (chip).
- Made to run on Windows (file URLs, CRLF): 16 test files plus three encounter tools. They failed before any V2 change.
- Suite: `node --test --test-force-exit tests/*.test.mjs` — 1028 tests, 1021 pass. The 7 left need tools missing on this PC (python3: density_balance, live_flags, town_liveliness, encounter check.py, tv/couch check; npm packages: dev_console_tabs needs playwright, world graph needs ngraph.graph).
- Browser checks, all with `KV2_PW=<dir with playwright-core>`: `tools/qa_v2/tour.mjs` (screens), `feel.mjs` (movement and dialogue), `battle.mjs` and `rtb.mjs` (HUD overlap), `grid.mjs` (squares, feet, walk-behind), `perf.mjs` (frames, menu time).
- 1080p on this PC: about 7 ms per frame walking in Brookhollow and on Trail 1, 7-14 ms in Aurelith; menus open in 30-62 ms. Building a map takes one 100-500 ms frame.
- `tools/qa_v2/input.mjs` plays Storage, names, save copies, panels, a real-time battle and the title with the keyboard and a simulated gamepad (75 checks). `rich.mjs` shoots the mid-game screens and lists cut or tiny text. A real gamepad has still not been tried.
- `feel.mjs` still fails its first-walk check (item 28, 181-375 ms).
- Shots: `shots/v2_ux/`.

## 4. Notes for the merge
- `sw.js` is generated. Run `node tools/sw/build_sw.mjs` again after all lanes are merged, or new files are missing offline.
- Dry-run merge with Lane 1 (13855a54) and Lane 2: three files conflict, all small.
  - `overworld.js` constructor: keep Lane 1's `presenter` and `stage` lines, and my `wind` line without `lite`.
  - `overworld.js` `resize()`: keep Lane 1's `frameFor` block (it returns early) and drop the `fitCanvas` and `nativeRenderDiv` phone lines around it.
  - `overworld.js` `frame`: keep both: `this.lerp = this.acc / TICK_MS; this.render(); this.presenter?.draw();`
  - `style.css`: keep both rules; leave out `touch-action`.
  - `ui_tools2.js` `OPTION_ICONS`: join the two lists.
- New files: `src/ui/{v2_pc.css,storage_screen,help_screens,name_entry,overlay_nav}`, `src/systems/storage_ops.js`. `v2_pc.css` must stay after `ui.css` in `index.html`.
- `hall_v2.js` (one line): a two-minute timer no longer keeps Node test runs open.
- After the merge run `tools/qa_v2/grid.mjs`: the roof and city spots say SKIP here and should say PASS there.
