# Lane 83 notes: the swap list at 844x390 with 9 opponents (branch cc/hs-lane83-swap-list-844-1225)

Cut from lane 82 at 4a98d6271. Closes the leftover of lanes 67, 70 and 74 about the swap list. No other lane was merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
Table view (3D) at 844x390, 9 opponents, "7 played, pick a player to swap".

| | Before | Now |
|---|---|---|
| Names of 24 letters, a reveal open | The list scrolled, its last row was cut off (with and without safe areas), buttons 45 to 56 px high | All nine players in view, buttons 44 to 46 px high, names 10 or 11 px |
| The same in capitals | Scrolled with safe areas, words broken in two, buttons 56 to 68 px high | All in view, 10 px; only 24 times "M" or "W" is broken |
| The game's own short names | All in view, 12 or 13 px | The same as before |

- Where names are long, the buttons say "Captain Longname (7)" instead of "⇄ Pick Captain Longname (7)". The title of the list says what to do.
- The 2D view was fine at this size: there the seat cards are the Pick buttons, names whole and 10 px or more. It is unchanged, and now checked.
- An older crash is mended too: 2D, 568x320, 8 or 9 opponents, long names, swap choice with a reveal of 1 card. The layout stopped with an error in every frame, and the panels lay on the seats.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `fitPicks`: the short label and narrower letters (`writePicks`, `clearPicks`). `pairSizes`: two compact list shapes, `tn` (four columns, 400 or 360 px) and `tm` (three columns, 304 px), with the title in the grid (`titleCells`). `pairUp`: uses them only when the usual shapes do not show the whole list or leave the reveal cards under 28 px. `fitLow`: a row is never wider than its place (the crash) |
| `heapstorm/3d/heapstorm-3d.css` | the short label (`data-hs-names`, drawn from `data-hs-name`), and the shapes `tn` and `tm` beside `t` |
| `heapstorm/index.html` | version value `20261225ps83` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | new parts `swap0`, `swap1`, `swap2` (own names, 24 letters, capitals): the swap choice in both views, alone, with reveals of 1 to 25 cards, with bubbles, and after the reveal. Six new set-ups. `names`: also a reveal of 1 card |

## Checks (headless Chromium, ten processes side by side)
| Check | Result |
|---|---|
| `dock`, its 36 set-ups | 35 passed. 430x932 with 9 failed once: "3D turned: layout does not come to rest" ¹ |
| `dock`, parts `swap1` and `swap2` at 844x390 with 7 and 8 opponents (3 set-ups, not in its list) | passed |
| `overlaps` (16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents) | passed |
| `take` (26 set-ups) | passed |
| `tv` (9 of 10 sizes, not 3840x2160) | passed |

¹ Repeated five times: 1 of 5 failed, with lane 82's code 2 of 5. Lane 40 has it in its notes too. No swap list is open in that case. 844x390 with safe areas had the same fault once in an earlier run ("2D turned back"), then passed 3 of 3.

- With lane 82's code the new parts fail at 844x390, as they should: the list scrolls and words are broken.
- The reveal of 2 to 12 cards from lane 82 still closes the seats up (part `names`, 9 opponents, safe areas).
- Not run: `hand`, `chairs`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`, `tags`. A few pictures were looked at, none are kept.

## Decisions
- [BOT-DECIDED] How do long names fit in the list? Options: higher buttons (the list scrolled), wider ones (small cards in the reveal), or less text. Less text: "Name (7)", down to 10 px. The name is what the player looks for.
- [BOT-DECIDED] The short label on all buttons, or only on those with long names? Options: both. On all: one list with two kinds of labels is harder to read.
- [BOT-DECIDED] When does "⇄ Pick" go? Options: only when 10 px does not fit, or already below 12 px. Below 12 px: larger names are worth more than the word.
- [BOT-DECIDED] Names still too wide at 10 px? Options: cut them, smaller print, or narrower letters. Narrower letters, only on those buttons, to 0.66 of their width; then a break inside the word (only 24 times "M" or "W" needs it). The same limits as on the seat cards (lane 74).
- [BOT-DECIDED] The compact shapes always, or only when needed? Options: both. Only when needed: with short names they made the cards of the reveal smaller (29 px instead of 44).
- [BOT-DECIDED] Whole list or larger cards in the reveal? Options: both. The whole list, as long as all cards stay in view. A list that scrolls is still better than a reveal with its heading only.
- [BOT-DECIDED] The crash in `fitLow` is not part of the task. Options: note it, or mend it. Mended: it is one expression, and only cases that stopped with an error change.
- [BOT-DECIDED] Smaller phones with 9 opponents in the table view (see Leftovers)? Options: solve them here, or note them. Noted: the task names 844x390.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 844x390 with safe areas and names in capitals: the name tags take four rows, so the cards of a reveal beside the list are small tiles (22 px for 12 or 14 cards, 16 px for 25). All are in view and their numbers can be read.
- Table view, long names, 8 or 9 opponents on 320x568, 360x640, 568x320 and 667x375: the list can still scroll, and on 320x568 and 568x320 with safe areas bubbles and name tags can lie under a panel. All of it is older. Compared with lane 82 at five of these set-ups: the names in the list are whole now, the list scrolls as often or less, and there are no more overlaps, except one more bubble at 360x640 with 9. With 568x320, 8 opponents and safe areas the whole list costs card size: the numbers of a reveal of 25 are 8 px.
- 2D, 320x568 with safe areas, 9 opponents, long names, swap choice with a reveal of 1 or 3 cards: panels lie on each other. The same in lane 82, not looked into.
- A screen reader may read a short label together with the full one.
- The other leftovers of lane 82 are unchanged (a reveal of 1 card with open seats, very narrow letters for 24 times "M" or "W", a wider system font). Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round.

## Merging
- In `pairSizes`, `solve` skips `t` always and `tn`, `tm` unless `compact` is set; `underPanel` uses `t` only. `titleCells` has to run again for the chosen shape.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
