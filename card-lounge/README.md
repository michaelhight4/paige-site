# 3D Card Lounge

Live: https://paigegames.net/card-lounge/

Play money only. No real-money betting, no cash-out, no purchasable chips.

## Rollout (locked order)

1. **Blackjack — Classic** (live). All cosmetics free.
2. Three Card Poker — Coming Soon.
3. Texas Hold'em — Coming Soon.
4. Tournament Mode — Coming Soon.
5. Slot Machines — Coming Soon.

## Where things live (one job per file)

| File | Job |
|---|---|
| `index.html` | Lobby + table HUD markup |
| `lounge.css` | HUD, lobby, modal styling |
| `main.js` | Controller: lobby, betting, turns, settlement, HUD, borrow, cosmetics |
| `rules-blackjack.js` | Blackjack rules, side-bet paytables, round engine (pure logic) |
| `economy.js` | Classic buy-in, borrow cap, hand-by-hand Net P/L (pure logic) |
| `felt-textures.js` | Procedural 3000x1800 felt with printed paytables, card faces/backs, chips, seat spot layout |
| `scene-3d.js` | Three.js table, shoe, chip tray, cards, chips, seated characters, camera |
| `profile-store.js` | Card Lounge's own `cl_` storage keys, cosmetics catalog |
| `test/blackjack.test.mjs` | Node tests for economy, bet limits, rules and paytables |
| `vendor/three/` | Three.js r170 (MIT), copied from Heapstorm's vendored copy |
| `models/` | Quaternius chibi characters (CC0), copied from Heapstorm |

Future games add `rules-3card.js` / `rules-holdem.js`; tournament adds `modes.js`. Heapstorm files are not modified.

## Locked economy

- Fresh Classic buy-in of 10,000 each time you join.
- Free borrow: `maxBorrow = max(0, 10000 - stack)`. Over-cap requests are rejected, not clamped.
- Net P/L = sum of settled (chips won - chips lost). Buy-ins, borrows and leftover stack never change it.
- Bets 100 min / 1,000 max per bet. Double and split are each their own bet.

## Tests

```
node --test card-lounge/test/blackjack.test.mjs
```

No AI use: see [NOTICE-AI.txt](./NOTICE-AI.txt) for the copyright and AI-use restrictions.
