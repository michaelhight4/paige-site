# Lane 6 notes: phone and table view polish (branch cc/hs-mobile-table-polish-1224)

Nothing was pushed, merged or deployed. No Meshy or other paid calls. Blender 5.3 only.

## What changed
| Item | Result |
|---|---|
| Emote, Playable and log buttons covered the hand in the table view | Upright screens: in a strip below the cards. Wide screens: to the right of the cards. The table measures the real buttons and keeps the fan out of their space (`setControls` in heapstorm-3d.js, `layoutControls` in the bridge) |
| Touch size | Emote, Playable and log are at least 44x44 px on phones, in 2D and in the table view |
| Roulette reveal missing in the table view | The 2D panel itself is shown over the table: who flips, colour, counter, cards, MATCH, HIT or KO, Skip and Continue. It stays between the name tags and the hand |
| Extra fix: match stuck after playing a 7 in the table view | The "pick a player to swap" prompt and the round-end panel were hidden behind the canvas. Both now show and work |
| Your own emote bubble | sits above your cards instead of on them |
| `chibi_wizard.glb` | 672 KB to 635 KB |
| `meshy_candy_golem.glb` | 651 KB to 649 KB |
| 15 mismatched portraits | not changed, see below |

Version values: `20261224t1` for heapstorm-3d.css, the bridge, heapstorm-3d.js and `MODEL_V`.

## The 15 portraits: none can be fixed by a new render
These characters have no model of their own. Their table model is another character: Alien and Jester use the Elf, Chicken, Fish and Duck the Cow, Frog, Raccoon and Dragon the Goblin, Penguin, Shiba Dog and Wizard Cat the Suited Pug, Robot the Cleric, Astronaut the Casual Guy, Lumberjack the Farmer, Skeleton the Zombie.
The stand-ins were rendered with `portraits.py` and compared (`qa_shots_lane6/07_portraits_vs_table_models.jpg`). Using them would show an elf named Alien and the same cow three times. The portraits are right, the models are missing.
The renders are in `qa_shots_lane6/table_model_renders/` if Gary wants them anyway.
Closer models that already exist: Frog to Hooded Frog Ranger, Wizard Cat to Whiskerwarden, Robot to Pixel Bunny Mecha. That is one line each in `PORTRAIT_TO_3D`; not changed here.

## Checks (headless Chromium, final game files)
- `hand.cjs`: 12 screen sizes from 320x568 to 1920x1080, 2D and table view, hands of 1 to 25 cards, reveals of 1 to 25 cards: no button on the hand or on a tag, no tag overlaps, 0 console errors. Long hands and reveals are simulated on top of a running match.
- `reveal.cjs`: real bot matches on 5 table view and 2 2D set-ups, 54 real reveals, 0 faults, 0 console errors. A fault counts when two samples in a row show it, so a single-frame flicker would not be reported.
- `game.cjs` on 3 sizes with the two smaller models seated, and `store.cjs`: passed.
- Smaller models: mesh, texture and animation data compared equal; bone numbers differ by less than 0.0000001. Rendered before and after in all clips: 1 differing colour value for the Wizard, 168 of 5.4 million for the Candy Golem (largest 15 of 255).

Run before the last small CSS change (swap prompt width, button columns on landscape phones):
- `tags.cjs`: 208 cases, 0 overlaps. `buttons.cjs`: 6 of 6.

The tests in `tests/` cover other parts of the site; there are none for Heapstorm, and they were not run.

## Decisions
- [BOT-DECIDED] Where do the buttons go on phones? Options: above the hand, below it, a menu. Chose below when upright and beside the cards when wide, so table and cards stay free and one tap is enough.
- [BOT-DECIDED] Desktop layout? Options: leave it, or move the buttons too. At 1366x768 they covered the last card, so in the table view they moved to the right edge. The fan stays where it was unless it would reach them. Desktop 2D is unchanged.
- [BOT-DECIDED] Roulette reveal? Options: build it from 3D cards, or show the 2D panel over the table. Chose the 2D panel, so the information is always the same. This replaces lane 5's choice to keep it hidden.
- [BOT-DECIDED] Dark backdrop behind the reveal? Left out in the table view, because it would dim tags and hand.
- [BOT-DECIDED] Long reveals? Options: scroll or shrink. Cards shrink to fit; below 24 px wide the list scrolls to the newest card.
- [BOT-DECIDED] Swap prompt and round-end panel hidden in the table view: fix or only report? Fixed, because a match could not go on. While open they may cover tags or cards, as in 2D.
- [BOT-DECIDED] Mismatched portraits? Options: replace with the stand-in render, remap, or leave. Left, for the reasons above.
- [BOT-DECIDED] Smaller files? Options: recompress the textures, drop unused clips, or remove repeated data. Chose the last (`glb_slim.mjs`): no quality loss and every clip kept.

## Leftovers
- 2D view: a Roulette reveal is still laid out in the page and pushes the table and hand up while it is open (see the 1366x768 2D picture in `05_real_reveals.jpg`). Already so before; not changed because the task was the table view.
- The 15 portraits need their own models.
- The emote picker covers part of the table, and on low screens some tags, while it is open.
- Card effects, such as the flying card, the lightning and the skip signs, still pass over tags, prompts and hand for a moment, as in 2D.
- On a 320 px high landscape phone the reveal cards are small.
- The space for a phone's home bar is in the CSS but was not tested on a real phone.
- Merging: keep the lane 6 blocks at the end of heapstorm-3d.css together with `layoutControls` and `setControls`.

Screenshots: `qa_shots_lane6/`.
