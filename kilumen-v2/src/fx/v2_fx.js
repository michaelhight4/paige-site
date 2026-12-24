// Kilumen V2 FX + sound hooks (lane 2). window.kilumen.fx: { world, battle, wipe, ... }. Mounted by main.js after the world is ready;
// every wrap is additive and guarded, so if this file fails the game simply plays with the V1 effects.
import { V2WorldFx } from './v2_world_fx.js?v=v0.2.115-alpha';
import { V2BattleFx } from './v2_battle_fx.js?v=v0.2.115-alpha';
import { V2EvoFx } from './v2_evo_fx.js?v=v0.2.115-alpha';
import { V2GamesFx } from './v2_games_fx.js?v=v0.2.115-alpha';
import { Wipe } from './v2_wipe.js?v=v0.2.115-alpha';
import { rtbCues, logCues, menuCues, passageCue, isShopName, panOf, CRY_ON, DUCK_FOR, FEED_CUES, modalCue, healWatch, isBoss } from './v2_dispatch.js?v=v0.2.115-alpha';
import { cryFor } from '../audio/v2/cry.js?v=v0.2.115-alpha';
import { SPECIES, speciesById } from '../ui/data.js?v=v0.2.115-alpha';
import { isCaveName } from '../audio/v2/scape.js?v=v0.2.115-alpha';
import { fxPrefs, optionRows } from './v2_settings.js?v=v0.2.115-alpha';

/** Call `after` (or `before`) around obj[key] without changing its result. */
export function hook(obj, key, { before, after } = {}) {
  const o = obj?.[key]; if (typeof o !== 'function' || o._v2) return false;
  const f = function (...a) { let ctx; try { ctx = before?.apply(this, a); } catch (e) { console.warn('[v2 fx]', key, e); } const r = o.apply(this, a); try { after?.call(this, r, a, ctx); } catch (e) { console.warn('[v2 fx]', key, e); } return r; };
  f._v2 = true; obj[key] = f; return true;
}
const QUIET = new Set(['title', 'battle']);

/** The choice boxes over a menu are plain objects put in ui.modal: whatever is put there gets its sounds. */
export function hookModal(ui, sfx) {
  if (!ui || ui._v2Modal) return; ui._v2Modal = true; let cur = ui.modal ?? null; const say = (id) => { if (id) sfx(id); };
  const wrap = (m) => { if (!m?.handle?.length) return m; /* the "Saving..." box takes no input */ const h = m.handle, p = m.pick, b = m.back;
    m.handle = (q) => { say(modalCue('keys', q)); return h.call(m, q); }; if (p) m.pick = (i) => { say(modalCue('pick', i)); return p.call(m, i); }; if (b) m.back = () => { say(modalCue('back')); return b.call(m); }; return m; };
  Object.defineProperty(ui, 'modal', { configurable: true, enumerable: true, get: () => cur, set: (m) => { cur = wrap(m); } });
}

export function attachV2Fx(scene) {
  const audio = () => scene.audio, sfx = (id, o) => scene.audio?.sfx?.(id, o), wipe = new Wipe();
  const world = new V2WorldFx(scene, { audio }).attach(), battle = new V2BattleFx({ audio, scene: () => scene, cry: (sp, o) => cry(sp, o) });
  /** A creature calls out. sp: species id or name. */
  const cry = (sp, { mood, ...o } = {}) => { const s = speciesById(String(sp).toLowerCase()); return !!s && !!scene.audio?.cry?.(cryFor(s, { mood, byId: speciesById, pos: s.line == null || s.stage != null ? 0 : SPECIES.filter((x) => x.line === s.line).indexOf(s) }), o); };
  const menu = (what, r) => { for (const [id, o] of menuCues(what, r)) sfx(id, o); };
  const jingle = (id) => { sfx(id); if (DUCK_FOR[id]) battle.duck(id, DUCK_FOR[id]); };
  const evo = new V2EvoFx({ audio, scene: () => scene, jingle }), reduced = () => fxPrefs(scene).reduced, rested = healWatch(), boss = { on: false, job: 0 }, games = new V2GamesFx({ audio, jingle }).listen();
  const fx = {
    world, battle, evo, games, wipe, optionRows, sfx, jingle, cry, menu,
    /** Feeding screen: its sound ids through the game's own mixer. */
    feed: (id) => { if (FEED_CUES[id]) sfx(FEED_CUES[id]); return !!FEED_CUES[id]; },
    /** Sound of the warp under the player (overworld.js startWarp): 'door' | 'stairs' | 'warp'. */
    passage(spawn) { const m = scene.map, { x, y } = scene.player, nm = (l) => m._byId?.get(m.tile(l, x, y))?.name || ''; try { return passageCue({ tile: nm('decoration') + '|' + nm('ground'), warpKind: m.warpAt(x, y)?.kind, toCave: isCaveName(spawn?.map) }); } catch { return 'door'; } },
    /** Encounter sting + cover; resolves when the screen is covered (battle may open). kind: 'wild' | 'trainer'. */
    async encounter(kind = 'wild', { cover = true } = {}) { if (kind === 'trainer' && boss.on) kind = 'master'; sfx(kind === 'master' ? 'encounter_master' : kind === 'trainer' ? 'encounter_trainer' : 'encounter'); if (cover) await wipe.cover(kind, { reduced: reduced() }); },
    opened(root) { battle._ensure(root); wipe.reveal({ reduced: reduced() }); },
    async leave() { scene.audio?.tension?.(0); await wipe.cover('exit', { ms: 280, reduced: reduced() }); setTimeout(() => wipe.reveal({ reduced: reduced() }), 60); },
    rtb(evs) { for (const e of evs || []) for (const [id, o] of rtbCues(e)) { sfx(id, o); if (DUCK_FOR[id]) battle.duck(id, DUCK_FOR[id]); } for (const e of evs || []) { const c = CRY_ON[e.type === 'sendOut' || e.type === 'swap' ? 'sendout' : e.type], sp = e.who?.c?.species; if (c && sp) cry(sp, { ...c, pan: panOf(e.who.side === 'foe' ? 'p2' : 'p1') }); } },
    state: () => ({ world: world.state(), battle: battle.state(), wipe: wipe.active, boss: boss.on, prefs: fxPrefs(scene) }),
  };
  // warps: shop doors chime too; map edges, rail and skylift are not doors (startWarp plays fx.passage() for walk-in warps)
  hook(scene, 'startWarp', { before: () => !!scene.fade, after: (r, [spawn, kind], busy) => { if (busy || kind === 'dev') return; if (kind === 'door') { if (isShopName(spawn?.map) || isShopName(scene.map?.name)) sfx('door_shop', { delay: 0.16 }); return; } sfx(kind === 'edge' ? 'warp' : kind === 'rail' || kind === 'skylift' ? 'warp' : 'stairs', { gain: kind === 'edge' ? 0.5 : 1 }); } });
  // dialogue lists: the cursor and the choice are audible
  hook(scene.dialog, 'handle', { before: () => { const c = scene.dialog.cur; return { c, sel: c?.sel, open: c?.open }; }, after: (r, a, b) => { const c = scene.dialog.cur; if (b.c?.type !== 'ask' && b.c?.type !== 'inbox') return; if (c === b.c) { if (c.sel !== b.sel) sfx('cursor'); else if (c.open !== b.open) sfx(c.open == null ? 'back' : 'select'); } else if (a[0]?.a) sfx('select'); } });
  hook(scene, 'toggleBike', { before: () => scene.player?.mode, after: (r, a, was) => { if (r === 'not_here' || r === 'no_dismount') sfx('error'); if (scene.player?.mode === 'bike' && was !== 'bike') sfx('bike_bell'); } });
  let closedAt = null;
  // found items, prize money: every module reports them through scene.log
  hook(scene.log, 'push', { after: (r, es) => { for (const e of es) { for (const [id, o] of logCues(e)) sfx(id, o); if (e?.type === 'toast' && e.text === scene.config?.closedPathText && scene.tick - (closedAt ?? -1e9) > 60) { closedAt = scene.tick; sfx('error', { gain: 0.7 }); } if (e?.type === 'tideglide' && e.on && scene.party?.[0]) cry(scene.party[0].species, { gain: 0.7 }); /* it takes you on its back */ if (e?.type === 'boulder') world.scrape(...e.to); if (rested(e?.type)) jingle('heal'); if (e?.type === 'open2' && e.step === 'joined') cry(e.species, { delay: 0.3 }); } } });
  const withUi = (ui) => {
    const sys = scene.systems; // Team, Pack and Storage: what you just did, or why it did not work
    hook(sys?.bag, 'use', { after: (r, [, , o]) => { if (!o?.dry) menu('use', r); } }); hook(sys?.party, 'setLead', { after: () => menu('lead') }); hook(sys?.party, 'depositAt', { after: (r) => menu('store', r) }); hook(sys?.party, 'withdraw', { after: (r) => menu('fetch', r) });
    hook(sys?.party, 'setOrder', { before: () => sys.party.list[0], after: (r, a, was) => { if (sys.party.list[0] !== was) menu('lead'); } });
    hook(ui, '_make', { after: (scr, [id]) => { if (!scr || id === 'options') return; const tab = { after: () => sfx('tab') }; hook(scr, 'onTab', tab); hook(scr, 'onLR', tab); } }); // Options uses left / right for its sliders
    hook(scene.systems, 'makeShop', { after: (shop) => { for (const k of ['buy', 'sell']) hook(shop, k, { after: (r) => sfx(r?.ok ? 'coin' : 'error') }); hook(shop, 'maxBuy', { after: (r) => { if (r < 1) sfx('error'); } }); } }); // maxBuy is asked once, when you pick something to buy
    hook(scene.hooks, 'onBattle', { before: (who) => { boss.job++; boss.on = isBoss(who); scene.audio?.boss?.(boss.on); }, after: (r) => { const job = boss.job, end = () => setTimeout(() => { if (boss.job === job) { boss.on = false; scene.audio?.boss?.(false); } }, 900); Promise.resolve(r).then(end, end); } }); // the drums leave with the music; a next phase keeps them
    hook(ui, 'open', { before: () => ui.active, after: (r, [id], was) => { if (!was && !QUIET.has(id)) sfx('open'); } });
    hook(ui, '_closeRoot', { before: () => ui.root?.dataset.scr, after: (r, a, scr) => { scene.audio?.tension?.(0); if (scr && !QUIET.has(scr)) sfx('close'); } });
    hook(ui.fx, 'healFx', { before: () => { rested('machine'); jingle('heal'); } }); hookModal(ui, sfx);
    hook(ui.fx, 'evolveFx', { before: () => { evo.begin(); sfx('evolve_start'); }, after: (r, [o]) => { Promise.resolve(r).then((x) => { if (x && !x.skipped && !x.cancelled) { if (!evo.jingled) jingle('evolve_done'); if (o?.to) cry(o.to, { delay: 0.15 }); } }).catch(() => {}).then(() => evo.end()); } });
  };
  const ui = globalThis.kilumen?.ui; if (ui) withUi(ui); else globalThis.addEventListener?.('kilumen:ui-ready', () => withUi(globalThis.kilumen.ui), { once: true });
  scene.fx2 = fx; return fx;
}
