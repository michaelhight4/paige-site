# Lane 87 notes: lane 83 merged into the lane 85 line (branch cc/hs-lane87-lane83-85-merge-1225)

Cut from lane 85 at 915d15584. Merged: cc/hs-lane83-swap-list-844-1225 at f2e49f511. Lane 81 is not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- Both fixes are in, with lanes 80, 82 and 84 below them:
  - Lane 83 (3D, 844x390, 9 opponents): the swap list shows all players without scrolling beside a reveal, long names whole.
  - Lane 85: the 3.5 seconds of kept words stand still while the page does.
- Two places needed more than both sides side by side, see the next table.
- Version value `20261225mg87` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
All in `heapstorm/3d/heapstorm-3d-bridge.js`.

| Where | What went wrong with both sides side by side | Now |
|---|---|---|
| `pairUp` | 568x320, 6 opponents, safe areas: lane 83's compact list (`tn`, `tm`) was tried before the reveal in one low row and the short tags of this line. A reveal of 25 cards got numbers of 8 px | On screens up to 350 px high the compact shapes come last, only when the list is still not whole. On higher screens as in lane 83 |
| `layoutBubbles` | 844x390, 9 opponents, safe areas, names of 24 letters: beside the swap list an emoji shrank to 15.4 px, because bubbles carry names in this line | An emoji that would be under 17 px beside a panel waits for its turn, like a GIF. If it is the only bubble it may still be small |

Plain conflicts, both sides kept: `solve` (`any` for `t`, `compact` for `tn` and `tm`), the comment on the shapes in `pairSizes`, the version values, and in `qa/dock.cjs` the head comment, the set-ups (34 of lane 85 and the 6 `swap` ones), the long names, and the start of the loop over the views. `heapstorm-3d.css` merged by itself. Each line that either lane had added was compared with the result: only the lines named here differ.

## Checks (headless Chromium, PC at 85 to 100% load, other lanes were testing too)
| Check | Result |
|---|---|
| `dock` (its 40 set-ups) | All layouts passed. Four set-ups did not pass whole in the last run, all about time: see below |
| `overlaps` (its 16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed |
| `take` (all 26 set-ups) | passed |
| `tv` (all 10 sizes) | passed |

No overlaps between emote bubbles, name tags, buttons and hand cards were found. The six `swap` set-ups at 844x390 passed.

The first run found the two faults in the table above. After they were mended, `overlaps` and the 21 `dock` set-ups that show the 3D view and panels ran again on the final code. The other 19 (2D view, or the words at the round end), `open_seats`, `take` and `tv` ran before that.

What did not pass in `dock`:

| Fault | Seen | Compared with lane 85's own code |
|---|---|---|
| Kept words "seen for" 2910 to 2997 ms, limit 3000 (568x320, 7 and 8 opponents, `end`; once 320x568 with 4) | in about half of the runs. Once also 1105 and 2848 ms | side by side, three set-ups each: here 1 missed (2997 ms), lane 85 2 (2984 and 2999 ms). Lane 85's notes have 3.2 to 3.4 seconds |
| 568x320, 3 opponents, safe areas, 2D: "next hand: seats did not go back" | once | 3 of 3 passed with both when repeated |
| 320x568, 4 opponents, 3D: words that waited did not come back after the page stood still | 2 of 15 runs, not in the last one | the same fault in 1 of 9 runs of lane 85 |

The limits in `dock` were not changed.

## Decisions
- [BOT-DECIDED] The branch was there already, at 915d15584 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] When does the swap list take lane 83's compact shapes on low phones? Options: first (lane 83), or after the low row and the short tags (lane 85's order). After: that way the list is whole too, and the card numbers stay larger.
- [BOT-DECIDED] The emoji of 15.4 px? Options: a lower limit in `dock`, a smaller name on it, or let it wait. Wait: bubbles take turns beside a panel in this line anyway, and GIFs already do the same.
- [BOT-DECIDED] What to repeat after these two changes? Options: all five checks, or those that show panels in the table view. The latter: `dock` with all its 3D set-ups, and `overlaps`. The changes cannot be reached in `open_seats` (2D), `take` (no panel) and `tv` (its own page).
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg87`.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Kept words can be seen for a little under 3 seconds on a busy PC, in lane 85 as well (see Checks). Run `dock` on a quiet PC before changing anything there.
- 320x568 with 4 opponents, 3D: now and then words that waited do not come back after the page stood still for 2.5 seconds. Lane 85 has it too; the cause was not looked for.
- `dock` at 568x320 with 9 opponents in the whole 3D view (not in its list): another lane has it, not looked at here.
- The other leftovers of lanes 83, 84 and 85 still hold. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Merging
- Lane 81: see the merging notes of lane 85 for `keepTime` and `keepWords`. In `pairUp` keep the order: `besideTags`, `underPanel`, `tagShort`, then `compact`. Keep `turn` in `layoutBubbles`.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
