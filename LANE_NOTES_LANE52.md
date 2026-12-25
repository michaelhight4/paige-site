# Lane 52 notes: all scores and the whole swap list in 3D with 7 and 8 opponents (branch cc/hs-lane52-seven-eight-scores-1225)

Cut from lane 50 at b3e8233f4. Closes its leftover "568x320 with 7 or 8 opponents: the scores and the swap list still scroll, some name tags can lie under a panel". Lanes 49 and 51 are not merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 3D at 568x320 with 7 and 8 opponents, with and without safe areas: all eight or nine scores and the whole swap list are in view without scrolling. This holds alone, with a reveal of 3, 14 and 25 cards, after it, and with long names.
- No name tag lies under a panel there. Before, up to 6 did.
- Where the closed-up name tags left too little room, they now stand in one row of short tags: the name alone, without the card count.
- Price: with a reveal, a round end and an emote from everybody at once, some or all bubbles wait (see Leftovers).
- The 6-opponent layout of lane 50 is unchanged and passes its checks; short tags are not used there.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | New `tagShort`: places for one row of short tags. `pairUp` uses it as the last step before a panel would scroll, in 3D, up to 350 px height. `dockTags`, `undockTags`, `checkTags` know the short tags. The swap list may take shape `t` without a reveal too, below short tags only. `layoutBubbles`: no emoji on a short tag, it would hide the name; on other closed-up tags the emoji is 0.2 px larger (it was 16.9 px, the check asks for 17) |
| `heapstorm/3d/heapstorm-3d.css` | the short tags (`data-hs-mini=n`); shape `3c` with eight scores and more: three rows of scores, the buttons in a row below |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/dock.cjs` | four new set-ups and stricter checks, see below |

Cause: long names took three rows of tags (67 px). That left about 83 px for a panel that needs about 120. One row of short tags takes 25 px.

Version value: `20261225ls52` in all 13 places that had `ls50`. `MODEL_V` is unchanged.

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `dock` (15 set-ups) | passed |
| `overlaps` (12 set-ups, and 568x320 with 7 and 8, 320x568 with 9) | passed, but not in every run, see below |
| `hand` (568x320 with and without safe areas, 844x390 with safe areas) | passed |

New in `dock`:
- 568x320 with 7 and 8 opponents, with and without safe areas. Before the change these four gave 36, 45, 71 and 71 failures.
- All set-ups at 568x320 with 6 to 8 opponents: the swap choice with the usual names (alone, with a reveal of 3, 14 and 25 cards, and after it), and with long names alone and with bubbles.
- Closed-up tags: on no other tag, the hand or a button, and on the screen. Short tags: only beside a list with the whole name, print of 9 px or more, first word whole.

`overlaps`, unsteady: in the last full run two set-ups failed once: 568x320 with 5 (a 3D bubble on a character) and 320x568 with 9 (the 2D storm text on two bubbles). Both had passed earlier. Run again 6 times each, with this lane and with lane 50 side by side: all 24 passed. With 36 pages at once, both versions had failures, mostly time-outs; texts or bubbles on each other were seen only with this lane there. No panel is open in the 3D case, and this lane changes nothing in the 2D view, so a busy PC is the likely cause, not proven.

Extra, with a script that is not kept: a count and a storm sign that change while short tags are open: nothing moves. After closing, the tags go back to their usual form.

Not run: `reveal` (real matches) and the other checks. No model, chair, card mesh or camera was changed. Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round. Two set-ups were looked at in screenshots, not kept.

## Decisions
- [BOT-DECIDED] Where does the room come from? Options: scroll, fewer facts in the scores, hide the tags, or one row of short tags. Short tags: scores stay whole, and one still sees who sits where.
- [BOT-DECIDED] What do short tags leave out? Options: the card count, or most of the name. The count and the robot sign: the swap list shows the count, and at the round end it no longer matters.
- [BOT-DECIDED] How do long names fit a short tag? Options: cut them on one line, or two lines of 9 px. One line of 11 or 10 px where all names fit, else two lines of 9 px; what is still too long ends in "...". The list below always has the whole name.
- [BOT-DECIDED] When are short tags used? Options: always on low phones, or only as the last step. Only when the panel would scroll otherwise: other layouts stay as they were.
- [BOT-DECIDED] Shape for eight and nine scores? Options: four columns, or `3c` with the buttons in a row of their own. `3c`: the points do not fit a quarter of the width.
- [BOT-DECIDED] An emoji on its own short tag when there is no other room? Options: over the name, or wait. It waits: no bubble may lie on a name.
- [BOT-DECIDED] Set-ups without safe areas too? The leftover names only those with safe areas, but the others also scrolled. Both are fixed.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 568x320, a bubble on every opponent at once: with a reveal and the round end, up to 5 of 7 and all 8 of 8 wait (with safe areas; without them 1 and 2). At the round end alone 1 or 2 wait, in the swap choice with long names 3 of 8. A bubble that finds no room in time is not seen.
- 568x320 with 9 opponents: with safe areas the swap list still scrolls, tags can lie under it, and the scores scroll when you win. Without a win all ten scores are in view, but the tenth stands below the winner's line, where the win text can lie on it. Not part of this task.
- Very long words in names (over about 12 letters) with 8 opponents can still break inside a word on a short tag. Not tested.
- Reveals of 25 cards have numbers of 9.0 px, as in lane 50.
- The other leftovers of lanes 42, 47 and 50 were not worked on.

## Merging
- Goes on top of lane 50. In `pairUp`, the short tags come after `underPanel` and before the last `solve([])`.
- Take one new version value for all, then run `dock` and `overlaps` again.
