# Lane 24 notes: lanes 17 and 21 merged into lane 22 (branch cc/hs-lane24-lane17-21-merge-1225)

Cut from lane 22 at 3a3ef8dda. Merged with cc/hs-lane17-seat-overlaps-1224 at 200609ec1 (merge commit da7bf03dc) and cc/hs-lane21-qa-leftovers-1224 at 041bd8899 (merge commit 511e0de1b). Lanes 23, 25 and 26 are not in here. Nothing was pushed, rebased or deployed, no other branch or worktree was changed.

## In short
- Lanes 16 to 22 are now in one branch, except lane 15 (see its own notes).
- `dock`, `overlaps`, `take`, `menus`, `chairs` and `effects` pass on the final code. `hand` and `reveal` had three single failures in their full runs, all passed on repeating. One is explained, two are not (see Checks).
- The two lanes together caused one new fault, which neither had alone. It is fixed (f146bd4a1), see below.

## Conflicts
The same three files in both merges. Both sides are kept everywhere.

| File | How it was solved |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | Lane 17: in `layoutPopups`, `openSeats(g)` (lane 17) and then `setPanelOpen` (lane 16). Lane 21: only the version value |
| `heapstorm/index.html` | Lane 17's four lines for `seats/` and `small-cards/` stand before the bridge |
| `tools/meshy_rig/README.md` | List of checks: the texts of all lanes together |

Version value: `20261225mg24` for every file that had `mg20`, `mg22`, `se17` or `qa21`. Lane 23 has `tk23`, lane 25 `sb25`, lane 26 `mg26`. `MODEL_V` is `20261224t2`, from lane 21.

## Fixed after the merge
All in `heapstorm-3d-bridge.js`:
- **2D at 320x568: a knock-out text lay on a name and on "7 cards"** (3 of 3 runs). Lane 17 moves the seats there, and between them was no place for the picture and the text together. The text now stands alone, on one or two lines (`alone` in `layoutEffects`).
- **2D at 320x568: the knock-out text and a bubble lay on "Take +6".** The text keeps off it through the same change, and a bubble that makes way for a text now keeps off it too (`facts`). No check covers this case; it was tested with a small script of my own, also at 390x844 and 568x320.

## Checks (headless Chromium, final code)
| Check | Full run | Repeated |
|---|---|---|
| `dock` (9 set-ups) | passed | |
| `overlaps` (9 sizes, both views) | passed | |
| `take` (5 sizes, both views) | passed | |
| `chairs` (77 characters on 9 chairs) | passed | |
| `effects` (5 sizes, both views) | passed | |
| `menus` (10 set-ups) | passed | |
| `hand` (14 sizes) | 12 passed, 320x568 ¹ and 932x430 ² failed | 320x568: 2 of 2 passed, 932x430: 3 of 3 passed |
| `hand` with safe areas (9 phones) | passed | |
| `reveal` (16 set-ups, real matches) | 15 passed, 412x915 in 3D failed ³ | 2 of 2 passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed | |
| `tags` | passed | |

The checks ran split by size, two to four at a time, while other lanes were testing too. The processor was at 80 to 100 %.

¹ "Seats go back" after a reveal closes. Explained: the check looks after 200 ms. The seats came back to exactly the same place in every measurement: after 14 ms, after 65 ms with the processor slowed 4 times, after 429 ms with it slowed 8 times. The check was not changed.
² 3D, reveal of 25 cards: a bubble on a name. Not explained. Lane 21's code passed its one repeat.
³ A skip sign with its middle on a name tag. Not explained. Lane 21's code passed 2 of 2. A script that put signs on all 5 opponents, with bubbles and the swap choice, found no such frame in about 970 on either version.

Before the fix above was made, a full run on the merge commit had failed only in `overlaps` at 320x568, and with safe areas in `hand` at 568x320 and 430x932, which did not get past the start menu.

Visual rules:
- Characters and chairs: `chairs`, 77 characters on 9 chairs, the same proportions.
- Flicker: `hand` finds no two cards of your own hand in one plane. The opponents' cards were only looked at in still pictures.
- Overlaps: covered by the checks above, apart from the leftovers.
- Forced draw: `take`, large and near the middle in both views.

Not run: `store`, `buttons`, `tv`, `game`, `contact`, `seats`. Not tested: a real phone or TV, Safari, online matches.

## Decisions
- [BOT-DECIDED] Which files get the new version value? Options: only the files these merges changed, or one value for all files of the 3D view, seats, menus and packs. One for all: it is easier to follow, and costs each player one new download.
- [BOT-DECIDED] The order in `layoutPopups`? Options: seats first or `setPanelOpen` first. Seats first, as each lane had it: one works only in 2D, the other changes only the 3D hand.
- [BOT-DECIDED] The knock-out text on names at 320x568: fix it here or note it? Options: leave it to a later lane, or a small commit after the merge. The commit: this merge caused it, and it breaks a visual rule.
- [BOT-DECIDED] A knock-out text without room for its picture? Options: over names and buttons, smaller seats, or the text without the picture. Without the picture: the words say it all.
- [BOT-DECIDED] And where even that has no place beside the bubbles? Options: over names, or over a bubble. Over a bubble: bubbles then make way by lane 21's rule.
- [BOT-DECIDED] Faults with 9 opponents on the smallest phones? Options: fix all, or only the knock-out text. Only that: the others are older than this merge (lane 21's code shows them too, or more of them).
- [BOT-DECIDED] More checks than asked for? Options: only the eight, or also those that lane 17's notes ask for after a merge. Also those: `open_seats` and `tags`.
- [BOT-DECIDED] No co-author line in the commits. Options: the tool's usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 9 opponents on the smallest phones, sizes that `overlaps` does not test by default: "SKIP EVERYONE!" lies on "7 cards" (2D, 320x568), and runs off the screen and over signs, a bubble and the Playable button (3D, 568x320). It lasts 0.9 seconds. Place: `placeSkipAll`, where no free place is found.
- 3D on low screens: "Take +N" still covers the character across the table. Lane 23 changes this.
- 3D: a storm text that is already showing no longer gets a bubble on it (lane 21). Lane 25 works on the same fault, so its change may not be needed.
- 3D at 844x390 with 9 opponents who all emote: a bubble can cover part of the draw pile for a moment.
- 2D at 320x568: "7 cards" covers the beginning of the hint line about a forced draw. Lane 23 changes this.
- The other leftovers in the notes of lanes 17 and 21 still hold, except the `dock.cjs` failures.
- The two unexplained single failures (² and ³ above).

## Merging
Lane 23, and lane 26, which has lane 23 on top of lane 22: tried without changing a branch. The same three files conflict. In the bridge it is only the version value. Take one new value, keep `MODEL_V` at `20261224t2`, and run `take`, `overlaps`, `dock` and `open_seats`: lane 23 moves things in the 2D view that lane 17's seats keep clear of. Merged result not run.

Screenshots: `qa_shots_lane24/`.
