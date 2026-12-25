# Lane 12 notes: card sleeves and round card edges in 3D (branch cc/hs-lane12-cardlogo-leftovers-1224)

Nothing was pushed, merged or deployed. No online data touched. The game bundle in `heapstorm/assets` is unchanged. Hand, reveal, picker, dock and seat layout are unchanged.

## What changed
- **Sleeves:** each opponent's 3D cards show the same card back as their seat in the 2D view: all 12 sleeves of the game and all 19 of the Skins Pack. A change of sleeve shows up during the match.
  - `heapstorm-3d-bridge.js` reads the sleeve at each seat, makes a picture of that 2D card back and hands it to the table (`sleeveOf`, `sleevePicture`, one field in `readState`, one option for the table).
  - Until the picture is there, the classic back shows. If loading fails, the classic back stays and it is tried again.
- **Round edge:** the 3D cards are now cut to the round outline of the 2D card. Before, they were square blocks and the empty corners of the picture showed as black. The green glow around playable cards is round as well.
- Card faces and the classic back are drawn as before.
- Version value `20261224ln12` for the bridge (`index.html`) and heapstorm-3d.js (import in the bridge). heapstorm-3d.css did not change and keeps `x1`.

## Checks (headless Chromium)
- New `tools/meshy_rig/qa/sleeves.cjs`, at 1366x768, 390x844 and 844x390 with 9 opponents:
  - Sleeves: the 3D picture against a browser screenshot of the 2D card back. Largest difference 0.11 %.
  - Round edge: nothing outside the round outline, no dark pixels along it.
  - Flicker (z-fighting): from your place, straight from above and straight at each opponent, with cards under the discard pile, a high draw pile and 20 cards in the hand. 0 pixels with a card involved. Two cards placed in one spot on purpose are found.
  - The version before (564398bc5) fails the sleeve and round edge parts.
- `cards.cjs` now ignores the area outside the round edge, because the 3D picture is filled there. All 74 faces and the back: 0.0 % difference, 6 matches passed.
- Also passed: `effects`, `tags` (208 cases), `buttons`, `store`, `game` (3 sizes), `hand`, `tv`, `dock`, `reveal` (12 set-ups).
- Tried by hand: a sleeve image that fails once is loaded on the next try; switching to 2D and back keeps the sleeve.

## Decisions
- [BOT-DECIDED] What do opponents show when you wear a Skins Pack sleeve? Options: each player's own sleeve, or the same as 2D. The 2D view then puts your Skins Pack sleeve on every card back on your device, also those of opponents. Chose the same as 2D, so both views agree. If 2D is changed to show each player's own sleeve, 3D follows without a change.
- [BOT-DECIDED] Where does the sleeve art come from? Options: draw 31 sleeves again in the 3D file, or take a picture of the 2D card back. Picture: it cannot drift from 2D, and new sleeves work by themselves.
- [BOT-DECIDED] The Chasing RGB sleeve moves in 2D. Options: animate it in 3D too, or a still picture. Still picture: the cards are small, and redrawing them all the time costs battery on phones.
- [BOT-DECIDED] How to remove the dark corners? Options: see-through corners in the picture, a cream-coloured corner, or a really round card. Round card: see-through layers bring sorting faults and flicker.
- [BOT-DECIDED] Draw pile as well? Options: leave the classic back, or follow 2D. Left as it is, since the task was the opponents' cards. See leftovers.
- [BOT-DECIDED] Version value? Options: next letter (`y1`, already used by lane 11), or an own one. `ln12`, the same for both files.
- [BOT-DECIDED] Flicker inside character models? Options: fail the check, or note it. A few pixels are only noted; with a card involved, or above 40 pixels, the check fails.

## Leftovers
- With a Skins Pack sleeve on, the 2D draw pile shows that sleeve, the 3D draw pile the classic back.
- Some character models have a seam where two parts of the model meet. It can flicker by 5 to 7 pixels, seen only from a test camera close to the character. Not a card, and the models were not touched.
- On wide screens the lower part of your own hand is still below the edge of the screen. That belongs to lane 11.
- Not tested: a real phone, Safari, real online matches.

## Merging
- A trial merge with lane 11 as committed at d73e618bd (that lane is still working), without changing any branch, conflicts only in the version values: `index.html` and the import in the bridge. Take one new value for both.

Screenshots: `qa_shots_lane12/`. "Before" is 564398bc5; the characters and cards differ because every match is dealt anew.
