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
  Both come from the function secrets `HEAPSTORM_MIN_APP_VERSION` (default `1.0.0` for now; raise to 1.1.0 once 1.1.0 is live in the stores) and `HEAPSTORM_LATEST_APP_VERSION`
  (defaults to the minimum), so they change without a code change. Logic: `supabase/functions/heapstorm-api/version.ts`.
- Apps report `app_version` + `platform` (body, query, or `x-heapstorm-version` / `x-heapstorm-platform` headers).
  Creating a room, browsing public lobbies and joining a room from an app below the minimum fails with HTTP 426 and
  `code: "UPDATE_REQUIRED"`. A caller that names no platform and no version is the browser game, which always counts as current.
- Play inside a room already joined is never interrupted by the check.

## Heapstorm: auto tournaments (Gary, Jan 2 2027)

- The server opens a free public tournament every **6 hours** (Gary changed it from 4 to 6), on the hour in UTC.
  Slots are made by heapstorm-api `POST /cron/auto-tournaments` (`supabase/functions/heapstorm-api/autotourney.ts`),
  called every minute by pg_cron on the tournament database (Heapstorm-Unity `tools/tournaments`, migration
  `20270108000100_hst_auto_tournaments.sql`). Calling it twice is harmless.
- Sign-up opens before each start (default 6 hours). At the start, empty seats fill with bots from the online-room bot
  (`bot.ts`), so a tournament runs with one real player. Nobody signed up: cancelled.
- Payout, winner only: **10 coins** if they beat at least one real player during the tournament, **5 coins** if every
  opponent was a bot. Bots never get coins. Fixed in `hst_auto_coins` (database) and mirrored in `autoPrize` (server).
  A win over a player counts only when both players reported it (or staff entered it).
- Result screens state the coins and why: "+10 coins" / "+5 coins (bot table)".
- Gary's hand-made tournaments (exclusive prizes, set payouts) are unchanged and stay manual.
## Heapstorm: your hand keeps its order during your turn (Gary, Jan 2 2027)

Players saw cards switch places mid-turn. The rule for every client (web 2D, web 3D, Android/PC app):

- The hand's screen order is kept by card id. During your turn cards never change places on their own:
  cards that leave close up, new cards (draws, stack hits, Gary flips) go on the right end.
- Sorting (by colour, or playable first) happens only between turns, at the start of your turn, or when the
  player changes the sort. Never while a card is pressed, pointed at or picked with a controller.
- The card under the mouse or finger stays the same card while it is still in the hand.
- A tap or click plays the card the player pressed, by card id. A press that ends on a different card plays
  nothing, and a card that has left the hand is refused instead of playing whatever sits there now.
- Web: `hsHandOrder` / `hsHandGlide` in `heapstorm/assets/index-CCs6m37o.js` (marked HS_HAND_ORDER_V1),
  enforced by `heapstorm/tests/hand-order.test.cjs`.
