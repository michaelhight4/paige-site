# Lane 47 notes: two-digit rounds and games in the 3D scores (branch cc/hs-lane47-two-digit-scores-1225)

Cut from lane 45 at dca854d11. Closes its leftover "two-digit rounds and two-digit games together with 24-letter names". Not merged into lane 44. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 3D at 568x320 with safe areas and 6 opponents, round end: all seven scores are in view without scrolling, also with scores such as "1507 / 1,000 pts · 22 rounds · 16 games" and names of 24 letters. This holds alone, after a reveal, with bubbles, and when you win.
- Where the full text is too wide, all rows show "1507 pts" in place of "1507 / 1,000 pts". Points, rounds, games and names stay whole.
- `dock` and `overlaps` pass on the final code.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `fitScores`: new print `4` (shorter points), only in the shapes `3c` and `ct`, only when print `3` is too wide. New `shortScores`: makes the shorter text. New `rowCuts`: the real heights of the score rows, used by `pairSizes` and `pairUp` |
| `heapstorm/3d/heapstorm-3d.css` | print `4`: shows the shorter text (`data-hs-short`) at 10.5 px |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | new cases, see below |

Cause 1: the points were 2 px wider than a column of `3c`, so the panel went back to one column and scrolled.
Cause 2: while a reveal was open, a score row could be cut in half. The code took all rows to be as high as the first, but a row with a wrapped name is higher.

Version value: `20261225ls47` in all 13 places that had `ls45`. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (11 set-ups) | passed |
| `overlaps` (12 set-ups, and 320x568 with 9) | passed. Known note, not from this lane: 2D at 568x320 with 6 opponents, win text on a score row |

New in `dock`:
- Both 6-opponent set-ups at 568x320 also run with two-digit rounds and games and over 1,000 points: after a reveal with the usual names; alone with the win text, during and after a reveal, and with bubbles with long names. With safe areas this gave 16 failures before the change.
- The shorter text has to show the same numbers as the game's text, on one line, inside its column, at 9.9 px or more.
- `ONLY=568x320sn6` runs one set-up (s: safe areas, n6: 6 opponents), so parts can run side by side.

Visual rules:
- Overlaps of bubbles, names, buttons and hand cards: covered by the checks above. The round end with long names was also looked at in two screenshots, not kept.
- Proportions of characters and chairs, z-fighting: no model, chair, card or mesh was changed. `chairs`, `hand` and the other checks were not run.

Not tested: a real phone, Safari, online matches. The round end in the checks is the game's own markup, put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] How do the points fit a column of `3c`? Options: print below 10 px, points on two lines, or shorter text. Shorter text: small print is hard to read, and there is no height for three more lines.
- [BOT-DECIDED] What is left out? Options: the goal ("/ 1,000"), or "rounds" and "games" as single letters. The goal: it is the same for everyone, and single letters would need explaining.
- [BOT-DECIDED] Shorter text in all rows, or only where a row is too wide? All rows of the panel, so that they read alike.
- [BOT-DECIDED] Shorter text in all shapes? Options: everywhere, or only in `3c` and `ct`. Only those two: they come last, the others show the full text.
- [BOT-DECIDED] How is the text shortened? Options: change the game's text, or show another text by CSS. By CSS: the game's own text belongs to React and stays as it is.
- [BOT-DECIDED] The row cut in half while a reveal is open? Options: leave it as a leftover, or use the real row heights. Real heights: the task asks for no cut row.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 3D, 568x320 with safe areas and 6 opponents: while a reveal is open, not all scores are in view; they come when it closes. As before.
- Same size, long names, bubbles on all six at once after a reveal: one bubble waits until there is room. As before.
- Names of 24 very wide letters (all "W") are wider than a column of `3c`; the panel then scrolls as before. Estimated, not tested. The longest name in the checks is "Captain Longname Thunder".
- Print `4` in the shape `ct` was only tried by hand on a copy of the panel; no case in `dock` needs it.
- Same size, long names with a reveal of 25 cards: not checked (14 cards are).
- The other leftovers of lane 42 (7 and more opponents, 667x375 with 8, swap choice with long names, 2D with 9) were not worked on.

## Merging
- Goes on top of lane 45; its merging advice still holds. In `pairSizes` and `pairUp`, `cuts` replaces `row`.
- Take one new version value for all, then run `dock` and `overlaps` again.
