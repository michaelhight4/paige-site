# Lane 74 notes: names during a round at 10 px or more (branch cc/hs-lane74-round-names-1225)

Cut from lane 72 at e3ab0ff70. Closes the first leftover of lane 72. No other lane was merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 2D at 568x320 during a round, 5 to 7 opponents, with and without safe areas: names of 16 to 24 letters are whole and 10 px or more on the open seats, beside a reveal, in the swap choice and beside the picker.
- One exception: 24 times "M" or "W" beside picker and reveal together, on a one-line card: whole, but 8 to 8.5 px.
- The cards of the reveal, the swap choice, the scores and the hand keep their size. The names got their room from the small cards themselves.
- 7 opponents with safe areas: a reveal or the picker no longer covers seat pictures and card counts. That fault was older, and also there with short names.

| 568x320 | Before | Now |
|---|---|---|
| Closed-up seats beside a reveal or picker, 16 to 24 letters | 7.5 px | 10 px |
| Swap choice, 16 to 24 letters | 8.5 px | 10 px (12 px with 5 opponents and no reveal) |
| Open seats, 16 to 18 letters | 9 to 9.5 px | 10 px |
| Open seats, 24 letters | 7.5 to 9.5 px | 10 px |
| 24 letters in capitals | 7.5 px, some cut | 10 px, whole |

Where a name is still too long for two lines at 10 px, its letters get narrower at full height: about 0.7 to 0.9 of their width with 24 letters, down to 0.6 in capitals, 0.5 for 24 times "M" or "W".

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `fitNames` (closed-up seats) and `fitPlates` (open seats): 10 px, then two lines, then narrower letters (`narrow`). The old check of the height took two lines of 9 px for too high, so names shrank to 7.5 px for no reason; now lines are counted (`linesOf`). `smallNames` also counts names on two lines, so the round end looks as in lane 72. `layoutReveal` and `layoutPicker` try lower seat cards (28 px, then 22 px) before they cover a seat |
| `heapstorm/3d/heapstorm-3d.css` | two lines of 10 px in the same card height; `--hs-nk` and `--hsd-k` = width of the letters. The game's round plate corners cut the first letter on closed-up seats: gone there |
| `heapstorm/index.html` | version value `20261225sn74` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | new part `names` (`roundNames`): a round with long names and with capitals, with reveal, swap choice, picker and bubbles, for 5 to 7 opponents. At 320 px height a name under 10 px, too narrow or wider than its plate is a fault |
| `tools/meshy_rig/qa/open_seats.cjs` | a long name under 10 px is a fault, on all 13 sizes |

## Checks (headless Chromium, in parts side by side)
| Check | Result |
|---|---|
| `dock` (all 26 set-ups) | passed |
| `overlaps` (16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents, 702 cases) | passed. With 1 opponent the match did not start in time on the busy PC; run again alone, passed |
| `take` (26 set-ups, both views) | passed |
| `tags` (208 cases), `tv` (8 of 10 sizes, not 1920x1080 and 3840x2160) | passed; the TV shares the code for names |

- The new `names` part with lane 72's code fails with 5, 6 and 7 opponents, as it should.
- Two rules of `dock` were made to fit: the box of the letters counts only as far as the plate reaches (it is 1 px higher than what is seen), and "heading only" is a note in the swap choice with 7 opponents (see leftovers).
- Not run: `hand`, `chairs`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Some pictures were looked at, none are kept.

## Decisions
- [BOT-DECIDED] Where does the room for 10 px come from? Options: wider seat cards, a smaller reveal, the count on the picture, or two lines of 10 px with narrower letters. The last one: cards and reveal keep their size, and nothing has to move.
- [BOT-DECIDED] Break a name inside a word, or make the letters narrower? Options: always one of them, or a limit. A limit: whole words down to 0.68 of the usual width, below that the name breaks inside a word and the letters stay wider.
- [BOT-DECIDED] Only at 568x320, or everywhere? Options: a special case for low phones, or one rule. One rule for all sizes and the Same Room TV: simpler, and `open_seats`, `dock` and `tv` pass.
- [BOT-DECIDED] Short names of 9 px on open seats too (the game's own size with 7 players and more)? Options: leave them, or 10 px as well. 10 px as well: else short names would be smaller than long ones at the same table.
- [BOT-DECIDED] Round end: names on two lines are 10 px now, so keep the scores in the panel? Options: panel again, or on the seat cards as in lane 72. As in lane 72: names there are 11 px on one line.
- [BOT-DECIDED] 7 opponents with safe areas, a reveal covers seats? Options: a leftover, or lower seat cards. Lower seat cards, only where a seat would be covered otherwise: the taller plates made this older fault worse, and the lower cards existed already.
- [BOT-DECIDED] 24 times "M" or "W" on a one-line card? Options: still narrower letters, or smaller print. Smaller print: under half their width they cannot be read, and nobody is likely to have that name.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 2D at 568x320 with 7 opponents: the swap choice with an open reveal shows only the heading of the reveal, no cards. Not new, also with short names.
- 8 and 9 opponents during a round: `open_seats` checks the open seats, but reveal, swap choice and picker with long names were not checked there at 568x320.
- Lanes 67 and 70: the swap list at 844x390 with 9 opponents, very narrow letters for 24 times "M" or "W", and a wider system font are unchanged.
- Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round.

## Merging
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
