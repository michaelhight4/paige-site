# Lane 73 notes: larger GIFs beside the emote picker on 320x568 (branch cc/hs-lane73-emote-picker-gif-1225)

Cut from lane 69 at d897eef08. Closes the first leftover in its notes. No other lane is merged. Nothing was pushed, pulled, fetched or rebased, no other worktree was changed.

## In short
3D at 320x568, a reveal and the emote picker open: emote bubbles now use the corner below your hand, as lane 69 does with the swap choice and the round end. Your card count is the small chip there. Reveal, picker, name tags, buttons and hand are where they were (measured with 4 opponents, before and after).

320x568, long names, 4 opponents who all send a GIF at once, 8 seconds:

| | Lane 69 | Now |
|---|---|---|
| height, no safe areas | 21.6 px | 25.9 px |
| height, safe areas | 21.6 to 25 px | 28.8 px |
| GIFs in view at a time, no safe areas | 1 | 2 |
| GIFs in view at a time, safe areas | 2 | 4 |
| GIFs that got a turn, no safe areas | 1 of 4 | 4 of 4, the last after 3.3 s |
| GIFs that got a turn, safe areas | 3 of 4 | 4 of 4, all at once |

Emojis lay on their own name tag there, and only 2 of 4 emojis and words were seen. Both are gone too.

## What changed
| File | Change |
|---|---|
| `heapstorm/3d/heapstorm-3d-bridge.js` | `cornerOpen` also counts the emote picker as the second panel. The rest is comments |
| `heapstorm/3d/heapstorm-3d.css` | a comment |
| `heapstorm/index.html` | version value `20261225ls73`, in the bridge too |
| `tools/meshy_rig/qa/dock.cjs` | 320x568 with long names: the lane 69 cases also with the picker, on its emoji tab and its GIF tab |

`MODEL_V` is unchanged.

## Checks (headless Chromium, final code)
| Check | Result |
|---|---|
| `dock` (all 15 set-ups) | passed |
| `overlaps` (12 set-ups, and 568x320 with 7 and 8, 320x568 with 9) | 14 of 15 passed. 1920x1080 in 2D reported once "storm text on bubble"; three more runs passed |
| `hand` (320x568, 360x640, 390x844, 568x320) | passed |
| `hand` with safe areas, same sizes | 390x844 failed once in 2D ("reveal has to scroll", "seats go back") and 320x568 did not get past the start page once; two more runs of both passed |

The three failures came while four checks ran side by side. The cause was not looked into; two were in the 2D view, where the corner is not used.

With the bridge of lane 69 the new `dock` cases fail, as they should: GIFs 21.6 px high, bubbles not seen, emojis on name tags.

Extra, with a script that is not kept, 320x568 with reveal, picker and GIFs, same rules as in `dock`, all passed:
| Set-up | GIF height | Seen |
|---|---|---|
| 2 opponents | 38 to 43 px | both at once |
| 9 opponents, with and without safe areas | 25 px or more | 9 of 9, up to 7 at a time |
| 14 cards in your hand | 25.9 px | 4 of 4 |
| your last card ("LAST CARD!") | 28.8 px | 4 at once |

Not tested: a real phone, Safari, online matches. Reveal, emotes and hand sizes are put in by the test, the picker is the real one.

## Decisions
- [BOT-DECIDED] Where does the room for larger GIFs come from? Options: a smaller reveal or picker, smaller name tags, or the corner below the hand. The corner: it was empty, the code for it is there since lane 69, and nothing else moves.
- [BOT-DECIDED] Should the corner open for the picker alone, without a reveal? Options: yes, or only together with a reveal. Only together: that is the case with the small GIFs, and the card count need not change more often.
- [BOT-DECIDED] Your card count is a small chip while the picker is open beside a reveal. Options: keep its usual width, or the chip. The chip, as in lane 69: at the usual width only one row of bubbles fits.
- [BOT-DECIDED] How to test it? Options: a check of its own, or more cases in `dock`. More cases in `dock`: same rules, one place to look.
- [BOT-DECIDED] No co-author line in the commit. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- 320x568 with 9 opponents and a reveal alone: only one GIF is in view at a time, as in lane 69.
- "LAST CARD!" was tried with the picker only, not with the swap choice or the round end.
- The other leftovers of lane 69 are unchanged (long names cut short in the lower row, a GIF at full size for one to three frames after loading).

## Merging
- Goes on top of lane 69. The only change in how the game works is the selector in `cornerOpen`.
- Take one new version value for all, then run `dock` and `overlaps` again.
