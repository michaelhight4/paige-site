# Lane 54 notes: a kept GIF and one emoji after another (branch cc/hs-lane54-gif-repeat-emoji-1225)

Cut from lane 51 at 70b141906. Lanes 50 and 53 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
A kept GIF is a GIF that had to wait for room beside open panels, see `LANE_NOTES_LANE43.md`. This closes the first leftover of `LANE_NOTES_LANE51.md`. In 2D and 3D:
- One emoji after another no longer holds a kept GIF back. 3.8 seconds after the first emoji the GIF comes back, with the newest emoji in its lower left corner, for the time it had left. Newer emojis take the place of the one in the corner. Then the emojis go on alone.
- The rest is as for words since lane 51: a single emoji stands alone and the GIF comes after it, and a GIF with less than 1 second left counts as read.
- It is one bubble, and the emoji is inside the picture, so it is no larger than the GIF alone and is placed by `layoutBubbles()` like any other.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `keepWords()`: a GIF joins the emojis too; its copy has a second element for the emoji (`.hs-mark`). `bubbleSays()` hands that emoji to the table view (`mark`) |
| `heapstorm/3d/heapstorm-3d.js` | `paintBubble()` shows the emoji in the GIF. `updateEmotes()` uses `paintBubble()` instead of its own copy of the same lines |
| `heapstorm/3d/heapstorm-3d.css` | `.hs-mark` |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | the part with waiting words is now a function, `waiting()`, and also runs with GIFs |

Version value: `20261225rb54` in all 13 places. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
New in `dock`: the part with waiting words also runs with GIFs, wherever they waited: 568x320 with 6 opponents and 320x568 with 4, with and without safe areas, in 2D. There it runs once more with a change to 3D while they wait. An emoji may not be out of view for more than 0.15 seconds, an emoji in a GIF has to be at least 17 px and inside the bubble, and the usual rules for bubbles hold (not on a name, button, panel, the hand or another bubble).

Time a GIF was seen in all: 3.3 to 3.5 seconds in 2D, 2.8 with a late emoji, 3.7 to 4.0 after the change to 3D. On the lane 51 code the new part fails as it should: "GIFs held back by emojis", in 2D and 3D.

| Check | Result |
|---|---|
| `dock` (whole list of 10) | 9 passed, 1 fault in 844x390 with 9 opponents, see below; that size passed when run again (3D only, twice) |
| `overlaps` (whole list of 15) | passed; 1920x1080 only in the second run, the first missed the 3D storm text |
| `take` (whole list of 20) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed |
| `reveal` (16 set-ups) | passed |
| `tags` | passed (208 cases) |

- The fault: "TOO EASY", a random emote of a bot, lay on a name once (3D, after the round end). No GIF was involved. It did not come back in two more runs, nor in two on the lane 51 code, so the cause is not known.
- Earlier runs of `dock`, with the processor at 100% from other work on the machine, had more faults: "layout does not come to rest", "seats did not go back", and once an emoji out of view for 0.195 seconds after the change to 3D. None came back in the whole run with less load. Run `dock` with little else going on.

Tried once with a script that is not kept, 568x320 in 2D, while GIF and emoji share a bubble: a panel opens (the emoji alone, the GIF comes again later), newer words (they replace it), and a GIF that fails to load (the emoji alone).

Z-fighting: no card, character, chair or mesh was changed, so `chairs`, `hand` and `contact` were not run. Not run either: `menus`, `store`, `buttons`, `tv`, `game`, `seats`, `effects`. Not tested: a real phone, Safari, online matches, real GIFs from the internet (the checks use a plain picture).

## Decisions
- [BOT-DECIDED] How does a GIF appear while emojis go on? Options: between two emojis in turns, the emoji beside the picture, or the emoji in a corner of the picture. In the corner: in turns some emojis would be missed, and small screens have no room for a wider bubble.
- [BOT-DECIDED] When does it join? Options: its own cap, or the one for words. The same 3.8 seconds: one rule for all, and a single emoji still stands alone.
- [BOT-DECIDED] Size of the emoji? Options: as large as an emoji alone (30 px), or smaller. 26 px, and 22 px in the compact bubble (as a compact emoji alone): larger would hide too much of the picture.
- [BOT-DECIDED] GIFs hardly ever wait in 3D, so how is 3D checked? Options: leave it out, force a wait, or let the GIF wait in 2D and change to 3D as the panels close. The change of view: it is a real case and needs no test-only code in the game.
- [BOT-DECIDED] Time limit in that check? Options: 4.3 seconds as elsewhere, or more. 5 seconds: after the change the time of a GIF can start up to 0.7 seconds late.
- [BOT-DECIDED] Late emoji after the change to 3D? Options: check it again, or only in 2D. Only in 2D: the rule is the same code, and every change builds the 3D view anew.
- [BOT-DECIDED] Screenshots? Options: keep some, or none. None: the disk is nearly full. Those of one size were looked at and deleted.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- With its white ground the emoji covers over a third of a GIF on phones (64 x 50 px) while they share a bubble.
- Once in `dock` a bot's random words lay on a name in 3D (844x390, 9 opponents), see Checks.
- After a change from 2D to 3D a kept GIF or words can stay up to about 1 second longer (3D starts their time late, more on a busy machine). Lane 51 does the same.
- In 2D the bubble can be hidden for one frame when the GIF joins the emoji, as with words.
- The other leftovers of lanes 43, 48 and 51 still hold, among them two set-ups outside the list of `dock` with older faults (568x320 with 9 opponents in 2D, and with 6 in 3D; not run again here).

## Merging
- Lanes 50 and 53 may touch the same files. In `keepWords()` take `join()`, the two lines that use `kept.hsEmoji` and `now - kept.hsAside`, and the line that builds the copy; together with `bubbleSays()`, `paintBubble()` and `.hs-mark`. Without one of them the emoji is missing from the GIF.
- `keepWords(room, !panels.length)` has to stay right after `layoutBubbles()` in `layoutAside()`.
- Take one new version value for all merged lanes, and keep `MODEL_V`.
