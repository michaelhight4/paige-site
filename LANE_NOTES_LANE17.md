# Lane 17 notes: seat overlaps left by lane 14 (branch cc/hs-lane17-seat-overlaps-1224)

Cut from lane 16 at `e9c47c318`. Nothing was pushed, merged or deployed. No paid calls, no online data touched. The game bundle in `heapstorm/assets`, the 3D view and the models are unchanged.

## What changed
| Task | Result |
|---|---|
| Name plate on the seat below at 844x390 with 9 opponents (2D) | Fixed |
| Card fans on the draw pile at 320x568 (2D) | Fixed |
| 25-card reveals hard to read on the tightest places | Cards under 28 px wide are now plain tiles with a large number. The smallest print at 320x568 with safe areas went from 6.1 to 10.4 px. One case still scrolls, see Leftovers |

The same overlaps were in most phone sizes, and with 9 opponents seats also lay on the top bar at 1024x768 and 1366x768. All of them are fixed by one rule, for 1 to 9 opponents.

Also found and fixed:
- **Seats stayed where they were after the first table shake of a match.** The game leaves the class `shake` on the table when the shake is over. This was a fault of my own first version, found by `reveal.cjs` in a real match.
- **The piles moved sideways with the words below them.** "Yellow" is 21 px wider than "Red", and "Take +10 · 148" 22 px wider than "Draw · 148". On the smallest phones a seat then lay on the piles again, depending on the colour. The words now have one width on phones, in 11 px print instead of 13. `open_seats.cjs` tests the longest words and that the piles stand still.
- The game puts the Catch! and Pick buttons below the seat, where they lay on the seat below. They are now on the seat's own picture.

Pictures, before and after: `qa_shots_lane17/`. The "before" pictures are from the untouched base. The bots and cards are random, so they differ.

## Where it is
- `heapstorm/seats/seats.js`: `HeapstormSeats.place()` measures the open 2D seats and moves each one to the nearest free place. If that is not enough, all seats take a smaller shape (`data-hs-snug` 1 to 4, in `seats.css`). `HeapstormSeats.last` in the browser console shows the last result: shape, cost, overlaps left, time.
- `heapstorm/small-cards/small-cards.js` and `.css`: the tiles in a reveal.
- `heapstorm/3d/heapstorm-3d-bridge.js`: `openSeats` calls the seats, one line at the end of `layoutReveal` calls the tiles, one limit for the swap choice in `layoutReveal`, small changes in `fitPlates` and in the timers.
- `heapstorm/index.html`: loads the new files. Version value `20261224se17` for them and for the bridge.

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `open_seats.cjs`, new: 1 to 9 opponents, 13 sizes, 6 states | 702 of 702 cases |
| `dock.cjs`, extended | 7 of 9 set-ups pass. 568x320 and 844x390 with safe areas fail, in the 3D view only |
| `reveal.cjs`, extended, real matches | 16 of 16 set-ups, 48 real reveals. At 320x568 in 2D also 8 matches more |
| `tags.cjs` | 208 of 208 cases |
| `effects.cjs` | passed |
| `hand.cjs` | 14 of 14 sizes, 50 cases each |
| `tv.cjs` | 10 of 10 set-ups |
| `buttons.cjs`, `store.cjs`, `game.cjs` | passed (4, 2 and 3 sizes) |

All of them ran on the final game files. No console errors in any check.

**The two failing `dock.cjs` set-ups are not from this lane.** The base fails the same 3D cases (scores that scroll, win text on scores, the swap list with long names, one reveal that scrolls), also with lane 14's own version of the check. Lane 14's notes say 9 of 9 for its own code. I did not look for the change that caused it.

On the base, the extended `dock.cjs` also reports overlapping seats at 844x390 and numbers under 8.5 px at 320x568, 360x640 and 568x320. Those reports are gone.

Smallest number in any reveal of `dock.cjs`, scrolling lists included. The cards are random, so small differences mean nothing:

| Size | Base | Now |
|---|---|---|
| 320x568 | 7.2 px | 10.1 px |
| 320x568, safe areas | 6.1 px | 10.4 px |
| 360x640 | 7.9 px | 10.4 px |
| 568x320, safe areas | 6.1 px | 8.6 px |
| 844x390, safe areas | 9.7 px | 10.1 px |
| 390x844, 430x932, 768x1024, 1366x768 | 10.1, 10.1, 14.0, 11.5 px | the same |

Time to place all seats after a change of screen size, CPU slowed 4 times, on a busy PC: mostly 30 to 210 ms (once 362 ms) at 320x568, 390x844 and 844x390. **568x320 with 9 opponents is the slow case: 0.4 to 1.3 s**, about 0.12 s at normal speed. Seats that still fit are not placed again.

## Decisions
- [BOT-DECIDED] Seats that lie on each other or on the piles? Options: new fixed places per screen size and player count, smaller seats everywhere, or measure and move. Measure and move: one rule for all sizes, names and player counts, and a table without overlaps looks as before.
- [BOT-DECIDED] Not enough room even then? Options: leave a small overlap, or smaller seats. Smaller seats, in four steps: one card instead of the fan; the count beside the picture and no card sleeve; no points and smaller; smaller still. Name, picture and count always stay. **This hides the opponents' card sleeves in 2D at 320x568 (with 4 opponents one card stays), at most player counts at 568x320, and in a few other cases on phones.** From 390x844 upwards in portrait, and on tablets and desktops, nothing changes. `open_seats.cjs` prints the shape for each size and number of opponents.
- [BOT-DECIDED] KO sign, Catch! and Pick button? Options: below the seat (the game), beside it, or on its picture. On the picture: they cannot touch another seat. The buttons are 44 px high.
- [BOT-DECIDED] The places where a "+N" sign or the Take button appears? Options: always keep them free, or ignore them. Kept free where that costs little; no seat gets smaller for them.
- [BOT-DECIDED] When do seats move during a match? Options: at every change, or only when needed. Only when a seat no longer fits, or the screen or the players change, so seats do not wander.
- [BOT-DECIDED] 25 cards that would be under 28 px wide? Options: leave them, scroll, a larger panel over the seats, or tiles. Tiles: card colour, a large number or sign, and the colour symbol where it fits.
- [BOT-DECIDED] Tiles that would have print under 8.5 px? Options: tiny tiles, or scroll. The list scrolls as before.
- [BOT-DECIDED] 2D swap choice, and the reveal fits beside the list only with small cards? Options: small cards beside open seats, or the seats closed up. Closed up below 56 px. Without this, my seat change halved the cards of a 3-card reveal at 768x1024.
- [BOT-DECIDED] The words below the two piles on phones? Options: let the seats move with them, keep the widest place free, or one width for all words. One width: the piles stand still and the seats have the most room. The print is 11 px instead of 13.
- [BOT-DECIDED] The 3D faults that `dock.cjs` still reports? Options: fix them here, or leave them. Left: lanes 15 and 16 work on the round end and the 3D view, and two fixes would collide.
- [BOT-DECIDED] Own files or more code in the bridge? Own small folders `seats/` and `small-cards/`: easier to find, and fewer conflicts with the other lanes.

## Leftovers
- 568x320 with safe areas, 3D, swap choice and a 25-card reveal: still scrolls. There are only 53x98 px for the cards.
- The 3D faults at 568x320 and 844x390 described under Checks.
- "YOUR TURN" still passes over the piles for a moment, as the game has it.
- Nine opponents with 24-letter names on a small phone: very small print on two lines, and the longest name breaks inside a word.
- 568x320 with 9 opponents: turning a slow phone can take about a second until the seats are placed.
- A single opponent at 320x568, 568x320 and 932x430 also gets the shape without a card sleeve, because there is little height between the top bar and the piles.
- Not tested: a real phone, Safari, an online match.

## Merging
- Lane 15 also changes `fitReveal` and `layoutReveal` in the bridge. Keep both sides. Mine there: the last line of `layoutReveal` (it reads `w`, `list`, `fits` and `mini` of `ov.hsPlace`) and the 56 px limit.
- Set one new version value for the bridge and the new files in `index.html`.
- Then run `dock.cjs`, `open_seats.cjs`, `tags.cjs` and `reveal.cjs`.
