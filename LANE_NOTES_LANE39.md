# Lane 39 notes: bubble on a character on small phones (branch cc/hs-lane39-bubble-character-1225)

Cut from lane 34 at b632ab641. Lanes 36, 37 and 38 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- 3D at 320x568 without safe areas, 9 opponents, 2 cards, a bubble on everyone, a raised card: bubbles now keep off the characters.
- Cause: not a lack of room. A bubble was put 1 px from a head, in the gap below the names. Then the character swayed up into it, and the bubble never looked for another place.
- `take`, `open_seats`, `overlaps` and `dock` pass on the final code.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js`, `layoutBubbles` | Room for swaying on all sides of a character, not only below. A smaller bubble (compact, down to 80%) comes before a closer place. If a character still sways into a bubble, that bubble looks for a place again (at most twice a second) |
| `tools/meshy_rig/qa/take.cjs` | The set-up of this lane (`320x568x9x10x2`) is in the list. A bubble may reach 2 px into a character's box, before it was 4 |

Lane 34's "Take +10" place (`layoutTake`) and its name row left of "2D View" (`layoutTags`) are untouched.
Version value: `20261225bc39` in all 13 places that had `ts34`. `MODEL_V` stays `20261224t2`.

## Finding the fault
Plain `take` did not show it in 12 runs, nor in 12 more runs with 6 extra rounds of bubbles each. A temporary script (not kept) then put random groups of 9 of the 23 bot characters at the table, with the bots' own words and emojis, and measured about 10 times a second for 2.3 seconds per group, with and without a raised card. An overlap counted from 0.2 s.

| Code | Groups | Bubble more than 4 px into a character's box | Deepest overlap of any length |
|---|---|---|---|
| Lane 34, before the script measured depth | 36 | 1 | not measured |
| Lane 34 | 20 | 0 | 4 px; 14 of 20 groups had some |
| Lane 39, the same 20 groups | 20 | 0 | 1 px; 3 of 20 groups |
| Lane 39, 20 other groups | 20 | 0 | 2 px; 2 of 20 groups |
| Lane 39, with safe areas, 2 and 7 cards | 20 | 0 | 2 px; 3 of 20 groups |

In the same groups no bubble touched another bubble, a name, a button, "Take +10" or the hand for 0.2 s, and none was smaller than 80%.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `take`, its list (24 set-ups, both views) | passed |
| `take`, the set-up of this lane, 12 more times | 12 of 12 |
| `overlaps`, its 12 set-ups and 320x568 with 9 | passed. Known note: 2D at 568x320 with 6 opponents, win text on a score row (lane 37). At 320x568 with 9, one 3D bubble waited until the win text was gone, as designed |
| `dock` (9 set-ups) | passed |
| `open_seats` | passed, 702 cases |

Visual rules: no model, chair, card or button was changed, so proportions, card flicker and the bold "Take +N" are lane 34's. `chairs`, `hand` and the other checks were not run again. Not tested: a real phone, Safari, online matches, the characters only real players can choose (the measurements used the bots' 23).

## Decisions
- [BOT-DECIDED] A character sways into a bubble above its head? Options: a fixed larger distance, a bubble that follows the character, or more room and a new place when it happens. The last one: a fixed distance does not fit everywhere, and a bubble that follows is never still.
- [BOT-DECIDED] No place with room to sway at the usual size? Options: a closer place at full size, or a smaller bubble with room. The smaller bubble, but not under 80%, so the words stay readable.
- [BOT-DECIDED] How strict is `take` for bubbles on characters? Options: keep 4 px, 2 px, or 0. 2 px: the boxes are only exact to a pixel or two.
- [BOT-DECIDED] Keep the script with the random characters? Options: a new check, or only the set-up in `take`. Only the set-up: one more place to look at is not worth it, and the script had to change the game's code to choose characters.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- A bubble can still touch the edge of a character's box by 1 or 2 px while it sways.
- With 9 bubbles on this phone some stand far from their own name, for example beside the piles. As before, there is no room closer.
- `take` can pass by luck: it sees one random group of characters per run.
- The other leftovers of lane 34 still hold.

## Merging
- Lane 38 (lanes 34 and 36): this lane changes four lines in `layoutBubbles` and adds a comment above `crewBoxes`. Keep the four tries (`grown(5), grown(3), people, []`) and `e.hsCrew`.
- Take one new version value for all, keep `MODEL_V`, and run `take` with its whole list.

Screenshots: `qa_shots_lane39/` (01 before: the emoji at the left lies on the first character's hair; 02 after; bots and cards are random, so they differ).
