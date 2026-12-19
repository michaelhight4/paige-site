// HTML5 Canvas renderer + input adapter. Simulation stays in asteroidSim.js.
import { createSim } from './asteroidSim.js';

export async function mountAsteroidGame(canvas, hud) {
  const config = await fetch(new URL('./asteroidConfig.json', import.meta.url)).then((r) => r.json());
  let sim = createSim(config, Date.now() % 100000);
  const ctx = canvas.getContext('2d');
  const input = { aimAngle: 0, fire: false, left: false, right: false };
  let acc = 0;
  let last = performance.now();
  let raf = 0;
  let running = true;
  const keys = new Set();

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function worldFromEvent(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * config.world.width;
    const y = ((ev.clientY - rect.top) / rect.height) * config.world.height;
    return { x, y };
  }

  function aimAt(ev) {
    const p = worldFromEvent(ev);
    input.aimAngle = Math.atan2(p.y - config.turret.y, p.x - config.turret.x);
  }

  canvas.addEventListener('pointermove', aimAt);
  canvas.addEventListener('pointerdown', (ev) => { canvas.setPointerCapture(ev.pointerId); aimAt(ev); input.fire = true; });
  canvas.addEventListener('pointerup', () => { input.fire = false; });
  canvas.addEventListener('pointerleave', () => { input.fire = false; });
  window.addEventListener('keydown', (e) => {
    keys.add(e.key);
    if (['ArrowUp', 'ArrowDown', ' ', 'w', 's'].includes(e.key)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key));

  function readKeys() {
    input.left = keys.has('ArrowUp') || keys.has('w');
    input.right = keys.has('ArrowDown') || keys.has('s');
    if (keys.has(' ') || keys.has('Enter')) input.fire = true;
  }

  function drawShip(snap) {
    ctx.fillStyle = '#16325c';
    ctx.fillRect(0, 0, 78, snap.world.height);
    ctx.fillStyle = '#2f9bff';
    ctx.fillRect(70, 0, 8, snap.world.height);
    ctx.fillStyle = '#f0c12e';
    ctx.fillRect(18, 24, 36, 10);
    ctx.fillStyle = '#9ad4ff';
    ctx.beginPath();
    ctx.arc(36, snap.world.height - 48, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw(snap) {
    const rect = canvas.getBoundingClientRect();
    const sx = rect.width / snap.world.width;
    const sy = rect.height / snap.world.height;
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.save();
    ctx.scale(sx, sy);
    ctx.fillStyle = '#071226';
    ctx.fillRect(0, 0, snap.world.width, snap.world.height);
    drawShip(snap);

    ctx.strokeStyle = 'rgba(47,155,255,.25)';
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = '#dce7ff';
      ctx.fillRect((i * 97 + snap.time * 20) % snap.world.width, (i * 53) % snap.world.height, 2, 2);
    }

    for (const a of snap.asteroids) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);
      ctx.fillStyle = a.fragment ? '#8b90a3' : '#6d7388';
      ctx.beginPath();
      ctx.moveTo(-a.radius, 0);
      ctx.lineTo(-a.radius * 0.2, -a.radius * 0.85);
      ctx.lineTo(a.radius * 0.8, -a.radius * 0.4);
      ctx.lineTo(a.radius, a.radius * 0.3);
      ctx.lineTo(0, a.radius * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = '#7fe7ff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const s of snap.shots) {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
      ctx.stroke();
    }

    const t = snap.turret;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);
    ctx.fillStyle = '#f0c12e';
    ctx.fillRect(0, -7, 48, 14);
    ctx.fillStyle = '#2f9bff';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (const b of snap.bursts) {
      ctx.fillStyle = `rgba(127,231,255,${Math.max(0, b.t * 4)})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (hud) {
      hud.textContent = snap.gameOver
        ? `Game over · score ${snap.score} · tap Restart`
        : `Score ${snap.score} · combo x${Math.max(1, snap.combo)} · wave ${snap.wave} · lives ${snap.lives}`;
    }
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt;
    readKeys();
    while (acc >= config.fixedDt) {
      sim.step(config.fixedDt, input);
      acc -= config.fixedDt;
    }
    draw(sim.snapshot());
    raf = requestAnimationFrame(loop);
  }

  resize();
  window.addEventListener('resize', resize);
  raf = requestAnimationFrame(loop);

  return {
    restart() { sim = createSim(config, Date.now() % 100000); },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
}
