# Lane 49 notes: lanes 47 and 48 merged into the lane 46 line (branch cc/hs-lane49-lane47-48-merge-1225)

Cut from lane 46 at 7b9191f1e. Merged, one after the other: cc/hs-lane47-two-digit-scores-1225 at 5c2a8b5f4 (lane 45 came along with it) and cc/hs-lane48-emoji-kept-words-1225 at 2fb6dc7a7. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
- All are in: lane 46 (lanes 43 and 44), the 3D scores that fit on 568x320 with safe areas, long names and two-digit rounds and games (lanes 45 and 47), and kept words that come back after an emoji (lane 48).
- `keepWords(room)` stands right after `layoutBubbles()`. Lane 48's line in `keepWords()` stands right before the "not on the screen (yet)" line.
- `dock`, `open_seats` and `overlaps` pass on the merged code. `take` failed in 1 of its 26 set-ups, on a rare 2D fault that lane 40's notes already list (see Checks).

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm/index.html`, `heapstorm-3d-bridge.js` | version values | one new value, `20261225mg49`, in all 13 places. `MODEL_V` stays `20261224t2` |
| `heapstorm-3d-bridge.js`, `pairSizes` | list of shapes and their cost: `rc` (lane 44) against `3c` (lane 45) | both. Cost: `2c` 14, `rc` 20, `rt` 24, `3c` 30, so `3c` still comes last |
| the same: which shapes have the winner's line at the foot | `atFoot` against a test of its own with `3` | `atFoot`, now `r`, `2` and `3` |
| the same, `pairSizes` and `pairUp` | `row` (one row height for all) against `cuts` (real heights) | `cuts` |
| the same, `pairUp` | 200 off when the winner's line would lie on a score, against no `3c` while a reveal is open | both |
| the same, `layoutEffects` | the win text may use the bonus line's place: `rc` against `3c` | both |
| `heapstorm-3d.css` | the comment on the shapes, and the bonus line that comes back after the win text | both, `rc` and `3c` |
| `qa/dock.cjs`, list of set-ups and `ONLY` | lane 46's `ONLY=568x320x6x0x2D` against lane 47's `ONLY=568x320sn6` | lane 46's. The list has 12 set-ups now, with 568x320, safe areas and 6 opponents, round end in 3D |
| `qa/dock.cjs`, round end | lane 47's cases with bubbles and two-digit scores ran for any 5th value | only for `end`, as in lane 47: `2D` is a 5th value too since lane 43 |
| `qa/dock.cjs`, words | lane 48's part with the emoji, beside lane 47's round-end cases | both |

Without a conflict: `keepWords`, `layoutBubbles`, `fitScores`, `shortScores`, `rowCuts`, `widenTo`, `lowRows`, `tagRows`, `overlaps.cjs`.

New by the merge: lane 48's rule "no bubble on the hand or on a button" now also holds for lane 47's cases with bubbles. They pass.

## Checks (headless Chromium, one PC, another lane was running checks too)
| Check | Result |
|---|---|
| `dock` (12 set-ups, in two parts) | passed. Known notes: the picker scrolls on the smallest phones while a reveal is open; at 568x320 with safe areas, 6 opponents and long names one bubble waits |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed |
| `overlaps` (its 16 set-ups and 320x568 with 9, both views, 26 cases each) | passed. Known notes: some late bubbles wait for the win text at 568x320 with 6 and 9, and at 320x568 with 9 |
| `take` (its 26 set-ups, both views) | 25 passed, 1 failed: 320x568 with 2 opponents, "YOUR TURN on the stack sign" |
| `take`, that set-up 20 times more | 19 passed, 1 failed with the same fault |

The failure in `take`: 2 of 21 runs here, 3 of 45 in lane 40, and lane 30 had it too. It is measured in 2D only, and nothing that places that text or the sign changed in this merge. It was not run on the lane 46 code for comparison.

Words that waited in `dock`, and were all shown later, also after an emoji: 320x568 with 4 opponents in 3D (1 with safe areas, 1 without), 568x320 with 6 in 2D (3). In the other set-ups none had to wait. The shorter points ("1507 pts") were only used at 568x320 with safe areas and long names, as in lane 47.

Apart from that one set-up of `take`, each check ran once, so rare faults can have been missed. Not run: `chairs`, `hand`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone or TV, Safari, online matches. The round end, texts and most bubbles in the checks are put in by the test. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] One merge or two? Options: both lanes at once, or one after the other. One after the other: lane 47's conflicts are in the layout, lane 48's in the words, and the history shows which is which.
- [BOT-DECIDED] `rc` and `3c` in 3D? Options: only one of them, or both. Both, by cost: `3c` is for the case where nothing else fits.
- [BOT-DECIDED] The test for "winner's line at the foot"? Options: lane 47's own test, or `atFoot`. `atFoot`, with `3` added: one place for all shapes.
- [BOT-DECIDED] `ONLY` in `dock`? Options: lane 46's form, lane 47's, or both. Lane 46's: it can do all the other one can (`ONLY=568x320x6x1xend` for `568x320sn6`), and one form is easier to remember.
- [BOT-DECIDED] Lane 47's extra round-end cases in 2D too? Options: for every 5th value, or only for `end`. Only `end`: they were made for the 3D round end.
- [BOT-DECIDED] The failure in `take`? Options: mend it here, or show that it is the old one and leave it. Leave it: a merge should not change the 2D layout, and it is as rare as before.
- [BOT-DECIDED] Which version value? Options: one of the three, or a new one. New, `20261225mg49`.
- [BOT-DECIDED] The checks all at once? Options: one after another, all at once, or two at a time. Two at a time: another lane was running checks on the same PC.
- [BOT-DECIDED] More checks than the four? Options: all of `qa/`, or the four. The four: characters, chairs, cards and menus did not change in this merge.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- `take`, 2D at 320x568 with 2 opponents: "YOUR TURN" lies on the stack sign for a moment in about 1 of 15 runs.
- 3D at 568x320 with safe areas and 6 opponents: while a reveal is open, not all scores are in view (lane 47).
- Names of 24 very wide letters do not fit a column of `3c` (lane 47, estimated).
- A player who sends one emoji after another holds their own words back until they stop (lane 48).
- 568x320 with 6 opponents, 3D: the swap list scrolls with long names and a reveal (lane 41). Not run again here.
- The other leftovers of lanes 43 to 48 still hold, for example: 2D at 568x320 with 7 to 9 opponents, the scores scroll.

## Merging
- The call of `keepWords(room)` has to stay right after `layoutBubbles()`, and lane 48's line in it before the "not on the screen (yet)" line.
- A new round-end shape: add it to `pairSizes`. A name that starts with `r`, `2` or `3` puts the winner's line at the foot (`atFoot`).
- Take one new version value for all, keep `MODEL_V`, and run `take`, `open_seats`, `overlaps` and `dock`.
- Times, two at a time: `dock` 3.5 minutes for `ONLY=568x320` and 6.5 for the other sizes, `take` 3.5.
