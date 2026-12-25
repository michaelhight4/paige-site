# Lane 86 notes: lane 85 merged into the lane 81 line (branch cc/hs-lane86-lane81-85-merge-1225)

Cut from lane 81 at e80de0a6d. Merged: cc/hs-lane85-keep-time-1225 at 915d15584. Lanes 80, 82 and 84 lie below lane 85, so they come in too. Lane 83 is not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- Kept words and GIFs stop their 3.5 seconds whenever the page stands still, also while the 3D view is built, and the 2D fade follows that clock.
- Lane 80 (3D, 568x320): long names above words are whole in low, narrow places too.
- Lane 82 (2D, 568x320, 9 opponents, safe areas): a reveal of 3 cards closes the seats up like one of 14 or 25.
- Version value `20261225mg86` in all 13 places. `MODEL_V` stays `20261224t2`.
- Kept from lane 81: the 4 px in `rest`, the 1 px in `stays` (both `layoutBubbles`), `cards` in the bubble check of `dock.cjs`.

## Where the lanes met
| Where | Solved |
|---|---|
| `keepTime`, `keepWords` | lane 81's versions, which read `hsIs`. Lane 85's `hsShown` is gone |
| `keepTime`, 2D fade | new here: the fade is set to end with the clock. After an emoji the fade is only as long as the time that was left (`animationDuration`), so it is counted back from its own end, not from 3.5 seconds |
| `layoutPopups` | without room (`readRoom()` finds none, as while the 3D view loads) `hsIs = ''` stops the clocks |
| `layoutBubbles` | lane 81's lines; lane 80's `whole` and `slim` merged in |
| `heapstorm-3d.css` | lane 81's rules for the emoji in a GIF, then lane 80's narrow letter |
| `dock.cjs` | lane 81's steps for words, GIFs and emojis; lane 80's cases with words on every bubble (limit 7.5 seconds); lane 82's look at the seats; lane 85's two steps, now inside `waiting` |

The two steps of lane 85 in `dock`: the page stands still for 2.5 seconds while words are read (wherever words wait), and the view changes from 2D to 3D while they are read (`end2D`).

## Checks (headless Chromium, final code, 6 parts side by side on a busy PC)
| Check | Result |
|---|---|
| `dock` (all 34 set-ups) | passed |
| `overlaps` (its 16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed |
| `take` (all 26 set-ups) | passed |
| `tv` (all 10 sizes, also 3840x2160) | passed |

No overlaps between emote bubbles, name tags, buttons and hand cards were found. No part of this run had to be repeated. The last bubble in turns opened after 4.8 seconds at most.

Do the two steps catch the fault? 568x320, 9 opponents, `end2D`, with and without safe areas, one run each:

| Bridge | Page stands still, 2D | 2D to 3D |
|---|---|---|
| without the stop in `layoutPopups` | 3.3 s | 2.4 and 2.9 s, fails |
| without the fade that follows | 0.9 to 1.6 s, fails | 3.4 s |
| final | 3.3 s | 3.3 to 3.4 s |

- An earlier version of `dock` failed in 2 of 4 set-ups (8 opponents: 3D round end, and a GIF from 2D to 3D). The cause was the count in the test, see the first decision.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. Panels and most bubbles are put in by the test. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] `dock` leaves faded words out of the time they are seen: in both views, or in 2D only? Options: both as in lane 85, a lower limit in 3D, or 2D only. 2D only: the fade is there. In 3D a bubble is hidden for 0.1 seconds each time it opens or moves; that is older, and counting it made good runs fail.
- [BOT-DECIDED] The fade: count from the start (lane 85) or from its end? Options: both. From its end: here it can be shorter than 3.5 seconds.
- [BOT-DECIDED] Where do lane 85's steps go in `dock`? Options: beside lane 81's `waiting` with their own helpers, or inside it. Inside: one way to open and measure words.
- [BOT-DECIDED] The standstill for GIFs too? Options: words only, or both. Words only, as in lane 85: the clock is the same and `dock` is long already.
- [BOT-DECIDED] The branch was there already, at e80de0a6d with no commits of its own. Options: a new name, or use it. Used it.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg86`.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 3D, 568x320, 8 opponents: kept bubbles that move are hidden for 0.1 to 0.5 seconds in all, and that time counts as shown. Seen while probing, not changed.
- `dock` at 568x320 with 9 opponents in the whole 3D view (`ONLY=568x320x9x1x3D`, not in its list): another lane looks at it, not run here.
- Lane 83 (swap list at 844x390) is still to be merged; another lane merges it into lane 85.
- Lane 81's leftover "kept GIF seen too briefly after the change to 3D" did not show in the final run. That is one run, so not proof that it is gone.
- The other leftovers of lanes 80 to 85 still hold.

## Merging
- Lanes that go on from 81 or 85 can be merged on top. For `keepTime`, `keepWords` and the word steps of `dock.cjs` take this side.
- Keep the `hsIs = ''` in `layoutPopups`, the fade line in `keepTime`, the 4 px in `rest`, the 1 px in `stays` and `cards` in `dock.cjs`.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
