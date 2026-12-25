# Lane 20 notes: lane 18 and lane 19 together (branch cc/hs-lane20-lane18-19-merge-1224)

Cut from lane 18 at f28dc2ab8, merged with cc/hs-lane19-mobile-store-1224 at 992e55796 (merge commit 1714aed9e). Lane 17 is not in here. Nothing was pushed, rebased or deployed, no other branch or worktree was changed.

## In short
- The QA fixes of lane 18 and the phone Store, My Locker and menu fixes of lane 19 are in one branch.
- One conflict, in the list of checks. Both texts are kept.
- While looking at the visual rules one more fault turned up and is fixed: in the 3D table view a forced draw was not shown at all.
- **`dock.cjs` still fails in 2 of 9 set-ups**, with the same faults as in lanes 18 and 19. Lane 16 repairs them (tried out, see Merging).

## Merge
| File | What happened |
|---|---|
| `tools/meshy_rig/README.md` | Conflict in the list of checks. Lane 19's text for `store` and `menus` plus lane 18's text for `chairs` and `overlaps` |
| `heapstorm/index.html` | Merged by itself. Version values changed, see below |
| everything else | Changed by only one of the two lanes |

Version value: `20261224mg20`, instead of `qa18` and `st19`, for the bridge, heapstorm-3d.js (import in the bridge), heapstorm-3d.css, menus.css, portraits.css, host-bg and skins-pack. Not used by any other lane (17 has `se17`). `MODEL_V` is unchanged, no model changed.

## Added: the forced draw in the 3D view
With a +2 to +10 stack on you, the 2D table shows "+6!" and "Take +6" in the middle. The 3D view hides the 2D table, and with it both. Now the game's own "Take +N" button is shown large on the 3D table, below the piles or, where there is no room, above them. A tap draws the cards.

Where it is (all in `heapstorm/3d/`):
- `heapstorm-3d-bridge.js`: `layoutTake` finds its place, clear of hand, names, buttons and piles.
- `heapstorm-3d.js`: `pileBox`, where the piles are on the screen.
- `heapstorm-3d.css`: `.take-btn`.
- New check `tools/meshy_rig/qa/take.cjs`. It fails on lane 18's code and passes here.

## Checks (headless Chromium)
"Merge" is the merge commit, "final" has the forced draw as well.

| Check | Merge | Final |
|---|---|---|
| `chairs` (77 characters on 9 chairs) | passed | passed |
| `overlaps` (9 sizes, both views) | passed, one noted exception ¹ | the same |
| `dock` (9 set-ups) | **2 fail** ² | the same 2 fail, same faults ² |
| `effects` (5 sizes, both views) | passed | passed |
| `menus` (10 set-ups) | passed | passed |
| `store` (2 sizes) | passed | passed |
| `hand` (14 sizes) | not run | 13 passed, 640x360 on repeating ³ |
| `hand` with safe areas (4 phones) | not run | passed |
| `buttons` (6 sizes) | not run | passed |
| `take` (new, 5 sizes, both views) | not there yet | passed ⁴ |

¹ 2D at 320x568: a knock-out text may lie on a bubble. Known from lane 18.
² 568x320 and 844x390 with safe areas, only in 3D: scores and the swap list scroll, the win text lies on scores (568x320), a long reveal beside the swap choice scrolls (568x320).
³ Once, in 2D with a reveal of 14 cards: a bubble under the pop-up and on a name. Two repeats here and one on lane 18 passed. Not explained; lane 18 saw a similar single case at 360x640.
⁴ In two earlier runs on a busy computer some sizes did not get past the menu, because the game ignores a press longer than 450 ms. The check now tries again; the last two full runs passed.

Not run: `tv`, `tags`, `reveal`, `game`, `contact`, `seats`. Not tested: a real phone or TV, Safari, online matches. Flicker of cards was checked only for your own hand (`hand.cjs`); the opponents' cards were checked by lane 18 on its base.

## Decisions
- [BOT-DECIDED] Which files get the new version value? Options: only the bridge and heapstorm-3d.js, or every file that either lane changed. Every one: a browser that has seen lane 18 or 19 loads the merged files anew.
- [BOT-DECIDED] The two `dock.cjs` failures? Options: merge lane 16 too, copy its fix, or leave them. Left: only lane 19 was to be merged here, and lane 16 merges without conflicts.
- [BOT-DECIDED] The missing forced draw in 3D: fix it here or only note it? Options: leave it to a later lane, or a small commit of its own after the merge. The commit: it breaks a visual rule, and no other lane's notes mention it.
- [BOT-DECIDED] What shows the forced draw in 3D? Options: a new text, the 2D fire sign, or the game's own "Take +N" button. The button: it says what to do, answers to a tap, and other texts already keep off it.
- [BOT-DECIDED] Where does it go? Options: on the piles as in 2D, or beside them. Beside them: the top card decides what you may play, so it stays in view.
- [BOT-DECIDED] The hint line ("Stack +6+, play Red Reverse, or take +6") in 3D? Options: show it on the hand cards, or leave it hidden as before. Hidden: it would cover the cards.

## Leftovers
- `dock.cjs`, see above: gone with lane 16.
- 3D on low screens (844x390, 568x320): "Take +N" covers the character across the table while it is shown. At 568x320 that player's emote bubble can then lie on the piles for a moment.
- 2D at 390 px: the card count, and for a moment "YOUR TURN", cover part of the hint line about a forced draw. "+6!" and "Take +6" in the middle stay free.
- The other leftovers in the notes of lanes 18 and 19 still hold.

## Merging
Trial merges, no branch changed:
- **Lane 16** (d54a4b75f): no conflicts. In the merged copy the two failing `dock.cjs` sizes pass, and so does `take.cjs` at 844x390 and 568x320.
- **Lane 17** (9bef59942, still in progress): only `heapstorm/index.html`. Keep its new lines for `seats/` and `small-cards/`, and one new version value. Merged result not run.
- **Lane 15** (a3571c0b1): conflicts in the bridge, heapstorm-3d.js, `index.html` and the list of checks. See the notes of lane 18 for how to solve them. Merged result not run.

Take one new version value again, and run `dock`, `overlaps`, `take`, `hand` and `menus`.

Screenshots: `qa_shots_lane20/`.
