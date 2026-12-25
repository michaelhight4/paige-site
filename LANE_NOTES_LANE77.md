# Lane 77 notes: 8 and 9 opponents during a round, and the cards of a reveal in the swap choice (branch cc/hs-lane77-eight-nine-round-names-1225)

Cut from lane 74 at d1bf6dba9. Closes the first two leftovers of lane 74. No other lane was merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 8 and 9 opponents, 2D at 568x320, during a round: names of 16 to 24 letters already were whole and 10 px or more beside a reveal, in the swap choice and beside the picker, with and without safe areas. Nothing had to be changed for that; `dock` now checks it. The one exception of lane 74 still counts (24 times "M" or "W" on a one-line card).
- 7, 8 and 9 opponents, same screen: the swap choice with an open reveal showed only the heading of the reveal. Now all cards are in view, up to the 25 that were checked.

| Swap choice and reveal, 568x320, 7 to 9 opponents | Before | Now |
|---|---|---|
| 3 cards | heading only | real cards, 28 px wide |
| 14 cards | heading only | tiles, number about 12 px or more |
| 25 cards | heading only | tiles, number 9 px or more |

The Pick cards keep their 44 px height, and nothing moves when the reveal closes. With 3 to 6 opponents the layout is as before.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | new `besideTitle`: the title of the swap choice, and the reveal in one low row (`fitLow`, it existed already) beside or under it. Used by `pairUp` only where the heading alone would be left (`swapAt`). `dock` may make the Pick cards 100 px wide instead of 102, only where the reveal gets its room from that: 9 opponents with safe areas |
| `heapstorm/3d/heapstorm-3d.css` | the title on two lines is 4 px lower there (`data-hs-v=low`), so that it fits above "7 CARDS" with safe areas |
| `heapstorm/index.html` | version value `20261225sn77` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | the part `names` also with 8 and 9 opponents, with and without safe areas; "heading only" is a fault everywhere again |

## Checks (headless Chromium, one process per set-up, up to 12 side by side)
| Check | Result |
|---|---|
| `dock` (all 30 set-ups) | passed. 320x568 with safe areas failed once on the busy PC ("no words to send an emoji after", table view); run again, passed, as with lane 74's code |
| `overlaps` (16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents) | passed |
| `take` (26 set-ups) | passed |
| `tv` (8 of 10 sizes, not 1920x1080 and 3840x2160) | passed. 1366x768 failed once (KO sign under the banner, seats moved by 18 px); run again twice, passed |

- With lane 74's bridge the new check fails with 9 opponents and safe areas ("heading only"), as it should.
- Also run, not in the list of `dock`: the whole 2D part with 7 (both), 8 (no safe areas) and 9 opponents (safe areas). 7 and 8 passed; 9: see leftovers.
- Not run: `hand`, `chairs`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`, `tags`. Some pictures were looked at, none are kept.

## Decisions
- [BOT-DECIDED] 8 and 9 opponents pass already: stop there, or take the second leftover? Options: only the check, or the reveal in the swap choice too. The second as well, as the task says.
- [BOT-DECIDED] Where does the room for the cards come from? Options: the heading alone as before, lower Pick cards, or the reveal in one low row beside the title. The low row: Pick cards under 44 px are hard to hit, and the row existed already.
- [BOT-DECIDED] The low row wherever it fits, or only as a fallback? Options: both. Fallback: with 5 and 6 opponents the usual reveal has larger cards and stays.
- [BOT-DECIDED] 9 opponents with safe areas, a ninth seat in a third row? Options: heading alone there, or Pick cards 2 px narrower so that five stand in a row. Narrower: names stay whole and 10 px or more.
- [BOT-DECIDED] A reveal of more cards than can be read in the low row (tiles under 8.5 px)? Options: smaller tiles, or the heading alone. The heading alone, as before.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 2D at 568x320 with 9 opponents and safe areas: after the picker has closed, a reveal of 14 cards scrolls. Older, also with lane 74's code.
- Same set-up: once a seat picture lay under the picker after a reveal had closed. Not seen again in 8 more tries, 4 of them with lane 74's code; the cause is not known. This lane did not change the picker.
- Lanes 67, 70 and 74: the swap list at 844x390 with 9 opponents, very narrow or smaller letters for 24 times "M" or "W", and a wider system font are unchanged.
- Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round.

## Merging
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
