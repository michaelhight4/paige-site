# Lane 115 notes: two panels close one just after the other (branch cc/hs-lane115-bubble-stagger-1226)

Cut from lane 114 at e6daaea4c. Closes lane 114's leftover "Two changes within a second can still be seen when the panels close one just after the other". Nothing was pushed or merged, no other worktree was changed.

## In short
- When a panel closes while another one is still open, bubbles now wait up to 0.2 seconds (`SETTLE`) before they look for a new place. If the second panel closes in that time they look once, not twice.
- Fixed for the usual order (reveal first, then the round end): in 2D (0.8 > 1), and for words in 3D (compact > usual > compact).
- Not fixed: in 2D, when the round end closes first and the reveal just after it. See Leftovers.
- Lane 114's 1 second rest (`CALM`) is as it was.
- Version value `20261226lb115` in all 13 places. `MODEL_V` is as it was: no model changed.

## The cause
The first panel that closed gave room, and the bubbles took it at once. The second one, 20 to 100 ms later, moved the seats (2D) or put the name tags back (3D), sometimes onto a bubble, so the bubbles changed again. The rest did not help: in 2D there is none, and in 3D it ends when something comes into the bubble.

## What changed
| File | Change |
|---|---|
| `heapstorm-3d-bridge.js`, `settles` | new: true for 200 ms after a panel has closed, as long as another one is open. When the last panel closes it ends at once |
| the same, `layoutBubbles` | in that time (`hold`) a bubble that waits goes on waiting, and an open one stays as it is if nothing touches it. If it has to move, it first looks for a place at the same size. A new text looks at once, and a turn beside a panel is not counted anew |
| the same | the seat pictures and card counts (`others`, before `rest`) and the status line now count in `calm` too. They are empty in 3D, so the rest there is the same |
| `dock.cjs`, `QA.steps` | new fault: in the first 0.6 s after the panels close, a bubble opens or changes its size, and changes its size again within 0.3 s |

## Checks (headless Chromium, port 5415)
A short loop, only the closing: reveal first, round end 40 ms later, 568x320 with 7 and 9 opponents. Rounds with a bubble that changed twice within 0.9 s, opening included:
| | Old code | New code |
|---|---|---|
| 2D, words and GIFs | 4 of 10 | 0 of 14 |
| 3D, words and GIFs | 9 of 10 | 2 of 14 |
| 2D to 3D, GIFs | 1 of 5 | 2 of 7 |

- What is left in the new code was not the panels: those changes came 0.4 s or more after the first one, most of them about as the rest ended. The step from 2D to 3D is not better than before.
- Also on the new code: 100 ms apart (7 opponents), both panels at once (9), 320x568 with 4. No double change in 2D, words in 3D or 2D to 3D. GIFs in 3D: 2 of 5 rounds, where a bubble closed and opened again (see Leftovers).
- Both panels at once: in 2D bubbles opened 76 to 206 ms after the close, about as in the old code. No hold applies there.
- In 3D a bubble can still move twice at the same size.

All checks on the final code, every set-up as its own job, 12 at a time:
| Check | Result |
|---|---|
| `dock` (44 set-ups) | 42 passed, 2 failed (below). The new watch found nothing |
| `overlaps` (16), `open_seats` (1 to 9 opponents), `take` (26), `tv` (10) | all passed |

- `390x844x5x1`, "bubbles overlap", "nothing shows whose bubble this is": an older fault. The whole set-up then passed 3 of 3 times on both codes, but a short version of the stretch failed in 12 of 12 games on the old code and 12 of 12 on the new one.
- `568x320x9x1xend`, "3D long names swap, reveal and GIFs: only 8 of 9 bubbles were seen", last one after 7.8 s: only that part again, 6 times on each code, all passed. The whole set-up was not run again. No panel closes in that part, so the hold should play no role; the cause was not found.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. No pictures were looked at.

## Decisions
- [BOT-DECIDED] How? Options: a rest in 2D too, a hold after every panel, or a hold only while another panel is still open. The last one: a rest keeps the small size for a second, and ends anyway when a tag comes back. After the last panel nothing can follow, so a hold there would only cost time.
- [BOT-DECIDED] How long? Options: 0.1 s, 0.2 s or 0.5 s. 0.2 s: the gaps in lane 114's test were 35 to 100 ms, a slow phone may need more, and when the second panel stays open nobody notices 0.2 s.
- [BOT-DECIDED] Something comes into a bubble during the hold? Options: leave it, or move it. It moves, as in lane 114: an overlap is worse.
- [BOT-DECIDED] A new emote during the hold? Options: it waits too, or it opens at once. At once: it could be on the screen already and would blink.
- [BOT-DECIDED] The other order in 2D? Options: keep the seat cards in their shape for 0.2 s too, or leave it. Left: the cards carry the scores there, and it would change the layout of the seats for a rare case.
- [BOT-DECIDED] The new watch in `dock`: count opening and closing? Options: all changes, or only a change of size at the end. Only that: a bubble that closes and opens again can be a change of turns.
- [BOT-DECIDED] The older fault at 390x844? Options: fix it here, or write it down. Written down: it has another cause.
- [BOT-DECIDED] A new version value? New, because the bridge changed.
- [BOT-DECIDED] The measuring scripts? Not kept, as in lanes 112 to 114.
- [BOT-DECIDED] No co-author line in the commits. The task rules out any mention of tools.

## Leftovers
- 2D, the round end closes first and the reveal 40 ms later: bubbles on the seat cards still change twice (0.79 compact > compact > usual), because the cards change their shape in between. 568x320 with 8 opponents: 3 and 6 bubbles in a round, before 8 and 8. `dock` does not close them in this order. Whether the game does was not looked at.
- 3D: a bubble can close as a tag comes back or its turn ends, and open again 0.1 to 0.35 s later.
- 390x844 with 5 opponents and safe areas, 3D: "NO WAY" lies on the emoji beside it and has no name. It is placed as 86 x 60 px but drawn as 101 x 36 px, so it was probably measured while it took two lines. To repeat it: 3D, all emote, a reveal with the phone turned and turned back, then the swap choice with a reveal, and all emote again.
- The other leftovers of lanes 111 to 114 still hold.

## Merging
- The version value will clash in all 13 places with any lane that has its own. Take one new value for all and keep `MODEL_V`.
- Bridge: keep `SETTLE`, `shut`, `settles`, `settle`, `news`, `hold`, `waits` and `others` together with lane 114's `calm` and `keep`.
- `dock.cjs`: `QA.steps` now gives the whole message, and `end` of `waiting` only adds "a bubble changes size" before it.
