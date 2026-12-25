# Lane 67 notes: long names on the score cards at 10 px or more (branch cc/hs-lane67-score-name-size-1225)

Cut from lane 61 at 7a523aa52. Closes the first leftover of its notes, except for names in capitals (see Leftovers). No other lane was merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 2D at 568x320, scores on the seat cards (7 opponents with safe areas, 8 and 9 with and without): the tested names of 24 letters are now 10 px with safe areas and 11 px without. Before: 7.5 to 9 px.
- The cards, the panel, the scores, the buttons and the reveal keep their size and place. Nothing scrolls.
- Only cards with a name that is too long look different: the card count ("× 7") stands on the lower edge of the picture instead of beside the name. For a player who is out, the KO sign stands there.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `fitNames`, only for cards with a score. In this order: print down to 10 px; the count makes room (`data-hs-wide`); letters closer together (`data-hs-wide="b"`); only then print under 10 px, down to 7.5 as before. `undock` removes the mark |
| `heapstorm/3d/heapstorm-3d.css` | a block for `data-hs-wide`, after the rules for `data-hs-pts` |
| `heapstorm/index.html` | version value `20261225nz67` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | stricter, see below |

Cause: the count stood in the row of the name. "Captain Longname Thunder" needs about 131 px at 10 px print. A card with safe areas had 107 px for it, and has 129 now; without safe areas 123, and now 145.

New in `dock`, for the score cards:
- Every name is 10 px or more, with two different names of 24 letters.
- Count and KO sign are on their card, and not on the name or the score.
- A case with 12 cards in hand and players who are out, with and without a reveal and bubbles.

## Checks (headless Chromium, in parts side by side)
| Check | Result |
|---|---|
| `dock` (21 set-ups) | passed, two of them after a correction of the check (below) |
| `overlaps` (16 set-ups and 320x568 with 9) | passed. Some late bubbles wait for the win text at 568x320 with 6, and at 320x568 with 9 |
| `open_seats` (1 to 9 opponents, 702 cases) | passed |
| `take` (26 set-ups, both views) | 25 passed. 844x390 with 5 opponents failed once with "Take moves", then passed 6 times of 6; lane 61's code passed 6 of 6 too. The cause was not looked for; this change does nothing without a round-end panel |

- `dock` first failed in two set-ups because of its new cases, not because of the cards: the longer test name was also used in the table view at 844x390, and the case with 12 cards also ran with 7 opponents without safe areas (see Leftovers). Both are now used only where the score cards are, and these set-ups passed.
- The new check on lane 61's code with 8 opponents and safe areas: fails with names of 7.5 and 8 px, as it should.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Two pictures were looked at, none are kept.

## Decisions
- [BOT-DECIDED] Where does the room for long names come from? Options: names on two lines, wider cards, no picture, or the count on the picture. The count on the picture: two lines of 10 px do not fit in the height, wider cards take room from the 44 px buttons, and the picture shows who it is.
- [BOT-DECIDED] The count on the picture on all cards? Options: on all, or only where the name is too long. Only there: short names keep the look of lane 61.
- [BOT-DECIDED] With safe areas 2 to 3 px are still missing? Options: print of 9.5 px, thinner letters, or letters closer together. Closer together (-0.5 px instead of -0.2 px), only on those cards.
- [BOT-DECIDED] An emoji of a player lies on their picture, so for 3.5 seconds on the count too? Options: let it wait, move it, or accept it. Accepted: on other small cards bubbles cover the count as well, and name and score stay free.
- [BOT-DECIDED] The KO sign on cards with long names? Options: at the right end of the name as before, or on the picture. On the picture: it would cover the last letters now.
- [BOT-DECIDED] Names that do not fit even so? Options: cut them at 10 px, or smaller print as before. Smaller print: a whole name is worth more.
- [BOT-DECIDED] The cut name with 7 opponents without safe areas (see Leftovers)? Options: change that shape too, let `dock` fail, or note it. Noted: it has no score cards, and lane 61 has the same fault.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Names of 24 letters in capitals are still under 10 px: the two tested ones 8.5 px with safe areas and 9.5 px without. 24 times "M" is cut at 7.5 px, as before.
- 7 opponents without safe areas (scores in the panel, seats of one line): names there can still be under 10 px, and a name of 24 letters is cut on a seat when that player holds 12 cards. The same in lane 61. The new case of `dock` leaves this set-up out.
- 844x390 with safe areas and 9 opponents, table view: with the name "Wilhelmina Thunderstorms" the swap list scrolls while a reveal is open. This change does not touch it; not tried on lane 61's code.
- "Take moves" in `take`, seen once (see Checks).
- A wider system font can bring names under 10 px again.
- The other leftovers of lane 61 are unchanged. Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round.

## Merging
- Keep the `data-hs-wide` block after the `data-hs-pts` rules.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats` and `take`.
