# Lane 9 notes: leftovers of lane 8 (branch cc/hs-lane9-leftovers-1224)

Nothing was pushed, merged or deployed. No Meshy or other paid calls, no new models, no online data touched. The game bundle in `heapstorm/assets` is unchanged.

## What changed
| Leftover from lane 8 | Result |
|---|---|
| 320x568, 2D, 25 cards: a name covered, bubbles partly hidden | All names and bubbles are clear of the reveal, and all 25 cards are in view at 25 px (24 before) |
| Seat pictures and card counts under long 2D reveals | When a reveal or the emote picker has no good place beside the seats, all opponents close up into small cards (picture, name, card count, points) at the edge, in playing order. They go back when it closes |
| Moved names over a neighbour's count or picture | Gone in the 2D view: a name now moves together with its picture and count. Two exceptions, see Leftovers |
| TV on a landscape phone: banner over the lowest seat's card count | The seat moves up as far as needed. On low screens it is laid out in one row. The same fault was also there at 1280x720 and 1024x768, and is fixed there too |
| TV: "Next Hand" under an open reveal | The reveal moves off the round-end panel, or at least off its button. The same in normal 2D and 3D matches |
| 15 portraits | Not changed. The local models are the same as when lanes 6 and 7 compared them, and none is the same character |

Because the seats take less room, cards in long 2D reveals are larger on most screens: 25 cards are 35 px wide at 360x640 (30 before), 28 px at 568x320 (22 before) and 49 px at 390x844 (36 before).

Also changed:
- Narrow reveals have name and counter on two short lines beside the button. This shows more of the name and takes less height, also in the table view.
- TV on low screens: the TURN sign no longer pushes seats off the screen, and with 7 to 10 players the pictures are slightly smaller, so none lies on the card count above it.
- A reveal of one card in a very narrow place cut the card off; it now shrinks.

Version values: `20261224w1` for heapstorm-3d.css, the bridge and heapstorm-3d.js. heapstorm-3d.js itself did not change. `MODEL_V` is unchanged.
The code is in the bridge: `dock`, `undock`, `checkDock`, `raiseTvSeats`, `fitReveal`, `layoutReveal`, `layoutPicker`, `layoutBubbles`; in the CSS the `data-hs-dock`, `hs-duo` and `.table-screen` rules.

## Checks (headless Chromium, final game files)
- `hand.cjs`: 12 screen sizes, 2D and table view, without and with simulated safe areas: 24 of 24 runs passed, 0 console errors. New: no picture, name or count of an opponent under a pop-up in 2D, and no name over somebody else's. The exceptions for 320x568 are gone. Long hands, long reveals and bubbles are simulated on a running match.
- `reveal.cjs`: real bot matches in 12 set-ups (320x568 and 430x932 with 9 opponents in 2D are new), 36 real reveals, 0 faults, 0 console or WebGL errors.
- `tv.cjs`: 10 set-ups from 390x844 to 3840x2160, 4 to 10 players, 30 real reveals, 10 round ends: passed. New: the banner and the reveal against every picture, name, count and TURN sign, and a click point on "Next Hand" with a reveal of 3 and 25 cards open (that situation is simulated). As in lane 8, all players are bots, Roulette cards are dealt in when none come up, and round ends are forced.
- `dock.cjs` (new): 5 sizes. Picker and reveal open together, phone turned while open, round end, swap choice, long names with 25 cards each. The layout comes to rest and the seats go back: passed.
- `effects.cjs` 80 of 80, `tags.cjs` 208 cases with 0 overlaps, `buttons.cjs` 6 of 6, `store.cjs`, `game.cjs` on 3 sizes: passed.
- The extended `hand.cjs` (3 sizes) and `tv.cjs` (3 sizes) fail on the lane 8 version, so they do see the old faults.
- Speed with 9 opponents and a CPU slowed 4 times: opening a 25 card reveal costs one frame of 60 to 74 ms (lane 8 version, same test: 261 to 276 ms), after that it runs as smoothly as before.

## Decisions
- [BOT-DECIDED] Seat pictures and card counts under long 2D reveals? Options: move only the names (lane 8), smaller cards, or move whole seats as small cards. Chose whole seats: nothing is separated or covered, and the reveal gets the largest space.
- [BOT-DECIDED] When do the seats close up? Options: always with a pop-up, or only when needed. Only when the reveal cards would be under 32 px or not all fit beside the seats, or when no shape of the picker fits beside them.
- [BOT-DECIDED] Names on the small cards? Options: always whole, or cut when space is short. Smaller print first, and cut only when that makes the reveal cards clearly larger.
- [BOT-DECIDED] Seats while you pick a player to swap with? Options: close up too, or stay. They stay, because the Pick buttons are on the seats.
- [BOT-DECIDED] Heading on narrow screens? Options: two full lines, one line that cuts the name, or two short lines beside the button. The last one. "is flipping for" is left out only where it does not fit.
- [BOT-DECIDED] Space between small reveal cards? Options: keep 6 px, or less. 3 to 4 px for cards up to 40 px wide, so the cards can be larger.
- [BOT-DECIDED] No free place for a bubble? Options: under the pop-up, over a name, or over the player's own picture. Own picture, for the 3.5 seconds it lasts.
- [BOT-DECIDED] TV banner or seat? Options: banner in a corner, banner on the table, or seat up. Seat up, so the banner stays in the middle and does not jump.
- [BOT-DECIDED] Reveal still open at round end? Options: close it, wait, or move it. Moved: "Next Hand" works at once and the last cards stay visible.
- [BOT-DECIDED] 15 portraits? Options: use a closer model, or leave. Left, as in lanes 6 to 8.

## Leftovers
- 320x568 with safe areas (notch and home bar), 25 cards in 2D: the list scrolls, with the newest two rows in view at 27 px. The smallest cards with all 25 in view: 25 px in 2D (320x568), 22 px in the table view (320x568).
- On the smallest screens a long name can be cut on the small card, for example "Bot Driz..." at 320x568.
- With 9 opponents who all send an emote at once, some bubbles shrink to half size.
- While you pick a player to swap with, and at round end, seats do not close up. A reveal that is still open can then cover seats or a Pick button until it closes by itself or with Continue, and moved names can lie over other seats.
- When the picker is open and a reveal comes up, the reveal lies over the picker, as before.
- TV: the KO sign of a player who is out can be under a reveal. The greyed picture and count stay visible.
- Not tested: a real phone, a real TV, Safari, and real online matches.
- The 15 portraits need their own models.
- Merging: keep the block "room for pop-ups and card effects" in the bridge and the reveal, picker, `data-hs-dock`, `data-hs-aside` and `.table-screen` rules in heapstorm-3d.css together.

Screenshots: `qa_shots_lane9/`. "before" is the lane 8 version.
