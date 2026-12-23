---
title: Prompt Templates & Lane Split
type: workflow
tags: [agent-workflow, prompts, swarm, lanes]
---

# Prompt Templates & Lane Split

Back to [[00 Index]]. Previous: [[01_Agent_Workflow/00 Agent Ruleset & Operating Loop|Agent Ruleset & Operating Loop]].

## Lane split for a multi-lane swarm

| Lane | Owns | Reads first |
|---|---|---|
| **World/Look** | Maps, elevation, buildings, palettes, lighting, furniture, interiors | [[02_World_And_Visuals/01 2.5D World Building & DS-Era Depth\|World Building]], [[02_World_And_Visuals/02 Color Palette & Value Hierarchy\|Colour bible]], [[02_World_And_Visuals/03 2.5D Furniture Craft & Interior Placement\|Furniture]] |
| **Audio/FX** | Music, SFX, footsteps, particles, hit-stop, shake, transitions | [[04_Audio_And_FX/01 Music SFX & Combat Juice\|Audio & FX]] |
| **UX/Systems** | Battle, capture, party, storage, menus, HUD, input, saves | [[03_Core_Gameplay/01 Creature Battler & Capture Loop\|Battler Loop]], [[03_Core_Gameplay/02 PC Web Upscaling & HUD Ergonomics\|PC/Web HUD]] |
| **QA** | Visual gate, playtest scripts, regression, evidence | [[05_QA_And_Shipping/01 Playtest QA & Visual Gate Checklist\|QA gate]] |

Keep lanes from editing each other's files. Shared assets go through the owning lane.

## Shared header (paste at the top of every lane prompt)

```
You are working in <PROJECT>. Read the vault at <VAULT_PATH>:
1) 00 Index.md  2) 01_Agent_Workflow/00 Agent Ruleset & Operating Loop.md  3) your lane note(s)  4) 05_QA_And_Shipping/01 Playtest QA & Visual Gate Checklist.md
Follow MUST/NEVER rules exactly. Make reasonable decisions instead of stopping, and log each one as
[BOT-DECIDED] with Question / Options considered / Choice / Reversible.
All art, music, names and text must be original. Study reference games for structure only; never copy.
Prove every claim with screenshots at the target resolutions and test output. Report changed files, evidence, failures, and handoffs.
```

## World/Look lane prompt

```
<shared header>
Lane: World/Look.
Goal: make the overworld and interiors read as 2.5D with real depth, cohesive colour and natural placement.
Do:
- Audit current maps/interiors with screenshots at day and night; list flat spots, seam lines, floating or wall-embedded furniture.
- Apply the 3-plane rule, hue-shifted ramps, two-layer shadows and the figure-ground budget from the colour bible.
- Apply the wall-vs-floor anchor rule to every interior: floor-standing furniture base on the floor row in front of the baseboard, wall-mounted props only above it.
- Add elevation, cliff faces, pitched roofs, ledges and Y-sorted overlaps where the map is flat.
- Keep walk paths clear; cluster set dressing instead of lining it up.
Deliver: before/after screenshots per map, a list of fixed issues, remaining issues, [BOT-DECIDED] entries.
```

## Audio/FX lane prompt

```
<shared header>
Lane: Audio/FX.
Goal: better music, layered SFX and combat juice.
Do:
- Inventory current music and SFX; note missing cues (footsteps per terrain, UI confirm/cancel, capture stages, level up, heal).
- Keep the project's approved music direction (keys, tempos, style). Loops must be gapless.
- Layer SFX: transient + body + tail. Vary pitch slightly per repeat.
- Add hit-stop, impact flash, pixel-snapped shake, particles per move type, with reduced-motion variants.
- Check loudness against the target levels before delivering.
Deliver: cue list with status, before/after loudness numbers, FX screenshots or clips, [BOT-DECIDED] entries.
```

## UX/Systems lane prompt

```
<shared header>
Lane: UX/Systems.
Goal: a smooth battler and capture loop and a readable PC/web HUD.
Do:
- Map the loop: explore -> encounter -> battle -> capture/defeat -> XP/party -> heal -> progress.
- Check capture math, type chart readability, party and storage UX, progression pacing.
- Widescreen layout for PC/web: battle stage framing, HUD anchored to corners, keyboard/mouse/gamepad parity.
- Keep saves compatible or write a migration; never silently heal or reset saved state.
Deliver: system notes, screenshots of each menu at 1280x720, 1920x1080 and 2560x1440, tests, [BOT-DECIDED] entries.
```

## QA lane prompt

```
<shared header>
Lane: QA.
Goal: decide pass/fail with evidence.
Do:
- Run 05_QA_And_Shipping/01 Playtest QA & Visual Gate Checklist.md on the latest build.
- Take screenshots of town, route, interior, battle, capture, party, storage at day and night.
- Run the grayscale value check and the anti-pattern checks from the colour bible.
- Play the core loop for at least 10 minutes with keyboard, then gamepad.
Deliver: checklist with PASS/FAIL/NA + evidence path per line, a ranked fix list for the lanes.
```

## Parallel safety

- Give each lane its own branch or worktree and merge through QA.
- Lock shared files (palette, tileset, config) to one owner.
- Cap parallel jobs to what the machine handles comfortably.
