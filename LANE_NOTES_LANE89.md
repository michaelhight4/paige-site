# Lane 89 notes: lane 88 merged into the lane 86 line (branch cc/hs-lane89-lane86-88-merge-1225)

Cut from lane 86 at 0ec280a0f. Merged: cc/hs-lane88-dock-3d-568-1225 at 837343c4d. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. The merge of lane 87 with lane 88 is another lane's and is not in.

## In short
- From lane 88 (3D, 568x320, 9 opponents): the swap list has five columns and all scores are in view, neither lies on a name tag, and long names on short tags are whole.
- Kept words and GIFs now stop their 3.5 seconds in both cases: when the page stands still (lane 86) and when their bubble at the table is hidden for 0.1 seconds because it opens or moves (lane 88).
- Version value `20261225mg89` in all 13 places. `MODEL_V` stays `20261224t2`.
- Kept from lane 86: `hsIs = ''` in `layoutPopups`, the fade line in `keepTime`, the 4 px in `rest`, the 1 px in `stays`, `cards` in `dock.cjs`.

## Where the lanes met
| Where | Solved |
|---|---|
| `keepTime` | lane 86's, unchanged |
| `keepWords` | lane 86's. Lane 88's test for `hs3d-emote-in` now sets `hsIs` to `''` (stands still) in place of `'shown'`. `hsShown` is gone |
| `pairSizes`, `tagShort`, `dropPair`, CSS | lane 88's, no clash; of two comments on the swap list the one with five columns stays |
| `dock.cjs`, words | lane 86's steps (`waiting`). Lane 88's `wordsOpen` and `wordsEnd` are gone, as `waiting` does the same. Its three fixes went into lane 86's code: the character that cannot be seen, `qaGone` and `newer` |
| `dock.cjs`, list and short tags | lane 88's: 37 set-ups, letters of 0.8 of their width or more |

One change in the check: `dock` no longer counts a hidden bubble as seen in 3D either. Lane 86 had to count it, because the clock ran on meanwhile.

## Checks (headless Chromium, final code)
The first run had 6 parts side by side while two other lanes ran their checks on the same PC (processor at 100%). What failed was run again.

| Check | First run | Run again |
|---|---|---|
| `dock` (37 set-ups) | 32 passed | the other 5 passed |
| `overlaps` (its 16 set-ups) | 15 passed | the other one passed, 3 times of 3 |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed | |
| `take` (all 26 set-ups) | 24 passed | the other 2 passed (the page had not loaded in time) |
| `tv` (all 10 sizes) | passed | |

What failed in the first run (all 568x320):
| Set-up | Fault | Again |
|---|---|---|
| `dock`, 9 opponents, `end2D`, with and without safe areas | the game's menu did not open in time, nothing was checked | passed, once each |
| `dock`, 7 with safe areas, `end2D` | 2D to 3D GIFs: "emoji not shown". One frame took 1.6 seconds; cause not proven | passed 2 of 2 |
| `dock`, 8, `end` | 3D GIFs "that were nearly done are kept for a second time". They were seen for 3.4 seconds, so not twice; one frame took 1.5 seconds and the check waits for 1 | passed 3 of 3 |
| `dock`, 9, `end` | the last GIF in turns opened after 6.1 seconds (limit 6), as lane 88 saw on a busy PC | passed 2 of 2 |
| `overlaps`, 9, 2D | storm text on two bubbles: the old fault that comes and goes (lanes 40, 41, 52, 66, 70, 73) | passed 3 of 3 |

Does `dock` catch the clock that runs on? 568x320, 8 opponents, `end`, side by side, one run each: without the test for `hs3d-emote-in` it fails (words seen for 2.8 to 3.0 seconds), final code passes (3.4 to 3.7 seconds).

- No overlaps between emote bubbles, name tags, buttons and hand cards in the runs that passed. The storm text on bubbles above is the only overlap that was seen.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. So the proportions of characters and chairs and the card meshes were not checked again; this merge changes neither (no file of the 3D scene differs from lane 86). Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] `dock`: does the time a bubble is hidden in 3D count as seen? Options: yes, as in lane 86, or no, as in lane 88. No: with lane 88's clock the reason for lane 86's choice is gone, and this way the check covers that clock.
- [BOT-DECIDED] Lane 88's `wordsOpen` and `wordsEnd` in `dock`? Options: keep them beside `waiting`, or only `waiting`. Only `waiting`: one way to open and measure words.
- [BOT-DECIDED] Lane 88's mark on the test's words, although lane 86 silences the bots in 3D (`quiet`)? Options: one of the two, or both. Both: `quiet` is on only while words that waited are measured.
- [BOT-DECIDED] The branch was there already, at 0ec280a0f with no commits of its own. Options: a new name, or use it. Used it.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg89`.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 568x320 with 9 opponents and safe areas, 3D, the longer list `end` (`ONLY=568x320x9x1xend`): from lane 88, one bubble shows its name as "Captain…Th…" for some frames. Not in the list of `dock`, not run here.
- Lane 86's leftover on 0.1 to 0.5 hidden seconds that count as shown is solved by lane 88's clock.
- The storm text on bubbles in 2D (`overlaps`, see Checks) still comes up now and then; the cause is not known.
- Lane 87 and lane 83 (swap list at 844x390) are not in.
- The other leftovers of lanes 80 to 88 still hold.

## Merging
- For `keepTime`, `keepWords` and the word steps of `dock.cjs` take this side. Lane 85's `hsShown` must not come back: `keepTime` reads `hsIs`.
- Keep the test for `hs3d-emote-in` in `keepWords`, `hsIs = ''` in `layoutPopups`, the fade line in `keepTime`, the 4 px in `rest`, the 1 px in `stays` and `cards` in `dock.cjs`.
- Lane 83 moved the title's columns into `titleCells`: there `t` needs 5 in place of 4 from nine players on, and has to set `--hsq-c` as well. Keep `'c'` in the list in `dropPair`.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
