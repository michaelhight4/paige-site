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
