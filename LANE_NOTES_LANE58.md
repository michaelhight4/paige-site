# Lane 58 notes: a moved emote bubble shows whose it is (branch cc/hs-lane58-bubble-owner-1225)

Cut from lane 56 at 75dc28439. Closes its first leftover "A bubble in the corner stands far from its player's tag, and nothing shows whose it is." Lanes 54 and 55 are not merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- A bubble that stands away from its own name tag (more than 14 px), or closer to somebody else's, now has the player's name in it: beside an emoji or a GIF, above words. In the 2D view the same goes for a bubble away from its seat.
- A bubble at its own tag, and one that was never moved, looks as before.
- The name is part of the bubble, so it takes a place of its own and covers no score, name tag, button, hand card or other bubble.
- Turns work as in lane 56: at 568x320 with 6 to 8 opponents every bubble is still seen for a second or more.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | New above `layoutBubbles`: `nameLabels` (the lines of the name), `showName` (puts it on the bubble as `data-hs-who`), `sizeWithName` (how large the bubble is with it). `tryAt` in `layoutBubbles` looks for a place with the name when the place without it is away from the tag. `holds`: a bubble that has waited for two turns comes before others that want to open. A new text in an open bubble goes on with the same turn |
| `heapstorm/3d/heapstorm-3d.css` | how the name is drawn (`data-hs-who`) |
| `heapstorm/index.html` | version value `20261225ls58`, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs`, `overlaps.cjs` | new rule `QW`, see below |

`MODEL_V` is unchanged.

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `dock` (15 set-ups) | passed |
| `overlaps` (12 set-ups, and 568x320 with 7 and 8, 320x568 with 9) | passed |
| `hand` (568x320 with and without safe areas, 844x390 with safe areas) | passed |

New in `dock` and `overlaps` (`QW`): a bubble that was moved away from its own tag or seat has to carry a name, the right one, inside the bubble and at least 8.8 px. In `turns` this is looked at in every frame. With the bridge of lane 56 this rule fails, as it should.

Extra, with a script that is not kept, 568x320 with 7 and 8 opponents: every opponent sends a GIF, with a reveal and the round end, and with long names in the swap choice with and without a reveal. All were seen, on nothing else.

One earlier `dock` run (568x320, safe areas, 8 opponents) saw a bubble under a panel in a single look. It did not come back in the two runs after it. Probably the known single frame in which a bot's own new emote changes the text of an open bubble (lane 56 notes), but this was not proven.

Not tested: a real phone, Safari, online matches. The panels and emotes in the checks are put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] How to show whose bubble it is? Options: a line or an arrow to the tag, the same colour on both, or the name. The name: a line would cross scores and names, and eight colours are hard to tell apart.
- [BOT-DECIDED] Which bubbles get a name? Options: all, all moved ones, or only those away from their own tag. The last one: beside its own tag a name says nothing new and costs room.
- [BOT-DECIDED] In the 2D view too? Options: 3D only, or both. Both: the same code places the bubbles there, and they can be moved away from their seat as well.
- [BOT-DECIDED] Long names? Options: first word only, smaller print, or more lines. Up to three lines beside a picture, one line above words, always 9 px or more; what is too long ends in "...". First words can be the same for two players.
- [BOT-DECIDED] No room for the bubble with its name? Options: leave the name out, or wait. At the table with a panel open it waits for its turn. Elsewhere there are no turns: there it gets smaller first, and only then stands without the name.
- [BOT-DECIDED] Bubbles with names are wider, so fewer fit at once. Options: a longer wait for the last one, or shorter turns. Turns of 1.15 instead of 1.3 seconds (`SHORT`) while more than 3 bubbles wait.
- [BOT-DECIDED] A wide bubble never found a place, because small ones took turns in the two halves of it. Options: smaller print, or a fixed order. A fixed order: after two turns of waiting it comes next.
- [BOT-DECIDED] An emoji on the card count of its own tag on low phones (568x320 with 6 opponents)? Options: keep it, or let it wait. It waits when another bubble has a place, because places change hands there. Larger screens stay as they were.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Two players with exactly the same name cannot be told apart by the name on the bubble.
- With long names, a reveal and the swap choice at 568x320 with safe areas, often only one bubble is open at a time. With 8 opponents the last one opens after about 8 seconds (lane 56: 4 to 5).
- In a very narrow place in the 2D view a bubble may still stand without the name. This did not happen in the checks.
- Still open from lane 56: GIFs that take turns are small (about 25 px high), and turns go on as long as a panel stays open and everybody keeps emoting.

## Merging
- Goes on top of lane 56. Most changes are in and just above `layoutBubbles`.
- Take one new version value for all, then run `dock` and `overlaps` again.
