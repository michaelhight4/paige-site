# Lane 61 notes: all scores in view in 2D on 568x320 with 7, 8 and 9 opponents (branch cc/hs-lane61-2d-seven-scores-1225)

Cut from lane 57 at c0af96df1. Closes the first leftover of its notes. No other lane was merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 2D at 568x320 with 7 opponents and safe areas, and with 8 and 9 opponents with and without them: all scores are in view, with and without a reveal. Nothing scrolls, and nothing moves when the reveal opens later or closes.
- There each opponent's score stands on their own closed-up seat card, under the name. The panel keeps your score, the winner's line, the bonus points and the buttons.
- Up to 6 opponents with safe areas, and 7 without, look as in lane 57.
- Also mended: after the phone was turned to portrait and back, the scores could stay in the wrong shape (also with 6 and 7 opponents).

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | New `scoresOnSeats` (shape `3s`), called in `pairUp` only when `3n` and `3l` do not fit. Its helpers: `matchScores` (which row belongs to which seat), `writeScores` (puts the text on the seat), `ptsCut` (is it too wide). `fitNames`: names on these cards stay on one line, down to 7.5 px. `layoutPrompt`: places the scores again when the hand or the buttons have moved since (`aroundOf`); the panel does not grow under `3s`. Win text: see Decisions |
| `heapstorm/3d/heapstorm-3d.css` | a block for `3s` and for seats with `data-hs-pts`; the low reveal row of `3l` counts for `3s` too |
| `heapstorm/index.html` | version value `20261225ss61` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | stricter, see below |

How the space is used: seat cards of 23 px in two columns of four on the left, the panel on the right, a ninth card above the panel, and the reveal in one row of 46 px below. That row stays free without a reveal.
Score text is 10 px on the cards and at least 10 px in the panel. The buttons are 44 px high; their print is 11 px in this shape (12 px in `3l`).

New in `dock`:
- 568x320 in 2D: all scores in view with every number of opponents that is tested (3 to 9).
- Five more set-ups (`end2D`, the round end in 2D only): 7 with safe areas, 8 and 9 with and without.
- Shape `3s`: each score is there once, on the right player's card, whole, at 10 px, and with no bubble on it.
- In all `end2D` set-ups: the phone turned and back. With 7 and more: the win text while a reveal is open.

## Checks (headless Chromium, in parts side by side)
| Check | Result |
|---|---|
| `dock` (21 set-ups) | passed |
| `overlaps` (16 set-ups and 320x568 with 9) | passed. Some late bubbles wait for the win text at 568x320 with 6, and at 320x568 with 9 |
| `open_seats` (1 to 9 opponents, 702 cases) | passed |
| `take` (26 set-ups, both views) | passed |

- `overlaps` first failed at 568x320 with 8 and 9: the win text was left out while bubbles filled the free row. Mended: bubbles make way for it. After that only the set-ups it can touch were run again: `dock` with 7, 8 and 9 opponents on 568x320, `overlaps` with 6 to 9 there, 844x390 and 320x568 with 9.
- Extra, with a script that is not kept: scores in the game's order, knocked-out players, equal names, "wins the game" with a name of 24 letters and bonus points, a reveal that opens after the scores, and 45 cards. Passed for 7 (safe areas), 8 and 9.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. A few pictures were looked at, none are kept.
- Times in parts side by side: `dock` 4.5 minutes, the other three together 3.5.

## Decisions
- [BOT-DECIDED] Where do 8 to 10 scores go when seats, scores and reveal do not fit beside each other? Options: lines closer still, print below 10 px, seats hidden, or each score on the player's seat card. On the seat card: the name is there already, so it is not shown twice, and nothing has to be covered or left out.
- [BOT-DECIDED] The new shape for all numbers of opponents? Options: everywhere on low phones, or only where lane 57's shapes do not fit. Only there: 6 with safe areas and 7 without keep their look.
- [BOT-DECIDED] The order of the seats? Options: up on the left and down on the right as before, or in reading order. Reading order, in playing order. The scores are therefore not sorted by rank there; the winner's score is yellow.
- [BOT-DECIDED] How is a row matched to a seat? The game gives rows no player id. Options: by position, or by name. By name, and by points among equal names, because the game sorts the rows. If a player has no row, the old layout is used.
- [BOT-DECIDED] Scores too wide for a card? Options: smaller print, two lines, or without the goal. "1045 pts" for "1045 / 1,000 pts" on all cards, as lane 57 does in the panel.
- [BOT-DECIDED] Button print in the narrow panel? Options: 12 px and narrower seat cards, or 11 px. 11 px: only then do two-digit rounds fit with safe areas. The height stays 44 px.
- [BOT-DECIDED] The big win text while a reveal is open beside `3s`? Options: 9 px print over your score, over the reveal, or leave it out. Left out: there is no free place, and the panel shows the winner and the bonus points. Without a reveal it stands in the free row, and bubbles make way for it.
- [BOT-DECIDED] The wrong shape after the phone is turned? Options: a leftover, or mend it. Mended, because it brought the scrolling list back.
- [BOT-DECIDED] The 9 px win text with 7 opponents without safe areas and an open reveal (lane 57's leftover, now tested)? Options: change that shape, or accept it in `dock`. Accepted, only while a reveal is open: that result was to be kept.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Names of 24 letters are as small as 7.5 px on the score cards (the same limit as before on closed-up seats).
- With 9 opponents and safe areas, some word bubbles wait until the panels close, then show for their full time.
- A wider system font, or a longer button text, can make a score too wide for its card. Then the old layout with the scrolling list comes back. Safe areas with two-digit rounds have about 2 px to spare.
- Screen readers: the opponents' rows in the panel are hidden in this shape, and their text comes from the CSS on the seats. Not tested with a screen reader.
- Older leftovers of lane 57 that were not touched: "avatar under emote-panel" with 6 opponents and safe areas, the swap choice with 7 opponents and a reveal, and the first letter of 24-letter names on one-line seats.
- Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round.

## Merging
- `3s` starts with 3 on purpose: many rules and checks read `^3`. Keep its CSS block after those of `3n` and `3l`.
- The row height `LEAST_ROW`, the 24 in `fitLow` and the `hs-low` rules now serve `3l` and `3s`: change them together.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats` and `take`.
