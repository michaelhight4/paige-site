---
title: Kilumen V2 - Project Vault
type: index
version: 1.0
updated: 2026-12-23
tags: [index, kilumen, kilumen-v2, workflow, 2d, creature-battler]
---

# Kilumen V2 - Project Vault

Kilumen V2's own dedicated vault. It **inherits the full 2D Creature Battler & Capture Games rule set** (folders 01-05) and adds Kilumen-specific canon, the V1 audit, the V2 upgrade plan and the `[BOT-DECIDED]` log (folder 06).

**Kilumen V2 is a separate game from Kilumen V1**, so players can compare V1 and V2 side by side. V1 stays untouched.

## Read order for the Kilumen V2 swarm
1. [[06_Kilumen_V2/00 V1 Audit & V2 Upgrade Plan|V1 Audit & V2 Upgrade Plan]] - what V2 must fix and the scope.
2. [[01_Agent_Workflow/00 Agent Ruleset & Operating Loop|Agent Ruleset & Operating Loop]].
3. Your lane note (table below).
4. [[02_World_And_Visuals/02 Color Palette & Value Hierarchy|Color Palette & Value Hierarchy]] - every visual lane reads this; Gary called out the weak 3D feel from colours and shadows.
5. [[05_QA_And_Shipping/01 Playtest QA & Visual Gate Checklist|Playtest QA & Visual Gate Checklist]].
6. [[06_Kilumen_V2/01 BOT-DECIDED Log|BOT-DECIDED Log]] - check before deciding, append after.

## Map of the vault

| Folder | Note | Use it for |
|---|---|---|
| 01_Agent_Workflow | [[01_Agent_Workflow/00 Agent Ruleset & Operating Loop\|00 Agent Ruleset & Operating Loop]] | How agents read, stay scoped, save tokens, log `[BOT-DECIDED]` calls |
| 01_Agent_Workflow | [[01_Agent_Workflow/01 Prompt Templates & Lane Split\|01 Prompt Templates & Lane Split]] | Copy-paste prompts for World/Look, Audio/FX, UX/Systems, QA lanes |
| 02_World_And_Visuals | [[02_World_And_Visuals/01 2.5D World Building & DS-Era Depth\|01 2.5D World Building & DS-Era Depth]] | Elevation, cliffs, pitched roofs, Y-sorting, sightlines, tile-cell centering, whole-square footprints |
| 02_World_And_Visuals | [[02_World_And_Visuals/02 Color Palette & Value Hierarchy\|02 Color Palette & Value Hierarchy]] | **Colour + shadow bible:** hue-shifted ramps, 3-plane volume, two-layer shadows |
| 02_World_And_Visuals | [[02_World_And_Visuals/03 2.5D Furniture Craft & Interior Placement\|03 2.5D Furniture Craft & Interior Placement]] | 2.5D furniture craft, wall-vs-floor anchoring, grid alignment, room layouts |
| 03_Core_Gameplay | [[03_Core_Gameplay/01 Creature Battler & Capture Loop\|01 Creature Battler & Capture Loop]] | Encounters, capture, types, party/storage, progression |
| 03_Core_Gameplay | [[03_Core_Gameplay/02 PC Web Upscaling & HUD Ergonomics\|02 PC Web Upscaling & HUD Ergonomics]] | Widescreen PC/web framing, battle stage, keyboard/mouse/gamepad |
| 04_Audio_And_FX | [[04_Audio_And_FX/01 Music SFX & Combat Juice\|01 Music SFX & Combat Juice]] | Chiptune layering, footsteps, UI sounds, particles, hit-stop, shake |
| 05_QA_And_Shipping | [[05_QA_And_Shipping/01 Playtest QA & Visual Gate Checklist\|01 Playtest QA & Visual Gate Checklist]] | Pass/fail checks before a build is called done |
| 06_Kilumen_V2 | [[06_Kilumen_V2/00 V1 Audit & V2 Upgrade Plan\|00 V1 Audit & V2 Upgrade Plan]] | Kilumen canon, V1 pain points, V2 scope and upgrade plan |
| 06_Kilumen_V2 | [[06_Kilumen_V2/01 BOT-DECIDED Log\|01 BOT-DECIDED Log]] | Decisions made without Gary's input, for audit |

## Kilumen V2 locked direction (summary)
- **Separate game** labelled **Kilumen V2**, beside V1.
- **PC and web only.** Mobile support is cut so V2 can be upscaled.
- **Look and feel:** stronger 3D feel in the 2D placement (DS-era depth as a structure reference only), better placement, cohesive colour and shadows.
- **Priority pain points from V1:** world building, colour harmony and 3D feel from colours/shadows, furniture crafting, interior furniture placement (furniture looking in or on the wall), grid alignment (actors/props on seams instead of inside squares; everything must take up whole squares).
- **Audio:** keep the approved original chiptune style - town **F major 100 BPM**, route **D major 132 BPM**, battle **A minor 152 BPM** - with better sounds and FX.
- **Naming:** town tournaments are "**{town} Games**" (for example **Aurelith Games**).
- **Benchmark:** classic DS-era creature RPGs for placement, depth and feel; structure only, all art/audio/names original.
- **Slow progression is intentional** in Kilumen; do not "fix" pacing without a logged decision.

## Repo copy notes (swarm setup, Dec 23, 2026)
- This folder is the repo copy of `C:\cc_kilumen_v2_1223\kilumen_v2_vault\` (synced 3:25 PM CT).
- Earlier starter notes are kept in `setup_starter/` (00 Index, 01 Ruleset, 02 World_Color_Furniture, 03 Audio_FX_Juice, 04 V1_to_V2_Changelog, lane1_log, lane2_log, lane3_log). Lane logs are `lane1_log.md`, `lane2_log.md`, `lane3_log.md` in this folder. Each lane appends its `[BOT-DECIDED]` entries to its own lane log (avoids merge collisions on the shared `06_Kilumen_V2/01 BOT-DECIDED Log.md`); Lane 3 consolidates them at integration.
- Added after the vault was written (Gary, 3:22 PM CT): base-only collision - trees, buildings/roofs, signs, lampposts, pillars and tall furniture collide ONLY on their grounded base footprint squares, never on upper overhang; players can walk behind roofs, canopies, signs and tall props; strict Y-sorting by baseFootY draws the overhang over the player when behind and under when in front, with a subtle silhouette/fade deep behind tall roofs/canopies.
- `kilumen-v2/V2_UPGRADE_LOG.md` is the running upgrade log.
