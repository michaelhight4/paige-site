// Kilumen V2 event -> sound + feel rules (lane 2). Pure data in, pure data out, so tests can cover every battle beat.
import { hitCue, castCue } from '../audio/v2/sfx_bank.js?v=v0.2.115-alpha';
const FRAME = 1000 / 60;

/** Strength of a hit: share of max HP it took + how it landed. -> { tier, stop (ms), shake: {px, ms}, mult } */
export function hitFeel({ lost = 0, max = 1, crit = false, eff = 0 } = {}, prefs = { shake: true, reduced: false }) {
  const share = Math.max(0, Math.min(1, lost / (max || 1)));
  const tier = crit ? 'crit' : eff < 0 ? 'light' : eff > 0 || share >= 0.34 ? 'heavy' : 'light';
  const frames = { light: 3 + Math.round(share * 2), heavy: 6 + Math.round(share * 2), crit: 10 + Math.round(share * 4) }[tier];
  const stop = Math.min(250, Math.round(Math.min(frames, tier === 'light' ? 4 : tier === 'heavy' ? 8 : 14) * FRAME));
  const px = tier === 'crit' ? 6 : tier === 'heavy' ? 4 : eff < 0 ? 1 : 2, ms = tier === 'light' ? 130 : tier === 'heavy' ? 270 : 340;
  return { tier, share, stop: prefs.reduced ? Math.min(stop, 50) : stop, shake: prefs.shake ? { px, ms } : { px: 0, ms: 0 }, mult: tier === 'crit' ? 1.6 : tier === 'heavy' ? 1.3 : eff < 0 ? 0.6 : 1 };
}
/** Stereo place of a side: your creature is on the left, the foe on the right. */
export const panOf = (s) => (s === 'p2' ? 0.35 : s === 'p1' ? -0.35 : 0);

/** Battle beat -> [[cue, opts], ...]. Names match V2BattleFx.on(). */
export function battleCues(name, o = {}) {
  const pan = panOf(o.s), one = (id, x) => [[id, { pan, ...x }]];
  switch (name) {
    case 'sendout': return one('sendout');
    case 'recall': return one('recall');
    case 'cast': return [['lunge', { pan, gain: 0.7 }], [castCue(o.el), { pan }]];
    case 'hit': return [[hitCue(o.el), { pan, gain: o.eff < 0 ? 0.6 : 1 }], ...(o.crit ? [['crit', { pan }]] : []), ...(o.eff > 0 ? [['hit_strong', { pan }]] : o.eff < 0 ? [['hit_weak', { pan }]] : [])];
    case 'hurt': return one(o.status === 'scorched' ? 'scorched' : 'hit_weak');
    case 'miss': case 'fail': return one('miss');
    case 'immune': return one('immune');
    case 'status': return one(o.status === 'drowsy' ? 'drowsy' : 'scorched');
    case 'cant': return one('drowsy', { gain: 0.7 });
    case 'cure': return one('cure');
    case 'boost': return one(o.up ? 'stat_up' : 'stat_down');
    case 'heal': return one('heal_mon');
    case 'item': return one('item');
    case 'faint': return one('faint');
    case 'xp': return one('xp');
    case 'levelup': return [['levelup', {}]];
    case 'retreat': return [[o.ok ? 'retreat' : 'error', {}]];
    case 'win': return [[o.won ? 'victory' : 'defeat', {}]];
    case 'lowhp': return one('lowhp');
    default: return [];
  }
}
/** Jingles that should have the music step back: cue -> hold ms. */
export const DUCK_FOR = { victory: 3200, defeat: 2600, levelup: 1900, heal: 2600, badge: 3600, evolve_done: 3200, catch: 2000, race_fanfare: 2300, race_record: 900 };

/** World event (scene.log entry) -> cues, for moments that had no sound of their own. */
export function logCues(e = {}) {
  if (e.type === 'pickup') return e.kind === 'money' ? [['coin', {}]] : e.kind === 'item' || e.kind === 'key' ? [['pickup', {}]] : e.kind === 'full' ? [['error', {}]] : [];
  if (e.type === 'prize' && e.amount > 0) return [['coin', {}]];
  if (e.type === 'dailyBonus' && e.amount > 0) return [['coin', {}]];
  if (e.type === 'merit' && e.n > 0) return [['game_good', {}]];
  if (e.type === 'quest' && (e.step === 'start' || e.step === 'told')) return [['task_new', {}]]; // the promotion and rail errands bypass the quest book
  if (e.type === 'hall_gate_hint') return [['bump', {}], ['error', { delay: 0.07, gain: 0.6 }]]; // a shut gate you tried
  if (e.type === 'contactAdded' || e.type === 'contactPing') return [['phone_ping', {}]];
  if (e.type === 'open2' && e.step === 'joined') return [['fetch', {}]]; // your companion joins the team (v2_fx.js adds its call)
  if (e.type === 'crystalResupply') return [['pickup', {}]]; // the company tops up your crystals
  if (e.type === 'toast' && /^New objective/.test(e.text)) return [['task_new', {}]];
  if (e.type === 'boulder') return [['boulder', {}]];
  if (e.type === 'current_sweep') return [['current', {}]];
  if (e.type === 'puzzle') return e.solved ? [['plate', {}], ['gate', { delay: 0.18 }]] : [['plate', {}]]; // a field switch; the last one opens the way
  if (e.type === 'hall_gate_news' && !e.opened) return [['gate_shut', {}]];
  return [];
}
/** The fights that get the Masters' music and entrance: hall Masters (and rematches), the last arena room, Ron's last match, the Guardian. who: hooks.onBattle({ map, id }) */
export const isBoss = (who) => !!who && (!!who.masterRematch || /^master_|_hall_int_master$|_ron_final$|^arena_fighter_8$|^fin_ondravel_p/.test(who.id || ''));
/** Forced movement in a Master's hall: the floor carries you, so no footsteps. t: terrain -> cue */
export const slideCue = (t) => (t === 'ice' ? 'ice_scrape' : 'push_tile');
/** Team / Pack / Storage result -> cues. what: 'use' | 'store' | 'fetch' | 'lead' | 'hold' | 'take' | 'skill'. */
export function menuCues(what, r) {
  if (what === 'lead') return [['hold', {}]];
  if (r && r.ok === false) return [['error', {}]];
  if (what === 'use') return r?.cured ? [['cure', {}]] : [['heal_mon', {}]];
  if (what === 'skill') return r?.result === 'learned' || r?.result === 'swapped' ? [['skill_new', {}]] : [['error', { gain: 0.7 }]];
  return { store: [['store', {}]], fetch: [['fetch', {}]], hold: [['hold', {}]], take: [['unhold', {}]] }[what] || [];
}
/** Feeding screen sounds (src/feeds/feed_view.js ids) -> cue. */
export const FEED_CUES = { hover: 'cursor', pick: 'select', whoosh: 'lunge', munch: 'munch', yay: 'feed_like', meh: 'feed_plain', grump: 'feed_dislike', nope: 'error', pop: 'game_good', fanfare: 'race_record', open: 'open', close: 'close', tab: 'tab', plant: 'dig', harvest: 'pickup' };
/** One frame of a choice box (ui.js ask / qty) -> cue id or null. how: 'keys' | 'pick' (a mouse click on row v) | 'back'. */
export function modalCue(how, v) {
  if (how === 'back') return 'back'; if (how === 'pick') return v < 0 ? 'cursor' : 'select'; // below 0: the fewer / more buttons of an amount box
  return v?.a ? 'select' : v?.b ? 'back' : v?.dir ? 'cursor' : null;
}
/**
 * Rests that heal without the machine scene are heard too. The machine plays the jingle itself just before the rest is logged.
 * -> note(what): 'machine' (its jingle has played) | a scene.log type; true when the heal jingle still has to play.
 */
export function healWatch() {
  let played = false;
  return (what) => { if (what === 'machine') { played = true; return false; } if (what !== 'heal' && what !== 'blackout') return false; const need = what === 'heal' && !played; played = false; return need; };
}
/** Creatures that call out in a battle beat: name -> { mood, delay, gain }. Sent out: once it has landed. */
export const CRY_ON = { sendout: { mood: 'call', delay: 0.36, gain: 1 }, faint: { mood: 'faint', delay: 0, gain: 0.8 } };
/** Shops and other interiors with a door chime. */
export const isShopName = (n = '') => /^(shop|mart)_/.test(n);

/** Every walk-in warp runs as a 'door'; the tile you stand on says what it really is. tile: 'decoration|ground' names. -> cue id */
export function passageCue({ tile = '', warpKind = '', toCave = false } = {}) {
  if (/stairs/.test(warpKind + tile)) return 'stairs';
  if (/cave_entrance/.test(tile) || /^\|(cave|water|sand|grass|path|trail|snow)/.test(tile) || (toCave && !/door|mat/.test(tile))) return 'warp'; // open air: a cave mouth, a beach, a gap in the trees
  return 'door';
}

/** Real-time battle (src/rtb/view.js) event -> cues. */
export function rtbCues(e = {}) {
  const pan = panOf(e.who?.side === 'foe' ? 'p2' : e.who?.side === 'ally' ? 'p1' : ''), one = (id, x) => [[id, { pan, ...x }]];
  switch (e.type) {
    case 'cast': return one(castCue(e.el), { gain: e.who?.side === 'ally' ? 0.9 : 0.6 });
    case 'hit': return e.mult === 0 ? one('immune') : battleCues('hit', { s: e.who?.side === 'foe' ? 'p2' : 'p1', el: e.el, crit: e.crit, eff: e.mult > 1 ? 1 : e.mult < 1 ? -1 : 0 });
    case 'dodge': return one('miss', { gain: 0.6 });
    case 'fizzle': case 'crystalMiss': return one('miss', { gain: 0.5 });
    case 'splash': return one(hitCue(e.el), { gain: 0.6 });
    case 'heal': return one('heal_mon');
    case 'boost': return one('stat_up');
    case 'status': return one(e.status === 'drowsy' ? 'drowsy' : 'scorched');
    case 'overuse': return one('error');
    case 'faint': return one('faint');
    case 'sendOut': case 'swap': return one('sendout');
    case 'recall': return one('recall');
    case 'foeItem': return one('item');
    case 'xp': return one('xp');
    case 'levelup': return [['levelup', {}]];
    case 'crystalCast': return one('cap_beam');
    case 'crystalHit': return one('cap_absorb');
    case 'pulse': return one('cap_pulse' + Math.max(1, Math.min(4, e.n || 1)));
    case 'caught': return [['catch', {}]];
    case 'breakFree': return one('cap_break');
    default: return [];
  }
}
