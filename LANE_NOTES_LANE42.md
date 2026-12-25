# Lane 42 notes: all seven scores in 3D on low screens (branch cc/hs-lane42-3d-low-scores-1225)

Cut from lane 39 at a0a913d49; its bubble fix is unchanged. Lanes 37 and 38 are not in here. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
- 3D at 568x320 with 6 opponents, round end: all seven scores are in view, alone and after a reveal has closed, also when you win and with long names.
- When a reveal closes, the panel grows to the left. "Next Hand" stays where it was.
- Where scores still have to scroll after a reveal, the list ends below a whole row.
- `take`, `open_seats`, `overlaps` and `dock` pass on the final code.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `pairSizes`: two new panel shapes, `2c` and `rt`. `pairUp`: they are only used when all scores fit. New `widenEnd`: the panel grows sideways after a reveal. `layoutPrompt`: whole rows. `layoutEffects`: the win text may use the bonus line's place as well |
| `heapstorm/3d/heapstorm-3d.css` | the two shapes |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | stricter check, see below |

Cause: seven rows, the winner's line and the buttons need 198 px, but there were 174 px, and 141 px after a reveal. The panel only grew upwards, as far as the names, and stopped in the middle of a row.

- `2c`: scores in two columns, 540 px wide and 119 px high, the winner's line beside the buttons and the bonus points under it.
- `rt`: one column with the lowest rows, 151 px high. Only where a name is too long for `2c`.

Both are for the table view only. The buttons keep their 44 px. The smallest print of names and points is the one the game already used there; the winner's line goes down to 11 px in `rt` when you win.

Version value: `20261225ls42` in all 13 places that had `bc39`. `MODEL_V` stays `20261224t2`.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (10 set-ups) | passed |
| `overlaps` (12 set-ups, and 320x568 with 9) | passed. Known note: 2D at 568x320 with 6 opponents, win text on a score row (lane 37 fixes it) |
| `take` (its list of 24, both views) | passed. In the full run 9 set-ups timed out while loading the start menu on a busy PC; run again with less load, all 9 passed |
| `open_seats` | passed, 702 cases |

New in `dock`:
- 568x320 with 6 opponents, only the 3D round end: alone, with and after a reveal, with bubbles, when you win, long names.
- 3D on all sizes: a round you win, with the line for the bonus points, together with a reveal.
- The win text is measured without its zoom at the start, as in `overlaps`.

Extra, with a script that is not kept: bubbles on everyone and the win text after a reveal, with and without bonus points, passed. With 7 opponents at 568x320 all eight scores fit too, unless the names are long.

Visual rules:
- Overlaps: covered by the checks above, apart from the leftovers.
- Forced draw: `take`, unchanged.
- Characters, chairs, cards and meshes: nothing of them changed, `chairs` and `hand` were not run.

Not tested: a real phone, Safari, online matches. The round end in the checks is the game's own markup, put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] Where does the room for seven scores come from? Options: smaller print, over the names, a smaller hand, or two columns. Two columns: the print stays, and nothing is covered.
- [BOT-DECIDED] After a reveal? Options: keep room for all scores from the start, move the panel, or let it grow sideways. Sideways: the reveal keeps its large cards, and no button moves under a finger.
- [BOT-DECIDED] Long names, which do not fit in two columns? Options: two lines per name, cut them, or one column with lower rows. One column: every name stays whole on one line. While a reveal is open it shows only the winner and the buttons, and all scores once the reveal has closed.
- [BOT-DECIDED] Not all scores fit even so? Options: the new shapes with a scrolling list, or the old ones. The old ones: in the new ones the win text would stand on a score.
- [BOT-DECIDED] `2c` while a reveal is open? Options: allow it, or only once the reveal has closed. Only then: at 844x390 with 9 opponents the panel became taller, and bubbles overlapped now and then. Without it the panel there is where it was, and 168 repeated rounds had no overlap.
- [BOT-DECIDED] The new shapes in 2D as well? Options: both views, or 3D only. 3D only: lane 37 has its own answer for 2D.
- [BOT-DECIDED] Use lane 37's shape `rc`? Options: copy it, or own shapes. Own shapes: that merge belongs to another lane, and `rc` would not be low enough after a reveal.
- [BOT-DECIDED] 568x320 with 6 opponents in the list of `dock`? Options: the whole set, or only the 3D round end. Only that: the rest fails on older faults (see below).
- [BOT-DECIDED] The new "you win" case in 2D? Options: check it, or leave it out. Left out: 844x390 with 9 opponents fails there, before this lane too.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
All of these were there before.
- 3D, 568x320 with safe areas and 6 opponents: the names take two rows, and the scores still scroll. "Next Hand" can move when a reveal closes, and a reveal of 25 cards scrolls. With long names a row can be cut in half without a reveal.
- 3D, 568x320 with 8 opponents (and with 7 when the names are long): the scores scroll, or with long names only the winner and the buttons are in view.
- 3D, 667x375 with 8 opponents, after some reveals: the scores scroll. When you win, the win text can stand on a score there.
- 3D, 568x320 with 6 opponents and long names, swap choice together with a reveal: the list of players scrolls.
- 2D, 844x390 with 9 opponents, you win while a reveal is open: the scores scroll after it closes.
- 3D, 844x390 with safe areas and 9 opponents, bubbles on everyone with a reveal at the round end: a bubble can touch a name, seen once in 168 rounds on lane 39's code and not in 168 rounds here.
- The other leftovers of lane 39 still hold.

## Merging with lane 37 (lane 40)
- Both lanes add shapes in `pairSizes`: keep `rc`, `2c` and `rt`. The winner's line is at the foot for every shape that starts with `r` or `2`: use `v[0] === 'r' || v[0] === '2'` in `pairSizes` and in lane 37's `foot` in `pairUp`.
- CSS: use the selectors `[data-hs-v^=r]` and `[data-hs-v^="2"]`. `layoutEffects`: the bonus line counts for `rc`, `2c` and `rt`.
- `rc` costs 20, `2c` 14 and `rt` 24, so 3D takes `2c` first.
- `pairUp`: keep the line that skips `2c` while a reveal is open and the low shapes when not all scores fit.
- Take one new version value for all, keep `MODEL_V`, and run `dock` and `overlaps` again.

Screenshots: `qa_shots_lane42/` (before and after; bots and cards are random, so they differ).
