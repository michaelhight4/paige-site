# Lane 2 notes: Store, Locker, skins / host background picker, mobile UI

## Decisions
- [BOT-DECIDED] The app has no Locker screen. Options: (a) treat the Store as the locker, (b) build a separate screen, (c) add an owned-only view inside the Store. Chose (c): a "My Locker" toggle in the Store header that shows only owned items, equipped one first. It works on the Card Sleeves and Table Wedges tabs.
- [BOT-DECIDED] "Single stretch" for prints: squash the square texture to the surface, or cover-crop it? Chose one cover-cropped copy, matching the un-warped 3D backdrop panels. Applied to previews, card backs and table slices.
- [BOT-DECIDED] The word "3D" appeared in the Store's character tab, whose text lives in lane 1's bridge file. Options: edit that file or tidy the text at display time. Chose display time, in skins-pack.js, so lane 1's file is not touched and later text is covered too.
- [BOT-DECIDED] Equipped Skins Pack sleeves were missing on the 3D table. The card-back texture is private to heapstorm-3d.js, so a small hook there (`wearSleeve`) was unavoidable. The art comes from `HSSkinsPack.sleeveImage`, refreshed by the `hs-sleeve-change` event. The app's own sleeves keep the default back on the draw pile, as in 2D.
- [BOT-DECIDED] On phones the "Host Table BG" button pushed the sound and leave buttons off screen. Options: move it or shrink it. Chose icon-only in the game HUD below 700px; the lobby button keeps its label.
- [BOT-DECIDED] In 3D the quick actions covered the hand. Moved to the bottom-right corner, CSS only.
- [BOT-DECIDED] Phone landscape Store: title, tabs and Done share one row so the list gets the height.

## Files outside this lane's list (merge with care)
- `heapstorm/3d/heapstorm-3d.js`: `backTexture()` plus the new `wearSleeve()` and its listener.
- `heapstorm/3d/heapstorm-3d-bridge.js`: only the `?v=` on the heapstorm-3d.js import.
- `heapstorm/index.html`: only `?v=` values for the changed files.
- The app bundle was not patched.

## Known, for lane 1
- The character panel's own balance (`reconcile()` in the bridge) ignores Skins Pack purchases. skins-pack.js corrects the number shown and blocks a purchase the player cannot afford, but the calculation itself is unchanged.
