# Lane 84 notes: lane 80 merged into the lane 82 line (branch cc/hs-lane84-lane80-82-merge-1225)

Cut from lane 82 at 4a98d6271. Merged: cc/hs-lane80-low-narrow-name-1225 at b9ae4cd66. Lanes 81 and 83 are not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- Both fixes are in, with the lanes below them:
  - Lane 80 (3D, 568x320): long names above words are whole in low, narrow places too.
  - Lane 82 (2D, 568x320, 9 opponents, safe areas): a reveal of 3 cards closes the seats up like one of 14 or 25.
- The two lines only shared lane 50 (b3e8233f4). So this merge also brings lanes 52 to 78 of the 3D line (short tags, bubbles in turns, names on moved bubbles) together with lanes 25 to 79 of the 2D line for the first time in this line.
- Version value `20261225mg84` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
Two ideas for bubbles without room now work together in 3D: lane 56 lets them take turns while a panel is open, lane 43 keeps a copy of the words for later. These places in `heapstorm-3d-bridge.js` needed more than both sides side by side. Lanes 68 and 76 (a finished merge of older states of both lines) had found them already. Their solutions were read with git and written in here; those branches are not merged.

| Where | Now |
|---|---|
| `keepWords`, `noteTurn` | a kept copy takes one turn beside a panel (`hsTurn`, `hsKept`), then waits without making others leave, and comes in full when there is room. Else it would take turns until the panel closes |
| `layoutBubbles`, 2D | compact words are not under 90%; on low seat cards words wait when there is no room for the player's name |
| `layoutBubbles`, 2D (`rest`) | moved bubbles keep 4 px off closed-up cards: an emoji on its own card sticks out that far |
| `rowHeight`, 2D | on low phones more than 3 GIFs at once are at most 54 px high, so the last one finds room |
| win text, 3D | keeps above a score that stands below the winner's line |
| `pen` | one for both lanes |
| `heapstorm-3d.css` | a bubble that a copy has replaced stays hidden when it carries a name (`!important`); "3c with eight scores and more" stands after the shared `^="3"` rules |

Plain conflicts, both sides kept: the comments on the shapes in `pairSizes`; `t` (only with `any`), `3n`, `3l` and `low` in `solve`; the size of your own compact bubble; the check lines in `overlaps.cjs`.

`qa/dock.cjs` has the set-ups and rules of both lanes (34 set-ups). Lane 80's extra steps run only for `end`. At 320x568 in 3D bubbles may stand below the cards, and in the emoji step the panels close as soon as words are kept: there they would be read beside the panels, before the emoji is sent.

Each line that either lane had added was compared with the result. Only the lines changed on purpose, as above, differ.

## Checks (headless Chromium, final code, 5 or 6 parts side by side on a busy PC)
| Check | Result |
|---|---|
| `dock` (all 34 set-ups) | passed. 568x320 with 5 opponents, `names`, did not get past the start menu once (0 cases), then passed 3 of 3 |
| `overlaps` (its 16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed |
| `take` (all 26 set-ups) | passed. 360x640 with 4 opponents and 16 cards did not start once (click on "Resume bots game" timed out), then passed 3 of 3 |
| `tv` (9 of 10 sizes, not 3840x2160) | passed |

- No overlaps between emote bubbles, name tags, buttons and hand cards were found.
- The last bubble in turns opened after 5.8 seconds at most (limits 6 and 7.5).
- Known note: at 568x320 and 320x568 some late bubbles wait for the win text.
- Words beside panels, with a script that is not kept (568x320, 3D, 8 opponents, reveal and swap choice, one word emote each): all 8 were seen for about 3.5 seconds in one piece. Two of them made way after 1.2 seconds first and came back once. One run.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. Panels and most bubbles in the checks are put in by the test. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] Where do the solutions for the places where the lanes meet come from? Options: find them again, merge lane 76, or read lane 76 and write only what is needed here. The last one: they are tested there, and merging it would bring in lanes 51 to 66, which were not asked for.
- [BOT-DECIDED] A kept copy that had its turn beside a panel? Options: it is done, turn after turn, or one turn and later in full. The last one, as in lane 68: lane 43 promises the full 3.5 seconds, lane 56 that others get their turn.
- [BOT-DECIDED] The clock of a kept copy? Options: lane 68's clock in drawn frames, or the timer of lane 43. The timer: the other clock belongs to the kept GIFs of lanes 51 to 66, which are not in here.
- [BOT-DECIDED] Words on low 2D seat cards with no room for the player's name? Options: smaller, without the name, or wait. Wait: they are shown later anyway.
- [BOT-DECIDED] Lane 80's extra steps in `dock`? Options: for every 5th value, or only `end`. Only `end`: they are made for the 3D view, and lane 82 has more 5th values.
- [BOT-DECIDED] Words read before the emoji step of `dock` at 320x568? Options: show them again, or close the panels sooner in the test. Close sooner: they had been seen in full. The step before still keeps the panels open for 4.5 seconds.
- [BOT-DECIDED] The two set-ups that did not start? Options: count them as failed, or repeat them. Repeated three times each: nothing had been measured. The busy PC is the likely cause, that is a guess.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg84`.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The 3.5 seconds of kept words run on while the page stands still, for example while the 3D view is built. Lane 68 has a fix (`keepTime`), not in here.
- The other leftovers of lanes 80 and 82 still hold, also the swap list at 844x390 (lane 83).

## Merging
- Lane 81 merges older states of the same two lines and has lanes 51 to 66 as well. Expect conflicts in `keepWords`, `noteTurn`, `rowHeight`, `layoutBubbles` and `dock.cjs`. For `keepWords`, `noteTurn` and the emoji steps of `dock.cjs` take lane 81's side: it holds the fuller version of the same rules. Keep lane 80's `slim` and `whole`, and lane 82's search through the lower seat cards in `layoutReveal`.
- Keep `keepWords()` right after `layoutBubbles()`: it reads `data-hs-wait` of the same frame.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
