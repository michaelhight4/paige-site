# Lane 100 notes: whole names beside emojis with no panel open (branch cc/hs-lane100-emoji-capital-name-1225)

Cut from lane 97 at d35f35baa. Lanes 95 and 96 are not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- The leftover of lane 97 is fixed: on low phones (up to 350 px high) in the table view, with no panel open, an emoji carries the player's whole name, also one of 24 capitals.
- The rules of lanes 94 and 97 for names above words are as they were.
- Version value `20261225bn100` in all 13 places. `MODEL_V` stays `20261224t2`.

## The cause
Names had to be whole (`whole` in `layoutBubbles`) only above words. Beside an emoji the first way to write the name was taken, and it cuts every line at 63 to 77 px. Two more things came up while fixing it:
- "WILHELMINA THUNDERSTORMS" was cut in every way there was beside an emoji.
- With 9 opponents and safe areas the higher bubbles left one emoji without any name.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js`, `layoutBubbles` | `whole` holds for emojis too while no panel is open |
| same, `nameLabels` | `wide`: four more ways to write a whole name beside an emoji, wider or on two lines. Not used in the two low rows (`rows.low`) |
| same, `layoutBubbles` | `hsFirst` is also set for a bubble that had no room for its name at all, not only for a cut one |
| `heapstorm/index.html` | version value, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | `end` at 568x320 (6 to 9 opponents): names in capitals with no panel open, an emoji from every player, then emojis and words. No name may be cut for more than two frames. `turns` has a switch for it (`emoji`), `bub('emoji')` is new |

No limit in a check was changed.

## Before and after
568x320, names of 24 capitals, no panel open, all players at once, 6 to 9 opponents (script not kept). Each set-up was run right after a reveal closed and without one before:

| | Before | Now |
|---|---|---|
| emojis only: frames with a cut name | all, in every set-up | 0 |
| emojis and words: frames with a cut name | all, in every set-up | 0 |

- "Before": 6 and 9 opponents without, 7, 8 and 9 with safe areas. "Now": 6 to 9 without, 7 to 9 with safe areas.
- Now no overlap with bubbles, name tags, buttons or hand cards, and no bubble without its name.
- With 9 opponents and safe areas, emojis and words, 1 to 2 of 9 bubbles lie on a character and 1 to 2 on the piles. Before it was 1 on each. It depends on who finds a place first.
- 3 and 5 opponents: no cut name before either.
- Words with long names and with capitals: no cut name (measured before `wide` and the change to `hsFirst`; `dock` checks it on the final code).
- The new `dock` case fails on the old code at all three set-ups tried (6 and 9 with safe areas, 7 without) and passes on the new code at 6, 7, 8 and 9 opponents.

## Checks (headless Chromium, PC at up to 100% load, all on the final code)
| Check | First run | Repeated |
|---|---|---|
| `dock` (44 set-ups) | 41 passed, 3 did not | all 3 passed |
| `overlaps` (16 sizes) | 13 passed, 3 did not | all 3 passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed | |
| `take` (26 set-ups) | passed | |
| `tv` (10 sizes) | 8 passed, 2 did not | both passed |

What did not pass in the first run, no cut name among it:

| Fault | Looked into |
|---|---|
| `dock`, 568x320 with 9, `end`, "words wait on": a bubble changes size 3 times (limit 2) | a panel is open there. Cause not looked for |
| `dock`, 568x320 with 8, safe areas, round end, reveal and bubbles: last bubble after 7.4 s (limit 6) | a panel is open there. Known from lanes 94 and 97 |
| `dock`, 568x320 with 9, `end2D`: only 8 bubbles after the round end | 2D view, which this lane does not change. Cause not looked for |
| `overlaps`, 568x320 with 9, 2D: storm text on two bubbles | 2D view. Not seen in 3 more runs on the old code either, so it is not shown to be older |
| `overlaps`, 1920x1080 with 5: storm text not shown; 667x375: timeout in the start menu | passed when repeated |
| `tv`, 1920x1080 with 5: banner on a KO sign, table moved by a reveal; 3840x2160: timeout while a picture was taken | passed when repeated |

Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. The 3D scene (`heapstorm-3d.js`) and the models are not changed. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at d35f35baa and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] How to show the whole name beside an emoji? Options: a wider bubble for all, smaller print, or the ways that are there for the two low rows. The last: a long word is broken, print stays 9 px.
- [BOT-DECIDED] Names no way was wide enough for ("WILHELMINA THUNDERSTORMS")? Options: leave them cut, a narrower letter, or wider ways to write them. Wider ones, tried after the others.
- [BOT-DECIDED] An emoji that finds no room for its name? Options: leave it without one, wait, or look for a place first. Look first, as lane 97 does for cut names.
- [BOT-DECIDED] Emojis beside a panel too? Options: also whole, or only with no panel open. Only with none: that is the task, and beside a panel bubbles take turns, where larger ones cost time.
- [BOT-DECIDED] GIFs too? Options: fix, or note. Note: see Leftovers, a larger fault of its own.
- [BOT-DECIDED] Where to check it? Options: a new script, or `dock`. `dock`, next to the other cases with names in capitals.
- [BOT-DECIDED] Which version value? Options: keep, or a new one. New: `20261225bn100`, shipped files changed.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- GIFs from every player at 568x320 with no panel open: names above them are cut, and with 7 or 9 opponents and safe areas 1 to 5 GIFs have no name at all. In one run with 9 they also lay on other bubbles, name tags and the hand. Seen on the old code, `dock` does not look for it.
- An emoji beside the swap choice or the round end alone can still have a cut name in capitals: the old rule holds there. Not measured.
- Screens over 350 px high were not looked at.
- The other leftovers of lanes 88, 90, 94 and 97 still hold.

## Merging
- All game changes are in `nameLabels` and `layoutBubbles`. If another lane changes the line with `whole`, keep words with or without a panel, and emojis only without one.
- `cutName` stays for words only.
- `dock.cjs`: the new case stands before `set(null)` in the block with names in capitals. `V[i % V.length]` replaces `V[i % 4]` in `bub`.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
