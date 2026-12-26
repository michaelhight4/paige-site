# Lane 97 notes: whole names above words with no panel open (branch cc/hs-lane97-longname-no-panel-1225)

Cut from lane 94 at 4c523723e. Lanes 92 and 93 are not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- Leftover 1 of lane 94 is fixed: on low phones (up to 350 px high) in the table view, words carry the player's whole name also when no panel is open.
- The rule of lane 94 for words beside a panel (`cutName`: wait for a turn) is as it was.
- Version value `20261225bn97` in all 13 places. `MODEL_V` stays `20261224t2`.

## The cause
With no panel open, only the usual ways to write a name were tried, and the first of them is cut at 115 px. The ways that show the whole name (two lines, a narrower letter) were kept for words beside a panel. There were two more causes behind it:
- The search stopped at the first place off the swaying characters, also when only a cut name fitted there ("Captain…Th…" with 7 opponents).
- A bubble that looked for its place late could find only 71 x 21 px between the others ("WILHELMIN…").

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js`, `layoutBubbles` | `whole` no longer asks for an open panel |
| same | while the name is cut, the search goes on through the steps that were there already: sway room, characters, piles. `step` keeps the first place if no step has room for the whole name |
| same | `hsFirst`: with no panel open, a bubble whose name was cut looks for its place before the others, until it shows something else |
| `heapstorm/index.html` | version value, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | `end` at 568x320 (6 to 9 opponents): the reveal closes while all go on speaking (`closed`), with long names and with names in capitals. No name above words may be cut for more than two frames |

With a panel open there is only one step and no `hsFirst`, so nothing changes there. No limit in a check was changed.

## Before and after
568x320, words on every bubble, a reveal opens and closes. Frames with no panel open that show a cut name above words (script not kept):

| | Before | Now |
|---|---|---|
| 9 opponents, safe areas, long names | 741 of 756 | 0 of 413 |
| 9 opponents, long names | 829 of 868 | 0 of 573 |
| 8 opponents, safe areas, long names | 769 of 900 | 0 of 435 |
| 7 opponents, safe areas, long names | 0 of 1174, in another run 489 of 489 | 0 of 586 |
| 9 opponents, safe areas, capitals | 919 of 919 | 0 of 447 |

- The "Now" runs were made before `hsFirst` was added. For `hsFirst`: 9 opponents, capitals, 24 closed reveals each. Without it 2 of 4 runs had a cut name (423 and 20 frames), with it none of 4.
- No overlap with bubbles, name tags or buttons in these runs.
- Bubbles on characters, share of samples: 9 opponents 3% before, 2% now; 7 opponents 0% before, 2% now. Bubbles on the piles did not become more frequent with 9 opponents. With 8 opponents they were there before, and the run on the new code crashed, so that one was not compared.
- The new `dock` case fails on the old code at all three set-ups tried (6, 7 and 9 opponents; with 9 it shows "Captain Longname…" itself) and passes now.

## Checks (headless Chromium, PC at up to 100% load, all on the final code)
| Check | Result |
|---|---|
| `dock` (44 set-ups) | 41 passed, 3 did not, all 3 passed when repeated |
| `dock`, the eight `end` set-ups at 568x320 once more | 7 passed, 1 did not (it had passed the first time) |
| `overlaps` (16 sizes) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed, 702 cases |
| `take` (26 set-ups) | passed |
| `tv` (10 sizes) | passed |

What did not pass, no cut name and no overlap among it:

| Fault | Looked into |
|---|---|
| 568x320 with 9, `3D`: "page stood still words do not go away"; 9, `end2D`: the same after "2D to 3D" (an earlier version of this lane: 8, safe areas, `end`) | most likely the limit in the check, see Leftovers. 5 more runs of each of the first two set-ups on the old and on the new code: all 20 passed |
| 568x320 with 9, `end`, swap, reveal and bubbles: last bubble after 7.2 s (limit 6); 7, safe areas, reveal and GIFs: 6.7 s (limit 6) | a panel is open there, where this lane changes nothing. Known from lane 94 |

Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. The 3D scene (`heapstorm-3d.js`) and the models are not changed. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at 4c523723e and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] How to show the whole name? Options: a longer limit for the one line, new ways to write it, or the ones used beside a panel. The last: they are there and tested, and a longer line finds no place with 9 opponents.
- [BOT-DECIDED] Only a cut name fits off the characters? Options: cut it, or go on to the next step (over the sway room, a character, the piles). Go on: those steps were there for bubbles without a place, and a character is covered for 3.5 seconds at most.
- [BOT-DECIDED] Other bubbles left no place for the whole name? Options: cut it, wait for a turn, or look first. Look first: without a panel there are no turns, and only the order was bad.
- [BOT-DECIDED] Which screens? Options: all, or low phones in the table view. Low phones: that is the reported case, and the limit used beside a panel too.
- [BOT-DECIDED] Emojis and GIFs too? Options: also whole, or only words. Only words, as beside a panel: see Leftovers.
- [BOT-DECIDED] Where to check it? Options: a new script, or `dock`. `dock`, right after the cases with an open reveal: the fault comes when it closes.
- [BOT-DECIDED] "Words do not go away": raise the limit in `dock`? Options: raise it, keep the bots quiet, or note it. Note: another fault, not part of this task.
- [BOT-DECIDED] Which version value? Options: keep, or a new one. New: `20261225bn97`, shipped files changed.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- `dock`, "words do not go away": an emoji of the same player while kept words are shown starts their 3.5 seconds again, as designed. `dock` waits 9 seconds. With an emoji sent after 3 seconds it took 10 to 16 seconds, on the old and the new code alike; without one 3.7. Bots send one every 7 to 13 seconds to a player at random, so the check fails now and then. That a bot's emoji was the cause in the failed runs was not seen directly.
- An emoji with a name of 24 capitals beside it can still show "STORMBRIN… MAXIMILIAN" at 568x320 with no panel open. Older than this lane, `dock` does not look for it.
- Screens over 350 px high were not looked at for cut names with no panel open. The usual ways to write a name are used there, and they can cut a long one.
- The other leftovers of lanes 88, 90 and 94 still hold.

## Merging
- All game changes are in `layoutBubbles`. If another lane changes the line with `whole`, keep it without `panels.length > 0`. `cutName` needs its own `panels.length > 0`, keep that.
- `dock.cjs`: `closed` closes the reveal itself, so the capitals case has no `Q('reveal', 0)` after it.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
