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
- [BOT-DECIDED] How should 3D know who played or drew? Options: patch the bundle to emit events, compare card counts, or read the on-page table log. Chose the table log (exact, no bundle patch), with card-count comparison as a fallback when no log is on screen.
- [BOT-DECIDED] When does the table update? Options: immediately or when the card lands. Chose on landing for the pile, active colour, stack total and direction. A `flushFx()` path snaps to the true state whenever the tab is hidden, the view is paused, or too much is in the air.
- [BOT-DECIDED] The 2D effect layer aimed at hidden 2D seats while in 3D. Options: leave both or mute the 2D copies. Chose muting the 2D card flights, slam, skip, reverse and tornado graphics only while 3D effects run; all text banners stay, and reduced-motion players keep the 2D versions.
- [BOT-DECIDED] The running draw-stack total was not visible on the 3D table. Added a floating "+N" above the discard pile that grows and heats up with the stack.
- [BOT-DECIDED] Store text injected by the bridge said "3D Characters" and "3D version of...". Renamed to "Characters", "Matches the ... portrait" and "Pairs with the ... portrait" to follow the no-"3D"-in-Store rule.
- [BOT-DECIDED] Phone name badges overlapped. Chose smaller badges that lift just enough to clear a neighbour, rather than hiding any names.
