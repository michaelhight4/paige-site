# Unity port notes — Water Works asteroid turret

The browser game keeps simulation, tuning, and presentation apart so the same rules can move into Unity.

## Files

| Browser | Unity |
| --- | --- |
| `asteroidConfig.json` | `AsteroidConfig` ScriptableObject |
| `asteroidSim.js` `createSim()` | `AsteroidSim` C# class, no `MonoBehaviour` |
| `asteroidCanvasRenderer.js` | `AsteroidView` + input adapter `MonoBehaviour`s |

`asteroidSim.js` has zero DOM references. Drive it with a fixed timestep (`config.fixedDt`, default 1/60).

## Simulation mapping

### `TurretState`
- JS: `{ angle, targetAngle, x, y }`
- C#: `struct TurretState { public float angle, targetAngle, x, y; }`

### `WaterShot`
- JS: `{ id, x, y, vx, vy, life, radius }`
- C#: `struct WaterShot { public int id; public Vector2 pos, vel; public float life, radius; }`

### `AsteroidBody`
- JS: `{ id, x, y, vx, vy, radius, hp, maxHp, spin, rot, fragment }`
- C#: `struct AsteroidBody { public int id; public Vector2 pos, vel; public float radius, hp, maxHp, spin, rot; public bool fragment; }`

### `Burst`
- JS: `{ x, y, t }`
- C#: `struct Burst { public Vector2 pos; public float t; }`

### `SimInput`
- JS: `{ aimAngle?, left?, right?, fire? }`
- C#: `struct SimInput { public float? aimAngle; public bool left, right, fire; }`

### `AsteroidSim.step(dt, input)`
- Clamp turret to `minAngle`/`maxAngle`
- Spawn from the current wave row
- Integrate shots and asteroids
- Resolve circle hits, HP, fracture into fragments
- Score uses combo window
- Asteroids that pass the port side cost a life

Keep wave tables in the ScriptableObject. Do not put spawn math in the renderer.

## Renderer / input

`asteroidCanvasRenderer.js` only:
- loads config
- reads pointer / keys / touch
- calls `sim.step`
- draws the snapshot

In Unity, replace canvas draws with sprites or meshes. Keep the same snapshot fields.

## Suggested C# tick

```csharp
void FixedUpdate() {
    sim.Step(Time.fixedDeltaTime, ReadInput());
    view.Draw(sim.Snapshot());
}
```
