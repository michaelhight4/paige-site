# Lane 78 notes: whole names above words in the two low rows (branch cc/hs-lane78-low-row-long-names-1225)

Cut from lane 75 at dc37d861e. Closes the first leftover in its notes. No other lane is merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
In 3D, in the two low rows of emote bubbles, a long name on a bubble with words is now written on two lines above the words ("Stormbringer / Max / PAYBACK"), or on up to three lines before them, instead of being cut ("Stormbringer...", "Wilhelmina Thu..."). Print stays 9 px. A bubble with two lines is 25.5 to 26.5 px high and stays inside its row.

Names cut above "NO WAY", "PAYBACK", "TOO EASY" and "RIP", long names, reveal with the swap choice (a script that is not kept, one run each):

| | Lane 75 | Now |
|---|---|---|
| 320x568, 4 opponents, with and without safe areas | in every run | none |
| 568x320, 6 opponents, with and without safe areas | seen | none |
| 568x320, 8 opponents, no safe areas | seen | seen once, only "Captain Longname Thunder" |

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `nameLabels`: `broken` can also write two lines above words; new `halves`, the narrowest two lines ("Captain Long- / name Thunder"). `CUT` (used in `tryAt`): in the two rows a whole name on a bubble of 90% wins over a cut one at full size |
| `heapstorm/3d/heapstorm-3d.css` | with a name on two lines, the line of the words is 10 px high instead of 13. The words are capitals, their print is not smaller |
| `heapstorm/index.html` | version value `20261225ls78`, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | at 320 px width no name on any bubble may be cut in the turns check, not only beside a GIF |

`MODEL_V` is unchanged. GIFs, scores, name tags, reveal, buttons and hand are not touched.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (all 15 set-ups, run in two halves) | passed. With long names the last bubble opens after 4.7 s at most (limit 6) |
| `overlaps` (12 set-ups, and 568x320 with 7 and 8, 320x568 with 9) | passed |

Two pictures at 320x568 and one at 568x320 were looked at and deleted.

Not run: `hand` (the hand is not changed). Not tested: a real phone, Safari, online matches. Panels and emotes are put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] Which leftover? Options: names above words, or names of more than three lines beside GIFs. The first one: it could be done without overlaps.
- [BOT-DECIDED] How to show long names above words? Options: cut them (lane 75), one long line, smaller print, or break them. Break them: two lines above the words, or up to three before them. One long line takes the place of another bubble.
- [BOT-DECIDED] Two lines made the bubble 1 to 3 px higher than its row. Options: smaller print, or a lower line for the words. The lower line: capitals leave room above and below, so nothing gets smaller.
- [BOT-DECIDED] A cut name at full size or a whole one at 90%? Options: either. The whole one: words are still 10.8 px high.
- [BOT-DECIDED] Where may a long word break? Options: only where it does not fit, or anywhere. First at spaces; in the middle of a word only when that does not fit.
- [BOT-DECIDED] Should `dock` forbid cut names at 568x320 too? Options: yes, or 320 px width only. 320 px width only: at 568x320 the leftovers below remain.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 568x320 with 8 opponents: "Captain Longname Thunder" above words can still be cut ("Captain Longname...") when only a low, narrow place is free.
- Names that need more than three lines are still cut beside GIFs at 568x320 with 6 opponents ("Captain Longna... Thunder"), as in lane 75.
- 320x568 with 9 opponents and a reveal alone: only one GIF is in view at a time, as in lane 69.
- A GIF at full size for one to three frames after loading, as in lane 69.
- `hand` in 2D now and then reports "reveal has to scroll", as in lane 75.

## Merging
- Goes on top of lane 75. The game change is in `nameLabels`, one line of `layoutBubbles` (`tryAt`) and two css rules.
- Take one new version value for all, then run `dock` and `overlaps` again.
