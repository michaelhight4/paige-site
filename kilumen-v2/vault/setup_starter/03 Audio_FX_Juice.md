# Kilumen V2 — 03 Audio, FX & Juice

## Music
Keep Kilumen's approved chiptune identity: town F major 100 BPM, route D major 132 BPM, battle A minor 152 BPM. Upgrade sound quality: better envelopes, layered voices, light chorus/echo, gentle filtering, consistent loudness, smooth crossfades between areas. Existing drafts live in `kilumen-v2/audio/music/`; synth code in `kilumen-v2/src/audio/audio.js`.

## SFX — snappy, unmistakable, tactile
- Crisp step sounds that match terrain (grass, path, wood floor, stone, sand), ledge-hop landing, door open/close, heal jingle, menu move/confirm/cancel.
- Punchy elemental battle hits, crits, status FX, capture success/fail, victory and level-up fanfares.
- Ambient soundscapes: town murmur, route wind and birds, water/shore, leaves.
- UI clicks and transitions.
- All SFX original (synthesized or from Kilumen's own files); no ripped audio.

## Visual FX
- Particle bursts for every element/move, hit sparks, dust puffs on steps/landings, water ripples, drifting leaves/petals/fireflies/dust motes.
- Hit-stop on impacts, micro screen-shake scaled to hit strength, floating damage numbers and distinct crit numbers.
- Battle transitions and impact juice; lively ambient wind/water/leaves/petals/sunbeams in the overworld.
- Respect reduce-flashing / reduced-motion settings.
- Existing FX code to build on: `src/ui/hit_fx.js`, `src/ui/capture_fx.js`, `src/ui/fx_art.js`, `src/overworld/nightfx.js`, `src/overworld/mood.js`, `src/overworld/wind.js`, `src/region9/summit_fx.js`, `src/seaport/derby_fx.js`.
