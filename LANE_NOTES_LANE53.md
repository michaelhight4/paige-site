# Lane 53 notes: lane 50 merged into the lane 49 line (branch cc/hs-lane53-lane50-merge-1225)

Cut from lane 49 at 9c76f841d. Merged: cc/hs-lane50-six-reveal-scores-1225 at b3e8233f4. Lane 51 is not in, it is still being finished. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
- All are in: lanes 47 and 48 as merged in lane 49, and lane 50's reveal in one low row. In 3D at 568x320 with 6 opponents all seven scores stay in view while a reveal is open, with and without safe areas.
- `keepWords(room)` stands right after `layoutBubbles()`. The swap list keeps its shape `t` in `pairSizes`, and `solve` in `pairUp` skips it.
- `open_seats` and `overlaps` passed at once. In `dock` and in `take` one set-up each failed once and passed on every repeat (see Checks).

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm/index.html`, `heapstorm-3d-bridge.js` | version values | one new value, `20261225mg53`, in all 13 places. `MODEL_V` stays `20261224t2` |
| `heapstorm-3d-bridge.js`, `pairSizes` | list of shapes: `rc` (lane 44) against `t` (lane 50) | both |
| the same: which shapes have the winner's line at the foot | `atFoot` against lane 50's older test | `atFoot`. `t` is no round-end shape and is not in it |
| `qa/dock.cjs`, words at the top | lane 49's `ONLY` against lane 47's form | lane 49's, with lane 50's cases added |
| `qa/dock.cjs`, long names | lane 50's new cases ran for any 5th value | only for `end`, as in lane 49 |

Without a conflict: `fitLow`, `underPanel`, `pairUp`, `heapstorm-3d.css`, `small-cards.js`.

Changed after the merge, in `qa/dock.cjs` only: lane 50's rule "all scores in view while a reveal is open" now asks for the 3D view. Without that it also hit the 2D set-up with 6 opponents, which lane 50 did not have.

## Checks (headless Chromium, in parts side by side; other jobs kept the PC busy too)
| Check | Result |
|---|---|
| `dock` (12 set-ups) | 11 passed. 320x568 with safe areas and 4 opponents failed once, see below |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed |
| `overlaps` (its 16 set-ups and 320x568 with 9, both views, 26 cases each) | passed. Known notes: some late bubbles wait for the win text at 568x320 with 6 and 9, and at 320x568 with 9 |
| `take` (its 26 set-ups, both views) | 25 passed. 568x320 with 3 opponents, +6 and safe areas did not start once, see below |

The faults seen:
- `dock`, 320x568 with safe areas: "3D no words to send an emoji after". The test found no kept words on the screen at that moment. After that it passed 2 of 2 in full, and 3 of 3 with only the 3D view (3 of 3 on lane 49's code as well). In one of those runs on the merged code no words had to wait, so its emoji part was skipped. It looks like timing in the test; the cause was not traced. Lane 50's low row is not used at this size (only up to 350 px high).
- `take`, 568x320 with 3 opponents: the click on "Resume bots game" timed out, so nothing was measured. After that 3 of 3 passed (3 of 3 on lane 49's code too).
- 2D at 568x320 with 6 opponents: "no scores in view" while a reveal is open, in 5 cases. Lane 49's code gives the same 5, so it is older. `dock` leaves it out, as before.
- `take`, 320x568 with 9 opponents, safe areas, 2 or 14 cards: a bubble on an opponent or their cards for a moment in 3D. The check prints this as a note, not a fault. Not compared with lane 49.

"YOUR TURN on the stack sign" (320x568 with 2 opponents, lane 49) did not come up in its one run. That does not show it is gone.

In the low row the smallest card numbers are 9.0 px, with 25 cards. Words that waited, and were all shown later: 568x320 with 6 in 2D (3), 320x568 with 4 in 3D (1).

Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone or TV, Safari, online matches. The panels, texts and most bubbles in the checks are put in by the test. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] `rc` and `t` in `pairSizes`? Options: only one, or both. Both: `rc` is for the round end, `t` for the swap list.
- [BOT-DECIDED] The test for "winner's line at the foot"? Options: lane 50's own line, or `atFoot`. `atFoot`: one place for all shapes.
- [BOT-DECIDED] Lane 50's strict score check in 2D too? Options: mend the 2D layout, let `dock` fail, or check the 3D view only. 3D only: the 2D fault is older, and a merge should not change the 2D layout. It is a leftover below.
- [BOT-DECIDED] Lane 50's new `dock` cases for every 5th value? Options: every one, or only `end`. Only `end`: they were made for the 3D set-ups.
- [BOT-DECIDED] `ONLY` in `dock`? Options: lane 47's form, or lane 49's. Lane 49's: `ONLY=568x320x6x1xend` does what `568x320sn6` did.
- [BOT-DECIDED] The two single failures? Options: change the tests, or repeat them on both codes. Repeat: neither came back.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New, `20261225mg53`.
- [BOT-DECIDED] The checks one after another? Options: that, or in parts side by side. In parts, four to seven at a time: much quicker, and what failed was run again.
- [BOT-DECIDED] More checks than the four? Options: also `hand`, which lane 50 ran, or the four. The four, as the task asks.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Lane 51 has to be merged when it is finished.
- 2D at 568x320 with 6 opponents: while a reveal is open, only the winner and the buttons are in view, no scores.
- `dock`: "no words to send an emoji after" can come up when the words have just gone.
- The leftovers of lane 50 still hold: small numbers (8.0 px) for a swap with 25 revealed cards and 0 or 1 card in your hand; 7 or 8 opponents at 568x320 with safe areas still scroll; more than about 33 revealed cards use the older layout.
- The other leftovers of lane 49 still hold, but two are closed by lane 50: the scores at 568x320 with safe areas and 6 opponents while a reveal is open, and the swap list there with long names and a reveal.

## Merging
- Keep `keepWords(room)` right after `layoutBubbles()`, `t` for the swap list in `pairSizes`, and `s.v === 't'` in `solve`.
- A new round-end shape: a name that starts with `r`, `2` or `3` puts the winner's line at the foot (`atFoot`).
- Take one new version value for all, keep `MODEL_V`, and run `take`, `open_seats`, `overlaps` and `dock`.
- Times in parts side by side: `dock` about 3 minutes, `overlaps` 3.5, `open_seats` and `take` under 2 each.
