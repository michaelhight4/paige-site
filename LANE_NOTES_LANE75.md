# Lane 75 notes: "LAST CARD!" checked, whole names beside GIFs in the two low rows (branch cc/hs-lane75-last-card-gif-1225)

Cut from lane 73 at d1cb068f7. Closes the "LAST CARD!" leftover in its notes and most of the one about long names. No other lane is merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
- 3D at 320x568, a reveal and "LAST CARD!" beside the swap choice or the round end: this was already fine, no fix needed. With 4 opponents who all send a GIF, all four are in view at once, 28.8 px high, on nothing else, with and without safe areas. `dock` now checks it.
- So the other leftover was next: long names cut short in the lower row. Beside a GIF or an emoji a long word now goes on in the next line, with a hyphen: "Stormbr- inger Max" in place of "Stormb... Max". Same print (9 px), no more width than the cut name.

Names cut short beside GIFs, long names, 4 opponents, reveal with swap choice, round end and picker (one run each, before and after):

| | Lane 73 | Now |
|---|---|---|
| 320x568, no safe areas | in 3 of 3 cases | none |
| 320x568, safe areas | in 3 of 3 cases | none |
| last GIF opens after, at most | 4.7 s | 2.2 s |

568x320 uses the same two rows, so it has the change too: fewer names are cut there, not none (see Leftovers).

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `nameLabels`: new `broken`, the name on up to three lines with long words broken. `wholeFirst`: in the two rows, whole names are tried before cut ones. Both only where there are two low rows (`rows.low`): 3D at 568x320 with the low reveal, and at 320x568 with the corner below your hand |
| `heapstorm/index.html` | version value `20261225ls75`, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | 320x568 with long names: also with your last card, beside the swap choice, the round end and the picker. At 320 px width a name beside a GIF may not be cut. The name check knows the hyphen |
| `tools/meshy_rig/qa/overlaps.cjs` | the name check knows the hyphen |

`MODEL_V` is unchanged. Scores, name tags, reveal, buttons and hand are not touched.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (all 15 set-ups) | passed |
| `overlaps` (12 set-ups, and 568x320 with 7 and 8, 320x568 with 9) | passed |
| `hand` with safe areas (320x568, 360x640, 390x844, 568x320) | passed |
| `hand`, same sizes, no safe areas | 320x568 failed once in 2D ("reveal has to scroll", with 6 and 14 cards); three more runs passed |

The failure is of the kind lane 73 saw at 390x844. The computer was at full load. The cause was not looked into; the change is not used in the 2D view.

Not tested: a real phone, Safari, online matches. Panels, emotes and the single card in your hand are put in by the test, not a played round.

## Decisions
- [BOT-DECIDED] What to do when "LAST CARD!" already passes? Options: change it anyway, or keep the cases in `dock` and take the other leftover. The second one, as the task says.
- [BOT-DECIDED] How to show long names in the low rows? Options: cut them (lane 62), print under 9 px, smaller GIFs, or break long words. Break them: the row is high enough for three lines, and neither print nor GIFs get smaller.
- [BOT-DECIDED] Which hyphen? Options: the usual "-", or the typographic one (U+2010). The typographic one: a name can have a "-" itself, and the checks have to tell them apart.
- [BOT-DECIDED] Where are whole names tried first? Options: everywhere, or only in the two low rows. Only there: other places have more room and should not change.
- [BOT-DECIDED] Break names above words ("PAYBACK") too? Options: yes, or leave them. Leave them: a second line there makes the bubble higher than its row.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Above words, long names can still be cut in the low rows ("Stormbringer...", "Wilhelmina Thu...").
- Names that need more than three lines are still cut beside GIFs: seen at 568x320 with 6 opponents ("Captain Longna... Thunder"). At 320x568 `dock` has 4 opponents and no name that long.
- 320x568 with 9 opponents and a reveal alone: only one GIF is in view at a time, as in lane 69.
- A GIF at full size for one to three frames after loading, as in lane 69.
- `hand` in 2D now and then reports "reveal has to scroll".

## Merging
- Goes on top of lane 73. The game change is in `nameLabels` and one line of `layoutBubbles` (`tryAt`).
- Take one new version value for all, then run `dock` and `overlaps` again.
