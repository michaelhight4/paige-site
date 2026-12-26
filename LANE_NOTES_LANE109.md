# Lane 109 notes: whole names on GIFs beside a panel (branch cc/hs-lane109-gif-panel-names-1226)

Cut from lane 106 at 376d602eb. Lanes 104 and 105 are not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
Table view (3D) on low phones (up to 350 px high), the leftover of lane 106:
- Beside the swap choice, the round end, a reveal or the picker, a GIF carries the player's whole name, or it waits for its turn.
- Where only a cut name fits, the GIF first gets smaller, 25 px high at the least (the limit `dock` had already).
- Version value `20261226gp109` in all 13 places. `MODEL_V` stays `20261224t2`.
- Still open: with 8 or 9 opponents who all have names of 24 capitals, most GIFs do not show beside a reveal, and some not beside the picker. It was so before, see Leftovers.

## The cause
Whole names were asked for on every bubble but GIFs beside a panel. Those took the nearest place, with a cut name if need be, and no smaller size was tried.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js`, `layoutBubbles` | `whole` holds for GIFs beside a panel too; `cutName` (wait for a turn) too, but not in the two low rows (`rows.low`); new: a GIF whose name would be cut is tried smaller, down to `GIF_LOW` |
| `heapstorm/index.html` | version value, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | `gifsBeside` in `end` at 568x320: GIFs from every player beside each of the four panels, in capitals and with long names. In capitals beside a reveal or the picker only up to 7 opponents (see Leftovers) |

No limit in a check was changed.

## Before and after
568x320, a GIF from every player, 6 to 9 opponents, with and without safe areas (8 set-ups for each row, one run each, script not kept). Set-ups with a cut name:

| Names | Panel | Before | Now |
|---|---|---|---|
| 24 capitals | swap choice | 8 of 8 | 0 |
| 24 capitals | round end | 8 of 8 | 0 |
| 24 capitals | reveal | 4 of 8 | 0 |
| 24 capitals | picker | 8 of 8 | 0 |
| long, small letters | swap choice | 4 of 8 | 0 |
| long, small letters | round end | 2 of 8 | 0 |
| long, small letters | reveal | 1 of 8 | 0 |
| long, small letters | picker | 2 of 8 | 0 |
| all | all | 37 of 64 | 0 of 64 |

- No overlap with bubbles, name tags, panels, buttons or hand cards in any of these runs, before or now.
- In the "now" run, 7 opponents, long names, swap choice: one GIF was not seen for a full second, the last one opened after 6.1 s (limit 6). Repeated 12 times on the old and on the new code: 3.4 to 4.7 s before, 3.3 to 5.0 s now, all GIFs seen. Cut names in all 12 on the old code, in none on the new.
- One picture was looked at (7 opponents, capitals, swap choice), not kept.

## Checks (headless Chromium, final code, own port 5619, version value on the page checked first; processor busy with other lanes' work, up to 100%)
Each set-up ran in its own process, ten at a time.

| Check | First run | Repeated |
|---|---|---|
| `dock` (44 set-ups) | 43 passed | the other one passed 2 of 2 |
| `overlaps` (16 sizes) | passed | |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed | |
| `take` (26 set-ups) | passed | |
| `tv` (10 sizes) | 9 passed | the other one passed 3 of 3 |

The two that did not pass at first:
| Set-up | Fault | Looked into |
|---|---|---|
| `dock`, 568x320, 9 opponents, safe areas, `3D` | "picker after reveal: 2 name tags under a panel" | known from lane 99, not about bubbles. Old bridge: 2 of 2 passed too |
| `tv`, 844x390 with 4 players | "round end: newest card not in view" | the TV has no table view, which is all that changed. Old bridge: 3 of 3 passed too. Cause not found |

- The new `dock` cases passed at all eight set-ups; the last GIF opened after 4.9 s at most (limit 6).
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. The 3D scene (`heapstorm-3d.js`) and the models are not changed. Not tested: a real phone, Safari, online matches.

## Decisions
- [BOT-DECIDED] The branch was there already, at 376d602eb and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] GIFs beside a panel with a cut name? Options: leave them, smaller GIFs for all as with no panel, or whole like emojis there. Like emojis: whole, or wait for a turn.
- [BOT-DECIDED] Room only for a cut name at 90% size? Options: wait at once, or try smaller first. Smaller first: fewer GIFs wait, and one that stands alone has its whole name too.
- [BOT-DECIDED] GIFs that never show, 8 or 9 opponents in capitals beside a reveal or the picker: fix it here? Options: GIFs under 25 px, lay out the name tags anew, or note. Note: the old code has it too, and the cause is the place of the name tags.
- [BOT-DECIDED] Where to check it? Options: a new script, or `dock`. `dock`, next to the cases of lane 106, without the cases of the line above, which would always fail.
- [BOT-DECIDED] Which version value? Options: keep, or a new one. New: `20261226gp109`, shipped files changed.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 568x320, 8 or 9 opponents, all names of 24 capitals, a reveal or the picker open: the name tags stay under the panel, and one tag takes the free place left of the hand (seen on pictures with 8). Beside a reveal 0 or 1 GIF was seen for a full second, beside the picker without safe areas 3 to 7. The same before and now. `dock` does not look for it.
- Screens over 350 px high were not looked at.
- The other leftovers of lanes 99, 100, 101 and 106 still hold.

## Merging
- Bridge, `layoutBubbles`: keep `whole` without the exception for GIFs, `cutName` with `(kind === 'q' || !rows.low)`, and the line with `GIF_LOW` after the first search for a place.
- `dock.cjs`: `gifsBeside` is called twice in the block with names in capitals, before and after `set(null)`.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
