# Lane 35 notes: skip signs and "SKIP EVERYONE!" on low screens (branch cc/hs-lane35-skip-signs-1225)

Cut from lane 32 at bb58c8038; its merge and its hint fix are unchanged. Lanes 33 (bubbles) and 34 (Take +10 with safe areas) are not in here. Nothing was pushed, pulled, rebased or deployed, no other branch or worktree was changed.

## In short
- 3D at 568x320 with 5 to 9 opponents and a bubble on every player: "SKIP EVERYONE!" is shown, and no skip sign lies on another one, on a bubble or on the text.
- `take`, `open_seats`, `overlaps` and `dock` pass on the final code.
- The price: the signs are smaller there, 30 to 52 px instead of 74 (30 px with 9 opponents).

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `placeSkips` replaces `placeSkip` and `placeSkipAll` |
| `heapstorm/index.html` | version value |
| `tools/meshy_rig/qa/overlaps.cjs`, `tools/meshy_rig/README.md` | stricter skip check, see below |

Cause: each sign looked for its place alone and did not know about the others. The text came last, when nothing was free.

Now, in `placeSkips`:
1. `signAlone`, `textAlone`: each for itself, as before. If nothing meets, that is the result, so roomy screens look the same.
2. Else `signsTogether`: text and signs in one go. The text near the middle (two lines or one, 70% at least), all signs in one size, each near its player and in the order of the players. It tries the ways that fit and takes the cheapest; the weights are in the comment above it.

It also works in the 2D view, where signs met as well. Time: 17 to 58 ms in most runs on a PC that was fully busy, only when a skip effect needs it or something around it moves. Not measured on a phone.

Version value: `20261225sk35` in all 13 places. `MODEL_V` stays `20261224t2`.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `overlaps` (whole list of 15 set-ups, and 320x568 with 9; both views, 20 cases each) | passed |
| `take` (whole list of 20, and 568x320 with 6, 7, 8, 9 and +10) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | passed |
| `dock` (9 set-ups) | passed |

New in `overlaps`:
- `skip`: no sign on another sign, and in 3D "SKIP EVERYONE!" has to be shown.
- `skip-alone`: the same without bubbles.
- 568x320 with 7, 8 and 9 opponents.

Lane 32's code fails the new check with 5, 6 and 9 opponents (the ones tried).

Run before the last small edit (two "SKIP EVERYONE!" at once), not repeated, all passed:
- the two skip cases, 24 more matches: 568x320 with 5 to 9 opponents, 667x375 with 7 and 9, 844x390 and 360x640 with 9, 320x568 with 5 and 7
- `effects`, `chairs`, and `hand` without safe areas

Visual rules:
- Characters and chairs: `chairs`, the same proportions for all.
- Flicker: `hand` finds no two cards of your own hand in one plane. Other cards and meshes were not measured; nothing of them changed.
- Overlaps: covered by the checks above, apart from the leftovers.
- Forced draw: `take`, unchanged. "SKIP EVERYONE!" is near the middle in most cases; with an unlucky set of bubbles it can stand to the side.

Not run: `reveal`, `menus`, `tags`, `store`, `buttons`, `tv`, `game`, `contact`, `seats`, and `hand` with safe areas. Not tested: a real phone or TV, Safari, online matches. The skip signs in the check are the game's own markup, put in by the test, not a played card.

## Decisions
- [BOT-DECIDED] No room for signs, bubbles and text? Options: hide the bubbles for a moment, leave the text out (as before), or place text and signs together. Together: nothing is lost, and the bubbles are lane 33's work.
- [BOT-DECIDED] What gives way first? Options: the size of the signs, the size of the text, or the distance to the player. The signs get smaller first: a sign far from its player says the wrong thing, and the text has to be readable.
- [BOT-DECIDED] One size for all signs, or each as large as it can be? One size: it is calmer, and signs can change places so that they stay in the order of the players.
- [BOT-DECIDED] Smallest sign? Options: 41 px as before, 33 px, or 30 px. 30 px: with 9 opponents only that fits in two rows.
- [BOT-DECIDED] Only the 3D view at 568x320, or everywhere? Options: a special case, or one rule. One rule: the same fault was there in 2D, and one rule is easier to follow.
- [BOT-DECIDED] Two "SKIP EVERYONE!" at the same moment? Options: place both, or show the words once. Once: they say the same.
- [BOT-DECIDED] Test signs without bubbles as well? Options: only with bubbles, or both. Both: they are different layouts.
- [BOT-DECIDED] More checks than asked for? Options: only the four, or also `effects`, `chairs` and `hand`. Also those: they cover the changed effect, proportions and flicker.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- If not even 30 px signs fit, the old places are used and signs can meet again. Not seen in the final code.
- The signs are placed again when a bubble opens or moves in those 0.9 seconds, so they can jump.
- In 2D "SKIP EVERYONE!" may still be left out where there is no place; the check allows it there.
- 2D at 568x320 with 6 opponents, round end: the win text lies on the last score row. Old.
- The other leftovers of lane 32 still hold; its two set-ups that failed once passed here.

## Merging
- Lane 33 works on the bubbles in the same file. Here only the skip functions and the `if (fx)` part of `layoutEffects` changed. If both sides changed `placeSkip` or `placeSkipAll`, keep `placeSkips`.
- `overlaps.cjs` now counts 20 cases per set-up, 18 before. A lane that adds cases has to change that number too.
- Take one new version value for all, and keep `MODEL_V`. Run `overlaps` afterwards: other places for the bubbles change the room for the signs.

Screenshots: `qa_shots_lane35/`.
