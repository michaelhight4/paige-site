# Lane 29 notes: a bubble that gets longer words (branch cc/hs-lane29-bubble-replace-1225)

Cut from lane 25 at 0d30621c3. Lanes 24, 26, 27 and 28 are not merged. Nothing was pushed, rebased or deployed. The game bundle and the models are unchanged.

## The leftover of lane 25
"When the words in an open bubble are replaced by longer ones, it can touch its neighbour for one or two frames." There were two causes:

| Cause | Now |
|---|---|
| 3D: the view placed the bubbles first and changed the words after that, and the bridge spread the bubbles only in the next frame. In between a bubble could lie on its neighbour or a name, or run off the screen | The words come first, then the place, and the bridge is told before the frame is drawn |
| 2D and 3D: a bubble looks for a new place when the bubbles before it change, but only their top left corner was compared. A neighbour that got wider and kept its corner was not noticed. Seen in 2D at 568x320 with 9 opponents, for as long as the words stood there | The whole box is compared |

## Where it is
- `heapstorm/3d/heapstorm-3d.js`: `updateEmotes()` now runs at the start of `frame()`. New `watchBubbles()` calls the option `onBubbles` when a bubble opened, closed, moved or changed its size or words.
- `heapstorm/3d/heapstorm-3d-bridge.js`: `onBubbles` in `ensureView()` lays everything out at once; `key` in `layoutBubbles()` holds whole boxes.
- Version value `20261225br29`: the bridge (in `index.html`) and `heapstorm-3d.js` (in the bridge).

## Checks (headless Chromium)
`overlaps.cjs` has a new case, `replace`, in both views (20 cases per size, 18 before). Everybody emotes and one bubble gets shorter, longer or other words every 0.13 seconds, for 5 seconds. After every drawn frame no bubble may be on another bubble, a name, a button, the top bar or the hand, or off the screen. In 3D your own bubble takes part. A single case can be run with a fourth argument: `node overlaps.cjs <port> "" 568x320x9 replace`.

Frames with a fault in `replace`:

| Size, opponents | 3D before | 3D now | 2D before | 2D now |
|---|---|---|---|---|
| 844x390, 9 | 21 of 167 | 0 | 0 | 0 |
| 568x320, 9 | 36 of 219 | 0 | 7 of 238 | 0 |
| 430x932, 9 | 22 of 212 | 0 | 0 | 0 |
| 390x844, 4 | 2 of 188 | 0 | 0 | 0 |
| 1366x768, 6 and 1920x1080, 5 | 0 | 0 | 0 | 0 |

The three sizes with 9 opponents were run twice more on the finished version: 0 faults.

| Check | Result |
|---|---|
| `overlaps` (11 sizes, both views, 20 cases) | passed, with the exception lane 25 already had (2D knock-out text at 568x320 with 9 opponents) |
| `dock` (9 set-ups) | passed, also 844x390, which failed now and then in lane 25 (one run) |
| `hand` (14 sizes) | passed |
| `effects` (5 sizes, both views) | passed |
| `take` (5 sizes, both views) | passed |
| `reveal` (13 set-ups, real matches) | passed |

One run of `replace` at 844x390 stopped in the start menu (busy computer, no case was run); it passed when repeated.

Not run: `hand` with safe areas, `menus`, `tv`, `chairs`, `seats`, `contact`, `tags`, `store`, `buttons`, `game`. Characters, chairs, cards and 3D surfaces were not touched, so proportions and flicker were not measured again. Not tested: a real phone or TV, Safari, online matches, GIFs as replacement.

## Decisions
- [BOT-DECIDED] How to get rid of the late frames in 3D? Options: watch the size of the bubbles from the bridge (ResizeObserver), lay everything out in every frame, or let the view tell the bridge. The view tells it, and only when something changed: a ResizeObserver reports loop errors when a bubble turns compact, and a layout in every frame costs time on phones.
- [BOT-DECIDED] Lay out only the bubbles or all pop-ups at that moment? Options: a separate way for bubbles, or the usual `layoutPopups()`. The usual one: a single way through the code, and names, panels and texts are up to date.
- [BOT-DECIDED] Where does the new case go? Options: a new file, `dock.cjs` or `overlaps.cjs`. `overlaps.cjs`: it already has the bubbles and the test for what they may not touch.
- [BOT-DECIDED] Which words does the case use? Options: made-up long ones or the game's own. The game's own (longest: TOO EASY): longer ones cannot appear in a match.
- [BOT-DECIDED] When does the case measure? Options: before or after a frame is drawn. After: that is what the player sees.

## Leftovers
- None from this task. The other leftovers in the notes of lane 25 and before still hold; they belong to lanes 24, 27 and 28.

## Merging
No trial merge was made. In `heapstorm-3d.js` keep `updateEmotes()` at the start of `frame()` and `watchBubbles()` after `layoutTags()`. In `overlaps.cjs` `replace` adds one case per view: add 2 to the total. Take one new version value for both files.

Screenshots: `qa_shots_lane29/`, taken at the end of the `replace` case.
