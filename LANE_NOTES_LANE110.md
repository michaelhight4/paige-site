# Lane 110 notes: lane 108 merged into the lane 107 line (branch cc/hs-lane110-lane107-108-merge-1226)

Cut from lane 107 at 64163cd59. Merged: cc/hs-lane108-lane105-106-merge-1226 at 883cd6b57 (it holds lane 106). Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Lane 109 is not in, as asked: it can join after this.

## In short
- From lane 108 (3D, low phones): whole names on GIFs with no panel open, and on emojis beside the swap choice or the round end (lane 106).
- From lane 107: `dock` counts words that a bot's own newer words replace, and waits up to 15 seconds for words to end (lanes 91, 93, 95, 98, 102, 104).
- In both already: the storm text lies on no bubble or name while the table shakes (2D, lanes 103 and 105).
- Version value `20261226mg110` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge (1 place) and `index.html` (12), version value | the only conflict: one new value |
| Bridge: `nameLabels`, `GIF_STEPS`, `GIF_SCALES`, `gifStep`, `layoutBubbles`; `heapstorm-3d.css` | merged by itself, all from lane 108 |
| `dock.cjs` | merged by itself. From lane 107: `replaced`, `newer(seat)`, 15 seconds in `wordsEnd`, the rules in `again` and `end`. From lane 108: `turns(name, kind, few, limit, all)` and the six new cases with names on GIFs and emojis |
| `overlaps.cjs`, `README.md` | the same in both lanes |

Compared by changed lines: in all six files the result differs from each lane by exactly the other lane's change (version value aside). So the shipped files are lane 108's, and only `dock.cjs` is new as a mix.

## Checks (headless Chromium, merged code, every set-up as its own job, 12 at a time; processor at about 94% near the start, nearly all from these checks)
| Check | First run |
|---|---|
| `dock` (44 set-ups) | 43 passed |
| `overlaps` (16 sizes, 28 cases each) | all passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | all passed |
| `take` (26 set-ups) | all passed |
| `tv` (10 sizes) | all passed |

Failed once: `568x320x8x1xend`, "3D long names swap, reveal and words: the last bubble opens after 8.6 s" (limit 7.5). Lane 108 changes which bubbles wait, so the set-up was run again on both codes, 6 times each, with the merged `dock.cjs`:

| | Merged code | Lane 107's shipped files |
|---|---|---|
| Last bubble in that case | 3.8 to 3.9 s | 3.8 to 4.1 s |
| Late bubble in any case of the set-up | 0 of 6 | 1 of 6: "end, reveal and words", 8.7 s |
| Lane 106's new cases | 6 of 6 passed | 0 of 6 passed, as they should: cut and missing names |

- The same kind of fault comes up without lane 108's change too, so it is not new here. Its cause is not known, and 6 runs do not show whether it is now more or less frequent.
- The faults that lanes 107 and 108 saw once (`568x320x8x1xend2D`, `568x320x9x1x3D`) did not come up.
- The port was this lane's own (5610; 5611 for lane 107's files). The version value on the page and in the bridge was looked at before every job of the full run, and on both ports before the repeats.
- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at 64163cd59 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261226mg110`.
- [BOT-DECIDED] How to run the checks? Options: one after the other, or side by side. Side by side, 12 jobs and not more: `dock` has limits in seconds, and lane 104 had run 12.
- [BOT-DECIDED] The set-up that failed? Options: change the limit or code, repeat it, or repeat it on the old code too. The last one, 6 times each, see above.
- [BOT-DECIDED] How to get lane 107's code for that? Options: another worktree, or a server that puts its three shipped files over this one. The server, not kept: the disk is nearly full.
- [BOT-DECIDED] Where to keep the runner for the checks? Options: add it to `qa`, or not keep it. Not kept: this lane is a merge only.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The late last bubble at 568x320 with 8 opponents, safe areas, long names and words beside a panel with a reveal. To repeat: `ONLY=568x320x8x1xend node dock.cjs <port>`; it may take many runs.
- A check that stops when the page has another version value than the worktree would rule out tests of another lane's code.
- The other leftovers of lanes 106, 107 and 108 still hold.

## Merging
- With lane 109 or later: if it has a version value of its own, that will clash in all 13 places. Take one new value for all and keep `MODEL_V`.
- Bridge: keep `putText`, `layoutPopups`, `calmStorm`, the early return for `.hs-storm-shake`, and the points for `layoutBubbles` in `LANE_NOTES_LANE106.md`.
- `dock.cjs`: keep both sides of the table above.
- Then run `dock`, `overlaps`, `open_seats`, `take` and `tv`, on a port of the lane's own.
