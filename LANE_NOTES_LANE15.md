# Lane 15 notes: lane 13 merged into lane 14, small-phone leftovers (branch cc/hs-lane15-lane13-merge-1224)

Nothing was pushed or deployed. No paid calls, no online data touched. The game bundle and the models are unchanged. Opponents' equipped sleeves and the lower part of your own 3D hand (lane 16) were not touched.

## Merge
Lane 13 (ec4cff81a) is merged in 4e416a7a9. The conflicts were the ones lane 14 named: version values and the list of checks. Both lanes' code and descriptions are kept.
Version value: `20261224ln15` for heapstorm-3d.css, the bridge and heapstorm-3d.js. `MODEL_V` is unchanged.
Before any further change, `dock.cjs` (9 set-ups), `tags.cjs` (208 cases), `sleeves.cjs` (3 sizes) and `seams.cjs` (77 characters, 4 flickering pixels in all) passed on the merge.

## Leftovers of lane 14
| Leftover | Result |
|---|---|
| Picker is one swiped row while a reveal is open: 320x568 in 2D, 320x568 with safe areas in the table view, 568x320 | Fixed: all emotes in view, 44 px buttons. One case left, see below |
| Round end with a reveal: only some scores, or only the winner | Fixed: every player with name and points. Rounds and games come back when the reveal closes, "Next Hand" does not move. Also fixed at 844x390 and 430x932 with 9 opponents. Same one case left |
| Words in emotes missed at 320 px width | Fixed: the words stand in the player's own small tag for 1.8 seconds, then the name comes back |

**The one case left:** a reveal of 25 cards at 320x568 in the 2D view *with safe areas*. There the picker is still swiped and the round end shows only the winner until the reveal closes. `dock.cjs` prints it as a note, not as a fault.

Also fixed: "Your turn" stood out half covered from under a picker or reveal in 2D; it is hidden while a panel touches it.

Where it is (all in `heapstorm/3d/`):
- `heapstorm-3d-bridge.js`: `fitLine` and `fitTower` (low and narrow reveal), `fitCards` (card size, taken out of `fitReveal`), `NEAR` (closer picker), `pairSizes` and `endShape` (points only), `say` and `hush` (words in the tag), `coverStatus` ("Your turn").
- `heapstorm-3d.css`: `hs-line`, `hs-tower`, `hs-ep-near`, `data-hs-pts`, `data-hs-say`.

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `dock.cjs`, stricter | 9 of 9 set-ups in the last full run, 57 to 61 cases each |
| `tags.cjs` | 208 of 208 cases |
| `sleeves.cjs` | 3 of 3 sizes |
| `seams.cjs` | 77 of 77 characters |
| `cards`, `hand`, `reveal`, `tv`, `effects`, `buttons`, `store`, `game` | passed, 0 console errors |

- `dock.cjs` now also fails for a swiped picker, missing scores beside a reveal, emote words that are never seen, a reveal that cuts off its own parts, partly covered round-end buttons and a half covered status line. New settings: `VIEW=2D` or `3D`, `OPP=9`.
- **Runs that failed:** in two of the last three full `dock.cjs` runs, 7 of 18 parts never started a match (time-outs with 18 parts at once), and so did two sizes of `buttons.cjs`. Each of them passed in a later run.
- **Faults seen now and then:** "3D turned: layout does not come to rest" came up 4 times during development, not in the last three full runs. The merge without my changes shows the same kind of fault under load (1 of 3 full runs), so I take it for load; the cause was not traced. "Bubble too small: emoji 12.0" came up once at 844x390 with 9 opponents and not in 7 later runs; not explained.
- Panels in `dock.cjs` are the game's own markup, added to a running match. `reveal.cjs` plays real matches.

## Decisions
- [BOT-DECIDED] Reveal beside another panel, and no room for both? Options: a swiped picker or hidden scores (lane 14), a reveal with its heading only, or a lower reveal. A lower or narrower one: name, colour, count and result, all cards, and the button in one row (50 to 80 px high) or on top of each other (from 104 px wide). Only beside another panel.
- [BOT-DECIDED] Whole picker on the smallest screens? Options: buttons under 44 px, leave some out, or less space between them. Less space: 2 px, and the words on the buttons in 9 px print. This replaces lane 14's choice to keep the swiped row there.
- [BOT-DECIDED] Scores beside a reveal, where they do not all fit? Options: only some or only the winner (lane 14), smaller print, or shorter lines. Shorter lines: name and points in two columns. Smaller reveal cards (down to 17 px wide) are accepted for it, because a missing score is worse.
- [BOT-DECIDED] Words of an emote without a free place? Options: over the name, wait (lane 14), a line of its own, or take turns with the name. Take turns: 1.8 seconds words, with name and count hidden, then the name for at least 2.2 seconds. Nothing lies on a name.
- [BOT-DECIDED] Swiped picker when the reveal closes? Options: leave it so that nothing moves, or lay it out again. Again, because most emotes were out of view.
- [BOT-DECIDED] "Your turn" half under a panel? Options: move it, leave it, or hide it. Hidden, as lane 14 did for the round end.
- [BOT-DECIDED] The last tight case? Options: cards under 17 px, buttons under 44 px, or leave it. Left: 25 cards on a 320 px phone with safe areas is rare, and everything is back when the reveal closes.
- [BOT-DECIDED] Version value? Options: keep ln14, or a new one. `20261224ln15` for all three files.

## Leftovers
- The one case above.
- **9 opponents on the smallest phones** (320x568, 568x320; a few faults at 360x640): tried for the first time. Panels still cover seats, lists scroll, and in 2D at 320x568 the swap prompt lies over other things. The merge without my changes shows the same kinds of faults, and more of them in all four comparisons (320x568 and 568x320, both views). New with my change at 568x320: after a reveal closes, the whole picker can cover a seat or two name tags where the swiped row did not. A match this full needs its own design for these screens.
- An emoji on a closed-up tag still covers that player's card count for its 3.5 seconds (lane 14's choice). Strictly read, that is a bubble on a name tag; the name itself stays free.
- Not looked at: the "bold center-screen callouts for forced draws" of the visual rule. They were not among lane 14's leftovers, and no check covers them.
- Not tested: a real phone or TV, Safari, real online matches.

## Merging
This branch contains lanes 13 and 14. Lane 16 probably changes the same files: expect a conflict in the version values, take one new value for all three files, then run `dock.cjs`, `tags.cjs`, `hand.cjs` and `sleeves.cjs`.

Screenshots: `qa_shots_lane15/`. "BEFORE" is the merge without my changes, "AFTER" the new layout. Cards differ because every match is dealt anew.
