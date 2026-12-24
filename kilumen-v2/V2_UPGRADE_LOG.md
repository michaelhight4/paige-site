# Kilumen V2 — Upgrade Log

Running log of the Kilumen V2 upgrade. Decisions made without Gary's direct input are tagged `[BOT-DECIDED]` with the question, options considered, and choice.

## Setup (Dec 23, 2026)
- Created `kilumen-v2/` as a separate copy of V1; V1 `kilumen/` untouched.
- Isolation and branding applied (see `vault/04 V1_to_V2_Changelog.md`).
- [BOT-DECIDED] Repo checkout on OmenGG — options: full clone of paige-site (multi-GB history), sparse partial clone — chose sparse partial clone (`--filter=blob:none`, paths kilumen, kilumen-v2, games, assets) to save time and disk; full history of those paths is present.
- [BOT-DECIDED] Lane logging — options: all lanes write `V2_UPGRADE_LOG.md` (merge conflicts), per-lane logs — chose per-lane logs `vault/laneN_log.md`, merged by Lane 3 at integration.
- Scope from Gary: PC/web only, no mobile support in V2; DS-era 2.5D placement principles with 100% original assets; hue-shifted shading, 3-plane volume, two-layer shadows, figure-ground control; interiors furniture anchored on the floor in front of the baseboard.

## Lane logs
- `vault/lane1_log.md` — 3D look, world building, color, interiors
- `vault/lane2_log.md` — audio & FX
- `vault/lane3_log.md` — UX, feel, V1 gaps, site integration
