# Lane 28 notes: lane 24 merged into the lane 26 line (branch cc/hs-lane28-lane24-26-merge-1225)

Cut from lane 26 at 2e04a2da0, merged with cc/hs-lane24-lane17-21-merge-1225 at 69574b512 (merge commit d692b8c9b). Lanes 16 to 24 and 26 are now in one branch, except lane 15. Lanes 25, 27 and 29 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- `take`, `overlaps`, `dock` and `open_seats` pass, also `chairs` and `hand`. Five set-ups first stopped in the start menu or while the page loaded, and passed when repeated (see Checks).
- The merge needed no fix of its own. No game code was changed after it.
- Two faults seen in 2D on the smallest phones are older than this merge, and smaller now than in lane 26 (see Leftovers).

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | version value of the heapstorm-3d.js import | new value. Git joined the rest: `layoutPopups` has `openSeats` (lane 17), `setPanelOpen` (lane 16) and the pile lines (lane 23), `layoutEffects` has the `texts` of lane 21 and the hint of lane 23 |
| `heapstorm/index.html` | version values, and lane 17's four lines | new value, the lines for `seats/` and `small-cards/` stand before the bridge |
| `tools/meshy_rig/README.md` | the long line with the list of checks | lane 24's line with lane 23's text for `take.cjs` |

Version value: `20261225mg28` for all 13 places that had `mg24` or `mg26`. `MODEL_V` stays `20261224t2`.

## Checks (headless Chromium, merged code)
| Check | Result |
|---|---|
| `take` (12 set-ups, both views) | 9 passed in the full run; 568x320, 844x390 and 390x844 with safe areas did not get past the page load or the start menu ¹, all 3 passed when repeated |
| `overlaps` (9 sizes, both views) | passed |
| `dock` (9 set-ups) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | 3 to 9 opponents passed; 1 and 2 did not get past the start menu ¹, both passed when repeated |
| `chairs` (every character on 9 chairs) | passed |
| `hand` (14 sizes, without safe areas) | passed |
| `take`, more opponents than usual: 390x844 and 844x390 with 9 | passed |
| `take`, 320x568 with 5, 7 and 9 | failed in 2D: the hint, see Leftovers. Lane 26 fails the same three, with seats on the hint as well |

¹ Timeouts of the test itself, before anything was looked at. The processor was at 100 %, other lanes were testing too.

Lanes 17 and 23 now measure each other: the 2D seats keep off the hint line, and the hint line keeps off the seats. Looked at with a script of my own, not kept: at 9 sizes with 3 to 9 opponents nothing moved during 5 seconds of a forced draw. At 6 set-ups the seats stand in the same places whether they keep off the moved hint or off its usual place.

Visual rules:
- Characters and chairs: `chairs`, the same proportions for all.
- Flicker: `hand` finds no two cards of your own hand in one plane. The opponents' cards and other meshes were only looked at in still pictures.
- Overlaps: covered by the checks above, apart from the leftovers.
- Forced draw: `take`. Large and near the middle; on low 3D screens on the draw pile, left of the middle.

Not run: `reveal`, `effects`, `menus`, `tags`, `store`, `buttons`, `tv`, `game`, `contact`, `seats`, and `hand` with safe areas. Not tested: a real phone or TV, Safari, online matches.

## Decisions
- [BOT-DECIDED] Which version value? Options: `mg24`, `mg26`, or a new one. New, `20261225mg28`: both others already stand for different code.
- [BOT-DECIDED] Which files get it? Options: only the files this merge changes, or all that had `mg24` or `mg26`. All: one value is easier to follow, as in lane 24.
- [BOT-DECIDED] Should the 2D seats keep off the usual place of the hint instead of the moved one? Options: change `seats.js`, or leave it. Left: the seats stood in the same places either way.
- [BOT-DECIDED] The hint under "7 cards" at 320x568 with 5 or more opponents? Options: fix it here, or note it. Noted: older than this merge, and lane 27 owns the hint leftovers.
- [BOT-DECIDED] The seat on the "+10!" sign at 568x320? Options: fix it here, or note it. Noted: older than this merge, and "Take +10" and the hint, which say the same, are free.
- [BOT-DECIDED] More checks than asked for? Options: only the four, or also `chairs` and `hand`. Also those: they cover the rules on proportions and flicker.
- [BOT-DECIDED] No co-author line in the commits. Options: the tool's usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 2D at 320x568 with 5, 7 or 9 opponents: "7 cards" covers the start of the hint's second line ("Reverse" reads "everse"). There the hint finds no free place and stays where it is. For lane 27. Place: `layoutHint` in the bridge. `take.cjs` does not test these numbers by default.
- 2D at 568x320 with 4 opponents: a seat covers the end of the "+10!" sign, by 22x14 px. In lane 26 it was 32x28 px, and the same happened with 3 and 5 opponents and at 667x375. Place: the low weight of `extra` in `place()`, `seats/seats.js`.
- 2D: "Take +N" covers part of the colour label. Lane 27 works on it.
- 3D at 568x320: emote bubbles lie on faces. Lane 27 works on it.
- The other leftovers in the notes of lanes 24 and 26 still hold, except those that said lane 23 or lane 24 changes them.

## Merging
- Lanes 25, 27 and 29 were not tried. Lane 27 is cut from lane 26, so it does not have the 2D seats of lane 17. Its changes to the hint and the "Take +N" label meet them for the first time here: run `take`, `open_seats`, `overlaps` and `dock` afterwards, and `take` also with `320x568x5x10,320x568x9x10`.
- Lane 25 changes the bubbles that lane 21 changed too: see lane 24's notes, its change may not be needed.
- Take one new version value for all, and keep `MODEL_V`.

Screenshots: `qa_shots_lane28/`.
