# Lane 46 notes: lane 43 merged into the lane 44 line (branch cc/hs-lane46-lane44-43-merge-1225)

Cut from lane 44 at 6a306a89a, merged with cc/hs-lane43-waiting-bubbles-1225 at 8470889aa (they parted at 2bbfd8b7d, lane 41 came along with lane 43). Lane 45 is not in here. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
- Both are in: lane 44's round end on low screens (all scores of 7 players in view at 568x320), and lane 43's words that wait for room and are then shown for their full 3.5 seconds.
- `keepWords(room)` stands right after `layoutBubbles()` in `layoutAside()`, as lane 43 asks.
- `take`, `open_seats`, `overlaps` and `dock` pass on the merged code, each at the first run.

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm/index.html`, `heapstorm-3d-bridge.js` | version values | one new value, `20261225mg46`, in all 13 places. `MODEL_V` stays `20261224t2` |
| `heapstorm-3d.css` | both sides hide waiting bubbles in 2D | lane 43's rule, with its rules for the copy (`.hs-kept`). The same rule from lane 40 is gone |
| `qa/dock.cjs`, list of set-ups | 568x320 with 6: lane 44 has only the round end in 3D, lane 43 only 2D | both, as two set-ups; the list has 11 now. The 5th value is `2D`, `3D` or `end` |
| `qa/dock.cjs`, panels put in by the test | round end with "you win" and the still win text (lane 44), bubbles that go after 3.5 seconds and `words` (lane 43) | all of them |

Without a conflict: `keepWords`, `bubbleSays`, `readState`, all of `layoutBubbles` (lanes 40 and 41), `heapstorm-3d.js`, `overlaps.cjs`. In `dock.cjs` two tests of the 5th value were changed by hand, so that `2D` runs its whole view and `end` only the round end.

## Checks (headless Chromium, one PC, another lane was running checks too)
| Check | Result |
|---|---|
| `dock` (11 set-ups) | passed. Known notes: the picker scrolls on the smallest phones while a reveal is open |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed |
| `take` (its 26 set-ups and 568x320 with 9, both views) | passed, 27 of 27 |
| `overlaps` (its 16 set-ups and 320x568 with 9, both views, 26 cases each) | passed. Known notes: some late bubbles wait for the win text at 568x320 with 6 and 9, and at 320x568 with 9 |
| `dock`, 568x320 with 6, all of 3D (`ONLY=568x320x6x0x3D`, not in the list) | fails on one older fault: the swap list fades out and scrolls with long names and a reveal. It is in lane 41's leftovers |

Words that waited in `dock`, and were all shown later: 320x568 with 4 opponents in 3D (1 with safe areas, 2 without), 568x320 with 6 in 2D (3). In the other set-ups none had to wait.

Each check ran once in full, so rare faults can have been missed. Not run: `chairs`, `hand`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone or TV, Safari, online matches. The round end, texts and most bubbles in the checks are put in by the test. No pictures were looked at.

## Decisions
- [BOT-DECIDED] 568x320 with 6 opponents in the list of `dock`? Options: lane 44's round end in 3D, lane 43's 2D, both, or the whole of both views. Both parts: each lane's own case stays covered. All of 3D would always fail on the older swap list.
- [BOT-DECIDED] The 5th value of a `dock` set-up? Options: two separate values, or one with three words. One: `2D`, `3D` or `end`, also in `ONLY`.
- [BOT-DECIDED] Two rules that hide waiting bubbles in 2D? Options: keep both, or one. One, lane 43's: they do the same.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New, `20261225mg46`.
- [BOT-DECIDED] The checks all at once? Options: one after another, all at once, or two at a time. Two at a time, and no more: the PC was at 99% load with another lane's checks.
- [BOT-DECIDED] More checks than the four? Options: all of `qa/`, or the four and a few set-ups more. The four and a few more: characters, chairs, cards and menus did not change in this merge.
- [BOT-DECIDED] Screenshots? Options: a new folder, or none. None, the task asks for it. `qa_shots_lane41/` came with the merge and stays.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 568x320 with 6 opponents, 3D: the swap list scrolls with long names and a reveal (see above).
- Lane 40's leftover "a waiting bubble in 2D may never be seen" is solved by lane 43.
- The other leftovers of lanes 43 and 44 still hold, for example: 2D at 568x320 with 7 to 9 opponents, the scores scroll; words can come late, possibly in the next hand.

## Merging
- Lane 45 is not in here. Expect conflicts in the version values, and in the list of set-ups in `dock.cjs` if it touches it.
- The call of `keepWords(room)` has to stay right after `layoutBubbles()`.
- Take one new version value for all, keep `MODEL_V`, and run `take`, `open_seats`, `overlaps` and `dock`.
- Times on a busy PC: `dock` 7.5 minutes, `take` 3, `open_seats` 2, `overlaps` 9, each as one list. On a quiet PC run them in parts side by side: `ONLY` for `dock`, `NS` for `open_seats`, the list of sizes for `take` and `overlaps`
