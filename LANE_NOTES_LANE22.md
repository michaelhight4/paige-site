# Lane 22 notes: lane 16 merged into lane 20 (branch cc/hs-lane22-lane16-merge-1224)

Cut from lane 20 at 8087fff9c, merged with cc/hs-lane16-sleeves-hand-1224 at d54a4b75f (merge commit 1b55f1479). Lanes 17 and 21 are not in here. Nothing was pushed, rebased or deployed, no other branch or worktree was changed.

## In short
- **`dock.cjs` passes in all 9 set-ups.** The two that failed in lanes 18 to 20 (568x320 and 844x390 with safe areas) are fixed.
- The large "Take +N" button of lane 20 is kept, and `take.cjs` passes in all 5 sizes, both views.
- `overlaps` and `hand` each had failures in their full runs. All passed on repeating. One of them is a real, older fault that this merge did not cause (see Leftovers).

## Merge
No conflicts. Most of lane 16 was already here through lane 18; new are:

| File | What came in |
|---|---|
| `heapstorm/3d/heapstorm-3d.js` | `setPanelOpen`: smaller hand cards while a round-end or swap panel is open on a table under 400 px high |
| `heapstorm/3d/heapstorm-3d-bridge.js` | One line in `layoutPopups` that tells the view about the open panel |
| `tools/meshy_rig/qa/dock.cjs` | Also checks that the hand is whole while panels are open |
| `LANE_NOTES_LANE16.md`, `qa_shots_lane16/` | Notes and screenshots |

Version value: `20261224mg22` for the bridge (`index.html`) and heapstorm-3d.js (import in the bridge). The other files did not change and keep `mg20`. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
| Check | Full run | Repeated |
|---|---|---|
| `dock` (9 set-ups) | passed | |
| `take` (5 sizes, both views) | passed | |
| `menus` (10 set-ups) | passed | |
| `overlaps` (9 sizes, both views) | 8 passed, 568x320 failed ¹ | 568x320: 6 of 6 passed |
| `hand` (14 sizes) | 13 passed, 390x844 failed ² | 390x844: 2 of 2 passed |
| `hand` with safe areas (14 sizes, 9 of them phones) | 12 passed, 412x915 and 932x430 did not start ³ | both passed |

¹ 3D: the storm text lay on a bubble "TOO EASY". The check does not use that text, so it was a bot's own emote. Shown on purpose 350 ms after the storm text, such a bubble gives the same fault on lane 20's code (6 of 6 tries) and here (5 of 6). Known exception as before: 2D at 320x568, a knock-out text may lie on a bubble.
² 2D, reveal of 14 cards: bubbles on each other and on a name. Lane 20 saw a similar single case. Lane 20's code also passed 2 of 2 repeats, so the cause is not shown; this merge does not touch the 2D view.
³ The start menu timed out before any case ran. Other lanes were testing and the processor was at 70 to 100 %.

Visual rules:
- Overlaps: covered by the checks above, apart from the leftovers below.
- Forced draw: large and near the middle, see `02_forced_draw.jpg`.
- Flicker: `hand.cjs` finds no two cards of your hand in one plane at normal size. The smaller hand beside an open panel was only looked at in still pictures.
- Characters and chairs: nothing changed here. `chairs` was not run again; it passed in lane 20.

Not run: `chairs`, `effects`, `store`, `buttons`, `tv`, `tags`, `reveal`, `game`, `contact`, `seats`. Not tested: a real phone or TV, Safari, online matches.

## Decisions
- [BOT-DECIDED] Which files get the new version value? Options: every file with a version value, or only the two this merge changed. Only the two: the others are the same as in lane 20 and need no new download.
- [BOT-DECIDED] The storm text on a late bubble: fix it here or note it? Options: move the text again when a bubble appears, keep new bubbles off the text, or leave it. Left: it is older than this merge, and lanes 17 and 21 are still working on the same view.
- [BOT-DECIDED] The single failures in `hand` and `overlaps`? Options: run everything again, or repeat only the sizes that failed, with lane 20's code beside it for the two layout faults. Only those sizes: the other sizes had passed on the same code.
- [BOT-DECIDED] How many checks at once? Options: all five, or two rows side by side. Two rows: each check already opens three pages, and lanes 16 and 20 had false failures on a busy computer.

## Leftovers
- 3D: an emote that comes after the storm text can lie under it until the text is gone (seen at 568x320). The text is placed once, in `text` inside `layoutEffects` in the bridge, and moves again only for prompts.
- 2D: the single case with a reveal of 14 cards and bubbles (² above).
- 3D at 844x390 with 9 opponents who all emote: a bubble can cover part of the draw pile for a moment.
- 3D on low screens: "Take +N" covers the character across the table, as in lane 20.
- The other leftovers in the notes of lanes 16, 18, 19 and 20 still hold, except the two `dock.cjs` failures.

## Merging
Lanes 17 and 21 were not tried against this branch. Take one new version value for the files they change, and run `dock`, `overlaps`, `take`, `hand` and `menus` again. Lane 20's notes list the conflict to expect with lane 17.

Screenshots: `qa_shots_lane22/`.
