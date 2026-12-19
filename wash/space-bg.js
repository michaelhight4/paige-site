// Animated cosmic backdrop with sprite ships, UFOs, asteroids, and a tappable astronaut.
// Canvas stays pointer-events:none; only the astronaut sprite receives taps.

const SPRITE_ROOT = new URL('./assets/sprites/', import.meta.url);

function loadImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = new URL(file, SPRITE_ROOT).href;
  });
}

function drawCover(ctx, img, w, h, ox, oy) {
  if (!img) return;
  const ir = img.width / img.height;
  const vr = w / h;
  let dw, dh;
  if (ir > vr) {
    dh = h * 1.08;
    dw = dh * ir;
  } else {
    dw = w * 1.08;
    dh = dw / ir;
  }
  ctx.drawImage(img, (w - dw) / 2 + ox, (h - dh) / 2 + oy, dw, dh);
}

function spriteReady(img) {
  return img && img.complete && img.naturalWidth > 0;
}

export function mountSpaceBackground(canvas) {
  if (!canvas) return { stop() {} };
  const ctx = canvas.getContext('2d', { alpha: true });
  const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = reduceMq.matches;
  let w = 0, h = 0, raf = 0, last = 0, running = true;
  const stars = [];
  const rocks = [];
  const particles = [];
  let ship = null;
  let ufo = null;
  let nextShip = 2.4;
  let nextUfo = 6.5;
  let t = 0;
  let bg = null;
  let starshipImg = null;
  let ufoImg = null;
  const rockImgs = [];

  const astronaut = {
    el: null,
    x: 40,
    y: 120,
    vx: 78,
    vy: 54,
    rot: 0,
    spin: 0,
    w: 118,
    h: 137,
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    astronaut.w = Math.max(86, Math.min(132, w * 0.16));
    astronaut.h = astronaut.w * (512 / 441);
    astronaut.x = Math.min(Math.max(0, astronaut.x), Math.max(0, w - astronaut.w));
    astronaut.y = Math.min(Math.max(0, astronaut.y), Math.max(0, h - astronaut.h));
  }

  function seedStars() {
    stars.length = 0;
    const starCount = Math.min(110, Math.floor((w * h) / 16000));
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        z: 0.25 + Math.random() * 0.75,
        s: Math.random() * 1.7 + 0.35,
        tw: Math.random() * Math.PI * 2,
      });
    }
  }

  function makeRock(partial = {}) {
    const size = 28 + Math.random() * 34;
    return {
      x: partial.x ?? Math.random() * w,
      y: partial.y ?? Math.random() * h,
      r: size,
      vx: partial.vx ?? -10 - Math.random() * 16,
      vy: partial.vy ?? (Math.random() - 0.5) * 10,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.55,
      sprite: Math.floor(Math.random() * 3),
      alive: true,
    };
  }

  function seedRocks() {
    rocks.length = 0;
    const rockCount = reduce ? 3 : 6;
    for (let i = 0; i < rockCount; i++) rocks.push(makeRock());
  }

  function spawnBurst(x, y) {
    const n = reduce ? 8 : 22;
    for (let i = 0; i < n; i++) {
      const ang = (Math.PI * 2 * i) / n + Math.random() * 0.4;
      const spd = 40 + Math.random() * 160;
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        max: 0.8,
        r: 2 + Math.random() * 4,
        hue: Math.random() > 0.45 ? 'cyan' : 'rock',
      });
    }
  }

  function ensureAstronaut() {
    let el = document.getElementById('astronaut');
    if (!el) {
      el = document.createElement('img');
      el.id = 'astronaut';
      el.className = 'astronaut-sprite';
      el.src = new URL('astronaut_sprite.png', SPRITE_ROOT).href;
      el.alt = '';
      el.setAttribute('aria-hidden', 'true');
      el.draggable = false;
      document.body.appendChild(el);
    }
    astronaut.el = el;
    astronaut.x = Math.max(16, w * 0.62);
    astronaut.y = Math.max(88, h * 0.22);
    el.addEventListener('pointerdown', onAstronautTap);
  }

  function onAstronautTap(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    const rect = astronaut.el.getBoundingClientRect();
    const clickX = ev.clientX;
    const clickY = ev.clientY;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = centerX - clickX;
    let dy = centerY - clickY;
    const mag = Math.hypot(dx, dy) || 1;
    dx /= mag;
    dy /= mag;
    const impulse = reduce ? 90 : 520;
    astronaut.vx = dx * impulse;
    astronaut.vy = dy * impulse;
    astronaut.spin = (dx >= 0 ? 1 : -1) * (reduce ? 0.4 : 4.8);
  }

  function stepAstronaut(dt) {
    if (!astronaut.el) return;
    if (reduce) {
      astronaut.x += Math.sin(t * 0.6) * 6 * dt;
      astronaut.y += Math.cos(t * 0.5) * 5 * dt;
      astronaut.rot += Math.sin(t * 0.4) * 0.15 * dt;
    } else {
      astronaut.x += astronaut.vx * dt;
      astronaut.y += astronaut.vy * dt;
      astronaut.rot += astronaut.spin * dt;
      astronaut.spin *= Math.pow(0.22, dt);
      const damp = 0.985;
      if (astronaut.x <= 0) {
        astronaut.x = 0;
        astronaut.vx = Math.abs(astronaut.vx) * damp;
      } else if (astronaut.x + astronaut.w >= w) {
        astronaut.x = w - astronaut.w;
        astronaut.vx = -Math.abs(astronaut.vx) * damp;
      }
      if (astronaut.y <= 0) {
        astronaut.y = 0;
        astronaut.vy = Math.abs(astronaut.vy) * damp;
      } else if (astronaut.y + astronaut.h >= h) {
        astronaut.y = h - astronaut.h;
        astronaut.vy = -Math.abs(astronaut.vy) * damp;
      }
      const speed = Math.hypot(astronaut.vx, astronaut.vy);
      if (speed < 42) {
        const dirx = astronaut.vx === 0 ? 1 : Math.sign(astronaut.vx);
        const diry = astronaut.vy === 0 ? 1 : Math.sign(astronaut.vy);
        astronaut.vx = dirx * 58;
        astronaut.vy = diry * 44;
      }
    }
    astronaut.el.style.width = astronaut.w + 'px';
    astronaut.el.style.height = astronaut.h + 'px';
    astronaut.el.style.transform = `translate(${astronaut.x}px, ${astronaut.y}px) rotate(${astronaut.rot}rad)`;
  }

  function drawRock(r) {
    const img = rockImgs[r.sprite];
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.rot);
    if (spriteReady(img)) {
      ctx.drawImage(img, -r.r, -r.r, r.r * 2, r.r * 2);
    }
    ctx.restore();
  }

  function drawShipSprite(s) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    const sw = 148;
    const sh = sw * (209 / 512);
    if (spriteReady(starshipImg)) ctx.drawImage(starshipImg, -sw * 0.55, -sh / 2, sw, sh);
    ctx.restore();
  }

  function startShip() {
    const target = rocks.find((r) => r.alive) || rocks[0];
    const fromLeft = Math.random() > 0.35;
    ship = {
      x: fromLeft ? -160 : w + 160,
      y: 70 + Math.random() * (h * 0.38),
      vx: fromLeft ? 210 : -210,
      vy: 0,
      angle: fromLeft ? 0 : Math.PI,
      phase: 'in',
      target,
      fireT: 0,
      life: 7.5,
    };
  }

  function stepShip(dt) {
    if (!ship) return;
    ship.life -= dt;
    const target = ship.target && ship.target.alive ? ship.target : rocks.find((r) => r.alive);
    ship.target = target || null;

    if (ship.phase === 'in') {
      const aimX = target ? target.x - Math.sign(ship.vx || 1) * 170 : w * 0.5;
      const aimY = target ? target.y : ship.y;
      ship.x += (aimX - ship.x) * Math.min(1, 2.4 * dt) + ship.vx * 0.18 * dt;
      ship.y += (aimY - ship.y) * Math.min(1, 2.2 * dt);
      ship.angle = Math.atan2(aimY - ship.y, aimX - ship.x);
      if (target && Math.hypot(target.x - ship.x, target.y - ship.y) < 190) {
        ship.phase = 'fire';
        ship.fireT = 0.42;
      }
    } else if (ship.phase === 'fire') {
      ship.fireT -= dt;
      if (target) ship.angle = Math.atan2(target.y - ship.y, target.x - ship.x);
      if (ship.fireT <= 0.18 && target && target.alive) {
        target.alive = false;
        spawnBurst(target.x, target.y);
        Object.assign(target, makeRock({ x: w + 40, y: Math.random() * h }));
        target.alive = true;
      }
      if (ship.fireT <= 0) ship.phase = 'zoom';
    } else {
      const dir = Math.cos(ship.angle) >= 0 ? 1 : -1;
      ship.vx = dir * 420;
      ship.x += ship.vx * dt;
      ship.y += Math.sin(t * 3) * 8 * dt;
    }

    if (ship.life <= 0 || ship.x < -220 || ship.x > w + 220) ship = null;
  }

  function drawBeam() {
    if (!ship || ship.phase !== 'fire' || !ship.target) return;
    const noseX = ship.x + Math.cos(ship.angle) * 62;
    const noseY = ship.y + Math.sin(ship.angle) * 62;
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.95)';
    ctx.shadowColor = '#67e8f9';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(noseX, noseY);
    ctx.lineTo(ship.target.x, ship.target.y);
    ctx.stroke();
    ctx.strokeStyle = '#ecfeff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function stepUfo(dt) {
    if (!ufo) return;
    ufo.x += ufo.vx * dt;
    ufo.wobble += dt * 3.2;
    if (ufo.x < -120 || ufo.x > w + 120) ufo = null;
  }

  function drawUfo() {
    if (!ufo) return;
    const y = ufo.y + Math.sin(t * 2.1 + ufo.bob) * 10;
    ctx.save();
    ctx.translate(ufo.x, y);
    ctx.rotate(Math.sin(ufo.wobble) * 0.12);
    ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.ellipse(0, 28, 46, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    const uw = 118;
    const uh = uw * (372 / 512);
    if (spriteReady(ufoImg)) ctx.drawImage(ufoImg, -uw / 2, -uh / 2, uw, uh);
    ctx.restore();
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    t += dt;

    ctx.clearRect(0, 0, w, h);
    const px = reduce ? 0 : Math.sin(t * 0.07) * 10;
    const py = reduce ? 0 : Math.cos(t * 0.05) * 8;
    if (spriteReady(bg)) drawCover(ctx, bg, w, h, px, py);
    else {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0b1c3f');
      sky.addColorStop(1, '#040b1d');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
    }

    for (const s of stars) {
      if (!reduce) s.x -= s.z * 10 * dt;
      if (s.x < 0) s.x += w;
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1.4 + s.z) + s.tw));
      ctx.globalAlpha = twinkle * (0.35 + s.z * 0.55);
      ctx.fillStyle = '#e8f4ff';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;

    for (const r of rocks) {
      if (!reduce && r.alive) {
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.rot += r.spin * dt;
      }
      if (r.x < -50) Object.assign(r, makeRock(), { x: w + 40 });
      if (r.alive) drawRock(r);
    }

    if (!reduce) {
      nextShip -= dt;
      nextUfo -= dt;
      if (!ship && nextShip <= 0) {
        startShip();
        nextShip = 10 + Math.random() * 8;
      }
      if (!ufo && nextUfo <= 0) {
        const fromRight = Math.random() > 0.4;
        ufo = {
          x: fromRight ? w + 70 : -70,
          y: 54 + Math.random() * (h * 0.32),
          vx: fromRight ? -78 : 78,
          bob: Math.random() * 6,
          wobble: Math.random() * 6,
        };
        nextUfo = 12 + Math.random() * 10;
      }
      stepShip(dt);
      stepUfo(dt);
    }

    if (ship) {
      drawBeam();
      drawShipSprite(ship);
    }
    drawUfo();

    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 30 * dt;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.hue === 'cyan' ? '#67e8f9' : '#c4b5a0';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    particles.splice(0, particles.length, ...particles.filter((p) => p.life > 0));

    stepAstronaut(dt);
    raf = requestAnimationFrame(frame);
  }

  Promise.all([
    loadImage('space_bg.jpg'),
    loadImage('starship_sprite.png'),
    loadImage('ufo_alien_sprite.png'),
    loadImage('asteroid_1.png'),
    loadImage('asteroid_2.png'),
    loadImage('asteroid_3.png'),
  ]).then(([space, shipSprite, ufoSprite, a1, a2, a3]) => {
    bg = space;
    starshipImg = shipSprite;
    ufoImg = ufoSprite;
    rockImgs[0] = a1;
    rockImgs[1] = a2;
    rockImgs[2] = a3;
  });

  resize();
  seedStars();
  seedRocks();
  ensureAstronaut();
  window.addEventListener('resize', () => { resize(); seedStars(); });
  reduceMq.addEventListener?.('change', (e) => { reduce = e.matches; });
  raf = requestAnimationFrame(frame);

  return {
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      astronaut.el?.removeEventListener('pointerdown', onAstronautTap);
    },
  };
}
