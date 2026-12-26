# Lane 106 notes: whole names on GIFs, and beside emojis next to a panel (branch cc/hs-lane106-gif-cut-names-1225)

Cut from lane 101 at bd2472e20. Lanes 102 and 103 are not in. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
Table view (3D) on low phones (up to 350 px high), both leftovers of lane 101:
- With no panel open, GIFs from every player carry the whole name, also one of 24 capitals. No GIF is left without a name it needs.
- Beside the swap choice or the round end, an emoji carries the whole name too, or it waits for its turn.
- Price: with many GIFs at once they are smaller, 25 px high at the least (the limit `dock` had already).
- Version value `20261225gn106` in all 13 places. `MODEL_V` stays `20261224t2`.

## The causes
- GIFs had only one-line names above them, cut at 81 px, or narrow ones beside them. The first GIFs took a large place each, and nothing was left for the last ones: they lost their name, or lay on others.
- Beside a panel, whole names were asked for above words only.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js`, `nameLabels` | the wider ways to write a name (`wide`) are there for GIFs too, and new: two lines above a GIF |
| same, `GIF_STEPS`, `GIF_SCALES`, `gifStep` | how large GIFs may be with no panel open. When a GIF has no whole name, or is under 25 px, although it looked for a place first, all GIFs go one step smaller. Back to full size when the GIFs are gone or a panel opens |
| same, `layoutBubbles` | `whole` holds for everything but GIFs beside a panel. `cutName` (wait for a turn) holds for emojis too, but not in the two low rows (`rows.low`). `hsCut`: this bubble has no whole name now; it sets `hsFirst` |
| `heapstorm/3d/heapstorm-3d.css` | the emoji on a kept GIF stays in the middle of the picture under a name of two lines (not looked at on a picture) |
| `heapstorm/index.html` | version value, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | `end` at 568x320 (6 to 9 opponents), six new cases: GIFs with no panel (capitals, long names), emojis and emojis with words beside the swap choice and the round end (capitals). The switch `emoji` of `turns` is now `all`: it looks at GIFs too |

No limit in a check was changed.

## Before and after
568x320, all players at once, 6 to 9 opponents, with and without safe areas (8 set-ups, script not kept):

| | Before | Now |
|---|---|---|
| GIFs, no panel, capitals: set-ups with cut names | 8 of 8 | 0 |
| GIFs, no panel, long names: set-ups with cut or missing names | 7 of 8 | 0 |
| GIFs, no panel, 9 opponents, safe areas, capitals | GIFs on other bubbles, name tags and the hand | none |
| emojis, with and without words, beside swap choice or round end, capitals | cut names in 30 of 32 cases | 0 |

- GIF heights now: 38 px with 6 and 7 opponents (29 px with 7, safe areas, capitals), 29 to 38 px with 8 and 9, 25 px with 9 and safe areas.
- GIFs mixed with emojis: also whole, at 3 and 5 to 9 opponents.
- Beside a panel the last bubble of the new cases opened after 2.7 s at most (limit 6).
- The new `dock` cases fail on the old bridge at both set-ups tried (7 with safe areas, 9 without) and pass now at all eight.

## Checks (headless Chromium, final code, processor at 100%, mostly from another program)
| Check | First run | Repeated |
|---|---|---|
| `dock` (44 set-ups) | 18 passed, 24 did not start, 2 did not pass | all 26 passed |
| `overlaps` (16 sizes) | passed | |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed | |
| `take` (26 set-ups) | 14 passed, 12 did not start | all 12 passed |
| `tv` (10 sizes) | passed | |

"Did not start": timeout in the start menu, nothing was checked. Too many checks ran side by side; with fewer it did not come up again.

The two that did not pass, no cut name among them:
| Fault in `dock` | Looked into |
|---|---|
| 568x320 with 7, `end`: "3D words held back by emojis" | 3 more runs of that part on the old and on the new code: all 6 passed. Cause not found |
| 568x320 with 8, safe areas, `end`, swap, reveal and bubbles: last bubble after 6.4 s (limit 6) | 10 more turns each on the old and on the new code: 3.7 to 3.8 s in all 20. Known from lanes 94, 97 and 100 |

Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. The 3D scene (`heapstorm-3d.js`) and the models are not changed. Not tested: a real phone, Safari, online matches. Three pictures were looked at, none kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at bd2472e20 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] No room for a whole name on every GIF? Options: cut or leave out names, take turns, or smaller GIFs for all. Smaller, step by step and only as far as it takes: without a panel there are no turns.
- [BOT-DECIDED] How small may a GIF get? Options: a new limit, or the one for GIFs beside a panel. The same: 25 px.
- [BOT-DECIDED] An emoji beside a panel with room only for a cut name? Options: cut it, only the ways that fit at once, or wait for a turn. Wait, like words. If it does not fit with the other bubbles gone either, it is still cut.
- [BOT-DECIDED] The two low rows (below a reveal in one row)? Options: let emojis wait there too, or leave it. Left: names are written whole there already, and that was not the task.
- [BOT-DECIDED] GIFs beside a panel? Options: also whole, or leave them. Left: not part of the task, see Leftovers.
- [BOT-DECIDED] Where to check it? Options: a new script, or `dock`. `dock`, next to the cases of lane 100.
- [BOT-DECIDED] Which version value? Options: keep, or a new one. New: `20261225gn106`, shipped files changed.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- GIFs beside a panel at 568x320 can still have a cut name (the old rule holds there). Not measured.
- Screens over 350 px high were not looked at.
- The other leftovers of lanes 99, 100 and 101 still hold.

## Merging
- Bridge, `layoutBubbles`: keep `whole` for all but GIFs beside a panel, `cutName` for words and (outside `rows.low`) emojis, and `gifStep` going back to 0 with a panel open.
- `dock.cjs`: `turns(name, kind, few, limit, all)`; the new cases stand after lane 100's in the block with names in capitals.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
