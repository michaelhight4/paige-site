# Lane 60 notes: words in the corner of a kept GIF can be read (branch cc/hs-lane60-gif-corner-words-1225)

Cut from lane 59 at 2dde6fb5b. Lanes 57 and 58 are not in here. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
This closes the second leftover of `LANE_NOTES_LANE59.md`. While a kept GIF and an emoji share a bubble, the emoji stands in the lower left corner for the first half of that time, then jumps to the upper right corner for the second half. So words in either corner can be read, and the emoji is always in view.

- Size and look of the emoji are those of lane 59, so it covers as much as before: 18% of a 64 x 50 px picture, 13% of 76 x 60 px, 17% of the compact bubble on phones, less on large screens.
- The bubble has the same size and place, and the GIF comes back as before: 3.8 seconds after the first emoji, for the time it had left.
- A GIF that nobody has seen yet has each corner free for about 1.75 seconds. One that was seen alone before has less time left, but its corners were free then too.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d.css` | `.hs-mark` has an animation with one jump, `@keyframes hs-mark`. It lasts as long as the `animation-duration` of the bubble around it |
| `heapstorm/3d/heapstorm-3d-bridge.js` | `bubbleSays()` hands that time to the table view (`time`), version value |
| `heapstorm/3d/heapstorm-3d.js` | `paintBubble()` sets it on the bubble in 3D |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | new rule: the left and the right side of a GIF each have to be free of the emoji for at least 1 second in all. The notes at the end of a line give the time on each side |

Version value: `20261225rb60` in all 13 places. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (whole list of 10, in two halves at the same time) | passed |
| `dock`, the new rule on the lane 59 style (568x320, 6 opponents, 2D) | fails as it should: the left of the GIF is free for only 0.6 to 0.7 seconds |
| `overlaps` (whole list of 15, in two halves) | passed |
| `take` (whole list of 20, in two halves) | 18 passed, 2 faults, see below; both sizes passed when run again |

- The faults in `take`, with the processor at or near 100% from the other checks: in 568x320 with 4 opponents the click on "Resume bots game" ran out of time, and in 360x640 with 9 opponents a bubble lay on an opponent or their cards once in 3D ("3D emotes"; only words and plain emojis there, no GIF). Run again, 568x320 passed twice and 360x640 four times, on this code and on that of lane 59. The cause of the second one is not known.
- Time on each side as measured in `dock`: 1.4 to 1.6 seconds left and right, in 568x320 with 6 opponents and 320x568 with 4 (with and without safe areas), in 2D and after a change to 3D. No overlap with names, buttons, the hand, panels or other bubbles.
- `dock` was also run once in 568x320 with 6 opponents in 3D, which is not in its list. It has 13 faults there, all about the scores and the swap list (scores scroll, half a row, swap list fades out), none about bubbles. `LANE_NOTES_LANE54.md` lists older faults in that set-up. The lane 59 code was not run there to compare.
- Both corners were looked at with a script that is not kept, on a picture with words at the top and the bottom (320x568, 568x320, 390x844, 1366x768, 2D and 3D): the words in the free corner are whole.

Not run, because only the inside of the bubble changed: `open_seats`, `reveal`, `tags`, `menus`, `store`, `buttons`, `tv`, `game`, `seats`, `effects`, `chairs`, `hand`, `contact`. Not tested: a real phone, Safari, online matches, real GIFs from the internet.

## Decisions
- [BOT-DECIDED] How do the words in the corner become readable? Options: another fixed corner, the emoji beside the picture, a smaller picture, a smaller or see-through emoji, or a change of corner. A change of corner: another fixed corner only moves the problem, beside needs a larger bubble, for which small screens have no room, and the others make the GIF or the emoji hard to see.
- [BOT-DECIDED] Which corners? Options: lower left and lower right, or lower left and upper right. The opposite ones: words often run along the whole lower edge, and this way that edge is free for half of the time.
- [BOT-DECIDED] How often does it change? Options: every second or so, or once halfway. Once: each corner gets the longest time in one piece, and there is less movement.
- [BOT-DECIDED] Slide or jump? Options: slide across the picture, or jump. Jump: a slide would cover the middle, and a jump also suits players who want less motion.
- [BOT-DECIDED] Where does the time come from? Options: a timer in the bridge, or CSS with the time the bubble already has. CSS: no new state or timer.
- [BOT-DECIDED] Limit in `dock`? Options: 1 second, or half of the time. 1 second: the same as `REST_MS`, below which words count as too short to read.
- [BOT-DECIDED] Screenshots? Options: keep some, or none. None: the disk is nearly full. One sheet was looked at and deleted.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Words are still covered for half of the shared time, only not in both corners at once.
- After a change from 2D to 3D the GIF can stay a little longer than its time (see lane 54); the emoji then stays in the upper right corner for the rest.
- Once in `take` a bubble lay on an opponent in 3D (360x640, 9 opponents), see Checks.
- The other leftovers of `LANE_NOTES_LANE59.md` and `LANE_NOTES_LANE54.md` still hold. The bubble that changed size back and forth in 844x390 (lane 59) did not come up in this run; its cause is still not known.

## Merging
- Take `.hs-mark` with its animation and `@keyframes hs-mark`, together with `time` in `bubbleSays()` and the `animationDuration` in `paintBubble()`. Without those two the emoji does not change its corner in 3D.
- Take one new version value for all merged lanes, and keep `MODEL_V`.
