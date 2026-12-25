# Lane 48 notes: an emoji no longer cuts kept words short (branch cc/hs-lane48-emoji-kept-words-1225)

Cut from lane 43 at 8470889aa. Lanes 44 and 45 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- Kept words are words (or a GIF) that had to wait for room beside open panels, see `LANE_NOTES_LANE43.md`.
- If the same player sends an emoji while their kept words are on the screen, the emoji is shown at once. After it the words come back for their full 3.5 seconds. 2D and 3D.
- Cause: the 3.5 seconds of the words ran on while the emoji hid them, so they were removed unseen.
- The emoji and the words of one player are never on the screen together, so they cannot overlap. Each is placed by `layoutBubbles()` like any other bubble.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `keepWords()`: while something newer of the same player is shown, the timer of the kept words is stopped. It starts again when they are seen again |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | new part and two stricter rules, see below |

Version value: `20261225rb48` in all 13 places. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
New in `dock`:
- Where words waited, the same is run once more, and every player with kept words sends an emoji 1.5 seconds after the panels have closed. The emoji has to be shown. The words have to come back, be seen for at least 3 seconds without a break, and go away again.
- In every part with bubbles: no bubble on the hand or on a button.

| Check | Result |
|---|---|
| `dock` (whole list of 10) | passed |
| `overlaps` (whole list of 15) | passed |
| `take` (whole list of 20) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed |
| `reveal` (16 set-ups) | passed |
| `tags` | passed (208 cases) |

The new part on the lane 43 code, 568x320 with 6 opponents in 2D: all 3 words were removed unseen after the emoji ("seen for 0 ms"). Now all 3 come back. In the list of `dock`, words wait in three set-ups only: this one, and 320x568 with 4 opponents in 3D, with and without safe areas. The new part ran in all three.

Visual rules:
- Overlaps of bubbles, names, buttons and hand cards: none found by the checks above.
- Z-fighting: no card, character, chair or mesh was changed, so `chairs`, `hand` and `contact` were not run.

Not run: `menus`, `store`, `buttons`, `tv`, `game`, `seats`, `effects`. Not tested: a real phone, Safari, online matches, a kept GIF followed by an emoji (same code as words). Panels and bubbles in the checks are put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] How do an emoji and kept words share the screen? Options: both side by side, the emoji waits for the words, or the emoji goes first and the words come back. The last one: the emoji is shown at once, two bubbles of one player would need room that small screens do not have, and lane 43 already does this while words wait.
- [BOT-DECIDED] How long are the words shown after the emoji? Options: the rest of their time, or the full 3.5 seconds again. The full time: a short rest cannot be read, and it is the rule for every other wait.
- [BOT-DECIDED] Where is the new check? Options: a new file, or a part of `dock`. A part of `dock`: the panels and the measuring of words are there already.
- [BOT-DECIDED] Screenshots? Options: keep some, or none. None: the disk is nearly full, and `dock` covers it.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Words that were almost done when the emoji came are shown a second time in full.
- A player who sends one emoji after another holds their own words back until they stop.
- Other leftovers of lane 43 still hold: only the last words of each player are kept, words can come late, and the game's own bubbles drift about 10 px up.
- Two set-ups outside the list of `dock` had older faults in lane 43 (568x320 with 9 opponents in 2D, and with 6 in 3D). They were not run again here.

## Merging
- The change is one line in `keepWords()`, before the "not on the screen (yet)" line. It has to stay before it: a new emoji is not measured yet in its first frame.
- Take one new version value for all merged lanes, and keep `MODEL_V`.
