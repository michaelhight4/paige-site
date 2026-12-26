# Lane 92 notes: lane 90 merged into the lane 89 line (branch cc/hs-lane92-lane89-90-merge-1225)

Cut from lane 89 at a5f3ae40b. Merged: cc/hs-lane90-lane88-87-merge-1225 at 6da20bda6 (lanes 83 and 87 with it). Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Lane 91 is another lane's and is not in.

## In short
- From lane 90 (3D, 844x390, 9 opponents): the swap list shows all players beside a reveal, long names whole. `titleCells` alone sets its columns: five, four or three.
- From lane 89: the clock of kept words and GIFs, words that join emojis, and the word steps of `dock`.
- Version value `20261225mg92` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge, shapes of the swap list (`pairSizes`) | lane 90's list, with `tn` and `tm`; its comment replaces lane 89's shorter one |
| `keepTime`, `keepWords`, `layoutPopups`, `rest`, `stays` | lane 89's, unchanged. `hsShown` is gone |
| `titleCells`, `dropPair` (with `'c'`), order in `pairUp`, `turn` in `layoutBubbles` | lane 90's, unchanged |
| `dock.cjs`, words | lane 89's steps (`waiting`). `wordsOpen` and the outer `wordsEnd`, which came along with lane 90, are out |
| `dock.cjs`, set-ups | all 43 of lane 90, with its `swap0` to `swap2`; the comment at the top names the parts of both |

The rest merged by itself. The lines each lane had added were compared with the result: in the bridge, the CSS and `dock.cjs` only the lines named here and the version value differ.

## Checks (headless Chromium, final code, 7 parts side by side, processor at 100%)
| Check | First run | Run again |
|---|---|---|
| `dock` (its 43 set-ups) | 41 passed | the other 2 passed, 3 of 3 and 4 of 4 |
| `overlaps` (its 16 set-ups) | passed | |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed | |
| `take` (its 26 set-ups) | passed | |
| `tv` (its 10 sizes) | passed | |

The set-ups of both lanes passed in the first run: 568x320 with 9 opponents (7) and the six `swap` ones at 844x390.

What failed in the first run, each once:
| Set-up of `dock` | Fault | Again |
|---|---|---|
| 430x932, 9 opponents | 3D: "layout does not come to rest" after the phone is turned. Known from lanes 16, 40, 83 and 90 on a busy PC | passed 3 of 3 |
| 568x320, 8 opponents, `end2D` | 2D to 3D GIFs, then an emoji: "emoji not shown". Lane 89 saw the same with 7 opponents. Cause not proven. Lane 90's rule that an emoji waits only works while a panel is open, and here they were closed | passed 4 of 4 |

- No overlaps between emote bubbles, name tags, buttons and hand cards were reported in any run. `take` covers the forced draw: bold, near the middle, on top.
- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. So the proportions of characters and chairs and z-fighting of the cards were not measured again; the merge changes neither (`heapstorm-3d.js` is lane 89's, no model differs). Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at a5f3ae40b and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Two comments on the swap list's shapes? Options: both, or one. One: lane 90's, which names all three shapes.
- [BOT-DECIDED] Lane 90's `wordsOpen` and outer `wordsEnd` in `dock`? Options: keep them beside `waiting`, or leave them out. Left out: nothing calls them, and lane 89 had replaced them.
- [BOT-DECIDED] Which set-ups in `dock`? Options: lane 89's 37, or lane 90's 43. All 43: they contain the 37.
- [BOT-DECIDED] The two faults seen once? Options: change the code, or repeat them. Repeat: neither came back.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg92`.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- "Emoji not shown" after GIFs that waited, when the view changes from 2D to 3D (568x320, 7 or 8 opponents): seen once here and once in lane 89, cause not known.
- 568x320 with safe areas, 3D, longer list `end`: now and then a bubble shows its name as "Captain…Th…" for a moment (lanes 88 and 90). Not seen here; with 9 opponents that set-up is still not in the list of `dock`.
- The storm text on bubbles in 2D (`overlaps`) did not come up here; its cause is still not known.
- Lane 91 is not in.
- The other leftovers of lanes 80 to 90 still hold.

## Merging
- Lane 91 is being merged into the lane 89 line by another lane. When the two meet, keep everything in the table above.
- `keepTime` reads `hsIs`; `hsShown` must not come back. Keep the test for `hs3d-emote-in` in `keepWords`, `hsIs = ''` in `layoutPopups`, the fade line in `keepTime`, the 4 px in `rest`, the 1 px in `stays` and `cards` in `dock.cjs`.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
