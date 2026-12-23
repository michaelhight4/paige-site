# Kilumen V2 — Lane 1 log

Append progress and `[BOT-DECIDED]` entries here (question — options considered — choice).
Scope: 3D look, world building, colour, interiors.

## Done
- **Framing**: world drawn at 1x into a small canvas (about 10.5 tiles high), scaled sharp to any window; rooms zoom to fit. `src/look/view_scale.js`, `present.js`
- **Ground colour**: exact calm ramps per ground class, indoor floors and walls pulled toward their mean. `src/look/ramps.js`, `tiles.js`
- **Depth stage** (`src/look/stage.js`): original layered trees, one sun (top left), thrown + contact shadows, walk-behind with a cool silhouette, ground scatter, rugs, skirting boards, wall/floor shade, window light, grid overlay
- **Base-only collision** (`src/look/base_collision.js`): back rows of roofs and tops of tall props open, grounded rows stay solid
- **Light**: calmer grade with warm light and cool shade, feathered clouds, dusk/dawn/night keep each object's own hue, smooth lamp pools (`src/look/night.js`, `rtx.js`)
- **Water**: calm blue field, moving foam lip, sky sheen, softer reflection
- **Furniture + outdoor kit**: about 215 original pictures from `tools/v2_look/build_furniture.py`; trees from `build_trees.py`
- **Placement**: every floor-standing piece moved out of the wall row onto the first floor row (`tools/v2_look/place_furniture.py` + 7 rooms by hand)
- **Set dressing**: `tools/v2_look/dress_world.py` (benches, lamps, fences, beds, shrubs, stones)
- **Tests**: `v2_base_collision`, `v2_furniture`. Tools: `shots.mjs`, `winpath.mjs`
- **Raised ground**: ledges, cliffs and stairs drawn as rock with lit lip, face and foot shadow; style follows the ground (grass, dark, snow, sand, cave, city). `src/look/cliffs.js`, art `build_cliffs.py`
- **Tile skins**: tufted tall grass (4 kinds), faceted cave walls with lit rims, cloud sea, lava, mine rails. `src/look/skins.js`, art `build_skins.py`
- **Buildings**: warm roof top, eave band, cooler side, grounded base (`Stage._facade`); far-air tint outdoors (`Stage.drawAir`)
- **Shared tile ids**: 47 ids were used by both the base tileset and the arena/hall kits, so V1 (and V2 until now) drew wrong tiles for the Sunmeadow oak and most of Aurelith's stadium. Outdoor maps now get the base art (`SHARED_ID` in `constants.js`)
- **Painted-in shadows removed** from the 1x sheets (`strip_baked_shadows.py`); Revival Tech roof glow rebuilt (`clean_hq_roof.py`); house stairs stained (`stain_stairs.py`); 295 wrong or missing path edges fixed (`fix_edges.py`)
- **Rooms**: hearth flames, playing TV, tank bubbles (`src/look/alive.js`); smooth warm night pools instead of checkered rings
- **Battle**: silhouette and contact shadows, rock slabs for the cave and mountain backdrops (`src/look/battle_shadow.js`). HUD layout untouched
- **PC only**: `choosePlatform()` always answers `pc`, so touch pads, the turn-sideways gate and phone shortcuts never start
- **Frame cost** (`tools/v2_look/perf.mjs`, 1920x1080, this PC): median 1 to 3 ms, p95 at most 4.1 ms on five maps
- **Screenshots**: `shots/v2_3d_look/` (1280, 1920, grid, night, battle, before_after; left = V1 look, right = V2)
- **QA and polish pass, Dec 23, 2026** (all 180 maps looked at by day at 1280x800, selected maps at 1920x1080, by night and with the collision grid)
  - Masters' halls, lighthouse and old lab floors: solid coloured stone walls, one stone per town. Calm ice, soft snow and thaw edges
  - Cave mouths: rock outcrop with a stone arch, five styles picked from the ground in front (`cave_mouth.py`)
  - 29 pocket caves were one copied room: each now has its own rocks and props (`dress_caves.py`)
  - No clouds, rain, sun or haze under a roof (`isCovered` in `clock.js`); no water foam over trees
  - Floor under plates, crystal gates and door mats (was black); fewer repeated wall windows; navy slivers on the snow path removed (`clean_snow_path.py`)
  - Two items sat inside cave rock: `cindervale_item_3` moved 37,13 to 36,13; hidden `lanternport_item_2` could not be reached at all, moved 39,12 to 41,12
  - Tests: new `v2_covered_and_caves`. Suite 113 of 118 files pass; the other 5 are the known failures listed below. Frame cost median 0.6 to 1.4 ms, p95 at most 2.4 ms on four maps
- **Second QA and polish pass, Dec 23, 2026** (318 views of all maps by day at 1280x800, selected maps at 1920x1080, dusk and night)
  - **Lighting pass was off since 3f994c52**: a comment in `rtx.js` had swallowed two shader lines, so the whole look fell back to "Not supported" (found by Lane 3). Fixed, guarded by a test, and `shots.mjs` now reports it. All saved screenshots except `battle/` and four in `grid/` were retaken with lighting on
  - **Water**: one slow, original sea under every water square (`sea.js`, `build_water.py`); cave pools, the bog and the plaza pool use the same picture in their own colours, the bog with duckweed. Tide lanes are moving crests that end in a point. Shader foam and sheen toned down to match
  - **Harbour**: new pier decks, rowboats, fishing boats, cargo ship, quay crane, buoy (`boats.py`); Brookhollow bridge is a deck; bare water edges get a small bank
  - **Past the map edge**: forest, road, sea, rock or cloud goes on instead of black or brown (`beyond.js`)
  - **Trees**: a low shrub grows in front of visible chests, people and signs
  - **Snow**: Wellspire Switchbacks trail uses the regular tiles (264 one-off slices replaced), thaw grass has tufts, drifts match the snow. Rivers in snow threw an error after dark in this pass's first version; fixed and tested
  - Dusk mud is no longer blood red
  - Tests: new `v2_waterfront`. Suite 1079 of 1085 tests pass; the other 6 are the known failures listed below plus the world graph test, which needs the missing `ngraph.graph` module. Script time per frame (without GPU time) median 0.6 to 1.5 ms, p95 at most 1.8 ms on six maps

## Decisions
- [BOT-DECIDED] How to fill any desktop window - integer zoom / smooth CSS scale / 1x canvas with sharp upscale - chose the sharp upscale: fills the screen, pixels stay even.
- [BOT-DECIDED] Recolour ground - repaint sheets / runtime exact swaps - chose runtime swaps: ids and V1 sheets untouched, works under every time of day.
- [BOT-DECIDED] Trees - keep one-tile trees / original generated sprites - chose generated sprites; a wide crown only leans over squares that are solid.
- [BOT-DECIDED] Walk-behind - sort every tile / redraw what covers an actor - chose redraw, clipped to the actor: cheap and exact.
- [BOT-DECIDED] Which roof squares open - all / only where no two areas get joined - chose the guarded version, so no gate or puzzle can be bypassed. Halls, caves, arenas and story labs are skipped.
- [BOT-DECIDED] Night - one blue ramp (V1) / local hue moonlight - chose local hue: lamps have something to be warm against.
- [BOT-DECIDED] Furniture in the wall - picture offset only / move it in the map - chose moving it with its collision and inspect spots, so what you see is what you bump into.
- [BOT-DECIDED] Sunmeadow and Aurelith dressing - dress / leave - left alone: their density was already tuned to Gary's notes and is tested.
- [BOT-DECIDED] `greystone_seam` crystal in the wall row - move / keep - kept: it is the story seam growing out of the rock.
- [BOT-DECIDED] Shared tile ids - renumber the kits / pick per map at load - chose per map: no map or kit file changes, arena and hall rooms keep their art.
- [BOT-DECIDED] Tall grass and cave rock - new tiles in the maps / same tiles, new pictures - chose new pictures: encounters, sway and walk-through shake stay as they were.
- [BOT-DECIDED] Cave stairs in open floor - up / down - drawn going down; against a north wall they climb.
- [BOT-DECIDED] Aurelith avenue lamps - keep all / thin - removed 7 lamps that stood 1 to 3 squares apart: with full-height lamps they hid each other.
- [BOT-DECIDED] Camera tilt - skew the picture / tint far and near - chose the tint: skewing breaks whole-square alignment and crisp pixels.
- [BOT-DECIDED] Battle pads - for every backdrop / only where none is painted - only cave and mountain; the others already have a spot.
- [BOT-DECIDED] Tested plain floors in Revival Heights pockets - add edges / leave - left plain, the test encodes that wish.
- [BOT-DECIDED] Hall walls - one grey stone / a stone per town - chose per town (Fernwick moss, Saltmere blue, Revival violet, Mirefen teal, Cindervale ember, Tidewater sea, Frostspire ice, others slate).
- [BOT-DECIDED] Roofed maps - widen `isIndoor` to all caves / separate `isCovered` - chose separate for natural caves and arena rooms, so their V1 drawing rules stay; shops, lab floors and stations are now `isIndoor`.
- [BOT-DECIDED] Bushes hidden by a tree crown - draw / skip the picture - skipped; the square stays solid.
- [BOT-DECIDED] Cave mouth doorway - solid / open - the door square is the warp, so it is the one base square a piece may leave open (test says so).
- [BOT-DECIDED] House wall windows - every square / fewer - 1 in 3 in houses, 1 in 2 in offices.
- [BOT-DECIDED] Pocket cave props - with ferns / without - without: ferns start encounters.
- [BOT-DECIDED] Blocked and swimmable water - two looks / one sea - one sea; signs, piers and shores show where you can go.
- [BOT-DECIDED] Tide lanes - painted strips / moving crests - crests; rules and squares unchanged, still picture under reduced motion.
- [BOT-DECIDED] Black at map edges - clamp the camera / draw more land - more land: Gary's rule keeps the player centred.
- [BOT-DECIDED] Things behind trees - move them / low shrub in front - low shrub for visible things only; hidden items stay hidden. The square stays solid.
- [BOT-DECIDED] Sunmeadow sign 13,16 behind the oak - keep / move - moved one square to 14,16, it could not be read from below.
- [BOT-DECIDED] Merchant ship - drawn flat / sorted with people - sorted.
- [BOT-DECIDED] Bog surface - keep painted weed / calm water with rafts - calm water with a few still rafts.
- [BOT-DECIDED] Commit attribution - tool default line / none - none: vault ruleset 9 is the stricter rule.

## For other lanes / integration
- After changing any 1x sheet `.png`, run `python tools/v2_look/sync_webp.py`: the game loads the `.webp` twin. A test checks this.
- Lane 3: `#touchpad`, `#rotate`, `landscape.js` and `fullscreen.js` in `index.html` are now dead weight and can be deleted. Lane 1 left the page markup alone.
- Lane 3: `bugfix_cold_boot_screen` "boot screen is static HTML..." already failed in the V2 base before Lane 1 changed anything.
- `habitat_filter`, `habitat_spread`, `day_night_encounters` (tod_spread) and `dev_console_tabs` also fail in untouched V1 on this PC.
- New files need the service-worker precache rebuilt (`tools/sw/build_sw.mjs`) at integration.
- `src/garden/index.js` and `src/overworld/nightfx_anchors.json` have small Lane 1 edits (planters sort with props; lamp light sits at the taller lamp head).
- Lanes 2 and 3: `isIndoor` now also covers `shop_*`, lighthouse and lab floors, signal lab, stations, RT annex and upper skylift. Check ambience and area signs there.
- `hall_overhaul` never exits by itself (also in V1): run tests with `--test-force-exit`.
- `shots/v2_3d_look/before_after/`: every pair is V1 left, V2 right.
- New for the precache: `src/look/sea.js`, `src/look/beyond.js`, `art/world/overworld/v2/water.png`.
