---
title: Kilumen V2 - V1 Audit & V2 Upgrade Plan
type: project
tags: [kilumen, kilumen-v2, audit, upgrade-plan, lore]
---

# Kilumen V2 - V1 Audit & V2 Upgrade Plan

Back to [[00 Index]]. Decisions: [[06_Kilumen_V2/01 BOT-DECIDED Log|BOT-DECIDED Log]].

## 1. Goal (Gary, Dec 23, 2026)
- A **complete upgrade** of Kilumen: better placement and look, more of a **3D feel to the 2D placement**, better sounds and FX, and anything missed in V1.
- Label it **Kilumen V2** as a **separate game** so people can see the V1 and V2 difference.
- Better look and feel; classic DS-era Pokémon ROMs may be used as reference for placement and feel (structure only, never copy).
- V1 struggled with **world building, colour, placement of furniture, and building furniture**.
- "We really do a shit job at the 3D feel from colors and shadows" - fix colour and shadow volume.
- "Furniture placement looks like it's in the wall or on the wall instead of in front of the wall."
- "Fixing the grid where we walk and things are placed in the squares instead of on the seams." / "everything lines up to take up squares at a time instead of more."
- Optimise for **PC and web only**; cut mobile support to upscale.
- Use what has been learned and logged in the vaults.

## 2. Kilumen canon to keep
- **Creatures:** Kilumen (Kilu). 308 Kilu exist. Player picks a first partner from a starter lineup, then finds more in tall grass. The free starter is asset 1 / Kilindex log 1.
- **Company framing:** the company AI is **RITA** (Resource Inventory and Tracking Assistant); company voice lines are part of the tone.
- **Capture:** capture crystals; the trainer holds the crystal up and it absorbs the creature (no throw-to-catch).
- **Trails:** player-facing "Route" is **"Trail"** (ids like route1 unchanged).
- **Tournaments:** "**{town} Games**" (for example **Aurelith Games**); no Olympics-style wording. Aurelith Games Stadium is the final tower (8 themed floors).
- **Regions/towns:** Brookhollow, Fernwick, Saltmere, Revival Heights, Frostspire, Sunmeadow, Mirefen, Tidewater, Lanternport, Cindervale, Aurelith, Wellspire and others from V1 data.
- **Story:** two endings - Ending 1 credits after the final tower and Ron, then the Wellspire disturbance and Guardian Ondravel; Ending 2 the time-travel rebellion chapter. Regions 5/6 reveal Kilumen are lab experiments.
- **Masters' halls:** trainers as checkpoints along the natural walk, varied facings, hall leader last.
- **Music:** approved original chiptune style - town **F major 100 BPM**, route **D major 132 BPM**, battle **A minor 152 BPM** (Bosca Ceoil or BeepBox).
- **Engine:** Kilumen stays on the web (JavaScript) engine for V2. (A later Unity redo was discussed for the future; not part of V2 unless Gary says so.)
- **Text blocklist:** no PP, shiny, super effective, Pokédex, Poké Ball, Gotcha!, nurse, "evolving!" phrasing, route/routes in player text; never call the endgame top fighters "elite".

## 3. V1 audit - what went wrong and the rule that fixes it

| Area | V1 problem | Fix in V2 | Rule |
|---|---|---|---|
| 3D feel from colour/shadow | Flat shading, weak shadows, objects look pasted on | Hue-shifted ramps, 3-plane volume, contact AO + cool cast shadow, one top-left light | [[02_World_And_Visuals/02 Color Palette & Value Hierarchy\|Colour bible]] |
| Colour harmony | Palettes not cohesive across ground, props and actors | One master palette, calm ground vs loud actors, per-placement contrast | Colour bible sections 4, 7 |
| World building | Flat maps, weak elevation/depth, sparse lived-in detail | Elevation kit (lip/face/base shadow), pitched roofs, Y-sorting, landmarks, clustered set dressing, ambient life | [[02_World_And_Visuals/01 2.5D World Building & DS-Era Depth\|World Building]] |
| Building furniture | Furniture flat or front-on, inconsistent viewpoint, weak top faces | Shared ~35 degree lean, top/front/side planes, top at least 25% lighter than front, tabletop detail, outline + contact baseline | [[02_World_And_Visuals/03 2.5D Furniture Craft & Interior Placement\|Furniture]] section 1 |
| Furniture placement | Furniture looks in the wall or on the wall instead of in front of it | Wall-vs-floor anchor rule: baseboard seam `floorTopY`, base on floor row, upper body overlaps lower wall, contact + back shadow; wall props only above baseboard | Furniture section 2 |
| Grid alignment | Walking and placement land on seams; pieces bleed into extra tiles | Tile-cell centering (actors at cell centre, feet in bottom of cell) + strict whole-square footprints; tall pieces overhang upward only; grid debug overlay | World Building 7A, Furniture 2A |
| Sounds and FX | Thin SFX, limited impact feedback | Layered SFX, terrain footsteps, full cue list, hit-stop, flash, pixel-snapped shake, particles | [[04_Audio_And_FX/01 Music SFX & Combat Juice\|Audio & FX]] |
| Platform | Mobile constraints limited layouts | PC/web only, widescreen HUD and battle stage | [[03_Core_Gameplay/02 PC Web Upscaling & HUD Ergonomics\|PC/Web & HUD]] |

### Lessons already logged in V1 that V2 keeps
- Depth cues: one top-left light; cast shadow, eave line, wall-base darkening, darker shaded side; cliffs need lip, face gradient, base shadow; actors always have a foot shadow.
- Translucent shadows use the kit shadow colour only, so time-of-day grades handle them; alpha-shadow pixels are not holes.
- One time-of-day grade for everything; palette swaps before the grade; sprite grades keep pale sprites from glowing at night.
- Furniture perspective pass: ~35 degree lean, top at least 25% lighter than front (target 40-80%), drop shadow down-right.
- Interiors: tall bookcases, fridges and cabinets stand in front of the wall band and extend up into it; windows, pictures and clocks go on the wall; stairs run along a wall into an opening with a rail.
- Per-room furniture swaps go on new tile ids on a new sheet, never repainting a shared sheet.
- Grid-fit spacing: strict square grid, collision trimmed to covered squares, one-square gaps walkable, no walking on furniture or seams.
- Interior reuse: shared home designs rotated and recoloured, unique interiors only where story needs them.
- Crisp integer scaling, no sub-pixel jitter, distance-based animation frames, Y-sort order.
- Gapless music loops, loudness checked against targets before review.
- Habitat rules for encounters; save/load keeps HP/status; capture/evolution/heal animations must be original.

## 4. V2 upgrade plan by lane

### World/Look
1. Screenshot V1 towns, trails and interiors at day/night as the baseline.
2. Build a V2 palette from the V1 master palette with hue-shifted ramps per material.
3. Re-shade terrain edges, cliffs, buildings, trees with 3-plane volume and two-layer shadows.
4. Add elevation and sightline landmarks to flat towns and trails.
5. Rebuild furniture to the shared lean with top/front/side planes and detail.
6. Re-anchor every interior piece with the wall-vs-floor rule.
7. Fix grid alignment: actors and props inside whole squares; add grid overlay.
8. Interior lighting: baseboard AO strip, window pools, lamp glows, animated details.

### Audio/FX
1. Keep approved chiptune keys/tempos; improve arrangement, layering and loops.
2. Fill the SFX cue list, terrain footsteps, UI sounds.
3. Add battle juice: anticipation, flash, hit-stop, shake, particles per type.
4. Original capture and evolution FX sequences.
5. Loudness pass.

### UX/Systems
1. PC/web widescreen battle stage and HUD.
2. Keyboard/mouse/gamepad parity.
3. Party/storage UX polish, readable type matchups.
4. Remove mobile/touch code paths from V2 only.
5. Save compatibility or import from V1 only if decided.

### QA
1. Run the full QA gate, including colour/3D feel, wall anchor and grid checks.
2. Side-by-side V1 vs V2 screenshots for comparison.

## 5. Separation from V1
- V2 lives in its own folder/build and is presented as its own game.
- Do not overwrite V1 files or assets.
- Keep a V1 vs V2 comparison sheet (same locations, same time of day).
