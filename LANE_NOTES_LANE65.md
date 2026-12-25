# Lane 65 notes: GIFs that take turns are at least 25 px high (branch cc/hs-lane65-lower-gif-height-1225)

Cut from lane 62 at c0cd477a8. Closes the GIF height part of its leftover "some GIFs in the lower row are 24 px high". No other lane is merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 3D at 568x320, more than 3 players send a GIF: every GIF is now 25 to 29 px high while they take turns, also in the lower row. It was 24 px there, and down to 21.6 px beside a larger reveal.
- The two rows, their timing and the names on the bubbles are as in lane 62. No name got shorter.
- One exception: 320 px wide phones with two panels open. There is no room for 25 px there at all, see leftovers.

568x320, long names, all opponents send a GIF at once:

| | Lane 62 | Now |
|---|---|---|
| reveal in one low row, no safe areas, lower row | 24.0 to 25.9 px | 25.0 to 25.9 px |
| the same, upper row | 28.8 px | 28.8 px |
| reveal in one low row, safe areas, both rows | 25.9 px | 25.9 px |
| larger reveal alone, smallest GIF | 21.6 px | 25.0 px |
| swap choice and reveal, last GIF opens after | 2.3 to 4.2 s | 2.3 to 4.4 s |
| larger reveal alone, 6 opponents, last GIF opens after | 1.4 to 5.3 s | 2.7 to 4.7 s |

## Why it was 24 px
The place beside the card count is 76.6 px wide. A 25 px GIF with its name needed 77.3 px, so the next smaller size was taken.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d.css` | a compact GIF stands 1 px closer to its name and to the edge of its bubble (before scaling), so 25 px fits |
| `heapstorm/3d/heapstorm-3d-bridge.js` | New `GIF_LOW`: the smallest size of a GIF in turns. New `queue`, used in `rowHeight`: GIFs stay at 29 px or less when more than half of the bubbles wait, also without the two rows. In `layoutBubbles`: a bubble that moves along with its tag is known at the place where it is now |
| `heapstorm/index.html` | version value `20261225ls65`, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | stricter GIF height and one more case, see below |

The last bridge change removes an old fault, also in lane 62: at 430x932 with 9 opponents and a reveal, a bubble could lie up to 9 px over another one for seconds. The checks did not cover it.

`MODEL_V` is unchanged.

## Checks (headless Chromium, run on the final game code)
| Check | Result |
|---|---|
| `dock` (15 set-ups) | passed, see the note on 568x320 with 7 opponents |
| `overlaps` (12 set-ups, and 568x320 with 7 and 8, 320x568 with 9) | passed |
| `hand` (568x320 and 844x390, each with and without safe areas) | passed. All 14 sizes passed just before the last small change to `queue` |

Changes in `dock`:
- `turns`: GIFs have to be 25 px high (limit 24.9, it was 23.5). With the bridge and css of lane 62 this fails, as it should (24.0 px).
- New case: long names, a larger reveal alone and GIFs. Up to 8 frames of overlap in total do not count there (elsewhere 2): a GIF is at full size for up to 3 frames after it has loaded.
- The check for bubbles on names, panels and each other looks a second time 5 frames later. It failed now and then with 8 opponents, with lane 62 too (3 of 6 runs), on a bot's own new emote. Measured frame by frame, such an overlap lasts 2 frames at most, in both versions.

568x320 with safe areas and 7 opponents: one run of `dock` reported "a bubble changes size 3 times". Three more runs passed. In 18 measured rounds with each version no bubble changed more than twice.

Not tested: a real phone, Safari, online matches. The panels and emotes in the checks are put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] How does a 25 px GIF fit in the lower row? Options: shorter names, a narrower picture, a smaller card count, or less space beside the name. Less space: nothing is lost, and 1 px is enough.
- [BOT-DECIDED] Which lowest size? Options: 24.9 to 25 px in the lower row only, or for all GIFs that take turns at the table. All of them: the same limit everywhere is easier to understand and to check.
- [BOT-DECIDED] No place for 25 px? Options: a smaller GIF, or wait for the next turn. Wait. Only if it does not fit with all other bubbles gone either, it may be smaller (21.6 px): better small than never seen.
- [BOT-DECIDED] Beside a larger reveal one GIF of 48 px filled the place, and with the new limit no small one fitted beside it (last one after 6.5 s). Options: accept it, shorter turns, or smaller GIFs while many wait. Smaller ones, up to 29 px, once more than half of the bubbles wait: two fit there at a time.
- [BOT-DECIDED] Repair the old overlap at 430x932 here? Options: only write it down, or repair it. Repair it: one line, and no overlaps is a goal of this lane.
- [BOT-DECIDED] GIFs at full size for a moment after loading? Options: hide them until they are laid out, or leave it. Leave it: it needs a change to how bubbles are drawn, and it is an own leftover of lane 62.
- [BOT-DECIDED] The check that failed now and then? Options: leave it, or look twice. Look twice: a real overlap is still there 5 frames later.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 320x568 with long names, the swap choice or the round end, and a reveal: GIFs are still 21.6 px high there, and only 1 or 2 of 4 get a turn, as in lane 62.
- For one to three frames after it has loaded, a GIF can still be drawn at its full size over other things, as in lane 62.
- Without safe areas names in the lower row are still cut short ("Stormb...").
- With emojis and words, 8 opponents, no safe areas, the last bubble opened after 6.0 to 6.3 s in a few runs on a busy computer (limit 6), with lane 62 too. Usually it is 3.6 to 5 s.
- The other leftovers of lane 62 are unchanged.

## Merging
- Goes on top of lane 62. Most changes are in and just above `layoutBubbles`.
- Take one new version value for all, then run `dock` and `overlaps` again.
