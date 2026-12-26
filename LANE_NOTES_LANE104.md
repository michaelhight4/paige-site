# Lane 104 notes: lane 102 merged into the lane 101 line (branch cc/hs-lane104-lane101-102-merge-1225)

Cut from lane 101 at bd2472e20. Merged: cc/hs-lane102-lane98-99-merge-1225 at ba5a45fe3 (it holds lanes 91, 93, 95 and 98). Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Not in: the fix for storm text on two bubbles (another lane's).

## In short
- From lane 101: in 3D on phones up to 350 px high an emoji carries the player's whole name beside it when no panel is open, also one of 24 capitals (lane 100).
- From lane 102: `dock` counts words that a bot's own newer words replace, and waits up to 15 seconds for words to end (lanes 91, 93).
- In both already: words carry the whole name with or without a panel (lanes 97, 99).
- Version value `20261225mg104` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge (1 place) and `index.html` (12), version value | clashed; one new value |
| Bridge, `nameLabels` and `layoutBubbles` | merged by itself: all of it is lane 101's, lane 102 had changed nothing there |
| `dock.cjs` | merged by itself. From lane 101: `turns(name, kind, few, limit, emoji)`, `bub('emoji')`, `V.length`, the case with emojis and names in capitals. From lane 102: `replaced`, `newer(seat)`, 15 seconds in `wordsEnd`, the rules in `again` and `end` |

Compared by changed lines: in all three files the result differs from each lane by exactly the other lane's change (version value aside). The conditions that both notes name for `layoutBubbles` are there: `whole` for words always and for emojis only without a panel, `cutName` for words beside a panel only, the `wait` line, `hsFirst` also for a bubble without room for its name.

## Checks (headless Chromium, final code, every set-up as its own job, up to 12 at a time; processor at 85 to 100%, other lanes were working too)
| Check | First run |
|---|---|
| `dock` (44 set-ups) | 42 passed |
| `overlaps` (16 sizes) | all passed |
| `open_seats` (1 to 9 opponents, 13 sizes, 702 cases) | all passed |
| `take` (26 set-ups) | 25 passed |
| `tv` (10 sizes) | all passed |

| Failed once | What | Repeated |
|---|---|---|
| `dock`, 568x320, 6 opponents, `2D` | 2D to 3D GIFs, then an emoji: "emoji not shown" (known from lanes 89, 92, 98); round end alone: "layout does not come to rest" (known from lanes 54 and 91) | 3 of 3 passed |
| `dock`, 568x320, 8 opponents, safe areas, `end2D` | 2D to 3D GIFs together with emojis: "a bubble changes size 3 times" (limit 2; known from lanes 65, 69, 91) | 3 of 3 passed |
| `take`, 320x568, 9 opponents, 2 cards | the start menu did not open in time, nothing was measured | 3 of 3 passed |

- The causes of the two `dock` faults are not known. They come and go, and the busy processor may play a part; neither is proven. Lanes 101 and 102 were not run beside this one to compare.
- No limit in a check was changed.
- Not run: `hand`, `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. The 3D scene (`heapstorm-3d.js`) and the models are as in both lanes. Not tested: a real phone, Safari, online matches. No pictures were looked at or kept.

## Running checks beside other lanes
`serve.cjs` ends when its port is taken, and the checks then test whatever answers there. That happened here: `overlaps` and `take` first ran against lane 105's server on port 5405. That lane noticed it; the run was stopped before a set-up had finished, and both lists were run from the start on a port of this lane's own. Before a run, look whether the page on your port has your version value.

## Decisions
- [BOT-DECIDED] The branch was there already, at bd2472e20 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg104`.
- [BOT-DECIDED] How to run the checks? Options: one after the other, or side by side. Side by side, up to 12 jobs: every set-up still ran. Not more, because `dock` has limits in seconds.
- [BOT-DECIDED] The three set-ups that failed? Options: change limits or code, or repeat. Repeat, 3 times each: the faults were known as rare, and none came back.
- [BOT-DECIDED] The port clash: should `serve.cjs` or the checks look at the version themselves? Options: change them here, or note it. Noted: this lane is a merge only.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- The two `dock` faults above: causes still not known.
- A check that stops when the page has another version value than the worktree would rule out the port clash.
- The other leftovers of lanes 101 and 102 still hold.

## Merging
- With the lane for storm text: the version value will clash in all 13 places. Take one new value for all and keep `MODEL_V`.
- In `dock.cjs` keep both sides of the table above, in `layoutBubbles` the conditions named below it.
- Then run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
