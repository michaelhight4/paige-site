# Lane 101 notes: lane 100 merged into the lane 99 line (branch cc/hs-lane101-lane99-100-merge-1225)

Cut from lane 99 at ec385fcc9. Merged: cc/hs-lane100-emoji-capital-name-1225 at 552ce4c80. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed. Lane 98 and the storm-text overlap are other lanes' and are not in.

## In short
- From lane 100 (3D, phones up to 350 px high): with no panel open an emoji carries the player's whole name beside it, also one of 24 capitals.
- From lane 99, unchanged: words carry the whole name with or without a panel, `cutName` and the `wait` line below it, the swap list, the clock of kept words.
- Version value `20261225mg101` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Solved |
|---|---|
| Bridge, `nameLabels` and `layoutBubbles` | merged by itself: the difference to lane 99 is exactly lane 100's change |
| Bridge and `index.html`, version value | one new value |
| `dock.cjs`, `bub` | lane 99's form (`gif` as a second value), with lane 100's `'emoji'` and `V.length` |
| `dock.cjs`, `turns` | lane 99's form, which sends the bubbles itself. Lane 100's switch is the last value: `turns(name, kind, few, limit, emoji)` |
| `dock.cjs`, lane 100's case with emojis and names in capitals | kept, in that form: `turns(m, kind, 2, 6, true)` |

## Checks (headless Chromium, processor at 100%, mostly other work)
Still running when this was committed. `dock` at 568x320 with 6 and 7 opponents, `end` (names, capitals, emojis), and at 320x568 with 4: passed.

## Decisions
- [BOT-DECIDED] The branch was there already, at ec385fcc9 and clean. Options: a new one, or use it. Used it.
- [BOT-DECIDED] Lane 100's new case calls `turns` in the older way. Options: bring the older `turns` back, or adapt the call. Adapted: lane 99's way is newer and starts from no bubble at all; the limits are the same.
- [BOT-DECIDED] Which version value? Options: one of the two, or a new one. New: `20261225mg101`.
- [BOT-DECIDED] How to run the checks on a busy PC? Options: all at once, one after the other, or two streams with two `dock` set-ups at a time each. The last: `dock` has limits in seconds.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- GIFs from every player at 568x320 with no panel open can still have cut or missing names (lane 100).
- An emoji beside the swap choice or the round end can still have a cut name in capitals (lane 100).
- The other leftovers of lanes 99 and 100 still hold.

## Merging
- Another lane is joining lane 98 and lane 99. When that meets this branch: `dock.cjs` needs `turns` with `kind` null and with `emoji`, and `bub('emoji')`.
- Bridge, `layoutBubbles`: keep `whole` for words with or without a panel and for emojis only without one, `cutName` for words only, and `hsFirst` also for a bubble without room for its name.
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
