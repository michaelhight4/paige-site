# Lane 41 notes: word bubbles off names and panels at a 2D round end (branch cc/hs-lane41-reveal-bubbles-1225)

Cut from lane 37 at 2bbfd8b7d; its win-text fix (panel shape `rc`) is unchanged. Lanes 38 and 39 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- 2D at 568x320 with 6 opponents, round end with a reveal and bubbles all at once: no bubble lies on a name or a panel any more.
- Cause: the layout already told word bubbles without room to wait, but the CSS hid waiting bubbles only in the 3D view. In 2D they stayed, at full size.
- Waiting bubbles come back at their usual size when the panels close, if their 3.5 seconds are not over by then.
- `take`, `open_seats`, `overlaps` and `dock` pass on their lists. Some parts needed a second run, see below.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d.css` | `data-hs-wait` hides a bubble in 2D as well |
| `heapstorm/3d/heapstorm-3d-bridge.js`, `layoutBubbles` | An emoji on a closed-up one-line seat is a little smaller (about 17 px print). It reached 1 to 2 px over a panel beside it, with safe areas and with 9 opponents |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs`, `overlaps.cjs` | see "Checks" |

Version value: `20261225rb41` in all 13 places. `MODEL_V` stays `20261224t2`.

## Checks (headless Chromium, final code)
New in the checks:
- `overlaps` skipped every bubble marked as waiting, even one that could be seen. It now goes by what is on the screen.
- `dock` has this set-up in its list, 2D only. It also looks at the bubbles after the reveal has closed, and after the round-end panel has closed: then all have to be back.
- `dock`: `ONLY=568x320x6x0x2D` runs any set-up (width, height, opponents, safe areas, view).

| Check | Result |
|---|---|
| `dock` (10 set-ups) | passed. 390x844 did not get past the start menu at first (time-out), passed when run again |
| `take` (whole list of 20, and 568x320 with 6 and +10) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed. 7 and 8 opponents did not get past the start menu at first (time-out), passed when run again |
| `overlaps` (whole list of 15) | every set-up passed, but not all at the first try, see below |
| `overlaps`, 320x568 with 9 (not in the list) | 1 of 3 runs passed: 3D bubble on a character |
| Round end, reveal and bubbles in 2D: 568x320 with 6, 7, 8, 9; 667x375 with 9 | passed |

The PC was at 93 to 100% load, shared with other lanes. In the first `overlaps` run four set-ups at 568x320 failed:
- 6, 7 and 8 opponents, 2D: storm text on a bubble. 6 and 7 then passed twice each, 8 passed twice.
- 5 opponents, 3D: bubble on a character. Passed when run again (once).

I take these for effects of the load, but that is not proven.

Visual rules:
- Overlaps: covered by the checks above, apart from the leftovers.
- Forced draw: `take`, unchanged.
- Characters, chairs, cards and meshes: nothing of them changed, `chairs` and `hand` were not run.

Not run: `reveal`, `menus`, `tags`, `store`, `buttons`, `tv`, `game`, `contact`, `seats`, `chairs`, `hand`, `effects`. Not tested: a real phone, Safari, online matches. Panels and bubbles in the checks are the game's own markup, put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] Word bubbles without room beside a reveal and the round-end panel? Options: tiny print, over the name on the own card, smaller panels, or wait. Wait: that was the design already, only the hiding was missing in 2D. Every other option covers something or is hard to read.
- [BOT-DECIDED] An emoji that reaches over a panel? Options: more space beside the panel, or a slightly smaller emoji. The emoji: more space would make the reveal's cards smaller.
- [BOT-DECIDED] 568x320 with 6 opponents in the list of `dock`? Options: both views, 2D only, or leave it out. 2D only: 3D would always fail on the older faults below.
- [BOT-DECIDED] The mark for waiting bubbles in `overlaps`? Options: keep skipping them, or go by what can be seen. What can be seen: skipping them is why this fault was never found.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Words that wait can be missed when the panels stay open longer than the bubble lasts (3.5 seconds). Emojis are always shown.
All of these were there before:
- 568x320 with 6 opponents, 3D: the scores at the round end scroll, and so does the swap list with long names and a reveal.
- 568x320 with 6 opponents and safe areas, 2D, round end: the reveal shows only its heading, and the scores scroll.
- 568x320 with 9 opponents, 2D: `dock` still finds other faults (picker or turned reveal over a seat, swap choice with the reveal's heading only, scrolling scores).
- 320x568 with 9 opponents, 3D: a bubble can lie on a character. Lane 39 worked on this.
- The other leftovers of lane 37 still hold.

## Merging
- `layoutBubbles` was changed in lane 39 too. Here it is one line (the `const kind = bubKind(e), pic = ...` line and the `to = ...` below it) and a comment.
- `dock` counts 4 more cases per set-up. When the 3D scores at 568x320 fit, take the `'2D'` off the last set-up in its list.
- Take one new version value for all, and keep `MODEL_V`.

Screenshot: `qa_shots_lane41/01_reveal_bubbles_2d.jpg`. Top: 6 opponents. Bottom: after the panels have closed, taken from the run with 9 opponents (the check passed there and with 6).
