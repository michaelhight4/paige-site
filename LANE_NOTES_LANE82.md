# Lane 82 notes: a reveal of 3 cards closes the seats up like one of 14 (branch cc/hs-lane82-reveal-three-cards-1225)

Cut from lane 79 at 041dfc726. Closes the first leftover of lane 79. No other lane was merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
2D at 568x320, 9 opponents, safe areas, the game's own short names.

| | Before | Now |
|---|---|---|
| Reveal of 2 to 12 cards | Seats stayed open, cards 17 to 30 px wide (3 cards: 22 px) | Seats closed up in the 28 px high cards, as for 14 and 25 cards. Cards 29 to 49 px wide (3 cards: 49 px) |
| Reveal of 14 or 25 cards | Seats closed up | The same as before |

Cause: a small place between the open seats held 3 tiny cards. The usual closed-up seats (34 px) have no room here, and the lower ones were not tried because "all cards fit" already.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `layoutReveal`: the search through the lower seat cards ends only when closed-up seats show all cards, no longer when open seats show them in tiny print |
| `heapstorm/index.html` | version value `20261225sn82` in all 13 places (one is in the bridge). `MODEL_V` is unchanged |
| `tools/meshy_rig/qa/dock.cjs` | `revealPicker` (part `names`): also reveals of 2, 4 and 8 cards; the seats have to look the same for 2, 3, 4, 8, 14 and 25 cards, and up to 4 cards have to be 40 px wide or more |

## Checks (headless Chromium, up to 10 processes side by side)
| Check | Result |
|---|---|
| `dock`, all 30 set-ups | passed |
| `dock`, the whole 2D part with 7, 8 and 9 opponents, with and without safe areas (not in its list) | passed, all six |
| `overlaps` (16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents) | passed |
| `take` (26 set-ups) | passed |
| `tv` (9 of 10 sizes, not 3840x2160) | passed |

- With lane 79's bridge the new `dock` check fails with 9 opponents and safe areas, as it should.
- Reveals of 1 to 25 cards were measured at 568x320 with 4 to 9 opponents before the change, and with 8 and 9 again after it. Only 9 opponents with safe areas and short names changed.
- The change can only matter where the seats end up in the lower cards. Of the other sizes measured (320x568, 360x640, 390x844, 667x375, 640x360, 844x390, 1366x768) that was only 320x568 with 9 opponents and safe areas: old and new bridge give the same there.
- Not run: `hand`, `chairs`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`, `tags`. Two pictures (3 and 14 cards) were looked at, none are kept.

## Decisions
- [BOT-DECIDED] How do the two get the same look? Options: open seats for 14 and 25 cards too, a special case for 9 opponents, or the lower seat cards for few cards as well. The lower cards: with open seats 14 cards scroll, and one general rule is simpler than a special case. The 3 cards get more than twice as wide.
- [BOT-DECIDED] Close the seats up for a reveal of 1 card too? Options: always, or only when the card would be under 32 px wide, as everywhere else. As everywhere else: one card has a good place between the open seats (48 px), and nothing has to move for it.
- [BOT-DECIDED] What does the check compare? Options: pictures, or the state and height of the seat cards. State and height: no pictures to keep, and it names the difference.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- A reveal of 1 card with 9 opponents and safe areas keeps the seats open (see above). With 4 to 6 opponents without safe areas that is so for 1 card too, and with 4 and 5 sometimes for 2.
- The closed-up seat cards are up to 15 px wider for 3 cards than for 14 (about 119 and 105 px): the usual rule, they are only as narrow as the reveal needs. Rows and height are the same.
- While a reveal is open too, the picker is one row that is swiped sideways on a 320 px high phone, as before.
- Lanes 67, 70 and 74: the swap list at 844x390 with 9 opponents, very narrow or smaller letters for 24 times "M" or "W", and a wider system font are unchanged.
- Not tested: a real phone, Safari, online matches. The panels in the checks are the game's own markup, put in by the test, not a played round.

## Merging
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
