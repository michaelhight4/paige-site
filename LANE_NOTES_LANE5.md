# Lane 5 notes: leftovers fixed, seated characters polished (branch cc/hs-meshy-defect-fix-1224)

Nothing was pushed, merged or deployed. No Meshy or other paid calls. Blender 5.3 only. Originals and other worktrees were only read.

## What changed
| Item | Cause | Fix |
|---|---|---|
| Crimson Shadow Rogue had no head | missing in the original file | hooded head added, dyed crimson with gold hem and black half mask |
| Ember Fox Rogue had an extra foot | part of the original mesh | foot cut off, tail closed |
| Azure Whiskers: tail stuck to the right hand | tail, arms and dress were one fused mesh | arms, mittens and tail rebuilt as separate parts |
| The Watcher and White-Furred Predator: claws over face and body | very long claws in a raised hand | claws shorter and bent at the wrist, hands slightly lower; they still hold the cards |
| Near-black faces on 11 stock characters | placeholder skin colour in the files, not the lighting | skin, eye and brow colours set in the `.glb` files |
| Store said "3D" and "Wide 3D" | text in the bridge file | plain wording; ids and file names unchanged |
| Name tags overlapped on phones | tags were placed one by one | new tag layout, see the decisions |
| Emote and Playable buttons jumped onto the tags | a Roulette reveal pushed the bottom row up (already so before this branch) | the reveal no longer takes up room in the table view |
| Portrait audit | | `missing_3d_for_portraits.json` has a new field `clearlyDifferentCharacter`: true for the 15 stand-ins |

The five repaired characters keep their skeleton and seated pose, and have new portraits. The Elf and Casual Guy thumbnails were rendered again.
Rebuild steps: `tools/meshy_rig/repair.py`, `rig.py`, `overrides.py`, `skin_fix.mjs`, and the README there.

## Checks (headless Chromium)
Run after the last game file change:
- Real bots matches: 5 set-ups passed together (desktop with 5 and 6 opponents, phones with 4, landscape with 4). The sixth (430x932, 6 opponents) missed a menu tap in that run and passed when run alone. Models loaded, turns played, no tag overlaps, back to 2D clean, no console errors.
- Name tags: 208 cases (13 screen sizes, 1 to 9 opponents), 0 overlaps. Before this branch 134 failed.
- Buttons against tags during a simulated Roulette reveal: 6 of 6 sizes passed. Before the fix all 6 failed.
- Store: all tabs at 1920 and 390 wide, no banned wording, 77 of 77 character images load, no errors.

Run after the final models were in, before the last CSS fix:
- All 80 characters seated and loaded, no errors.
- The five repaired characters viewed from five seats.

Early in the work one tag case failed once (320x568, 7 opponents, a tag off screen). It never came back in later runs and the cause was not found.
Screenshots: `qa_shots_lane5/`.

## Decisions
- [BOT-DECIDED] Where does the rogue's head come from? Options: sculpt one, leave it headless, reuse a head from Gary's own characters. Chose the hooded head of Veiled Sentinel, dyed and masked so the two do not look alike.
- [BOT-DECIDED] How to remove the fox's extra foot? Options: hide it, cut it off. Chose cut and patch, so it is also gone from the portrait.
- [BOT-DECIDED] Azure Whiskers' arms and tail? Options: cut only the tail contact, or rebuild. Chose rebuild, because the seated arms were torn as well.
- [BOT-DECIDED] Long claws? Options: change only the pose, or shorten and bend. Chose shorten (to 56% and 62%) and bend; the pose alone did not clear the body.
- [BOT-DECIDED] Dark faces? Options: brighter lights, tint while running, correct the material colours. Chose the material colours, with tones taken from the 2D portraits. Lights are unchanged.
- [BOT-DECIDED] Which dark faces stay dark? Knight (visor) and Ninja (mask) looked worse with skin colour and were left as they were, as was the black cow.
- [BOT-DECIDED] Name tags on small screens? Options: smaller text, hide some tags, use rows. Chose smaller text, shortened long names and up to three rows. There "TURN" is shown as an arrow and "Bot" as the robot icon.
- [BOT-DECIDED] Store wording? Tab "Characters", heading "Chibi Characters", descriptions "Custom character: name."
- [BOT-DECIDED] The "3D Table" / "2D View" button in a match? Options: rename or keep. Kept, because it is not Store text.
- [BOT-DECIDED] Elf and Casual Guy thumbnails? Options: keep the small dark full-body images, or render again. Chose new busts like the others.
- [BOT-DECIDED] White-Furred Predator was over 650 KB. Options: fewer triangles or a smaller texture. Chose an 896 px texture (now 616 KB).
- [BOT-DECIDED] Portraits that show a different character? Options: change the mapping or only mark them. Only marked; no mapping changed.
- [BOT-DECIDED] Roulette reveal in the table view? Options: show the 2D reveal over the table, or keep it hidden as before and stop it moving the buttons. Chose the second, so nothing new appears on the table. It closes by itself.

## Leftovers
- 15 portraits still use a stand-in and need their own model (listed in the audit file).
- Players in the table view do not see the Roulette reveal, nor its Skip button. This was already so.
- On phones the Emote and Playable buttons sit on top of the hand and cover part of some cards. Not changed.
- On a landscape phone (844x390) an emote can briefly cover a face when there is no room above the tag.
- In the 2D view at 320 px with 6 opponents and at 844x390 with 4, the seat boxes touch; the names do not.
- The menu ignores a press held longer than 450 ms (game bundle, not changed). That is the likely reason for the missed menu taps in the tests.
- `chibi_wizard.glb` (672 KB) and `meshy_candy_golem.glb` (651 KB) are slightly over 650 KB; not changed here.
- Azure Whiskers has tiny patch marks on the back, not visible from the seats.
- The Store test script in commit 284c41c43 spelled out the two banned names in its search pattern. The current file no longer does, but that older local commit still contains them. Squash the branch when merging if the history must be clean too.
- Merging: lanes 1 to 3 edit the same `heapstorm-3d.js` and bridge files. Keep `layoutTags()`, `MODEL_V` and the Roulette rule at the end of `heapstorm-3d.css`.
