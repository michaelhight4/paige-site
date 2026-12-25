# Lane 57 notes: scores in view in 2D with safe areas and 6 opponents while a reveal is open (branch cc/hs-lane57-2d-safearea-scores-1225)

Cut from lane 55 at 9c517ad2d. Closes the first leftover of its notes, and a part of the second and the third. Lanes 54 and 56 are not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 2D at 568x320 with safe areas and 6 opponents: all seven scores are in view while a reveal is open, with 3, 14 and 25 cards, long names, two-digit scores, bubbles, and when you win, also with a name of 24 letters.
- The same now holds without safe areas for 7 opponents (eight scores), and for 6 opponents when you win with a name of 24 letters.
- In these set-ups the scores no longer scroll without a reveal either.
- When the reveal closes nothing moves. A reveal that opens after the scores can still move the panel, as before.
- Not solved: 7 opponents with safe areas, and 8 and 9 opponents. Their scores look as before.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `pairSizes`: new round-end shape `3l`, 2D only, up to 350 px high. `pairUp` tries `3n` first, then `3l`, and now also without a reveal. `underPanel` takes the shapes to try. `fitLow` takes the height of the row (46 px under `3l`, else 48). `dock`: step 3 = one-line seats 2 px apart instead of 4. `layoutBubbles`: words keep 4 px more from one-line seats, emojis on seats 2 px apart are a little smaller. Win text: knows `3n` and `3l`, and goes to a free place when the panel's own line is too low |
| `heapstorm/3d/heapstorm-3d.css` | the rules of `3n` count for `3l` too; a block of its own for `3l` |
| `heapstorm/index.html` | version value `20261225sa57` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | stricter, see below |

Cause: 162 px of height are free there, and `3n` with the reveal below it needs 170. The "7 CARDS" sign also takes the left end of the reveal's row, so 25 cards became too small. `3l` is `3n` with lines of 10 instead of 11 px (108 px high). With the seats 2 px apart, all six stand above that sign on the left, and the reveal gets the whole width on the right.

New in `dock`:
- 568x320 in 2D: all scores in view with up to 7 opponents (safe areas: up to 6), with and without a reveal.
- Two more set-ups: 6 opponents with safe areas, and 7 without. Both run only the round end in 2D (new part `end2D`), because of older faults in the picker and the swap choice (see Leftovers).

## Checks (headless Chromium, in parts side by side)
| Check | Result |
|---|---|
| `dock` (16 set-ups) | passed |
| `overlaps` (16 set-ups and 320x568 with 9) | passed. Some late bubbles wait for the win text at 568x320 with 6 and 9, and at 320x568 with 9 |
| `open_seats` (1 to 9 opponents, 702 cases) | passed |
| `take` (26 set-ups, both views) | passed |

- Extra, with a script that is not kept: 6 opponents with and without safe areas and 7 without, a name of 24 letters when you win, only emojis from all players at once, and a reveal that opens after the scores. Passed.
- The same script on lane 55's code and on this code with 7 (safe areas), 8 and 9 opponents: the same faults in both, but the overlapping bubbles there are gone.
- Smallest card numbers seen in the low row: 8.8 px, with 25 cards (limit of the check: 8.5).

Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round. A few pictures were looked at, none are kept.

## Decisions
- [BOT-DECIDED] Where do the missing 8 px come from? Options: print below 10 px, buttons under 44 px, or closer lines. Closer lines (10 px) and 2 px less for the reveal's row: print stays at 10 px or more, buttons at 44 px.
- [BOT-DECIDED] Change `3n`, or a new shape? Options: one lower shape for all, or `3l` only where `3n` does not fit. Only where needed: the set-ups of lane 55 keep their look.
- [BOT-DECIDED] The reveal's cards too small beside the "7 CARDS" sign? Options: leave out 25 cards, or seats closer together so that they stand on that side. Seats 2 px apart, only with `3l`.
- [BOT-DECIDED] Where do the seventh and eighth score go with 7 opponents? Options: a row of their own, or both beside the buttons. Beside the buttons; the bonus points stand above the buttons then.
- [BOT-DECIDED] The round end without a reveal too? Options: leave it as a leftover, or the same shape. The same shape: the scores scrolled there as well.
- [BOT-DECIDED] Where does the panel stand without a reveal? Options: low, or at the top. At the top: the win text has room below it.
- [BOT-DECIDED] The win text on the panel's own line gets under 10 px with 8 scores? Options: 9 px print, or a free place without its picture. The free place; 9 px only when there is none.
- [BOT-DECIDED] Words of a bubble touched an emoji that stands out of a one-line seat? Options: leave it as older, or more distance. More distance, 4 px on both sides.
- [BOT-DECIDED] 7 opponents with safe areas, and 8 and 9? Options: print below 10 px, scores without rounds and games, or the old layout. The old layout: with 7 the panel and the reveal are about 2 px too high and the column of seats about 4 px; with 8 and 9 much more is missing.
- [BOT-DECIDED] The older picker and swap faults in the two new set-ups? Options: mend them here, let `dock` fail, or check only the round end there. Only the round end: they are not part of this task.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 2D, 568x320 with safe areas and 7 opponents, and with 8 and 9 opponents: still no scores while a reveal is open, and the list scrolls after it.
- 2D, 568x320 with safe areas and 6 opponents: when a reveal closes while the emote picker stays open, `dock` often reports "avatar under emote-panel". Lane 55's code does the same: in a repeat of four closings per run, all 6 runs on its code and all 3 on this one showed it. Not traced.
- 2D, 568x320 with 7 opponents, swap choice with a reveal: the reveal shows only its heading. Not touched here.
- One-line seats with a name of 24 letters: the first letter can be cut by about 1 px at the left. Seen in a picture, `dock` does not report it.
- With 7 opponents and a reveal still open, the win text has no free place and is 9 px high. Concluded from the code, not tested.
- Reveals of more than 25 cards were not tested with `3l`.

## Merging
- In `pairSizes` keep `3n` and `3l` for 2D; `solve` in `pairUp` skips both on purpose, only `underPanel` uses them.
- `LEAST_ROW` and the 24 in `fitLow` belong to the `hs-low` rules of `3l` in the CSS: change them together.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats` and `take`.
- Times in parts side by side: `dock` about 4 minutes, `overlaps` 4.5, `take` 1.5, `open_seats` under 1.
