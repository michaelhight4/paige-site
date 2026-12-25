# Lane 81 notes: lanes 77, 78 and 79 merged into the lane 76 line (branch cc/hs-lane81-lane79-78-merge-1225)

Cut from lane 76 at ca689b2de. Merged: lane 78 at d04bd8869, then lane 79 at 041dfc726 (lane 77 at 59f35b9d2 is below it). Lane 80 is not in. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
- Lane 77: 2D, 568x320, 7 to 9 opponents: the swap choice shows all cards of an open reveal.
- Lane 78: 3D, the two low rows of emote bubbles: long names above words are whole.
- Lane 79: 2D, 568x320, 9 opponents, safe areas: a reveal of 14 or 25 cards shows all of them, and the picker lies on no seat after a reveal closed.
- One older fault is fixed too: two bubbles in turns could overlap by about 0.8 px in 3D (see below).
- Version value `20261225mg81` in all 13 places. `MODEL_V` stays `20261224t2`.
- The 4 px in `rest` (`layoutBubbles`) and `cards` in the bubble check of `dock.cjs` are kept.

## Where the lanes met
| Where | Solved |
|---|---|
| `pairUp`, `solve` | lane 76 allows the swap list's shape `t` when asked for, lane 77 leaves out its new shape `low`: both rules are in |
| `pairSizes`, shapes | lane 77's title shape `low`, with the comments of both |
| `heapstorm-3d.css` | lane 78's rules for a name on two lines stand after the rules for the emoji in a GIF |
| `dock.cjs` | set-ups of all lanes: 34. "Heading only" is a fault everywhere, and at 320 px width no name on a bubble may be cut |

The changed lines of lane 79 were compared with the merge: only the lines above and the version differ. Lane 78's other changes merged without conflict.

## The overlap
`dock`, 568x320 with 6 opponents, round end in 3D, failed once: an emoji lay on the words below it. With lane 76's code the same step failed in 1 of 144 tries, so it is older. There the two boxes met with no space between them (25 and 21 px in a gap of 46), and both were drawn a fraction of a pixel off.
A new place always keeps about 2 px. Only the rule that a bubble in turns keeps its place (`stays` in `layoutBubbles`) accepted boxes that meet. Now it asks for 1 px.
This cause was found by reading the code. The fault is too rare to show the difference in a test: 0 of 120 tries with the change, and 0 of 120 without it in the same run.

## Checks (headless Chromium, final code, up to 8 processes side by side on a busy PC)
| Check | Result |
|---|---|
| `dock` (34 set-ups) | 28 passed at once, 6 failed once each, no overlaps. Those 6 were run three times more: 16 of 18 passed, each set-up at least twice |
| `overlaps` (16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed |
| `take` (26 set-ups, both views) | passed |
| `tv` (8 of 10 sizes, not 1920x1080 and 3840x2160) | passed |
| `hand` (320x568 and 568x320, no safe areas) | passed |

The six failures of `dock`:
| Set-up | Fault | In three more runs |
|---|---|---|
| 568x320, 8 opponents, 2D round end | a kept GIF was seen for 2.5 instead of 3 seconds after the change to 3D | once more (2.8 s); without the 1 px change once too (just under 3 s) |
| 568x320, 9 opponents, 2D round end | the same, 2.6 s | once more (2.7 s); without the change not in three runs. Lane 76 saw it too |
| 844x390 with 9, 430x932 with 9 | 3D, phone turned: layout does not come to rest | not again |
| 320x568 with 4 | an emoji after the change to 3D was not shown | not again |
| 568x320 with 7, 2D round end | seats did not go back after the round end | not again |

- Before the 1 px change the same 34 set-ups ran once: 33 passed, the overlap was the only fault.
- In `dock` the last bubble in turns opened after 4.8 seconds at most (limit 6).
- The full load of the PC is the likely cause of the six. That is a guess.
- Not run: `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. The panels and most bubbles are put in by the test. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] Which lane first? Options: 78 or 79. 78: it changes the 3D bubbles only and is small.
- [BOT-DECIDED] The rare overlap is older than this merge: leave it in the notes, or fix it? Options: both. Fixed: nothing may overlap, and it is one number.
- [BOT-DECIDED] How? Options: a larger tolerance in `dock`, whole pixels for every bubble, or 1 px between bubbles that keep their place. The last one: the check stays strict and no other bubble moves.
- [BOT-DECIDED] The kept GIF that is seen too briefly after the change to 3D? Options: change the limit in `dock`, search for the cause here, or note it. Noted: it also happens without this lane's change, and is no overlap.
- [BOT-DECIDED] Which version value? Options: one of the three, or a new one. New: `20261225mg81`.
- [BOT-DECIDED] Which checks? Options: the five that the task names, or `hand` too. Also `hand` at the two small sizes, as in lane 76.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The kept GIF after the change from 2D to 3D (568x320, 8 and 9 opponents), see above.
- 3D, 568x320: "Captain Longname Thunder" above words can still be cut with 8 opponents, and names of more than three lines beside GIFs with 6. See lane 78.
- 2D, 568x320, 9 opponents with safe areas: the seats close up for a reveal of 14 or 25 cards, but not for one of 3. See lane 79.
- 320x568 with 9 opponents and a reveal alone: only one GIF is in view at a time. See lane 69.
- Lane 80 (cc/hs-lane80-low-narrow-name-1225) is still to be merged.
- The other leftovers of lanes 76 to 79 still hold.

## Merging
- Lanes that go on from 76 to 79 can be merged on top. Keep the 4 px in `rest`, the 1 px in `stays` (both `layoutBubbles`) and `cards` in the bubble check of `dock.cjs`.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
