# Lane 70 notes: names in capitals on the score cards at 10 px (branch cc/hs-lane70-capital-name-size-1225)

Cut from lane 67 at 83c5d9108. Closes the first leftover of its notes. No other lane was merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 2D at 568x320, scores on the seat cards (7 opponents with safe areas, 8 and 9 with and without): every tested name of 24 letters in capitals is now 10 px and whole.
- The print is full height, but the letters are narrower where the name is too long:

| Name | Before, safe areas / without | Now | Width of the letters now, safe areas / without |
|---|---|---|---|
| CAPTAIN LONGNAME THUNDER | 8.5 / 9.5 px | 10 px | 0.86 / 0.97 |
| WILHELMINA THUNDERSTORMS | 8.5 / 9.5 px | 10 px | 0.85 / 0.96 |
| 24 times "M" | cut at 7.5 px | 10 px, whole | 0.57 / 0.64 |
| 24 times "W" | cut at 7.5 px with safe areas, not measured without | 10 px, whole | 0.53 / 0.60 |

- Cards, pictures, card counts, scores, buttons and hand keep their size and place. Names that fitted at 10 px before look the same.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `fitNames`: a new step after "letters closer together": `data-hs-wide="c"` with the width of the letters in `--hsd-k`, not under `NARROW` (0.5). Only a name that needs less than that would still get smaller print. `undock` removes `--hsd-k` |
| `heapstorm/3d/heapstorm-3d.css` | the rule for `data-hs-wide=c`, after the one for `b` |
| `heapstorm/index.html` | version value `20261225cn70` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | the score cards also with names in capitals and 24 times "M" and "W": alone, and with 12 cards, KO, bubbles and a reveal. New faults: a name wider than its place, and letters under 0.8 of their width (not for "M" and "W" only) |

## Checks (headless Chromium, in parts side by side)
| Check | Result |
|---|---|
| `dock` (21 set-ups) | 20 passed. 568x320 with safe areas and 9 opponents failed once with "2D bubbles after round end: only 6 bubbles", then passed 4 times of 4 |
| `overlaps` (16 set-ups and 320x568 with 9) | 16 passed. 568x320 with 8 opponents failed once with "storm text on bubble" (an empty storm text), then passed 4 times of 4 |
| `open_seats` (1 to 9 opponents, 702 cases) | passed |
| `take` (26 set-ups, both views) | passed |

- The cause of the two single failures was not found. Both came while six parts ran at once, and in cases without long names, which this change does not touch. Lane 67's code did not show them in 4 runs each either.
- The new `dock` on lane 67's code with 9 opponents and safe areas: fails with 8.5 px, and with "M" and "W" cut at 7.5 px, as it should.

- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. One picture was looked at, none are kept.

## Decisions
- [BOT-DECIDED] How do capitals get 10 px? Options: a second line for the name, no picture, a condensed font, or narrower letters. Narrower letters: the score ("1122 pts · 27 rounds · 11 games") fills the second line, the picture shows who it is, and the system font has no condensed form on every device.
- [BOT-DECIDED] For which names? Options: all long names, or only those that do not fit after the steps of lane 67. Only those: the other names keep their look.
- [BOT-DECIDED] How narrow may the letters get? Options: stop at about 0.8 and print smaller after that, or go on to 0.5. 0.5: 24 times "M" or "W" is then whole at 10 px instead of cut. Such names are hard to read either way.
- [BOT-DECIDED] What does `dock` accept as narrow? Options: any width, or a limit. At least 0.8 for the names made of words, so that a later change cannot squeeze them without notice.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The two single failures in `dock` and `overlaps` (see Checks).
- 24 times "M" or "W" is whole at 10 px, but the letters are about half as wide as usual.
- A wider system font makes the letters narrower still; under 0.5 the print gets smaller than 10 px again.
- The other leftovers of lane 67 are unchanged (7 opponents without safe areas, the swap list at 844x390 with 9 opponents, "Take moves" in `take`, not seen this time). Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round.

## Merging
- Keep the `data-hs-wide=c` rule after the one for `b`, and the whole block after the `data-hs-pts` rules.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps` and `open_seats`.
