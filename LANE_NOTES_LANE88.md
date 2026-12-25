# Lane 88 notes: 3D at 568x320 with 9 opponents (branch cc/hs-lane88-dock-3d-568-1225)

Cut from lane 85 at 915d15584. Nothing was merged, pushed, pulled, fetched or rebased, no other worktree was changed. Lanes 81 and 83 were only read with git.

## In short
- The leftover of lane 85 (`ONLY=568x320x9x1x3D`) was a real layout fault, with and without safe areas: the low shapes were made for up to 8 opponents. It is fixed.
- The check was wrong in three small places. No overlap rule was changed.
- On the way: kept words lost up to half a second of their 3.5 seconds when their bubble moved. Fixed too.
- Version value `20261225dk88` in all 13 places. `MODEL_V` stays `20261224t2`. The fixes of lanes 80, 82, 84 and 85 are kept, `keepTime` too.

## What was wrong, and what changed
| Fault (9 opponents, 568x320, 3D) | Now |
|---|---|
| Swap list: nine cards and the title made three rows, so the list scrolled, and with a reveal and safe areas it lay on 5 to 7 name tags | `pairSizes`, shape `t`: five columns from nine players on (`--hsq-c`), two rows. Less padding at the sides there, so that a long name keeps to three lines. Buttons keep 44 px |
| Round end when you win: the tenth score stood below the buttons, the shape `3c` was too high and not used, and the scores scrolled (265 px in 96) | CSS of `3c`: the tenth score stands beside the buttons, below the bonus points. 121 px high |
| Win text on the panel's line only 9.5 px | that line is 2 px higher with ten scores: 10 px |
| Nine long names in the row of short tags, with safe areas: "Stormbringer" was cut | `tagShort`: narrower letters (`--hst-k`) only where the first words do not fit beside each other, 0.8 of their width at least (measured: 0.96) |
| Kept words at the table: each time the bubble moves it cannot be seen for 0.1 s (`hs3d-emote-in`), but its time ran on. Seen for 2.7 to 3.4 s, at 7 and 8 opponents too | `keepWords`: the clock stands still meanwhile. Seen for 3.3 to 3.5 s |

`qa/dock.cjs`:
- New in the list: 568x320 with 9 opponents, the whole 3D view with and without safe areas, and `end` without them (37 set-ups in all).
- Short tags: the first word is measured as wide as it is drawn. New rule: letters under 0.8 of their width fail.
- Kept words: the bots say "PAYBACK" and "NO WAY" too, and the check took theirs for the test's own. The test's words now end in a character that cannot be seen. A bot's words that the test itself takes away no longer count as missed.

## Checks (headless Chromium, final code, 4 parts side by side, 15 minutes)
| Check | Result |
|---|---|
| `dock` (all 37 set-ups) | passed |
| `overlaps` (its 16 set-ups) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed, 702 cases |
| `take` (all 26 set-ups) | passed |
| `tv` (all 10 sizes) | passed |

- No overlaps between emote bubbles, name tags, buttons and hand cards were found.
- Known note, as before: 568x320 with 6 opponents in 2D, 3 late bubbles wait for the win text (`overlaps`).
- Earlier runs, before the fix of the clock, failed now and then on words seen for under 3 seconds, also on the untouched code of lane 85 (3 of 5 set-ups tried).
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. Panels and most bubbles in the checks are put in by the test. Layouts were measured, no pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] Real fault or wrong check? Options: leave 9 opponents out as not claimed, or fix the layout. Fix: the game offers 9 opponents, and names lay under a panel.
- [BOT-DECIDED] Room for nine Pick cards? Options: lower buttons, scroll, or five columns. Five columns: the buttons keep 44 px and all players are in view.
- [BOT-DECIDED] The tenth score when you win? Options: leave out the bonus points, four columns, or beside the buttons. Beside the buttons: nothing is left out and the print stays.
- [BOT-DECIDED] Nine long first words in one row? Options: smaller print than 9 px, cut them, or narrower letters. Narrower letters, as on the seats and bubbles, only where needed.
- [BOT-DECIDED] The check of the first word? Options: drop it for 9, or measure what is drawn and set a limit. Measure, with the limit of 0.8.
- [BOT-DECIDED] Words seen for under 3 seconds? Options: a lower limit in `dock`, or fix the clock. Fix the clock: a trace showed that the time was really lost.
- [BOT-DECIDED] 9 opponents with safe areas in the longer list `end`? Options: add it, or leave it out. Left out: one fault is left there, see below.
- [BOT-DECIDED] Which version value? Options: keep, or a new one. New: `20261225dk88`, shipped files changed.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 568x320 with 9 opponents and safe areas, 3D, long names, words on every bubble, swap choice and reveal open (`ONLY=568x320x9x1xend`): one bubble shows its name as "Captain…Th…" for 10 to 13 frames, in 3 of 4 runs. Nothing overlaps. Everything else in that list passed in the last run of it, which was before the fix of the clock.
- With 9 opponents the last bubble in turns opened after 6.3 to 6.6 seconds in two early runs with many browsers side by side (limit 6), later always within the limit.
- The other leftovers of lane 85 still hold, also the swap list at 844x390 (lane 83).

## Merging
- Lane 83 moved the title's columns into `titleCells`: there `t` needs 5 in place of 4 from nine players on, and has to set `--hsq-c` as well. Add `'c'` to the list in `dropPair`.
- Lanes 81 and 86: keep the test for `hs3d-emote-in` where `keepWords` sets `hsShown` (`hsIs` in lane 68's version).
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
