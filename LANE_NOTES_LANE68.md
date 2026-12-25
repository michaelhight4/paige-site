# Lane 68 notes: lanes 65, 66 and 67 merged into one line (branch cc/hs-lane68-lane65-66-67-merge-1225)

Cut from lane 66 at 386c56a84. Merged: lane 67 at 83c5d9108, then lane 65 at 26148d6f3. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
- All three lanes are in, with the lanes below them (25 to 64):
  - Lane 65: GIFs that take turns in 3D at 568x320 are 25 px high or more; bubbles away from their tag carry the player's name.
  - Lane 66: the emoji in a kept GIF is small for two of every three seconds.
  - Lane 67: long names on the 2D score cards are 10 px or more.
- Version value `20261225mg68` in all 13 places. `MODEL_V` stays `20261224t2`.
- Lane 67 went first because it already holds the merges of lanes 25 to 53. Lane 65 only shares lane 50 with it.

## Where the lanes met
Two ideas for bubbles without room now work together in the 3D view: lane 56 to 65 lets them take turns while a panel is open, lane 43 to 66 keeps a copy of words and GIFs for later. These places needed more than a text merge:

| Where | Fault after a plain merge | Now |
|---|---|---|
| `keepWords`, `noteTurn` (bridge) | a kept copy began again after every turn and would have taken turns until the panel closed | once a copy has been shown (`hsTurn`, `hsKept`) it waits without making others leave, and comes in full when there is room |
| `keepTime` (new, above `keepWords`) | the 3.5 seconds of a kept GIF ran on while the 3D view was built and the page stood still (8 and 9 opponents; lane 66 has it too) | each copy has a clock in drawn frames, in place of `setTimeout`. After a change to 3D GIFs are seen for 3.4 to 3.5 seconds (before: 1.0 to 3.5) |
| `layoutBubbles`, 2D | words of 9.6 px, or without their player's name, on low seat cards | words wait there, as in lanes 41 and 57; compact words are not under 90% |
| `rowHeight`, 2D | with names on them, 4 GIFs left no room for the last one (568x320, safe areas, 9 opponents): its emoji was 7.7 px | on low phones more than 3 GIFs at once are at most 54 px high |
| win text, 3D with 9 opponents | on the tenth score, which stands below the winner's line in lane 65's shape | keeps above that score |
| `heapstorm-3d.css` | `display:flex!important` of a bubble with a name would show 2D bubbles that a copy had replaced | their `display:none` is `!important` too |
| the same | the emoji in a GIF stood in the middle of picture and name together | in the middle of the picture (`[data-hs-who-at]>.hs-mark`) |

Plain conflicts, both sides kept: the list of shapes in `pairSizes`; `3n` and `3l` next to `t` in `solve` (`t` only with `any`); the rules for `data-hs-v="3c"` (lane 67's shared ones, then lane 65's for eight scores and more); one shared `pen` for measuring text.

`tools/meshy_rig/qa/dock.cjs` has the set-ups and rules of all lanes (25 set-ups). Lane 65's extra steps run only for `end` (they asked for any 5th value). Two changes in how it measures, both explained under Decisions: seen time is counted in drawn frames, and turns are timed from no bubble at all.

## Checks (headless Chromium, final code, in parts side by side)
| Check | Result |
|---|---|
| `dock` (25 set-ups) | 24 passed. 568x320 with 7 opponents, table view, failed once: "3D words held back by emojis". That part passed 8 of 8 when repeated |
| `overlaps` (its 16 set-ups and 320x568 with 9) | passed. Some late bubbles wait for the win text, as before |
| `open_seats` (1 to 9 opponents, 702 cases) | passed |
| `take` (26 set-ups, both views) | 25 passed. 568x320 with 3 opponents, +6 and safe areas failed once: "Take moves". Repeated 6 times it passed 6 of 6, and 6 of 6 on the code before lane 65 |

The cause of these two single faults is not known. Lane 67 saw "Take moves" once too, at 844x390.

Control: `dock` on the code before lane 65 fails at 568x320 with 8 opponents, as it should (no names on moved bubbles, no scores in view).
In `dock` the last bubble in turns opened after 4.6 seconds at most.

Bubbles in turns, without a pause between the rounds (568x320, long names, swap choice and reveal, 8 opponents, no safe areas, 45 rounds): the last one opened after more than 6 seconds, or was missed, in 5 rounds. Lane 65's own code: 19 of 45. Measured with a script that is not kept, before `keepTime` was added. The first round, from no bubble at all, took 3.9 to 5.1 seconds in all 10 runs of both versions.

Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. The panels and most bubbles in the checks are put in by the test. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] Which lane first? Options: 65 or 67. 67: it has the older merges already, so far fewer conflicts.
- [BOT-DECIDED] A kept copy that had its turn beside a panel? Options: it is done, it goes on with the time left, it takes turn after turn, or it waits and then comes in full. The last one: lane 43 promises the full 3.5 seconds, and lane 56 promises that others get their turn.
- [BOT-DECIDED] The time of a kept GIF while the 3D view is built? Options: leave it (as in lane 66), start again, or count drawn frames only. Drawn frames: nobody sees the GIF while the page stands still, and starting again would show it for up to 7 seconds.
- [BOT-DECIDED] Words on low 2D seat cards with no room for the player's name? Options: smaller, without the name, or wait. Wait: they are shown later anyway.
- [BOT-DECIDED] Four GIFs with names in 2D on a low phone? Options: GIFs without names, the last one tiny, one waits, or all a little smaller. All a little smaller: the same idea as lane 65 has in 3D.
- [BOT-DECIDED] The win text with ten scores? Options: another shape for the panel, or keep the text above the last score. Above: one line of code, and the panel stays as in lane 65.
- [BOT-DECIDED] `dock` counted a frame of a whole second as a second of waiting or of being seen? Options: leave it, repeat such runs, or count a frame for 100 ms at most, as the game does now. The last one.
- [BOT-DECIDED] `dock` timed turns while bubbles of the step before were still open, so it measured when those came back, sometimes after more than 6 seconds? Options: a longer limit, or start from no bubble. Start from no bubble: that is what lane 65's limit of 6 seconds is about. The limit stays.
- [BOT-DECIDED] Lane 65's `if (only)` steps in `dock`? Options: for every 5th value, or only `end`. Only `end`: they are made for the 3D view, and lane 67 has more 5th values.
- [BOT-DECIDED] Which version value? Options: one of the three, or a new one. New: `20261225mg68`.
- [BOT-DECIDED] More checks than the four? Options: also `hand`, which lane 65 ran, or the four. The four, as the task asks.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- With 8 opponents who emote again and again at 568x320 beside two panels, a bubble can still come back only after more than 6 seconds now and then (see Checks). `dock` no longer covers that case.
- An emoji that waits for its turn is lost when the same player has kept words or a GIF: those take the bubble over after 3.5 seconds. Read in the code, not seen in a check.
- The leftovers of lanes 65, 66 and 67 still hold, also "Take moves" of lane 67. The storm text on bubbles (lane 66) did not come up here, which does not show it is gone.
- "3D words held back by emojis" in `dock`, seen once (see Checks).

## Merging
- Keep `keepWords(room, !panels.length)` right after `layoutBubbles()`: it reads `data-hs-wait` of the same frame, sets `hsKept` for the next one, and tells `keepTime` whether a copy is shown (`hsIs`).
- Keep the `data-hs-wide` rules after the `data-hs-pts` rules, and "3c with eight scores and more" after the `^="3"` rules.
- The 1 second steps of `.hs-mark` go with `WORDS_MS` (3.5 seconds).
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats` and `take`.
- Times in parts side by side: `dock` about 9 minutes, `overlaps` 4, `open_seats` and `take` together 3.
