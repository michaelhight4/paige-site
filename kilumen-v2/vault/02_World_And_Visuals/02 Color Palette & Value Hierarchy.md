---
title: Color Palette & Value Hierarchy - 2D Color Theory & 3D Volume from Color + Shadows
type: standard
priority: bible
tags: [color-theory, palette, value, hue-shift, shadows, 3d-feel, volume]
---

# Color Palette & Value Hierarchy
## The bible for 2D colour theory and creating 3D volume from colour + shadows

Back to [[00 Index]]. Used by [[02_World_And_Visuals/01 2.5D World Building & DS-Era Depth|World Building]] and [[02_World_And_Visuals/03 2.5D Furniture Craft & Interior Placement|Furniture & interiors]]. Checked by [[05_QA_And_Shipping/01 Playtest QA & Visual Gate Checklist|QA gate]].

> **Why this note exists:** flat 2D art usually fails at the 3D feel because of **colour and shadows**, not shapes. Shading with black, highlighting with white, grey shadows and evenly saturated ground make objects look like stickers. This note gives exact, enforceable rules.

## 0. Core principles (MUST)

1. **Value first, colour second.** Block in lights and darks before choosing hues. If it does not read in grayscale, colour will not save it.
2. **Never shade with pure black. Never highlight with pure white.** Shade by shifting hue and saturation; highlight by shifting toward warm light.
3. **One light source, top-left.** Lit faces point up-left; shadows fall down-right. Every object in a scene obeys the same light.
4. **Light is warm, shadow is cool** (outdoors in daylight). Indoor lamp light can be warm; night shadow is cooler and bluer.
5. **Calm ground, loud actors.**

## 1. Hue-Shifted Ramps (MANDATORY)

Build every material as a ramp of 5-6 steps:
- **Darkest / outline:** the material's hue pushed toward blue/indigo/purple, darker, moderately saturated. Not black.
- **Shadow:** cooler hue, slightly higher saturation than the base.
- **Base:** the material's local colour.
- **Light:** warmer hue, slightly higher value.
- **Highlight:** warmest, lightest, never pure white.

Hue shifts of about 10-30 degrees per step are typical. Keep ramps distinct so texture (grain, stripes) stays readable.

### Sample ramps (starting points - adapt to your game's palette)

| Material | Outline / darkest | Shadow | Base | Light | Highlight |
|---|---|---|---|---|---|
| **Grass** | `#18382C` | `#24522E` | `#3E8A3A` | `#78BA48` | `#B8DC62` |
| **Wood (planks, furniture)** | `#2C1A12` | `#56301F` | `#92623E` | `#BA8856` | `#E8CE92` |
| **Stone (walls, cliffs)** | `#2A2636` | `#4A4658` | `#7C7888` | `#A8A4AE` | `#D8D2C6` |
| **Roof tile (red)** | `#3A1A2E` | `#6E2232` | `#A23432` | `#D05440` | `#F08868` |
| **Roof tile (blue slate)** | `#1A1A3A` | `#2C3E6E` | `#3E5C96` | `#6A8CC0` | `#A8C4E0` |
| **Interior wall (warm plaster)** | `#4A3440` | `#7A5A52` | `#B89078` | `#D8B898` | `#F0DCC0` |
| **Interior floor (wood boards)** | `#3A241C` | `#64402C` | `#9A6842` | `#C08E5A` | `#E2BE84` |
| **Interior floor (tile)** | `#34384A` | `#5A6078` | `#8A90A4` | `#B4B8C6` | `#DCDCE0` |
| **Water** | `#14284A` | `#1E4078` | `#2C64A8` | `#4692CE` | `#8ED0E8` |
| **Dirt / path** | `#3A2A22` | `#64462E` | `#9A7448` | `#C49A64` | `#E4C890` |

Rules for ramps:
- The outline colour is a dark, hue-shifted version of the material, shared across a family where possible.
- Furniture MUST NOT reuse the exact floor or wall hex codes, so pieces separate from the room.
- Translucent shadows use one approved shadow colour (see section 3), never random greys.
- Bake shading as ramp steps, never by multiplying toward black.

## 2. The 3-Plane Volume Rule (MANDATORY)

Every 2.5D object - buildings, cliffs, trees, rocks, furniture, counters, beds, crates, signs - MUST read as three distinct planes:

| Plane | Value | Hue | Notes |
|---|---|---|---|
| **Top plane** | Brightest | Warmest | Faces the light; may carry a 1 px highlight on its top-left edge |
| **Front / side plane** | Mid | Slightly cooler than top | Main face the player sees; left side lighter than right side |
| **Shadow / undercut plane** | Darkest | Coolest | Undersides, right sides, recessed parts, the strip where it meets the ground |

Measurable targets (from logged furniture passes):
- Shared viewpoint: about **35 degrees top-down lean**, top face + front face visible, same for every piece.
- Top face at least **25% lighter than the front in grayscale** (target 40-80%).
- Front darkened to about 0.72-0.92x of base; top lifted to at least **1.35x the front**, hue kept.
- Darkened seam row where top meets front.
- Left-to-right light ramp (top-left light).
- Tall frontal pieces with less than 20% top face are reprojected: front squeezed into the lower ~70%, a lit top slab of ~30%.

Greyscale test: desaturate the sprite. If top, front and side merge into one value, it fails.

## 3. Two-Layer Shadows (MANDATORY)

Every standing object gets **two** shadows:

1. **Contact Ambient Occlusion (AO):** a tight, dark rim (1-2 px at native scale) exactly where the object touches the ground or wall. This is what stops objects from looking like they float.
2. **Directional cast shadow:** a softer, **cool-tinted** shape thrown down-right from the object.

Approved cast-shadow colours:
- `rgba(18, 24, 52, 0.28)` - default cool cast shadow.
- `rgba(26, 18, 38, 0.38)` (alpha ~96/255) - a violet-black kit shadow that grades correctly with time of day.

NEVER use muddy grey or pure black shadows (`rgba(0,0,0,...)`, `rgba(80,80,80,...)`).

Alignment: top-left key light -> bottom-right cast shadow, for **every** object, actor and building. Actors always have a foot shadow, even when idle.

Pixel-art shadow edges are stepped or dithered, not smooth gradients.

Note: translucent shadow pixels are shadows, not holes in the art. Recolour scripts must skip them.

## 4. Figure-Ground Saturation & Value Budget (MANDATORY)

| Layer | Saturation | Value range | Detail |
|---|---|---|---|
| Walkable ground / floors | Low-medium | Tight (about 2-3 ramp steps) | Calm, large shapes |
| Walls, cliffs, buildings | Medium | Medium | Structured |
| Characters, creatures, NPCs | High | Wide | Outlined, high local contrast |
| Doors, interactables, pickups | High | Bright or strongly contrasting | Clear silhouette |
| UI | Per UI tokens | High text contrast | Separate from world |

- Ground must never be the most saturated or highest-contrast thing on screen.
- Bright on bright is hard to read: put a dark base, outline or backing under bright effects, pickups and UI.
- Check prop-vs-ground contrast **per placement** (prop vs the actual tile under it), not against one global ground set.
- Doors should read as enterable: darker interior, frame contrast, small shadow.

## 5. Bounce Light & Atmospheric Depth

- **Bounce light:** a subtle warm rim on undersides and lower front edges (1 px), from light bouncing off the ground. Keep it weaker than the key light.
- **Interior light pools:** soft window light pools on floors, stepped or dithered; warm lamp glows; coloured focal glows on screens and machines.
- **Sunbeams:** diagonal shafts from windows or canopy gaps, low alpha, warm, slow drift; respect reduced motion.
- **Distance / canopy tinting:** far layers and areas under canopy shift slightly cooler and lower contrast (aerial perspective). Keep actors readable.
- **Cloud shadows:** draw only the shadow, stepped/dithered rim, tinted with the current time-of-day shadow colour.
- **Reflections:** water and glass take a sky tint plus a few glints; reflections are lower contrast than the real object.

## 6. Time of day and grading

- One time-of-day grade for everything (dawn, day, dusk, night) from one grade table. Do not hand-tint individual maps or sprites for night.
- Palette swaps first, then the time-of-day grade on top.
- Light-keeping rules in a grade apply to tiles only; sprites use a no-lights sprite grade so pale skin or blond hair never glows like a lamp at night.
- Recolours must never map a normal colour onto a night-glow colour, or walls and floors light up at night.
- Check new art in all four phases.

## 7. Palette cohesion

- Use one master palette per game (for example 32-64 colours) and build every ramp from it.
- Limit accent colours; reserve the strongest accents for interactables, creatures and UI states.
- Regions can shift hue families (coast = teals, forest = greens, volcanic = reds) but share outline and shadow logic.
- Colour-blind safety: never rely on colour alone for type matchups, HP state or selection; add icons, shapes or text.

## 8. Before vs After / Anti-Patterns (agent check)

| # | BEFORE (fail) | AFTER (pass) |
|---|---|---|
| 1 | Shadows made by darkening toward black / grey | Shadows hue-shifted toward cool blue/purple |
| 2 | Highlights pure white | Highlights warm and slightly off-white |
| 3 | Object is one flat colour with an outline | Three planes: lit top, mid front, dark cool undercut |
| 4 | No shadow, object floats | Contact AO + cool cast shadow down-right |
| 5 | Grey/black drop shadow | Cool-tinted shadow like `rgba(18, 24, 52, 0.28)` |
| 6 | Shadows fall different directions on different objects | All shadows down-right from one top-left light |
| 7 | Ground as saturated and busy as characters | Ground calm; actors pop in silhouette |
| 8 | Furniture same colours as floor/wall | Furniture ramps distinct from floor/wall |
| 9 | Interiors evenly lit and flat | Window pools, lamp glows, baseboard AO strip |
| 10 | Night made by hand-tinting each map | One grade table for all art |
| 11 | Smooth gradient shadows in pixel art | Stepped or dithered shadow edges |
| 12 | Type/HP info shown only by colour | Colour + icon/shape/text |

### Quick agent procedure
1. Screenshot the scene at day and at night.
2. Desaturate a copy: check value separation of top/front/undercut planes and actor-vs-ground.
3. Zoom 3x on objects: look for contact AO and cast shadow direction.
4. Sample shadow pixels: they must be cool-tinted, not grey/black.
5. Sample shading pixels: no `#000000` shading, no `#FFFFFF` highlights (except tiny specular glints on glass/metal/water if the style allows).
6. Record failures with screenshot paths and fix before handoff.

## 9. Checklist

- [ ] Every material uses a hue-shifted ramp; no pure black shading, no pure white highlights.
- [ ] Every 2.5D object shows top / front-side / undercut planes in grayscale.
- [ ] Top face at least 25% lighter than front (grayscale).
- [ ] Contact AO + cool cast shadow on every standing object and actor.
- [ ] All shadows down-right.
- [ ] Ground calmer than actors; prop-vs-ground contrast checked per placement.
- [ ] Bounce light / light pools / atmospheric tint used where they help depth.
- [ ] Time-of-day grade consistent; art checked in all phases.
- [ ] Anti-pattern table reviewed; zero open failures.
