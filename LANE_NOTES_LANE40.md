# Lane 40 notes: lanes 37 and 39 merged into the lane 38 line (branch cc/hs-lane40-lane37-39-merge-1225)

Cut from lane 38 at 8f6ca45ee, merged with cc/hs-lane37-win-text-score-1225 at 2bbfd8b7d (brings lane 35 too) and cc/hs-lane39-bubble-character-1225 at a0a913d49. Lanes 16 to 39 are now in one branch, apart from lane 15. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- All three are in: lane 37's scores and win text, lane 39's room for swaying characters, lane 38's "Take +10" with safe areas and its name tags.
- The merge itself caused two faults with bubbles. Both are fixed, see "Fixed after the merge".
- An older fault is fixed as well: in 2D, bubbles that wait for room were not hidden.
- `overlaps`, `dock` and `open_seats` pass on the final code. In `take` two of 27 set-ups failed in the last run of the list, on a busy PC, and passed when repeated, see "Checks".

## Commits
| Commit | What |
|---|---|
| dd50188b5 | Merge of lane 37. **Broken: it was committed with conflict marks in four files.** Do not stop at it, for example in a `git bisect` |
| the next one | Takes the marks out. It was not amended, because no commit may be thrown away |
| then | Merge of lane 39, the bubble fixes, and these notes with the last fix |

## Conflicts
| File | Conflict | Result |
|---|---|---|
| `heapstorm/index.html`, `heapstorm-3d-bridge.js` | version values | one new value, `20261225mg40`, in all 13 places. `MODEL_V` stays `20261224t2` |
| `heapstorm-3d-bridge.js`, `layoutBubbles`: what gives way | lane 38: 5 px below the characters, characters, piles, nothing; lane 39: 5 px on all sides, 3 px on all sides, characters, nothing | room of 5 px, 3 px, characters, piles, nothing. The piles count in every step but the last |
| the same: a new look when a character sways into a bubble | lane 33: `hsOnCrew`, also for your own bubble; lane 39: `hsCrew`, at most twice a second, not for your own | `hsCrew`, for every bubble. `hsOnCrew` is gone |
| the same: the key, and the comments | whole boxes of the neighbours (lane 33) against corners | whole boxes; both comments |
| `qa/overlaps.cjs` | list of set-ups and of cases, lane 37's stricter tests | both lists: 16 set-ups, 26 cases each (22 before). The exception for the last score row is gone |
| `qa/take.cjs` | list of set-ups, 2 or 4 px | both lists: 26 set-ups, and 2 px |
| `tools/meshy_rig/README.md` | the long line with the list of checks | both sides' words |

Without a conflict: lane 37's panel shape `rc`, `pairUp`, `placeSkips`, the css; lane 38's `layoutTake`, `heapstorm-3d.js`.

## Fixed after the merge
| Fault | Where seen | Cause | Fix |
|---|---|---|---|
| Your own bubble on a character | 568x320 with 9 opponents, `overlaps` `replace`: 8 of 10 runs, lane 38: 3 of 9 | It is placed last and had no compact shape. With lane 39's larger room nothing was left for "TOO EASY" | It may take the compact shape, only where the usual one finds no place. It also keeps off your hand, and its words do not break (`white-space:nowrap`), else it was measured too high. 15 of 15 runs passed |
| Words of 9.6 px in a bubble | `dock`, 844x390 with 9 | Lane 39's compact bubble at 80%; `dock` wants 10.5 px | Words not under 90% (10.8 px), emojis still down to 80% |
| 2D: words half under the round-end panel and on names | 568x320 with 6 and 9; lanes 37 and 38 have it too | A bubble that waits for room (`data-hs-wait`) was only hidden in 3D, and the checks left such bubbles out | Hidden in both views. `overlaps` and `take` now test every bubble that can be seen |

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `overlaps` (its 16 set-ups and 320x568 with 9, both views, 26 cases each) | passed. Known notes: some late bubbles wait for the win text at 568x320 with 6 and 9, and at 320x568 with 9 |
| `dock` (9 set-ups) | passed. Known notes: the picker scrolls on the smallest phones while a reveal is open |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed. The matches with 5, 6 and 7 opponents did not start in time at first (too many checks at once), and passed when repeated |
| `take` (its 26 set-ups and 568x320 with 9) | 25 of 27. 390x844 did not start in time, then 3 of 3. 568x320 with 6 and +16: "Take moves" once, then 12 of 12 |
| `take`, 568x320 with 6 and +16, on lane 38's code with the new 2 px | 4 of 12 fail with a bubble on a character. Here 0 of 13 |
| `take`, lane 39's set-up (320x568, 9 opponents, 2 cards) | 9 of 9 |
| `chairs`, `hand` (14 sizes), `tags` (208 cases), `buttons`, `effects` | passed, before the last fix (hidden bubbles in 2D); not run again |

Seen now and then in earlier runs. They are not new, and not fixed:
| Fault | Here | Older code |
|---|---|---|
| `take`, 320x568 with 2 opponents: "YOUR TURN on the stack sign", for more than 0.1 s | 3 of 45 | lane 30 has it too (notes of lane 32); lane 38: 0 of 12 |
| `dock`, 430x932 and 844x390 with 9: "layout does not come to rest" after the phone is turned | 2 of 6 in a short version, 2 of 4 whole lists | lane 38: 2 of 6 in the short version |
| `overlaps`, 568x320 with 8, 2D: storm text on bubbles | 1 of 14 | lane 37: 1 of 12 |

Visual rules:
- Characters and chairs: the same proportions for all (`chairs`).
- Flicker: `hand` finds no two cards of your own hand in one plane at the usual card size. Not measured: the smaller cards of a forced draw, other cards and meshes.
- Overlaps: the checks above, and 39 pictures on three contact sheets were looked at.
- Forced draw: "Take +N" is large and bold in 3D, on low wide screens left of the middle, on the draw pile. In 2D the button is bold but small, the large sign there is "+10!".

Not run: `reveal`, `menus`, `store`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone or TV, Safari, online matches. The round end, texts and most bubbles in the checks are put in by the test.

## Decisions
- [BOT-DECIDED] What gives way for a bubble? Options: lane 38's steps, lane 39's, or both. Both: more room first, and the piles stay free until the last step.
- [BOT-DECIDED] `hsOnCrew` or `hsCrew`? Options: one of them, or both. `hsCrew`, as lane 39's notes ask: a bubble that had to stay on a character looks again later. It counts for your own bubble too, as lane 33 decided.
- [BOT-DECIDED] No place left for your own bubble? Options: place it first, less room for the characters to sway, or the compact shape. The compact shape: the others have it already, and lane 39's room stays.
- [BOT-DECIDED] Words at 80% against the 10.5 px of `dock`? Options: a looser check, or words not under 90%. Not under 90%: they have to be readable.
- [BOT-DECIDED] Waiting bubbles in 2D? Options: leave them for another lane, or hide them. Hidden: that is what waiting means, it is one line of css, and the visual rule asks for no overlaps.
- [BOT-DECIDED] Which list of set-ups for `overlaps` and `take`? Options: one side's, or both. Both, without doubles.
- [BOT-DECIDED] Conflict marks in the first merge commit? Options: amend it, or a commit after it. A commit after it: the task rules out throwing commits away.
- [BOT-DECIDED] The three rare faults? Options: fix them here, or note them. Noted: older code has them, and the causes are not clear.
- [BOT-DECIDED] Which version value? Options: one of the three, or a new one. New, `20261225mg40`.
- [BOT-DECIDED] More checks than asked for? Options: only the four, or also `chairs`, `hand`, `tags`, `buttons`, `effects`. Also those, for the visual rules.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The three rare faults above. "Take moves" was seen once: `layoutTake` lets the button move once when a character loads late and stands under it. That fits a busy PC, but was not proved.
- 568x320 with 7 to 9 opponents, round end: the scores scroll (lane 37).
- 568x320 with 6, 2D, a round end with a reveal and bubbles at once: lane 37's leftovers were not looked at again. The waiting ones are hidden now.
- In 2D a waiting bubble may never be seen, if its 3.5 seconds end before there is room.
- With 1 or 2 cards the smaller cards are really small while "Take +N" is there (lane 34). The "+10!" sign covers part of the piles in 2D.
- The other leftovers of lanes 30 to 39 still hold.

## Merging
- Lanes 41 (from lane 37) and 42 (from lane 39) were started while this one ran. Expect conflicts in the version values and perhaps in `layoutBubbles`.
- `overlaps.cjs` counts 26 cases per set-up. A lane that adds cases has to change that number.
- Take one new version value for all, keep `MODEL_V`, and run `take`, `open_seats`, `overlaps` and `dock`.
- Times in parts: `overlaps` 3 minutes in 6 parts; `dock` in 4, `take` in 3 and `open_seats` in 3 parts, all at once, 3 minutes. That was at times too much for the PC: better not all at once.

Screenshots: `qa_shots_lane40/` (bots and cards are random, so they differ).
