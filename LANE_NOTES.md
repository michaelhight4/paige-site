# Lane 1 notes: 3D table animations and polish

## Needed at merge
- `heapstorm/index.html` is outside this lane, so its cache-bust was NOT touched. When merging, bump
  `./3d/heapstorm-3d-bridge.js?v=20261224d` to a new value (for example `20261224e`). The bridge already requests
  `heapstorm-3d.js?v=20261224e` itself.
- The built bundle was not patched.

## Decisions
- [BOT-DECIDED] How to seat characters flush without per-model numbers? Options: (a) keep one fixed chair height and drop each model onto it (chibi torsos are so short that chests and cards sink behind the rim), (b) hand-tune each model, (c) measure the posed model and raise the chair cushion to meet it. Chose (c): shoulders go to one common height above the rim, the cushion goes exactly under the measured pelvis/thigh underside, and the chair back and front edge follow the measured back and shins. Optional nudges live in `SEAT_OVERRIDES` (currently empty) in `heapstorm-3d.js`.
- [BOT-DECIDED] What about models with no usable leg bones? Options: hide, guess a hip height, or rest the model's base on the cushion. Chose resting the base on the cushion: never floats and never clips.
- [BOT-DECIDED] The 3D table seated the next player on your right while the 2D table, the direction arrows and the "Now clockwise" banner all put them on your left. Options: flip the arrows or mirror the seats. Chose mirroring the 3D seats so both views agree.
- [BOT-DECIDED] The held card fan used a fixed forward offset that left it floating ahead of short hands. Options: smaller fixed offset or measured fist reach. Chose measured reach.
- [BOT-DECIDED] Hand, fan and pile meshes were recreated on every 700 ms refresh and never freed. Options: dispose on each rebuild or share geometry/materials and rebuild only on change. Chose sharing plus rebuild-on-change, which also keeps hover state and lets the hand ease closed.
