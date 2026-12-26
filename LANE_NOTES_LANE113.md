# Lane 113 notes: "3D words held back by emojis" (branch cc/hs-lane113-emoji-words-1226)

Cut from lane 112 at 6627a5800. Closes its leftover "3D words held back by emojis". Nothing was pushed or merged, no other worktree was changed.

## In short
- The check in `dock` was wrong, not the game. It sent its emojis when the words had already been read beside the open panels.
- `dock` now closes the panels while the words still have their time. No game file changed, so the version value stays `20261226lb111`. Lane 112's check of the bubble size is as it was.

## The cause
Seen in the time lines of failed runs, 568x320 with 7 opponents, round end and reveal open:
1. All players send words. One bubble finds no room and waits, so the bridge keeps a copy of its words for 3.5 s of reading time.
2. After about 1.3 s it gets its turn beside the panels. Nobody else waits, so it stays open and its time runs.
3. `dock` closed the panels only after 4.5 s. The words had been in view for almost 3 s by then.
4. The first emoji came with 510 to 718 ms left (all 7 failures of the first run). Words with less than 1000 ms left count as read (`REST_MS` in the bridge) and go. That is the rule, and `dock` tests it itself ("nearly done").
5. `dock` then waited for these words to come back together with the emojis, and reported "held back".

It came up only now and then because the time left was close to the 1000 ms. Lane 76 had met the same thing at 320x568, where it always happens, and closed the panels early, but only for 320 px wide screens.

## What changed
Only `tools/meshy_rig/qa/dock.cjs`:
| Place | Change |
|---|---|
| `waiting`, `wait(true)` | the panels close as soon as a copy with more than 3 s left is there, in the table view at every size, not only 320 px wide. If there is none, they close after 4.5 s as before |
| `emoji`, "held back by emojis" | the message says how much time the words had left at the first emoji. Under 1000 ms: the check is at fault. More: the game is |

The first step of `waiting` still keeps the panels open for 4.5 s. The 2D view is as it was.

## Checks (headless Chromium, port 5413)
Only the part with many emojis, `568x320x7x0xend`:
| | Result |
|---|---|
| Old check | 14 of 108 failed |
| New check | 0 of 72 failed. In the 24 where it was looked at, the words had about 3.4 s left as the panels closed |
| New check, fault planted in the bridge (`JOIN_MS` = 1e9: words never join the emojis) | failed 4 of 4, as it should, with about 2.9 s left at the first emoji |

Whole `dock`, every set-up as its own job, 12 at a time:
| Check | Result |
|---|---|
| All 44 set-ups | all passed |
| `568x320x7x0xend`, 5 more times | 5 passed |

- Not run: `overlaps`, `open_seats`, `take`, `tv` and the other checks. No game file changed, and they do not use `dock.cjs`.
- Not tested: a real phone, Safari, online matches.

## Decisions
- [BOT-DECIDED] What is at fault, the game or the check? Options: let the words come back after the emojis even with little time left, or correct the check. The check: the words had been in view for 2.8 s or more, and showing them again would break the rule that words that are nearly done do not come twice.
- [BOT-DECIDED] How to correct it? Options: no fault when less than 1000 ms are left, a shorter fixed wait than 4.5 s, or lane 76's early closing at every size. The last one: with the first, some runs would test nothing; a fixed time depends on the speed of the page.
- [BOT-DECIDED] More in the message? Options: leave it, or add the time left. Added: it tells at once which side is at fault.
- [BOT-DECIDED] A new version value? Options: a new one, or lane 111's. Lane 111's: no file that the game loads has changed.
- [BOT-DECIDED] The measuring scripts? Options: add them to `qa`, or not keep them. Not kept, as in lane 112. To repeat it: only the lines of `waiting` from "one emoji every 2 seconds" on, in a loop.
- [BOT-DECIDED] No co-author line in the commits. The task rules out any mention of tools.

## Leftovers
- The other leftovers of lanes 111 and 112 still hold.

## Merging
- `dock.cjs`: keep `early && v === '3D'` without the width, and `had` in `emoji` with the message that reads it. No version value to settle.
