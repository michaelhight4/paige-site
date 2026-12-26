# Lane 111 notes: the late last bubble (branch cc/hs-lane111-late-bubble-1226)

Cut from lane 110 at 2ae76cdf6. Closes its leftover "The late last bubble at 568x320 with 8 opponents, safe areas, long names and words beside a panel with a reveal". Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 3D, bubbles in turns beside an open panel: a player who sends something new now waits for a turn, and no longer pushes out a bubble that has just opened.
- `dock` has a new case that brings this about on purpose.
- Version value `20261226lb111` in all 13 places. `MODEL_V` stays `20261224t2`: no model changed.

## The cause
There was room enough, the order was wrong. Seen in the time line of both slow runs (7.9 and 8.6 s):
1. All 8 bubbles had opened in pairs, the last pair after about 3.7 s.
2. About 0.1 s later a bot sent an emote of its own. Its bubble had had its turn and was waiting.
3. A new text took the waiting mark off, so `takeTurns` counted that bubble as open, and with `hsOn` = 0 as the one open for the longest time. It chose its place first.
4. The bubble that had just opened lost its place and went to the end of the queue, behind some that were waiting for a second turn.

It came up rarely because a bot has to speak in just that moment.

## What changed
| File | Change |
|---|---|
| `heapstorm-3d-bridge.js`, `takeTurns` | a bubble that is neither open nor marked as waiting (new, or with a new text) queues with those that wait |
| `heapstorm-3d-bridge.js`, `noteTurn` | new `hsSince`: a bubble that has to go before its turn is over gets its old place in the queue back, and its time to wait (`KEEP`) starts again |
| `heapstorm-3d-bridge.js`, `layoutBubbles` | new text on a bubble that had its turn: it waits from now on. One that had no turn yet keeps its place in the queue |
| `dock.cjs`, `end`, 7 to 9 opponents | new case `jump`, beside the swap choice and the round end: as soon as the last bubble has opened, a player who had a turn sends an emoji. The last bubble has to stay for 1 second. With 7 opponents this can fail to come up; then there is a note |

The rules for places, sizes, names and panels are as they were.

## Checks (headless Chromium, 568x320, 8 opponents, safe areas; old and new code side by side on two ports)
| | Lane 110 | This lane |
|---|---|---|
| New case: the last bubble stays for 1 s | 0 of 18 (gone after 40 to 118 ms) | 19 of 19 |
| Last bubble, words beside a panel and a reveal, only this case | up to 8.6 s, 2 of 29 over the limit of 7.5 (first run); up to 6.8 s (second run) | up to 4.7 s in 19 tries |
| The same in 6 full runs of `568x320x8x1xend` | not run | up to 4.3 s |

All checks on the final code, every set-up as its own job, 12 at a time, the version value looked at before each job:
| Check | First run |
|---|---|
| `dock` (44 set-ups) | all passed |
| `568x320x8x1xend`, 5 more times | 4 passed |
| `overlaps` (16 sizes), `open_seats` (1 to 9 opponents), `take` (26 set-ups), `tv` (10 sizes) | all passed |

- Failed once: "3D long names after reveal and bubbles long winner, two-digit scores: a bubble changes size 3 times" (limit 2). It is not about overlaps or lateness. Measured by itself, 6 pages of 50 s on each code: lane 110 had it on 2 of 6 pages, this lane on none; about as many size changes in all (337 and 309). So it is older than this lane.
- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. The cards and the 3D scene did not change, so z-fighting was not looked at again. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] A player whose bubble waits, or who had none, sends something new while others take turns? Options: it opens at once, or it queues. It queues: opening at once pushed out one that nobody had read yet.
- [BOT-DECIDED] Where in the queue? Options: at the end, or in its old place. At the end if it had its turn, in its old place if not: otherwise a player who writes twice would lose the first turn.
- [BOT-DECIDED] A bubble that still has to go too early (a neighbour gets longer words)? Options: to the end of the queue, or its old place. Its old place.
- [BOT-DECIDED] How to test it? Options: many repeats until a bot speaks in the right moment, or send the emoji on purpose. On purpose: the old code then fails every time.
- [BOT-DECIDED] The failure "changes size 3 times"? Options: change the limit, repeat only, or measure both codes. Measured both, see above. Not fixed here: it is another fault, and the limit stays.
- [BOT-DECIDED] Which version value? Options: keep lane 110's, or a new one. New, because the bridge changed.
- [BOT-DECIDED] Where to keep the measuring scripts and the job runner? Options: add them to `qa`, or not keep them. Not kept: the new case in `dock` covers the fault.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- "A bubble changes size 3 times" beside the round end, now and then, in 3D too. Seen in the time lines: on a slow page (the check looks at 30 frames, which then last over a second) a bubble opens, closes and opens again, and each counts as a change.
- The other leftovers of lanes 106, 107, 108 and 110 still hold.

## Merging
- The version value will clash in all 13 places with any lane that has its own. Take one new value for all and keep `MODEL_V`.
- Bridge: keep `fromNow` in `takeTurns`, and `hsSince` in `noteTurn` and `layoutBubbles`. `dock.cjs`: keep `jump` in `window.QA` and the call beside `closed`.
- Then run `dock`, `overlaps`, `open_seats`, `take` and `tv`, on a port of the lane's own.
