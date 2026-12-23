---
title: Playtest QA & Visual Gate Checklist
type: checklist
tags: [qa, playtest, checklist, visual-gate, evidence]
---

# Playtest QA & Visual Gate Checklist

Back to [[00 Index]]. Rules: [[02_World_And_Visuals/02 Color Palette & Value Hierarchy|Colour bible]], [[02_World_And_Visuals/03 2.5D Furniture Craft & Interior Placement|Furniture & interiors]], [[02_World_And_Visuals/01 2.5D World Building & DS-Era Depth|World Building]].

## How to run
1. Run the whole list before showing a build to the owner and before every publish. For small changes, run at least the touched sections.
2. Tick only with evidence: screenshot path, test name with PASS, or audit file. Mark N/A with a reason.
3. Capture at 1280x720, 1920x1080 and 2560x1440; include day and night.
4. Fix, re-run, report: passed, still failing, evidence paths. Never report "done" with an unlisted failure.

## A. Colour, value and 3D feel
- [ ] Grayscale check: top / front-side / undercut planes of buildings, cliffs, trees and furniture separate clearly. ([[02_World_And_Visuals/02 Color Palette & Value Hierarchy|Colour bible]] section 2)
- [ ] No pure black shading, no pure white highlights; ramps are hue-shifted.
- [ ] Contact AO + cool-tinted cast shadow under every standing object and actor; no grey/black shadows.
- [ ] All shadows fall down-right (single top-left light).
- [ ] Ground is calmer (lower saturation, tighter value range) than characters, creatures, NPCs, doors and interactables.
- [ ] Furniture colours are distinct from floor and wall colours.
- [ ] Prop-vs-ground contrast checked per placement.
- [ ] Time-of-day grade consistent; new art checked in all phases.
- [ ] Anti-pattern table reviewed with zero open failures.

## B. 2.5D world building
- [ ] Elevation changes show lip + face gradient + base shadow.
- [ ] Buildings show roof planes, eave line, shaded side, wall-base darkening.
- [ ] Y-sorting correct for tall grass, trees, roofs (screenshots in and below grass).
- [ ] Landmark visible from each entrance; paths guide the eye.
- [ ] No tile seams ("panel lines") at 3x crop.
- [ ] NPCs clustered naturally, not in rows; no clipping into buildings or props; feet on the ground.
- [ ] Grid-fit collision passes; one-tile gaps walkable.

## B2. Tile-cell centering and grid alignment
- [ ] Toggleable tile grid debug overlay exists and can be turned on in game.
- [ ] Overlay screenshots (town, route, interior) attached.
- [ ] Player, NPCs and follower creatures stand at tile centre `(tx + 0.5) * TILE` horizontally, feet grounded at `(ty + 0.88 .. 0.95) * TILE`; they step centre to centre.
- [ ] No actor straddles a tile seam (`tx*TILE`, `ty*TILE`) when idle.
- [ ] Every 1x1 or WxH prop/furniture piece sits inside its exact integer cell(s); zero half-tile seam drift.
- [ ] Collision cells match the cells the art occupies.
- [ ] **Strict whole-square footprints:** every prop, chair, plant, table, bed, shelf and counter occupies an exact integer number of squares (1x1, 2x1, 1x2, 2x2); base fits cleanly inside them and never bleeds into or blocks extra adjacent tiles.
- [ ] Tall pieces overhang only UPWARD over the north wall/back tile, never sideways or downward into walkable squares.

- [ ] **Base-only collision:** trees, buildings, lamps, signposts, fences and tall furniture collide only on their grounded base squares, never on the upper overhang.
- [ ] **Walk-behind depth:** player and NPCs walk behind roofs, canopies, fences, signs and tall furniture; Y-sort by `baseFootY` draws the overhang in front of actors behind and behind actors in front (screenshots of both).

## C. Furniture and interiors
- [ ] Every furniture piece uses the shared ~35 degree lean, top + front (+ side) planes.
- [ ] Top face at least 25% lighter than front in grayscale.
- [ ] Tabletop / surface detail present; large surfaces calm.
- [ ] **Wall-vs-floor anchor:** baseboard seam `floorTopY` visible; floor-standing furniture base on floor row forward of baseboard; upper body overlaps lower wall/baseboard; contact shadow on floor + soft back shadow on wall.
- [ ] **No furniture looks in the wall or on the wall.**
- [ ] Wall-mounted props only above the baseboard, wall drop shadow, no floor footprint.
- [ ] Collision equals floor footprint; player can stand directly in front of furniture without an invisible gap.
- [ ] Walk paths from door to interactables, stairs and NPCs clear.
- [ ] Clusters, not rows; each room has a purpose and personal details.
- [ ] Stairs run along a wall into an opening with a rail.
- [ ] No outdoor terrain tiles indoors.
- [ ] At least one animated detail in lived-in rooms; paused under reduced motion.

## D. Gameplay loop
- [ ] Explore -> encounter -> battle -> capture/defeat -> XP -> party/storage -> heal -> progress works start to finish.
- [ ] Encounters only on movement in encounter terrain; free steps after encounters; empty party never triggers wild battles.
- [ ] Habitat tables fit their locations and are never empty.
- [ ] Capture chance responds to HP, status and item tier; full party sends captures to storage with a message.
- [ ] Type matchups shown with icons/text plus colour.
- [ ] Party reorder works with mouse, keyboard and gamepad.
- [ ] Storage: move, filter, release with confirmation.
- [ ] Save/load keeps HP, energy, status and moves.
- [ ] Story gates tested blocked and cleared.

## E. PC / web and HUD
- [ ] Crisp integer scaling; no shimmer or sub-pixel jitter.
- [ ] HUD anchored, never covering player, creatures or dialogue.
- [ ] Text contrast at least 4.5:1.
- [ ] Keyboard, mouse and gamepad each complete the core loop.
- [ ] Every menu closes with Esc/Back and has a visible close control.
- [ ] Settings: music/SFX volume, reduced motion.

## F. Audio and FX
- [ ] Music loops gapless; area music matches direction.
- [ ] Loudness within targets.
- [ ] Footsteps per terrain; UI sounds for confirm/cancel/error.
- [ ] Hits show flash, hit-stop, particles, SFX; shake scaled and pixel-snapped.
- [ ] No flashing faster than ~3 Hz; reduced-motion variants exist.

## G. Originality and legal
- [ ] No copied art, layouts, names, text or signature animation sequences.
- [ ] Blocked reference terms absent from player-facing text.
- [ ] Third-party licences recorded; only shippable licences used.

## H. Playtest
- [ ] Play at least 10 minutes with keyboard, then gamepad.
- [ ] Note every moment of confusion, friction or visual flatness with a screenshot.
- [ ] Zero console errors.
- [ ] Ranked fix list handed to lanes.

## Report template
```
Build: <id>  Date: <date>
Passed: <count>  Failed: <count>  N/A: <count>
Failures:
- <check> - <evidence path> - <lane> - <suggested fix>
[BOT-DECIDED] entries added: <list>
```
