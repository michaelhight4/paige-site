# Lane 85 notes: the time of kept words stands still with the page (branch cc/hs-lane85-keep-time-1225)

Cut from lane 84 at 716e8093d. Lane 68 (cc/hs-lane68-lane65-66-67-merge-1225) was only read with git. Nothing was merged, pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- Closes the leftover of lane 84: the 3.5 seconds of kept words no longer run on while the page stands still, for example while the 3D view is built.
- Version value `20261225mg85` in all 13 places. `MODEL_V` stays `20261224t2`.
- The fixes of lanes 80, 82 and 84 are not touched.

## What changed
| Where | Now |
|---|---|
| `keepTime` (new, above `keepWords` in `heapstorm-3d-bridge.js`) | the idea of lane 68: each kept copy has a clock in drawn frames, in place of `setTimeout`. A frame counts for 100 ms at most |
| `keepWords` | sets `hsShown` (the clock runs or stands still) and `hsLeft` (ms left) in place of `hsTimer`. The rules are the same: the time starts again when words have to wait again or an emoji of the same player goes first. New: not on the screen = the time stands still |
| `layoutPopups` | while the 3D view loads there is no room to lay out and `keepWords` is not called: here the clocks are stopped too. Lane 68 does not have this |
| `keepTime`, 2D | the fade at the end of the words (CSS, 3.5 seconds) ran on too, so the words were there but could not be seen. It now follows the clock. Lane 68 does not have this |
| `qa/dock.cjs` | see below |

`dock` counts the time words are seen in drawn frames too, only while they are not faded out, and fails under 3 or over 4.3 seconds. New steps: the page stands still for 2.5 seconds while the words are read (wherever words wait), and the view changes from 2D to 3D meanwhile (`end2D`, where words wait: 568x320 with 9 opponents). The notes it prints show the times and the longest frame.

## Checks (headless Chromium, final code, 6 parts side by side, 19 minutes)
| Check | Result |
|---|---|
| `dock` (all 34 set-ups) | passed |
| `overlaps` (its 16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed |
| `take` (all 26 set-ups) | passed |
| `tv` (all 10 sizes, also 3840x2160) | passed |

No overlaps between emote bubbles, name tags, buttons and hand cards were found. Nothing had to be repeated.

How long kept words could be seen, 568x320:

| | Lane 84 | Now |
|---|---|---|
| page stands still for 2.5 seconds, 2D | 1.0 s | 3.3 s |
| the same, 3D | 1.1 s | 3.3 to 3.4 s |
| change from 2D to 3D | 0.6 to 0.8 s | 3.2 to 3.4 s |

The rest up to 3.5 seconds is mostly the fade in and out, which does not count as seen. The lane 84 values are from one or two runs with the new `dock`. The 3D one is at 9 opponents, before faded words were left out of the count.

- Known note, as before: at some sizes late bubbles wait for the win text (`overlaps`).
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches, a change from 3D to 2D while words are read. Panels and most bubbles in the checks are put in by the test. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] How much of lane 68's `keepWords`? Options: all of it, or only the clock. Only the clock: the rest (emoji on a kept GIF, going on with the time left after an emoji) belongs to lanes 51 to 66, which are not in here.
- [BOT-DECIDED] Words that have to wait for a moment only? Options: go on with the time left (lane 68, under 100 ms), or start again as in this line. Start again: that rule is not part of the leftover.
- [BOT-DECIDED] Words that are not on the screen while the 3D view loads? Options: start again, or stand still. Stand still, as in lane 68: starting again could show them for up to 7 seconds.
- [BOT-DECIDED] The fade in 2D? Options: leave it as in lane 68, or let it follow the clock. Follow: else the time that was won back would be spent on words nobody can see.
- [BOT-DECIDED] Where does `dock` change the view? Options: in the set-ups that run both views, or in `end2D`. `end2D`: in the others no words wait, so the step would check nothing.
- [BOT-DECIDED] Lane 68's other change to `dock` (turns timed from no bubble at all)? Options: take it, or leave it. Leave it: it has nothing to do with the clock.
- [BOT-DECIDED] The branch was there already, at 716e8093d and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Which version value? Options: keep, or a new one. New: `20261225mg85`, shipped files changed.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- `dock` at 568x320 with 9 opponents in the whole 3D view (`ONLY=568x320x9x1x3D`, not in its list) fails on lane 84 and here in the same way: swap list, small tags, scores that scroll. Not looked into.
- The other leftovers of lane 84 still hold, also the swap list at 844x390 (lane 83).

## Merging
- Lanes 68 and 81: they have their own `keepTime`, which reads `hsIs`; here it is `hsShown`. Take their `keepTime` and `keepWords`, then add the two things lane 68 lacks: stop the clocks in `layoutPopups` when there is no room (`hsIs = ''`), and let the 2D fade follow the clock (mind their `animationDuration`). Lane 81's code was not read.
- Keep the two new steps in `dock`: they fail without these.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
