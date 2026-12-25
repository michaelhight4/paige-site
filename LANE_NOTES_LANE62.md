# Lane 62 notes: waiting emote bubbles get their turn sooner (branch cc/hs-lane62-bubble-turns-1225)

Cut from lane 58 at 1f0388138. Closes its leftover "With long names, a reveal and the swap choice at 568x320 with safe areas, often only one bubble is open at a time. With 8 opponents the last one opens after about 8 seconds", and most of "GIFs that take turns are small". No other lane is merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 3D at 568x320, a reveal in one low row: there are now two rows of bubbles in the corner beside your hand instead of one.
- The room comes from your own card count. While such a reveal is open it is a small chip with the number alone. "LAST CARD!" keeps its words. Your hand does not move.
- Bubbles away from their tag still carry the player's name (lane 58). In the narrow lower row a long name can be shortened.
- GIFs that take turns are 24 to 29 px high with more than 3 players emoting, and up to 43 px with 1 to 3.

Long names, swap choice and reveal, 8 opponents who all emote at once, last bubble opens after:

| | Lane 58 | Now |
|---|---|---|
| safe areas, emojis and words | 8.2 to 8.6 s | 3.7 to 4.6 s |
| safe areas, GIFs | 8.3 s, 22 px high | 3.7 to 3.8 s, 24 to 26 px high |
| no safe areas, emojis and words | 7.1 to 8.6 s | 2.6 to 4.0 s |
| no safe areas, GIFs | 7.1 to 8.3 s, 24 to 29 px high | 3.6 to 4.0 s, 24 to 29 px high |

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d.css` | the card count as a chip beside a reveal in one low row; a compact GIF at the table fills its bubble; name lines a little closer, so three of them fit in one row |
| `heapstorm/3d/heapstorm-3d-bridge.js` | New `rowHeight` above `layoutBubbles`: no bubble is higher than its row there. `nameLabels`: shorter ways to write a name (`tight`), used only there, and the name above a GIF. `layoutControls`: the hand keeps off the card count at its usual width, so it stays where it is |
| `heapstorm/index.html` | version value `20261225ls62`, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | stricter `turns`, see below |

`MODEL_V` is unchanged.

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `dock` (15 set-ups) | passed |
| `overlaps` (12 set-ups, and 568x320 with 7 and 8, 320x568 with 9) | passed |
| `hand` (568x320 with and without safe areas, 844x390 with safe areas) | passed |

New in `dock` (`turns`): every bubble has to open within 6 seconds, GIFs take turns too and have to be 23.5 px high or more, and your card count has to show the right number. With the bridge and css of lane 58 this fails, as it should (7.9 s, 21.6 px).

Extra, with a script that is not kept, 568x320 with 8 opponents: "LAST CARD!" (up to 5 bubbles at once), a two-digit count, and 17 cards in your hand.

Not tested: a real phone, Safari, online matches. The panels and emotes in the checks are put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] How do waiting bubbles get their turn sooner? Options: shorter turns, smaller print, or more room. More room: a turn under a second cannot be read, and the print is at its limit.
- [BOT-DECIDED] Where does the room come from? Options: the swap choice, the reveal, the hand, or your own card count. The card count: the others need their width for names, cards and buttons.
- [BOT-DECIDED] How does the card count look there? Options: leave it out, move it, or the number alone. The number alone, in the same corner and colours: it is still in view, and your cards are beside it.
- [BOT-DECIDED] When is it a chip? Options: only while bubbles wait, or always beside a reveal in one low row. Always: it does not change back and forth, and css alone does it.
- [BOT-DECIDED] "LAST CARD!" as a chip too? Options: chip, or keep the words. The words: they matter, and with one card in hand there is room beside it.
- [BOT-DECIDED] The hand could grow into the free corner. Options: let it, or hold it. Hold it: cards must not move when a reveal opens, and the corner is for bubbles.
- [BOT-DECIDED] May a bubble use both rows? Options: yes, or one row each. One row each as soon as two players emote, or a large one takes the turn of another. GIFs, see the next line.
- [BOT-DECIDED] GIF size there? Options: always one row high, always large and one at a time, or by the number of players who emote. The last one: up to 3 players (`FEW`) get large GIFs, one after the other. After more than 3 it stays at one row until all bubbles are gone, or the last ones would wait for large GIFs.
- [BOT-DECIDED] Long names in the narrow lower row? Options: wait for the upper row, smaller print, or shorten them. Shorten them, still 9 px: words get two lines where the row is high enough, a name of three or more words keeps its first and last word where it has one line, the rest ends in "...".
- [BOT-DECIDED] Limit in the new check? Options: 5, 6 or 7 seconds. 6: the slowest run needed 5.0, lane 58 needed 7.9.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- With 8 opponents still 5 or 6 bubbles wait at most moments, and turns go on as long as a panel stays open and everybody keeps emoting.
- With more than 3 players emoting, some GIFs in the lower row are 24 px high, just under the 25 px that was asked for. Without safe areas names beside them are cut short ("Stormb...").
- With many cards in your hand (17 tried) the swap choice and the reveal stand side by side, as before. There the rows do not apply: with safe areas the last of 8 GIFs opened after 7.5 seconds (lane 58: 7.3).
- For one to three frames after it has loaded, a GIF can still be drawn at its full size over other things. Lane 58 did this too.
- Two players with exactly the same name, or names that are the same once shortened, cannot be told apart by the name on the bubble.

## Merging
- Goes on top of lane 58. Most changes are in and just above `layoutBubbles`.
- Take one new version value for all, then run `dock` and `overlaps` again.
