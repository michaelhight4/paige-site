# Lane 37 notes: win text off the scores on low screens in 2D (branch cc/hs-lane37-win-text-score-1225)

Cut from lane 35 at a86c85026; its skip signs (`placeSkips`) are unchanged. Lanes 33, 34 and 36 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- 2D at 568x320 with 6 opponents, round end: all seven scores are in view, and the win text lies on none of them.
- The same when you win. The game then adds a line with your bonus points, which no check had covered.
- 2D "SKIP EVERYONE!": no case found where it is left out, so no code was changed for it. The check now demands it in 2D too.
- `take`, `open_seats`, `overlaps` and `dock` pass on the final code.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `pairSizes`: new panel shape `rc`. `pairUp`: a panel with the winner's line at its foot is a last choice when not all scores fit. `layoutEffects`: the win text may use the bonus line's place as well |
| `heapstorm/3d/heapstorm-3d.css` | the shape `rc` |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/overlaps.cjs`, `tools/meshy_rig/README.md` | stricter check, see below |

Cause: the panel was 17 px too low for seven scores. The last score slid under the winner's line at the foot of the panel, which is where the win text stands.

`rc` is the shape `r` (winner's line beside the buttons) with rows of 15 px instead of 17. The bonus points stand under the winner's line instead of on a row of their own. The print keeps its size and the buttons their 44 px.

`rc` is also used in other places where it fits better:
- 568x320 with 5 opponents: the panel now stands on the left, and the seats on the right show their points again.
- 667x375 with 9 opponents, when you win.

Version value: `20261225wt37` in all 13 places. `MODEL_V` stays `20261224t2`.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `overlaps` (whole list of 15 set-ups, and 320x568 with 9; both views, 22 cases each) | passed |
| `take` (whole list of 20, and 568x320 with 6, 7, 8, 9 and +10) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed |
| `dock` (9 set-ups) | passed |
| `effects` | passed |

New in `overlaps`:
- The exception "the win text may lie on the last score row" is gone.
- `win-you`: you win, with the line for the bonus points.
- "SKIP EVERYONE!" has to be shown in 2D as well.
- The pictures have the number of opponents in their names; before, set-ups of one size overwrote each other.

Extra, with a script that is not kept: 2D skip signs at 17 sizes with 2 to 9 opponents, with no bubbles, mixed ones, only words and only emojis. 544 cases: the text always shown, no two signs on each other.

`dock` with 568x320 and 6 opponents, a set-up that is not in its list, does not pass: 24 faults before, 15 now, no new ones. All faults of the 2D round end without a reveal are gone. For the rest see the leftovers.

Visual rules:
- Overlaps: covered by the checks above, apart from the leftovers.
- Forced draw: `take`, unchanged.
- Characters, chairs, cards and meshes: nothing of them changed, `chairs` and `hand` were not run.

Not run: `reveal`, `menus`, `tags`, `store`, `buttons`, `tv`, `game`, `contact`, `seats`, `chairs`, `hand`. Not tested: a real phone, Safari, online matches. The round end in the checks is the game's own markup, put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] The win text on the last score? Options: move the text, leave it out, smaller print, or make room for all scores. Room for all scores: the last one was half hidden without the text too.
- [BOT-DECIDED] Where do 17 px come from? Options: lower buttons, smaller print, or closer rows. Closer rows: the buttons need 44 px and the print is small already.
- [BOT-DECIDED] The bonus points when you win? Options: a row of their own (as before), leave them out, or under the winner's line. Under the winner's line: there is room beside the buttons.
- [BOT-DECIDED] Not all scores fit even so (7 to 9 opponents at 568x320)? Options: the winner's line at the foot or at the top. At the top, as before: there the text covers no score, and the list scrolls.
- [BOT-DECIDED] Only for 6 opponents at 568x320, or everywhere? Options: a special case, or one more shape for the panel to choose from. One more shape: no size is written into the code.
- [BOT-DECIDED] "SKIP EVERYONE!" in 2D? Options: another fallback, or only a stricter check. Only the check: no case was found that needs a fallback.
- [BOT-DECIDED] 568x320 with 6 opponents in the list of `dock`? Options: add it, or leave it out. Left out: it would always fail on the older faults below.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
All of these were there before.
- 568x320 with 6 opponents, 3D, round end: the seven scores do not all fit, the list scrolls. After a reveal has closed, a row can be cut in half.
- The same screen, 3D, long names, swap choice together with a reveal: the list of players scrolls.
- The same screen, 2D, round end with a reveal and bubbles all at once: bubbles with words lie on names and on the panel.
- 568x320 with 7 to 9 opponents, 2D, round end: the scores scroll. No text lies on a score in view.
- `placeSkips` can still leave the text out if there is no place at all. Not seen.
- The other leftovers of lane 35 still hold.

## Merging
- `overlaps.cjs` now counts 22 cases per set-up, 20 before. A lane that adds cases has to change that number too.
- Take one new version value for all, and keep `MODEL_V`.

Screenshots: `qa_shots_lane37/`.
