# Lane 63 notes: words in the corners of a kept GIF can be read all the time (branch cc/hs-lane63-gif-words-half-1225)

Cut from lane 60 at a7c693561. No other lane was merged. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
This closes the first leftover of `LANE_NOTES_LANE60.md`. While a kept GIF and an emoji share a bubble, the emoji now stands halfway up the left side of the picture, and jumps to the right side when half of the time is over. All four corners, and the lines along the top and the bottom where words usually stand, are free for the whole time. The emoji is always in view.

**This changes lane 60 in one point:** the jump, its moment and its direction (left to right) are kept, but the emoji no longer stands in the corners themselves. Inside the picture it cannot stand in a corner and leave that corner free.

| Picture | Emoji's box covers | Free above and below the box |
|---|---|---|
| 64 x 50 px (2D, low phones) | 19% (18% before) | 28% of the height each, 14 px |
| 76 x 60 px (2D, upright phones) | 13% | 32%, 19 px |
| compact, 64 x 48 px (2D and 3D) | 19% | 27%, 13 px |
| large screens | 3 to 6% | more than 35% |

The drawn emoji sits about 1 px lower than its box: at least 21% of the height stays free below it. The size of the emoji and of the bubble, the place of the bubble and the time the GIF stays are those of lane 60.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d.css` | `.hs-mark` is centred in height, `@keyframes hs-mark` only changes the side |
| `heapstorm/3d/heapstorm-3d-bridge.js` | comments, version value |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | new rule: the top and the bottom quarter of the GIF have to be free of the emoji's box in every frame. The notes at the end of a line give the smallest part. Lane 60's rule (each side free for at least 1 second) stays |

Version value: `20261225rb63` in all 13 places. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (whole list of 10, in parts) | passed |
| `dock`, the new rule on the lane 60 style (568x320, 6 opponents, 2D) | fails as it should, in 2D and after a change to 3D |
| `overlaps` (whole list of 15, in parts) | passed |
| `take` (whole list of 20, in parts) | passed |

- `dock` and `overlaps` found no overlap of bubbles with names, buttons, the hand, panels or other bubbles.
- GIF and emoji shared a bubble in `dock` in 568x320 with 6 opponents and in 320x568 with 4 (with and without safe areas), in 2D and after a change to 3D. The emoji was 1.4 to 1.6 seconds on each side.
- The look was checked with a script that is not kept, on a picture with words in all four corners. Pictures of 568x320 (2D and 3D) and 390x844 (3D) were looked at: the emoji covers none of the words. The sizes in the table were measured there too (also 320x568, 844x390, 1366x768).

Not run, because only the inside of the bubble changed: `open_seats`, `reveal`, `tags`, `menus`, `store`, `buttons`, `tv`, `game`, `seats`, `effects`, `chairs`, `hand`, `contact`. Not tested: a real phone, Safari, online matches, real GIFs from the internet.

## Decisions
- [BOT-DECIDED] How do both corners stay free all the time? Options: the emoji half outside the bubble, a larger bubble, a smaller picture, a see-through emoji, a faster change of corner, or the emoji halfway up the side. Halfway up the side: outside or larger could lie on a name or button, a smaller picture makes the words smaller, see-through makes the emoji hard to see, and a faster change still covers a corner half of the time.
- [BOT-DECIDED] What of lane 60's change of corner? Options: keep the corners as they are, drop the change, or keep the jump from left to right at the new height. Keep the jump: the corners themselves cannot be kept with this goal, and the jump still shows what is behind the emoji, also words across the middle.
- [BOT-DECIDED] Limit in `dock`? Options: a third, a quarter, or a fifth of the height. A quarter: the emoji is 22 px high in a picture of 48 px, so a third is not possible, and a line of words in a GIF is seldom higher than a quarter.
- [BOT-DECIDED] Screenshots? Options: keep some, or none. None: the disk is nearly full. They were looked at and deleted.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Words at half height, at the left or right edge, are covered for half of the shared time. Words higher than about a quarter of the picture, or in two lines, can still be touched by the emoji.
- In 3D a bubble that is not compact keeps the shape of the GIF. In a very wide one (more than about 3 to 1) less than a quarter is free above and below. Not tested.
- The game cuts GIFs to the shape of the bubble, so words at the very edge can be cut without any emoji.
- After a change from 2D to 3D the GIF can stay a little longer than its time (see lane 54); the emoji then stays on the right side for the rest.
- The other leftovers of `LANE_NOTES_LANE60.md`, `LANE_NOTES_LANE59.md` and `LANE_NOTES_LANE54.md` still hold.

## Merging
- Take `.hs-mark` and `@keyframes hs-mark` of this lane in place of those of lane 60, and keep `time` in `bubbleSays()` and the `animationDuration` in `paintBubble()`.
- Take one new version value for all merged lanes, and keep `MODEL_V`.
