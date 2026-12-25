# Lane 51 notes: words and emojis of the same player (branch cc/hs-lane51-emoji-repeat-words-1225)

Cut from lane 48 at 2fb6dc7a7. Lanes 46 and 47 are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
Kept words are words (or a GIF) that had to wait for room beside open panels, see `LANE_NOTES_LANE43.md`. In 2D and 3D:
- An emoji interrupts kept words: it is shown at once, and the words come back only for the time they had left. With less than 1 second left they count as read and do not come back.
- One emoji after another: 3.8 seconds after the first one, the words join the newest emoji in one bubble ("💀 PAYBACK") for the time they had left. Newer emojis take the place of the one in that bubble. Then the emojis go on alone.
- An emoji is never held back. It is one bubble per player at any time, placed by `layoutBubbles()`, so the two cannot overlap.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `keepWords()`: time left (`hsLeft`), and the shared bubble (`data-hs-with`). The three times are constants above it: `WORDS_MS`, `REST_MS`, `JOIN_MS`. `readState()` gives the shared bubble to the table view. `addEmote()`: an emote of the table view ends after 3.5 seconds; before, words behind it could come up to 0.7 seconds late |
| `heapstorm/3d/heapstorm-3d.css` | which bubble of a player is shown |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | new parts, see below |

Version value: `20261225rb51` in all 13 places. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
New in `dock`, wherever words waited. An emoji may never be out of view for more than 0.15 seconds, and the usual rules for bubbles hold (not on a name, button, panel, the hand or another bubble).
- Emoji after 1.2 seconds of words: they come back, 3 to 4.3 seconds in all.
- Emoji after 2.8 seconds: they do not come back.
- Five emojis, one every 2 seconds: the words come before the emojis stop.

| Check | Result |
|---|---|
| `dock` (whole list of 10) | passed |
| `overlaps` (whole list of 15) | passed |
| `take` (whole list of 20) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed |
| `reveal` (16 set-ups) | passed |
| `tags` | passed (208 cases) |

Words wait in three set-ups of `dock` only, and the new parts ran in all three: 568x320 with 6 opponents in 2D, and 320x568 with 4 in 3D, with and without safe areas. Measured there: 3.5 seconds in all after one emoji and with many, 2.8 seconds with a late one. The new parts on the lane 48 code (320x568 in 3D) fail as they should: words seen for 4.6 to 6.3 seconds, and held back by the emojis.

Tried once with a script that is not kept, 2D and 3D: newer words while words and emoji share a bubble (they replace it), and panels that open again after it. A GIF followed by emojis: 2D only. In 3D the GIF did not have to wait, so that case was not seen.

Z-fighting: no card, character, chair or mesh was changed, so `chairs`, `hand` and `contact` were not run. Not run either: `menus`, `store`, `buttons`, `tv`, `game`, `seats`, `effects`. Not tested: a real phone, Safari, online matches. Panels and bubbles in the checks are put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] One emoji after another? Options: words and emojis take turns, two bubbles side by side, or one bubble with both. One bubble: in turns some emojis would never be seen, and two bubbles need room that small screens do not have.
- [BOT-DECIDED] When do the words join? Options: with the first emoji, after a short cap, or when the emojis stop. After 3.8 seconds: a little longer than one emoji lasts, so a single emoji always stands alone.
- [BOT-DECIDED] When are words read? Options: only after the full 3.5 seconds, or a little before. With less than 1 second left: a shorter rest would only flash up.
- [BOT-DECIDED] Words that have to wait for room again? Options: the time left, or the full time. The full time, as in lane 43: only emojis were asked for here.
- [BOT-DECIDED] No room for the shared bubble (a panel opens, a win text)? Options: hide both, or the emoji alone. The emoji alone; the words wait and start again.
- [BOT-DECIDED] A kept GIF and many emojis? Options: a shared bubble too, or wait until the emojis stop. It waits: picture and emoji together are too large for small screens.
- [BOT-DECIDED] Bots in `dock` send emotes at random, which can replace the measured words. Options: run again, or keep them quiet. Quiet, in the 3D words part only.
- [BOT-DECIDED] Screenshots? Options: keep some, or none. None: the disk is nearly full, and `dock` covers it.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- A kept GIF is still held back by one emoji after another until they stop. It then comes for the time it had left.
- In 2D the bubble can be hidden for one frame when the words join the emoji.
- Other leftovers of lanes 43 and 48 still hold: only the last words of each player are kept, words can come late, the game's own bubbles drift about 10 px up, and two set-ups outside the list of `dock` had older faults (568x320 with 9 opponents in 2D, and with 6 in 3D; not run again here).

## Merging
- Lanes 46 and 47 may touch the same files. `keepWords()` was largely rewritten: take it whole, together with the lines of `readState()` and the CSS rule with `data-hs-with`.
- `keepWords(room, !panels.length)` has to stay right after `layoutBubbles()` in `layoutAside()`.
- Take one new version value for all merged lanes, and keep `MODEL_V`.
