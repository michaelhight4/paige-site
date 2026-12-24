// Kilumen overworld: grid mover (pure, no DOM). Tile-to-tile stepping driven by fixed 60 Hz ticks.
// Feel targets (mechanics only): tap = turn in place, hold = walk, walking into a wall = bump in place,
// south into a ledge = hop over it, direction changes while walking happen without the turn pause.
import {
  TILE, DELTA, MoveMode, BASE_TICKS_PER_TILE, TURN_TICKS, REPEAT_TICKS, CARRY_TICKS, BUMP_TICKS, HOP_TICKS, HOP_HEIGHT, RAMP_HEIGHT, ANIM,
} from './constants.js?v=v0.2.115-alpha';

/**
 * @typedef {{dir: ('up'|'down'|'left'|'right'|null)}} MoveInput   the direction currently held (latest press wins)
 * @typedef {object} MoveWorld
 * @property {(x:number,y:number,dir:string,mode:string)=>object} query  GameMap.query (mode = MoveMode)
 * @property {(x:number,y:number,mover:GridMover,how:'step'|'hop')=>('stop'|void)} [onArrive]  return 'stop' to hand control to the scene (warp)
 * @property {(exit:object|null,x:number,y:number,dir:string,mover:GridMover)=>('stop'|void)} [onEdge]  return 'stop' if the scene takes the exit; otherwise it is a bump
 * @property {(x:number,y:number,dir:string,mover:GridMover)=>void} [onBump]
 * @property {(x:number,y:number,mover:GridMover)=>void} [onStepStart]  fires with the TARGET tile (grass rustle etc.)
 */

export class GridMover {
  constructor({ x = 0, y = 0, facing = 'down' } = {}) {
    this.place(x, y, facing);
    /** Movement mode (MOVEMENT.md): the scene sets it each tick; a step in progress keeps its stepMode. */
    this.mode = MoveMode.WALK;
    this.stepMode = MoveMode.WALK;
    /** Speed hook: >1 is faster. Ticks per tile = base / multiplier; fractional values alternate step lengths. */
    this.speedMultiplier = 1;
    /** Dev world speed (src/dev/console.js only; 1 for every player): extra sim ticks per real tick. Scales the tap/turn and
     *  hold-repeat gates so they stay real-time when the walk itself runs at world speed (dev fast walk). */
    this.worldSpeed = 1;
    this.phase = 0;      // step-length accumulator for fractional ticks per tile (run = 7.5)
    this.dist = 0;       // native px travelled since the player last stood still (frame advance)
    this.distBase = 0;
    this.hopKind = null; // 'ledge' | 'ramp' while hopping
    /** When true the mover finishes any step in progress but takes no new input (fades, dialogue, cutscenes). */
    this.locked = false;
    this.parity = 0;
    this.still = CARRY_TICKS + 1; // ticks since the last step ended
    this.live = false;            // ticked in the latest sim step (pixel(alpha) draws ahead only then)
    /** V2 tight prop collision: sub-tile offset (native px) from the logical tile, and the pixel step in progress. */
    this.ox = 0; this.oy = 0; this.propStep = null;
  }

  get offset() { return !!(this.ox || this.oy); }

  /** Tight-prop pixel step toward dir (world.props from look/prop_colliders.js). Returns px actually moved. */
  _propStep(dir, world, ev) {
    const P = world.props, d = DELTA[dir], mode = this.mode;
    let vx = this.x * TILE + this.ox, vy = this.y * TILE + this.oy;
    const sx = vx, sy = vy, horiz = d.x !== 0;
    const clear = (x, y) => !P.blocked(x, y, mode);
    const settle = () => { // ease back toward the grid line across the travel direction while that stays clear
      let off = horiz ? vy - Math.round(vy / TILE) * TILE : vx - Math.round(vx / TILE) * TILE;
      for (let i = 0; i < TILE && off !== 0; i++) { const st = off > 0 ? -1 : 1; const nx = horiz ? vx : vx + st, ny = horiz ? vy + st : vy; if (!clear(nx, ny)) break; vx = nx; vy = ny; off += st; }
    };
    let budget = TILE; const along = horiz ? vx : vy, rem = ((along % TILE) + TILE) % TILE;
    if (rem !== 0) { const fwd = d.x + d.y > 0; budget = fwd ? TILE - rem : rem; } // stop on the next grid line
    for (let i = 0; i < budget; i++) {
      if (clear(vx + d.x, vy + d.y)) { vx += d.x; vy += d.y; settle(); continue; }
      let slipped = false; // corner slide: slip up to 6 px sideways when a prop corner grazes the feet
      for (let k = 1; k <= 6 && !slipped; k++) for (const sgn of [-1, 1]) {
        const ax = horiz ? 0 : sgn, ay = horiz ? sgn : 0; let ok = true;
        for (let j = 1; j <= k && ok; j++) if (!clear(vx + ax * j, vy + ay * j)) ok = false;
        if (ok && clear(vx + ax * k + d.x, vy + ay * k + d.y)) { vx += ax * k + d.x; vy += ay * k + d.y; slipped = true; settle(); break; }
      }
      if (!slipped) break;
    }
    const dist = Math.abs(vx - sx) + Math.abs(vy - sy);
    if (!dist) return 0;
    const ccx = vx + TILE / 2, ccy = vy + TILE / 2; let best = null;
    for (let ty = Math.floor(vy / TILE) - 1; ty <= Math.floor(vy / TILE) + 1; ty++) for (let tx = Math.floor(vx / TILE) - 1; tx <= Math.floor(vx / TILE) + 1; tx++) {
      if (!P.inBounds(tx, ty) || !clear(tx * TILE, ty * TILE)) continue;
      const dd = Math.hypot(tx * TILE + TILE / 2 - ccx, ty * TILE + TILE / 2 - ccy) + (tx === this.x && ty === this.y ? 0.01 : 0);
      if (!best || dd < best.dd) best = { tx, ty, dd };
    }
    let tx = best ? best.tx : this.x, ty = best ? best.ty : this.y;
    { const fx = tx * TILE, fy = ty * TILE, n = Math.max(Math.abs(vx - fx), Math.abs(vy - fy));
      for (let i = 1; i <= n; i++) if (!clear(Math.round(fx + (vx - fx) * i / n), Math.round(fy + (vy - fy) * i / n))) { tx = this.x; ty = this.y; break; } }
    this.stepMode = mode; this.holdSteps = (this.holdSteps || 0) + 1;
    const partial = vx !== tx * TILE || vy !== ty * TILE;
    if (!partial && dist === TILE && tx === this.x + d.x && ty === this.y + d.y && !this.offset) { // an ordinary full step
      this.state = 'step'; this.t = 0; this.dur = this._nextDur(1); this.tx = tx; this.ty = ty;
      ev.push({ type: 'stepStart', x: tx, y: ty, dir }); world.onStepStart?.(tx, ty, this); return dist;
    }
    this.propStep = { sx, sy, ex: vx, ey: vy, tx, ty, dist };
    this.state = 'prop'; this.t = 0; this.dur = Math.max(2, Math.round(this._nextDur(1) * Math.min(1, dist / TILE)));
    ev.push({ type: 'stepStart', x: tx, y: ty, dir, prop: true });
    return dist;
  }

  place(x, y, facing = this.facing) {
    this.x = x; this.y = y; this.facing = facing; this.ox = 0; this.oy = 0; this.propStep = null;
    this.state = 'idle'; this.t = 0; this.dur = 0; this.tx = x; this.ty = y;
    this.dist = 0; this.distBase = 0; this.hopKind = null; this.still = CARRY_TICKS + 1;
  }

  /** Ticks per tile for the current mode and multiplier (may be fractional, e.g. run = 7.5). */
  ticksPerTile() {
    const base = BASE_TICKS_PER_TILE[this.mode] ?? BASE_TICKS_PER_TILE.walk;
    return Math.max(1, base / (this.speedMultiplier || 1));
  }

  /** Whole-tick length of the next `tiles`-tile move; fractional rates alternate (8,7,8,7 = 7.5 avg). */
  _nextDur(tiles = 1) {
    const span = this.ticksPerTile() * tiles;
    const d = Math.max(1, Math.round(this.phase + span) - Math.round(this.phase));
    this.phase = (this.phase + span) % 1e6;
    return d;
  }

  /** Real-time scale for the input gates (turn pause, hold repeat): 1 for players. */
  _gateScale() { return Math.max(this.worldSpeed > 1 ? this.worldSpeed : 1, 1 / Math.min(1, this.speedMultiplier || 1)); }

  get moving() { return this.state === 'step' || this.state === 'hop' || this.state === 'prop'; }

  /** Advance one 60 Hz tick. Returns the list of events that happened (for tests, audio and debug). */
  tick(input, world) {
    const ev = [];
    this.live = true;
    if (this.moving) this.still = 0; else this.still++;
    const raw = this.locked ? null : input?.dir || null;
    if (!raw) { this.holdDir = null; this.holdT = 0; this.holdSteps = 0; this.rolling = false; }
    else if (raw !== this.holdDir) { this.rolling = this.still <= CARRY_TICKS; this.holdDir = raw; this.holdT = 0; this.holdSteps = 0; } // rolling: this hold began on the move
    else this.holdT++;
    // step repeat gate (REPEAT_TICKS): after a standing start's first step, the next one waits until the key has been held 150 ms
    const dir = raw && !this.rolling && this.holdSteps > 0 && this.holdT < REPEAT_TICKS * this._gateScale() ? null : raw;
    switch (this.state) {
      case 'prop': {
        this.t++;
        const q = this.propStep, f = Math.min(1, this.t / this.dur);
        this.dist = this.distBase + Math.round(q.dist * f);
        if (this.t < this.dur) return ev;
        this.x = q.tx; this.y = q.ty; this.ox = q.ex - q.tx * TILE; this.oy = q.ey - q.ty * TILE;
        this.state = 'idle'; this.t = 0; this.parity ^= 1; this.propStep = null;
        this.distBase += q.dist; this.dist = this.distBase;
        ev.push({ type: 'stepEnd', x: this.x, y: this.y, prop: true });
        if (!this.offset && world.onArrive?.(this.x, this.y, this, 'step') === 'stop') { this._stopAnim(); ev.push({ type: 'stopped' }); return ev; }
        this._decide(dir, true, world, ev);
        if (!this.moving) this._stopAnim();
        return ev;
      }
      case 'step':
      case 'hop': {
        this.t++;
        this.dist = this.distBase + this._moved();
        if (this.t < this.dur) return ev;
        const how = this.state;
        this.distBase += (Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y)) * TILE; this.dist = this.distBase;
        this.x = this.tx; this.y = this.ty; this.state = 'idle'; this.t = 0; this.parity ^= 1; this.hopKind = null;
        ev.push({ type: how === 'hop' ? 'land' : 'stepEnd', x: this.x, y: this.y });
        if (world.onArrive?.(this.x, this.y, this, how) === 'stop') { this._stopAnim(); ev.push({ type: 'stopped' }); return ev; }
        this._decide(dir, true, world, ev); // keep walking without the turn pause
        if (!this.moving) this._stopAnim();
        return ev;
      }
      case 'turn': {
        this.t++;
        if (!dir) { this.state = 'idle'; this.t = 0; return ev; }      // tap: turned in place only
        if (dir !== this.facing) { this.facing = dir; this.t = 0; ev.push({ type: 'turn', dir }); return ev; }
        if (this.t >= TURN_TICKS * this._gateScale()) { this.state = 'idle'; this.t = 0; this._attempt(dir, world, ev); } // Oct 30 2026: dev world speed (multiplier < 1) keeps the turn pause real-time (200x tap = turn)
        return ev;
      }
      case 'bump': {
        this.t++;
        if (!dir) { this.state = 'idle'; this.t = 0; this.parity ^= 1; return ev; } // let go: stand at once
        if (this.t < this.dur && dir === this.facing) return ev;
        this.state = 'idle'; this.t = 0; this.parity ^= 1; // bump over, or the player turned away from the wall
        this._decide(dir, true, world, ev);
        return ev;
      }
      default:
        this._decide(dir, this.still <= CARRY_TICKS, world, ev);
        return ev;
    }
  }

  _stopAnim() { this.dist = 0; this.distBase = 0; }

  /** Native px moved so far in the current step/hop (whole px, matches pixel()). */
  _moved() {
    if (!this.moving || !this.dur) return 0;
    const tiles = Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y);
    return Math.round(tiles * TILE * Math.min(1, this.t / this.dur));
  }

  _decide(dir, continuing, world, ev) {
    if (!dir) return;
    if (dir !== this.facing && !continuing) {
      this.facing = dir; this.state = 'turn'; this.t = 0;
      ev.push({ type: 'turn', dir });
      return;
    }
    this.facing = dir;
    this._attempt(dir, world, ev);
  }

  _attempt(dir, world, ev) {
    const q = world.query(this.x, this.y, dir, this.mode);
    this.stepMode = this.mode;
    if (world.props && this.mode !== 'bike' && (this.offset || (q.type === 'block' && !q.npc && world.props.relaxed.has((this.x + DELTA[dir].x) + ',' + (this.y + DELTA[dir].y)))
        || (q.type === 'walk' && world.props.nearProp(this.x, this.y, q.x, q.y)))) {
      if (this._propStep(dir, world, ev)) return;
      if (q.type !== 'walk') {
        this.state = 'bump'; this.t = 0; this.dur = BUMP_TICKS;
        ev.push({ type: 'bump', dir, code: q.code, gate: q.gate?.id });
        world.onBump?.(this.x, this.y, dir, this, q);
        return;
      }
    }
    if (q.type === 'walk') {
      this.state = 'step'; this.t = 0; this.dur = this._nextDur(1); this.tx = q.x; this.ty = q.y; this.holdSteps = (this.holdSteps || 0) + 1;
      ev.push({ type: 'stepStart', x: q.x, y: q.y, dir });
      world.onStepStart?.(q.x, q.y, this);
      return;
    }
    if (q.type === 'ledge' || q.type === 'ramp') {
      this.state = 'hop'; this.hopKind = q.type; this.t = 0; this.tx = q.x; this.ty = q.y;
      this.dur = q.type === 'ramp'
        ? this._nextDur(2) // MOVEMENT.md 5.6: 2 tiles in about 2 x 83 ms on the bike
        : Math.max(2, Math.round((HOP_TICKS * this.ticksPerTile()) / BASE_TICKS_PER_TILE.walk));
      ev.push({ type: 'hop', kind: q.type, x: q.x, y: q.y, dir });
      world.onStepStart?.(q.x, q.y, this);
      return;
    }
    if (q.type === 'edge' && world.onEdge?.(q.exit, this.x, this.y, dir, this) === 'stop') {
      ev.push({ type: 'exit', exit: q.exit, dir });
      return;
    }
    this.state = 'bump'; this.t = 0; this.dur = BUMP_TICKS;
    ev.push({ type: 'bump', dir, code: q.code, gate: q.gate?.id });
    world.onBump?.(this.x, this.y, dir, this, q);
  }

  /** Native-pixel position of the tile the actor occupies visually (integer). lift = hop arc height.
   *  alpha 0..1 = how far the screen frame is into the next tick: draws the step that far ahead, so motion is even on 60, 120
   *  and 144 Hz screens. Steps always finish, so drawing ahead never has to jump back. */
  pixel(alpha = 0) {
    if (this.state === 'prop' && this.propStep) {
      const q = this.propStep, f = Math.min(1, (this.t + (this.live ? alpha : 0)) / this.dur);
      return { px: Math.round(q.sx + (q.ex - q.sx) * f), py: Math.round(q.sy + (q.ey - q.sy) * f), lift: 0 };
    }
    let px = this.x * TILE + (this.ox || 0), py = this.y * TILE + (this.oy || 0), lift = 0;
    if (this.moving && this.dur > 0) {
      const f = Math.min(1, (this.t + (this.live ? alpha : 0)) / this.dur);
      const d = { x: this.tx - this.x, y: this.ty - this.y };
      px += Math.round(d.x * TILE * f);
      py += Math.round(d.y * TILE * f);
      if (this.state === 'hop') lift = Math.round(Math.sin(Math.PI * f) * (this.hopKind === 'ramp' ? RAMP_HEIGHT : HOP_HEIGHT));
    }
    return { px, py, lift };
  }

  /**
   * Which sheet and column to draw (MOVEMENT.md 1/3). Frames advance by distance, not time:
   * frame = floor(dist / px_per_frame) % frames, with dist reset only when the player stops.
   *  walk sheet: col 0 = stand, 1..4 = walk0..3      run sheet: cols 0..5 = run0..5 (idle uses walk stand)
   *  bike sheet: col 0 = bike_stand, 1..4 = bike0..3 (ramp hop holds bike1)
   */
  frame() {
    const mode = this.moving ? this.stepMode : this.mode;
    // Tideglide (r56 art #5, tideglide.json): set by src/overnight/field.js while riding; col 0 = idle, 1..4 = glide0..3 (16 px per frame)
    if (this.gliding) return { anim: 'tideglide', col: this.moving ? 1 + (Math.floor(this.dist / 16) % 4) : 0 };
    if (mode === MoveMode.BIKE) {
      if (!this.moving) return { anim: 'bike', col: 0 };
      if (this.hopKind === 'ramp') return { anim: 'bike', col: 2 };
      return { anim: 'bike', col: 1 + (Math.floor(this.dist / ANIM.bike.pxPerFrame) % ANIM.bike.frames) };
    }
    if (mode === MoveMode.RUN && this.moving) return { anim: 'run', col: Math.floor(this.dist / ANIM.run.pxPerFrame) % ANIM.run.frames };
    if (this.state === 'idle') return { anim: 'walk', col: 0 };
    if (this.state === 'turn' || this.state === 'bump') return { anim: 'walk', col: 1 + this.parity * 2 };
    return { anim: 'walk', col: 1 + (Math.floor(this.dist / ANIM.walk.pxPerFrame) % ANIM.walk.frames) };
  }

  frameCol() { return this.frame().col; }
}

export { DELTA };
