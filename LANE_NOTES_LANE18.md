# Lane 18 notes: headless QA regression sweep (branch cc/hs-lane18-qa-regression-1224)

Cut from lane 16 at e9c47c318. Nothing was pushed, merged or deployed. No online data touched, no paid calls. The game bundle and the model files are unchanged.

## In short
- Every check was run on e9c47c318, and its pictures were looked at for Gary's visual rules.
- Seven faults were found that no check reported, and all are fixed. Two new checks, `chairs.cjs` and `overlaps.cjs`, and a stricter `effects.cjs` keep them from coming back.
- On this branch alone, `dock.cjs` still fails in 2 of 9 set-ups. Both belong to lane 16 and pass in a trial merge with it.

## Every check and its result
"Base" is e9c47c318, "now" is the final code of this branch.

| Check | Base | Now |
|---|---|---|
| `store` (2 sizes) | passed | passed |
| `game` (3 sizes) | passed, after time-outs in the start menu ¹ | passed |
| `buttons` (6 sizes) | passed | passed |
| `effects` (5 sizes, both views) | passed as it was; **the stricter version fails** at 360x640 and 568x320 in 3D | passed, stricter version |
| `tags` (208 cases) | passed | passed on repeating (once the test browser crashed) |
| `tv` (10 set-ups) | passed | passed |
| `hand` (14 sizes) | passed | passed |
| `hand`, safe areas (9 phones and 1920x1080) | passed on repeating ¹ ² | passed |
| `reveal` (13 set-ups, real matches) | 12 passed, 320x568 2D on repeating ¹ | passed |
| `dock` (9 set-ups) | **2 fail** (568x320 and 844x390 with safe areas ³), 2 only on repeating ¹ | the same 2 fail ³ |
| `contact` (all 77 characters) | all load, 0 errors; sizes differ (see below) | all load, 0 errors |
| `seats` (4 characters, 5 seats, looked at) | Elf and Pirate hold cards in the rail | clear |
| `chairs` (new, 77 characters on 9 chairs) | **fails**: 30 characters too small, 8 with cards in the rail | passed |
| `overlaps` (new, 9 sizes, both views) | **fails** in all 9 sizes | passed, one noted exception |
| `cards`, `sleeves` (from lane 13 ⁴) | **fail**: 3D card faces, classic back and draw pile sleeve of lanes 12 and 13 are not on this branch | not repeated, not changed here |
| `seams` (from lane 13 ⁴) | **fails**: 164 flickering pixels, 0 from your place | fails: 86, 0 from your place |

0 console or WebGL errors in the runs that finished. `seams` and `contact` ran just before or beside the last one-line changes to "YOUR TURN", which do not touch the 3D scene; all others ran on the final code.

¹ The game ignores a press longer than 450 ms (rule in the game bundle). With four lanes testing at once the simulated click took longer, and the match never started. `game.cjs` and `buttons.cjs` now try again.
² Seen once each and not again: at 932x430 a picker button cut off (base; two repeats passed), and at 360x640 a bubble on a name and on another bubble (while this lane was editing files; two repeats on each version passed).
³ Scores and swap list scroll in the table view, because the whole hand of lane 16 needs more room. Lane 16 has fixed it (smaller hand while a panel is open).
⁴ Read from cc/hs-lane13-drawpile-sleeve-1224 into a scratch folder. They come to this line of work with lane 15, which owns that merge, so they were not added here.

## Gary's visual rules
- **Flicker (z-fighting):** none with a card involved, straight at each opponent, from above and from your place (`sleeves.cjs`, part 3, on the base). Seams inside characters are fixed by lane 13.
- **Overlaps:** five faults, fixed.
- **Character and chair:** two faults, fixed.

## What was wrong and is fixed
| Fault | Now |
|---|---|
| Characters were sized by standing height. Long-legged ones reached only 0.55 m above the seat, big-headed ones 1.10 m, on the same chair | 0.77 to 1.10 m for all 77, the same on each of the 9 chairs |
| Elf, Witch, Pirate, Viking and four Meshy characters held their cards partly inside the table rail | No card below the top of the rail |
| Storm text under the name tags: when the same player called STORM again after a change of view, the text kept its old place | It looks for a free place at every storm |
| 2D: emote bubbles of the upper seats lay on the top bar, on desktop over "Host Table BG" and the character button | They move beside the seat |
| Storm, win and knock-out texts lay on emote bubbles | They go to another place, or get smaller |
| "YOUR TURN" lay on the swap prompt (2D, 568x320). In the table view it was behind the prompt | It moves off prompts and names |
| 2D: while the storm shook the table, bubbles looked for new places and could end under the storm text | They stay where they are during the shake |

Where it is (all in `heapstorm/3d/`):
- `heapstorm-3d.js`: `characterScale`, `fitChair`, `sitOnChair`, `FAN_MIN_Y`. An unused chest measurement (`alignChestToTable`) was removed.
- `heapstorm-3d-bridge.js`: `layoutBubbles` (when bubbles move) and `layoutEffects` (texts).

Version value: `20261224qa18` for the bridge (`index.html`) and heapstorm-3d.js (import in the bridge). heapstorm-3d.css did not change. `MODEL_V` is unchanged.

## Decisions
- [BOT-DECIDED] What makes the sizes of the characters uniform? Options: standing height (as before), chairs in different sizes, or height above the seat. Height above the seat, between 0.9 and 1.1 m by the model's own measurements: all chairs stay alike, and an elf and a colossus may still differ a little.
- [BOT-DECIDED] Characters with tall hats, whose hands were at the height of the rail? Options: lift only the cards out of the hands, make them larger, or raise the chair. Raise the chair, as the Meshy characters already do; the cards also have a lowest height as a safety.
- [BOT-DECIDED] A bubble or a text, which one gives way? Options: hide bubbles, leave them covered, or move the text. The text: free of everything first, then (2D) over a card fan, then the first line of the round-end panel, and only then over a bubble.
- [BOT-DECIDED] "YOUR TURN" on top of an open prompt or a name? Options: leave it, move it, or leave it out. It moves; without a free place it is left out, because the prompt itself asks you to act.
- [BOT-DECIDED] Bubbles during the storm's shake? Options: follow in every frame, stop the shake, or stay put. Stay put: they shake along with their seat.
- [BOT-DECIDED] Where do the new checks go? Options: into `dock.cjs`, or files of their own. Own files: lane 15 is changing `dock.cjs`, and each file has one subject.
- [BOT-DECIDED] The 450 ms press limit? Options: change the game bundle, or leave it. Left: it keeps a long press or a swipe from starting something. Only the tests try again.
- [BOT-DECIDED] Lane 13's checks? Options: copy them here, or only run them. Only run: lane 15 brings them, and copies could drift apart.

## Leftovers
- 2D at 320x568: a knock-out text can lie on a bubble when several players emote at that moment. There is no free place. `overlaps.cjs` prints it as a note.
- A bubble that opens while a text is already on the screen (about 2.5 seconds) does not move the text.
- 2D: seat parts that lie on each other or on the draw pile, and a portrait under the "3D Table" button at 320x568 with safe areas, belong to lane 17. They were seen and not touched.
- The larger characters have longer arms. The robe of the Crimson Autumn Archer and the claws of The Watcher now hang a little over the rail.
- Skip signs can lie on a bubble below a name tag at 568x320 for a moment.
- A press longer than 450 ms does nothing in the menu. A slow presser could notice it.
- Not tested: a real phone or TV, Safari, real online matches.

## Merging
Trial merges, no branch changed:
- **Lane 16** (d54a4b75f): no conflicts. In the merged copy `dock.cjs` passes in the two set-ups that fail here, and `overlaps.cjs` in the 2 sizes tried last.
- **Lane 19** (ba3ac0e34): only the list of checks in `tools/meshy_rig/README.md`. Keep both.
- **Lane 15** (a3571c0b1), merged result not run:
  - Version values: take one new value for all.
  - Comment above the card sleeves in the bridge: take lane 15's.
  - `layoutBubbles`: keep this lane's line about `.hs-storm-shake` and its longer `crowd = ...`, and lane 15's `plain` and `hush([])`.
  - `attachCharacter` in heapstorm-3d.js: take lane 15's `clone.traverse` line (`splitSides`) and leave out `clone.position.y = ...`; `sitOnChair` does that now.
- **Lane 17** (9bef59942, work may still go on), merged result not run: only the version value in `heapstorm/index.html`. Keep its two new lines for `seats/`. It changes the 2D seats, so run `overlaps.cjs` after merging it.

After merging run `chairs`, `overlaps`, `dock`, `effects` and `hand`.

Screenshots: `qa_shots_lane18/`. "BEFORE" is e9c47c318. Cards and characters differ in 02 because every match is dealt anew.
