# Lane 10 notes: leftovers of lane 9 (branch cc/hs-lane10-leftovers-1224)

Nothing was pushed, merged or deployed. No Meshy or other paid calls, no new models, no online data touched. The game bundle in `heapstorm/assets` and the drawing of the 3D card faces are unchanged.

## What changed
| Leftover from lane 9 | Result |
|---|---|
| 320x568 with safe areas, 25 cards in 2D: the list scrolls | All 25 cards are in view at 24 px (27 px without safe areas). The rows overlap; the number or sign in the middle of every card stays visible. Table view: all in view at 22 px with safe areas, 26 px without |
| Long names cut on the small seat cards | Smaller print first (down to 10 px), then two lines of 9 px. No name was cut in any checked size, and no card covers another |
| Many emotes at once: bubbles at half size | Compact bubbles with 12 px words or 22 px emoji, in free space or on the player's own card. With no pop-up open, bubbles that would lie on each other now spread out too |
| Swap choice with a reveal open | Both have their own place. In 2D on small screens the seats close up and each small card is a Pick button, at least 44 px high. On roomy screens the seats stay open. In the table view the list of players stays |
| Round end with a reveal open | "Next Hand", Store, Main menu and the winner are always free. "Next Hand" does not move when the reveal closes |
| Picker and reveal open together | Both can be used. With little room the picker becomes one row that is swiped sideways |
| TV: KO sign under a reveal | The sign stays visible, in full colour on the greyed seat. On low TV screens it is on the picture |

Also changed:
- A list that scrolls shows how many cards are above ("▲ 7").
- A reveal that found no good place, for example just after the phone was turned, looks again shortly after.
- The heading of a one-card reveal no longer wraps at 768x1024, and the card list no longer runs out of its panel in the side layout (both were lane 9 faults).
- Bubbles also keep clear of the swap and round-end panels. In the table view a compact bubble could change size on every redraw, because the table places it by its own height. Found and fixed at the end of this lane.

Version values: `20261224x1` for heapstorm-3d.css, the bridge and heapstorm-3d.js. heapstorm-3d.js itself did not change. `MODEL_V` is unchanged.
The code is in the bridge: `dock`, `fitNames`, `fitReveal`, `fitHead`, `pairUp`, `pairSizes`, `layoutPrompt`, `pickerSizes`, `placePicker`, `layoutBubbles`, `raiseTvSeats`.

## Checks (headless Chromium, final game files)
- `hand.cjs`: 12 screen sizes, 2D and table view, without and with simulated safe areas: 24 of 24 runs passed, 0 console errors. New: cut names, scrolling in 2D, covered card middles, size and overlap of bubbles.
- `dock.cjs`: rewritten, 9 set-ups in both views, 44 to 48 cases each: 9 of 9 passed, 0 errors. New: reveal with picker, swap choice and round end, every button answers to a tap, and bubbles beside the panels that hold their size.
- `reveal.cjs`: real bot matches in 12 set-ups, 36 real reveals, 0 faults, 0 console or WebGL errors.
- `tv.cjs`: 10 set-ups from 390x844 to 3840x2160, 4 to 10 players, 29 real reveals, 10 round ends: passed. New: KO signs, which the test adds to the page.
- `effects.cjs` 80 of 80, `tags.cjs` 208 cases with 0 overlaps, `buttons.cjs` 6 of 6, `store.cjs` 2 sizes, `game.cjs` 3 sizes: passed.
- The extended `dock.cjs`, `hand.cjs` and `tv.cjs` fail on the lane 9 version. The new bubble check fails on this lane's version before the last fix.
- Panels in the combinations, long reveals, long names and mass emotes are the game's own markup, added to a running match by the test.

Two checks were changed because they reported faults that are not in the game:
- `reveal.cjs`, "page moved by the reveal": it now counts only when the hand row kept its height. That row changes height by itself, also in lane 9 without any reveal.
- `tags.cjs`: it now waits for three drawn frames. Before, under load, it could measure a new name tag that had not been drawn yet (seen once in each of two runs).

One `game.cjs` run (of three sizes) timed out in the start menu while other checks ran beside it. The repeat of all three sizes passed.

Speed with 9 opponents at 430x932 and a CPU slowed 4 times, slowest frame on opening, middle of 5 runs:

| Opened | Lane 9 | Lane 10 |
|---|---|---|
| 25 card reveal | 77 ms | 76 ms |
| Picker and reveal | 83 ms | 86 ms |
| Swap choice and reveal | 37 ms | 112 ms |
| Round end and reveal | 38 ms | 79 ms |
| 25 card reveal with bubbles | 95 ms | 107 ms |

Swap and round end are slower, because lane 9 did not arrange these panels at all. It is one slow frame on opening.

## Decisions
- [BOT-DECIDED] 25 cards on the smallest screens? Options: scroll (lane 9), cards of 18 px, or overlapping rows. Overlapping rows, up to a third of a card, only when the cards would be under 28 px or not all fit.
- [BOT-DECIDED] Long names on small seat cards? Options: cut (lane 9), wider cards, or smaller print and two lines. The last one: wider cards would cost a row and make the reveal smaller.
- [BOT-DECIDED] Seats while you pick a player to swap with? Options: stay open (lane 9), or close up. On small screens they close up, because the whole small card can be the Pick button. With enough room they stay open.
- [BOT-DECIDED] Swap choice with a reveal open? Options: reveal on top (lane 9), close the reveal early, or room for both. Room for both. In 2D the prompt keeps only its title, because the seats are the buttons; the table view keeps the list.
- [BOT-DECIDED] Round end with a reveal open, and not all fits? Options: cover the scores, close the reveal, or shrink both. Buttons and winner always stay, the scores scroll, and as the last step the reveal shows only its heading. When it closes, the panel grows upwards.
- [BOT-DECIDED] Picker and reveal together? Options: reveal on top (lane 9), close the picker, or both. Both. A one-row picker stays that way until it is closed, so no button moves under a finger.
- [BOT-DECIDED] Many players emote at once? Options: shrink (lane 9), overlap, one after the other, or compact bubbles. Compact. On the player's own card words lie over the points, and on the narrowest cards also over the card count, for 3.5 seconds.
- [BOT-DECIDED] KO sign on low TV screens? Options: below the seat, or on the picture. On the picture, where a reveal does not reach it. Full colour, so it is readable from a distance.
- [BOT-DECIDED] How to show that a list scrolls? Options: nothing, a scroll bar, or a sign. "▲ n" for cards above, and a faded edge on a cut swap list.
- [BOT-DECIDED] 15 portraits? Options: use a closer model, or leave. Left. No model was added since lane 7 compared them, and none is the same character.

## Leftovers
- Table view, 568x320 with safe areas, 25 cards: the list still scrolls, with 7 cards above.
- On the smallest screens a reveal beside another panel is small: some cards scroll, or only its heading shows (320x568 with safe areas at round end in 2D). Picker and swap list can need swiping.
- In the narrowest layouts the reveal's heading can shorten the name ("Bot Thun...").
- In a narrow round-end panel the points of one player can wrap to a second line.
- In the table view name tags can lie under the swap or round-end panel. "Pick" and "Next Hand" stay free.
- In the 2D view a bubble can lie over a name for the 3.5 seconds it lasts.
- Not tested: a real phone, a real TV, Safari, and real online matches.
- The 15 portraits need their own models.

## Merging
- Keep the block "room for pop-ups and card effects" in the bridge together with the reveal, picker, `data-hs-dock`, `data-hs-aside` and `.table-screen` rules in heapstorm-3d.css. Take both files from the same side.
- New, and also needed together: `data-hs-q`, `data-hs-cut`, `data-hs-pick`, `data-hs-two`, `data-hs-bub`, `data-hs-more`, `hs-lap`, `hs-scroll`, `hs-mini`, `hs-ep-strip`.
- Lane 9 is contained in this branch.
- The card logo lane (cc/hs-3d-cardlogo-parity-1224) also edits the bridge, at `LABEL_KIND`. This lane did not touch that part or heapstorm-3d.js. After merging both, set a new version value for the bridge and heapstorm-3d.js.

Screenshots: `qa_shots_lane10/`. "before" is the lane 9 version. 01 to 06 show the final code; 07 (real matches) and 08 (TV) were taken just before the last bubble fix.
