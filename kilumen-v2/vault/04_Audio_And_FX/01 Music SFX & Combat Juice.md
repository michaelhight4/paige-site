---
title: Music, SFX & Combat Juice
type: standard
tags: [audio, chiptune, music, sfx, fx, hit-stop, screen-shake, particles, juice]
---

# Music, SFX & Combat Juice

Back to [[00 Index]]. Battle layout: [[03_Core_Gameplay/02 PC Web Upscaling & HUD Ergonomics|PC/Web & HUD]].

## 1. Music direction

- Chiptune / synth styles suit creature battlers: pulse leads, pulse harmony, triangle or wavetable bass, noise percussion.
- Free tools that work well: Bosca Ceoil, BeepBox / ChipTone; Audacity for editing. Keep editable sources next to exported audio.
- Give each area type its own musical identity: towns warm and calm, routes energetic, battles driving, caves/night areas moodier, challenge halls tense.
- Define key and tempo per track family and keep them consistent across the game.
- All music must be original. References set mood only.

### Adaptive music
- Town -> battle: quick transition or stinger into battle loop.
- Low HP: optional intensity layer.
- Victory: short fanfare, then return to area loop.
- Keep a constant layer across transitions so changes feel smooth.

### Loop quality
- Loops must be gapless by construction: render extra passes, keep a middle pass so tails already sound at the start, short crossfade (~20 ms).
- Check the seam on the downbeat, not only for clicks.
- For web: loop in Web Audio mode, not HTML audio mode.
- Ship formats browsers need; nothing audio-related loads before the first user gesture.

### Loudness
- Do not peak-normalise to -1 dBFS and call it done; that left tracks around -11 to -12 LUFS with true peaks above -1 dBTP in a logged case, and the owner found them "a little loud".
- Suggested targets: music about -16 to -18 LUFS integrated, true peak at or below -1 dBTP; SFX balanced against music in-game at default volume.
- Provide separate music and SFX volume sliders.

## 1A. Kilumen V2 music direction (approved)
| Track family | Key | Tempo | Feel |
|---|---|---|---|
| Town | F major | 100 BPM | warm, calm, welcoming |
| Trail (route) | D major | 132 BPM | energetic, walking pace |
| Battle | A minor | 152 BPM | driving, tense |

- Keep the approved original chiptune style (Bosca Ceoil or BeepBox sources kept beside exports).
- V2 upgrades arrangement, layering, transitions and mix, not the approved keys/tempos.
- Player-facing text calls routes "Trails".

## 2. Sound effects

### Layering
Every important SFX = **transient** (attack/click) + **body** (the material) + **tail** (decay/reverb). Example: a hit = sharp crack + thud + short noisy tail.

### Required cue list
| Group | Cues |
|---|---|
| Footsteps | grass, dirt/path, wood floor, tile/stone, carpet, sand, snow, water splash, bridge wood |
| Movement | ledge hop, bump into wall, door open/close, stairs, warp/transition |
| UI | cursor move, confirm, cancel, menu open/close, error/blocked, tab switch, item pickup |
| Battle | encounter sting, send out, each move type (impact, projectile, elemental), hit, critical, weak/strong effectiveness, miss, stat up/down, status applied, faint, switch, victory |
| Capture | capture start, absorb/contain, tension beats, success, failure/escape |
| Progress | XP gain tick, level up, evolution stages, heal, badge/emblem earned, save |

### Rules
- Footsteps follow terrain under the feet and animation frames (distance-based), with slight random pitch (+/- 3-5%).
- Repeated sounds vary pitch/volume slightly to avoid machine-gun repetition.
- Sound helps players read busy screens: distinct sounds for strong vs weak hits.
- Creature cries are original per species or family.
- Ambience layers per area (wind, birds, water, crowd) with per-layer volume.

## 3. Visual FX and combat juice

### Impact stack
On a hit, layer:
1. anticipation (attacker wind-up / move charge),
2. impact flash on the victim (1-2 frames, not full-screen white),
3. **hit-stop**,
4. knockback / recoil squash,
5. particles / debris matching the move type,
6. **screen shake** scaled to strength,
7. damage numbers / HP drain,
8. matching SFX.

### Timing table (60 fps, starting values)
| Beat | Value |
|---|---|
| Hit-stop light / heavy / critical | 3-4 f / 6-8 f / 10-14 f (cap ~0.25 s, refresh don't stack) |
| Impact flash | 1-2 f |
| Screen shake light / heavy | 0.10-0.15 s / 0.25-0.35 s |
| UI open / close | 0.18-0.28 s / 0.12-0.18 s |
| HP bar drain | 0.3-0.8 s depending on damage |
| Number popup | 0.3-0.6 s with end punch |

### Rules
- Hit-stop pauses attacker, victim and their particles; UI keeps running.
- Pixel art shakes in **whole pixels**.
- Scale shake by importance; turn it up carefully.
- Squash and stretch on creatures for landings, hits and send-outs (keep volume).
- Particles use the palette; bright particles on bright backgrounds get a darker outline.
- Move FX are distinct per type and readable in silhouette.
- Battle transitions/wipes are original and not full-screen white flashes.
- Trigger FX/SFX from animation events or battle step events, not loose timers.
- Photosensitivity: no flashing faster than about 3 Hz; provide reduced-motion variants for every flash and shake.

## 4. Capture and evolution FX

- Build a clear multi-beat sequence that is original in shape, order, count and timing.
- Success and failure must be instantly distinguishable by motion, colour and sound.
- Evolution: show change with original staging (for example light forming a new silhouette through particles), avoiding signature flicker/flash sequences of famous games.

## 5. Checklist

- [ ] Every cue in the required list exists or is marked N/A.
- [ ] Footsteps change with terrain.
- [ ] Loops are gapless (downbeat seam check).
- [ ] Loudness measured and within targets.
- [ ] Every battle hit has flash + hit-stop + particles + SFX; shake scaled.
- [ ] Reduced-motion option disables shake/flash.
- [ ] Music and SFX are original; sources kept.
