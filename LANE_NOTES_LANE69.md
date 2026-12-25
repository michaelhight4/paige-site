# Lane 69 notes: GIFs on 320x568 are at least 25 px high, two at a time (branch cc/hs-lane69-portrait-gif-height-1225)

Cut from lane 65 at 26148d6f3. Closes the first leftover in its notes. No other lane is merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 3D at 320x568, a reveal together with the swap choice or the round end: there are now two rows of emote bubbles in the corner below your hand, beside the buttons.
- The room was there, but nothing could use it. Your own card count is a small chip with the number alone while both panels are open, as beside the low reveal at 568x320 (lane 62). "LAST CARD!" keeps its words.
- Reveal, scores, swap list, name tags, buttons and your hand stay where they were and as large as they were.
- An emoji no longer lies on its own name tag there. It waits for its turn.

320x568, long names, 4 opponents who all send a GIF at once:

| | Lane 65 | Now |
|---|---|---|
| height, no safe areas | 21.6 px | 25 to 26 px |
| height, safe areas | 21.6 px | 28.8 px |
| GIFs in view at a time | 0 or 1 | 2 |
| GIFs that got a turn | 0 to 2 of 4 in 8 seconds | 4 of 4 |
| last GIF opens after | never | 2.1 to 4.9 s |

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | New `cornerOpen`: when the corner is used (class `hs3d-corner` on the page). `readRoom`: `room.corner` has the hand down to the foot of the cards, and the small card count. Only `layoutBubbles` uses it, all panels see the same room as before. `rowHeight`: the two rows of lane 62 there too |
| `heapstorm/3d/heapstorm-3d.css` | the card count as a chip with `hs3d-corner` |
| `heapstorm/index.html` | version value `20261225ls69`, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | new cases, see below |

`MODEL_V` is unchanged.

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `dock` (15 set-ups) | 14 passed in the first run, see the note on 568x320 with 8 opponents. 320x568 ran twice on the final code, with and without safe areas |
| `overlaps` (12 set-ups, and 568x320 with 7 and 8, 320x568 with 9) | passed |
| `hand` (320x568, 360x640, 390x844, 568x320, each with and without safe areas) | passed |

568x320 with 8 opponents, no safe areas: one run of `dock` reported "a bubble changes size 3 times" (limit 2). Two more runs passed. Lane 65 saw the same once with 7 opponents. The corner is not used at that size.

With the bridge and css of lane 65 the new cases fail at 320x568, as they should: GIFs 21.6 px high, only 1 or 2 of 4 seen, an emoji on a name tag.

New in `dock`: 320x568 with long names, with and without safe areas, a reveal with the swap choice and with the round end, each with emojis and words and with GIFs. In every frame no bubble may lie on a name tag, panel, button, the hand, your card count or another bubble. Every bubble has to open within 6 seconds, GIFs have to be 25 px high. At 320 px width the hand ends at the foot of the cards in this check, because the bubbles stand below it. As in lane 65, up to 8 frames do not count with GIFs (one just loaded).

Extra, with a script that is not kept: 320x568 with 9 opponents. GIFs are 25 to 26 px high, up to 5 at a time.

Not tested: a real phone, Safari, online matches. The panels and emotes in the checks are put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] Where does the room for larger GIFs come from? Options: a smaller reveal, smaller name tags, a smaller hand, or the corner below the hand. The corner: it was empty, and all else stays readable and in its place.
- [BOT-DECIDED] How does the card count look there? Options: keep it, leave it out, or the number alone. The number alone, as in lane 62: at its usual width only one row of bubbles fits.
- [BOT-DECIDED] When is the corner used? Options: always on upright phones, beside every reveal, or only with a reveal and the swap choice or round end at up to 340 px width. The last one: elsewhere bubbles have room near their own tags, and the card count need not change.
- [BOT-DECIDED] May panels use the freed corner too? Options: yes, or bubbles only. Bubbles only: with 9 opponents the panels moved a little when they saw the smaller card count.
- [BOT-DECIDED] Emojis lay on their own tag's card count when there was no other place. Options: leave it, or let them wait. Wait: there is now a place where they get their turn, and no overlaps is the goal.
- [BOT-DECIDED] One large GIF or two small ones? Options: as in lane 62, or always small. As in lane 62: more than 3 players get one row each, up to 3 get larger ones, one after the other.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 320x568 with a reveal and the emote picker open: the corner is not used there. GIFs can still be 21.6 px high, and without safe areas only 1 of 4 gets a turn (measured).
- 320x568 with 9 opponents and a reveal alone: only one GIF is in view at a time, as in lane 65.
- "LAST CARD!" at 320x568 with both panels open was not tried: it is wider than the chip, but then your hand is one card and leaves room beside it.
- In the lower row long names can be cut short ("Stormb... Max").
- For one to three frames after it has loaded, a GIF can still be drawn at its full size over other things, as in lane 65.
- The other leftovers of lane 65 are unchanged.

## Merging
- Goes on top of lane 65. Changes are in `layoutControls`, `readRoom`, `rowHeight` and `layoutBubbles`.
- Take one new version value for all, then run `dock` and `overlaps` again.
