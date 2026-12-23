# Kilumen V2 — Lane 1 log

Append progress and `[BOT-DECIDED]` entries here (question — options considered — choice).
# Lane 1 log: 3D look, world building, colour, interiors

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

## For other lanes / integration
- Lane 3: `bugfix_cold_boot_screen` "boot screen is static HTML..." already failed in the V2 base before Lane 1 changed anything.
- `habitat_filter`, `habitat_spread`, `day_night_encounters` (tod_spread) and `dev_console_tabs` also fail in untouched V1 on this PC.
- New files need the service-worker precache rebuilt (`tools/sw/build_sw.mjs`) at integration.
- `src/garden/index.js` and `src/overworld/nightfx_anchors.json` have small Lane 1 edits (planters sort with props; lamp light sits at the taller lamp head).
