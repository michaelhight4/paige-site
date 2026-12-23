---
title: Creature Battler & Capture Loop
type: standard
tags: [gameplay, battle, capture, types, party, storage, progression, balance]
---

# Creature Battler & Capture Loop

Back to [[00 Index]]. Screen layout and input: [[03_Core_Gameplay/02 PC Web Upscaling & HUD Ergonomics|PC/Web & HUD]]. Feedback: [[04_Audio_And_FX/01 Music SFX & Combat Juice|Audio & FX]].

## 1. The core loop

```
Explore town/route -> encounter (wild / trainer) -> battle -> capture OR defeat
   -> XP, levels, new moves, evolution -> party management / storage
   -> heal & shop -> challenge hall / story gate -> next area
```

Every part of the loop must feed the next: encounters give creatures and XP, halls test team building, storage keeps collecting rewarding, towns provide rest and services.

## 2. Encounters

- Encounters roll **only on movement** in encounter terrain (tall grass, caves, water), never while standing still.
- A wild encounter needs a party; on a fresh save with an empty party the grass never rolls.
- Give a few free steps after each encounter and after a map change so the player can always walk out of grass.
- Clamp encounter rate with a safety cap; dev overrides must not be reachable from save data.
- **Habitat logic:** encounter tables fit the place (water encounters are water-types; caves hold cave-appropriate types or lore-placed species). No table is empty. Unknown species fail closed.
- Rarity tiers are explicit; rare species are exciting but not required.
- Slow progression can be an intentional design choice; tune XP and encounter rates to the intended pace rather than "fixing" it by default.

## 3. Battle system

- Turn-based, clear turn order (speed + priority), readable action menu: Fight / Party / Bag / Capture / Run (names are project-specific).
- Moves have type, power, accuracy, resource cost and effect; show effectiveness feedback clearly.
- Status effects have icons and short explanations.
- Energy/resource limits stop one move from being spammed forever.
- Trainer AI: sensible move choice by type matchup and HP, scaled by trainer rank; not perfect play for early trainers.
- Story battles that "continue win or lose" must not run the loss/blackout path.
- Every battle action has visible and audible impact.

## 4. Type chart

- Keep the chart small enough to learn (for example 12-18 types) and internally consistent.
- Show matchups in the UI with **text or icons plus colour** (never colour alone): strong / weak / no effect.
- Balance type counts across species and regions; every type has counters and is countered.
- Provide an in-game chart or hints so players can learn.

## 5. Capture

- Capture chance depends on target HP remaining, status, species catch rate, and capture item tier. Show feedback on success chance if the design allows.
- Capture presentation must be **original**: do not reproduce a famous game's signature sequence (for example throw + drop + three shakes + click + stars). Change the staging, rhythm and count of recognisable beats.
- Avoid throw-to-catch presentations that may fall under another owner's patents; flag such mechanics to the owner for review.
- Capture items must not use trade-dress shapes (for example a horizontal centre band on a ball).
- Full party: captured creatures go to storage automatically with a clear message.
- Failed captures return to battle cleanly with the target still acting.

Example formula shape (tune per game):
```
chance = catchRate * itemBonus * statusBonus * (1 - 0.7 * currentHP / maxHP)
chance = clamp(chance, 0.03, 0.95)
```

## 6. Party and storage UX

- Party: up to a fixed size (commonly 6). Show sprite, name, level, HP bar, status, types.
- Reorder by drag (mouse) and by pick-up/drop (keyboard/gamepad).
- Summary screen: stats, moves, held item, notes.
- Storage: boxes/pages with grid view, search/filter by type, move between party and storage, release with confirmation.
- Never allow releasing or storing the last healthy party member without warning.
- Save/load keeps each creature's current HP, energy, status and skills; a save normaliser that whitelists fields can silently full-heal the team. Test: damage, save, load, compare.
- Store only what cannot be derived: save level, XP, current HP and energy; compute max HP and stats with the same formula the battle uses.

## 7. Progression and pacing

- Level curve: smooth, with challenge halls as pacing gates.
- Each region introduces new types, habitats and mechanics.
- Trainer and reward balance "not too easy": players should need to use matchups and items.
- Region locks and story gates are data-tested in both states (blocked tile solid, cleared tile walkable), applied on a per-instance copy of the map.
- Milestone rewards form a clear ladder.
- Fixed, sensible regional prices.

## 8. Balance checks

- Simulate or tabulate damage for typical matchups at each progression point.
- Check time-to-capture for common vs rare species.
- Check healing and item economy against income.
- Playtest boss/leader fights at the expected level and two levels below.

## 9. Originality and IP guardrails

- Mechanics may follow genre conventions; art, text, names and trade dress must be original.
- Blocked words in player-facing text (examples from a logged creature-battler IP check): terms that belong to a famous franchise's vocabulary. Maintain the project's own blocklist and grep all text before release.
- Evolution, heal and capture animations: never stack a famous game's signature beats in the same order; change the staging, not just the colours.
- Internal notes may name references; player-facing strings and build specs must not.
