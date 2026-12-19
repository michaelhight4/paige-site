// Pure asteroid-turret simulation. Gameplay state only.
// Unity port: keep this file as the gameplay source of truth and drive it with a fixed timestep.

const DEFAULT_CONFIG = {
  fixedDt: 1 / 60,
  world: { width: 960, height: 540 },
  turret: { x: 92, y: 270, minAngle: -1.15, maxAngle: 1.15, turnSpeed: 2.8, muzzleOffset: 46 },
  water: { speed: 620, radius: 7, life: 0.85, fireCooldown: 0.09, damage: 1, spread: 0.035 },
  asteroid: { minRadius: 18, maxRadius: 42, minSpeed: 70, maxSpeed: 150, hpPerRadius: 0.12, fragmentCount: 3, fragmentScale: 0.48, minFragmentRadius: 10 },
  combo: { window: 1.6, max: 8 },
  waves: [{ id: 1, count: 4, spawnEvery: 1.1, speedMul: 1, radiusMul: 1 }],
  score: { hit: 10, destroy: 40, fragment: 15 },
};

function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(rng, a, b) { return a + (b - a) * rng(); }

function mulberry32(seed) {
  let t = seed >>> 0;
  return function rng() {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSim(config = DEFAULT_CONFIG, seed = 1) {
  const cfg = config || DEFAULT_CONFIG;
  const rng = mulberry32(seed);
  const state = {
    time: 0,
    running: true,
    score: 0,
    combo: 0,
    comboTimer: 0,
    waveIndex: 0,
    spawnedInWave: 0,
    spawnTimer: 0,
    fireCooldown: 0,
    nextId: 1,
    turret: { angle: 0, targetAngle: 0 },
    shots: [],
    asteroids: [],
    bursts: [],
    lives: 3,
    gameOver: false,
  };

  function wave() {
    return cfg.waves[Math.min(state.waveIndex, cfg.waves.length - 1)];
  }

  function spawnAsteroid(partial = {}) {
    const w = wave();
    const radius = partial.radius ?? rand(rng, cfg.asteroid.minRadius, cfg.asteroid.maxRadius) * (w.radiusMul || 1);
    const hp = Math.max(1, Math.round(radius * cfg.asteroid.hpPerRadius * 10));
    const asteroid = {
      id: state.nextId++,
      x: partial.x ?? cfg.world.width + radius + 8,
      y: partial.y ?? rand(rng, radius + 20, cfg.world.height - radius - 20),
      vx: partial.vx ?? -rand(rng, cfg.asteroid.minSpeed, cfg.asteroid.maxSpeed) * (w.speedMul || 1),
      vy: partial.vy ?? rand(rng, -28, 28),
      radius,
      hp,
      maxHp: hp,
      spin: rand(rng, -1.8, 1.8),
      rot: rand(rng, 0, Math.PI * 2),
      fragment: !!partial.fragment,
    };
    state.asteroids.push(asteroid);
    return asteroid;
  }

  function fire() {
    if (state.fireCooldown > 0 || state.gameOver) return;
    const t = cfg.turret;
    const ang = state.turret.angle + rand(rng, -cfg.water.spread, cfg.water.spread);
    state.shots.push({
      id: state.nextId++,
      x: t.x + Math.cos(ang) * t.muzzleOffset,
      y: t.y + Math.sin(ang) * t.muzzleOffset,
      vx: Math.cos(ang) * cfg.water.speed,
      vy: Math.sin(ang) * cfg.water.speed,
      life: cfg.water.life,
      radius: cfg.water.radius,
    });
    state.fireCooldown = cfg.water.fireCooldown;
  }

  function fracture(asteroid) {
    const bits = cfg.asteroid.fragmentCount;
    if (asteroid.fragment || asteroid.radius * cfg.asteroid.fragmentScale < cfg.asteroid.minFragmentRadius) return;
    for (let i = 0; i < bits; i++) {
      const ang = (Math.PI * 2 * i) / bits + rand(rng, -0.3, 0.3);
      spawnAsteroid({
        x: asteroid.x,
        y: asteroid.y,
        vx: asteroid.vx * 0.4 + Math.cos(ang) * 90,
        vy: asteroid.vy * 0.4 + Math.sin(ang) * 90,
        radius: asteroid.radius * cfg.asteroid.fragmentScale,
        fragment: true,
      });
    }
  }

  function addScore(base) {
    state.combo = Math.min(cfg.combo.max, state.combo + 1);
    state.comboTimer = cfg.combo.window;
    state.score += base * Math.max(1, state.combo);
  }

  function step(dt, input = {}) {
    if (!state.running || state.gameOver) return snapshot();
    const h = dt > 0 ? dt : cfg.fixedDt;
    state.time += h;
    state.fireCooldown = Math.max(0, state.fireCooldown - h);
    state.comboTimer = Math.max(0, state.comboTimer - h);
    if (state.comboTimer === 0) state.combo = 0;

    if (typeof input.aimAngle === 'number') state.turret.targetAngle = input.aimAngle;
    if (input.left) state.turret.targetAngle -= cfg.turret.turnSpeed * h;
    if (input.right) state.turret.targetAngle += cfg.turret.turnSpeed * h;
    state.turret.targetAngle = clamp(state.turret.targetAngle, cfg.turret.minAngle, cfg.turret.maxAngle);
    const turn = cfg.turret.turnSpeed * h * 2.4;
    const delta = clamp(state.turret.targetAngle - state.turret.angle, -turn, turn);
    state.turret.angle = clamp(state.turret.angle + delta, cfg.turret.minAngle, cfg.turret.maxAngle);
    if (input.fire) fire();

    const w = wave();
    state.spawnTimer -= h;
    if (state.spawnedInWave < w.count && state.spawnTimer <= 0) {
      spawnAsteroid();
      state.spawnedInWave += 1;
      state.spawnTimer = w.spawnEvery;
    } else if (state.spawnedInWave >= w.count && state.asteroids.length === 0) {
      state.waveIndex = Math.min(state.waveIndex + 1, cfg.waves.length - 1);
      state.spawnedInWave = 0;
      state.spawnTimer = 0.6;
    }

    for (const shot of state.shots) {
      shot.x += shot.vx * h;
      shot.y += shot.vy * h;
      shot.life -= h;
    }
    state.shots = state.shots.filter((s) => s.life > 0 && s.x < cfg.world.width + 20 && s.y > -20 && s.y < cfg.world.height + 20);

    for (const a of state.asteroids) {
      a.x += a.vx * h;
      a.y += a.vy * h;
      a.rot += a.spin * h;
      if (a.y < a.radius || a.y > cfg.world.height - a.radius) a.vy *= -1;
    }

    const survivors = [];
    for (const a of state.asteroids) {
      let dead = false;
      for (const shot of state.shots) {
        const dx = a.x - shot.x;
        const dy = a.y - shot.y;
        if (dx * dx + dy * dy <= (a.radius + shot.radius) ** 2) {
          shot.life = 0;
          a.hp -= cfg.water.damage;
          addScore(cfg.score.hit);
          state.bursts.push({ x: shot.x, y: shot.y, t: 0.18 });
          if (a.hp <= 0) {
            dead = true;
            addScore(a.fragment ? cfg.score.fragment : cfg.score.destroy);
            fracture(a);
          }
          break;
        }
      }
      if (dead) continue;
      if (a.x < -a.radius - 10) {
        state.lives -= 1;
        if (state.lives <= 0) state.gameOver = true;
        continue;
      }
      survivors.push(a);
    }
    state.asteroids = survivors;
    state.shots = state.shots.filter((s) => s.life > 0);
    for (const b of state.bursts) b.t -= h;
    state.bursts = state.bursts.filter((b) => b.t > 0);
    return snapshot();
  }

  function snapshot() {
    return {
      time: state.time,
      score: state.score,
      combo: state.combo,
      wave: wave().id,
      lives: state.lives,
      gameOver: state.gameOver,
      turret: { ...state.turret, x: cfg.turret.x, y: cfg.turret.y },
      shots: state.shots.map((s) => ({ ...s })),
      asteroids: state.asteroids.map((a) => ({ ...a })),
      bursts: state.bursts.map((b) => ({ ...b })),
      world: { ...cfg.world },
    };
  }

  function reset(nextSeed = seed) {
    const fresh = createSim(cfg, nextSeed);
    return fresh;
  }

  return { step, snapshot, reset, config: cfg };
}

export { DEFAULT_CONFIG, lerp };
