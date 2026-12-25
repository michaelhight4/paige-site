# Lane 59 notes: the emoji in a kept GIF covers less of it (branch cc/hs-lane59-emoji-gif-cover-1225)

Cut from lane 54 at 2f18be891. Lanes 55 and 56 are not in here. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
This closes the first leftover of `LANE_NOTES_LANE54.md`. While a kept GIF and an emoji share a bubble, the emoji no longer has a white ground. It stands right in the lower left corner of the bubble, with a thin light and dark outline so it can be seen on any picture. It is 22 px on phones (26 px before, or 22 px in the compact bubble).

Part of the picture under the emoji's box (the emoji itself covers less, the rest of the box is see-through now):

| Picture | Before | Now |
|---|---|---|
| 64 x 50 px (2D, low phones) | 36% | 18% |
| 76 x 60 px (2D, upright phones) | 25% | 13% |
| compact, 64 x 48 px (2D and 3D) | 25 to 27% | 17 to 19% |
| large screens | 4 to 17% | 3 to 10% |

When the GIF comes back, how long it stays, and where bubbles go are unchanged: only the style of `.hs-mark` changed, and it does not count for the size of the bubble.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d.css` | `.hs-mark`: no ground, outline, corner, size |
| `heapstorm/3d/heapstorm-3d-bridge.js`, `heapstorm/index.html` | version value only |
| `tools/meshy_rig/qa/dock.cjs` | an emoji in a GIF may cover at most 22% of the picture and may not have a ground |

Version value: `20261225rb59` in all 13 places. `MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (whole list of 10, in two halves at the same time) | 9 passed, 1 fault in 844x390 with 9 opponents, see below |
| `dock`, the new rule on the lane 54 style (568x320, 6 opponents) | fails as it should: 36% in 2D, 25% in 3D, and the ground |
| `overlaps` (whole list of 15) | passed |
| `take` (whole list of 20) | passed |

- The fault: "3D swap, reveal and bubbles: bubbles change size 8 times", once. That step has only words and plain emojis, no GIF. The 3D part of that size then passed twice on this code and twice with the lane 54 style. The cause is not known.
- GIF and emoji shared a bubble in `dock` in 568x320 with 6 opponents and in 320x568 with 4 (with and without safe areas), in 2D and after a change to 3D. No overlap with names, buttons, the hand, panels or other bubbles.
- The sizes in the table were measured, and the look checked on a half dark, half light picture with three emojis, with a script that is not kept (5 sizes, 2D and 3D).

Not run, because only the inside of the bubble changed: `open_seats`, `reveal`, `tags`, `menus`, `store`, `buttons`, `tv`, `game`, `seats`, `effects`, `chairs`, `hand`, `contact`. Not tested: a real phone, Safari, online matches, real GIFs from the internet.

## Decisions
- [BOT-DECIDED] How does the GIF stay readable? Options: the emoji beside or below the picture, half outside the bubble, a see-through ground, or no ground. No ground: beside or below makes the bubble larger, which small screens have no room for, and half outside could lie on a name or button.
- [BOT-DECIDED] How does the emoji stay visible without a ground? Options: nothing, a dark shadow, or a light and a dark outline. Both outlines: one of them shows on any picture.
- [BOT-DECIDED] Size of the emoji? Options: 26 px as before, 22 px, or smaller. 22 px on phones: as large as a compact emoji alone, and still over the 17 px limit of `dock` where a bubble shrinks to 80%. Large screens keep 26 px (22 px in the compact bubble), because the picture is much larger there.
- [BOT-DECIDED] Limit in `dock`? Options: 25%, 22%, or 20%. 22%: the old style fails in every set-up on phones, and 19% as measured passes with some room for other emoji fonts.
- [BOT-DECIDED] The one fault in 844x390? Options: look for the cause here, or note it. Noted: it has no GIF in it and did not come back.
- [BOT-DECIDED] Screenshots? Options: keep some, or none. None: the disk is nearly full. They were looked at and deleted.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Once in `dock` bubbles changed size back and forth in 3D (844x390, 9 opponents), see Checks. Lane 54 had another single fault in the same size.
- The emoji still hides the lower left corner of the GIF, so words in that corner can be cut.
- The other leftovers of `LANE_NOTES_LANE54.md` still hold.

## Merging
- Take the two `.hs-mark` rules of this lane in place of those of lane 54, and keep `.hs-mark:empty`.
- Take one new version value for all merged lanes, and keep `MODEL_V`.
