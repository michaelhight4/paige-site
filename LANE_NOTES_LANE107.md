# Lane 107 notes: lane 105 merged into the lane 104 line (branch cc/hs-lane107-lane104-105-merge-1226)

Cut from lane 104 at 43bf30954. Merged: cc/hs-lane105-lane101-103-merge-1225 at e6e57f81f (it holds lane 103). Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Lane 106 is another lane's and is not in.

## In short
- From lane 105 (2D): the storm text lies on no bubble or name while the table shakes. Where there is no room for the swing the shake stops and the bubbles make way at once (lane 103).
- From lane 104: `dock` counts words that a bot's own newer words replace, and waits up to 15 seconds for words to end (lanes 91, 93, 95, 98, 102).
- In both already: whole names on words and emojis in 3D on low phones (lane 101).
- Version value `20261226mg107` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge (1 place) and `index.html` (12), version value | the only conflict: one new value |
| Bridge: `putText`, `layoutPopups`, `calmStorm` | merged by itself, all from lane 105 |
| Bridge: `layoutBubbles` | the same in both lanes, the early return for `.hs-storm-shake` is there |
| `dock.cjs` | lane 104's; lane 105 had changed nothing there |
| `overlaps.cjs`, `README.md` | lane 105's; lane 104 had changed nothing there |

Compared by changed lines: in all five files the result differs from each lane by exactly the other lane's change (version value aside).

## Checks (headless Chromium, final code, every set-up as its own job, 8 at a time; processor at 94 to 100%, lanes 108 and 109 were working too)
| Check | First run |
|---|---|
| `dock` (44 set-ups) | 43 passed |
| `overlaps` (16 sizes, 28 cases each, with `storm-frames`) | all passed |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | all passed |
| `take` (26 set-ups) | all passed |
| `tv` (10 sizes) | all passed |

- Failed once: `dock`, 568x320, 8 opponents, safe areas, `end2D`: 2D to 3D GIFs together with emojis, "a bubble changes size 3 times" (limit 2). Repeated: 3 of 3 passed.
- Lane 104 had the same fault once in the same set-up, without lane 105's change; lanes 65, 69 and 91 name it too. So it is older than this merge. The cause is not known.
- The port was this lane's own (5617). The version value on the page and in the bridge was looked at before every job.
- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at 43bf30954 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261226mg107`.
- [BOT-DECIDED] How to run the checks? Options: one after the other, or side by side. Side by side, 8 jobs and not more: the processor was full, and `dock` has limits in seconds.
- [BOT-DECIDED] The set-up that failed? Options: change the limit or code, or repeat. Repeat, 3 times: the fault was known as rare and did not come back.
- [BOT-DECIDED] Should the checks look at the version themselves? Options: change them here, or do it in this lane's own runner. The runner, not kept: this lane is a merge only.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The `dock` fault above has now come up in the same set-up in two lanes. To repeat: `ONLY=568x320x8x1xend2D node dock.cjs <port>`.
- A check that stops when the page has another version value than the worktree would rule out tests of another lane's code.
- The other leftovers of lanes 103, 104 and 105 still hold.

## Merging
- With lane 106 or later: the version value will clash in all 13 places. Take one new value for all and keep `MODEL_V`.
- Bridge: keep `putText`, `layoutPopups`, `calmStorm` and the early return for `.hs-storm-shake` in `layoutBubbles`. In `layoutBubbles` also keep the conditions that `LANE_NOTES_LANE104.md` names.
- `dock.cjs`: keep both sides as `LANE_NOTES_LANE104.md` describes. `overlaps.cjs`: 28 cases per size.
- Then run `dock`, `overlaps`, `open_seats`, `take` and `tv`, on a port of the lane's own.
