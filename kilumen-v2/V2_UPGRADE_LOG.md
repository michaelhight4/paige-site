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

## Lane 3: UX, feel and site (Dec 23, 2026)
- PC only: touch controls, rotate gate and phone layouts removed.
- Movement without stutter or lost presses, in-between frames, camera stops at map edges.
- Desktop menus, turn-based and real-time battle HUDs that never cover a creature, "{town} Games" naming, V2 logo.
- Site: V2 card beside V1 in `games.html` and `games.js`, details page `games/kilumen-v2.html`.
- New Storage, name entry, Controls and Save files screens; every panel works by keyboard and gamepad.
- Battles: a deck behind the message row; creatures stand on their painted spots with no zoom, from 1280x720 to 4K.
- Change keys screen; menus, Feeds, rail and town panels grow with the window; prompts name the button of the device in use.
- Walk-behind and base-only collision come from Lane 1. Open items for Lanes 1 and 2, merge steps and decisions: `vault/lane3_log.md`.
