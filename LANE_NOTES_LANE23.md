# Lane 23 notes: forced draw on low screens and the 2D hint line (branch cc/hs-lane23-take-lowscreen-1224)

Cut from lane 20 at 8087fff9c. Lanes 16, 17 and 21 are not in here. Nothing was pushed, merged, rebased or deployed, no other branch or worktree was changed.

## In short
- **3D, low screens:** "Take +N" no longer covers the character across the table. It stands on the draw pile, close to your hand. The top card, the colour, all characters and their cards stay in view, and emote bubbles keep off the piles.
- **2D, upright phones:** the hint "Stack +6+, play Red Reverse, or take +6" is whole and free. "YOUR TURN" keeps off it, and off "+6!".
- Both leftovers of lane 20 are fixed. On taller screens the button is where lane 20 put it.
- `dock.cjs` still fails in the same 2 of 9 set-ups as in lane 20. Lane 16 has the fix.

## What changed (all in `heapstorm/3d/`)
| Where | What |
|---|---|
| `heapstorm-3d-bridge.js`, `layoutTake` | Tries in this order: below the piles; on the draw pile; the same, less high; as a last step lane 20's place. Keeps a good place while the characters sway |
| `heapstorm-3d-bridge.js`, `layoutHint` (new) | 2D: moves the hint up when something lies on it, only during a forced draw |
| `heapstorm-3d-bridge.js`, `layoutEffects`, `layoutPopups` | "YOUR TURN" keeps off the hint and "+6!"; bubbles keep off the piles (3D), only during a forced draw |
| `heapstorm-3d.js` | `pileBoxes` (was `pileBox`) and `seatBoxes`: where piles, characters and their cards are on the screen |
| `heapstorm-3d.css` | `data-hs-take`: on the draw pile only the glow pulses, not the size. At 360 px and narrower the hint may take two lines |

Version value: `20261224tk23` for the bridge, heapstorm-3d.js and heapstorm-3d.css. `MODEL_V` is unchanged.

## Checks (headless Chromium)
`take.cjs` is stricter now: no character, held card, top card or colour under the button; the button stays put; no bubble on the piles; hint whole and free; "YOUR TURN" watched from the first frame. It also takes a number of opponents, a stack and safe areas (`844x390x4x10s`).

| Check | Result |
|---|---|
| `take`, new version, on lane 20's code (3 sizes) | **fails** in all 3, with the leftovers lane 20 wrote down |
| `take` (12 set-ups, both views) | passed |
| `overlaps` (9 sizes, both views) | passed, with lane 18's known note (2D 320x568, knock-out text on a bubble) |
| `effects` (5 sizes), `buttons` (6 sizes), `chairs` (77 characters) | passed |
| `hand` (14 sizes) | passed |
| `dock` (9 set-ups) | **2 fail**: 568x320 and 844x390 with safe areas, 3D, the same faults as in lane 20 |
| `menus` (3 sizes) | passed |

The bubble part was written more simply near the end, to merge better with lane 21. Run again on the final code: `take` (all 12), `overlaps` (6 sizes), `effects`, `buttons`, `dock` (3 sizes, with the two that fail). `chairs`, the other `overlaps` and some `dock` sizes ran before it, `hand` while it was changed.

Not run: `tv`, `tags`, `reveal`, `game`, `contact`, `seats`, `store`. Not tested: a real phone, Safari, online matches. Flicker of cards was checked only for your own hand (`hand.cjs`); no card or model was changed.

## Decisions
- [BOT-DECIDED] Where does "Take +N" go on low screens? Options: a small button, beside both piles (about a fifth of the screen off the middle), or on the draw pile. The draw pile: only card backs are covered, and a tap on either draws the cards. Its middle is up to 16% of the screen width left of the middle.
- [BOT-DECIDED] No room for the full height at 568x320? Options: smaller print, a smaller hand, or a lower button. Lower button: 35 px high with the same 24 px print; it still answers to a tap on 44 px.
- [BOT-DECIDED] The pulse in size on the draw pile? Options: keep it, or let only the glow pulse. The glow: 8% more size would reach the characters or the hand.
- [BOT-DECIDED] Characters sway by a few pixels. Options: follow them, or keep the place. Keep it: at 568x320 the button jumped between two places, under the finger.
- [BOT-DECIDED] The card count on the hint in 2D? Options: move the count, smaller print, or move the hint. The hint, as far up as needed: the count belongs to your seat, and there is free space below the table.
- [BOT-DECIDED] A hint that is too long at 320 px ("Yellow Reverse")? Options: cut it, smaller print, or two lines. Two lines: it was cut at "or take ...".
- [BOT-DECIDED] "YOUR TURN" where there is no free place? Options: over the hint, or leave it out. Left out, as lane 18 does with other prompts: "Take +N" already asks you to act.
- [BOT-DECIDED] Other 2D status lines? Options: move them too, or only the forced draw. Only the forced draw: that was the task.

## Leftovers
- 2D at 568x320 with 5 or 6 opponents: the ends of the hint touch the edge of a seat's box. The text can be read whole. `take.cjs` fails there when asked for that size (not in its list). Seats belong to lane 17.
- 2D: "+6!" lies on part of the top card and, at 320x568, touches the cards of the player across the table. This is the game's own design and was not changed.
- 3D at 568x320: emote bubbles lie on faces, as before, because the names leave no room above them.
- 3D: while characters are still loading, the button can change its place once.
- The other leftovers of lanes 18, 19 and 20 still hold.

## Merging
Trial merges, no branch changed. Take one new version value for all.
- **Lane 22** (3a3ef8dda, lane 16 merged): only version values, in the bridge and `index.html`. In the merged copy `take` passes in the 6 set-ups tried.
- **Lane 21** (041bd8899, may still change): version values and the list of checks in `tools/meshy_rig/README.md`. Merged result not run.
- **Lane 17** (200609ec1, may still change): `index.html` and the same list of checks. Merged result not run; run `take` and `overlaps` after it, because it moves the 2D seats.

Screenshots: `qa_shots_lane23/`.
