# Kilumen V2 — 01 Ruleset

## Goal
A complete upgrade of Kilumen labeled **Kilumen V2**, shipped as a separate game next to V1 so people can see the V1 vs V2 difference. Better placement and look, a real 3D feel to the 2D placement, better sounds and FX, and everything missed in V1.

## Hard rules
1. **Never touch `kilumen/` (V1).** Only edit `kilumen-v2/` (plus `games.html`, `games.js`, and a new `games/kilumen-v2.html` for the site listing — Lane 3 only).
2. **PC and web only.** Gary (Dec 23, 2026, 3:15 PM CT): completely cut mobile support from Kilumen V2 — remove mobile touch controls / on-screen D-pads, portrait / turn-sideways gates (`#rotate`, `src/landscape.js` mobile path), and low-end mobile compromises. Design viewport, camera zoom, HUD, menus, battle screen and controls for desktop/widescreen browsers (1280x800 up to 1920x1080+), keyboard + mouse + gamepad. Use the full desktop canvas so the 2.5D world, interiors and battle framing breathe.
3. **100% original assets.** Gary wants the DS-era look and feel of classic creature-battler games (Gen 4/5 era: pitched roofs, ledges, route sightlines, battle stage framing, snappy movement/UI). Study the *principles* only. Do NOT rip, extract, download or copy any copyrighted ROM assets, sprites, tiles, maps, or audio. Keep Kilumen's own art, code and audio.
4. **Naming:** sports events keep `"{town} Games"` naming (e.g. "Aurelith Games"). Never "Olympics" or "Kilumpic Games" in player-visible text. (V1 still has placeholder "Olympics" strings in `src/sports/olympics_strings.js` — fix them in V2 only.)
5. **Music identity:** keep the approved chiptune direction — town F major 100 BPM, route D major 132 BPM, battle A minor 152 BPM — while upgrading sound quality, mixing and SFX.
6. **Online:** preset quick-chat only if online features are present; no free-text chat.
7. **Isolation from V1 (already set up on the base branch; keep it):** `<title>Kilumen V2</title>`; manifest name/id/scope `/kilumen-v2/`; localStorage keys prefixed `kilumenv2::` by the shim in `kilumen-v2/index.html`; IndexedDB database `kilumenv2-keyval-store`; service worker caches `kilumenv2-*`; cloud save OFF by default (shared `kilumen_saves` row with V1). Do not undo these.
8. **Decisions:** make smart design calls instead of stalling. Record each one as `[BOT-DECIDED] question — options considered — choice` in your lane log.
9. **Commits:** commit small clean chunks locally on your lane branch. Never push, never deploy, never add remotes. No AI/bot signatures in commits.
10. **Quality:** keep existing Kilumen tests passing where they still apply (`node --test tests/*.test.mjs` from `kilumen-v2/`; tests that assert mobile behavior may be updated for the PC-only scope — note it in the lane log). Take before/after screenshots at 1280x800 and 1920x1080 into `kilumen-v2/shots/v2_<lane>/` when you change visuals.
11. **Performance:** keep 60 fps on a desktop browser; V2 may spend more on lighting, shadows and particles than V1, but must degrade gracefully (settings toggle) rather than stutter.
