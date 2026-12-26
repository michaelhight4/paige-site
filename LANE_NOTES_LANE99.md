# Lane 99 notes: lane 97 merged into the lane 96 line (branch cc/hs-lane99-lane96-97-merge-1225)

Cut from lane 96 at 356229dc3. Merged: cc/hs-lane97-longname-no-panel-1225 at d35f35baa. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Lane 95 is another lane's and is not in.

## In short
- From lane 97 (3D, phones up to 350 px high): words carry the player's whole name also when no panel is open, as after a reveal closes.
- From lane 96, unchanged: `cutName` and every condition in the `wait` line below it, the swap list, the clock of kept words.
- Version value `20261225mg99` in all 13 places. `MODEL_V` stays `20261224t2`.
- One fault that is not from this merge comes up often in `dock`, see Leftovers.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge, `layoutBubbles` | merged by itself: all lines of lane 97 are in. `whole` is without `panels.length > 0`, `cutName` has its own |
| Bridge and `index.html`, version value | one new value |
| `dock.cjs`, `turns` | lane 96's form, which first takes all bubbles away and sends new ones. New: with `kind` null the bubbles that are there go on |
| `dock.cjs`, lane 97's `closed` | kept, calls `turns(m + ', reveal closed', null)`. No `Q('reveal', 0)` after it in the case with names in capitals |

## Checks (headless Chromium, final code, processor at 97 to 100% with other lanes' work)
The lists were run in parts, two at a time. All set-ups of each list were run.

| Check | First run | Run again |
|---|---|---|
| `dock` (44 set-ups) | 40 passed | see below |
| `overlaps` (16 sizes) | passed | |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed | |
| `take` (26 set-ups) | 25 passed | the other one passed 3 of 3 |
| `tv` (10 sizes) | passed | |

What did not pass:
| Set-up | Fault | Looked into |
|---|---|---|
| `dock`, 568x320, 9 opponents, safe areas, `3D` | "picker after reveal: 2 name tags under a panel" | not from this merge: here 5 of 6 runs, with lane 96's bridge 3 of 3. See Leftovers |
| `dock`, 568x320, 7 opponents, safe areas, `end` | "3D words: nothing to send an emoji after" | 1 of 7 runs here, 0 of 5 with lane 96's bridge: too few to tell them apart. See Leftovers |
| `dock`, 568x320 with 3 and 844x390 with 9 opponents, safe areas | timeout before the match had started, nothing was checked | both passed when repeated |
| `take`, 320x568x5x10 | timeout on "Resume bots game" | lanes 94 and 96 saw the same at 1366x768 |

- The adapted `closed` finds the fault it is for: with lane 96's bridge it failed in all 6 runs (7 opponents 5 times, 9 opponents once) with cut names for about 120 frames. With the merged bridge there was no cut name in any run.
- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. The 3D scene (`heapstorm-3d.js`) and the models are lane 96's. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at 356229dc3 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] `turns` clears all bubbles first, but `closed` has to look at those that are open when the reveal closes. Options: send new ones after it has closed, bring the older `turns` back, or let `turns` leave them. Leave them (`kind` null): new bubbles would not test the change from panel to no panel.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg99`.
- [BOT-DECIDED] How to run the checks on a busy PC? Options: all at once, one after the other, or in parts, two at a time. Two at a time: `dock` has limits in seconds.
- [BOT-DECIDED] Name tags under the picker: fix it here? Options: fix, or note. Note: lane 96 has it too, and it is not part of this merge.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 568x320, 9 opponents, safe areas, 3D: after a reveal closes with the picker open, two name tags can lie under a panel. It passed when lane 96 was tested and now fails in most runs with the same bridge; why is not known. To repeat: `ONLY=568x320x9x1x3D node dock.cjs <port>`.
- "Nothing to send an emoji after": no kept words were left when the test wanted to send its emoji. Possibly they had their turn beside the panels and were read before those closed (`dock` allows for that only at 320 px width). Not proven.
- The other leftovers of lanes 96 and 97 still hold.

## Merging
- Another lane is joining lane 95 and lane 96. When that meets this branch: `dock.cjs` needs `turns` with `kind` null, and `closed` in both cases (long names, capitals).
- Bridge, `layoutBubbles`: keep `whole` without `panels.length > 0`, `cutName` with it, every condition in the `wait` line, and `hsFirst` and `step`.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
