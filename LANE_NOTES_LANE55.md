# Lane 55 notes: scores in view in 2D while a reveal is open (branch cc/hs-lane55-2d-reveal-scores-1225)

Cut from lane 53 at f5366dc05. Closes its leftover "2D at 568x320 with 6 opponents: while a reveal is open, only the winner and the buttons are in view, no scores". Lanes 51 and 54 are not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 2D at 568x320 with 6 opponents, no safe areas: all seven scores are in view while a reveal is open, with 3, 14 and 25 cards, two-digit scores, long names, bubbles, and when you win. One exception: you win and your own name is very long (see Leftovers).
- The same now holds with 3 and 4 opponents with safe areas and with 5 without. They had the same fault, nobody had noted it.
- When the reveal closes nothing moves.
- Not solved: 6 opponents with safe areas, and 7 to 9 opponents. These look as before.
- 3D is placed by the same code as before.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `pairSizes`: new round-end shape `3n`, 2D only, up to 350 px high. `pairUp`: when not all scores are in view in 2D, the seats close up so that `underPanel` (lane 50) can put the scores above a reveal in one low row; if that does not fit, the old layout is used. `layoutBubbles`: words wait when the name on a closed-up seat takes two lines |
| `heapstorm/3d/heapstorm-3d.css` | the rules of `3c` now count for every shape that starts with `3`; four lines for `3n` |
| `heapstorm/index.html` | version value `20261225rs55` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | stricter, see below |

Cause: beside the column of closed-up seats about 431x172 px are free. The reveal took about 109 px of the height, and `3c` is 520 px wide. `3n` is `3c` in two columns: 412 to 440 px wide and 117 px high, with the 48 px reveal row below it.

New in `dock`:
- 568x320 in 2D: the scores may not scroll or be left out during a reveal, with up to 6 opponents (safe areas: up to 5).
- Two more set-ups in the list: 5 opponents, and 4 with safe areas, both 2D only.
- 2D long names with a round end and a reveal of 3, 14 and 25 cards, with bubbles, and closed again.
- In `3c` and `3n`: no words of the scores under a button.

## Checks (headless Chromium, in parts side by side)
| Check | Result |
|---|---|
| `dock` (14 set-ups) | 13 passed. 320x568 with 4 opponents failed once, see below |
| `open_seats` (1 to 9 opponents, 702 cases) | passed |
| `overlaps` (16 set-ups and 320x568 with 9, both views, 26 cases each) | passed. Notes: some late bubbles wait for the win text at 568x320 with 6 and 9, and at 320x568 with 9 |
| `take` (26 set-ups, both views) | passed |

- The one failure: 3D, "with emoji words missed: NO WAY, seen for 494 ms". The 3D part then passed 3 of 3 on this code and 3 of 3 on lane 53's code. It looks like timing on a busy PC; the cause was not traced.
- The new `dock` on lane 53's code fails in all four 2D set-ups at 568x320 (3, 4, 5 and 6 opponents) with "no scores in view". So the check does see the fault.
- It also showed an older overlap there: with 3 to 5 opponents and long names, words lay on the second line of a name. Fixed here.
- Extra, with a script that is not kept: a reveal that opens after the scores, and one that is still flipping ("Skip"): the same good layout. 7, 8 and 9 opponents: the panels stand as on lane 53, in one case (8 opponents, 14 cards) the tiles in the reveal differ by a few px.
- In the low row the smallest card numbers are 9.0 px, with 25 cards (limit of the check: 8.5).

Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round. Two pictures were looked at, none are kept.

## Decisions
- [BOT-DECIDED] Where does the room for the scores come from in 2D? Options: scroll, points on the seats, fewer facts in the scores, or lane 50's low reveal. The low reveal: it is there already, scores and names stay whole, and nothing moves when it closes.
- [BOT-DECIDED] Which shape for the scores? Options: `3c` with smaller print, one line per player, or `3c` in two columns. Two columns (`3n`): the print stays at 10 px or more, and it uses the CSS of `3c`.
- [BOT-DECIDED] The three buttons are too wide beside the seventh score? Options: a row of their own, shorter words, or smaller print. Smaller print (12 instead of 13 px) and less edge; they stay 44 px high.
- [BOT-DECIDED] Only with 6 opponents? Options: only there, or wherever not all scores are in view. Wherever: only in 2D and up to 350 px high. It also mends 3, 4 and 5 opponents.
- [BOT-DECIDED] Smaller cards in the reveal? Options: larger cards without scores, or tiles with all scores. Tiles, as lane 50 chose in 3D.
- [BOT-DECIDED] Words over a two-line name on a closed-up seat? Options: leave it as older, smaller print, or wait. Wait: it is already so on one-line seats, and the words are shown later for their full time.
- [BOT-DECIDED] 6 opponents with safe areas? Options: print below 10 px, buttons under 44 px, or the old layout. The old layout: about 10 px of height are missing.
- [BOT-DECIDED] The single failure in `dock`? Options: change the test, or repeat it on both codes. Repeat: it did not come back.
- [BOT-DECIDED] More checks than the four? Options: more, or the four. The four, as the task names them.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 2D, 568x320 with safe areas and 6 opponents: still no scores while a reveal is open. After it closes the list still scrolls.
- 2D, 568x320 with 7 to 9 opponents: the same.
- 2D, 568x320, you win with a very long name of your own (seen with 24 letters, the most the game takes): the winner's line takes two rows and the bonus points a third, so the old layout without scores is used until the reveal closes.
- `dock`, 3D at 320x568 with 4 opponents: "words missed" came up once.
- Lanes 51 and 54 have to be merged when they are finished. The other leftovers of lane 53 still hold.

## Merging
- In `pairSizes` keep `3n` for 2D; `solve` in `pairUp` skips it on purpose, only `underPanel` uses it.
- A new round-end shape that starts with `3` gets the CSS of `3c`.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats` and `take`.
- Times in parts side by side: `dock` about 4 minutes, `overlaps` and `take` under 2 each; `open_seats` ran beside `dock` and was not timed alone.
