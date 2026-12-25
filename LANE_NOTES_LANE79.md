# Lane 79 notes: a reveal shows all its cards with 9 opponents, and the picker lies on no seat (branch cc/hs-lane79-reveal-scroll-1225)

Cut from lane 77 at 59f35b9d2. Closes the first two leftovers of lane 77. No other lane was merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
Both faults: 2D at 568x320, 9 opponents, safe areas.

| Fault | Cause | Now |
|---|---|---|
| A reveal of 14 cards scrolled | It had nothing to do with the picker: with short names the seats stay open, and a small place between them was found where the cards scroll. After that the lower seat cards (28 px and 22 px high) were never tried. 25 cards scrolled too | The lower seat cards are tried as well. All 14 and 25 cards are in view; the numbers are about 20 and 15 px (before: 10 and 9 px, most cards out of view) |
| The picker lay on seat pictures | A reveal closed while the GIF tab was open, then the player went back to the emotes. The seats still stood where the reveal had needed them, which left too little room, and the picker went over the pictures | The seats are placed again for the picker alone. The picker shows all its buttons and covers nothing |

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `layoutReveal`: lower seat cards also when the reveal would scroll, and the best of the three heights is kept. `layoutPicker`: closed-up seats are placed again when the picker has no room and no reveal or swap choice is open |
| `heapstorm/index.html` | version value `20261225sn79` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | new `revealPicker` in the part `names`: with the game's own short names a reveal of 3, 14 and 25 cards alone, with bubbles, with the picker and after it, and the change of the tab after a reveal has closed |

## Checks (headless Chromium, one process per set-up, up to 9 or more side by side)
| Check | Result |
|---|---|
| `dock`, all 30 set-ups | passed. 320x568 without safe areas failed once on the busy PC (table view, an emoji after words was not shown); run again twice, passed |
| `dock`, the whole 2D part with 7, 8 and 9 opponents, with and without safe areas (not in its list) | passed, all six |
| `overlaps` (16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents) | passed |
| `take` (26 set-ups) | passed. 844x390 failed once ("YOUR TURN on the stack sign"); run again twice, passed |
| `tv` (8 of 10 sizes, not 1920x1080 and 3840x2160) | passed |

- With lane 77's bridge the new `revealPicker` fails with 9 opponents and safe areas, for both faults, as it should.
- The part `names` was run again in all 8 set-ups after its last change.
- Not run: `hand`, `chairs`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`, `tags`. Two pictures were looked at, none are kept.

## Decisions
- [BOT-DECIDED] How does the reveal get its room? Options: smaller tiles between the open seats, the reveal in one low row, or the seats closed up in the lower cards that exist already. The lower cards: names stay 10 px or more and whole, the card numbers get twice as large, and no new layout is needed.
- [BOT-DECIDED] Lower seat cards always, or only where the reveal would scroll? Options: both. Only there: everywhere else the seats stay as they were, also for a reveal of 3 cards.
- [BOT-DECIDED] The picker on the seat pictures, in this lane or later? Options: leave it in the notes, or fix it too. Fixed: it came back in the first run, the cause was clear, and nothing may overlap.
- [BOT-DECIDED] May the seats move while the picker is open? Options: never, or only when the picker has no room otherwise. Only then: the picker changes its shape at that moment anyway, and it does not happen with a reveal or a swap choice open.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 9 opponents with safe areas: the seats close up for a reveal of 14 or 25 cards but stay open for one of 3, so the two look different.
- While a reveal is open too, the picker is one row that is swiped sideways on a 320 px high phone, as before.
- Lanes 67, 70 and 74: the swap list at 844x390 with 9 opponents, very narrow or smaller letters for 24 times "M" or "W", and a wider system font are unchanged.
- Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round.

## Merging
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
