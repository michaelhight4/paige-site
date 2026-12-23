# Kilumen V2 — 02 World, Color & Furniture

Gary (Dec 23, 2026): "We really do a shit job at the 3D feel from colors and shadows maybe look into that along side color theory in 2D games."

## NON-NEGOTIABLE shading rules (every exterior tile, building, tree, cliff, prop, character, interior furniture piece)
1. **Hue-shifted shading only.** No shading with pure black, no highlights with pure white. Lit top planes shift warmer (sunlit yellow/cream tint); shaded front/side planes and shadows shift cooler (deep blue/indigo/violet tint).
2. **Strict 3-plane 3D volume.** Every roof, wall, cliff, counter, table, bed and bookshelf clearly separates Top plane (bright/warm) -> Front plane (mid) -> Undercut/contact shadow (dark/cool).
3. **Two-layer shadows on one unified sun angle** (top-left key light -> bottom-right cast shadow): tight dark contact AO directly under feet/bases/walls + soft cool-tinted translucent directional cast shadow (`rgba(18, 24, 52, 0.26-0.34)`). Never muddy black ovals.
4. **Figure-ground value & saturation control.** Grass, paths and interior floors stay calmer in saturation and contrast so the player, NPCs, creatures and interactive furniture pop with instant 3D readability.

## 2.5D placement (DS-era principles, original art)
- 2.5D pitched-roof building facades with visible roof top plane + front wall + base shadow; consistent building proportions and perspective.
- Multi-tier cliffs, ledges and stairs with clear vertical reads; ledge hops read as drops.
- Lush layered tree canopies with Y-sorted occlusion; trees/roofs that overlap the player fade (occlusion fade) instead of hiding them.
- Reflective animated water with shoreline foam and sky reflection; window glass with reflections.
- Town/route sightlines and focal landmarks that pull the eye forward; subtle camera tilt/perspective and parallax depth cues.
- Atmospheric lighting: sunbeams through canopy/windows, time-of-day mood, warm sun / cool shadow contrast.
- Rich lived-in set dressing: foliage clusters, ground texture variation, ambient wildlife/NPC motion.
- Clean camera framing and scene composition.

## World building (Gary priority)
Give towns, routes and interiors genuine lived-in storytelling: cohesive paths, focal landmarks, natural transitions between zones, fenced gardens, signposts, lanterns, flowerbeds, benches, clear sightlines.

## Color & value harmony (Gary priority)
Cohesive harmonious hues across exteriors and interiors, clear value separation (ground/floors slightly calmer so characters, NPCs, doors and interactive props pop), warm sun / cool shadow contrast, inviting interior lighting.

## Interiors & furniture (Gary priority)
Gary: "And furniture placement looks like it's in the wall or on the wall instead of in front of the wall."
- Draw every north interior wall with a distinct vertical wall face + crisp baseboard trim line + thin floor-wall AO shadow strip.
- **Floor-standing furniture** (beds, bookshelves, dressers, desks, counters, plants): base/feet anchored ON the floor row IN FRONT OF the baseboard, with a dark floor contact shadow underneath; the taller upper body overlaps upward over the baseboard/lower wall face. Never place floor-standing furniture inside the wall tile row.
- **Wall-mounted decor only** (windows, framed pictures, clocks, signs) sits on the wall plane above the baseboard with a thin wall shadow.
- Y-sorting and collision boxes match each piece's floor footprint.
- Rebuild furniture with proper 2.5D top-face + front-face depth, grounded drop shadows, wood grain / fabric shading, lived-in details: beds with pillows/blankets, bookshelves with colored spines, tables with lamps/books/mugs, counters, rugs with woven borders, potted plants, wall art / windows with light shafts.
- Interior room design: every piece cleanly anchored to walls or grouped naturally (bed + nightstand + rug, table + chairs, shop counter + shelves), unobstructed walkable paths, correct Y-sorting around tables/counters, zero floating, clipping, or awkward dead space.
