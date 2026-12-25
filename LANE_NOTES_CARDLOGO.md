# Card logo notes: 3D card faces match the 2D cards (branch cc/hs-3d-cardlogo-parity-1224)

Nothing was pushed, merged or deployed. No paid calls, no online data touched. The game bundle in `heapstorm/assets` is unchanged.

## Cause
- **There is only one Color Swap card in the game.** The deck holds 14 kinds of card, and one of them mixes the colours: "Color Swap" (every coloured card in every hand gets a random new colour). No other card was drawn with the "COLOR SWAP" face in 3D. This was checked for all 74 different cards, in real matches, and by reading the card code of the version now online, which is the same as here.
- **Its 3D logo was wrong.** 2D shows the round colour swirl (the game's logo). 3D showed four coloured diamonds, an early simplified drawing. Measured by pixels, that face was closer to the 2D Roulette card (four-colour wheel) than to the 2D Color Swap card. That is probably why two cards looked like the same one. This is a guess; the report itself could not be reproduced word for word.
- Label matching (`LABEL_KIND`) was correct for every card. The fault was in the drawing (`drawCardFace`).
- Storm Reset had lost most of its ring in 3D, and the card back showed waves instead of the swirl.

## What changed
- `heapstorm-3d.js`: faces and classic card back use the shapes, sizes and words of the 2D cards. New: the swirl.
- `heapstorm-3d-bridge.js`, three small places outside the reveal, picker, dock and seat code:
  - The table is also redrawn when only the colour or kind of a card in the hand changes. This was a gap in the comparison; it was not seen going wrong in a match.
  - A card the table does not know shows its name. Before, it would have shown a number.
  - New version value for the import.
- Version value `20261224cl1` for the bridge (`index.html`) and heapstorm-3d.js (bridge). heapstorm-3d.css did not change and keeps `x1`. `MODEL_V` is unchanged.

## Audit: every card, 2D against 3D
"Before" is the share of pixels in the middle of the card (logo and name) that clearly differed. After: 0.0 % for all 74 cards, corners included.

| Card (number of different ones) | 2D logo | 3D before | Before | 3D after |
|---|---|---|---|---|
| Numbers 0 to 9 (40) | number | same, corner mark slightly to the left | 0.0 % | same as 2D |
| Skip (4) | crossed circle, SKIP | same, line ends round | 0.6 % | same as 2D |
| Reverse (4) | two arrows, REVERSE | same, name narrower | 1.5 % | same as 2D |
| Draw 2 (4) | +2 | same, corner mark to the left | 0.0 % | same as 2D |
| Draw 4 (4) | +4 | same, corner mark to the left | 0.0 % | same as 2D |
| Discard All (4) | three cards, DISCARD ALL | same, name narrower | 2.6 % | same as 2D |
| Skip Everyone (4) | crossed circle in a dotted ring, SKIP ALL | dots drawn as long dashes | 3.8 % | same as 2D |
| Match-Wide Dump (4) | MATCH WIDE banner, three cards, DISCARD ALL | same, words narrower | 7.4 % | same as 2D |
| Wild Reverse Draw 4 | two arrows, +4 | same, corner mark to the left | 0.0 % | same as 2D |
| Wild Colour Roulette | four-colour wheel, ROULETTE | same, name narrower | 1.7 % | same as 2D |
| Wild Draw 6 | +6 | same, corner mark to the left | 0.0 % | same as 2D |
| Wild Draw 10 | +10 | same, corner mark to the left | 0.0 % | same as 2D |
| **Color Swap** | **colour swirl, COLOR SWAP** | **four coloured diamonds** | **45.2 %** | **same as 2D** |
| **Storm Reset** | **blue and gold ring with arrow around a 7** | **short arc only, no gold** | **9.1 %** | **same as 2D** |
| Card back (classic) | colour swirl on dark blue | coloured waves with a small cloud | 77.0 % | same as 2D |

| Place | How the card gets there | Result |
|---|---|---|
| Your hand | 3D card, read from the 2D card's label | compared card by card: same |
| Discard pile and the two cards under it | 3D cards, same way | same, also after a played Color Swap |
| Roulette reveal | the game's own 2D cards lie over the table | same |
| Cards flying over the table | the game's own 2D cards (not measured) | same component as 2D |
| Opponents | backs only | no face is ever shown; for the sleeve see below |

## Checks (headless Chromium)
- New `tools/meshy_rig/qa/cards.cjs`: reads the deck from the game bundle, so a new kind of card is tested too. It compares the picture of each card and the back, and fails on a wrong face, two cards sharing a face, or a face closer to another card. It then compares hands, discard pile and a real Roulette reveal in real matches at 1366x768, 390x844 and 844x390. The dealt hands are chosen by the test.
- It fails on the old version, and it fails when Roulette is wrongly mapped to Color Swap (tried and undone).
- Passed: `cards.cjs` (74 cards, the back, 6 matches), `hand.cjs` 12 sizes, `effects.cjs`, `tags.cjs` 208 cases, `buttons.cjs`, `store.cjs`, `game.cjs` on 3 sizes, `tv.cjs` 10 set-ups, `dock.cjs`. 0 console or WebGL errors.
- `reveal.cjs`: 11 of 12 set-ups passed. 430x932 in the **2D** view with 9 opponents failed: "page moved by the reveal" by 1 to 2 px. This is an older, occasional fault, not from this branch: with the same time limit the version before it fails in the same way in 4 of 24 runs, and the code changed here does not run in the 2D view. It was left for the lane 10 leftovers, which own the reveal layout.

## Decisions
- [BOT-DECIDED] "They both say Color Swap", but only one such card exists? Options: invent a new name or logo for a second card, or make every card equal to its 2D version. Chose the second: nothing in the rules or the deck was changed.
- [BOT-DECIDED] Where does the 3D art come from? Options: photograph the 2D cards on the page, or draw the same shapes in the 3D file. Drawn: there at once, and the check reports any difference.
- [BOT-DECIDED] Card back as well? Options: leave the waves, or use the 2D back. 2D back, since it carries the same logo and lies next to the cards.
- [BOT-DECIDED] A card the 3D table does not know? Options: a number, a question mark only, or its name. Question mark with its name.
- [BOT-DECIDED] Version value? Options: the next letter (`y1`), or an own one. `cl1`, so it cannot collide with the lane 10 leftovers running at the same time.

## Leftovers
- Opponents' card sleeves: 2D shows the sleeve each player has equipped, 3D shows the classic back for everybody. This was so before and is a separate feature.
- On wide screens the lower part of your own 3D hand is below the edge of the screen, so names at the foot of a card can be cut. That is hand layout and was not touched.
- The 3D cards have small dark corners outside the round edge, as before.
- Not tested: a real phone, Safari (without letter spacing in canvas the words are a little narrower), and real online matches.
- Merging: the lane 10 leftovers also change the version values. Take one new value for both files, in `index.html` and in the import inside the bridge.

Screenshots: `qa_shots_cardlogo/`. "before" is 75f2780d2.
