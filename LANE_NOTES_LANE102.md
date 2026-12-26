# Lane 102 notes: lane 99 merged into the lane 98 line (branch cc/hs-lane102-lane98-99-merge-1225)

Cut from lane 98 at 827460c34. Merged: cc/hs-lane99-lane96-97-merge-1225 at ec385fcc9 (it holds lane 97). Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Not in: lane 100 (another lane joins it into lane 99) and the fix for storm text on two bubbles (another lane's).

## In short
- From lane 98: `dock` counts words that a bot's own newer words replace, and waits up to 15 seconds for words to end (lanes 91, 93, 95).
- From lane 99: in 3D on phones up to 350 px high, words carry the player's whole name also when no panel is open, as after a reveal closes (lane 97), and `dock` checks the closing reveal (`closed`, `turns` with `kind` null).
- Version value `20261225mg102` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge and `index.html`, version value | clashed; one new value |
| Bridge, `layoutBubbles` | merged by itself: all of it is lane 99's, lane 98 had changed nothing there |
| `dock.cjs` | merged by itself, in different lines. From lane 98: `replaced`, `newer(seat)`, 15 seconds in `wordsEnd`, the rules in `again` and `end`. From lane 99: `turns` with `kind` null, `closed` with long names and with capitals |

Compared line by line: `dock.cjs` differs from lane 99 by exactly lane 98's change, and from lane 98 by exactly lane 99's. In the game's files only the version value differs from lane 99. `hsShown` is nowhere in the game or the checks.

## Checks (headless Chromium, final code, every set-up as its own job, ten at a time; processor at 100%, other lanes were working too)
| Check | First run |
|---|---|
| `dock` (44 set-ups) | 43 passed |
| `overlaps` (16 set-ups) | all passed |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | all passed |
| `take` (26 set-ups) | all passed |
| `tv` (10 sizes) | all passed |

Run again (all passed):
| Set-up | Why | Result |
|---|---|---|
| `dock`, 568x320, 7 opponents, safe areas, `end2D` | the one that failed: "a part of the middle of a GIF, free of the emoji for only 958 ms" (the limit is 1000) | 4 of 4 |
| `dock`, 568x320, 9 opponents, safe areas, `3D` | lane 99 saw two name tags under the picker in most runs | 3 of 3, and the first run |
| `dock`, 568x320, 7 opponents, safe areas, `end` | lane 99 saw "nothing to send an emoji after" once | 2 of 2, and the first run |
| `overlaps`, 568x320, 7 opponents | lane 98 saw storm text on two bubbles in 2 of 5 runs | 3 of 3, and the first run |

- The fault in `end2D` is in the 2D view, where this merge changes nothing: lane 99's change to the bridge is for the 3D view only. Most likely the busy processor; not proven.
- No words were replaced in these runs, so the rules for `replaced` were not put to use here. Lane 93 tried them on purpose.

- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. The 3D scene (`heapstorm-3d.js`) and the models are as in both lanes. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at 827460c34 and clean, with no commit of its own. Options: a new one, or use it. Used it.
- [BOT-DECIDED] How to join lane 99? Options: a git merge, or a copy of its change. A git merge: its history holds only lanes 97 and 99 on top of lane 96, so nothing else comes along.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg102`.
- [BOT-DECIDED] How to run the checks? Options: one after the other, or in parts side by side. In parts, ten set-ups at a time: every set-up still ran, sooner.
- [BOT-DECIDED] The 958 ms in `end2D`? Options: lower the limit, change the code, or repeat. Repeat: it did not come back in 4 runs.
- [BOT-DECIDED] The old faults that did not show up here: take them off the list? Options: call them solved, or leave them. Leave them: nothing was done about them and they come and go.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- `dock`, `end2D`, 568x320 with 7 opponents: the middle of a GIF free of the emoji for 958 instead of 1000 ms, 1 of 5 runs.
- Name tags under the picker after a reveal (lane 99), "nothing to send an emoji after" (lane 99) and "emoji not shown" when 2D changes to 3D (lane 98) did not show up here. Causes still not known.
- Storm text on two bubbles in 2D (lane 98): did not show up here; another lane is on it.
- The other leftovers of lanes 98 and 99 still hold. One of lane 98 is solved: "Captain Longname…" with no panel open.

## Merging
- With the lane that joins lane 100 into lane 99, and the one for storm text: the version value will clash in all 13 places. Take one new value for all and keep `MODEL_V`.
- In `dock.cjs` keep both sides of the table above.
- Bridge, `layoutBubbles`: keep `whole` without `panels.length > 0`, `cutName` with it, every condition in the `wait` line, `hsFirst` and `step`, and `keepTime` with `hsIs`.
- Then run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
