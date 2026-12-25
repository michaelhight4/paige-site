# Lane 30 notes: lane 27 merged into the lane 28 line (branch cc/hs-lane30-lane27-28-merge-1225)

Cut from lane 28 at 907339605, merged with cc/hs-lane27-take-colour-label-1225 at 456c5547f (merge commit 70b041957, fixes in the commit after it). Lanes 16 to 24 and 26 to 28 are now in one branch. Lanes 15, 25, 29 and 31 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- `take`, `open_seats`, `overlaps` and `dock` pass on the final code, `take` also with `320x568x5x10,320x568x9x10`.
- The merge alone was not enough. Lane 27's "Take +N" and lane 17's 2D seats got in each other's way on small phones, see "Fixes after the merge".
- Lane 28's leftover "7 cards on the hint at 320x568 with 5, 7 or 9 opponents" is gone.
- One fault is still open: in 3D at 320x568 with safe areas and 9 opponents the button lies on characters. It is older, see Leftovers.

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `layoutBubbles`, three places: lane 21's effect texts against lane 27's characters | both: a bubble keeps off the texts and off the characters. With no free place the characters give way first, the texts never |
| `heapstorm/index.html` | version values, and lane 17's lines | lane 28's lines, new value |
| `tools/meshy_rig/README.md` | the long line with the list of checks | lane 28's line with lane 27's additions |
| `tools/meshy_rig/qa/overlaps.cjs` | cases and exceptions | lane 28's nine cases per view and lane 27's test for characters and new sizes. Lane 27's exception for the knock-out text at 320 px is out (lane 24 fixed it), the one for the win text stays |

Version value: `20261225mg30` for all 13 places that had `mg28` or `cl27`. `MODEL_V` stays `20261224t2`.

## Fixes after the merge
| Fault | Cause | Fix |
|---|---|---|
| 2D, 320x568: "Take +N" on the colour label, the words under the draw pile and the top card | Lane 17 made the piles narrower, so the button broke into two lines and was too high for its place | `heapstorm-3d.css`: one line |
| 2D, 320x568 and 360x640 with 9 opponents: the same | The lowest seats leave only a narrow or a flat place | `layoutFlatTake`: two more tries at the end, less high below the labels (`low`) and on two lines (`two`) |
| 2D, 320x568 with 9 opponents: the hint under "7 cards" | The closer print was 1 px too high for a gap of 2 px | `layoutHint`: 1 px is enough for the closer print |
| 3D, 568x320 with 6 opponents: "Take +16" up to 5.8 px on a character's cards, about 1 run in 10 | It was fitted to boxes 3 px smaller than the characters, and kept its place when a character loaded late | `layoutTake`: starts off the whole boxes, and moves when one stands under it |
| 3D, 568x320 with 5 or 6 opponents and a bubble on each: "SKIP EVERYONE!" cut off on the buttons | Lane 27's bubbles now stand where the text used to go | `placeSkipAll`: left out where there is no free place |

The "Take +16" fault was only seen in the merged code: 0 of 9 measured runs of lane 27 alone, but the code is the same there, so it may simply not have come up. After the fix: 72 runs, at most 0.5 px, and the button stood still.

## Checks (headless Chromium)
On the final code:
| Check | Result |
|---|---|
| `take` (18 set-ups, both views; new in the list: 320x568 with 5 and 9 opponents, 360x640 with 9) | passed |
| `take`, more: 320x568 with 3, 4, 6, 7, 8; 568x320 with 7 and 9; 390x844 and 844x390 with 9 | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed, 702 cases |
| `overlaps` (12 set-ups, both views, 18 cases each) | passed. Notes in 2D at 568x320: win text on a score row with 6 opponents (known), and some late bubbles wait for the win text |
| `dock` (9 set-ups) | passed |

Run before the last change to `layoutTake` (3D place of "Take +N" only), not repeated: `chairs`, `hand` (14 sizes, without safe areas), `effects` (5 sizes). All passed.

Visual rules:
- Characters and chairs: `chairs`, the same proportions for all.
- Flicker: `hand` finds no two cards of your own hand in one plane. Other cards and meshes were not measured; the merge changes none of them.
- Overlaps: covered by the checks above, apart from the leftovers.
- Forced draw: in 3D large, on low screens on the draw pile, left of the middle. In 2D the button keeps the game's own print (12 to 15 px), so it is bold but not large; the large sign there is "+10!".

Not run: `reveal`, `menus`, `tags`, `store`, `buttons`, `tv`, `game`, `contact`, `seats`, and `hand` with safe areas. Not tested: a real phone or TV, Safari, online matches.

## Decisions
- [BOT-DECIDED] Which version value? Options: `mg28`, `cl27`, or a new one. New, `20261225mg30`, for all files that had one of the two, as in lane 28.
- [BOT-DECIDED] A bubble with effect texts and characters around it? Options: only the texts, only the characters, or both. Both; the characters give way first, because a text has to be readable.
- [BOT-DECIDED] The 2D button in two lines? Options: wider piles, change the seats, or one line. One line: lane 17 needs the narrow piles, and lane 27 planned the button that way.
- [BOT-DECIDED] No place for the 2D button with 9 opponents? Options: on a label, smaller seats, or another shape of the button. Another shape, only as the last tries: all other set-ups keep their places.
- [BOT-DECIDED] The hint with 9 opponents? Options: smaller print, move the seats, or a gap of 1 px instead of 2. The gap: nothing touches, and the print stays 11 px.
- [BOT-DECIDED] The 3D button that touches a swaying character? Options: note it, or fix it. Fixed: a forced draw has to be clean, and it made `take` fail now and then.
- [BOT-DECIDED] "SKIP EVERYONE!" without a free place? Options: smaller print, on a sign, or leave it out. Left out, like "YOUR TURN": it was cut off on the buttons, and the sign on every player says the same.
- [BOT-DECIDED] The win text on the last score row also when the bubbles open after it (`late-win`)? Options: fail, or the same note as for `win`. The note: it is the same old fault.
- [BOT-DECIDED] The 3D button on characters at 320x568 with safe areas and 9 opponents? Options: fix it here, or note it. Noted: lane 28 fails it as well.
- [BOT-DECIDED] More checks than asked for? Options: only the four, or also `chairs`, `hand` and `effects`. Also those: proportions, flicker and the changed skip text.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 3D at 320x568 with safe areas and 9 opponents: "Take +10" lies on the lower half of some characters. An idea, not tried: the less high button below the piles. Place: `looks` in `layoutTake`.
- 3D at 568x320 with 5 or more opponents: with a bubble on every player "SKIP EVERYONE!" is not shown, and some skip signs lie on each other.
- 2D at 568x320 with 6 opponents, round end: the win text lies on the last score row. Old.
- The seat on the "+10!" sign (2D, 568x320): lane 31.
- The other leftovers of lanes 27 and 28 still hold.

## Merging
- Lanes 25, 29 and 31 were not tried. Lane 29 works on the bubbles: expect conflicts in `layoutBubbles`. Keep the texts and the `people` loop there.
- Lane 31 may move seats (`seats/seats.js`). Run `take` afterwards with its whole list, and with `320x568x7x10`: the 2D button and the hint have only a few px to spare there.
- Take one new version value for all, and keep `MODEL_V`.

Screenshots: `qa_shots_lane30/` (bots and cards are random, so they differ).
