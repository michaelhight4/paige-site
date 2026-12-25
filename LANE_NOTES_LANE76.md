# Lane 76 notes: lanes 74 and 75 merged into the lane 68 line (branch cc/hs-lane76-lane74-75-merge-1225)

Cut from lane 68 at 09b5ef284. Merged: lane 75 at dc37d861e, then lane 74 at d1bf6dba9. Nothing was pushed, pulled, fetched, rebased or deployed, no other branch or worktree was changed.

## In short
- Both lanes are in, with the lanes below them (69 and 73 under 75; 70, 71 and 72 under 74):
  - Lane 74: in 2D at 568x320 names are 10 px or more and whole, at the round end and during a round.
  - Lane 75: in 3D in the two low rows of emote bubbles, long names beside GIFs and emojis take up to three lines instead of being cut short.
- One fault that only showed up after the merge is fixed: two bubbles overlapped by 2 px in 2D (see below).
- Version value `20261225mg76` in all 13 places. `MODEL_V` stays `20261224t2`.

## Where the lanes met
| Where | Fault after a plain merge | Now |
|---|---|---|
| `layoutBubbles`, 2D (`rest`) | 568x320 with 7 opponents, long names, swap choice: words lay on the emoji of the next seat. An emoji on its own closed-up card sticks out up to 4 px beside it; only words beside one-line cards kept that distance | every moved bubble keeps 4 px off closed-up cards, whatever their height |
| `dock.cjs`, bubble on the hand | 320x568 in 3D: the strip below your cards counted as hand, but lane 69 to 75 puts bubbles there | while that corner is in use (`hs3d-corner`), the hand ends at the foot of the cards, as in the check of turns |
| `dock.cjs`, words and an emoji | 320x568 in 3D: words now get their turn beside the panels, so they had been read before the test sent its emoji ("held back by emojis") | for the emoji steps the panels close while the words still have their time. The first step still keeps them open for 4.5 seconds |

Plain conflicts, both sides kept: `rowHeight` (lane 68's limit for 2D and lane 69's corner), the comments on the shapes `3l` and `3s`, the css for narrower letters (lane 74) before "3c with eight scores and more" (lane 65), and in `dock.cjs` the set-ups, long names and rules of all lanes (30 set-ups).

Every line of the game code that lanes 74 and 75 changed was compared with the merge: nothing is lost.

## Checks (headless Chromium, in parts side by side)
| Check | Result |
|---|---|
| `dock` (30 set-ups) | 29 passed. 568x320 with 9 opponents, 2D, failed once: a kept GIF was seen for 2.6 instead of 3 seconds after the change to 3D. The whole set-up passed when run again, and that step alone passed 3 of 3 here and 3 of 3 with lane 68's code |
| `overlaps` (its 16 set-ups and 320x568 with 9) | passed |
| `open_seats` (1 to 9 opponents, 13 sizes) | passed |
| `take` (26 set-ups, both views) | passed |
| `tv` (8 of 10 sizes, not 1920x1080 and 3840x2160) | passed |
| `hand` (320x568 and 568x320, with and without safe areas) | passed |

- No overlaps between emote bubbles, name tags, buttons and hand cards are left in these checks.
- The six set-ups of `dock` with the round end in 3D ran before the 4 px fix, which is for 2D only.
- In `dock` the last bubble in turns opened after 5.3 seconds at most (limit 6).
- The computer was at full load with other work, which is the likely cause of the one failure. That is a guess.
- Not run: `chairs`, `tags`, `buttons`, `effects`, `reveal`, `menus`, `store`, `game`, `contact`, `seats`. Not tested: a real phone, Safari, online matches. The panels and most bubbles in the checks are put in by the test. No pictures were looked at or kept.
- Times in parts side by side: `dock` about 14 minutes (320x568 alone takes 8), all others together about 7.

## Decisions
- [BOT-DECIDED] Which lane first? Options: 74 or 75. 75: it changes the 3D bubbles, where lane 68 changed most, so that conflict was solved on its own.
- [BOT-DECIDED] Words on the emoji of the next seat? Options: smaller emojis on the cards, a rule only for the swap choice, or 4 px off all closed-up cards for every bubble. The last one: the shortest code, one rule for all cards, and emojis keep their size.
- [BOT-DECIDED] Bubbles below the hand count as "on the hand" in `dock`? Options: leave the rule out at 320 px width, or end the hand at the cards while the corner is in use. The second one: elsewhere the rule stays as strict as before.
- [BOT-DECIDED] Words that were read beside the panels do not come back after an emoji? Options: show them again, or change the test. Change the test: they were in view for over 3 seconds, and lane 43 says that words with less than a second left count as read.
- [BOT-DECIDED] Which version value? Options: one of the three, or a new one. New: `20261225mg76`.
- [BOT-DECIDED] Which checks? Options: only `dock` and `overlaps`, or also what the notes of lanes 68, 74 and 75 ask for. Also those: `open_seats`, `take`, `tv`, and `hand` at the two small sizes, because lane 69 changed the card count.
- [BOT-DECIDED] No co-author line in the commits. Options: the usual line, or none. None: the task rules out any mention of tools.

## Leftovers
- Above words, long names can still be cut in the low rows in 3D, and beside GIFs when they need more than three lines (568x320 with 6 opponents). See lane 75.
- 2D at 568x320 with 7 opponents: the swap choice with an open reveal shows only the heading of the reveal. See lane 74.
- 2D at 568x320 with 8 and 9 opponents during a round: reveal, swap choice and picker with long names are not checked. See lane 74.
- 320x568 with 9 opponents and a reveal alone: only one GIF is in view at a time. See lane 69.
- The other leftovers of lanes 68, 74 and 75 still hold.

## Merging
- Lanes that go on from 74 or 75 can be merged on top. Keep the 4 px in `rest` (`layoutBubbles`) and `cards` in the bubble check of `dock.cjs`.
- The merging notes of lane 68 still hold (order of the css rules, `keepWords` right after `layoutBubbles`).
- Take one new version value for all, keep `MODEL_V`, and run `dock`, `overlaps`, `open_seats`, `take` and `tv`.
