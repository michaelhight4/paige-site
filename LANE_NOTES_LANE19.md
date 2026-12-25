# Lane 19 notes: Store, locker and mobile menus (branch cc/hs-lane19-mobile-store-1224)

Nothing was pushed, merged or deployed. No online data touched. The game bundle in `heapstorm/assets` and everything in `heapstorm/3d/` are unchanged.

## Comparison with the earlier branches
- `cc/hs-mobile-table-polish-1224` is fully contained in this branch.
- `cc/hs-store-locker-mobile` was **never merged** into any later lane. My Locker, the phone Store and the phone background picker were missing here.
  - Its Store commit (892f55826) is now in this branch, without its version values.
  - Its second commit (febd6d355) is not taken over as a whole. Later lanes solved sleeves on the 3D table, button places and the view switch their own way. Only two ideas came along: nothing of the table floats over a dialog, and only one Store tab looks chosen. Its "Setting the table" text and fade when switching to 3D were left out (table code).
  - The unused sleeve hook for the 3D table (`sleeveImage`, `hs-sleeve-change`) was removed from skins-pack.js.

## What was wrong and is fixed
| Where | Fault on the starting commit (e9c47c318) |
|---|---|
| Home, leaderboard, Store, character picker at 320 to 390 px | Pages wider than the phone; Store buttons and the picker's close button off the right side |
| All menus with a notch | Top bar under the notch, controls under the rounded corners |
| Most buttons | Under 44 px, the bot numbers only 28x27 |
| Home | Name field 8 to 13 px wide, Store card text cut |
| Leaderboard | Columns off the screen |
| Dark blue buttons (Start match, Join, Copy invite link) | Dark brown text, hard to read |
| Store during a match | Card count and "3D Table" floated over it |
| Top bar of a match, up to 390 px | **Leave (and sound, rules) off the screen**, could not be reached |

Where it is:
- `heapstorm/menus.css`, new: layout of the bundle's own menus and the top bar of a match.
- `heapstorm/skins-pack/`: Store and My Locker. `heapstorm/portraits/portraits.css`: character picker. `heapstorm/host-bg/`: table background picker.

Version value `20261224st19` for menus.css, portraits.css, skins-pack and host-bg. The values of the 3D files are unchanged.

## Checks (headless Chromium)
| Check | Result |
|---|---|
| `menus.cjs`, new: 26 screens at 320x568, 360x640, 390x844, 844x390 and 568x320, each with and without safe areas | 260 of 260 |
| `store.cjs`, extended: buying, My Locker, reload, going back to a free sleeve | passed (2 sizes) |
| `hand.cjs` | 14 sizes, and 3 with safe areas |
| `buttons.cjs`, `effects.cjs`, `game.cjs`, `tv.cjs` | passed (6, 5, 3 and 10 set-ups) |
| `dock.cjs` | **7 of 9 set-ups. 568x320 and 844x390 fail** |

- **The `dock.cjs` failures are not from this lane:** the starting commit gives the same faults at both sizes, all in the 3D view (scores that scroll, win text on scores, swap list with long names). Lane 14 reported 9 of 9, so they came in with e9c47c318 or depend on this computer; not looked into, it is table layout.
- On the starting commit the first version of `menus.cjs` failed 169 of 171 screens. The locker and the table screen lobby could not be opened in that run.
- After the last change (the top bar lies above the seats up to 429 px) these ran again: `menus`, `buttons`, `hand` at 4 phone sizes and 3 with safe areas, `dock` at the 6 phone set-ups, `tv` at 2 phone sizes. The other results are from just before it.
- `menus.cjs` measures the match top bar more mildly: whole on the screen, 20 px wide, touch height of 28 px.

## Decisions
- [BOT-DECIDED] Bring in the old Store branch? Options: merge it, build the locker anew, or take only its Store commit. Took the Store commit: its table changes are overtaken by later lanes.
- [BOT-DECIDED] Where do the menu fixes go? Options: patch the bundle, add to each add-on's CSS, or one new file. One new file, `menus.css`; the Store and the pickers keep their own files.
- [BOT-DECIDED] Dark label on dark blue buttons? Options: leave it, a lighter button, a white label. White label.
- [BOT-DECIDED] Menu bar wider than a phone? Options: a menu button, a swiped bar, two rows. Two rows (three at 320 px in a lobby).
- [BOT-DECIDED] Top bar of a match: buttons 21 to 34 px high and Leave off the screen? Options: a higher bar or two rows (moves the table), a menu button, or the same bar with closer buttons that also answer to touches above and below. The last one. **These buttons stay under 44 px** (22 px wide at the narrowest).
- [BOT-DECIDED] Logo and hand number in that bar up to 429 px? Options: keep them half cut, or give the room to the buttons. Hidden.
- [BOT-DECIDED] The top opponent's picture reaches into that bar at 320 px? Options: move the seat (lane 17), or draw the bar above it. Bar above, only up to 429 px.
- [BOT-DECIDED] Eight bot numbers do not fit in one row at 44 px? Options: smaller buttons, a slider, more rows. More rows.
- [BOT-DECIDED] Sleeves in the Store on narrow phones? Options: button beside the text (names in three lines), or below it. Below.
- [BOT-DECIDED] Store on the smallest phones on their side: options were a second row, a swiped row, or no title. No title.
- [BOT-DECIDED] Long names on the leaderboard? Options: shorten, scroll sideways, or break. Break.
- [BOT-DECIDED] The lane's version value? One value of its own, `st19`, so it cannot collide.

Decisions of the Store branch that came along:
- [BOT-DECIDED] No locker screen existed. Options: the Store is the locker, a separate screen, or an owned-only view in the Store. The view: "My Locker" on the sleeve and wedge tabs, worn item first.
- [BOT-DECIDED] Prints: squash them or crop them? One cropped copy, as on the 3D backdrop.
- [BOT-DECIDED] The word "3D" in the Store's character tab: change the bridge or tidy it on display? On display, in skins-pack.js.
- [BOT-DECIDED] "Host Table BG" in the top bar of a match: move or shrink? Only the icon below 700 px.
- [BOT-DECIDED] Store on a phone on its side: title, tabs and Done share one row.

## Leftovers
- `dock.cjs` at 568x320 and 844x390, see above: for the lanes that own the table.
- The first tap after loading can be lost: it starts the sound, and if that takes over 450 ms the game takes the tap for a long press. Seen here on a busy computer; it is in the bundle.
- After a tap low on the home page the next screen opens scrolled down. As before.
- My Locker does not cover the Characters tab.
- "Slate Storm" is a very dark felt, its preview looks almost empty. It is the game's own picture.
- Not tested: a real phone, Safari, real online rooms.

## Merging
Trial merges, nothing written to any branch:
- Lane 17 (9bef59942): no conflict.
- Lane 18 (f28dc2ab8): only the list of checks in `tools/meshy_rig/README.md`. Keep both texts.
- Lane 15 (a3571c0b1): that list, and version lines in `index.html` and the bridge that also stem from lane 16. Keep the `menus.css` lines and the `st19` values.

Run `menus.cjs`, `store.cjs` and `dock.cjs` after merging.

Screenshots: `qa_shots_lane19/`. In 03 and 04 the first pictures are before, the others after.
