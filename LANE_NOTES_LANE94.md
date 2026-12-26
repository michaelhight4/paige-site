# Lane 94 notes: no more "Captain…Th…" on a bubble (branch cc/hs-lane94-bubble-name-cut-1225)

Cut from lane 90 at 6da20bda6. Lanes 89 and 91 are not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- It was a real cut, not the timing of the check. It is fixed: beside a panel such words now wait for a turn, and then show the whole name.
- Version value `20261225bn94` in all 13 places. `MODEL_V` stays `20261224t2`.

## The cause
With words on every bubble and a reveal open, bubbles look for a place one after the other. One whose turn was over looked again while four others were in view. The only place left was 79 to 81 px wide and 21 px high. "Captain Longname Thunder" needs 83 x 21 px in the narrowest letter (66%, lane 80), or 73 x 27 px on two lines. So the last way in `nameLabels` was used, the cut one. That is the leftover lane 80 named ("a place narrower than about 83 px"). It depends on who found a place first, so it was rare.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js`, `layoutBubbles` | new `cutName`: words beside a panel in the table view, on a screen up to 350 px high or in the two low rows, wait when the name would be cut and another bubble is in view. Alone in view they are shown in any case |
| `heapstorm/index.html` | version value, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | `end` at 568x320 (6 to 9 opponents): new case with names of 24 capitals, a reveal and words on every bubble. 568x320 with 9 opponents, safe areas, `end` is back in the list (left out by lanes 88 and 90 for this fault). 44 set-ups now |

Kept: `titleCells`, `'c'` in `dropPair`, the order in `pairUp`, `turn` in `layoutBubbles`, the test for `hs3d-emote-in` in `keepWords`. No limit in a check was changed.

## Before and after
The fault is rare with the usual names, so names of 24 capitals were used too: they need more room and hit the same place much more often. Safe areas, 38 seconds of all players speaking at once, reveal opening and closing (script not kept). Frames with a cut name:

| | Before | Now |
|---|---|---|
| 6 opponents, reveal alone | 725 of 1734 | 1 of 1656 |
| 9 opponents, reveal alone | 693 of 965 | 2 of 890 |
| 9 opponents, swap choice and reveal | 103 of 1182 | 7 of 1242 |
| 6 opponents, swap choice and reveal | 0 | 0 |

- No overlap between bubbles, name tags, buttons, panels and hand cards in any of these runs, before or now.
- Capitals and a reveal alone, 88 rounds with 8 and 9 opponents on the new code: no cut, every bubble seen. The last bubble opens after 4.2 s at most (limit 7.5). Before, it was up to 4.0 s in 8 rounds each.
- The new `dock` case fails on the old code at all four set-ups tried, and passes now.

## Checks (headless Chromium, PC at up to 100% load)
| Check | First run | Repeated |
|---|---|---|
| `dock` (44 set-ups) | 40 passed, 4 did not | all 4 passed |
| `overlaps` (16 set-ups) | passed | |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed, 702 cases | |
| `take` (26 set-ups) | 24 passed, 2 did not | both passed |
| `tv` (10 sizes) | passed | |

What did not pass in the first run, no cut name and no overlap among it:

| Fault | Looked into |
|---|---|
| `dock`, 568x320 with 6 and 8, safe areas: last bubble with GIFs after 6.1 and 6.4 s (limit 6) | the new rule does not touch GIFs. The old code did it too, 6.1 s with 9 opponents |
| `dock`, 568x320 with 8, safe areas, swap choice, reveal and bubbles: last bubble after 8.7 s | the old code did it too in the repeat (8.9 s). 12 rounds each with 8 and 9 opponents, half old and half new: 5.4 s at most on the old code, 4.7 s on the new |
| same set-up: "emoji not shown" after words | not seen again, cause not looked for |
| `dock`, 568x320 with 9, GIFs: only 8 of 9 seen for a second | not seen again |
| `dock`, 568x320 with 9, safe areas, the new case: only 8 of 9 seen for a second | not seen again in the repeat, nor in 80 rounds with 9 opponents. As words now wait more often, the new rule can have a part in it |
| `take`, 1366x768 and 568x320 with 5: timeout while the match was opened again | passed |

Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. So chair proportions and z-fighting were not measured again; the 3D scene (`heapstorm-3d.js`) and the models are not changed. The callout for a forced draw is covered by `take`. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at 6da20bda6 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Real cut or wrong check? Options: allow more frames in `dock`, or fix the game. Fix: the measured place is too small for the whole name, and players see the cut name.
- [BOT-DECIDED] What to do in a place too small for the whole name? Options: cut it, a letter under 66% of its width, or wait. Wait: it is what a small emoji does there already (`turn`), and no bubble gets larger or moves onto something.
- [BOT-DECIDED] And if the name does not fit with the others gone either? Options: wait on, or show it cut. Show it cut: else the words would never be seen.
- [BOT-DECIDED] Where does it hold? Options: everywhere, or for words beside a panel where names have to be whole already (`whole`). The second: only there do bubbles take turns.
- [BOT-DECIDED] How to test a rare fault? Options: repeat the old case many times, or names that need more room. Names in capitals, 24 letters, which the game allows.
- [BOT-DECIDED] 568x320 with 9 opponents, safe areas, `end`: add it to the list? Options: add it, or leave it out. Added: the fault it was left out for is fixed.
- [BOT-DECIDED] Cut names without a panel (see below): fix them too? Options: fix, or note. Note: another state without turns, not part of this task.
- [BOT-DECIDED] Which version value? Options: keep, or a new one. New: `20261225bn94`, shipped files changed.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 568x320, 3D, no panel open (for example just after a reveal closes): "Captain Longname Thunder" above "TOO EASY" can show as "Captain Longname…". The forms for whole names are only used beside a panel. Older than this lane, `dock` does not look for it.
- A cut name can still flash for a frame or a few in the hard test above. `dock` allows two frames.
- Turn times at 568x320 with 6 to 9 opponents are near or over the limit now and then, on the old code too (table above).
- On the old code, once: "page stood still words missed" with 9 opponents. Not seen on the new code, not looked into.
- The other leftovers of lanes 88 and 90 still hold.

## Merging
- The game change is `cutName` and the line below it in `layoutBubbles`. If another lane changes the `wait` line there, keep both conditions.
- `dock.cjs`: `window.QA.tableNames` replaces the long names at the table while it is set.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
