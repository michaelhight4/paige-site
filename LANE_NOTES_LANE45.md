# Lane 45 notes: 3D scores without scrolling on 568x320 with safe areas (branch cc/hs-lane45-low-score-scroll-1225)

Cut from lane 42 at 032b613ef; its shapes `2c` and `rt` are unchanged. Nothing was pushed, pulled, fetched, rebased or merged, no other worktree was changed.

## In short
- 3D at 568x320 with safe areas and 6 opponents, round end: all seven scores are in view without scrolling. This holds alone, after a reveal, when you win, and with names of 24 letters (the longest the game allows). No row is cut.
- "Next Hand" stays where it was when a reveal closes.
- A reveal of 25 cards no longer scrolls there with the bots' usual names; its smallest number went from 8.6 to about 15 px.
- `dock` and `overlaps` pass on the final code.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `tagRows`: 11 px names on low phones when one row is not enough. `pairSizes`: new shape `3c`. `widenEnd`: tries `2c`, then `3c` (`widenTo`). New `lowRows`: shape `ct`. `layoutEffects`: place for the win text in `3c` |
| `heapstorm/3d/heapstorm-3d.css` | the two shapes |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | stricter check, see below |

Cause: the seven scores needed 198 px. There were 147 px, and 96 px after a reveal, because the names took two rows.

- Names: with 11 px print the usual bot names take one row. Long names still take two.
- `3c`: 520 px wide, about 101 px high. Three columns, the points under each name, the seventh score and the winner's line beside the buttons.
- `ct`: one column with the lowest rows, for a panel that stands beside your hand after a reveal and cannot grow sideways. At most 174 px high.

Buttons keep their 44 px. Points are 10.5 px, or 10 px in `3c` where they are long (over 1,000 points).
Version value: `20261225ls45` in all 13 places that had `ls42`. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (11 set-ups) | passed |
| `overlaps` (12 set-ups, and 320x568 with 9) | passed. Known note, not from this lane: 2D at 568x320 with 6 opponents, win text on a score row |

New in `dock`:
- 568x320 with safe areas and 6 opponents, the 3D round end. It failed 15 checks before this lane.
- For both 6-opponent set-ups: bubbles on everyone with the scores open and after a reveal, a winner with a long name, the win text with long names, and "Next Hand" with long names.
- The win text may not touch the whole row of buttons, as it is cut off there. This found a real fault in the first version of `3c`.
- Changed rule: in `3c` the points have to be under the name, on one line and inside their column. In all other shapes they still have to be beside it.

Extra, with a script that is not kept: scores over 1,000 points at the target size, passed.

Visual rules:
- Overlaps of bubbles, names, buttons and hand cards: covered by the checks above, and looked at in screenshots.
- Proportions of characters and chairs, z-fighting: no model, chair, card or mesh was changed. `chairs`, `hand` and the other checks were not run.

Not tested: a real phone, Safari, online matches. The round end in the checks is the game's own markup, put in by the test, not a played round. No screenshots are kept.

## Decisions
- [BOT-DECIDED] Where does the room for the scores come from while the names take two rows? Options: hide the names, cover them, shorten the points text, or three columns. Three columns: all names and points stay whole and nothing is covered.
- [BOT-DECIDED] Names on low phones (up to 350 px high)? Options: keep 12 px, or 11 px when one row is not enough. 11 px, already used for long names: it saves a row with the usual names, and the reveal's cards become larger.
- [BOT-DECIDED] The panel stands beside your hand after a reveal and is still too low? Options: move it, or lower rows in one column. Lower rows: no button moves under a finger.
- [BOT-DECIDED] `3c` everywhere, or only where needed? Options: replace `2c` and `rt`, or use it last. Last: lane 42's shapes have more air and stay as they were.
- [BOT-DECIDED] `3c` while a reveal is open? Options: allow it, or only once the reveal has closed. Only then, as with `2c`: it needs the room of the cards and bubbles.
- [BOT-DECIDED] The check that wants points beside the name? Options: skip it for `3c`, or a rule of its own. A rule of its own, so that a cut or wrapped row still fails.
- [BOT-DECIDED] `dock` for the new set-up? Options: the whole set, or only the 3D round end. Only the round end, as in lane 42: the rest has older faults.
- [BOT-DECIDED] Screenshots in the repo? Options: a before and after picture, or none. None: the task rules out new screenshot dumps and the disk is nearly full.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 3D, 568x320 with safe areas and 6 opponents: while a reveal is open, only the winner and the buttons are in view; all scores come when it closes. As before.
- Same size, long names, bubbles on all six at once after a reveal: one bubble waits until there is room.
- Same size, long names with a reveal of 25 cards: not checked (14 cards are).
- Scores with two-digit rounds and two-digit games together with 24-letter names can be too wide for `3c`; the panel then scrolls as before. Measured by text width, not played.
- The other leftovers of lane 42 (7 and more opponents, 667x375 with 8, swap choice with long names, 2D with 9) were not worked on.

## Merging (lanes 40 and 42)
- Keep lane 42's advice, and add `3c` and `ct` to the shapes. `3c` counts as a shape with the winner's line at the foot, `ct` does not.
- Take one new version value for all, then run `dock` and `overlaps` again.
