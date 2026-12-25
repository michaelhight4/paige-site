# Lane 21 notes: leftovers of the lane 18 QA sweep (branch cc/hs-lane21-qa-leftovers-1224)

Cut from lane 18 at f28dc2ab8. Nothing was pushed, merged or deployed. No online data touched, no paid calls. The game bundle is unchanged. One model file changed.

## The four leftovers
| Leftover | Now |
|---|---|
| 2D at 320x568: a knock-out text on a bubble | The bubbles make way for the text |
| A bubble that opens while a text is showing | The bubble goes to a free place and stays there when the text goes |
| Robe of the Crimson Autumn Archer, claws of The Watcher over the rail | Clear on all 9 chairs, and so are five more characters with a milder form of it |
| Skip signs on a bubble at 568x320 | The sign goes beside the bubble, in both views and at all sizes |

A bubble that makes way in the open 2D view never covers a card count or the colour in play.

Also fixed on the way, because the new checks showed them:
- "SKIP EVERYONE!" ran off the screen at 320x568, and at 568x320 it was cut off by the hand or by "7 cards". It now has a free place, also away from the other skip signs.
- Skip signs of the outermost players in the table view ran a little off the screen.

## Where it is
In `heapstorm/3d/`:
- `heapstorm-3d-bridge.js`
  - `texts`, `underText`, `facts` and `layoutBubbles`: bubbles make way for texts. `layoutEffects` keeps the list `texts`.
  - `placeSkip` (the signs) and `placeSkipAll` ("SKIP EVERYONE!").
- `heapstorm-3d.js`: `CHAIR_LIFT`, extra chair height for seven characters, used in `fitChair`.
- `models3d/meshy_crimson_autumn_archer.glb`: the front of the robe was bound to the hand. Built again with `limb_r=.05` in `tools/meshy_rig/overrides.py`; `prep.py` and `rig.py` are unchanged.

Version values: `20261224qa21` for the bridge (`index.html`) and heapstorm-3d.js (import in the bridge), `MODEL_V` is `20261224t2`. heapstorm-3d.css did not change.

## Checks
Two checks are stricter now:
- `overlaps.cjs`: 18 cases per size instead of 10. New are bubbles that open after a win, knock-out or storm text, and skip signs. The exception for the knock-out text at 320x568 is gone.
- `chairs.cjs`: measures how much of a character hangs over the felt below the top of the rail (at most 20 cm2).

| Check | f28dc2ab8 | Now |
|---|---|---|
| `overlaps`, stricter | **fails** in both sizes tried (320x568, 568x320) | passed in all 9 sizes |
| `chairs`, stricter | **fails**: The Watcher 631 cm2, White-Furred Predator 572, Archer 307, three others 38 to 149 | passed, 77 characters on 9 chairs, at most 10 cm2 |
| `effects` (5 sizes, both views) | passed (lane 18) | passed |
| `hand` (14 sizes) | passed (lane 18) | passed |
| `reveal` (13 set-ups, real matches) | passed (lane 18) | passed |
| `buttons` (6), `game` (2, one with The Watcher, the Archer and Violet Wraith) | passed (lane 18) | passed |
| `tags` (208 cases), `store` (2) | passed (lane 18) | passed, before the last changes to the skip signs, which they do not use |
| `tv` (10 set-ups) | the 2 sizes repeated here pass | 8 passed; 1920x1080 and 3840x2160 on repeating ¹ |
| `dock` (9 set-ups) | the same 2 fail | 7 passed, 2 fail as before ² |

0 console errors in the runs that finished.

¹ Once at 1920x1080 a reveal of 25 cards lay on the round-end button (two repeats passed), and once a screenshot at 3840x2160 timed out. This lane does not change where reveals go.
² 568x320 and 844x390 with safe areas. Run side by side with f28dc2ab8, both versions report the same lasting faults. Seen once in 7 runs of 844x390 here and in none of 5 finished runs there: "bubble under a panel" (round end, reveal and nine bubbles). The cause was not found. "Does not come to rest" after turning the phone was seen once on each version.

Pictures: `qa_shots_lane21/`. "BEFORE" is f28dc2ab8. Cards and characters differ in 01 because every match is dealt anew.

## Decisions
- [BOT-DECIDED] A bubble opens where a text already stands: which one moves? Options: the text, the bubble, or the bubble waits until the text is gone. The bubble moves: a text that jumps is hard to read. Only without any free place does it wait, about 2 seconds; this did not happen in any tested size.
- [BOT-DECIDED] May a bubble that makes way cover a card count? Options: its own player's count (as when all seats are closed up), or none. None, and not the colour in play. Exception: with the round-end panel open the seats are small cards and a bubble still lies on its own card, as lane 9 decided.
- [BOT-DECIDED] A skip sign where a bubble is open? Options: behind the bubble, move the bubble, or move the sign. The sign, down to 55% of its size where that keeps it closer to its player.
- [BOT-DECIDED] "SKIP EVERYONE!" without room below its sign? Options: leave it cut off, shrink it, or move it. It moves to the nearest free place, down to 70% of its size if needed. It is meant for everybody, so it need not stay at one player.
- [BOT-DECIDED] Claws over the rail? Options: a smaller character, other arms, the chair further back, or a higher chair. A higher chair, as lane 18 did for tall hats: size and pose stay the same.
- [BOT-DECIDED] The Archer's robe? Options: a higher chair, hide the cloth, or correct the model. Correct the model: the cloth was bound to the wrong bone, and a higher chair would have lifted it with the hand. The pipeline already had the setting for it.
- [BOT-DECIDED] Only the two named characters, or all? Options: only those, or everybody the new check reports. Everybody: the Predator was as bad as The Watcher.
- [BOT-DECIDED] What counts as hanging over? Options: count points of the model, or measure area. Area: the Archer's robe was only a few points, but large.

## Leftovers
- Sporeveil Enchanter: finger tips show through its cards. It was so before and was not touched.
- With 9 opponents on a phone the skip signs of all players lie partly on each other for 0.9 seconds. There is no room for nine.
- `dock.cjs` still fails at 568x320 and 844x390 with safe areas, as in lane 18. Lane 16 has the fix.
- 2D seat parts on each other and the portrait under "3D Table" at 320x568 belong to lane 17 and were not touched.
- Not tested: a real phone or TV, Safari, real online matches.

## Merging
No trial merge was made. Files shared with other lanes: the bridge (15, 16, 17), heapstorm-3d.js (15, 16), `index.html` (15, 17, 19) and `tools/meshy_rig/README.md` (15, 17, 19). No other of these lanes changes a model file.
- Version values: take one new value for all. Keep `MODEL_V` at `20261224t2` or newer.
- `layoutBubbles`: lane 15 changes it too. Keep this lane's `underText(...)` and `texts` parts.
- After merging run `overlaps`, `chairs`, `effects`, `dock` and `reveal`.
