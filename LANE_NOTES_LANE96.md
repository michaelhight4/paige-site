# Lane 96 notes: lane 94 merged into the lane 92 line (branch cc/hs-lane96-lane92-94-merge-1225)

Cut from lane 92 at fb16af58a. Merged: cc/hs-lane94-bubble-name-cut-1225 at 4c523723e. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Lane 93 is another lane's and is not in.

## In short
- From lane 94 (3D, low phones): words beside a panel wait for a turn when their place is too small for the player's whole name, so no bubble stays at "Captain…Th…".
- From lane 92, unchanged: the swap list with all players beside a reveal, and lane 89's clock of kept words.
- Version value `20261225mg96` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge, `layoutBubbles` | merged by itself: `cutName` and the line below it are lane 94's, the older conditions for `wait` are all kept. Lane 92 had not touched that line |
| Bridge and `index.html`, version value | one new value |
| `dock.cjs`, words and GIFs in turns | lane 89's form: `turns(name, kind, few, limit)` sends the bubbles itself, once the ones before are gone |
| `dock.cjs`, lane 94's new case with names in capitals | kept, but in that form: `turns(m, 'words', 2, 7.5)` |
| `dock.cjs`, set-ups | lane 94's 44: lane 92's 43 and 568x320 with 9 opponents, safe areas, `end` |

The lines each lane had added were compared with the result: in the bridge and `dock.cjs` only the version value and that one line of the new case differ.

## Checks (headless Chromium, final code; two other lanes were testing at the same time, processor at 93 to 100%)
| Check | First run | Run again |
|---|---|---|
| `dock` (its 44 set-ups) | 43 passed | the other one passed 3 of 3 |
| `overlaps` (its 16 set-ups) | passed | |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed | |
| `take` (its 26 set-ups) | 25 passed | the whole list twice, 26 of 26 both times |
| `tv` (its 10 sizes) | passed | |

What failed in the first run, each once:
| Set-up | Fault |
|---|---|
| `dock`, 568x320, 6 opponents, safe areas, `end` | long names, swap choice, reveal and GIFs: the last bubble opens after 6.0 s, just over the limit of 6. Lane 94 saw 6.1 s there. `cutName` does not touch GIFs |
| `take`, 1366x768 | timeout on "Resume bots game" while the match was opened again. Lane 94 saw the same |

- No cut name in any run. The new case with names in capitals passed in all 8 set-ups, its last bubble opened after 3.9 s at most (limit 7.5).
- 568x320 with 9 opponents, safe areas, `end`, which lane 92 did not have in the list, passed in the first run.
- No overlap between bubbles, name tags, buttons, panels and hand cards was reported.
- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. The 3D scene (`heapstorm-3d.js`) and the models are lane 92's. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at fb16af58a and clean, with no commit of its own. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Lane 94's new case calls `turns` in the older way. Options: bring the older `turns` back, or adapt the call. Adapted: lane 89's way starts from no bubble at all, and its limits are the same.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg96`.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.
- [BOT-DECIDED] The two faults seen once? Options: change the code or a limit, or repeat them. Repeat: neither came back.

## Leftovers
- 568x320, 3D, no panel open: "Captain Longname Thunder" can still show as "Captain Longname…". Another lane is on it.
- GIFs in turns at 568x320 are now and then right at the limit of 6 s on a busy PC.
- "Emoji not shown" after GIFs that waited, when the view changes from 2D to 3D (lanes 89 and 92): not seen here, cause still not known.
- Lane 93 (with lane 91) is not in.
- The other leftovers of lanes 92 and 94 still hold.

## Merging
- Lane 93 is being merged into lane 92 by another lane. Lane 93 changes `dock.cjs` only (how words are counted and waited for): keep that together with `tableNames`, the case with names in capitals and the 44 set-ups from here.
- The fix for cut names without a panel is likely to touch `layoutBubbles` too: keep `cutName` and every condition in the `wait` line below it.
- What lane 92's notes say must stay (`hsIs`, `keepTime`, `keepWords`, `titleCells`) still holds.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
