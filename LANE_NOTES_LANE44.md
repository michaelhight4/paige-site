# Lane 44 notes: lane 42 merged into the lane 40 line (branch cc/hs-lane44-lane40-42-merge-1225)

Cut from lane 40 at c19e50ae4, merged with cc/hs-lane42-3d-low-scores-1225 at 032b613ef (they parted at a0a913d49). Lane 43 is not in here. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
- Both are in: lane 40's waiting bubbles, scores and "Take +N", and lane 42's round end in 3D on low screens.
- 568x320 with 6 opponents, round end: all seven scores are in view, in 3D in two columns (`2c`), in 2D in lane 37's low rows (`rc`).
- `take`, `open_seats`, `overlaps` and `dock` pass on the merged code, each at the first run.

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm/index.html`, `heapstorm-3d-bridge.js` | version values | one new value, `20261225mg44`, in all 13 places. `MODEL_V` stays `20261224t2` |
| `heapstorm-3d-bridge.js`, `pairSizes` | list of shapes | `rc`, `2c` and `rt` are all kept. `rc` in both views, `2c` and `rt` only in 3D. Cost: `2c` 14, `rc` 20, `rt` 24 |
| the same: which shapes have the winner's line at the foot | `r*` and `2` against `r` and `2*` | every shape that starts with `r` or `2`, now in one small function, `atFoot`, also used by `foot` in `pairUp` |
| the same, `pairUp` | lane 42 skips shapes, lane 37 takes 200 off when the winner's line would lie on a score | both |
| the same, `layoutEffects` | the win text may use the bonus line's place: `rc` against `2c` and `rt` | all three |
| `heapstorm-3d.css` | rules for `rc` against `2c` and `rt` | the selectors `[data-hs-v^=r]` and `[data-hs-v^="2"]`; what the three low shapes share stands once |

Without a conflict: `widenEnd`, the whole rows in `layoutPrompt`, `dock.cjs`, and all of lane 40's `layoutBubbles`.

Small change by sharing the css: in `rc` the bonus line is set to the left explicitly, under the winner's line, as in `2c` and `rt`.

## Checks (headless Chromium, one PC, another lane was running checks too)
| Check | Result |
|---|---|
| `dock` (10 set-ups) | passed. Known notes: the picker scrolls on the smallest phones while a reveal is open |
| `overlaps` (its 16 set-ups and 320x568 with 9, both views, 26 cases each) | passed. Known notes: some late bubbles wait for the win text at 568x320 with 6 and 9, and at 320x568 with 9 |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed |
| `take` (its 26 set-ups and 568x320 with 9, both views) | passed, 27 of 27 |

Extra, with a script that is not kept: the shape of the round end at 568x320, alone, with and after a reveal, also when you win.

| Opponents | 3D | 2D |
|---|---|---|
| 6 | `2c`, 7 of 7 scores | `rc`, 7 of 7 scores |
| 7 | `2c`, 8 of 8 scores | `c`, 5 of 8 scores, the rest scrolls (lane 37's leftover) |

These are the counts alone and after a reveal; while a reveal is open there is room for fewer. "Next Hand" does not move when the reveal closes. Two pictures were looked at (6 opponents, you win, after a reveal, both views).

Each check ran once in full, so rare faults can have been missed. Not run: `chairs`, `hand`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone or TV, Safari, online matches. The round end, texts and most bubbles in the checks are put in by the test.

## Decisions
- [BOT-DECIDED] `rc` in 3D as well, now that `2c` and `rt` are there? Options: 2D only, or both views. Both, as lane 42's notes say: `2c` costs less, so 3D takes it first where it fits.
- [BOT-DECIDED] `rc` when not all scores fit? Options: never use it, like `2c` and `rt`, or keep lane 37's penalty. The penalty: 2D stays as lane 37 made it.
- [BOT-DECIDED] The test for "winner's line at the foot" stood in two places. Options: write it twice, or one function. One function, `atFoot`: a new shape cannot be forgotten in one of them.
- [BOT-DECIDED] The css of the three low shapes? Options: lane 37's and lane 42's rules side by side, or shared rules. Shared: they were nearly the same, and there is one place to change.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New, `20261225mg44`.
- [BOT-DECIDED] The checks all at once? Options: one after another, all at once, or some together. Some together, `open_seats` and `take` in two parts each: the PC was busy with another lane.
- [BOT-DECIDED] More checks than the four? Options: all of `qa/`, or the four and a look at the round end. The four and the look: characters, chairs, cards and menus did not change in this merge.
- [BOT-DECIDED] Screenshots? Options: a new folder, or none. None, the task asks for it. `qa_shots_lane42/` came with the merge and stays.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The three rare faults in lane 40's notes ("YOUR TURN" on the stack sign, the layout after the phone is turned, storm text on bubbles in 2D) and "Take moves" were not seen here, but nothing was done about them.
- 2D, 568x320 with 7 to 9 opponents, round end: the scores scroll.
- The leftovers of lane 42 (3D with safe areas, 8 opponents or long names) and the other leftovers of lanes 30 to 42 still hold.

## Merging
- Lane 43 was still running when this one was cut. Expect conflicts in the version values, and in `pairSizes`, `pairUp` and the round-end css if it touches them.
- A new round-end shape: add it to `pairSizes`. A name that starts with `r` or `2` puts the winner's line at the foot, in the bridge and in the css.
- Take one new version value for all, keep `MODEL_V`, and run `take`, `open_seats`, `overlaps` and `dock`.
- Times: `dock` 6 minutes and `overlaps` 9 minutes as one list each, `open_seats` in 2 parts and `take` in 2 parts 1.5 minutes each.
