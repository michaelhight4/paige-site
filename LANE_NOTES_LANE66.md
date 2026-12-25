# Lane 66 notes: the middle of a kept GIF can be seen for a part of the time (branch cc/hs-lane66-gif-middle-1225)

Cut from lane 64 at 6277ea60a. No other lane was merged. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
This closes the first leftover of `LANE_NOTES_LANE64.md`. While a kept GIF and an emoji share a bubble, the emoji goes through three steps of 1 second each, again and again:

| Second | Emoji | Free in the middle |
|---|---|---|
| 1 | full size, in the middle, as in lane 64 | nothing |
| 2 | half size, lower left quarter of its own box | upper half and lower right |
| 3 | half size, lower right quarter of its own box | upper half and lower left |

- The emoji never leaves the box it had in lane 64. So the corners and edges that lane 64 made free stay free the whole time, and the emoji never covers more than before (at most 21.6%, small about 5.5%).
- A GIF stays 3.5 seconds. A GIF that nobody has seen alone has every part of its middle free for 1 second, and the upper half of the middle for 2 seconds in one piece. If it was seen alone before, that time comes on top, so it is always at least 1 second for every part.
- The emoji is always in view and always solid. Small it is 11 px high on phones, 9.9 px where the bubble shrinks to 90%.
- The size and the place of the bubble and the time the GIF stays are unchanged.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d.css` | `.hs-mark` has an animation again, `@keyframes hs-mark`: only its scale and the corner it shrinks to |
| `heapstorm/3d/heapstorm-3d-bridge.js` | comment, version value |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | two new rules: each quarter of the middle has to be free for at least 1 second in all, and the emoji may never be lower than 8.5 px. The notes at the end of a line give both. Lane 59's and lane 64's rules stay |

Version value: `20261225rb66` in all 13 places. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (whole list of 10, in 4 parts at the same time) | passed |
| `dock`, the new rule on the lane 64 style (568x320, 6 opponents, 2D) | fails as it should, 3 times of 3: 0.6 to 0.7 seconds free, in 2D and after a change to 3D |
| `overlaps` (whole list of 15, in 3 parts) | 14 passed, 1 fault, see below; that size passed twice when run again |
| `take` (whole list of 20, in 3 parts) | passed |

- GIF and emoji shared a bubble in `dock` in 568x320 with 6 opponents and in 320x568 with 4 (with and without safe areas), in 2D and after a change to 3D. Every part of the middle was free for 1.5 to 1.6 seconds in all, 0.6 of them before the emoji came. The smallest free part was 26% left and right, 27% above and below. The emoji was never lower than 9.9 px.
- The fault in `overlaps`: 568x320 with 9 opponents, 2D, storm text without words on three bubbles, once. There is no GIF in that step. Run again, this code and the lane 64 style passed twice each. The cause is not known.
- One fault in the first `dock` run of 568x320 with 6 opponents: after a change to 3D, with many emojis, an emoji was out of view for 1.5 seconds. It did not come back in 3 more runs, nor in 3 with the lane 64 style. The cause is not known.
- Apart from these two, `dock` and `overlaps` found no overlap of bubbles with names, buttons, the hand, panels or other bubbles.
- The look was checked with a script that is not kept, on a picture with a face in the middle and words in all corners and at both edges: 568x320 and 1366x768, 2D and 3D, all three steps. The face can be seen in steps 2 and 3, and the emoji covers none of the words. 320x568 was not looked at (the script got no bubble there), `dock` measured it.
- One `dock` run was stopped because the disk was full for a short time (a Windows update), and was started again from the beginning.

Not run, because only the inside of the bubble changed: `open_seats`, `reveal`, `tags`, `menus`, `store`, `buttons`, `tv`, `game`, `seats`, `effects`, `chairs`, `hand`, `contact`. Not tested: a real phone, Safari, online matches, real GIFs from the internet.

## Decisions
- [BOT-DECIDED] How does the middle become free? Options: move the emoji to a side, make it see-through, hide it for a time, or make it small for a time. Small for a time: a side covers an edge that has to stay free, see-through is hard to see on many pictures, and hidden breaks the rule that the emoji stays in view.
- [BOT-DECIDED] How small? Options: 60%, half, or less. Half: from there on two places are enough to show every part of the middle; larger always covers the very middle, less is hard to recognise.
- [BOT-DECIDED] Where does the small emoji stand? Options: one place, lower left then lower right, or opposite corners. Lower left then lower right: one place would hide a part for good, and this way the upper half (eyes of a face) is free for 2 seconds in one piece.
- [BOT-DECIDED] What comes first? Options: small or full size. Full size: the player sees at once which emoji it is.
- [BOT-DECIDED] Where does the time come from? Options: the time left of the bubble, handed to the table view as in lane 60, or fixed steps of 1 second. Fixed steps: CSS alone does it, and with the time a GIF was seen alone every part still gets at least 1 second.
- [BOT-DECIDED] Slide or jump? Options: slide, or jump. Jump: as in lane 60, it also suits players who want less motion.
- [BOT-DECIDED] Start again with full size when a new emoji comes? Options: start again, or go on. Go on: with an emoji every 2 seconds a restart would cut the free time of the middle.
- [BOT-DECIDED] Limits in `dock`? Options: 0.5 or 1 second for the middle; 8.5 px or more for the emoji. 1 second, the same as `REST_MS`, below which words count as too short to read. 8.5 px: half of the 17 px `dock` asks of a full-size emoji.
- [BOT-DECIDED] Screenshots? Options: keep some, or none. None: the disk is nearly full. One sheet was looked at and deleted.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The whole middle is never free in one moment while the emoji is there: a quarter of it is covered in seconds 2 and 3. A word across the middle is read in two halves.
- An emoji that comes while the old one is small is small at first, for up to 2 seconds.
- Two single faults that did not come back, see Checks: storm text on bubbles in `overlaps`, and an emoji out of view after a change to 3D in `dock`.
- 11 px is small for an emoji with fine detail. Not looked at on a real phone.
- In 568x320 with 4 opponents (2D) the draw pile lies over the lowest part of a GIF bubble at the second seat, by about 20 px. It was seen with a bubble put in by a script, at the same place with the lane 64 style, so it is not from this lane. `dock` and `overlaps` do not check bubbles against the draw pile in 2D.
- The other leftovers of `LANE_NOTES_LANE64.md` (from the second one on) still hold.

## Merging
- Take `.hs-mark` and `@keyframes hs-mark` of this lane in place of those of lanes 60, 63 and 64. `time` in `bubbleSays()` stays out, as in lane 64.
- The 1 second steps go with `WORDS_MS` (3.5 seconds) in the bridge. If that becomes shorter, make the steps shorter too.
- Take one new version value for all merged lanes, and keep `MODEL_V`.
