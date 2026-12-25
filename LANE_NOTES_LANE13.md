# Lane 13 notes: draw pile sleeve and character seams in 3D (branch cc/hs-lane13-drawpile-sleeve-1224)

Cut from lane 12 at ce7247b09. Nothing was pushed, merged or deployed. No online data touched, no paid Meshy call. The game bundle, the model files and all layout are unchanged.

## What changed
- **Draw pile:** the 3D draw pile shows the sleeve the 2D draw pile shows at that moment, for all 19 Skins Pack sleeves. Without one, both show the classic back. The cards of the opponents are as in lane 12.
  - `heapstorm-3d-bridge.js`: `sleeveOf` now takes any 2D card back; `readState` has one new field, `deckSleeve`. `heapstorm-3d.js` uses it in `rebuildPiles`.
- **Character seams:** nearly gone, without touching a model.
  - Cause: many characters have thin two-sided parts (cloth, hair, folds) whose front and back lie in the same place. The graphics card picked one or the other from pixel to pixel.
  - Fix: front and back are drawn one after the other, the back a hair further away (`splitSides` in `heapstorm-3d.js`). Shape, size, seat and colours are the same; only pixels along the seams differ.
  - Lane 12 saw this only from a test camera. In one of three runs of the old version it also showed from the player's place (6 pixels).
- Version value `20261224ln13` for the bridge (`index.html`) and heapstorm-3d.js (import in the bridge). heapstorm-3d.css did not change and keeps `x1`.

## Checks (headless Chromium)
- `sleeves.cjs`, extended: every card of the 3D draw pile against the 2D draw pile. All 19 Skins Pack sleeves put on during a match, and one more in each of the other 5 set-ups with the table opened while it is on. Then taken off again. Largest difference 0.01 %.
  - ce7247b09 fails it in all 6 set-ups (16 to 94 % difference); this branch passes.
- New `seams.cjs`: all 77 characters, 2079 views, any patch that flickers.

  | Version | Runs | Pixels in all | Most in one view |
  |---|---|---|---|
  | ce7247b09 | 3 | 122, 69, 133: fails | 26 |
  | this branch | 3 | 0, 4, 3: passes | 4 |
  | trial merge with lane 11 | 1 | 15: passes | 9 |

- Also passed, with 0 console or WebGL errors: `cards`, `game` (3 sizes), `effects`, `tags` (208 cases), `buttons`, `store`, `hand`, `tv`, `dock`, `reveal`.
- Character and chair in five seats, before and after, for four characters (`seats.cjs`, compared by eye): same proportions.
- Drawing time with 9 opponents on this PC: about 4 ms per picture before and after.

## Decisions
- [BOT-DECIDED] Which sleeve does the 3D draw pile get? Options: your own sleeve, always the Skins Pack sleeve, or whatever the 2D pile shows. Chose what 2D shows, so both views agree. A Store sleeve of the game itself does not change the pile in 2D, so it does not in 3D either. If 2D changes, 3D follows by itself.
- [BOT-DECIDED] Chasing RGB on the pile: move or stand still? Options: animate it, or a still picture. Still picture, as on the opponents' cards (lane 12).
- [BOT-DECIDED] How to stop the seams? Options: repair about 50 model files, draw only the front (holes in open cloth), or draw front and back in a fixed order. Chose the fixed order: no model changes, nothing is lost, and new characters are covered.
- [BOT-DECIDED] How far back does the back side go? Options: 1 to 64 steps of the depth buffer, or an offset that grows with the slope. Chose 16 steps: 4 and 8 left some seams, larger ones changed more of the picture for no clear gain. The slope kind changed far more pixels.
- [BOT-DECIDED] When does `seams.cjs` fail? Options: at the first pixel, or with a limit. Chose more than 40 pixels in all, more than 20 in one view, or any patch from the player's place. The poses differ from run to run, so a few pixels can remain; the old version is well above. The limit was 20 and 12 at first; a good run with 15 came too close.
- [BOT-DECIDED] Version value? Options: next letter, or an own one. `ln13`, the same for both files.

## Leftovers
- A few seam pixels can still show from a camera close to a character (up to 9 in one view). Those are folds where two parts facing the same way touch; only a repair of the model would remove them.
- Characters now take two drawing steps instead of one. No difference on this PC, but not measured on a real phone.
- Seen in a screenshot, not changed (layout): 2D view at 844x390 with 9 opponents, two seats on the left overlap, and the card count of one lies on the portrait of the next. See `03_phones.jpg`.
- The lower part of your own hand below the edge on wide screens belongs to lane 11 and was not touched.
- Not tested: a real phone, Safari, real online matches.

## Merging
- This branch contains lane 12.
- A trial merge with lane 11 at 90dfb96d3, without changing any branch, conflicts in three places:
  - `index.html` and the import in the bridge: only the version values. Take one new value for the bridge and heapstorm-3d.js. For heapstorm-3d.css keep lane 11's value (or the new one), because lane 11 changed that file.
  - `tools/meshy_rig/README.md`: the list of checks. Keep the entries of both sides.
- With those settled, `sleeves.cjs` and `seams.cjs` pass on the merged files. The other checks were not run on the merge.

Screenshots: `qa_shots_lane13/`. "Before" is ce7247b09; characters and cards differ because every match is dealt anew. In `04_character_seams.jpg` the pose is the same, and pink marks the pixels that flicker; its counts include single pixels, which the check leaves out.
