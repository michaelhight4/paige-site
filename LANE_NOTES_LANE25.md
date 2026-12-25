# Lane 25 notes: storm text and emote bubbles (branch cc/hs-lane25-storm-bubble-1225)

Cut from lane 22 at 3a3ef8dda. Lanes 17, 21 and 23 are not merged. Nothing was pushed, rebased or deployed, no other branch or worktree was changed. The game bundle and the models are unchanged.

## The three leftovers of lane 22
| Leftover | Cause | Now |
|---|---|---|
| 3D: a late emote lies under the storm text | Bubbles did not know where the texts are | The bubble goes to a free place beside the text and stays there. Same for win and knock-out texts, and in 2D |
| 2D: single failures with a reveal of 14 cards and bubbles | **The check measured too early.** Bubbles get their place in the next frame, and on a busy computer that took longer than the check waited. Measured before that frame, 390x844 and 640x360 give the same faults that lanes 22 and 20 reported; one frame later all is clean | `hand.cjs` waits for four frames |
| 3D at 844x390 with 9 opponents: a bubble on the draw pile | The piles did not count as taken. It was not a moment: the bubble lay there as long as it was open, and at 568x320 with 9 opponents three did | Bubbles keep off both piles |

Looking for the second one showed a real fault with the same look: when a reveal opened in 2D while a storm shook the table, bubbles that were already open kept their old places for about half a second, on names, on each other and under the reveal. Now the table stops shaking as soon as a reveal, picker or panel is open.

"Take +N" was not changed (lane 23).

## Where it is
`heapstorm/3d/heapstorm-3d-bridge.js`:
- `texts`, `underText`, `facts`: bubbles make way for texts. **These lines are lane 21's**, copied word for word: it had solved the same fault, and equal lines merge more easily. Its skip signs and model changes are not here.
- `pilesOf` and `onPiles`, used in `layoutBubbles`: the piles.
- `stopShake`, called in `layoutPopups`: the shake.

Version value: `20261225sb25` for the bridge (`index.html`). No other file of the game changed.

## Checks (headless Chromium)
`overlaps.cjs` is stricter: 18 cases per size instead of 10, and two more sizes (844x390 and 568x320 with 9 opponents).
- `late-win`, `late-ko`, `late-storm`: bubbles open after the text.
- `piles` (3D): no bubble on the piles, every frame for a second.
- `shake-reveal` (2D): a reveal of 14 cards opens in a storm with bubbles open, every frame for a second.
- The old exception (knock-out text on a bubble at 320 px width) is gone. There is a new one, see Leftovers.

On lane 22's bridge the new version fails in all 3 sizes tried (844x390 and 568x320 with 9 opponents, 1366x768).

| Check | Result |
|---|---|
| `overlaps` (11 sizes, both views) | passed, one noted exception |
| `effects` (5 sizes, both views) | passed |
| `hand` (14 sizes) | passed |
| `hand` with safe areas (the 9 phones) | passed |
| `dock` (9 set-ups) | 8 passed, 844x390 on repeating (3 of 3) ¹ |
| `take` (5 sizes, both views) | passed |
| `menus` (10 set-ups) | passed |
| `reveal` (13 set-ups, real matches) | passed |
| `tv` (7 of 10 set-ups) | passed ² |

¹ Once "bubbles overlap" in 3D (round end, reveal and nine bubbles). Lane 22's bridge also passed 3 of 3. Probable cause: see the first leftover.
² 844x390 with 10 players first failed because no real reveal came up in 45 seconds; with 100 seconds it passed. Not run: 3840x2160, 768x1024, 667x375.

Not run: `chairs`, `seats`, `contact`, `tags`, `store`, `buttons`, `game`. Nothing here touches characters, chairs, cards or 3D surfaces, so proportions and flicker are as in lane 22. Not tested: a real phone or TV, Safari, online matches.

## Decisions
- [BOT-DECIDED] A bubble opens where a text already stands: which one moves? Options: move the text again, let the bubble wait, or move the bubble. The bubble, as in lane 21: a text that jumps is hard to read. It waits only where there is no free place at all.
- [BOT-DECIDED] Lane 21 has this fix, but may not be merged here. Options: wait for lane 24, write another solution, or use the same lines. The same lines: two different solutions would have to be sorted out by hand later.
- [BOT-DECIDED] Bubbles on the piles? Options: leave it, hide the bubble, or treat the piles like a button. Like a button, but the first to give way: where no place is left at a readable size, a bubble may still cover them. That did not happen in any tested size.
- [BOT-DECIDED] A pop-up opens while the storm shakes the 2D table? Options: place the bubbles anew in every frame, once, or stop the shake. Stop it: placing them once was tried and still let a bubble slip under the reveal at 1366x768. Lightning, rain and text go on.
- [BOT-DECIDED] The single failures with 14 cards: change the game or the check? Options: place bubbles before they are drawn, a longer wait, or wait for frames. Wait for frames: a player sees the right place from the first or second frame on.
- [BOT-DECIDED] Where do the new cases go? Options: `overlaps.cjs`, `effects.cjs` or a new file. `overlaps.cjs`: it already has the texts and bubbles.
- [BOT-DECIDED] Knock-out text in 2D at 568x320 with 9 opponents, which has no free place? Options: leave the size out, fix it here, or print a note. A note: lane 22 has the same fault, and lanes 17 and 24 are changing these seats.

## Leftovers
- 3D, many players emote: when the words in an open bubble are replaced by longer ones, it can touch its neighbour for one or two frames (about 1/30 second). Lane 22 does the same (63 of 644 frames in a test that changes bubbles all the time, 62 of 725 here).
- 2D at 568x320 with 9 opponents: the knock-out text lies on names, buttons, the hand and a bubble. Lane 24's last commit (f146bd4a1) works on this text; not tried here.
- The other leftovers in the notes of lane 22 and before still hold.

## Merging
Trial merges, no branch changed, merged results not run.

**Lane 24** (f146bd4a1, still in progress): the bridge and `overlaps.cjs`.
- `facts`: lane 24's line, and keep `pilesOf` below it.
- `crowd = ...`: lane 24's line plus `|| onPiles(a.at)` after `underText(a.at)`.
- `if (at.left < 0 ...` and `const obs = ...`: this lane's lines (`free` is set in the next statement, with the piles).
- Knock-out text (`const steps`): lane 24's lines.
- `layoutPopups`: `{ stopShake(g); openSeats(g); }`.
- `overlaps.cjs`: keep both sets of cases, lane 24's `late` and `look(what, late)`, and set the number of cases to the new total (20 per size: these 18 and `skip` in both views).
- Remove the exception for 568x320 if lane 24's knock-out text fits there.

**Lane 23** (065c7bb25): only version values conflict. **But it replaces `pileBox()` by `pileBoxes()`, so `pilesOf` would silently do nothing.** Build the box there from `deck` and `discard` of `pileBoxes()`. The `piles` case in `overlaps.cjs` calls `pileBox()` too and stops with an error until it is changed.

Take one new version value, and run `overlaps`, `take`, `dock`, `hand` and `effects` again.

Screenshots: `qa_shots_lane25/`. "BEFORE" is lane 22's bridge. Cards differ because every match is dealt anew.
