# Meshy character pipeline (Heapstorm: No Quarter)

Blender 5.3 scripts that turn the raw Meshy exports into the rigged table characters in `heapstorm/3d/models3d/meshy_<slug>.glb`.
Paths are set at the top of `common.py`; the originals are only read.

1. `prep.py <slug>`: normalise (feet at 0, height 1.7), weld, collapse to about 20k triangles, copy the high-resolution normals back, resize textures.
2. `front.py <slug>`: front and side measuring views, used to fill in the joint table in `overrides.py`.
2b. `repair.py <slug>`: mesh repairs for sources that are broken in the export (missing head, extra foot, fused arms and tail). Only for the slugs it lists; veiled_sentinel must be prepared first, it lends its head.
3. `rig.py <slug>`: skeleton with the Quaternius bone names, automatic (heat) and distance weights (the one that stretches less when seated wins),
   at most 4 influences, `Idle` clip, per-model `hs` arm and seat data, Draco export, seated preview.
`skin_fix.mjs`: skin and eye colours of the stock human characters (Node).
4. `pug_fix.py`: rebuilds the Suited Pug head and smooths the suit on the original skeleton.
5. `portraits.py`: 256x256 WebP portraits.

6. `glb_slim.mjs <in> <out>`: smaller file with the same picture (merges still animation tracks and repeated data; mesh and textures are copied untouched).

`queue.sh <jobs> <threads> <script> [slugs]` runs one Blender per model. `qa/` has the Playwright checks (`contact.cjs`, `seats.cjs` every seat, `chairs.cjs` every character on every chair: same proportions, hips on the seat, cards above the rail, nothing hanging over it, `tags.cjs` name tag overlaps and whole names, `store.cjs` Store wording and My Locker, `menus.cjs` every menu outside the table on phones, with and without safe areas (44 px, nothing cut, covered or out of reach), `buttons.cjs` Emote and Playable buttons stay off the name tags, `hand.cjs` buttons, whole hand on the screen, tags, reveal and the opponents' sleeves on 14 screen sizes, `open_seats.cjs` the open 2D seats (1 to 9 opponents, 13 screen sizes, with KO, Catch!, Pick and long names): nothing on another seat, the piles, the "+10!" sign, "Take +10" or the player's own things, `reveal.cjs` real matches until a real Roulette reveal, and the 2D seats while the match runs, `effects.cjs` card effects stay behind tags, hand, prompts and top bar, `tv.cjs` the Same Room TV screen with an in-memory room store, `dock.cjs` picker, swap choice, round end and emote bubbles, alone and together with a reveal, with long names, in both views: nothing covered, nothing cut, nothing to scroll, no jump in a storm, card numbers at least 8.5 px, `overlaps.cjs` emote bubbles, win, knock-out and storm texts and YOUR TURN: never on each other, on the top bar, names, buttons or prompts, also when a bubble opens after the text, when the words in open bubbles are replaced by longer ones and when a reveal opens in a storm, the storm text in every frame while the table shakes, skip signs off bubbles and off each other, "SKIP EVERYONE!" always shown, the win text on no score, also when you win, and in 3D no bubble on a character or the piles, `take.cjs` a forced draw: "Take +N" large near the middle of both views, on no character, card or colour that counts, stays put, answers to a tap, also with 1 to 14 cards in your hand, a raised card and safe areas, no bubble on it while words in open bubbles change, and no name under "2D View" or another button; in 2D the button is also off the colour label and the words under the draw pile, and the hint line is whole and free, `game.cjs`, server `serve.cjs`).

`hs` (node extras): `uL lL uR lR` arm directions for the card-holding pose, `under` seat contact height, `shoulder` height, `reach` from fist to fan.
After replacing any `.glb`, bump `MODEL_V` in `heapstorm/3d/heapstorm-3d.js`.
