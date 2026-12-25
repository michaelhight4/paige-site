# Lane 38 notes: lane 34 merged into the lane 36 line (branch cc/hs-lane38-lane34-36-merge-1225)

Cut from lane 36 at f3b5aefe9, merged with cc/hs-lane34-take-safearea-1225 at b632ab641 (merge commit 906a795cd; the commit after it only adds notes and screenshots). Lanes 16 to 34 and 36 are now in one branch. Lanes 15, 35 and 37 are not. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- `take`, `open_seats`, `overlaps` and `dock` passed, all on the first run. No fix was needed after the merge.
- Lane 34's place for "Take +10" with safe areas and its name tag fix are in, and so are all bubble fixes of lane 33.
- `take` now tests every name against "2D View" / "3D Table", in both views. Without lane 34's tag fix it fails, as it should.

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm-3d-bridge.js`, `layoutBubbles`: the key | lane 33: whole boxes of the neighbours, and a new look when a character sways under a bubble; lane 34: `people.length` | all three |
| `heapstorm-3d-bridge.js`, `layoutBubbles`: the `people` loop | lane 33: characters and piles, piles only, nothing, also for your own bubble; lane 34: 5 px more room below the characters first | lane 34's step, then lane 33's three. The piles count in the first step too |
| `heapstorm/index.html`, `heapstorm-3d-bridge.js` | version values | one new value |
| `tools/meshy_rig/qa/take.cjs` | list of set-ups, comments, end of the 3D part | both lists (25 set-ups); in 3D first the bubbles, then lane 33's new words, then lane 34's raised card |
| `tools/meshy_rig/README.md` | the long line with the list of checks | both sides' words on `take` |

Without a conflict: `heapstorm-3d.js` (lane 34's tags and smaller hand, lane 33's `watchBubbles`), `layoutTake`, `setControls`.

Version value: `20261225mg38` in all 13 places that had `mg36` or `ts34`. `MODEL_V` stays `20261224t2`.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `take` (25 set-ups, both views) | passed, no "for a moment" notes |
| `take` again: 320x568 with 9 opponents twice, with safe areas and 7, 8 or 9, and 9 with 2 cards | 6 of 6 |
| `take` without lane 34's tag fix, 320x568 with 7 and 9 opponents | fails 2 of 2 with "a name under the view button": the new test works |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed |
| `overlaps` (its 14 set-ups and 320x568 with 9, both views, 22 cases each) | passed. Known notes at 568x320 in 2D: win text on a score row with 6 opponents, some late bubbles wait for the win text with 5, 6 and 9. Also at 320x568 with 9, in both views |
| `dock` (9 set-ups) | passed. Known notes: the picker scrolls on the smallest phones while a reveal is open |
| `hand` (14 sizes; 320x568, 568x320 and 390x844 also with safe areas) | passed |
| `chairs`, `tags` (208 cases), `buttons`, `effects` (default sizes) | passed |

Visual rules:
- Characters and chairs: the same proportions for all (`chairs`).
- Flicker: `hand` finds no two cards of your own hand in one plane at the usual card size. Not measured: the smaller cards of a forced draw, and other cards and meshes.
- Overlaps: covered by the checks above. 40 pictures of `take` were looked at on contact sheets: 24 of small upright phones (8 set-ups: 3D with bubbles, 3D with a raised card, 2D) and 16 of wide phones (8 set-ups: 3D with bubbles, 2D).
- Forced draw: "Take +N" is large and bold in 3D; on low wide screens it is on the draw pile, left of the middle. In 2D the button is bold but small, the large sign there is "+10!".

Not run: `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone or TV, Safari, online matches.

## Decisions
- [BOT-DECIDED] The `people` loop: whose three tries? Options: lane 33's, lane 34's, or both one after the other. Both (four steps): each side fixes another fault, and the first step that finds a place ends the search.
- [BOT-DECIDED] The 5 px of room below the characters for your own bubble too? Options: only for the others (lane 34), or for all. All: lane 33 made the rule the same for every bubble.
- [BOT-DECIDED] Tags against ".hs3d-toggle" in `take`: lane 34 already had one test for all buttons, in 3D only. Options: leave it, or a test of its own. Its own, in both views, and it fails when there is no name or no view button to test.
- [BOT-DECIDED] Where does the raised card go in `take`? Options: before or after lane 33's new words. After: the pointer stays on the card, and the button may not move while the words change.
- [BOT-DECIDED] Which version value? Options: `mg36`, `ts34`, or a new one. New, `20261225mg38`.
- [BOT-DECIDED] More checks than asked for? Options: only the four, or also `hand`, `chairs`, `tags`, `buttons` and `effects`. Also those: lane 34 changes the hand and the tags.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- With 1 or 2 cards the smaller cards are really small while "Take +N" is there (lane 34).
- The "+10!" sign covers part of the draw pile and the top card in 2D: the game's own place for it.
- Skip signs in 3D: lane 35. Win text on a score row: by its name lane 37's task.
- The rare faults in the notes of lanes 32 to 34 did not come back here; that does not prove that they are gone.
- The other leftovers of lanes 30 to 34 still hold, apart from the name tag under "2D View" and "Take +10" with safe areas.

## Merging
- Lane 37 is on the lane 35 line, which is cut from lane 32 and changes the skip signs in `heapstorm-3d-bridge.js`. Expect conflicts in the version values. Not tried.
- Take one new version value for all, and keep `MODEL_V`. Then run `take`, `open_seats`, `overlaps` and `dock`.
- Times in parts, 4 to 8 at once: `take` 1.5 minutes, `open_seats` 1, `overlaps` and `dock` together 2.5.

Screenshots: `qa_shots_lane38/` (bots and cards are random, so they differ).
