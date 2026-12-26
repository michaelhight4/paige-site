# Lane 93 notes: lane 91 merged into the lane 89 line (branch cc/hs-lane93-lane89-91-merge-1225)

Cut from lane 89 at a5f3ae40b. Taken in: the one commit of cc/hs-lane91-waited-words-1225, 05120f624. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. The merge of lane 90 is another lane's and is not in.

## In short
- `dock` now counts words that a bot's own newer words replace as `replaced`, and waits up to 15 seconds for words to end.
- Only `tools/meshy_rig/qa/dock.cjs` and the notes of lanes 91 and 93 changed. No shipped file, so the version value stays `20261225mg89` and `MODEL_V` stays `20261224t2`. All that lane 89 asked to keep in the game's code is therefore as it was.
- **Lane 91 was cut from lane 87, and lanes 83 and 87 are not in here.** So this is a commit with one parent, not a git merge: git does not list lane 91, 87 or 83 as merged. That is on purpose, see Merging.

## Where the lanes met (all in `dock.cjs`)
| Where | Solved |
|---|---|
| `words` | lane 89's. Its counter `newer` is now lane 91's `replaced`, read from `readState().emotes`: newer words count even when their bubble is not drawn yet, and also when they are the same words or a GIF |
| `wordsEnd` | lane 89's, with 15 seconds in place of 9 |
| `waiting` | lane 89's. Lane 91's rules went in: fails when more waited than came back or were replaced; the note says how many were replaced; no fault for "nothing to send an emoji after" when all were replaced, and then none for "held back by emojis" either |
| `check` | lane 89's test for an emoji; "emoji not shown" allows for replaced ones |
| lane 91's `wordsOpen`, outer `wordsEnd`, `swapNames` | not taken: `waiting` does the first two, the third belongs to lanes 83 and 87 |

## Proof
Only the step "page stood still", 320x568, 4 opponents, 3D, one run of 3 rounds each, with the bots not silenced (temporary copies of `dock`, deleted).

| | Result |
|---|---|
| bots as in the game | passed, words seen for about 3.5 seconds |
| other words, or the same words, sent for that player on purpose | passed, 3 of 3 counted as replaced, each |
| two emojis sent on purpose | passed, the words came back |
| kept words taken away early on purpose | 3 of 3 reported |
| kept words taken away at once on purpose | 3 of 3 reported |

Lane 89's `dock` passed the same three cases with words and emojis too: it had its own rule for newer words. So this merge brings one shared rule and more time; it mends no fault that was seen on this line. In the full `dock` run nothing was replaced, as `quiet` silences the bots there.

## Checks (headless Chromium, final code, processor at 100%, parts side by side)
| Check | First run | Run again |
|---|---|---|
| `dock` (37 set-ups) | all passed | |
| `overlaps` (16 set-ups) | all passed | |
| `open_seats` (1 to 9 opponents, 13 sizes) | 1, 2, 4, 5, 7 and 8 passed; 3, 6 and 9 did not start in time | 3 passed; 9 did not start once more, then passed; 6 failed once, then passed 3 of 3, see Leftovers |
| `take` (26 set-ups) | 20 passed | the other 6 (page or menu not loaded in time) passed |
| `tv` (10 sizes) | stopped: the page did not load in 20 seconds | all 10 passed |
| `chairs` (77 characters on 9 chairs) | passed: proportions the same on all chairs | |
| `hand` (14 sizes) | all passed: no two cards of your hand in one plane | |

No overlaps between emote bubbles, name tags, buttons and hand cards. "Take +N" is bold and near the middle (`take`). Not run: `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] How to take lane 91 in? Options: a git merge (brings lanes 83 and 87 with their shipped files), a git merge that leaves those out (git would then count them as merged, and the later merge of lane 90 could lose them silently), or only the commit of lane 91. Only the commit: its notes say only `dock.cjs` and the notes, and lane 87 is the other lane's work.
- [BOT-DECIDED] `quiet` (lane 86, silences the bots) or `replaced` (lane 91, counts them)? Options: one of the two, or both. Both: the task keeps `replaced`, and the limits for emojis out of view need silent bots.
- [BOT-DECIDED] Two counters, `newer` and `replaced`? Options: both, or one. One, `replaced`: they mean the same.
- [BOT-DECIDED] "held back by emojis" when all words were replaced? Options: a fault, or none. None: there is nothing left to hold back.
- [BOT-DECIDED] A new version value? Options: a new one, or keep. Keep: no shipped file changed.
- [BOT-DECIDED] `chairs` and `hand` were not on the list. Options: leave out, or run. Run: they cover the standing 3D checks.
- [BOT-DECIDED] The branch was there already, at a5f3ae40b and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- `open_seats`, 6 opponents, 320x568, once in 4 finished runs: the seats had not closed up (shape 0, not 2) and lay on each other and on the piles. Cause not found; the PC was overloaded, and no shipped file differs from lane 89. Worth a look if it comes back.
- The leftovers of lane 89 still hold. Those of lane 91 on 568x320 did not come up in this run.

## Merging
- With lane 92 (lane 90 in lane 89): only `dock.cjs` and the notes. Take the other side's set-ups and `swapNames`, and this side's `replaced`, `newer(seat)`, the 15 seconds and the three rules in `waiting` and `check`. No version value to take.
- Do not merge lane 91's branch on top: its change is in, and `dock.cjs` would clash again.
