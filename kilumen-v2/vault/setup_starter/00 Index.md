# Kilumen V2 — Dedicated Vault (00 Index)

Kilumen V2 is a **separate game** at `/kilumen-v2/`, built beside Kilumen V1 (`/kilumen/`) so players can compare V1 and V2 side by side.
**V1 `/kilumen/` is read-only for every lane. Never edit, move, or delete anything under `kilumen/`.**

Every Claude Code lane reads this vault before working and logs its work back into it.

## Pages
- [[01 Ruleset]] — standing rules, platform scope, isolation, licensing, commit rules
- [[02 World_Color_Furniture]] — 2.5D look, world building, color theory, shadows, interiors & furniture
- [[03 Audio_FX_Juice]] — music identity, SFX, visual FX and game feel
- [[04 V1_to_V2_Changelog]] — what changed from V1 to V2 (lanes append here)
- [[../V2_UPGRADE_LOG]] — running upgrade log with `[BOT-DECIDED]` entries

## Source material to study
- Kilumen design docs: `kilumen-v2/design/` (copied from V1 `kilumen/design/`: HALL_LAYOUTS, HALL_OVERHAUL, HABITAT_SPREAD, ENCOUNTER_HABITATS, REGIONS_78_PLAN, SPORTS_EVENTS_PLAN, regions56/, regions78/, seaport/, overnight_gd/)
- Kilumen tools notes: `kilumen-v2/tools/furniture_perspective/README.md`, `kilumen-v2/tools/furniture_v2/BUILD_REPORT.txt`, `kilumen-v2/tools/FREE_TOOLS_2.md`
- Companion vault being built by another worker (read if present, copy useful rules in): `C:\cc_kilumen_v2_1223\kilumen_v2_vault\`
- Gary's Obsidian Game Development vault (if reachable on this PC): search for world-building, color, 2.5D furniture, audio/FX and QA notes; never modify it.

## Lanes (isolated worktrees, merged later)
| Lane | Branch | Worktree | Owns |
|---|---|---|---|
| 1 — 3D Look, World Building, Color & Interiors | `feat/kilumen-v2-3d-look` | `C:\cc_kilumen_v2_1223\wt_3d_look` | rendering, maps, props, buildings, interiors, furniture, lighting, palette |
| 2 — Audio & FX | `feat/kilumen-v2-audio-fx` | `C:\cc_kilumen_v2_1223\wt_audio_fx` | `src/audio/`, `audio/`, FX modules, particles, battle juice |
| 3 — UX, Feel, V1 Gaps & Site Integration | `feat/kilumen-v2-ux-gaps` | `C:\cc_kilumen_v2_1223\wt_ux_v2_gaps` | UI/HUD/menus, input, movement feel, mobile removal, branding, `games.html`/`games.js`, vault upkeep |

To avoid collisions each lane keeps its own lane log: `kilumen-v2/vault/lane1_log.md`, `lane2_log.md`, `lane3_log.md`. Lane 3 merges them into `V2_UPGRADE_LOG.md` and `04 V1_to_V2_Changelog.md` at integration.
