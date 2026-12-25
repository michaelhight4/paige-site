# Lane 72 notes: names with 6 opponents at 10 px or more (branch cc/hs-lane72-six-opponents-names-1225)

Cut from lane 71 at 372966efc. Closes the first leftover of lane 71. No other lane was merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 2D at 568x320, round end, 6 opponents: every tested name is now whole and 10 px or more, with and without safe areas, also with 12 cards in hand, KO, bubbles or an open reveal.
- When a name on the closed-up seats would be under 10 px, the scores stand on the seat cards, as lane 71 did for 7 opponents. The rule no longer looks at the number of opponents, so 3 to 5 gain too: they had the same 7.5 px.
- When all names fit at 10 px beside the panel, nothing changes.

| Name, 6 opponents without safe areas | Before | Now |
|---|---|---|
| 16 letters ("Captain Longname") | 7.5 px | 11 px |
| 24 letters ("Captain Longname Thunder") | 7.5 px | 11 px |
| 24 letters, 12 cards in hand | cut at 7.5 px | 11 px, whole |
| 24 letters in capitals | not checked | 10 px, whole, letters 0.96 of their width or more (only 24 times "M" or "W": 0.6) |

With safe areas 24 letters are 10 px, in capitals 0.85 of their width or more ("M" or "W": 0.53).

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `pairUp`: `scoresOnSeats` is now tried whenever a name on the closed-up seats is under 10 px (`smallNames`), also when all scores fit in the panel. If it does not fit, the layout is as before |
| `heapstorm/index.html` | version value `20261225sn72` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | the fault "name under 10 px on a closed-up seat at the round end" now counts for any number of opponents at 320 px height. 12 cards, KO and capitals also run with 6. New: the win text with long names, with and without a reveal; the set-up 568x320 with 5 opponents and safe areas |

## Checks (headless Chromium, four parts side by side)
| Check | Result |
|---|---|
| `dock` (22 set-ups) | passed |
| `overlaps` (16 set-ups and 320x568 with 9) | passed. Some late bubbles wait for the win text at 568x320 with 6, and at 320x568 with 9, as before |
| `open_seats` (1 to 9 opponents, 702 cases) | passed |
| `take` (26 set-ups, both views) | passed |

- The stricter `dock` with lane 71's bridge fails at 568x320 with 3, 4, 5 and 6 opponents, as it should: names of 7.5 px, and cut names with 6. The win text cases were added after that run.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Two pictures were looked at, none are kept.

## Decisions
- [BOT-DECIDED] Where does the room for the names come from? Options: narrower letters on the one-line seats, the count on the picture there, or the scores on the seat cards. The scores on the seat cards: this layout exists, is checked, and has room for 24 letters.
- [BOT-DECIDED] Only 6 opponents, or any number? Options: a limit of 6 and more, or no limit. No limit: 3 to 5 had the same fault, and the code gets simpler.
- [BOT-DECIDED] Always, or only for long names? Options: always score cards, or only when a name would be under 10 px. Only then: short names keep their look. The price: the layout depends on the names, and some bot names need it too ("Bot Thunder" was 8.5 px).
- [BOT-DECIDED] What if the score cards do not fit? Options: no closed-up seats, or the layout as before with small print. As before: all scores stay in view.
- [BOT-DECIDED] Small names in the other pop-ups too? Options: change them here, or leave them. Left: the leftover is about the round end, and no scores can be moved there. See below.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 2D at 568x320 during a round, measured with 5 to 7 opponents without safe areas and names of 16 letters and more: 7.5 px on the closed-up seats beside an open reveal, and 8.5 px in the swap choice (5 opponents: only with a reveal). On the open seats they are 9 to 9.5 px, with 24 letters 7.5 px. Not new, `dock` does not count it as a fault.
- Lanes 67 and 70: the swap list at 844x390 with 9 opponents, very narrow letters for 24 times "M" or "W", and a wider system font are unchanged.
- Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round.

## Merging
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats` and `take`.
