---
title: PC Web Upscaling & HUD Ergonomics
type: standard
tags: [pc, web, widescreen, hud, ui, input, gamepad, readability]
---

# PC Web Upscaling & HUD Ergonomics

Back to [[00 Index]]. Loop: [[03_Core_Gameplay/01 Creature Battler & Capture Loop|Battler Loop]]. Visual rules: [[02_World_And_Visuals/02 Color Palette & Value Hierarchy|Colour bible]].

## 1. Scope: PC and web first

When a project targets **PC and web only**, mobile/touch support can be cut so the budget goes to upscaled visuals, lighting, particles and a full widescreen HUD. Do not spend layout effort on portrait or touch controls in that case; keep code paths simple.

## 1A. Kilumen V2 platform scope
- Kilumen V2 is **PC and web only**. Mobile/touch support is cut so V2 can be upscaled: higher-detail art, lighting, particles and a full widescreen HUD.
- Remove V2 touch controls, portrait handling and phone-only layout branches; keep V1 untouched.

## 2. Resolution and scaling

- Target 1280x720, 1366x768, 1920x1080, 2560x1440; support ultrawide by extending the view, not stretching.
- Pixel art: integer scaling with nearest-neighbour (`imageSmoothingEnabled = false` and CSS `image-rendering: pixelated`). Re-apply after any canvas resize, because setting canvas size resets context state.
- Prefer pre-scaled sheets so tiles blit 1:1.
- HD / upscaled art styles may use non-integer scaling but must stay crisp; check text separately.
- Whole-pixel sprite and camera positions to avoid shimmer.

## 3. Overworld framing

- Widescreen shows more world horizontally: use it for sightlines and landmarks, not empty margins.
- Camera follows the rounded player position; confine camera to map bounds.
- Area name banner: outdoor maps only, after fade-in, about 2 s, never overlapping HUD elements.

## 4. Battle stage layout (widescreen)

- Player creature lower-left/foreground, foe upper-right/background, both on a ground plane with shadows, reinforcing depth.
- Background art has depth layers (sky, far, mid, ground) with atmospheric tinting.
- Player HUD panel near the player's creature; foe HUD near the foe. HP bars, level, status icons, name.
- Command menu anchored bottom-right or bottom; battle log/dialogue bottom-left or full-width bottom bar.
- Move list shows type, resource cost and effectiveness hint.
- Keep the centre of the stage clear for move FX.
- Judge HP drain animations by bar width, not by hidden numbers.

## 5. HUD ergonomics

- Anchor HUD to corners with safe margins; never cover the player or key interactables.
- Consistent panel style, spacing and iconography.
- Text contrast at least 4.5:1 (muted text at least 3:1).
- Bright HUD elements on bright scenes get a dark backing or keyline.
- Every menu has a visible close control; Esc/Back closes; lists scroll.
- Buttons do not shift position on repeated presses.
- Controls are explained with key/button icons; onboarding popups on first discovery, with a place to re-read them.
- Settings include audio, visual and reduced-motion options; accessibility colour options where useful.

## 6. Input

| Action | Keyboard | Mouse | Gamepad |
|---|---|---|---|
| Move | WASD / Arrows | Click-to-move (optional) | Left stick / D-pad |
| Confirm / interact | Enter / Z / Space | Click | A (south) |
| Cancel / back | Esc / X | Right click | B (east) |
| Menu | Tab / M | Menu button | Start |
| Run | Shift | - | Shoulder / B hold |

- Grid movement feel: tap = turn in place, hold = walk; walking into a wall bumps in place; turning while walking has no pause; input locked during fades.
- Input to visible response within 1-2 frames.
- Show prompts for the last-used device.
- Rebinding supported where practical; a rebind must not capture the key press that opened it.
- Gamepad navigation: visible focus, predictable order, no traps.

## 7. Web specifics

- Audio starts only after the first user gesture.
- Save in browser storage with export/import option; version saves and migrate.
- Handle tab blur: pause or keep running consistently; avoid runaway catch-up.
- Loading screens show progress; no blank canvas.
- Check performance on integrated GPUs.

## 8. Checklist

- [ ] Screenshots at 1280x720, 1920x1080, 2560x1440 for overworld, battle and each menu.
- [ ] Integer scaling crisp; no shimmer.
- [ ] HUD never covers player, creatures or dialogue.
- [ ] Keyboard, mouse and gamepad can complete the core loop.
- [ ] Text contrast passes.
- [ ] Saves survive reload with HP/status intact.
