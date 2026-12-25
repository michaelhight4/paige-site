# Lane 31 notes: the "+10!" sign clear of the 2D seats (branch cc/hs-lane31-plus10-sign-1225)

Cut from lane 28 at 907339605. Lanes 27 and 29 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- No seat lies on the "+10!" sign any more: 1 to 9 opponents, 13 screen sizes, also with long names.
- The fault was wider than noted. Measured with the new check, lane 28 fails with every number of opponents, on low phones (568x320 to 932x430), on small upright ones, and by 2 to 5 px at 1024x768 and 1366x768.

## Causes and changes
| Cause | Change |
|---|---|
| The place of the sign had a low weight (0.3) in `place()` | It is kept free like the piles. "Take +10" keeps the low weight |
| The sign was measured too small: the game enlarges it with the stack (`--heat`, full from +12 on) and lets it pulse by 8 % | Measured at its largest (`comingAndGoing`) |
| Its place was measured once, while the table could still move after a turn of the phone | Measured anew for the first 1.5 s, like the other places |
| It lies on the piles, so `crowd()` would have counted that room twice and made 9 seats at 320x568 too small | `crowd()` leaves it out |
| The sign broke into two lines on narrow phones | One line; 20 px print under 375 px width (`seats/seats.css`) |
| On higher screens it stood close under the cards of the seat opposite | 6 px lower from 521 px height on, except under 375 px width |

Files: `heapstorm/seats/seats.js`, `heapstorm/seats/seats.css`. Version value `20261225mg31` in all 13 places that had `mg28`; `MODEL_V` unchanged.

## Checks extended
- `open_seats.cjs`: puts "+10!" at its largest and "Take +10" on the table, plain and with long names. No part of a seat may lie on them.
- `take.cjs`: with a real stack, no picture, name, card or count of a seat on the sign. New set-up 568x320 with 5 opponents and +10.

## Results (headless Chromium, final code)
| Check | Lane 28 code | Now |
|---|---|---|
| `open_seats`, extended (702 cases) | fails for all 9 numbers of opponents | passed |
| `take`, extended (13 set-ups) | 3 tried: 568x320 with 4 opponents fails, 568x320 with 5 and 667x375 with 3 pass | passed |
| `overlaps` (9 sizes), `dock` (9 set-ups), `hand` (14 sizes, without safe areas), `tv`, `chairs` | not run here | passed |

An earlier `dock` run ended with crashed browser pages in 5 set-ups, while 6 `dock` pages and two other checks ran at the same time. With fewer at once all 9 passed.

Visual rules: proportions by `chairs`; two cards of your own hand in one plane by `hand`, other meshes were not changed; overlaps by the checks above; the forced draw by `take`.
Not run: `reveal`, `effects`, `menus`, `tags`, `store`, `buttons`, `game`, `contact`, `seats`, `hand` with safe areas, and `take` at 320x568 with 5, 7 and 9 opponents (the hint fault noted by lane 28). Not tested: a real phone, Safari, online matches.

## Decisions
- [BOT-DECIDED] How to keep the sign free? Options: a higher low weight, or always free like the piles. Always free: a weight only makes the overlap rarer.
- [BOT-DECIDED] Only the sizes in the leftover, or all? Options: 568x320 and 667x375, or one rule for every size. One rule: the fault was on other sizes too, and it is simpler.
- [BOT-DECIDED] Which size of the sign counts? Options: that of the present stack, or the largest. The largest: seats do not move when the stack grows.
- [BOT-DECIDED] "Take +10" always free as well? Options: yes, or leave the low weight. Left: no seat lies on it in any case, and lane 27 works on its place.
- [BOT-DECIDED] The sign on narrow phones? Options: two lines, one line at 28 px, or one line at 20 px. 20 px: 28 px in one line reached across the number of the top card.
- [BOT-DECIDED] The cards of the seat opposite on higher screens? Options: a smaller seat, or the sign 6 px lower. Lower: most seats there keep their full shape.
- [BOT-DECIDED] Version value? Options: keep `mg28`, or a new one. New: the files changed, and browsers would keep the old ones.
- [BOT-DECIDED] No co-author line in the commit. Options: the tool's usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Some tables now use the next smaller seat shapes, to make the room: one card instead of the fan at 360x640 (1 and 4 opponents), 375x667 (2 and 5), 667x375 (2) and 1024x768 (1 and 5; it differed between runs); at 568x320 with 6 the count beside the picture, with 7 also no points.
- The sign still covers part of the top card, on low phones part of its number. That is the game's own place for it and was so before.
- "Take +N" on part of the colour label: lane 27.
- The other leftovers of lane 28 still hold.

## Merging
- Lane 27 changes "Take +N" and the hint: run `take`, `open_seats`, `overlaps` and `dock` after a merge. The version value will conflict; take a new one.

Screenshots: `qa_shots_lane31/`.
