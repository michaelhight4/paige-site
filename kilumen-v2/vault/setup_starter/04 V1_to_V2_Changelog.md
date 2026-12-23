# Kilumen V2 — 04 V1 to V2 Changelog

Base (setup, Dec 23, 2026):
- `kilumen-v2/` created as a clean copy of `kilumen/` (V1 v0.2.115-alpha) on branch `feat/kilumen-v2-base`.
- Branded `<title>Kilumen V2</title>`; manifest name "Kilumen V2", id/start_url/scope `/kilumen-v2/`; canonical and icon paths point to `/kilumen-v2/`.
- Save isolation: localStorage prefix `kilumenv2::` shim in `index.html`; IndexedDB `kilumenv2-keyval-store`; SW caches `kilumenv2-*`; cloud save off by default.
- [BOT-DECIDED] Cloud save in V2 — options: share V1's per-account `kilumen_saves` row (risk: V2 overwrites V1 cloud save), add a new table (needs Supabase change), disable by default — chose disabled by default (`?cloudsave=1` opt-in for testing only).
- [BOT-DECIDED] localStorage isolation — options: rename every key constant (easy to miss keys), prefix via shim — chose a shim in V2 `index.html` that prefixes all localStorage get/set/remove keys with `kilumenv2::` (Supabase `sb-*` auth tokens left shared so sign-in works).

Lane entries are appended by Lane 3 at integration from `lane1_log.md`, `lane2_log.md`, `lane3_log.md`.
