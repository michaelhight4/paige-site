# Lane 33 notes: lane 29 merged into the lane 30 line (branch cc/hs-lane33-lane29-merge-1225)

Cut from lane 30 at b859aaca7, merged with cc/hs-lane29-bubble-replace-1225 at 1f91ea935 (merge commit dd49c5976, fixes in the commit after it). Lane 29 was cut from lane 25, so **lane 25 is in here too**. Lanes 16 to 30 are now in one branch. Lanes 15, 31 and 32 are not. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- `overlaps`, `dock` and `open_seats` pass on the final code, `overlaps` with the case where the words in open bubbles are replaced by longer ones.
- `take` passes in all set-ups, apart from one failure that came once and not again in 12 repeats. Lane 30 has it too, see Leftovers.
- The merge brought up three more faults with bubbles. They are fixed, see below.

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js`, `layoutBubbles` | lane 30's texts and `people` loop against lane 25's piles and lane 29's whole boxes in `key` | all of them. With no free place the characters give way first, then the piles, the texts never |
| the same file, `layoutEffects` | knock-out text | lane 30's lines (`steps`, `alone`) |
| the same file, `layoutPopups` | `openSeats` against `stopShake` | both |
| the same file and `index.html` | version values | one new value |
| `tools/meshy_rig/qa/overlaps.cjs` | both sides added cases | all cases, 22 per size: `skip`, `replace`, `shake-reveal` (2D) and `piles` (3D) with the older ones. Sizes of both sides, 14 in all. Lane 25's exception for the knock-out text at 568x320 with 9 opponents is out: it fits now |
| `tools/meshy_rig/README.md` | the long line with the list of checks | lane 30's line with lane 29's additions |

No conflict, but broken without a change: lane 25 asked the view for `pileBox()`, which lane 23 had replaced by `pileBoxes()`. The bubbles would have ignored the piles without any error. `pilesOf()` now uses `pileBoxes()`, with the colour dot, and `layoutTake` uses it as well.

Version value: `20261225mg33` in all 13 places that had `mg30` or `br29`. `MODEL_V` stays `20261224t2`.

## Fixes after the merge
| Fault | Cause | Fix |
|---|---|---|
| 3D at 568x320: your own bubble on the character beside your hand, all the time | Lane 27 moved only the bubbles of the others. Lane 30 has the fault too; `replace` is the first case that shows your own bubble | `layoutBubbles`: the same rule for all bubbles (in the merge commit) |
| 3D at 568x320, once: a bubble on a character | Characters sway, but a bubble did not look for a new place when one moved under it | `layoutBubbles`: it does now (`hsOnCrew`) |
| 2D, forced draw: bubbles on "Take +N" at 568x320 (3, 5 and 6 opponents) and 360x640 (9 opponents) | The button did not count as taken in the 2D view | `layoutFlatTake`: it counts like any button, and open bubbles move when it appears |

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `take` (18 set-ups and 320x568x7x10, both views) | 18 passed at once. 320x568 with 2 opponents failed once ("YOUR TURN on the stack sign"), then passed 12 of 12 |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed, 702 cases |
| `overlaps` (14 set-ups, both views, 22 cases each) | passed. Notes, 2D at 568x320: win text on a score row with 6 opponents (known), and some late bubbles wait for the win text with 5, 6 and 9 |
| `dock` (9 set-ups) | passed |
| `hand` (14 sizes, without safe areas), `effects` (5 sizes), `chairs` | passed |

Longer words in open bubbles:
- `overlaps`, case `replace`: passed in all 14 set-ups. For comparison, lane 30 at 844x390 with 9 opponents: 24 of 153 frames with a fault (on a character, the top bar or a name).
- `take` has a new step for it, in both views: while words change for 2 seconds, no bubble may be on the button, a name or another bubble.

Visual rules:
- Characters and chairs: `chairs`, the same proportions for all.
- Flicker: not measured separately. The merge changes no card, mesh or camera.
- Overlaps: covered by the checks above, apart from the leftovers.
- Forced draw: "Take +N" is large in 3D. In 2D it keeps the game's own print, as in lane 30; the large sign there is "+10!".

Not run: `reveal`, `menus`, `tags`, `store`, `buttons`, `tv`, `game`, `contact`, `seats`, and `hand` with safe areas. Not tested: a real phone or TV, Safari, online matches, GIFs as replacement.

## Decisions
- [BOT-DECIDED] Lane 29 contains lane 25, which the task does not name. Options: take only lane 29's commit, or both. Both: lane 29 builds on it, and the task names the commit to merge.
- [BOT-DECIDED] Which version value? Options: `mg30`, `br29`, or a new one. New, `20261225mg33`, for all files that had one of the two.
- [BOT-DECIDED] What gives way first when a bubble finds no free place? Options: the piles or the characters. The characters, as lane 27 advised: the piles matter more for play.
- [BOT-DECIDED] Two ways to keep bubbles off the piles (lane 23 during a forced draw, lane 25 always)? Options: keep one, or both with the same box. Both, with one function for the box: during a forced draw the piles have to stay free without exception, and names keep off them too.
- [BOT-DECIDED] Your own bubble on a character? Options: leave it, make it smaller, or move it. Moved, to the nearest free place.
- [BOT-DECIDED] A character that sways under a bubble? Options: a wider gap, or a new place when it happens. A new place: on low screens there is no room for wider gaps.
- [BOT-DECIDED] Bubbles on the 2D "Take +N"? Options: note it, or fix it. Fixed: a forced draw has to be clean, and the table view already did it this way.
- [BOT-DECIDED] Where does the test for new words during a forced draw go? Options: a new file, `overlaps.cjs` or `take.cjs`. `take.cjs`: it already sets up the forced draw.
- [BOT-DECIDED] The single failure "YOUR TURN on the stack sign"? Options: fix it here, or note it. Noted: lane 30 has it too (1 of 12), and the cause is not clear.
- [BOT-DECIDED] More checks than asked for? Options: only the four, or also `chairs`, `hand` and `effects`. Also those: `hand.cjs` came with the merge, and the other two cover proportions and texts.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 2D at 320x568 with 2 opponents and a forced draw: "YOUR TURN" can lie on "+10!" for a moment. Seen once here and in 1 of 12 runs of lane 30, on a very busy computer. It may only be a late frame; not looked into.
- The other leftovers of lane 30 still hold, among them "Take +10" on characters in 3D at 320x568 with safe areas and 9 opponents.

## Merging
- Lane 32 merges lane 31 into the lane 30 line and was not tried here. Expect conflicts in the version values, and perhaps in the README and the checks.
- In `layoutBubbles` keep the loop with `people` and `heap`. In `layoutFlatTake` keep both `room.controls.push(...)`.
- Take one new version value for all, and keep `MODEL_V`. Then run `take`, `open_seats`, `overlaps` and `dock`.
- `dock` takes about 5 minutes in one go. `ONLY=320x568,...` (`dock`, `hand`), `NS=9,8,...` (`open_seats`) and the size list (`take`, `overlaps`) split the checks into parts that can run side by side.

Screenshots: `qa_shots_lane33/` (bots and cards are random, so they differ).
