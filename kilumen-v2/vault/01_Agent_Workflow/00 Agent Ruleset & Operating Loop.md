---
title: Agent Ruleset & Operating Loop
type: workflow
tags: [agent-workflow, ruleset, bot-decided, tokens]
---

# Agent Ruleset & Operating Loop

Back to [[00 Index]]. Next: [[01_Agent_Workflow/01 Prompt Templates & Lane Split|Prompt Templates & Lane Split]].

## 1. Purpose

Agents produce inconsistent work when they re-invent rules every prompt. This loop makes every agent read the same rules, stay inside its lane, spend tokens on building instead of re-reading, and leave an audit trail.

## 2. The operating loop (every task)

1. **Orient (cheap):** read [[00 Index]], then your lane note, then the QA gate. Nothing else unless your task names it.
2. **Scope:** restate the task in one sentence and list the files/areas you will touch. If the task crosses lanes, say so in your report instead of editing another lane's files.
3. **Reuse check (toolkit-first):** before building any system, feature, pipeline or asset workflow from scratch:
   - check the project's dev notes and any shared toolkit registry;
   - search for mature free tools (GitHub, npm, engine packages);
   - verify the licence from the actual LICENSE file: shippable = MIT, Apache-2.0, BSD, ISC, zlib, CC0 (CC-BY only with attribution recorded); never ship GPL/AGPL/non-commercial/unclear code (GPL is fine as a tool only);
   - never copy another game's data, names, text or art;
   - log what you reused and what you changed.
4. **Build** in small, reviewable steps. Keep V1 or the previous version untouched when a new version is meant to be a separate deliverable.
5. **Prove:** capture screenshots at the target resolutions, run tests, run the QA gate for the sections you touched.
6. **Log:** write lessons and every `[BOT-DECIDED]` call.
7. **Report:** what changed, evidence paths, what failed, what needs the owner.

## 3. Scope rules

- Stay in your lane's files. Shared files (palette, tileset, config) are changed only by the lane that owns them; others request the change.
- Do not "improve" unrelated code you happen to read.
- Do not delete folders or assets without confirming there is no uncommitted work in them.
- When the owner reports a problem, fix it as soon as it is seen instead of listing it and asking whether to fix it.
- Once the owner has stated what they want, act on it; do not re-ask the same question.

## 4. Token discipline

- Read notes by heading: open the lane note, jump to the relevant section.
- Prefer settled values in a Quick Reference over re-researching.
- Summarise findings in your report in a few lines; do not paste whole files.
- Reuse screenshots and test output instead of regenerating them.
- One source of truth per rule: link to the note, do not copy the rule into five places.

## 5. Decision making and `[BOT-DECIDED]` logging

Default rule: **make design and project decisions rather than stalling on open questions**, and leave a clear `[BOT-DECIDED]` note beside each finalized item so the owner can audit or change it.

Format (put it in the project's decision log, and next to the item when practical):

```
[BOT-DECIDED] <short title> - <date>
Question: <what was undecided>
Options considered: A) ... B) ... C) ...
Choice: <A/B/C> because <one or two reasons, tied to a vault rule>
Reversible: yes/no - <how to change it>
```

Never `[BOT-DECIDED]` these without the owner: pricing, publishing, deleting content, legal/IP exposure, spending money, or anything the owner has explicitly locked.

## 6. Evidence standard

- A box in a checklist is ticked only with evidence: a screenshot path, a test name with PASS, or an audit file.
- Mark a rule N/A with the reason when it does not apply.
- Never report "done" while a failure is left unlisted.

## 7. Handoff between lanes

Each lane ends with: files changed, screenshots, tests run, open issues for other lanes, and new lessons. The QA lane reads every handoff before the final gate.

Related: [[05_QA_And_Shipping/01 Playtest QA & Visual Gate Checklist|QA gate]].
