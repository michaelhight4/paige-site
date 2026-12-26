# Lane 98 notes: lane 96 merged into the lane 95 line (branch cc/hs-lane98-lane95-96-merge-1225)

Cut from lane 95 at 06e3805ba. Merged: cc/hs-lane96-lane92-94-merge-1225 at 356229dc3 (it holds lane 94). Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Lane 97 is being joined into lane 96 by another lane and is not in.

## In short
- From lane 95: `dock` counts words that a bot's own newer words replace, and waits up to 15 seconds for words to end (lanes 91 and 93).
- From lane 96: in 3D on low phones, words beside a panel wait for a turn when their place is too small for the whole name (lane 94), and `dock` tests it with names in capitals.
- Version value `20261225mg98` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge and `index.html`, version value | clashed; one new value |
| Bridge, `layoutBubbles` | merged by itself: `cutName` and the `wait` line below it are lane 96's |
| `dock.cjs` | merged by itself, in different lines. From lane 95: `replaced`, `newer(seat)`, 15 seconds in `wordsEnd`, the rules in `waiting` and `check`. From lane 96: `tableNames`, the case with names in capitals, the 44 set-ups |

Compared line by line: `dock.cjs` differs from lane 96 by exactly lane 95's change, and from lane 95 by exactly lane 96's. In the game's files only the version value differs from lane 96. `keepTime` still reads `hsIs`; `hsShown` is nowhere in the game or the checks.

## Checks (headless Chromium, final code, in 16 parts, five at a time; processor at 99 to 100%, other lanes were testing too)
| Check | First run | Run again |
|---|---|---|
| `dock` (44 set-ups) | 43 passed | the other one passed 4 of 4 |
| `overlaps` (16 set-ups) | 15 passed | the other one passed 3 of 4, the same fault came back once |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | all passed | |
| `take` (26 set-ups) | 25 passed | all 11 set-ups at 320x568 passed, the failed one with them |
| `tv` (10 sizes) | all passed | |

What failed in the first run:
| Set-up | Fault |
|---|---|
| `dock`, 568x320, 6 opponents, safe areas, `end2D` | 2D to 3D GIFs together with emojis: "emoji not shown". Known from lanes 89 and 92, cause not known |
| `overlaps`, 568x320, 7 opponents, 2D | storm text on two bubbles. Known as rare since lane 40, cause not known. Not from this merge: `cutName`, the only new line in the game against lane 95, works only in 3D |
| `take`, 320x568 | timeout on "Resume bots game" while the match was opened again. Lanes 94 and 96 saw the same at 1366x768 |

- The case with names in capitals passed in all 8 set-ups that have it.
- No words were replaced in these runs: `quiet` silences the bots. So the rules for `replaced` were not put to use here; lane 93 tried them on purpose, with the same lines.
- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. The 3D scene (`heapstorm-3d.js`) and the models are as in both lanes. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at 06e3805ba and clean, with no commit of its own. Options: a new one, or use it. Used it.
- [BOT-DECIDED] How to join lane 96? Options: a git merge, or a copy of its change. A git merge: its history holds only lanes 94 and 96 on top of lane 92, so nothing else comes along and git knows it is in.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg98`.
- [BOT-DECIDED] How to run the checks? Options: one after the other, or in parts side by side. In parts: every set-up still ran, sooner.
- [BOT-DECIDED] The three faults of the first run? Options: change the code or a limit, or repeat them. Repeat: two did not come back; the storm text did once, and is left as the old fault it is.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Storm text on two bubbles in 2D (`overlaps`, 568x320 with 7 opponents): 2 of 5 runs here. Comes and goes since lane 40, cause still not known; worth a lane of its own.
- "Emoji not shown" after GIFs that waited, when the view changes from 2D to 3D (568x320, `end2D`): seen again, now with 6 opponents; lanes 89 and 92 saw it with 7 and 8. Cause still not known.
- `take`: "Resume bots game" now and then does not answer in time on a busy PC, while the match is opened again. Lanes 94 and 96 saw the same.
- 568x320, 3D, no panel open: "Captain Longname Thunder" can still show as "Captain Longname…" (from lane 96's notes, not looked at here).
- The other leftovers of lanes 95 and 96 still hold.

## Merging
- With the lane that joins lane 97 into lane 96: the version value will clash in all 13 places. Take one new value for all and keep `MODEL_V`.
- In `dock.cjs` keep both sides of the table above.
- In the bridge keep `cutName` and every condition in the `wait` line below it, and `keepTime` with `hsIs`; `hsShown` must not come back.
- Lanes 91, 93, 94, 95 and 96 are in. Do not merge lane 91's branch on top: `dock.cjs` would clash.
- Then run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
