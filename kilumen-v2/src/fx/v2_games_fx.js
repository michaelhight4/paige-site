// Kilumen V2 sound for the {town} Games, the fishing derby and storm battles (lane 2). The games keep their own rules and drawing; they
// tell this file what is on screen (step / show / result / derby) and it works out what that sounds like. Pure rules first, node-testable.
import { INTRO, arrowsOf, dropsOf } from '../sports/olympics_anim.js?v=v0.2.115-alpha';
import { T as POD, hopStart, medalStart } from '../sports/olympics_podium.js?v=v0.2.115-alpha';
import { DUCK_FOR } from './v2_dispatch.js?v=v0.2.115-alpha';

const LAMP = [1, 1.26, 1.5, 1.89]; // Signal Relay: every lamp has its own note, so the pattern can be learned by ear too
const GOOD = { perfect: 'game_perfect', good: 'game_good', land: 'game_good', catch: 'game_good', brace: 'game_good' };
const sign = (v) => (v > 0.12 ? 1 : v < -0.12 ? -1 : 0);
const lampStep = (s) => (s.phase === 'show' ? (s.ph < 0 ? Math.floor(-s.ph / s.showRate) : -1) : -1);
/** What one frame of a town event changed -> cues. s: the event's live state; p: the last snapshot (null on the first frame). -> { cues, snap } */
export function eventCues(id, s, p) {
  const snap = { fx: s.fx, row: s.row, score: s.score, washed: s.washed || 0, lamp: lampStep(s), pos: s.pos, miss: s.miss, phase: s.phase, falls: s.falls, turn: sign(s.vx || 0), last: s.last, lives: s.lives, heaves: s.heaves, slips: s.slips, surge: s.surge, sec: Math.ceil(s.left), done: s.done };
  if (id === 'lantern_catch') snap.fx = [...s.fx];
  if (id === 'forge_push') snap.last = s.last;
  if (!p) return { cues: [['race_go', {}]], snap };
  const cues = [], add = (c, o = {}) => cues.push([c, o]), fresh = s.fx && s.fx !== p.fx ? s.fx.k : null;
  if (snap.sec < p.sec && snap.sec > 0 && snap.sec <= 5) add('game_tick', { rate: 1 + (5 - snap.sec) * 0.06 });
  if (id === 'garden_hop' && fresh) { const pan = s.fx.side === 'L' ? -0.3 : s.fx.side === 'R' ? 0.3 : 0; if (GOOD[fresh]) { add('hop', { pan }); add(GOOD[fresh], { pan }); } else { add('land_water', { pan }); add('game_bad'); } }
  if (id === 'tide_run') { if (snap.washed > p.washed) { add('land_water'); add('game_bad'); } else if (s.score > p.score) add('game_perfect'); else if (s.row !== p.row) add('hop', { gain: 0.8 }); }
  if (id === 'signal_relay') {
    if (snap.lamp !== p.lamp && snap.lamp >= 0 && snap.lamp < s.seq.length) add('relay_lamp', { rate: LAMP[s.seq[snap.lamp]] });
    if (s.miss > p.miss) add('game_bad'); else if (s.score > p.score) { add('relay_lamp', { rate: LAMP[s.lit] || 1 }); if (s.phase === 'pass') add('game_perfect', { delay: 0.16 }); }
  }
  if (id === 'ice_slide') { if (s.falls > p.falls) { add('bump'); add('game_bad'); } else if (s.score > p.score) add('game_good'); if (snap.turn && snap.turn !== p.turn) add('ice_scrape', { pan: snap.turn * 0.3 }); }
  if (id === 'lantern_catch') for (const f of s.fx) if (!p.fx.includes(f)) { const pan = f.x * 1.2 - 0.6; add(GOOD[f.k] || 'game_bad', { pan }); }
  if (id === 'forge_push' && s.last && s.last !== p.last) { if (GOOD[s.last.q]) add('heave'); add(GOOD[s.last.q] || 'game_bad'); }
  if (id === 'tug_of_war') { if (s.heaves > p.heaves) { add('heave'); if (s.last === 'perfect') add('game_perfect', { gain: 0.7 }); } if (s.slips > p.slips) add('game_bad'); else if (fresh === 'brace') add('game_good'); if (s.surge && !p.surge) add('race_whoosh', { pan: 0.4 }); }
  if (s.done && !p.done) add('race_tape');
  return { cues, snap };
}

const GAIT = { run: ['step_path', 0.17], hurdle: ['step_path', 0.17], relay: ['step_path', 0.17], jog: ['step_path', 0.24], hop: ['hop', 0.42], swim: ['step_water', 0.36], slide: ['ice_scrape', 0.62], haul: ['heave', 0.5], push: ['heave', 0.5] };
/** One Games event (olympics_anim.js animPlan) as a cue sheet: [[time s, cue, opts], ...] in order. key: still played when the player skips to the end. */
export function meetCues(plan) {
  const out = [0, 1, 2].map((i) => [i * INTRO / 3 + 0.001, 'race_count', {}]), me = plan.lanes.find((l) => l.me) || plan.lanes[0], pan = (l) => (l.i - 1.5) * 0.25;
  out.push([INTRO, 'race_go', {}], [INTRO + 0.1, 'crowd_cheer', {}]);
  const g = GAIT[plan.cfg.motion]; if (g) for (let t = INTRO + 0.1; t < me.f; t += g[1]) out.push([t, g[0], { gain: 0.7 }]);
  if (plan.cfg.kind === 'archery') for (const l of plan.lanes) for (const a of arrowsOf(l)) out.push([a.land, 'arrow_hit', { pan: pan(l), gain: l.me ? 1 : 0.5 }]);
  if (plan.cfg.kind === 'lift') for (const u of [0.35, 0.52]) out.push([INTRO + (me.f - INTRO) * u, 'heave', {}]);
  if (plan.cfg.kind === 'catch') for (const d of dropsOf(plan, me)) out.push([d.land, d.got ? 'game_good' : 'miss', { pan: d.dx / 90 }]);
  for (const l of plan.lanes) out.push(l.f === plan.first ? [l.f, 'race_tape', { key: true }] : [l.f, 'race_stamp', { pan: pan(l), gain: 0.6 }]);
  out.push([plan.first + 0.05, 'crowd_roar', { key: true }]); return out.sort((a, b) => a[0] - b[0]);
}
/** The podium (olympics_podium.js podiumPlan) as a cue sheet. Its own closing jingle plays at plan.win0. */
export function podiumCues(plan) {
  const out = [[POD.rise, 'drumroll', { gain: 0.8 }]];
  for (const e of plan.entries || []) { if (e.slot > 2) continue; const pan = [0, -0.35, 0.35][e.slot], t = hopStart(e.slot); out.push([t, 'hop', { pan }], [t + POD.hopDur, 'race_stamp', { pan }], [medalStart(e.slot), 'game_good', { pan, rate: [1.19, 1.06, 1][e.slot] }]); }
  out.push([hopStart(0) + POD.hopDur, 'crowd_roar', { key: true }]); return out.sort((a, b) => a[0] - b[0]);
}
/** Cues of a sheet passed between two times. A jump of more than half a second is a skip: only the key moments, once each. */
export function between(sheet, from, to) { const l = sheet.filter(([t]) => t > from && t <= to); return to - from <= 0.5 ? l : l.filter(([, , o]) => o.key); }

const CROWD = { crowd_cheer: 0.75, crowd_roar: 1, crowd_gasp: 0.45, race_go: 0.7 }, FADE = 0.11; // the stands calm down over about eight seconds
export class V2GamesFx {
  /** ctx: { audio(), jingle(id) } */
  constructor(ctx) { this.ctx = ctx; this.hype = 0; this.at = 0; this.snap = null; this.run = null; this.up = false; }
  _now() { return performance.now() / 1000; }
  _hype() { return Math.max(0, this.hype - (this._now() - this.at) * FADE); }
  cue(id, o = {}) {
    if (CROWD[id]) { this.hype = Math.max(this._hype(), CROWD[id]); this.at = this._now(); }
    const { key, ...opts } = o; if (DUCK_FOR[id]) this.ctx.jingle(id); else this.ctx.audio()?.sfx?.(id, opts);
  }
  /** Loudness of the stands 0..1 while a Games screen is open, else null (audio.js follow() asks twice a second). */
  level(doc = globalThis.document) {
    const up = !!doc?.querySelector?.('#sports-ov, #town-ev'); if (this.up && !up) { this.stretch(false); this.hype = 0; this.run = null; } this.up = up; return up ? this._hype() : null;
  }
  /** Final stretch: the driving layer of the Games song comes in (key and tempo stay). */
  stretch(on) { this.ctx.audio()?.tension?.(on ? 1 : 0); }
  /** A frame of a town event. crowd: { good, bad } = the score went up / something went wrong, as the drawn stands see it. */
  step(id, s, { good = false, bad = false, loud = false } = {}) {
    if (this.run !== s) { this.run = s; this.snap = null; this.stretch(false); }
    const r = eventCues(id, s, this.snap), last = this.snap; this.snap = r.snap; for (const [c, o] of r.cues) this.cue(c, o);
    if (bad) this.cue('crowd_gasp', { gain: 0.7 }); else if (good && (loud || s.score % 5 === 0) && this._now() - (this._cheer || 0) > 2.5) { this._cheer = this._now(); this.cue('crowd_cheer', { gain: 0.7 }); }
    if (last && s.left < 10 && last.sec >= 10) this.stretch(true); if (s.done && !last?.done) this.stretch(false);
  }
  /** A timed scene (a Games event or podium) is at time t. */
  show(kind, plan, t) {
    if (this.plan !== plan) { this.plan = plan; this.sheet = kind === 'meet' ? meetCues(plan) : podiumCues(plan); this.t = 0; }
    if (t <= this.t) return; for (const [, c, o] of between(this.sheet, this.t, t)) this.cue(c, o); this.t = t;
  }
  result(won) { this.stretch(false); if (won) { this.cue('race_fanfare'); this.cue('crowd_roar'); } else { this.cue('game_good'); this.cue('crowd_cheer', { gain: 0.6 }); } }
  /** Gullhaven derby. kind: 'start' | 'catch' (c: the scored catch) | 'board' (tier or null) | 'forfeit' */
  derby(kind, o) {
    if (kind === 'start') this.cue('race_go', { gain: 0.7 }); else if (kind === 'forfeit') this.cue('game_bad');
    else if (kind === 'catch') { this.cue('scale_clunk'); if (o?.points?.record) setTimeout(() => this.cue('race_record'), 620); else if (o?.points?.featured) this.cue('game_perfect', { delay: 0.6 }); }
    else if (kind === 'board') { this.cue('drumroll'); setTimeout(() => this.cue(o ? 'race_fanfare' : 'game_good'), 1050); }
  }
  /** Lightning struck on screen: the rumble follows a moment later. */
  thunder() { this.ctx.audio()?.sfx?.('thunder', { gain: 1, delay: 0.3 + Math.random() * 0.5, pan: Math.random() - 0.5 }); }
  /** Buttons on the Games screens (plain DOM, outside the game's own menus). */
  listen(win = globalThis.window) {
    if (!win?.addEventListener) return this; const hit = (e) => { const b = e.target?.closest?.('#town-ev button, #town-ev .mon, #town-ev .ev'); return b && !b.disabled && !b.closest('.pad') && b.getAttribute('aria-disabled') !== 'true' ? b : null; };
    win.addEventListener('click', (e) => { const b = hit(e); if (b) setTimeout(() => { if (!e.defaultPrevented) this.cue(/^(back|x)$/.test(b.dataset.a || '') ? 'back' : 'select'); }, 0); }, true); // touch-ok: sound only, and silent when the drag guard swallowed the click
    win.addEventListener('pointerover', (e) => { const b = hit(e); if (b && b !== this._over && !b.contains(e.relatedTarget)) this.cue('cursor'); this._over = b; }, true); return this;
  }
}
