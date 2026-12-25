# Lane 43 notes: words that wait are no longer missed (branch cc/hs-lane43-waiting-bubbles-1225)

Cut from lane 41 at 91b42fe55. Lanes 40 and 42 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- Words (and GIFs) that find no room beside open panels now stay available until there is room, however long the panels stay open. Then they are shown for their full 3.5 seconds. 2D and 3D.
- Cause: the game takes a bubble away 3.5 seconds after it was sent, also when it was never seen.
- While they wait they are hidden, so they lie on nothing. When they come, they are placed like any other bubble.
- `dock`, `overlaps`, `take`, `open_seats`, `reveal` and `tags` passed on their lists.

## How it works
`keepWords()` in `heapstorm/3d/heapstorm-3d-bridge.js`, called right after `layoutBubbles()`:
1. Words wait (`data-hs-wait`): a copy, `.hs-kept`, is put at the player's seat. The game's own bubble is marked `data-hs-taken` and hidden; the game removes it as usual.
2. `layoutBubbles()` places the copy like any bubble. The table view (3D) reads it from the seat like any emote (`readState`).
3. Once it can be seen, its 3.5 seconds start, then it is removed. If a panel makes it wait again first, they start again later.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `keepWords()`; `bubbleSays()` taken out of `readState()` |
| `heapstorm/3d/heapstorm-3d.css` | the copy's own fade, and which of the two bubbles is shown |
| `heapstorm/3d/heapstorm-3d.js` | a 3D bubble knows its seat (`data-seat`) |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | new part, see below |
| `tools/meshy_rig/qa/overlaps.cjs` | clears the copies between its parts |

Version value: `20261225rb43` in all 13 places. `MODEL_V` stays `20261224t2`.

## Checks (headless Chromium, final code)
New in `dock`, on every set-up: a reveal and the round-end panel stay open for more than 4.5 seconds while every opponent emotes once. Words that waited have to come after the panels have closed, be seen for at least 3 seconds, lie on nothing, and go away again.

| Check | Result |
|---|---|
| `dock` (whole list of 10) | passed |
| `overlaps` (whole list of 15) | passed |
| `take` (whole list of 20) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed |
| `reveal` | passed |
| `tags` | passed (208 cases) |
| `dock`, 667x375 with 9, 2D (not in the list) | passed |
| `dock`, 568x320 with 9 in 2D and with 6 in 3D (not in the list) | fail on the older faults below. The lane 41 code gives the same faults, and with 9 also "words missed" |

The new part on the lane 41 code, 568x320 with 6 opponents in 2D: 3 words waited, none came back. Now all 3 do. In the list of `dock`, words wait in three set-ups only: this one, and 320x568 with 4 opponents in 3D, with and without safe areas.

Tried once with a script that is not kept, 568x320 with 6 opponents: newer words, an emoji while words wait, panels that open again, a GIF, and a change from 2D to 3D while words wait. All as described here. The change from 3D to 2D was run too, but no words were waiting then.

Visual rules:
- Overlaps: covered by the checks above, apart from the leftovers.
- Z-fighting: no card, character, chair or mesh was changed, so `chairs`, `hand` and `contact` were not run.

Not run: `menus`, `store`, `buttons`, `tv`, `game`, `seats`, `effects`. Not tested: a real phone, Safari, online matches. Panels and bubbles in the checks are the game's own markup, put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] How do words outlast the game's 3.5 seconds? Options: change the timer in the built game file, keep the game's own bubble alive, or a copy at the seat. A copy: the built file is hard to maintain, and the game would remove its own bubble anyway.
- [BOT-DECIDED] How long are words shown after waiting? Options: what is left of their time, or the full 3.5 seconds. The full time: a rest of a few tenths of a second cannot be read.
- [BOT-DECIDED] The same player sends something new while words wait? Options: the new one replaces them, a queue, or by kind. By kind: newer words replace them, as in the game; an emoji is shown and the words come after it.
- [BOT-DECIDED] Which bubbles are kept? Options: words only, words and GIFs, or all. Words and GIFs: both wait beside panels. Emojis always find a place there.
- [BOT-DECIDED] Words that wait for an effect text (win, KO, storm) instead of a panel? Options: as before, or kept too. Kept too: one rule for every wait, and they were cut short in the same way.
- [BOT-DECIDED] The game's bubble animation for the copy? Options: the same, or a fade on the spot. A fade: the game's drifts about 10 px up, and in the check it put words on a name.
- [BOT-DECIDED] Screenshots? Options: keep some, or none. None: the disk is nearly full, and `dock` covers it.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Only the last words of each player are kept. Earlier ones are replaced, as in the game.
- Words can come late: after a long round end they show when the panels have closed, so possibly in the next hand.
- An emoji sent while kept words are on the screen can cut them short.
- The game's own bubbles still drift about 10 px up while they are shown. The checks switch that animation off, so a slight touch with a name above is possible there. Not new.
- The leftovers of lane 41 still hold, except the one about missed words.

## Merging
- `layoutBubbles()` is unchanged here. The call of `keepWords(room)` has to stay right after it, in `layoutAside()`.
- Lanes 40 and 42 may touch the same files. Take one new version value for all, and keep `MODEL_V`.
