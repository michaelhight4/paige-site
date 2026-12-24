# Lane 3 notes: gameplay, bot pacing, reconnect/sync, QA

## Patches to the built bundle (`heapstorm/assets/index-CCs6m37o.js`)
There is no source for this code in the repo, so each is a small in-place edit. If the bundle is ever rebuilt, port these to the source.

| # | Problem | Change |
| --- | --- | --- |
| 1 | Colour Roulette could flip 24 cards | Stops after 20 flips; card text says so |
| 2 | A hung request blocked every later action | Room API requests time out after 12s |
| 3 | A seat with a second live connection was handed to a bot when the old one dropped | Re-checks presence before reporting a disconnect (player and table screens) |
| 4 | A late poll could roll the table back, or reopen a game after leaving | Snapshots older than the one on screen are ignored |
| 5 | Refreshing online mid-hand landed on the Join form | Rejoins automatically with the saved token; retries through an outage; the Rejoin button survives network errors |
| 6 | Returning to the tab/network waited up to 5s; a sub could keep your seat | Resyncs at once, and re-joins (same call as the Join button) if a sub holds your seat |
| 7 | Every client ticked the bots at the same moment, so online bots could move twice as fast | Clients are staggered by 0.9s (max 1.8s); the others act as fallback |
| 8 | Play moved on too fast after a STORM call or catch | Uses the longer "action" pause |
| 9 | "Your turn" popup stuck if you played a 7 within 1.85s | Popup clears on the next phase |
| 10 | Vs bots: simultaneous actions could overwrite each other, and Quit could be undone by a bot turn in flight | Local room operations run one at a time; nothing saves after Quit |

## Other changes
- `storm-vfx.css`: in 3D the canvas covered the hand-swap picker, Take +N, stack total and round-end panel. **Playing a 7 in 3D left the turn stuck.** These now show above the canvas. Stack labels stay on one line on phones.
- `index.html`: `?v=20261224q` on the bundle (it had none) and on `storm-vfx.css`.

## Decisions
- [BOT-DECIDED] Roulette cap: what happens at 20 flips with no match? Options: keep flipping, let the player pick again, end the turn. Choice: end the turn; the named colour stays active.
- [BOT-DECIDED] Wild Reverse Draw 4 with 2 players leaves the +4 on the player who played it. Options: change it to hit the opponent, leave it. Choice: leave it, because the in-game card text says "(in 2-player, you)" on purpose. Gary may want to confirm.
- [BOT-DECIDED] 3D prompts: fix in lane 1's 3D files or in this lane's CSS? Choice: `storm-vfx.css`, so no lane edits another's files.
- [BOT-DECIDED] Bot pacing online: one elected client or staggered clients? Choice: staggered, so bots keep moving if the first client disappears.
- [BOT-DECIDED] Refreshing a vs-bots game: auto-resume or the menu's "Resume bots game" button? Choice: keep the button; it already restores the exact hand.
- [BOT-DECIDED] QA screenshots: commit or ignore? Choice: git-ignore, because this folder is part of the deployed site.

## For other lanes (not edited here)
- **Store wording:** the Store has a "3D Characters" tab, and its panel says "3D Chibi Characters", "Sit at the 3D table" and "3D version of..." (`3d/heapstorm-3d-bridge.js`). This breaks hard rule 3.
- **Phone HUD:** at 390px wide the Quit button is off screen (centre x = 421), because the Host Table BG and portrait buttons fill the bar (`host-bg/`, `portraits/`).
- **3D phone:** emote / sort / log buttons sit on top of the hand cards; with 4 opponents the name badges overlap (`3d/`).

## Needs checking against the live server
- The server runs its own copy of the rules. The roulette cap here covers vs-bots games only; **online rooms need the same cap in the server function.**
- Seat reclaim (6) assumes the server's `join` returns a subbed seat to its owner. It was only tested against the mock.
