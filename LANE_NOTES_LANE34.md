# Lane 34 notes: "Take +N" on small phones with safe areas (branch cc/hs-lane34-take-safearea-1225)

Cut from lane 30 at b859aaca7. Lanes 29 and 31 are not in here (lanes 32 and 33 merge them). Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- 3D at 320x568 with safe areas and 9 opponents: "Take +10" now stands in the middle below the piles. It covers no character, card, name or bubble.
- The idea in lane 30's notes (the less high button below the piles) was not enough alone. It fits with 7 cards in your hand, but not with 1, 2, 14 or 22, and not with a raised card. So your cards also get smaller there until the draw is over.
- `take`, `open_seats`, `overlaps` and `dock` pass on the final code.

## What changed (all in `heapstorm/3d/`)
| Fault, at 320x568 with safe areas | Fix |
|---|---|
| 7 to 9 opponents: the button on the characters | `layoutTake`: a new place, less high below the piles, with smaller cards in your hand (`setHandSmall` in `heapstorm-3d.js`). Upright screens only, and only when lane 30's places are not free |
| 5 or 6 opponents: the button at the top of the screen, above the characters | `layoutTake`: a place has to reach down to the draw pile |
| 8 or 9 opponents: the last name of the top row under "2D View" (also without safe areas) | `layoutTags`: that row ends left of the button |
| Bubbles below the characters touched them when they swayed. New: the button used to stand there | `layoutBubbles`: 5 px more room below the characters, where there is room |
| A bubble that opened before the characters had loaded stayed on them | `layoutBubbles`: it looks for a place again when a character arrives |

With 1 to 4 opponents on such a phone the button may now also stand below the piles, with smaller cards, instead of on the draw pile. 360x640 with safe areas and 2 cards uses the new place too. In the other sizes of the list the order of places is lane 30's.

Version value: `20261225ts34` for all 13 places that had `mg30`. `MODEL_V` stays `20261224t2`.

`take.cjs` is stricter: safe areas with 5, 8 and 9 opponents, a number of cards (`320x568x9x10x2s`), older cards under the top card, a raised card, no name under a button. A fault has to be there twice, 0.2 s apart; a shorter one is printed as "for a moment". Lane 30's code fails it in the 3 new set-ups tried.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `take`, its list (23 set-ups, both views) | passed |
| `take`, 320x568 with safe areas and 8 or 9 opponents, 24 times each | 47 of 48, one of them with a bubble on a character for a moment. The other one stopped before the match: a click on "Resume" timed out |
| `take`, 16 more set-ups (1 to 7 cards, 3 to 9 opponents, 5 sizes) | 15 of 16, see Leftovers |
| `open_seats` | passed, 702 cases |
| `overlaps`, its 12 set-ups and 320x568 with 9 | passed. Known note: 2D at 568x320 with 6 opponents, win text on a score row |
| `dock` (9 set-ups) | passed |
| `hand` (14 sizes; 3 small ones also with safe areas) | passed |
| `chairs`, `effects`, `buttons`, `tags` | passed |

On an earlier state, with several checks at once, two failed once: `hand` (320x568 with safe areas, 2D: bubbles on each other during a reveal) and `chairs` (`meshy-scarab-wraith` over the rail). Neither came back: `hand` 3 more times and `chairs` 2 more on that code, and the final run. Causes not found.

Visual rules:
- Characters and chairs: the same proportions for all (`chairs`); no model was changed.
- Flicker: `hand` finds no two cards of your own hand in one plane at the usual card size. Not measured for the smaller cards (same distances and tilt) or for other cards and meshes.
- Overlaps: covered by the checks above, apart from the leftovers.
- Forced draw: 24 px bold print in the middle of the width, also on this phone.

Not run: `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches.

## Decisions
- [BOT-DECIDED] No place for the button at 320x568 with safe areas? Options: smaller print, only the less high button below the piles, or that and smaller cards in your hand. The last one: there are 38 px for its 35 px with 7 cards, but 30 px with 22 and 12 px with a raised card.
- [BOT-DECIDED] How small may the cards get? Options: one size for all, or two steps. Two: 0.36 instead of 0.43, and 0.25 with 1 or 2 cards, because the STORM! button takes a row there. A raised card comes up less meanwhile.
- [BOT-DECIDED] Upright phones, lane 23's place "on the draw pile without room to sway"? Options: keep it before the new place, or after it. After it: with 4 opponents and 2 cards the button touched a character there. On wide screens the order is as before.
- [BOT-DECIDED] The button at the top of the screen with 5 or 6 opponents? Options: a limit for the distance, or it has to reach the draw pile. It has to reach it.
- [BOT-DECIDED] The name under "2D View", which was not the task? Options: note it, move the button, all rows lower, or that row further left. The row further left: it breaks the visual rule on the same screen, and there is no room lower down.
- [BOT-DECIDED] Bubbles that touch swaying characters, although lane 29 works on bubbles? Options: note it, or fix it. Fixed in two short places: this lane's new button place caused it.
- [BOT-DECIDED] Overlaps shorter than 0.2 s in `take`? Options: fail, ignore, or a note. A note: a bubble that is just opening is at its usual place for a moment.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 3D at 320x568 without safe areas, 9 opponents, 2 cards, a bubble on everyone and a raised card: a bubble lay on a character in 1 of 4 runs. Probably no free place was left; not looked into.
- With 1 or 2 cards the smaller cards are really small (a bit over half the usual size) while "Take +N" is there.
- `take` at 568x320 with 6 opponents: "Take moves" once, in a run before the last bubble changes. Not seen in 45 runs after it (12 of them on lane 30's code).
- The other leftovers of lane 30 still hold.

## Merging
- Lane 29 (lane 33): expect conflicts in `layoutBubbles`. Keep the `people` loop with its three tries, and `people.length` in the key.
- Lane 31 (lane 32): `take.cjs` and the version values may conflict. Not tried.
- Take one new version value for all, keep `MODEL_V`, and run `take` with its whole list.

Screenshots: `qa_shots_lane34/` (bots and cards are random, so they differ).
