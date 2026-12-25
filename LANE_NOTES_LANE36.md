# Lane 36 notes: lane 32 merged into the lane 33 line (branch cc/hs-lane36-lane33-32-merge-1225)

Cut from lane 33 at 382c9b607, merged with cc/hs-lane32-lane31-merge-1225 at bb58c8038 (merge commit d9dacc98b; the commit after it only adds notes and screenshots). Lanes 16 to 33 are now in one branch. Lanes 15, 34 and 35 are not. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- `take`, `open_seats`, `overlaps` and `dock` passed, all on the first run. No fix was needed after the merge.
- Lane 33's bubble fixes and lane 32's hint fix are both in, unchanged.
- One older fault that no check looks for: in 3D at 320x568 with 7 or 9 opponents a name tag lies under "2D View". Lane 34 is working on it, see Leftovers.

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm/index.html`, `heapstorm/3d/heapstorm-3d-bridge.js` | version values only | one new value |
| `tools/meshy_rig/README.md` | the long line with the list of checks | lane 33's line with lane 32's words on `open_seats` |

Without a conflict: `layoutHint` (lane 32: off the piles), `seats/seats.js`, `seats/seats.css`, `open_seats.cjs` and `take.cjs` (lane 32's hint and seat tests, 320x568 with 7 opponents, and lane 33's step with new words in open bubbles). `layoutBubbles` still has the loop with `people` and `heap`, `layoutFlatTake` both `room.controls.push(...)`.

Version value: `20261225mg36` in all 13 places that had `mg33` or `mg32`. `MODEL_V` stays `20261224t2`.

## Checks (headless Chromium, final code, on a busy computer)
| Check | Result |
|---|---|
| `take` (20 set-ups, both views) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed |
| `overlaps` (14 set-ups, both views, 22 cases each) | passed. Known notes, 2D at 568x320: win text on a score row with 6 opponents; some late bubbles wait for the win text with 5, 6 and 9 |
| `dock` (9 set-ups) | passed |
| `chairs` (77 characters on 9 chairs), `effects` (default sizes) | passed |
| `hand` (14 sizes, without safe areas) | passed |

Set-ups that failed once in lanes 32 or 33, repeated here:
| Set-up | Runs passed |
|---|---|
| `take` 320x568 with 2 opponents and +10 ("YOUR TURN" on "+10!") | 7 of 7 |
| `take` 320x568 with 9 opponents and +10 | 7 of 7. Lane 33's code failed 1 of 1: a name on "+10!", which lane 32 brings the fix for |
| `overlaps` 568x320 with 6 opponents | 4 of 4 |
| `open_seats` with 9 opponents, 13 sizes | 2 of 2 |

These faults were rare, so passing does not prove that they are gone.

Visual rules:
- Characters and chairs: `chairs`, the same proportions for all.
- Flicker: `hand` finds no two cards of your own hand in one plane. Other cards and meshes were not measured; the merge changes no card, mesh or camera.
- Overlaps: covered by the checks above, apart from the leftovers. All 60 pictures of `take` were looked at on contact sheets.
- Forced draw: "Take +N" is large in 3D; on low screens it is on the draw pile, left of the middle. In 2D the button is bold but small; the large sign there is "+10!".

Not run: `reveal`, `menus`, `tags`, `store`, `buttons`, `tv`, `game`, `contact`, `seats`, and `hand` with safe areas. Not tested: a real phone or TV, Safari, online matches.

## Decisions
- [BOT-DECIDED] Which version value? Options: `mg33`, `mg32`, or a new one. New, `20261225mg36`, for all files that had one of the two.
- [BOT-DECIDED] The README line? Options: one side, or both. Both: each side describes other checks.
- [BOT-DECIDED] The name tag under "2D View"? Options: fix it here, or note it. Noted: it is older than this merge (the same in lanes 30 and 33), and lane 34 already has a change for it in `layoutTags`. A second one would only make a conflict.
- [BOT-DECIDED] The rare failures of lanes 32 and 33? Options: look for the causes, or repeat the set-ups. Repeated: none came back, so there was nothing to look into.
- [BOT-DECIDED] More checks than asked for? Options: only the four, or also `chairs`, `hand` and `effects`. Also those: they cover proportions, flicker and texts.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 3D at 320x568: the last name tag of the top row lies under "2D View", with 7 opponents by 45x12 px, with 9 by 62x23 px. No check looks for it. Lane 34's change was not committed yet when this was written; once it is in, `take` should also test tags against `.hs3d-toggle`.
- "Take +10" in 3D at 320x568 with safe areas and 9 opponents: lane 34.
- Skip signs in 3D: lane 35.
- The "+10!" sign covers part of the draw pile and the top card in 2D: the game's own place for it.
- The other leftovers of lanes 30 to 33 still hold.

## Merging
- Lane 34 is cut from lane 30 and changes `heapstorm-3d.js` (name tags, hand). Lane 35 is cut from lane 32 and changes the skip signs in `heapstorm-3d-bridge.js`. Both will conflict in the version values; neither was tried here.
- Take one new version value for all, and keep `MODEL_V`. Then run `take`, `open_seats`, `overlaps` and `dock`.
- Split into parts of 2 to 6 set-ups, 4 parts at a time, the four checks take about 6 minutes. Use a free port: several lanes run their own server.

Screenshots: `qa_shots_lane36/` (bots and cards are random, so they differ).
