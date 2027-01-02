# Locked decisions

Do not revert or regenerate anything listed here.

## Heapstorm: one colour set (Gary, Jan 1 2027)

Heapstorm uses exactly four card colours, with one id, one name and one colour code each:

| id | name | code |
|---|---|---|
| red | Red | #e53935 |
| blue | Blue | #1e88e5 |
| green | Green | #2e9e4f |
| yellow | Yellow | #f4b400 |

- Defined once: `supabase/functions/heapstorm-api/colors.ts` (server) and `heapstorm/colors.js` (browser, same table, loaded first).
  Everything else (cards, buttons, pickers, logs, rules text, bots, VFX, the 3D table, the Blast launcher's Red/Yellow) reads from that table.
- CSS colour classes are `.red/.blue/.green/.yellow`; shades are mixed from the base code only (`color-mix`).
- The old second palette (ids coral/teal/violet/amber and their stand-in codes) is retired. Those ids are accepted on input only,
  in one normaliser per side, so older app builds and stored rooms keep working. The server never sends them.

## Heapstorm: minimum app version for online play (Gary, Jan 2 2027)

- heapstorm-api answers `GET /config` (also `/health` and `/`) with `min_app_version` and `latest_app_version`.
  Both come from the function secrets `HEAPSTORM_MIN_APP_VERSION` (default `1.1.0`) and `HEAPSTORM_LATEST_APP_VERSION`
  (defaults to the minimum), so they change without a code change. Logic: `supabase/functions/heapstorm-api/version.ts`.
- Apps report `app_version` + `platform` (body, query, or `x-heapstorm-version` / `x-heapstorm-platform` headers).
  Creating a room, browsing public lobbies and joining a room from an app below the minimum fails with HTTP 426 and
  `code: "UPDATE_REQUIRED"`. A caller that names no platform and no version is the browser game, which always counts as current.
- Play inside a room already joined is never interrupted by the check.
