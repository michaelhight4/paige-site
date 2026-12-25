# Lane 50 notes: all seven scores in 3D while a reveal is open (branch cc/hs-lane50-six-reveal-scores-1225)

Cut from lane 47 at 5c2a8b5f4. Closes its leftover "while a reveal is open, not all scores are in view". Lanes 46 and 48 are not merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 3D at 568x320 with 6 opponents, with and without safe areas: all seven scores are in view while a reveal is open. This holds for 3, 14 and 25 cards, long names, two-digit scores, when you win, and with bubbles.
- The reveal is one low row under the scores there: name, colour, count and result, then all cards, then "Continue".
- When the reveal closes nothing moves, as the scores already have their final shape.
- The swap list with long names and a reveal no longer scrolls there: four columns, the title in the first cells.
- `dock`, `overlaps` and `hand` (three runs) pass on the final code.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | New `fitLow`: the reveal as one row of 48 px. New `underPanel`: places the panel with that row under it. `pairUp` uses it on screens up to 350 px high, in 3D, only when not all scores or players are in view otherwise. `pairSizes`: swap list shape `t` |
| `heapstorm/3d/heapstorm-3d.css` | the low row (`hs-low`), the shape `t`, `3c` 2 px lower |
| `heapstorm/small-cards/small-cards.js` | the tile size is now a function of its own (`tile`), so that `fitLow` can ask for it |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | stricter check, see below |

Cause: the reveal took 94 to 104 px of height, so only the winner and the buttons fitted beside it. As one row it takes 48 px, and the shape `3c` (about 100 px) fits above it.

Version value: `20261225ls50` in all 13 places that had `ls47`. `MODEL_V` is unchanged.

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `dock` (11 set-ups) | passed |
| `overlaps` (12 set-ups, and 320x568 with 9) | passed |
| `hand` (568x320 with and without safe areas, 844x390 with safe areas) | passed; it also checks that no two cards of your hand lie in one plane (flicker) |

New in `dock`, for both 6-opponent set-ups at 568x320:
- The scores may not scroll or be left out while a reveal is open.
- Long names with a reveal of 3 and 25 cards, and the swap choice with long names and a reveal of 3, 14 and 25 cards, open and closed again.
- In the low row: every part inside the row, none on another, no text cut, print of 8.9 px or more.

Extra, with a script that is not kept: 0, 1, 14 and 25 cards in your hand, a reveal that is still flipping ("Skip"), and a reveal that opens after the scores. Passed, apart from the first leftover below.

Not run: `reveal` (real matches) and the other checks. No model, chair, card mesh or camera was changed. Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round. No screenshots are kept.

## Decisions
- [BOT-DECIDED] Where does the room for the scores come from while a reveal is open? Options: scroll, points on the name tags, fewer facts in the scores, or a lower reveal. A lower reveal: scores and names stay whole, and nothing moves when it closes.
- [BOT-DECIDED] What does the low reveal leave out? Options: the words "flipped for", the count, or the result. Only "flipped for", which is left out in other tight places too. The "MATCH" sign is replaced by the gold edge, as on tiles.
- [BOT-DECIDED] Smaller cards in the reveal? Options: larger cards that scroll, or all cards as tiles. Tiles: 25 cards have numbers of 9 px (before 14.5), 14 cards about 13 px or more (before 13 to 20). The limit of the checks is 8.5 px.
- [BOT-DECIDED] Which shape for the scores? Options: `2c` where it fits, or always `3c`. Always `3c`: with one row of names it leaves a strip for the bubbles.
- [BOT-DECIDED] Where is the low row used? Options: everywhere in 3D, or only where needed. Only up to 350 px height, and only when not everything is in view: all other screens stay as they were.
- [BOT-DECIDED] The swap list too? Options: leave it as a leftover, or the same low row. The same low row: it needed only one more shape.
- [BOT-DECIDED] `3c` was 1 px too high with long names when you win? Options: smaller print, or less edge. Less edge: 1 px above and 1 px below.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 3D, 568x320 with safe areas and 6 opponents, swap choice with a reveal of 25 cards while you hold 0 or 1 card: numbers of 8.0 px. It uses the older layout beside the list, where all players are in view.
- 3D, 568x320 with safe areas and 7 or 8 opponents: the scores and the swap list with long names still scroll, and with long names some name tags can lie under a panel. Seen in an extra run, not compared with lane 47.
- Reveals of more than about 33 cards do not fit the low row; the older layout is used then. Calculated, not tested.
- Long names, bubbles with a reveal open: an emoji can lie on the card count of its own tag, as before in tight places. `dock` checks bubbles during a reveal here only with the usual names.
- Names of 24 very wide letters (all "W") are too wide for `3c`, so the older layout is used, as in lane 47. Not tested.
- The other leftovers of lanes 42 and 47 were not worked on.

## Merging
- Goes on top of lane 47. In `pairSizes`, keep `t` for the swap list; `solve` in `pairUp` skips it on purpose.
- Take one new version value for all, then run `dock` and `overlaps` again.
