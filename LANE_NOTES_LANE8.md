# Lane 8 notes: leftovers of lane 7 (branch cc/hs-lane8-leftovers-1224)

Nothing was pushed, merged or deployed. No Meshy or other paid calls, no new models, no online data touched. The game bundle in `heapstorm/assets` is unchanged.

## What changed
| Leftover from lane 7 | Result |
|---|---|
| Open emote picker covered names on low screens | No name is covered any more on the 12 tested sizes, with or without safe areas. The picker takes the spot that covers the fewest names; a name still under it moves to the nearest free place, with a small pointer to its seat, and goes back when the picker closes. Buttons stay at 44 px or more |
| Long 2D reveals covered seats and names | Smaller panel, all cards still in view, names step aside as above. 25 cards at 390x844: 36 px cards in a 247x396 panel, before it filled nearly the whole table. Smallest cards: 22 px at 568x320, 24 px at 320x568, 28 px or more elsewhere |
| Skip / Continue 32 px high on screens up to 350 px | 44 px, not covering the cards. Also 44 px on touch tablets, where it was 26 px |
| Bot emote bubbles covered by a reveal or the picker | They move to free space near their name, and get smaller when there is little room. One exception, see Leftovers |
| Card effects covered the top bar | The bar is cut out of every effect. On the Same Room phone screen (hand only) effects start below the bar. Effects and their length are unchanged |
| Same Room TV screen not tested | Tested. One fault found and fixed: on a small landscape table screen (844x390) the reveal moved to the side and covered the banner. Banner and TURN sign now stay free |
| 15 portraits | Not changed. No local model is the same character (checked by lanes 6 and 7, no models were added since) |

Version values: `20261224v1` for heapstorm-3d.css, the bridge and heapstorm-3d.js. heapstorm-3d.js itself did not change; the bridge loads it with the same value. `MODEL_V` is unchanged.
The code is in the bridge: `findPlaces`, `leastHiding`, `layoutAside`, `layoutBubbles`, `compactReveal`, `handOnlyEffects`.

## Checks (headless Chromium)
On the final files:
- `hand.cjs`: 12 screen sizes, 2D and table view, without and with simulated safe areas: 24 of 24 runs passed, 0 console errors. New: covered or overlapping names, button height, bubbles on every opponent. Long hands, long reveals and the bubbles are simulated on a running match.
- `tv.cjs` (new) on 4 sizes: passed.

Before the last one-line change (bubbles also keep off buttons):
- `tv.cjs` on 8 sizes, 390x844 to 3840x2160, 4 to 10 players: 24 real reveals and 8 round ends, 0 errors. The room logic of the game runs in the page and the online API is answered by the test. All players were bots, Roulette cards were dealt in when none came up, and the round ends were forced.
- `reveal.cjs`: real bot matches in 10 set-ups, 30 real reveals, 0 faults, 0 console or WebGL errors. It now also checks names under 2D reveals.
- `effects.cjs`: 80 of 80, now including the top bar.
- `tags.cjs` 208 cases with 0 overlaps, `buttons.cjs` 6 of 6, `store.cjs`, `game.cjs` on 3 sizes: passed.
- Speed with 9 opponents and a CPU slowed 4 times: opening a 25 card reveal costs one frame of 124 ms, after that it runs as smoothly as before.

## Decisions
- [BOT-DECIDED] Names under a pop-up on small screens? Options: smaller pop-up only, scroll it, or move the names. Chose the place that covers the fewest names, then move the rest. Nothing is lost and touch targets keep 44 px.
- [BOT-DECIDED] How to see whose name a moved one is? Options: nothing, a line to the seat, a small pointer. Chose the pointer and a lighter border.
- [BOT-DECIDED] May a name move into your own row? Only as the last step, because it could read as yours. Bubbles never do.
- [BOT-DECIDED] Long 2D reveals? Options: scroll with two rows in view, overlap the cards, or compact cards. Chose compact cards, 28 to 36 px wide, so every card stays in view. Under 28 px only when that keeps a name visible.
- [BOT-DECIDED] Heading of the reveal on narrow screens? Options: two lines, or one line without "is flipping for". One line where it fits; name, colour, counter, result and button stay.
- [BOT-DECIDED] Skip / Continue on low screens? Options: larger touch area only, or a larger button. Larger button; the cards become slightly smaller.
- [BOT-DECIDED] Bubbles under a pop-up? Options: on top of it, wait, or move. Moved, because on top they would hide cards and buttons.
- [BOT-DECIDED] Effects and the top bar? Options: start effects below the bar, or cut out the bar. Cut out, so the effect still fills the edges around it. The hand-only phone screen has no table layout, so there they start below the bar.
- [BOT-DECIDED] Larger reveal cards on a TV? Options: scale with the screen, or keep 68 px. Kept: lane 7 did not change that size and names and scores on that screen are small too. Enlarging all of it together would be a separate task.
- [BOT-DECIDED] How to test the TV screen without online data? Options: a real room, or the room logic in the page with a local store. Chose the second.
- [BOT-DECIDED] 15 portraits? Options: use a closer model, or leave. Left, as in lanes 6 and 7.

## Leftovers
- 320x568, 2D, 25 cards: one of four names stays covered, and some bubbles are partly covered or behind "Your turn". There is no free space left. The test reports this as a note, not as a failure.
- Moved names can lie over a neighbour's card count or portrait on the smallest screens.
- Seat pictures and card counts can still be covered by long 2D reveals.
- TV on a landscape phone (844x390): the banner covers the card count of the lowest seat, also without a reveal. This comes from the game's own layout and was not changed.
- TV: a reveal that is still open when the round ends covers "Next Hand" until it closes by itself (seen once, in a forced round end).
- Not tested: a real phone, a real TV, Safari, and real online matches.
- The 15 portraits need their own models.
- Merging: keep the block "room for pop-ups and card effects" in the bridge and the reveal, picker and `data-hs-aside` rules in heapstorm-3d.css together.

Screenshots: `qa_shots_lane8/`. The magenta pictures in `05` are the test fill, not the game.
