# Lane 27 notes: colour label, bubbles and hint on low screens (branch cc/hs-lane27-take-colour-label-1225)

Cut from lane 26 at 2e04a2da0. Lanes 17, 21, 24 and 25 are not in here. Nothing was pushed, merged, rebased or deployed, no other branch or worktree was changed.

## In short
- **2D, "Take +N":** no longer covers the colour label ("Yellow") or the words under the draw pile. It stands below them in the middle; where there is no room, on the draw pile, as in 3D.
- **3D, 568x320:** emote bubbles keep off the characters and their cards, with 3 to 6 opponents and also with 9 in the one run made. They stand at the player's name where there is room.
- **2D, 568x320 with 5 or 6 opponents:** the hint no longer touches a seat.
- `take`, `overlaps`, `dock`, `effects`, `buttons`, `hand` and `menus` pass. `overlaps` prints two known notes, see Checks.

## What changed (in `heapstorm/3d/`)
| Where | What |
|---|---|
| `heapstorm-3d-bridge.js`, `layoutFlatTake` (new) | 2D place of "Take +N". Tries: below the labels; on the draw pile; the same, less high; the hint on one closer line, then all again; at last the game's own place |
| `heapstorm-3d-bridge.js`, `layoutHint` | Keeps off the labels too. With no free place it gets closer print (`data-hs-tight`, 11 px) |
| `heapstorm-3d-bridge.js`, `crewBoxes` (new), `layoutBubbles` | 3D: a bubble that would lie on a character looks for the nearest free place to its own name |
| `heapstorm-3d-bridge.js`, `layoutTake`, `FORCED` | 3D: during a forced draw bubbles keep off the colour dot too. 2D: "YOUR TURN" keeps off the labels |
| `heapstorm-3d.css` | The less high button and the closer hint |

The order of the storm text and the bubbles was not touched (lane 25). Version value: `20261225cl27` for the bridge and `heapstorm-3d.css`; `heapstorm-3d.js` is unchanged and keeps `mg26`.

## Checks (headless Chromium)
Stricter now:
- `take.cjs`: in 2D the button may not lie on the colour label, the words under the draw pile, the top card or "+6!", and has to stay put. In 3D no bubble on a character, their cards or the colour dot. The colour is always yellow, because its words are the longest. New sizes: 568x320 with 5 and 6 opponents and a +16 stack, 320x568 with 2.
- `overlaps.cjs`: in 3D no bubble on a character or their cards. New sizes: 568x320 with 5 and 6 opponents, 667x375 with 4.

| Check | Result |
|---|---|
| New `take` and `overlaps` on the old code | `take` **failed** in all 10 set-ups that ran (4 more only timed out on the busy PC); `overlaps` **failed** at 568x320 with 3, 5 and 6 opponents |
| `take` (15 set-ups, both views) | passed |
| `overlaps` (12 set-ups, both views) | passed, with two notes: 2D 320x568, knock-out text on a bubble (known); 2D 568x320 with 6 opponents, win text on a score row (see Leftovers) |
| `dock` (9 set-ups), `effects` (5 sizes), `buttons` (6 sizes) | passed |
| `hand` (14 sizes), `menus` (10 set-ups) | passed |

Visual rules:
- Overlaps: covered by the checks above, and looked at in the pictures.
- Forced draw: in 3D large as before. In 2D the button keeps the game's own print (12 to 15 px); on the draw pile it is up to about 8% of the screen width left of the middle.
- Flicker: `hand.cjs` finds no two cards of your hand in one plane. Other cards and meshes were not measured; no card, mesh, model or seat was changed.
- Characters and chairs: not changed, `chairs` was not run.

Not run: `chairs`, `tv`, `tags`, `reveal`, `game`, `contact`, `seats`, `store`, `hand` with safe areas. Not tested: a real phone, Safari, online matches.

## Decisions
- [BOT-DECIDED] "Take +N" on the labels in 2D? Options: move the labels, a smaller button, or move the button. The button, as in 3D: below the labels, else on the draw pile. Only card backs are covered there, and a tap on either draws the cards.
- [BOT-DECIDED] Larger print on the 2D button? Options: larger, or the game's size. The game's size: larger has no room on the small phones, and the task was the overlap.
- [BOT-DECIDED] The hint against the seats? Options: two lines, move the seats, or closer print. Closer print, only where nothing else fits: there is no height for two lines, and lane 17 owns the seats.
- [BOT-DECIDED] Hint on two lines and button at 320 px width? Options: the button on a label, or the hint on one closer line. One line, only where the button has no place otherwise.
- [BOT-DECIDED] Bubbles on faces? Options: leave them, lower the names, or a free place. A free place, nearest to the own name: above it as a small bubble, else beside it.
- [BOT-DECIDED] Faces only, or the whole character? Options: the head, or everything above the table with the held cards. Everything: it fits in all sizes checked.
- [BOT-DECIDED] No free place at a readable size? Options: tiny print, hide the bubble, or cover a character. Cover a character, as before. Not seen in the sizes checked.
- [BOT-DECIDED] Bubbles while a panel is open? Options: keep off characters too, or as before. As before: the names close up there and room is short.
- [BOT-DECIDED] The win text on a score row, which the new size showed? Options: fix it, leave the size out, or print a note. A note: it is a fault of the round-end panel, and the untouched code has it too.

## Leftovers
- 2D at 568x320 with 6 opponents, round end: the win text is cut and lies on the last score row, for about 2.4 seconds. Old fault.
- 2D at 568x320 with 9 opponents: the hint lies on two seats. The seats also lie on each other there; lane 17 places them anew. Not in the list of `take.cjs`.
- 2D on phones: seats lie on the piles and the labels, for example a card fan on the end of "Yellow" at 320x568, and "+6!" on the top card. Seats are lane 17's, "+6!" is the game's own design.
- 3D at 568x320 with many bubbles at once: some stand between two names or on the table below their player, so the owner is less clear.
- The other leftovers of lane 26 still hold; the bubble after a storm text is lane 25's.

## Merging
Trial merges with lane 24 (69574b512) and lane 25 (0d30621c3, both may still change): conflicts in the bridge, `index.html`, the README and `overlaps.cjs`. The merged result was not run.
- `layoutBubbles` (lane 25): keep both. Their texts and piles belong in the list of obstacles, my `people` in the loop around it; let the characters give way before the piles.
- Lane 25 also keeps bubbles off the piles at all times, so `room.piles` may become unnecessary. Keep the colour dot in it.
- `overlaps.cjs`: keep both sets of cases, and count the cases as lane 25 does.
- Lane 17 (in lane 24) reserves the old place of the button (`comingAndGoing` in `seats.js`). Harmless; the button looks for its own place.

Take one new version value for all, then run `take`, `overlaps`, `dock`, `hand` and `menus`.

Screenshots, before and after: `qa_shots_lane27/` (bots and cards are random, so they differ).
