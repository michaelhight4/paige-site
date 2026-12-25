# Lane 56 notes: waiting emote bubbles get their turn (branch cc/hs-lane56-waiting-bubbles-1225)

Cut from lane 52 at 5a3f2a860. Closes its first leftover "568x320, a bubble on every opponent at once: ... up to 5 of 7 and all 8 of 8 wait. A bubble that finds no room in time is not seen." Lanes 53, 54 and 55 are not merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 3D at 568x320 with 7 and 8 opponents, with and without safe areas: when everybody emotes at once, every bubble is seen, also with a reveal and the round end or the swap choice, and with long names.
- They are not all seen at the same time. There is no room for that: bubbles without a place take turns, each for about 1.1 seconds or more.
- No bubble stands on a name tag, a score, a button, the hand or another bubble. Scores, swap list and name tags are where lane 52 put them.
- While a reveal stands in one low row, the count of your own cards is a little lower and at the bottom of the screen. That gives two or three bubbles a place above it.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | New `takeTurns` and `noteTurn` above `layoutBubbles`: who looks for a place first, and how long a bubble has been seen. A bubble that stays keeps its place when another one goes. Emojis no longer lie on the card count of their own tag while a reveal stands in one low row. A GIF that would wait is tried at a smaller size first, and an open GIF is no longer measured again in every frame. With a panel open at the table, bubbles also make way when the hand or a button moves, and one without any place waits and does not lie on the panel |
| `heapstorm/3d/heapstorm-3d.js` | `updateEmotes`: a bubble that has not had its turn stays past its 3.5 seconds (`hsUntil`, set by the bridge) |
| `heapstorm/3d/heapstorm-3d.css` | the lower card count (`.hs-low`); on low phones "1 LAST CARD!" on one line (on two lines it left no room for the reveal in one low row, so panels lay over name tags); a bubble that opens or moves is not drawn for 0.1 seconds, until it is laid out. Before, it could flash for one frame over a panel |
| `heapstorm/index.html` | version value `20261225ls56`, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | new step `turns`, see below |

`MODEL_V` is unchanged.

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `dock` (15 set-ups) | passed |
| `overlaps` (12 set-ups, and 568x320 with 7 and 8, 320x568 with 9) | passed |
| `hand` (568x320 with and without safe areas, 844x390 with safe areas) | passed |

New in `dock`, for 568x320 with 6 to 8 opponents: `turns` looks at every frame for up to 12 seconds, with a reveal and the round end, with long names in the swap choice, and there with a reveal. Every opponent's bubble has to be seen for a second or more, and may not lie on a tag, panel, button, the top bar, the card count, the hand or another bubble for more than two frames (a bot's own new emote can change the text of an open bubble one frame before it is laid out). The check for bubbles that change size back and forth now counts for each bubble (more than 2 times) and not for all together (more than 4), because one turn changes several bubbles once.

Extra, with a script that is not kept, 568x320 with 8 opponents, with and without safe areas, with a reveal and the round end or the swap choice: every opponent sends one GIF, or the card count says "LAST CARD!". All bubbles were seen, on nothing else. One emote from each opponent, sent once, with 7 and 8 opponents: also all seen. A single frame with a bubble on something else can still happen when it changes its text or place (3 times in 32 runs of 7 seconds).

Not tested: a real phone, Safari, online matches. The panels and emotes in the checks are put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] No room for all bubbles? Options: smaller print, over scores or names, leave them out, or in turns. In turns: everything stays readable and nothing is covered.
- [BOT-DECIDED] Where does the room for the turns come from? Options: a narrower reveal, the winner's line in the scores, or the corner of the card count. The corner: the reveal needs its width for 25 cards, and the winner's line is full with a long name.
- [BOT-DECIDED] How long is a turn? Options: 1, 1.3 or 2 seconds. 1.3 (`TURN`): with 8 bubbles the last one is seen after about 4 to 5 seconds.
- [BOT-DECIDED] A bubble whose 3.5 seconds are over before its turn? Options: drop it, or keep it. It stays up to 12 seconds (`KEEP`), then it is dropped, because it no longer fits what happens.
- [BOT-DECIDED] The same player emotes again while waiting? Options: a second turn, or the new text in place of the old one. The new text, in the same place in the queue.
- [BOT-DECIDED] An emoji on the card count of its own tag (lanes 9 to 52)? Options: keep it everywhere, or let it wait. It waits where a reveal stands in one low row. Elsewhere it stays as it was: there may be no place for turns.
- [BOT-DECIDED] "LAST CARD!" on low phones? Options: two lines as before, or one line without the word "card" and in 10 px. One line: the reveal and the bubbles need the height.
- [BOT-DECIDED] Turns in the 2D view too? No: the leftover is about the table view, and seats there have their own place for bubbles.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- A bubble in the corner stands far from its player's tag, and nothing shows whose it is. This was already so for bubbles in free space, but turns make it more common.
- At most moments some bubbles still wait (up to 6 of 8 with long names, safe areas and a reveal). If a panel stays open and everybody keeps emoting, the turns go on.
- GIFs that take turns are small there, about 30 px high.
- The other leftovers of lane 52 (9 opponents, very long words, 25 cards with 9.0 px numbers) were not worked on.

## Merging
- Goes on top of lane 52. In `layoutBubbles`, `takeTurns` sorts the list before places are looked for.
- Take one new version value for all, then run `dock` and `overlaps` again.
