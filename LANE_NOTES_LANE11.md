# Lane 11 notes: leftovers of lane 10 (branch cc/hs-lane11-leftovers-1224)

Nothing was pushed, merged or deployed. No Meshy or other paid calls, no new models, no online data touched. The game bundle in `heapstorm/assets`, `heapstorm-3d.js`, `LABEL_KIND` and the drawing of the 3D cards are unchanged.

## What changed
| Leftover from lane 10 | Result |
|---|---|
| Table view, 568x320 with safe areas, 25 cards: the list scrolls | All 25 cards are in view |
| Reveal beside another panel is small on the smallest screens | Better, not gone. 320x568 with safe areas, 2D round end: cards instead of only the heading. In the table view 14 cards always fit beside the picker, swap list or round end with normal names, and 25 cards fit in all but one case |
| Reveal heading shortens the name | Names are whole in every checked size, tested with a 24-character name: smaller print, then two lines |
| Points of a player on a second line at round end | Points stay on one line. All rows get the same, smaller print where needed |
| Table view: name tags under the swap or round-end panel | No tag is under a panel in any checked case. When there is no place beside the tags, they close up into small one-line tags below the top bar |
| 2D: a bubble over a name | No bubble lies on a name in any checked case, also with no pop-up open. Bubbles that ran off the screen edge are moved in |

Also found and fixed:
- **"Next Hand" out of view.** At 320x568 a plain round end, without any reveal, had its buttons below the edge of the panel, in both views. The player had to scroll to find them. They are now always in view and at least 44 px high on phones ("Main menu" was 37 px).
- The winner's line was greyed by the shadow of the reveal beside it.
- In the table view an invisible 2D picture of the player took up room at the left edge.
- A skip sign could stand centred behind a name tag (seen in long real matches at 360x640 and 568x320 with this lane's first version, not in one lane 10 run each). It now goes below the tag.

Version values: `20261224y1` for heapstorm-3d.css, the bridge and heapstorm-3d.js. heapstorm-3d.js itself did not change. `MODEL_V` is unchanged.
New in the bridge: `tagRows`, `dockTags`, `undockTags`, `checkTags`, `fitWho`, `fitScores`, `standsFree`. Changed: `pairUp`, `pairSizes`, `layoutPrompt`, `layoutReveal`, `fitReveal`, `layoutBubbles`, `dock`.

## Checks (headless Chromium)
Run on the final game files:
- `dock.cjs`: 9 set-ups, 52 to 56 cases each: 9 of 9 passed, 0 errors. New: tags under a panel, cut names, points on a second line, bubbles on a name or too small, bubbles and round end without a reveal, long names at the table.
- `hand.cjs`: 24 of 24 runs passed, 0 errors. New: scrolling in the table view, cut names in the reveal and bubbles on a name are now faults.
- `reveal.cjs`, table view, 7 sizes (320x568 is new), 210 seconds each: 79 real reveals, 0 faults, 0 console or WebGL errors.
- `effects.cjs`: passed.

Run before the last small changes (skip sign, heading refit when the name changes), not repeated in full:
- `reveal.cjs` with all 12 old set-ups in both views: 36 real reveals, passed. `tv.cjs` 10 set-ups, `buttons.cjs` 6 of 6, `store.cjs` 2 sizes, `game.cjs` 3 sizes: passed, 0 errors.
- `tags.cjs`: 208 cases, 0 overlaps (repeated after the heading refit).

On the lane 10 version the extended `dock.cjs` fails in all 9 set-ups, and `hand.cjs` with safe areas fails at 568x320. Together they show each fixed leftover and the hidden "Next Hand".
Panels in the combinations, long names and mass emotes are the game's own markup, added to a running match by the test.

Speed with 9 opponents at 430x932 and a CPU slowed 4 times, slowest frame on opening, middle of 5 runs:

| Opened | 2D lane 10 | 2D lane 11 | Table lane 10 | Table lane 11 |
|---|---|---|---|---|
| 25 card reveal | 71 ms | 68 ms | 82 ms | 92 ms |
| Swap choice | 59 ms | 56 ms | 74 ms | 77 ms |
| Swap choice and reveal | 65 ms | 80 ms | 99 ms | 100 ms |
| Round end | 21 ms | 21 ms | 74 ms | 154 ms |
| Round end and reveal | 63 ms | 95 ms | 88 ms | 101 ms |

Round end in the table view is slower because the panel is now placed there. It is one slow frame on opening.

## Decisions
- [BOT-DECIDED] Name tags under the swap or round-end panel in the table view? Options: leave them (lane 10), hide them, move each to a free spot, or close them all up. Closed up into one-line tags when there is no good place beside them. If every covered tag finds a free spot and the reveal is clearly larger that way, they move singly as before.
- [BOT-DECIDED] Close up the tags for a reveal alone? Options: whenever the cards get larger, or only when not all cards fit. Only then: otherwise the emote bubbles lose their room.
- [BOT-DECIDED] Long names in the reveal heading? Options: cut (lane 10), one more line, or smaller print and two lines. The last one: one line down to 11 px, then two lines of 10 to 8 px. Another line would cost a row of cards. In the very narrowest place a long name breaks inside a word.
- [BOT-DECIDED] Points on a second line? Options: leave out rounds and games, or smaller print. Smaller print, not below 12 px for names and 10.5 px for points. A name that is still too long takes two lines; the points do not.
- [BOT-DECIDED] Round end without a reveal? Options: leave it to the game, or place it like the other panels. Placed when its list does not fit, or when it touches the hand, a button or (table view) a name tag. In 2D it still lies over the seats, by the game's own design; it names every player itself.
- [BOT-DECIDED] Round end and reveal with almost no room? Options: a strip of cut-off scores (lane 10), or only winner and buttons. Only winner and buttons; the scores come back when the reveal closes, and "Next Hand" does not move.
- [BOT-DECIDED] Seat cards in 2D when only the reveal's heading would fit at round end? Options: leave it, or lower cards. Lower cards (28 instead of 34 px), so that some of the reveal's cards fit.
- [BOT-DECIDED] No readable place for an emote bubble beside closed-up tags? Options: 7 px print, over a name, over the panel, or on the own tag. An emoji lies on the card count of its own tag. Words wait until there is room, so they can be missed. Seen only at 320 px width with a reveal and another panel open while several players emote.
- [BOT-DECIDED] Skip sign on a name tag? Options: leave it, or move it. The middle of the sign goes below the tag.

## Leftovers
- 320x568: 25 cards beside another panel can still scroll (10 or 15 above); in 2D at round end with safe areas also 14 cards (5 above). 568x320 with safe areas, 2D round end: 14 and 25 cards scroll.
- The picker can still be one row that is swiped at 320x568. The swap list still scrolls at 844x390 with 9 opponents, and at 320x568 with long names; there, with safe areas, the reveal shows only its heading.
- The table itself still shortens long names on its normal tags ("Thu..."). They are whole only while closed up.
- On low screens the fading "... wins the round!" text lies over the scores for a moment at round end. This is an earlier lane's choice; the buttons stay free.
- In 2D the round-end panel lies over the seats.
- Not tested: a real phone, a real TV, Safari, and real online matches.
- The 15 portraits need their own models.

## Merging
- Lane 10 is contained in this branch. Take the bridge and heapstorm-3d.css from the same side.
- New, and needed together: `data-hs-mini`, `data-hs-tight`, `data-hs-fs`, `data-hs-low`, `data-hs-wait`, `hs-who2`, `hs-who3`, `hs-pair`.
- Trial merge with the card logo lane (cc/hs-3d-cardlogo-parity-1224 at 564398bc5, nothing written to any branch): the only conflicts are the version values, two lines in `heapstorm/index.html` and one in the bridge. Keep both lanes' code and set a new value for the bridge, heapstorm-3d.js and heapstorm-3d.css.

Screenshots: `qa_shots_lane11/`. "before" is the lane 10 version. 01 to 05 show the final code. 06 and two pictures in 07 (320x568 and 430x932 in 2D) were taken before the last small changes; 07 shows real round ends.
