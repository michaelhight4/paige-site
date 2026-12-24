# Lane 14 notes: leftovers of lane 11 (branch cc/hs-lane14-leftovers-1224)

Nothing was pushed, merged or deployed. No Meshy or other paid calls, no online data touched. The game bundle in `heapstorm/assets`, the 3D draw pile, card backs, card faces and character models are unchanged.

## What changed
| Leftover from lane 11 | Result |
|---|---|
| Reveals of 14 and 25 cards scroll at 320x568 and 568x320 | Fixed in every checked case: all cards are in view. On the tightest places the cards are small, down to 17 px wide |
| Picker is one swiped row at 320x568 | Fixed in the table view without safe areas, and at 360x640. Still swiped in 2D at 320x568, in the table view at 320x568 with safe areas, and at 568x320, always only while a reveal is open |
| Swap list scrolls at 844x390 with 9 opponents and at 320x568 with long names; only the reveal's heading is left there | Fixed: all players and the reveal's cards are in view, buttons keep 44 px |
| The table shortens long names on its tags | Fixed in the table view, and on the 2D seats too. Tested up to the 24 letters the game allows |
| The win text lies on the scores on low screens | Fixed: it takes the place of the panel's own first line, which says the same |
| 2D: the round-end panel lies on the seats | Fixed in all checked sizes. Where there is no room between the seats, they close up at the edge |

Also found and fixed:
- **Panels jumped in a storm.** The storm effect shakes the table, and an open swap or round-end panel moved with it by 41 to 49 px for half a second at 568x320; in a real match at 844x390 the panel's top left the screen. The table no longer shakes while such a panel is open.
- 2D name plates ran off the edge of 320 and 360 px wide screens.
- Scores were hidden behind a scroll on low screens after a reveal had closed. They now all fit.
- The 2D status line stood out half covered below the round-end panel. It is hidden while something covers it.
- `dock()` in the bridge overwrote the variable that holds the view (2D or 3D). No visible effect was known.

Where it is (all in `heapstorm/3d/`):
- `heapstorm-3d-bridge.js`: `LAPS` and `fitReveal` (cards), `pairSizes` and `pairUp` (panel shapes), `dock` (seat cards, `low` 0 to 2), `fitPlates` (2D names), `fitPicks` (swap buttons), `tagRows` (closed-up tags), `layoutEffects` (win text).
- `heapstorm-3d.js`: only `updateBadge`, `fitTag` and `layoutTags`.
- `heapstorm-3d.css`: `data-hs-v` (round-end shapes), `data-hs-low="2"` (one-line seat cards), `data-hs-wrap` (2D names), `data-hs-head` (win text).

Version value: `20261224ln14` for heapstorm-3d.css, the bridge and heapstorm-3d.js. `MODEL_V` is unchanged.

## Checks (headless Chromium, final game files)
| Check | Result |
|---|---|
| `dock.cjs`, extended | 9 of 9 set-ups, 57 to 61 cases each |
| `tags.cjs`, extended | 208 of 208 cases |
| `hand.cjs` | 21 of 21 runs, 9 of them with safe areas |
| `reveal.cjs`, real matches | 13 of 13 set-ups, 39 real reveals |
| `tv.cjs` | 10 of 10 set-ups |
| `effects.cjs`, `buttons.cjs`, `store.cjs`, `game.cjs` | passed (5, 6, 2 and 3 sizes) |

0 console or WebGL errors in all of them.

**On the lane 11 code (90dfb96d3)** the extended `dock.cjs` fails in all 9 set-ups and `tags.cjs` in 134 of 208 cases. Every leftover marked as fixed above shows up there.
New faults in `dock.cjs`: a list that scrolls, only the heading of a reveal, seats under the round-end panel, cut names on open tags and seats, win text on scores, buttons, seats or hand, half a row of scores, a panel that jumps in a storm. The swap buttons in the test now carry the card count, as in the game.
Panels in the combinations, long names and the win text are the game's own markup, added to a running match by the test. `reveal.cjs` met three real round ends in the final run, one of them in 2D.

Speed with 9 opponents at 430x932 and a CPU slowed 4 times: slowest frame on opening, middle of 5, two runs. The numbers vary a lot between runs.

| Opened | 2D lane 11 | 2D lane 14 | Table lane 11 | Table lane 14 |
|---|---|---|---|---|
| 25 card reveal | 79, 43 ms | 74, 78 ms | 110, 63 ms | 68, 74 ms |
| Swap choice | 39, 22 ms | 143, 148 ms | 92, 182 ms | 58, 58 ms |
| Round end | 22, 20 ms | 140, 65 ms | 90, 143 ms | 62, 74 ms |
| Round end and reveal | 118, 89 ms | 127, 74 ms | 181, 145 ms | 115, 79 ms |
| Swap choice and reveal | 82, 71 ms | 110, 41 ms | 127, 123 ms | 61, 59 ms |

Swap choice and round end are slower in 2D. It is one slow frame on opening.

## Decisions
- [BOT-DECIDED] Reveal cards that do not all fit? Options: scroll (lane 11), a "+15" counter, or cards that overlap sideways too. Overlap, down to 17 px wide: up to a quarter of a card lies under its neighbour, the number in the middle stays whole. Used only where the list would scroll.
- [BOT-DECIDED] Swiped picker or smaller reveal cards? Options: larger cards and a swiped row (lane 11), or all emotes in view and smaller cards. All emotes in view wherever both fit.
- [BOT-DECIDED] Picker on the smallest screens? Options: emote buttons under 44 px, leave some out, or keep the swiped row there. Kept the row: three rows of 44 px buttons and a reveal do not fit.
- [BOT-DECIDED] Players or scores that do not all fit? Options: scroll (lane 11), leave some out, or a lower shape. Swap buttons use smaller print (13 to 10 px). The round-end panel puts its rows closer together, then the winner's line beside the buttons, then the scores in two columns.
- [BOT-DECIDED] Round-end panel over the 2D seats? Options: leave it (the game's own design), a smaller panel, or close up the seats. Beside open seats where all scores fit, else the seats close up. On small screens each becomes one line with picture, name and count; the points are in the panel.
- [BOT-DECIDED] Room for the scores after a reveal? Options: place the panel only for the moment, or keep room to grow. Room to grow, so that all scores fit later and "Next Hand" does not move.
- [BOT-DECIDED] Win text on low screens? Options: over the scores (lane 11), leave it out, smaller, or on the panel's first line. The first line, for 2.4 seconds; where there is free space the text stays there as before. A knock-out text at the same moment also uses that line.
- [BOT-DECIDED] Long names on phone tags? Options: shorten (lane 11), wider tags in more rows, or smaller print and more lines. One line down to 11 px, then two or three lines down to 9 px. A very long word breaks, and then the print can go to 8.5 px. 2D seats: one line down to 9 px, then two lines down to 7.5 px.
- [BOT-DECIDED] Words in an emote on a one-line seat card? Options: over the name, or wait. They wait until there is room, as on the closed-up tags; emojis lie on the picture.
- [BOT-DECIDED] Storm shake with an open panel? Options: let the panel jump, work out its place anew in every frame, or no shake. No shake of the table; the storm itself plays as before.
- [BOT-DECIDED] Same Room TV round end? Options: place it like the others, or leave it. Left as it is: that panel has only the winner and the buttons, and `tv.cjs` passes.

## Leftovers
- The picker is still one swiped row while a reveal is open: 320x568 in 2D, 320x568 with safe areas in the table view, and 568x320.
- 25 cards on the tightest places are 17 to 20 px wide: readable in the pictures, but not checked on a real phone.
- While a reveal is open at round end, the panel can show only some scores, or only the winner. All scores come back when the reveal closes.
- 2D at 844x390 with 9 opponents: the outer seats stand so close that a name plate lies on the picture of the seat below. At 320x568 card fans lie on the draw pile. Both are the game's own seat places and were so before.
- Words in emotes can be missed at 320 px width when several players emote beside two open panels.
- Not tested: a real phone, a real TV, Safari, and real online matches.

## Merging
- Lane 11 is contained in this branch.
- Trial merge with lane 13 (cc/hs-lane13-drawpile-sleeve-1224 at ec4cff81a, nothing written to any branch): the only conflicts are the version values, two lines in `heapstorm/index.html` and one in the bridge, and the line with the list of checks in `tools/meshy_rig/README.md`. Keep both lanes' code and both descriptions. Set one new value for heapstorm-3d.css, the bridge and heapstorm-3d.js.
- The merged result itself was not run. Run `dock.cjs`, `tags.cjs`, `sleeves.cjs` and `seams.cjs` after merging.

Screenshots: `qa_shots_lane14/`. "BEFORE" is lane 11, "AFTER" the final code. 05 shows real round ends.
