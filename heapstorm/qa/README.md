# Heapstorm: No Quarter - automated QA

Serves this worktree on `127.0.0.1:5313`, drives one headless Chromium and prints PASS / FAIL / WARN lines plus a summary.
Exit code: `0` all passed, `1` something failed, `2` setup problem.

```
# once, OUTSIDE the repo (never commit node_modules)
mkdir C:\cc_heapstorm_swarm\scratch_lane3 && cd C:\cc_heapstorm_swarm\scratch_lane3 && npm i --no-save playwright

# from the worktree root
set QA_PLAYWRIGHT_DIR=C:\cc_heapstorm_swarm\scratch_lane3
node heapstorm/qa/heapstorm_qa.mjs                    # everything
node heapstorm/qa/heapstorm_qa.mjs --suite=online     # one suite (comma-separate for more)
node heapstorm/qa/heapstorm_qa.mjs --grep=roulette    # by test name
node heapstorm/qa/engine_qa.mjs                       # rules and bot AI only, no browser
```

Options: `--port=5313`, `--jobs=4` (page budget; 3D pages count double, lower it on a busy machine), `--strict` (warnings also fail).

| Suite | Covers |
| --- | --- |
| `engine` | Draw stacks, Reverse bounce (incl. 2 players), 0 / 7, roulette cap 20, STORM catch, fresh deck, crypto shuffle, 240 full bot games, banned words |
| `tables` | 2D and 3D tables with 2-6 opponents, playing and drawing in 3D |
| `prompts` | Stack total, optional Take +N, hand-swap picker, round-end panel: 2D/3D on desktop, phone and landscape |
| `features` | Emotes, host background, WebGL disposal (desktop + 390x844), rotation, STORM effect, card inspector, Store descriptions |
| `pacing` | Bot turn spacing, refresh mid-hand, Quit, "Your turn" popup |
| `online` | Refresh, outage, duplicate connection, host drop and return, 3-client bot pacing, late polls, background/emote sync |

Every browser test also fails on console errors, page errors and HTTP 4xx/5xx it did not cause on purpose.
Screenshots go to `shots/` (git-ignored); a failing test saves `FAIL_<name>.png`.
`WARN` marks known problems in files owned by other lanes.

## Limits

- No live service is contacted. Online tests use `lib/server.mjs`, an in-memory room API running the engine extracted from the shipped bundle,
  plus a fake realtime socket. The `disconnect`, seat-reclaim and `hostbg` endpoints are **assumptions**: the real server source is not in this repo.
- Rendering is software-only, so 3D frame rate is not measured.
- `lib/engine.mjs` finds the engine by text markers. If a rebuilt bundle moves them it stops with a clear error.
