# Lane 64 notes: words at the edges of a kept GIF can be read all the time (branch cc/hs-lane64-gif-mid-edge-1225)

Cut from lane 63 at 18d6af4ad. No other lane was merged. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
This closes the first leftover of `LANE_NOTES_LANE63.md`. While a kept GIF and an emoji share a bubble, the emoji now stands still in the middle of the picture. A quarter of the picture on every side is free for the whole time: the four corners, the lines along the top and the bottom, and the left and the right edge at half height. The emoji is always in view.

**The price:** what is in the very middle of the picture is covered for the whole shared time. In lane 63 it was in part covered on one side, then on the other. See Leftovers.

| Picture on the screen | Emoji's box covers | Free left and right, each | Free above and below, each |
|---|---|---|---|
| compact, 64 x 48 px (phones, 3D) | 21.6% | 26%, 17 px | 27%, 13 px |
| 64 x 50 px (2D, low phones) | 21% | 26% | 28% |
| 76 x 60 px (2D, upright phones) | 15% | 30% | 32% |
| large screens, usual shapes | 5 to 7% | 32% or more | 38% or more |

The emoji has the same size as in lane 63. Its box covers a little more of the picture (21.6% instead of 19% in the compact bubble), because at the side a part of the box lay on the rim of the bubble. The drawn emoji is smaller than its box. The size and the place of the bubble and the time the GIF stays are unchanged.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d.css` | `.hs-mark` is centred; its animation and `@keyframes hs-mark` are gone |
| `heapstorm/3d/heapstorm-3d-bridge.js` | `bubbleSays()` no longer hands over `time`, which only the jump needed; comments, version value |
| `heapstorm/3d/heapstorm-3d.js` | `paintBubble()` no longer sets that time |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | the left and the right quarter of the GIF have to be free in every frame too, not only the top and the bottom one. This takes the place of lane 60's rule (each side free for at least 1 second). The notes at the end of a line give the smallest parts |

Version value: `20261225rb64` in all 13 places. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (whole list of 10, in 4 parts at the same time) | passed |
| `dock`, the new rule on the lane 63 style (568x320, 6 opponents, 2D) | fails as it should, in 2D and after a change to 3D |
| `overlaps` (whole list of 15, in 3 parts) | passed |
| `take` (whole list of 20, in 3 parts) | passed |

- `dock` and `overlaps` found no overlap of bubbles with names, buttons, the hand, panels or other bubbles.
- GIF and emoji shared a bubble in `dock` in 568x320 with 6 opponents and in 320x568 with 4 (with and without safe areas), in 2D and after a change to 3D. The smallest free part was 26% left and right, 27% above and below.
- The look was checked with a script that is not kept, on a picture with words in all four corners and at both edges at half height (three letters each). Pictures of 320x568, 390x844 and 1366x768 (2D and 3D) and of 568x320 and 844x390 (2D) were looked at: the emoji covers none of the words. In 3D the bubble had moved before the picture was taken in 568x320 and 844x390, so there it was only measured.

Not run, because only the inside of the bubble changed: `open_seats`, `reveal`, `tags`, `menus`, `store`, `buttons`, `tv`, `game`, `seats`, `effects`, `chairs`, `hand`, `contact`. Not tested: a real phone, Safari, online matches, real GIFs from the internet.

## Decisions
- [BOT-DECIDED] Where does the emoji stand so that the edges stay free? Options: the middle, a jump between the middle of the top and of the bottom, half outside the bubble, or a larger bubble. The middle: a jump between top and bottom would cover captions, which lane 63 had made free, and outside or larger could lie on a name or button.
- [BOT-DECIDED] Free the middle for a part of the time? Options: a short move to a side, or stand still. Stand still: every other place inside the picture covers an edge or a caption, and the goal is the whole time.
- [BOT-DECIDED] A smaller emoji, to cover less? Options: smaller, or as it is. As it is: 22 px is already 15 px high in the smallest 2D bubble, and 21.6% is within the limit of 22%.
- [BOT-DECIDED] What of the time handed to the table view for the jump? Options: leave it, or take it out. Out: nothing uses it any more.
- [BOT-DECIDED] The rule in `dock` for the sides? Options: keep "1 second free", or a quarter free all the time. A quarter: the same as above and below, and it holds the new goal.
- [BOT-DECIDED] Screenshots? Options: keep some, or none. None: the disk is nearly full. They were looked at and deleted.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The middle of the picture is covered for the whole shared time (up to 3.5 seconds), for example a face or a word there. If the GIF was seen alone before the emojis came, its middle was free then. If it was never seen alone, its middle is never seen.
- Words at an edge that are longer than about a quarter of the picture, or lines higher than a quarter, can still be touched by the emoji. A line across the whole width at half height is covered in the middle.
- In 3D a bubble that is not compact keeps the shape of the GIF. In a very wide one (3 to 1) on a large screen only 22% is free above and below (26% on phones); left and right 37% or more is free. Very tall ones (narrower than 3 to 4) were not tested.
- The game cuts GIFs to the shape of the bubble, so words at the very edge can be cut without any emoji.
- After a change from 2D to 3D the GIF can stay a little longer than its time (see lane 54).
- The other leftovers of `LANE_NOTES_LANE60.md`, `LANE_NOTES_LANE59.md` and `LANE_NOTES_LANE54.md` still hold.

## Merging
- Take `.hs-mark` of this lane in place of those of lanes 60 and 63. `@keyframes hs-mark`, `time` in `bubbleSays()` and the `animationDuration` in `paintBubble()` have to go. The `animationDuration` in `keepWords()` stays: the bubble itself needs it.
- Take one new version value for all merged lanes, and keep `MODEL_V`.
