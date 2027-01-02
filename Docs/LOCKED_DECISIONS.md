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
