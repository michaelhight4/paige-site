# Lane 32 notes: lane 31 merged into the lane 30 line (branch cc/hs-lane32-lane31-merge-1225)

Cut from lane 30 at b859aaca7, merged with cc/hs-lane31-plus10-sign-1225 at 18ee99f90 (merge commit 65eab26b5, one fix in the commit after it). Lanes 15, 25 and 29 are not in here; lane 33 merges lane 29. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- `take`, `overlaps`, `dock` and `open_seats` pass on the final code. Two set-ups failed once each while many checks ran at the same time, and passed when repeated: see "Failed once".
- The merge alone had a new fault that no check saw, only the screenshots: in 2D at 320x568 with 5 opponents the hint lay across both piles. Fixed, and `take` now looks for it.

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm/index.html`, `heapstorm/3d/heapstorm-3d-bridge.js` | version values only | new value |
| `tools/meshy_rig/README.md` | the long line with the list of checks | lane 30's line with lane 31's words on `open_seats` |
| `tools/meshy_rig/qa/take.cjs` | comment, list of set-ups, the line for the hint and the stack sign | lane 30's hint test and lane 31's test for seats on the sign; both lists (568x320 with 5 opponents and +10 is lane 31's) |

`seats/seats.js`, `seats/seats.css` and `open_seats.cjs` came from lane 31 without a conflict.

Version value: `20261225mg32` for all 13 places that had `mg30` or `mg31`. `MODEL_V` stays `20261224t2`.

## Fix after the merge
| Fault | Cause | Fix |
|---|---|---|
| 2D, 320x568 with 5 opponents and +10: the hint across the draw pile and the top card (5 of 5 runs; lanes 30 and 31 alone 0 of 5) | `layoutHint` did not count the piles as taken. Once the hint was there, the seats took its old place, so it could not come back | `layoutHint` keeps off the piles as well. The seats then leave the room below the table free, as in lane 30 (6 of 6 runs) |

`take.cjs`: the hint may not lie on the piles (fails on the merge commit, passes now), and 320x568 with 7 opponents and +10 is in the list.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `take`, whole list (20 set-ups, both views, with `320x568x7x10`) | passed |
| `take`, 18 more: 320x568 with 1, 3, 4, 6, 8; 360x640 with 1, 7; 375x667 with 5; 568x320 with 2, 7, 8, 9; 667x375 with 5, 9; 390x844, 844x390 and 1366x768 with 9; 1024x768 with 5 | passed |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed; 9 opponents failed once, then passed twice |
| `overlaps` (12 set-ups, both views, 18 cases each) | passed; 568x320 with 6 opponents failed once, then passed 8 times. Known note there: win text on a score row |
| `dock` (9 set-ups) | passed |

Run on the merge commit, before the hint fix (2D hint only), not repeated: `chairs`, and `hand` (14 sizes, without safe areas). Both passed.

### Failed once
- `open_seats`, 568x320 with 9 opponents: the seats took the smallest shape, and Catch! and Pick lay up to 7 px on names. Lane 30's code did the same in 1 of 6 turns of the phone with the processor slowed down 5 times. This branch and lane 31: 0 of 12 turns each, 6 of them slowed down. So it is an older fault of timing, rarer now but not gone.
- `overlaps`, 568x320 with 6 opponents, 3D: two emoji bubbles on a character. Once in 10 runs here, 0 of 7 in lane 30. The merge changes no 3D code except the version value. Cause not found.

Visual rules:
- Characters and chairs: `chairs`, the same proportions for all.
- Flicker: `hand` finds no two cards of your own hand in one plane. Other cards and meshes were not measured; the merge changes none of them.
- Overlaps: covered by the checks above, apart from the leftovers.
- Forced draw: large in 3D; on low screens on the draw pile, left of the middle. In 2D the button is bold but small (12 to 15 px); the large sign there is "+10!".

Not run: `reveal`, `effects`, `menus`, `tags`, `store`, `buttons`, `tv`, `game`, `contact`, `seats`, and `hand` with safe areas. Not tested: a real phone or TV, Safari, online matches.

## Decisions
- [BOT-DECIDED] Which version value? Options: `mg30`, `mg31`, or a new one. New, `20261225mg32`, for all files that had one of the two.
- [BOT-DECIDED] Two versions of the `take` test for the hint and the sign? Options: lane 30's, lane 31's, or both. Both: they look at different faults.
- [BOT-DECIDED] The hint on the piles? Options: leave it (only the screenshots showed it), change the seats, or keep the hint off the piles. Off the piles: one line, and it ends the circle between hint and seats.
- [BOT-DECIDED] `320x568x7x10` only by hand, or in the list of `take`? Options: by hand, or in the list. In the list: there are only a few px to spare there.
- [BOT-DECIDED] The two set-ups that failed once? Options: fix them here, or note them. Noted: the first is older than this merge, the second did not come back and has no known cause.
- [BOT-DECIDED] More checks than asked for? Options: only the four, or also `chairs` and `hand`. Also those: they cover proportions and flicker.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The two set-ups under "Failed once". For the seats, start at `SETTLE` in `seats/seats.js`: a guess, not proven, is that a size measured during a slow turn is kept.
- The "+10!" sign covers part of the draw pile and the top card, on low phones part of the number: the game's own place for it.
- 3D at 320x568 with safe areas and 9 opponents: "Take +10" on some characters (lane 30).
- The other leftovers of lanes 30 and 31 still hold.

## Merging
- Lane 33 (with lane 29) works on the bubbles in `heapstorm-3d-bridge.js`; this branch only changes one line of `layoutHint` there, and the version value. Take a new version value for all, and keep `MODEL_V`.
- Run `take`, `open_seats`, `overlaps` and `dock` afterwards, and look at the 2D pictures of `take` for 320x568.

Screenshots: `qa_shots_lane32/`.
