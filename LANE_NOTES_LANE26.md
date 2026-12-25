# Lane 26 notes: lane 23 merged into lane 22 (branch cc/hs-lane26-lane23-merge-1225)

Cut from lane 22 at 3a3ef8dda, merged with cc/hs-lane23-take-lowscreen-1224 at 065c7bb25 (merge commit 013687760). Lanes 17 and 21 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- Both sides are kept: whole hands beside open panels on low screens (lane 16, through lane 22), and "Take +N" on the draw pile on low 3D screens with a whole, free 2D hint (lane 23).
- `take`, `dock`, `overlaps`, `hand` and `menus` passed in full on the first run, nothing was repeated.

## Merge
| File | Conflict | Result |
|---|---|---|
| `heapstorm/index.html` | version values | new value |
| `heapstorm/3d/heapstorm-3d-bridge.js` | version value of the heapstorm-3d.js import | new value; in `layoutPopups` git kept lane 16's `setPanelOpen` line and lane 23's pile lines |
| `heapstorm/3d/heapstorm-3d.js`, `heapstorm-3d.css`, `tools/meshy_rig/` | none | both sides |

Version value: `20261225mg26` for the bridge, heapstorm-3d.js and heapstorm-3d.css. The other files keep `mg20`, `MODEL_V` is unchanged. Lane 24 (lanes 17 and 21) uses `20261225mg24`.

## Checks (headless Chromium, merged code)
| Check | Result |
|---|---|
| `take` (12 set-ups, both views) | passed |
| `dock` (9 set-ups) | passed, also 568x320 and 844x390 with safe areas, which failed in lane 23 |
| `overlaps` (9 sizes, both views) | passed, with the known note: 2D at 320x568, a knock-out text may lie on a bubble |
| `menus` (10 set-ups) | passed |
| `hand` (14 sizes), and again with safe areas | passed, both |
| Extra, not kept: a swap panel opens and closes during a forced draw (3D, 568x320, 667x375, 844x390 with safe areas) | passed: the hand gets smaller and large again, then "Take +N" is free of everything |

Visual rules:
- Overlaps: covered by the checks above, and looked at in the pictures.
- Forced draw: large and near the middle in 3D; at the low sizes it stands on the draw pile, left of the middle.
- Flicker: `hand.cjs` finds no two cards of your hand in one plane. Other cards and meshes were not measured; this merge does not change them.
- Characters and chairs: no model or seat was changed. `chairs` was not run here; it passed in lane 23.

Not run: `chairs`, `effects`, `buttons`, `store`, `tv`, `tags`, `reveal`, `game`, `contact`, `seats`. Not tested: a real phone or TV, Safari, online matches.

## Decisions
- [BOT-DECIDED] Which version value? Options: keep one side's, `mg24`, or a new one. New, `20261225mg26`: lane 24 already uses `mg24`, and the number is the lane's own.
- [BOT-DECIDED] Which files get it? Options: every file with a version value, or only the three that differ from lane 22. Only the three: the others need no new download.
- [BOT-DECIDED] The extra panel check? Options: add it to `take.cjs`, or run it once. Once: it passed, and a panel during a forced draw is not a normal case.
- [BOT-DECIDED] The 2D "Take +6" button on part of the colour label (see Leftovers)? Options: move it, or note it. Noted: it is the game's own layout, not changed by either lane, and lane 17 is changing the 2D table.

## Leftovers
- 2D: "Take +N" covers part of the colour label ("Yellow") and of the small text under the draw pile. The colour still shows on the top card and, on most sizes, the table's glow. `take.cjs` does not look at this label.
- 3D: an emote that comes after the storm text can lie under it (lane 22). The branch cc/hs-lane25-storm-bubble-1225 is named after this; it had no commits of its own yet.
- 3D at 568x320: emote bubbles lie on faces, because the names leave no room above them (lane 23).
- 2D at 568x320 with 5 or 6 opponents: the ends of the hint touch a seat's box (lane 23).
- The other leftovers in the notes of lanes 16, 18, 19, 20, 22 and 23 still hold, except what lanes 22 and 23 fixed: the two `dock.cjs` failures, and the button on the character across the table.

## Merging
Trial merge with lane 24 at 511e0de1b (may still change), result not run, no branch changed. Conflicts:
- `index.html` and the import in the bridge: version values only. Keep lane 24's lines for `seats/` and `small-cards/`.
- `tools/meshy_rig/README.md`: the one long line with the list of checks. Keep both descriptions.

Take one new version value for all, and run `take`, `overlaps`, `dock`, `hand` and `menus` again: lane 17 moves the 2D seats, lane 21 the bubbles.

Screenshots: `qa_shots_lane26/`.
