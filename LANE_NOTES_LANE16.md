# Lane 16 notes: opponents' sleeves and your own hand in 3D (branch cc/hs-lane16-sleeves-hand-1224)

Cut from lane 14 at 78d43aea0. Nothing was pushed, merged or deployed. No online data touched, no paid calls. The game bundle, the 2D view, the seats and the character models are unchanged.

## What changed
- **Opponents' sleeves:** each opponent's 3D cards show the card back of their seat in 2D. A seat without a sleeve keeps the classic back.
  - Lane 12 had already built this (8afa216b7), and lane 13 contains it. It was missing here because lane 14 was cut before that. The same code was taken over, not written a second time. The round card corners belong to that commit.
- **Your own hand on wide screens:** every card is now whole on the screen, 4 px above the edge. The cards keep their size.
  - Before, up to 102 px were cut off at 1366x768 with 7 cards, and 137 px with 25 (glow around the cards included).
  - The fan is flatter and raised. The discard pile stays free.
- **Low screens (table under 400 px high) with a round-end or swap panel open:** the hand is drawn smaller for as long as the panel is open, so the panels have the same room as before.
- **Flicker risk removed:** the cards of your hand are tilted, so a lower card also lay further back. With about 11 cards two neighbours came into the same plane, and with fewer cards the right half was stacked the wrong way round. Every card now lies a fixed step in front of the one before it, on upright phones too.

Where it is (all in `heapstorm/3d/`):
- `heapstorm-3d-bridge.js`: `sleeveOf`, `sleevePicture`, `sleeveId` in `readState`, one line in `layoutPopups` (`setPanelOpen`).
- `heapstorm-3d.js`: `sleeveTexture`, `cardGeometry`, `layoutHand`, `setPanelOpen`.

Version value: `20261224sl16` for the bridge (`index.html`) and heapstorm-3d.js (import in the bridge). heapstorm-3d.css did not change and keeps `ln14`.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `hand.cjs`, extended | 14 of 14 sizes. With safe areas 8 of 9 phone sizes at once, 360x640 only on repeating (see below) |
| `dock.cjs`, extended | 9 of 9 set-ups |
| `tags.cjs` | 208 of 208 cases |
| `reveal.cjs`, real matches | 13 of 13 set-ups |
| `tv.cjs` | 10 of 10 set-ups |
| `buttons`, `effects`, `store`, `game` | passed (6, 5, 2 and 3 sizes) |

0 console errors in the passing runs.

New in the checks:
- `hand.cjs`: every corner of every card on the screen, measured off the real card bodies; no two cards in one plane; the sleeve of each opponent against the seat in 2D, with and without a sleeve. Two more sizes (2560x1080, 1024x768) and a hand of 11 cards.
- `dock.cjs`: the hand is whole while panels are open.
- The lane 14 code fails the new parts: cut-off cards (14 to 90 px), cards in the wrong order, sleeves missing.

**With lane 15** (trial merge with 4e416a7a9 in a scratch folder, no branch changed): `sleeves.cjs` passes in all 6 set-ups. It compares the pictures: 12 sleeves of the game and 19 of the Skins Pack, largest difference 0.11 %, no flicker with a card involved. `seams.cjs` passes, and so do `hand.cjs` (4 sizes) and `dock.cjs` (3 set-ups). `cards.cjs` passed on the same merge before the last change (smaller hand with an open panel) and was not repeated.

Some runs failed when six test programs ran at once: timeouts in the start menu, and twice "layout does not come to rest" in `dock.cjs` (1366x768 in 2D, 430x932 turned). All of them passed when repeated with fewer at once.

Seen once, not explained: with safe areas at 360x640, `hand.cjs` reported in the **2D view** that a reveal of one card has to scroll. Three repeats passed, and it did not show in two complete runs of the lane 14 code either. This lane does not change the 2D view.

## Decisions
- [BOT-DECIDED] Where does the sleeve code come from? Options: write it anew, merge lane 12 or 13 (lane 15's work), or take over only lane 12's sleeve commit. Took over the commit, so there is one version of this code and the merge stays small.
- [BOT-DECIDED] Draw pile sleeve and new classic back as well? Options: take them from lanes 12 and 13 too, or leave them. Left out: they come with lane 15. Until then the classic back in 3D is still the old picture with the waves.
- [BOT-DECIDED] What do opponents show when you wear a Skins Pack sleeve? Options: each player's own sleeve, or the same as 2D. The same as 2D, as in lane 12: the 2D view then puts your sleeve on every card back on your device.
- [BOT-DECIDED] How does the whole hand fit on wide screens? Options: only raise it (covers half the table), smaller cards, or a flatter fan that is raised a little. Flatter fan: the cards keep their size.
- [BOT-DECIDED] Room for round-end and swap panels on low screens? Options: scores that scroll, a hand cut off again, always smaller cards, or smaller cards only while such a panel is open. The last one.
- [BOT-DECIDED] Upright phones? Options: leave the hand alone, or give it the same card order. Same order, because the flicker risk was there too. The fan keeps its shape.
- [BOT-DECIDED] Sleeve check on this branch? Options: copy `sleeves.cjs`, or a smaller check in `hand.cjs`. Smaller check: `sleeves.cjs` also tests the draw pile and the new classic back, which are not on this branch.
- [BOT-DECIDED] Version value? `sl16` for the two changed files.

## Leftovers
- The hand reaches higher over the near rim of the table than before. That is the price of whole cards at the same size.
- With many cards in the hand each card still covers part of the one before it, names included, as in any fan.
- On phones held sideways the hand may lie under the home bar: the table keeps the hand off the screen edge, not off that area. This was so before.
- Not tested: a real phone, Safari, real online matches.

## Merging with lane 15
Conflicts in three files, all small:
- `heapstorm/index.html` and the import in the bridge: version values. Take one new value for all three files.
- The comment above `sleeveArt` in the bridge: take lane 15's, it also names the draw pile.
- `tools/meshy_rig/README.md`, the list of checks: keep lane 15's entries and this lane's text for `hand.cjs`.

Screenshots: `qa_shots_lane16/`. "BEFORE" is lane 14. Characters and sleeves differ because every match is dealt anew.
