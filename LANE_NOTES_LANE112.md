# Lane 112 notes: "a bubble changes size 3 times" (branch cc/hs-lane112-bubble-resize-1226)

Cut from lane 111 at 476e50f69. Closes its leftover "A bubble changes size 3 times". Nothing was pushed, no other worktree was changed.

## In short
- The check in `dock` was wrong, not the bubbles. It counted changes in 30 frames, however long those lasted, and took opening and closing for a change of size.
- `dock` now looks at how fast a bubble changes. The bridge, with lane 111's fix, is as it was, so the version value stays `20261226lb111`.

## The cause
- Beside an open panel bubbles take turns. Each stands for 1.15 s or more (`SHORT` in the bridge), then it closes, or finds more or less room as another one goes.
- 30 frames take 0.5 s on a usual page: no bubble changed more than twice there in the time lines. On a slowed page they took 2 to 9 s, which is several turns.
- In every time line with 3 changes beside the round end, the changes were 1.2 to 4 s apart and came with a change of turns. Example: closed at 0.9 s, open at 5.0 s, closed at 6.3 s.

## What changed
Only `tools/meshy_rig/qa/dock.cjs`, in `check` with `bub`. A bubble with the same text fails when it has
- 3 changes within 1 second, or
- more than 2 changes, plus one for each full second the 30 frames took.

A change is another size while it is open, or opening or closing. Closed is one state, whatever size the bubble has meanwhile. The message now gives the time and the kind of each change.

At the usual speed the limit is still 2, and a bubble that opens or closes at its usual size now counts too (before, it did not).

## Checks (headless Chromium, port 5412)
Short loop, only bubbles beside the round end, 568x320, page slowed down on purpose, old and new count on the same frames:
| | Old count | New check |
|---|---|---|
| No fault planted, page slowed 1 to 4 times | 3 looks with 3 changes (limit 2), in 3.5 to 6.5 s | none failed |
| Planted: the size changes in every frame, usual speed and slowed 3 times | over the limit | failed in both runs, as it should |
| Planted: a bubble opens and closes again and again, usual speed and slowed 3 times | often 0 to 2, not found | failed in both runs, as it should |

`dock`, every set-up as its own job, 12 at a time:
| Check | Result |
|---|---|
| All 44 set-ups | 43 passed, 1 failed (below) |
| `568x320x8x1xend`, 5 more times | 5 passed |
| "a bubble changes size" | not once in these 49 jobs |

- The failure: `568x320x7x0xend`, "3D words held back by emojis". Known from lanes 68 and 106. Whole set-up again: 1 of 4 failed with the new check, 0 of 4 with lane 111's. Only that part, 18 times each: 2 of 18 failed with either one. So it is older than this lane.
- Not run: `overlaps`, `open_seats`, `take`, `tv` (lane 111 ran them) and the other checks. No game file changed, and they do not use `dock.cjs`.
- Not tested: a real phone, Safari, online matches.

## Decisions
- [BOT-DECIDED] What is at fault, the bubbles or the check? Options: hold the size of a bubble for longer, or correct the check. The check: the changes are the turns doing their work, and fewer of them would leave bubbles small beside free room, or waiting for longer.
- [BOT-DECIDED] How to correct it? Options: a higher limit, look for half a second instead of 30 frames, leave out opening and closing, or measure how close together the changes are. The last one: a higher limit would let real flicker through, half a second holds too few frames on a slow page, and a bubble that opens and closes quickly is a fault too.
- [BOT-DECIDED] Which stretch of time? Options: a whole turn (1.15 s), or 1 s. 1 s: frames on a slow page come unevenly, and a turn may look a little shorter than it was.
- [BOT-DECIDED] A page with hardly 2 frames a second? Options: ignore it, or a limit on the sum too. The sum: otherwise a bubble that changes in every frame would pass there.
- [BOT-DECIDED] A new version value? Options: a new one, or lane 111's. Lane 111's: no file that the game loads has changed.
- [BOT-DECIDED] The failure "held back by emojis"? Options: fix it here, or measure it with both checks. Measured: it is another fault.
- [BOT-DECIDED] The measuring scripts? Options: add them to `qa`, or not keep them. Not kept, the disk is nearly full.
- [BOT-DECIDED] No co-author line in the commits. The task rules out any mention of tools.

## Leftovers
- "3D words held back by emojis", 568x320 with 7 opponents, `end`: about 1 in 9 runs. Cause not looked for. To repeat it quickly, stop after `waiting(v + ' words')`.
- "A bubble changes size 3 times" was also seen in `end2D`, "2D to 3D GIFs together with emojis" (lanes 104 and 107). It did not come up here. In the time lines GIFs grew in steps there (0.8, 0.9, full size) as others left, up to 2 changes in half a second. A third step within one second would still fail; the message now shows the steps.
- The other leftovers of lane 111 still hold.

## Merging
- `dock.cjs`: take the block that begins with "Restless" whole, in place of the old `look` and its loop. No version value to settle.
