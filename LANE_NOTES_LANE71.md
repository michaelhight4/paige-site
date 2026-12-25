# Lane 71 notes: names with 7 opponents at 10 px or more (branch cc/hs-lane71-seven-opponents-names-1225)

Cut from lane 70 at 3a71fc369. Closes the leftover of lanes 67 and 70 about 7 opponents without safe areas. No other lane was merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 2D at 568x320, round end, 7 opponents without safe areas: every tested name is now whole and 10 px or more.
- When a name would be under 10 px beside the panel, the scores now stand on the seat cards, as they already do with safe areas and with 8 and 9 opponents. The cards are then 172 px wide instead of 102.
- When all names fit at 10 px, nothing changes: scores in the panel, seats of one line.

| Name | Before | Now |
|---|---|---|
| 16 letters ("Captain Longname") | 7.5 px, two lines | 11 px, one line |
| 24 letters ("Captain Longname Thunder") | 7.5 px, two lines | 11 px, one line |
| 24 letters, 12 cards in hand | cut at 7.5 px | 11 px, whole |
| "Bot Thunder", with a reveal of 25 cards | 8.5 px | 10 px or more |
| 24 letters in capitals | already on the score cards, 10 px (lane 70) | the same |

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `pairUp`: with more than 6 opponents, when the shapes '3n' / '3l' leave a name under 10 px (new `smallNames`), it uses `scoresOnSeats`. If that does not fit, the panel shape is used as before |
| `heapstorm/index.html` | version value `20261225so71` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | the cases with 12 cards, KO and capitals now also run with 7 opponents without safe areas. New fault: a name under 10 px on any closed-up seat at the round end, 320 px high, 7 to 9 opponents |

Cause: beside the panel with all scores a seat card has only 102 px, and 44 to 51 px of it are left for the name.

## Checks (headless Chromium, four parts side by side)
| Check | Result |
|---|---|
| `dock` (21 set-ups) | passed |
| `overlaps` (16 set-ups and 320x568 with 9) | passed. Some late bubbles wait for the win text at 568x320 with 6, and at 320x568 with 9, as before |
| `open_seats` (1 to 9 opponents, 702 cases) | passed |
| `take` (26 set-ups, both views) | passed |

- The new `dock` with lane 70's bridge, 7 opponents without safe areas: fails with names of 7.5 px and cut names, as it should.
- The single failures lanes 67 and 70 saw did not come up in this one full run.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. One picture was looked at, none are kept.

## Decisions
- [BOT-DECIDED] Where does the room for the names come from? Options: narrower letters on the one-line seats, the count on the picture there, or the scores on the seat cards. The scores on the seat cards: on the narrow seats letters would need about half their width, and this layout exists and is checked already.
- [BOT-DECIDED] Always, or only for long names? Options: 7 opponents always with score cards, or only when a name would be under 10 px. Only then: short names keep the look they had. The price: the layout depends on the names, and with "Bot Thunder" on the size of the reveal too.
- [BOT-DECIDED] 6 opponents too? Options: the same rule there, or leave it. Left: the task is about 7, and with 6 the scores often fit beside the seats without this step.
- [BOT-DECIDED] What if the score cards do not fit? Options: no closed-up seats, or the panel shape with small print. The panel shape: all scores stay in view, as before.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 6 opponents at 568x320 (measured without safe areas): names of 16 letters and more are still 7.5 px on the one-line seats, and a name of 24 letters is cut when that player holds 12 cards.
- Lanes 67 and 70: the swap list at 844x390 with 9 opponents, very narrow letters for 24 times "M" or "W", and a wider system font are unchanged. The causes of their single failures were not looked for.
- Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round.

## Merging
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats` and `take`.
