# Lane 7 notes: table and phone leftovers (branch cc/hs-table-leftovers-1224)

Nothing was pushed, merged or deployed. No Meshy or other paid calls, no new models. The game bundle in `heapstorm/assets` is unchanged.

## What changed
| Leftover from lane 6 | Result |
|---|---|
| 2D Roulette reveal pushed table and hand up | It now floats, with the same panel as the table view. Table, hand and buttons do not move |
| Emote picker covered hand and tags | It is placed in free space and changes shape to fit: wheel, grid, flat bar or three rows. It never covers the hand or the buttons. All its buttons are at least 44 px on phones |
| Card effects passed over tags, prompts and hand | Same effects, same length, but drawn behind tags, prompts, buttons and hand. Effect texts move to a free place and shrink if needed |
| Small reveal cards on a 320 px high phone | On low screens the heading goes beside the cards. In the table view at 568x320: 6 cards 28 to 50 px wide, 14 cards 25 to 28 px, 25 cards 24 to 23 px, but now all visible instead of one row |
| Home bar not tested | Tested with simulated safe areas, one fault found and fixed (next table) |
| 15 portraits | Not changed: no local model is the same character. Lane 6's three "closer" models (for Frog, Wizard Cat, Robot) are still different characters |

Faults found on the way and fixed:
| Fault | Fix |
|---|---|
| At 568x320 the picker's tabs and close button were off the top of the screen | always on screen now |
| In 2D the card count badge covered a picker button | the picker keeps clear of it |
| "3D Table" button sat in the notch area on landscape phones (2D) | moved inside the safe area; Emote, Playable and log moved up in that row |
| Skip signs in the table view appeared at the hidden 2D seats | they now appear on the character, below the name tag |
| "Next Hand" was hidden below the scroll edge of the round-end panel on low phones | the buttons stay in view |

Version values: `20261224u1` for heapstorm-3d.css, the bridge and heapstorm-3d.js. `MODEL_V` is unchanged because no model changed.
The code is in the bridge under "room for pop-ups and card effects".

## Checks (headless Chromium, final game files)
- `hand.cjs`: 12 screen sizes, 320x568 to 1920x1080, 2D and table view, hands of 1 to 25 cards, reveals of 1 to 25 cards, picker with both tabs. Passed without and with simulated safe areas, 0 console errors. Long hands and reveals are simulated on top of a running match.
- `reveal.cjs`: real bot matches in 10 set-ups (4 phone or desktop sizes in 2D, 6 in the table view), 40 real reveals, 0 faults, 0 console or WebGL errors. Every drawn frame was checked for an effect without its cut-outs. Overlap faults count when two samples in a row show them.
- `effects.cjs` (new): 5 sizes, both views, 80 of 80 cases. Every effect layer is filled with magenta and must not reach tags, hand, prompt or buttons. The original version failed all 32 cases it was tried on.
- `tags.cjs` 208 cases with 0 overlaps, `buttons.cjs` 6 of 6, `store.cjs` and `game.cjs` on 3 sizes: passed.
- `tests/`: there are none for Heapstorm. 14 of the 15 files pass. `megabite_preview.test.mjs` fails because it builds a wrong path on Windows (`C:\C:\...`); not touched.

One `hand.cjs` run with safe areas failed at 360x640: the test's own mouse pointer rested on a card and lifted it. The original version gives the same numbers. The test now moves the pointer away and measures only the visible part of a card; it passed in 2 safe-area runs and 1 normal run after that.

## Decisions
- [BOT-DECIDED] What may a reveal cover? Options: nothing, seats, hand. Never the hand or the buttons, and never a name tag in the table view. In 2D it may cover seat pictures, and names as the last step, when the cards would otherwise be under 32 px wide or not all fit.
- [BOT-DECIDED] Dark backdrop behind the 2D reveal? Options: dim the page, or none. None, as in the table view.
- [BOT-DECIDED] Larger cards at 320 px height? Options: smaller hand, cover tags, heading beside the cards. Chose the heading beside the cards. In the lowest space "is flipping for" is left out and long names are cut; colour, counter and result stay.
- [BOT-DECIDED] Reveals too long for the space? Options: ever smaller cards, or scroll. Down to 22 px they shrink, after that the list scrolls with the newest cards in view.
- [BOT-DECIDED] Emote picker on small screens? Options: shrink, scroll, change shape. Changed shape. In the flat bar and the three rows the tabs show only their icon, and the GIF tab leaves out the tag buttons; search stays.
- [BOT-DECIDED] No room beside the names? Options: cover the hand, cover names, do not open. It covers as little of the names as possible, never the hand.
- [BOT-DECIDED] Card effects? Options: shorten, remove on phones, put behind. Put behind, so nothing is lost.
- [BOT-DECIDED] A card you play yourself? It is drawn over your hand for its 0.4 seconds, because it starts there.
- [BOT-DECIDED] KO or win text with no free room? Options: hide it, or show it over the open panel. Over the panel, but not over its buttons.
- [BOT-DECIDED] Same Room phone screen (hand only)? Left as it was: it has no table, and the hand fills the screen.
- [BOT-DECIDED] Cards behind the home bar in landscape? In the table view the lower card edges run off the screen on purpose. Raising the hand would take the room the reveal needs, so it stays. The numbers are visible above the bar.
- [BOT-DECIDED] 15 portraits? Options: use a closer model, or leave. Left.

## Leftovers
- On low screens the open picker still covers some names. Without safe areas only in 2D: 2 names at 360x640 and 320x568, 1 at 568x320. With safe areas also 1 at 640x360 in 2D, and in the table view 2 at 320x568 and 3 at 568x320.
- Long 2D reveals on phones cover seats and names while open, for example 25 cards at 390x844.
- On screens up to 350 px high the Skip / Continue button is 32 px high when the heading is above the cards (lane 6's rule), 44 px when it is beside them.
- Emote bubbles of the bots can be covered by a reveal or the picker for a moment.
- The effects still cover the top bar.
- Not tested: a real phone, Safari, the Same Room TV screen (it uses the new reveal too), and online matches.
- The 15 portraits need their own models.
- Merging: keep the block "room for pop-ups and card effects" in the bridge, `seatPoints` in heapstorm-3d.js, and the reveal and picker blocks in heapstorm-3d.css together.

Screenshots: `qa_shots_lane7/`. `06` is the magenta test picture, not the game.
