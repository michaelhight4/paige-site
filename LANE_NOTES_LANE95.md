# Lane 95 notes: lane 93 merged into the lane 92 line (branch cc/hs-lane95-lane92-93-merge-1225)

Cut from lane 92 at fb16af58a. Merged: cc/hs-lane93-lane89-91-merge-1225 at 5aa7a11a9 (it holds lane 91's change to `dock`). Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Lane 94 is being joined into lane 92 by another lane and is not in.

## In short
- `dock` has the 43 set-ups and `swapNames` of lane 92, and lane 93's counting of replaced words and its 15 seconds.
- In the game's files only the version value differs from lane 92: `20261225mg95` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
Only `tools/meshy_rig/qa/dock.cjs`. Git merged it without a clash, in different lines:

| From | What |
|---|---|
| lane 92 | the 43 set-ups, `swapNames`, `swap0` to `swap2`, the comment at the top |
| lane 93 | `replaced`, `newer(seat)`, 15 seconds in `wordsEnd`, the three rules in `waiting`, the one in `check` |

Compared line by line: the result differs from lane 92 by exactly lane 93's change to `dock.cjs`, and from lane 93 by exactly lane 92's. The bridge is lane 92's but for the version value, so all that had to stay is as it was: `keepTime` with `hsIs`, `hs3d-emote-in` in `keepWords`, `hsIs = ''` in `layoutPopups`, the fade line, the 4 px in `rest`, the 1 px in `stays`. `cards` is still in `dock.cjs`. `hsShown` is nowhere in the game or the checks.

## Checks (headless Chromium, final code, in 15 parts, five at a time; processor at 97 to 100%, other lanes were testing too)
| Check | First run | Run again |
|---|---|---|
| `dock` (43 set-ups) | 34 passed, 9 did not start | the 9 passed |
| `overlaps` (16 set-ups) | all passed | |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | all passed | |
| `take` (26 set-ups) | all passed | |
| `tv` (10 sizes) | all passed | |

- The 9 of `dock` stopped in the start menu (it did not open in time), before anything was measured: 1366x768 with 6 opponents, and at 568x320 `names` 9, `end2D` 7s, 8 and 8s, `end` 6s, 7 and 9, `3D` 9s (s: with safe areas).
- No check reported a fault in the layout, and no limit was changed.
- No words were replaced in these runs: `quiet` silences the bots. So the rules for `replaced` were not put to use here; lane 93 tried them on purpose, with the same lines.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. So the proportions of characters and chairs and z-fighting of the cards were not measured again; the merge changes neither. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at fb16af58a and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] How to join lane 93? Options: a git merge, or a copy of its change. A git merge: its only parent is lane 89, which lane 92 has too, so nothing else comes along and git knows it is in.
- [BOT-DECIDED] Which version value? Options: keep lane 92's, as no other line of the game changed, or a new one. New, as the task asks: `20261225mg95`.
- [BOT-DECIDED] How to run the checks? Options: one after the other, or in parts side by side. In parts: every set-up still ran, sooner.
- [BOT-DECIDED] The 9 set-ups that did not start? Options: count them as a fault of the PC, or run them again. Again, until each was measured.
- [BOT-DECIDED] Try `replaced` on purpose once more? Options: yes, or rely on lane 93. Rely on lane 93: its lines are unchanged.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- None new. Those of lanes 92 and 93 still hold; none of their faults came up here.

## Merging
- With the lane that joins lane 94 into lane 92: the version value will clash in all 13 places. Take one new value for all and keep `MODEL_V`.
- In `dock.cjs` keep both rows of the table above, and the list of things that had to stay.
- Lanes 91 and 93 are in. Do not merge lane 91's branch on top: `dock.cjs` would clash.
- Then run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
