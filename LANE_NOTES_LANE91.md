# Lane 91 notes: words that waited and "did not come back" (branch cc/hs-lane91-waited-words-1225)

Cut from lane 87 at 9222d6651. Nothing was merged, pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- The leftover of lane 87 (320x568, 4 opponents, 3D, after the page stood still for 2.5 seconds) is not a fault of the game, and not a matter of a busy PC. `dock` counted wrong.
- Cause: `dock` runs on a real match, and in the 3D view a bot sends an emote of its own every 7 to 13 seconds (`botEmotes` in the bridge). When it comes from the player whose words were kept, the game follows its rules, but `dock` did not know them.
- Only `tools/meshy_rig/qa/dock.cjs` changed. No shipped file, so the version value stays `20261225mg87` and `MODEL_V` stays `20261224t2`. Kept words work as in lanes 85 and 87.

## What a bot's emote does to kept words
| The bot sends | The game (as meant, see `keepWords`) | `dock` before |
|---|---|---|
| other words | they replace the kept ones | "1 waited, 0 came back" |
| the same words | the same | "seen for 850 ms" or another short time |
| an emoji | it is shown, then the words again for their full 3.5 seconds | gave up after 9 seconds: "0 came back" and "words do not go away" |

## What changed in `dock.cjs`
| Where | Now |
|---|---|
| `words` | words replaced by newer ones that are on the screen are counted as `replaced` (read from `readState().emotes`) |
| `wordsEnd` | waits up to 15 seconds, not 9. Fails when more words waited than came back or were replaced. The note says how many were replaced |
| emoji after words | no fault when no words had waited, or when they were replaced; "emoji not shown" allows for replaced ones |

The limits of 3 and 4.3 seconds are the same.

## Proof
Only the step "page stood still", 320x568, 4 opponents, 3D, on a busy PC. Words waited in every round of the first three rows.

| | Missed |
|---|---|
| old `dock`, bots as in the game | 2 of 18, both right after an emote of a bot for that player (one emoji, one the same words) |
| old `dock`, bots send nothing | 0 of 18 |
| new `dock`, bots as in the game | 0 of 18 |
| new words sent for that player on purpose, old `dock` | 6 of 6 |
| the same, new `dock` | 0 of 6 |
| kept words taken away early on purpose, new `dock` | 3 of 3 reported |
| kept words never made, on purpose, new `dock` | 3 of 3 reported |

## Checks (headless Chromium, PC at about 75 to 90% load, other lanes were testing too)
The shipped code is that of lane 87, so none of the faults below come from this lane. The full `dock` run was made before the 15 seconds and the emoji changes went in; what had failed ran again after that.

| Check | Result |
|---|---|
| `dock` (40 set-ups) | 32 passed at first. Of the 8 others, 7 passed when repeated; 568x320 with 8 opponents, `end`, did not pass whole in 3 runs, see below. 320x568 with 4: passed in the full run, failed once in a repeat ("no words to send an emoji after", mended), then passed 2 of 2, with and without safe areas |
| `overlaps` (16 set-ups and 320x568 with 9) | 16 passed. 320x568 with 9 failed 2 of 3 runs, see below |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed; 5 opponents did not start once (time ran out), passed when repeated |
| `take` (all 26 set-ups) | passed |
| `tv` (all 10 sizes) | 9 passed at first, at 3840x2160 the screenshot took too long; all 10 passed when repeated |

Except for the storm text below, no overlaps between emote bubbles, name tags, buttons and hand cards were found. The 3D look was not changed; `chairs`, `hand` and the other checks were not run.

## Decisions
- [BOT-DECIDED] Change the game or the check? Options: let kept words win over a bot's newer ones, or correct `dock`. `dock`: "newer words replace them" is a rule of the game, and with silent bots nothing was missed.
- [BOT-DECIDED] How does `dock` deal with the bots? Options: silence them, or count what they replace. Count: the check stays on a real match, and nothing has to be added to the shipped code.
- [BOT-DECIDED] How long does `dock` wait for the words to end? Options: 9 seconds as before, or 15. 15: words, a late emoji and the words again take over 10. It only waits while words are there.
- [BOT-DECIDED] A new version value? Options: a new one, or keep. Keep: no shipped file changed.
- [BOT-DECIDED] The faults below? Options: mend them too, or note them. Note: they are not part of this task.
- [BOT-DECIDED] The branch was there already, at 9222d6651 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Kept words "seen for" 2907 to 2975 ms, limit 3000 (568x320, 7 and 8 opponents, `end`): the leftover of lane 87, still there. Not looked into.
- 568x320, 8 opponents, `end`: "a bubble changes size 3 times", 3 times in 5 runs with and without safe areas, at different steps. Cause not looked for; a bot's emote may play a part here too.
- `dock`, once each, passed when repeated: "seats did not go back" (568x320 `names` with 8, 2D with 4), "layout does not come to rest" (568x320 `end2D` with 9, with and without safe areas), a name cut on a bubble for 16 frames (568x320 `end` with 6, safe areas).
- `overlaps`, 320x568 with 9, 2D: an empty storm text on two bubbles, 2 of 3 runs. Known since lane 40, also in the notes of lanes 52, 70 and 73.
- The other leftovers of lane 87 still hold. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Merging
- Only `dock.cjs` and these notes. Keep `replaced` in `words` and `wordsEnd` and the 15 seconds. No version value to take.
