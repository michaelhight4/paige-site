# Lane 108 notes: lane 106 merged into the lane 105 line (branch cc/hs-lane108-lane105-106-merge-1226)

Cut from lane 105 at e6e57f81f. Merged: cc/hs-lane106-gif-cut-names-1225 at 376d602eb. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Lane 104 is another lane's and is not in.

## In short
- From lane 106 (3D, low phones): whole names on GIFs with no panel open, and on emojis beside the swap choice or the round end.
- From lane 105, unchanged: the storm text lies on no bubble or name while the table shakes (2D).
- Version value `20261226mg108` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge and `index.html`, version value | the only conflict: one new value |
| Bridge: `layoutBubbles` | merged by itself: lane 106's `whole`, `cutName` and `gifStep`, and the early return for `.hs-storm-shake` |
| Bridge: `putText`, `layoutPopups`, `calmStorm` | lane 105's |
| `heapstorm-3d.css`, `dock.cjs` | lane 106's: `turns(name, kind, few, limit, all)`, the new cases after lane 100's |

Compared by script: apart from the version value, the difference to lane 105 in `heapstorm` and `tools` is exactly lane 106's change, and the difference to lane 106 is exactly lane 105's.

`calmStorm` places the bubbles a second time in one frame. That does not touch the GIF steps: it runs in 2D only, the steps count up in 3D only.

## Checks (headless Chromium, merged code, processor at 90 to 100%, mostly from other lanes)
| Check | First run | Repeated |
|---|---|---|
| `dock` (44 set-ups) | 43 passed, 1 did not | passed 3 of 3 |
| `overlaps` (16 sizes, 28 cases each) | passed | |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed | |
| `take` (26 set-ups) | passed | |
| `tv` (10 sizes) | passed | |

The one that did not pass: `568x320x9x1x3D`, "3D GIFs with many emojis missed", a waiting GIF was seen for 711 ms (1 second is asked for). Because lane 106 changes GIFs, it was repeated on both codes: 3 of 3 passed here and 3 of 3 on lane 105's code. Lane 55 noted the same kind of fault. The cause was not found, and three passes do not rule out that lane 106 makes it more likely.

- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at e6e57f81f and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261226mg108`.
- [BOT-DECIDED] Which port? Options: the default 5315, or an own one. Own: 5608 (5609 for lane 105's code). The version value was read from the page first.
- [BOT-DECIDED] How to run the checks? Options: script after script, or every set-up as its own process. The second, five at a time. Ten were started and stopped at once, two other lanes were using the processor; nothing from that start counts.
- [BOT-DECIDED] The single `dock` fault? Options: note it, repeat it, or repeat it on the old code too. The last one, see above.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The single `dock` fault. To repeat: `ONLY=568x320x9x1x3D node dock.cjs <port>`.
- The other leftovers of lanes 105 and 106 still hold.

## Merging
- With the line of lane 104: the version value will clash in all 13 places. Take one new value for all and keep `MODEL_V`.
- Bridge: keep `putText`, `layoutPopups` and `calmStorm`, the early return for `.hs-storm-shake`, and lane 106's points for `layoutBubbles` (LANE_NOTES_LANE106.md).
- Then run `dock`, `overlaps`, `open_seats`, `take` and `tv` on an own port, and look at the version value on the page first.
