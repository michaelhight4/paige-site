# Lane 105 notes: lane 103 merged into the lane 101 line (branch cc/hs-lane105-lane101-103-merge-1225)

Cut from lane 101 at bd2472e20. Merged: cc/hs-lane103-storm-overlap-1225 at 98da52efe. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Lane 102 (lane 98) is another lane's and is not in.

## In short
- From lane 103 (2D): the storm text lies on no bubble or name while the table shakes. Where there is no room for the swing the shake stops and the bubbles make way at once.
- From lane 101, unchanged: whole names on words and emojis in 3D on low phones, the clock of kept words.
- Version value `20261225ms105` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge: `putText`, `layoutPopups`, `calmStorm` | merged by itself, all of lane 103's change is in |
| Bridge: `layoutBubbles` | lane 101's. The early return for `.hs-storm-shake` is still there |
| Bridge and `index.html`, version value | the only conflict: one new value |
| `overlaps.cjs`, `README.md` | lane 103's, merged by themselves |

Apart from the version value, the difference to lane 101 in `heapstorm` and `tools` is exactly lane 103's change.

`calmStorm` places the bubbles a second time in the frame that stops the shake. Read through together with lane 99's clock of kept words: the clock runs by itself, so nothing is counted twice.

## Checks (headless Chromium, processor at up to 100% with other lanes)
All 105 set-ups were run on the merged code.

| Check | First run | Repeated |
|---|---|---|
| `overlaps` (16 sizes, 28 cases each, with `storm-frames`) | passed | |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed | |
| `take` (26 set-ups) | passed | |
| `tv` (10 sizes) | passed | |
| `dock` (44 set-ups) | 40 passed, 4 did not | all 4 passed |

What did not pass in `dock` in the first run:

| Set-up | Fault | Repeated |
|---|---|---|
| `568x320x7x1xend`, `844x390x9x1xswap1` | timeout in the start menu, nothing was checked | passed 1 of 1 each |
| `568x320x9x1xend2D` | "2D bubbles after round end: only 6 bubbles" | passed 3 of 3 |
| `568x320x9x0xend` | "3D long names swap, reveal and GIFs": 8 of 9 bubbles seen, the last one opens after 8.5 s | passed 3 of 3 |

- The cause of the last two was not looked for. Lane 103 changes nothing in the table view, so the 3D one is not from it. For the 2D one that is not shown: it is new in the notes, and it was not run on lane 101 for comparison.
- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Decisions
- [BOT-DECIDED] The branch was there already, at bd2472e20 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225ms105`.
- [BOT-DECIDED] How to run the checks? Options: script after script, or every set-up as its own process. Began with the first and stopped it. Seven set-ups that had finished count (`dock` 360x640, `overlaps` at six sizes), the other 98 ran eight at a time, the repeats six at a time.
- [BOT-DECIDED] Port 5405 was wanted by lane 104 too, whose checks there reached this lane's server. Options: stay, or move. Moved to 5531 and told that session that its results from 5405 do not count.
- [BOT-DECIDED] The two single `dock` faults? Options: search for the cause, or repeat and note. Repeated three times each and noted: they did not come back.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The two single `dock` faults above. To repeat: `ONLY=568x320x9x1xend2D node dock.cjs <port>`, `ONLY=568x320x9x0xend node dock.cjs <port>`.
- The other leftovers of lanes 101 and 103 still hold.

## Merging
- With the line of lanes 98, 102 and 104: the version value will clash in all 13 places. Take one new value for all and keep `MODEL_V`.
- Bridge: keep `putText`, `layoutPopups` and `calmStorm` from here, and the early return for `.hs-storm-shake` in `layoutBubbles`.
- Then run `dock`, `overlaps`, `open_seats`, `take` and `tv`. Give every lane its own port and look at the version value on the page first: `serve.cjs` of a second lane on the same port ends, and its checks test the first lane's code.
