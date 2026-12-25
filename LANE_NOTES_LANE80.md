# Lane 80 notes: whole names above words in low, narrow places (branch cc/hs-lane80-low-narrow-name-1225)

Cut from lane 78 at d04bd8869. Closes the first leftover in its notes. No other lane is merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
In 3D at 568x320, "Captain Longname Thunder" above words is now whole, no longer "Captain Longname...". There were two causes:

1. Swap choice or round end with a reveal: the free place was 101 to 145 px wide but only about 21 px high, too low for a name on two lines. The name now stands on one line in a narrower letter, still 9 px high. It uses 88%, 76% or 66% of the usual width, the widest that fits (bubble 109, 95 or about 83 px wide). This is the last way before a cut; the lane 78 ways come first.
2. A reveal alone: the whole-name forms of lanes 75 and 78 were only used in the two low rows, so the name was cut even with enough room. Compact bubbles with words now use them here too.

An older fault turned up on the way and is fixed too, at all sizes: when a player's emote was replaced by another one, the bubble could change its size but keep its corner. The bubble beside it did not notice and the two overlapped for up to 46 frames (lane 78 does this as well). `layoutBubbles` now compares all four sides.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `nameLabels`: new `slim`, the narrower letter. `layoutBubbles`: new `whole`, which says where names have to be whole (the two rows, and words on a screen up to 350 px high beside any panel). The key of a bubble's place holds all four sides of the others. `showName` sets `--hsw-x`, the letter width |
| `heapstorm/3d/heapstorm-3d.css` | `data-hs-who-at=slim`: draws the narrow letter; less space at the sides and a smaller corner, so the name does not touch the edge |
| `heapstorm/index.html` | version value `20261225ls80`, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | 568x320 with 6 to 8 opponents: new cases with long names and words on every bubble (swap choice, round end, reveal alone). Names on words may not be cut there; a narrow letter has at least 65% of its width. The last bubble may open after 7.5 s in these new cases, all others keep 6 s |

`MODEL_V` is unchanged. GIF sizes, scores, name tags, reveal, buttons and hand are not touched.

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `dock`, final code (all 15 set-ups, run in parts) | passed. Last bubble after 4.8 s at most in the older cases at larger sizes, 6.6 s in the new cases (round end, 8 players, all with words) |
| `overlaps`, final code (12 set-ups, and 568x320 with 7 and 8, 320x568 with 9) | passed |
| the new `dock` cases on the lane 78 code | fail: "Captain Longname..." with a reveal alone in every run, with the round end in some |
| bots emoting every 1.1 to 1.6 s (script not kept), reveal alone, 7 and 8 opponents | before the fix overlaps of 15 to 46 frames, in lane 78 too; now 3 frames at most per run |

Earlier runs, before the final code, had two lost WebGL contexts and one timeout with six pages open on a busy PC. They did not come back with five.

Pictures at 568x320 with and without safe areas (round end, 8 opponents) and one of the three letter widths were looked at and deleted.

Not run: `hand` (the hand is not changed). Not tested: a real phone, Safari, online matches. Panels and most emotes are put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] How to show the name in a place 21 px high? Options: cut it (lane 78), print under 9 px, words on two lines, or a narrower letter. The narrower letter: the print stays 9 px high and the words stay as they are.
- [BOT-DECIDED] How narrow? Options: one width, or steps. Steps of 88%, 76% and 66%, the widest that fits. 66% was added after one cut with 7 opponents in a still narrower place.
- [BOT-DECIDED] How to make the letter narrow? Options: a condensed font, less letter spacing, or draw it narrower (css `scaleX`). Draw it narrower: phones do not all have a condensed font, and spacing alone does not save enough.
- [BOT-DECIDED] The cut names beside a reveal alone: fix them too? Options: leave them, or use the whole-name forms there. Use them: it is the same fault at the same size.
- [BOT-DECIDED] On which bubbles there? Options: all, or compact ones only. Compact only: a large bubble with two lines of name took the turn of another player (last bubble after up to 6.8 s instead of 4.2 s).
- [BOT-DECIDED] On which screens? Options: all, or up to 350 px high. Up to 350 px: the fault was reported there, larger screens stay as they were.
- [BOT-DECIDED] The older overlap after a replaced emote: fix it here? Options: leave it as a leftover, or fix it. Fix it: bubbles may not overlap, and it is one line.
- [BOT-DECIDED] The new cases with words on all 8 bubbles sometimes need more than 6 s. Options: shorter turns, 6 s and a check that fails now and then, or a limit of their own. 7.5 s for these cases only: lane 78 needs as long (6.3 s against 6.6 s), and shorter turns would be harder to read.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- A place narrower than about 83 px and too low for two lines would still cut this name. Not seen on the final code.
- Round end with a reveal, 8 opponents who all send words at once: the last bubble opens after up to 6.6 s, about as in lane 78.
- A replaced emote can touch another bubble for a frame or a few before it is laid out, as in lane 78.
- Names much longer than "Captain Longname Thunder" can still be cut above words.
- Names that need more than three lines are still cut beside GIFs at 568x320 with 6 opponents, as in lane 75.
- 320x568 with 9 opponents and a reveal alone: only one GIF is in view at a time, as in lane 69.
- A GIF at full size for one to three frames after loading, as in lane 69.
- `hand` in 2D now and then reports "reveal has to scroll", as in lane 75.

## Merging
- Goes on top of lane 78. The game change is in `nameLabels`, `showName`, `tryAt` in `layoutBubbles`, and two css rules.
- Take one new version value for all, then run `dock` and `overlaps` again.
