# Lane 90 notes: lane 87 merged into the lane 88 line (branch cc/hs-lane90-lane88-87-merge-1225)

Cut from lane 88 at 837343c4d. Merged: cc/hs-lane87-lane83-85-merge-1225 at 9222d6651 (lanes 83 and 85). Lanes 81 and 86 are not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- Both sides are in:
  - Lane 87 (3D, 844x390, 9 opponents): the swap list shows all players beside a reveal, long names whole. On low phones the compact list comes last, and an emoji without room beside a panel waits for its turn.
  - Lane 88 (3D, 568x320, 9 opponents): the swap list in five columns, the tenth score beside the buttons, narrower letters on short tags, and the clock of kept words.
- Order in `pairUp`: `besideTags`, `underPanel`, `tagShort`, then `compact`. `turn` in `layoutBubbles` is kept.
- Version value `20261225mg90` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Lane 88 | Lane 87 | Now |
|---|---|---|---|
| Bridge, `titleCells` | five columns for `t` from nine players on, written in `pairSizes` | the function, with 4 columns, or 3 for `tm` | the function gives 5 (`t`, nine players), 4 or 3, and sets both `--hsq-c` (columns) and `--hsq-n` (columns of the title) |
| Bridge, `dropPair` | clears `--hsq-c` | calls `clearPicks` | both |
| `heapstorm-3d.css`, swap list | columns from `--hsq-c`, less padding with nine | the rules hold for `t`, `tn` and `tm`; a rule of its own for three columns | one rule for all three with `--hsq-c`; the rule for `tm` is not needed any more. The smaller padding holds for `t` only |
| `qa/dock.cjs`, set-ups | 3 with 9 opponents at 568x320 | 6 `swap` ones at 844x390 | all, 43 in total |

The rest merged by itself. Each line that either lane had added was compared with the result: only the lines named here, their comments and the version values differ.

## Checks (headless Chromium, PC at 95 to 100% load, other lanes were testing too)
| Check | First run | Repeated |
|---|---|---|
| `dock` (its 43 set-ups) | 36 passed, 7 did not | all 7 passed |
| `overlaps` (its 16 set-ups) | 15 passed, 1 did not | passed 3 of 3 |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed, 702 cases | |
| `take` (its 26 set-ups) | 22 passed, 4 did not | all 4 passed |
| `tv` (its 10 sizes) | 9 passed, 1 did not | passed |

The set-ups of both lanes passed: 568x320 with 9 opponents (3), and the six `swap` ones at 844x390 (two of them in the repeat).

What did not pass in the first run:

| Fault | Repeated |
|---|---|
| Timeouts of the browser while the page or the match was opened, or a picture taken: `dock` 4, `take` 3, `tv` 1 | passed |
| `dock`, 844x390 (safe areas) and 430x932 with 9, 3D: "layout does not come to rest" after the phone is turned. Known from lanes 16, 40 and 83 on a busy PC | 3D view: 2 of 2 and 1 of 1 passed |
| `dock`, 568x320 with 6, safe areas, `end`: a bubble shows "Captain…Th…" for 16 frames, with a reveal and words on every bubble | 6 of 6 passed. Side by side: lane 88 6 of 6, lane 87 3 of 3 |
| `take`, 568x320 with 4, stack of 10, 3D: "a bubble on an opponent or their cards" | 5 of 5 finished runs passed (a sixth ran into a timeout) |
| `overlaps`, 568x320 with 7, 2D: storm text on two bubbles. Known as rare from lanes 40, 41, 52, 70 and 73 | 3 of 3 passed, lane 88 as well |

No limit in a check was changed. Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. So chair proportions and z-fighting were not measured again; the merge does not touch the 3D scene (`heapstorm-3d.js`) or the models. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at 837343c4d and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Where is the number of columns set? Options: in `pairSizes` for `t` and in the CSS for `tm`, or in one place. One place: `titleCells`, for all three shapes.
- [BOT-DECIDED] Five columns also for lane 87's narrower shape `tn`? Options: yes, or keep four. Four: it is 400 px wide or less, five columns would make the names too narrow.
- [BOT-DECIDED] Which set-ups in `dock`? Options: one lane's, or all. All 43.
- [BOT-DECIDED] 568x320 with 9 opponents, safe areas, `end` (left out by lane 88): add it to the list? Options: add it, or leave it out. Left out: it passed in the one run made here, but lane 88 saw it fail in 3 of 4.
- [BOT-DECIDED] Faults seen once in the first run? Options: change the code, or repeat them. Repeat: none came back.
- [BOT-DECIDED] The bubble name cut for 16 frames? Options: mend it here, or note it. Note it: it looks like the leftover in lane 88's notes, seen here with 6 opponents once in 7 runs, and nothing overlaps.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg90`.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 568x320 with safe areas, 3D, long names, words on every bubble and a reveal: now and then one bubble shows its name as "Captain…Th…" for a moment (6 opponents here, 9 in lane 88's notes). The cause was not looked for.
- The two rare faults with one bubble in the wrong place (`take` and `overlaps`, see above) were not looked into.
- The other leftovers of lanes 83, 85, 87 and 88 still hold.

## Merging
- Lane 86 (another lane merges lane 88 into it): the places that meet are the ones in the table above. Keep `titleCells` as it is here, and keep `'c'` in the list in `dropPair`.
- Keep the order in `pairUp`, `turn` in `layoutBubbles`, and the test for `hs3d-emote-in` in `keepWords`.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
