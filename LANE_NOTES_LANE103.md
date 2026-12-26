# Lane 103 notes: storm text off the bubbles (branch cc/hs-lane103-storm-overlap-1225)

Cut from lane 100 at 552ce4c80. Lanes 98 and 99 are not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- The storm text no longer lies on bubbles or names in the 2D view. The fault noted as "rare, cause unknown" since lane 40 came with every storm in some set-ups; the check just looked too late to see it.
- Where there is room around the text, the table shakes as before. Where it is tight, as on most low phones, the shake stops so that the bubbles can make way.
- The table view (3D), the emojis and the whole names of lane 100 are as they were.
- Version value `20261225so103` in all 13 places. `MODEL_V` stays `20261224t2`.

## The cause
1. On a crowded low phone the storm text finds no free place at half size or more. It is then put over bubbles, which are meant to make way (`putText`).
2. In 2D, bubbles look for no new place while the storm shakes the table (`layoutBubbles`). So the text lay on them for the whole shake, about 0.65 seconds.
3. `overlaps` looks once, 0.7 seconds after the storm starts. Only on a busy PC, when the shake ended late, did it still see the fault.

A second, smaller fault: the seats swing up to 9 px, but the text kept only 4 px away. Names and bubbles swung into it for single frames, also at 1366x768.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js`, `putText` | 2D, while the table shakes: the storm text first looks for a place with 12 px around it (`SWING`), at more than 80% of its size. Then as before |
| same, `calmStorm` (new) | 2D: if a name or bubble stands closer to the text than the swing reaches, the shake stops |
| same, `layoutPopups` | after that the bubbles are placed again at once, before the text is drawn |
| `heapstorm/index.html` | version value, in the bridge too |
| `tools/meshy_rig/qa/overlaps.cjs` | new case `storm-frames`: every drawn frame of the first 1.1 seconds, with bubbles open before the storm and opened 0.2 seconds after it. 28 cases per size instead of 26 |
| same, `shake-reveal` | asks for a shaking table only on screens over 600 px: on smaller ones the shake may have stopped already |
| `tools/meshy_rig/README.md` | the new case |

## Before and after
2D, every drawn frame of a storm (script not kept). Bubbles open before the storm:

| Set-up | Frames with the text on something, before | Now |
|---|---|---|
| 568x320 with 7 | 31 of 189, 40 of 199, on two bubbles | 0 |
| 568x320 with 9 | 30 of 189, 40 of 199, on two or three bubbles | 0 |
| 320x568 with 9 | 25 of 183, 40 of 199, on two bubbles, once also a name | 0 |
| 568x320 with 6 and 8, 844x390 with 4, 1366x768 with 6 | 0 to 5, single frames | 0 |

- Also 0 now with bubbles opened 0.2 and 0.7 seconds after the storm starts, and at 1920x1080 with 5, 390x844 with 4 and 568x320 with 3 (not measured before).
- The shake still ran its full time at 1920x1080, 1366x768 and 844x390 with the bubbles open before the storm or opened after the shake. At 568x320 with 6 to 9 and 320x568 with 9 it stops at once.
- `storm-frames` fails on the old code in all three set-ups tried (568x320 with 7 and 9, 320x568 with 9) and passes on the new code.
- The zoom of the text in its first quarter of a second is not counted: it is an effect that crosses everything for a moment, as before.

## Checks (headless Chromium, PC at up to 100% load with other lanes, all on the final code)
| Check | First run | Repeated |
|---|---|---|
| `overlaps` (16 sizes, 28 cases each) | passed | |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed | |
| `tv` (10 sizes) | passed | |
| `dock` (44 set-ups) | 40 passed, 4 did not | all 4 passed |
| `take` (26 set-ups) | 16 passed, 10 did not | all 10 passed |

What did not pass in the first run:

| Fault | Looked into |
|---|---|
| `take`, 10 set-ups, and `dock`, 568x320 with 3 (safe areas) and 6 (2D): timeout in the start menu, nothing was checked | too many checks at once. All passed with fewer side by side |
| `dock`, 568x320 with 5, 2D, phone turned: "layout does not come to rest 20/40" | passed 3 of 3. Lane 40 noted the same words at other sizes. Cause not looked for |
| `dock`, 568x320 with 9, `end`, 3D: "TOO EASY on bubble, 3 frames" with long names, swap choice and reveal | passed 3 of 3. This lane changes nothing in the table view. Cause not looked for |

No limit in a check was changed, apart from the size limit in `shake-reveal` above. Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at 552ce4c80 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] How to get the text off the bubbles during the shake? Options: a much smaller text, bubbles placed anew in every frame, a text that swings along, or no shake where it is tight. No shake there: smaller text cannot be read, and a text that swings would touch the hand, which stands still. Reveals and panels already stop the shake (`stopShake`).
- [BOT-DECIDED] Keep the shake elsewhere? Options: stop it for every storm, or keep it where there is room. Keep it: the text gets up to a fifth smaller for that, no more.
- [BOT-DECIDED] Where to test it? Options: a new script, a later look in `storm`, or a new case in `overlaps`. A new case that looks at every frame: one look is what hid the fault.
- [BOT-DECIDED] `shake-reveal` asked for a shaking table on all sizes. Options: drop that, or ask only where there is room for certain. Only over 600 px, so that a shake that is gone everywhere is still found.
- [BOT-DECIDED] Name tags under a panel in 3D with 9 opponents? Options: fix, or note. Note, as the task allows.
- [BOT-DECIDED] Which version value? Options: keep, or a new one. New: `20261225so103`, shipped files changed.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 568x320, 9 opponents, safe areas, 3D: after a reveal closes with the picker open, two name tags can lie under a panel. Lane 99 saw it in 5 of 6 runs. It did not show in the one run here. Cause not known, not fixed. To repeat: `ONLY=568x320x9x1x3D node dock.cjs <port>`.
- The two single `dock` faults in the table above.
- The other leftovers of lane 100 still hold.

## Merging
- With lanes 98, 99 and 101: the version value will clash in all 13 places. Take one new value for all and keep `MODEL_V`.
- Bridge: the changes are in `putText`, `layoutPopups` and the new `calmStorm`, not in `layoutBubbles` or `nameLabels`. Keep the early return for `.hs-storm-shake` in `layoutBubbles`.
- `overlaps.cjs`: a run has 28 cases per size now.
- Then run `dock`, `overlaps`, `open_seats`, `take` and `tv`. With more than about 6 pages at once on a busy PC the start menu runs into timeouts.
