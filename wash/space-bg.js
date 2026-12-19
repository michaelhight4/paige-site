// Lightweight animated space backdrop. Honors prefers-reduced-motion and stays behind page content.
export function mountSpaceBackground(canvas) {
  if (!canvas) return { stop() {} };
  const ctx = canvas.getContext('2d', { alpha: true });
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, raf = 0, last = 0, running = true;
  const stars = [];
  const rocks = [];
  let ship = null;
  let ufo = null;
  let nextShip = 4;
  let nextUfo = 9;
  let t = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seed() {
    stars.length = 0;
    rocks.length = 0;
    const starCount = Math.min(90, Math.floor((w * h) / 18000));
    for (let i = 0; i < starCount; i++) {
      stars.push({ x: Math.random() * w, y: Math.random() * h, z: 0.3 + Math.random() * 0.7, s: Math.random() * 1.6 + 0.4 });
    }
    const rockCount = reduce ? 3 : 6;
    for (let i = 0; i < rockCount; i++) {
      rocks.push(makeRock());
    }
  }

  function makeRock() {
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      r: 8 + Math.random() * 16,
      vx: -8 - Math.random() * 14,
      vy: (Math.random() - 0.5) * 8,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.4,
    };
  }

  function drawRock(r) {
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.rot);
    ctx.fillStyle = '#6d7388';
    ctx.beginPath();
    ctx.moveTo(-r.r, 0);
    ctx.lineTo(-r.r * 0.3, -r.r * 0.8);
    ctx.lineTo(r.r * 0.7, -r.r * 0.5);
    ctx.lineTo(r.r, r.r * 0.2);
    ctx.lineTo(0, r.r * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    t += dt;
    ctx.clearRect(0, 0, w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0b1c3f');
    sky.addColorStop(1, '#040b1d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    for (const s of stars) {
      if (!reduce) s.x -= s.z * 8 * dt;
      if (s.x < 0) s.x += w;
      ctx.globalAlpha = 0.35 + s.z * 0.5;
      ctx.fillStyle = '#dce7ff';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;

    for (const r of rocks) {
      if (!reduce) {
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.rot += r.spin * dt;
      }
      if (r.x < -40) Object.assign(r, makeRock(), { x: w + 30 });
      drawRock(r);
    }

    if (!reduce) {
      nextShip -= dt;
      nextUfo -= dt;
      if (!ship && nextShip <= 0) {
        ship = { x: -80, y: 80 + Math.random() * (h * 0.4), vx: 220, blasted: false, life: 4 };
        nextShip = 11 + Math.random() * 8;
      }
      if (!ufo && nextUfo <= 0) {
        ufo = { x: w + 40, y: 60 + Math.random() * (h * 0.35), vx: -90, bob: Math.random() * 6 };
        nextUfo = 13 + Math.random() * 9;
      }
    }

    if (ship) {
      ship.x += ship.vx * dt;
      ship.life -= dt;
      if (!ship.blasted && rocks[0] && Math.abs(ship.x - rocks[0].x) < 50) {
        ship.blasted = true;
        rocks[0].r *= 0.4;
        rocks[0].vx -= 40;
      }
      ctx.fillStyle = '#9ad4ff';
      ctx.beginPath();
      ctx.moveTo(ship.x + 28, ship.y);
      ctx.lineTo(ship.x - 18, ship.y - 10);
      ctx.lineTo(ship.x - 10, ship.y);
      ctx.lineTo(ship.x - 18, ship.y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f0c12e';
      ctx.fillRect(ship.x - 22, ship.y - 2, 8, 4);
      if (ship.life <= 0 || ship.x > w + 80) ship = null;
    }

    if (ufo) {
      ufo.x += ufo.vx * dt;
      const y = ufo.y + Math.sin(t * 2 + ufo.bob) * 8;
      ctx.fillStyle = '#7dffb3';
      ctx.beginPath();
      ctx.ellipse(ufo.x, y, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b9f6ff';
      ctx.beginPath();
      ctx.ellipse(ufo.x, y - 7, 10, 8, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#1b3d2a';
      ctx.beginPath();
      ctx.arc(ufo.x, y - 8, 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (ufo.x < -50) ufo = null;
    }

    raf = requestAnimationFrame(frame);
  }

  resize();
  seed();
  window.addEventListener('resize', () => { resize(); seed(); });
  if (reduce) {
    frame(0);
    cancelAnimationFrame(raf);
    running = false;
  } else {
    raf = requestAnimationFrame(frame);
  }

  return {
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
