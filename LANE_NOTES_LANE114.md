# Lane 114 notes: "a bubble changes size 3 times", 2D to 3D GIFs (branch cc/hs-lane114-bubble-steps-1226)

Cut from lane 113 at 7af152081. Closes lane 112's leftover "A bubble changes size 3 times" in `end2D`, "2D to 3D GIFs together with emojis". Nothing was pushed or merged, no other worktree was changed.

## In short
- This time the game was wrong. At 568x320 a GIF jumped for the player, for example 0.52 > 1 > 0.8 > 0.9 within half a second after the panels closed.
- Table view: a bubble that has just opened or changed its size now rests for 1 second, unless something comes into it.
- `dock` hardly saw it, because it looks 0.7 seconds after the panels close at the earliest. It now watches from that moment on.
- Version value `20261226lb114` in all 13 places. `MODEL_V` is as it was: no model changed.

## The cause
Seen in the time lines, with the reason for each new look:
1. The reveal closes: there is more room, all bubbles look for a new place and size.
2. The round end closes, in the test 35 to 100 ms later: all look again. The name tags also move back, sometimes onto a bubble.
3. About 0.5 s later the characters are measured again (`crewBoxes`). Just after the change from 2D to 3D one of them had only now loaded, so all look a third time.

Each look took the best size for that moment, also when the bubble still stood well where it was.

## What changed
| File | Change |
|---|---|
| `heapstorm-3d-bridge.js`, `layoutBubbles` | `CALM` = 1000 ms after a bubble opened or changed its size it stays as it is (`calm`), as long as it is on no panel, name, button, bubble, character, pile or text, not on the hand, inside the screen, not too high, and needs no name that it does not have |
| the same, `keep` | if it has to move in that time, it first looks for a free place at the same size. Only without one it changes |
| the same | no rest while a name on any bubble is cut, nor for a new text, nor for a bubble that makes way in turns. While one rests, the GIFs do not go to a smaller step (`gifStep`) |
| `dock.cjs`, `QA.steps` | from the moment the panels close until the words or GIFs are gone, in every frame: no bubble may change its size, or open and close, 3 times within a second. In every part that uses `waiting` (words and GIFs, 2D and 3D) |

After its rest a bubble looks again and gets the size that fits. So a small GIF can stay small for up to a second longer than before. Lane 112's check in `check` is as it was.

## Checks (headless Chromium, port 5414)
Only the step "2D to 3D GIFs with many emojis", 568x320 with 7 to 9 opponents, with and without safe areas. Rounds in which a bubble changed 3 times or more within a second:
| | Old code | New code |
|---|---|---|
| First run | 18 of 18 | - |
| Final code, both at the same time | 14 of 18 | 0 of 18 |
| `dock`'s new watch in that last run | 5 of 6 set-ups failed, as they should | 6 of 6 passed |

All checks on the final bridge, every set-up as its own job, 12 at a time:
| Check | Result |
|---|---|
| `dock` (44 set-ups) | 39 passed at once, 5 failed in the new watch (below), and passed when repeated |
| `dock`, 7, 8 (with safe areas) and 8 opponents, `end2D`, 3 more times each | 9 passed |
| `overlaps` (16 sizes), `open_seats` (1 to 9 opponents), `take` (26 set-ups), `tv` (10 sizes) | all passed |

- The 5 failures: 568x320 `7x0xend2D`, `9x1xend2D`, `9x0x3D`, `8x0xend`, `9x0xend`. The new watch was at fault: it counted a bubble that was gone (words step aside for an emoji of the same player, or their time is over) as closed. A bubble that is gone now starts again; one that waits for room still counts as closed. After that: 3 of 3 passed for each of the first two, 2 of 2 for each of the others.
- That correction came while the jobs ran. It only takes changes out of the count, so the jobs that had passed before it still hold.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. No pictures were looked at.

## Decisions
- [BOT-DECIDED] The game or the check? Options: allow a third step, or fix the bubbles. The bubbles: three jumps in half a second can be seen, and the cause was not a lack of room.
- [BOT-DECIDED] How? Options: a new place at once each time (as before), one size until the bubble goes, a slow change of size, or a rest after each change. A rest: with one size a GIF would stay small beside free room, and a slow change would lie on others on its way.
- [BOT-DECIDED] How long? Options: 0.5 s, 1 s, or a whole turn. 1 s: the third step came after about 0.5 s, and GIFs last only 3.5 s.
- [BOT-DECIDED] Something comes into a resting bubble? Options: let it rest, or move it. It moves at once, at the same size if there is a place: an overlap is worse than a move.
- [BOT-DECIDED] The 2D view too? Options: both views, or only the table view. Only the table view: the fault was there, and no bubble in 2D changed 3 times within a second.
- [BOT-DECIDED] Close both panels in one step in the test? Options: that, or leave the short gap. Left: it is harder, and a slow phone can have such a gap too.
- [BOT-DECIDED] A new version value? New, because the bridge changed.
- [BOT-DECIDED] The measuring scripts? Not kept, as in lanes 112 and 113.
- [BOT-DECIDED] No co-author line in the commits. The task rules out any mention of tools.

## Leftovers
- Two changes within a second can still be seen when the panels close one just after the other: in 2D for one or two frames (0.8 > 1 after 21 to 29 ms), and for words in 3D (compact > usual > compact within 50 ms) where a tag moves back onto them. With both panels closed at once this should not come up; not measured.
- The other leftovers of lanes 111 to 113 still hold.

## Merging
- The version value will clash in all 13 places with any lane that has its own. Take one new value for all and keep `MODEL_V`.
- Bridge: keep `CALM`, `cut`, `recent`, `calm`, `keep`, `rested` and `hsStill` in `layoutBubbles` together. `mark`, `me` and `away` moved up a few lines, and the long condition for a new place is now called `blocked`.
- `dock.cjs`: keep `size` and `steps` in `window.QA`, and their calls in `close` and `end` of `waiting`.
