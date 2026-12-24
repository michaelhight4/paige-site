---
title: Kilumen V2 - BOT-DECIDED Log
type: decision-log
tags: [kilumen-v2, bot-decided, decisions]
---

# Kilumen V2 - BOT-DECIDED Log

Back to [[00 Index]]. Plan: [[06_Kilumen_V2/00 V1 Audit & V2 Upgrade Plan|V1 Audit & V2 Upgrade Plan]]. Format: [[01_Agent_Workflow/00 Agent Ruleset & Operating Loop|Agent Ruleset]] section 5.

Gary's standing rule: make design and project decisions rather than stalling, and leave a clear `[BOT-DECIDED]` note beside each finalized item recording the question, the options considered and the choice made, so he can audit or change it.

## Owner-locked decisions (not bot decisions)
- Kilumen V2 is a separate game beside V1 (Gary, Dec 23, 2026).
- PC and web only; mobile support cut (Gary, Dec 23, 2026).
- Keep approved chiptune direction: town F major 100 BPM, route D major 132 BPM, battle A minor 152 BPM.
- "{town} Games" naming (for example Aurelith Games).
- V2 gets its own vault.

## Bot-decided entries

[BOT-DECIDED] V2 vault location and layout - 2026-12-23
Question: Where and how should the Kilumen V2 vault be organised?
Options considered: A) put V2 notes inside the genre vault; B) a dedicated vault mirroring the Game Projects per-game layout with the genre rules copied in; C) a dedicated vault that only links to the genre vault.
Choice: B - a dedicated `Kilumen V2` vault containing folders 01-05 copied from the genre vault plus `06_Kilumen_V2`, so the swarm can read everything in one place even offline.
Reversible: yes - delete the copies and link instead.

[BOT-DECIDED] Engine for V2 - 2026-12-23
Question: Build V2 on the existing web engine or move to Unity?
Options considered: A) keep the JavaScript web engine and upscale it; B) Unity redo.
Choice: A - V1 already runs on the web engine and targets PC/web; the Unity redo was deferred by Gary.
Reversible: yes, if Gary asks for Unity.

[BOT-DECIDED] Default cast-shadow colour - 2026-12-23
Question: Which translucent shadow colour should V2 standardise on?
Options considered: A) rgba(18, 24, 52, 0.28) cool navy; B) the V1 kit violet-black rgba(26, 18, 38, 0.38); C) neutral grey.
Choice: A as the default for new V2 shadows, with B allowed where it must match existing graded V1 art. C rejected (muddy grey shadows are an anti-pattern).
Reversible: yes.

[BOT-DECIDED] Grid debug overlay - 2026-12-23
Question: How should agents and playtesters verify tile-cell alignment?
Options considered: A) manual measurement from screenshots; B) toggleable in-game tile grid overlay with solid-cell tint and actor anchor dots.
Choice: B - fastest visual check for seams and half-tile drift.
Reversible: yes.

[BOT-DECIDED] Reference use of DS-era ROMs - 2026-12-23
Question: How may reference ROMs inform V2?
Options considered: A) copy layouts/tiles; B) study structure only (depth, staging, placement, feel) and build original art.
Choice: B - keeps Kilumen original and avoids IP problems.
Reversible: no (IP constraint).

## Template for new entries
```
[BOT-DECIDED] <short title> - <date>
Question: ...
Options considered: A) ... B) ...
Choice: ... because ...
Reversible: yes/no - how
```
