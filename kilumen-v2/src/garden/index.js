// Garden + merit shop wiring (Coder, Oct 30 2026). Draws the soil plots under characters (wraps scene.view -> life.under),
// handles plot interaction (wraps systems.onInteract: plant / water / harvest on the faced cell) and adds the
// merit shop screen ui.scr_merit_shop (same layout as RT Supply: tabs, list, side panel, qty + confirm). No map edits.
import { TILE } from '../overworld/constants.js?v=v0.2.115-alpha';
import { CROPS, SEED_TO_CROP, CANS, plotAt, plotsOn, gardenState, plotState, stageOf, plant, water, harvest, solidifyPlots } from './garden.js?v=v0.2.115-alpha';
import { MERIT_FIXED, dailyStock, meritState, buyMerit, grantMerit } from '../sports/merit.js?v=v0.2.115-alpha';
import { gt } from './strings.js?v=v0.2.115-alpha';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// crop colours for the ready sprite (pixel art drawn with rects; 16x16 grid scaled to the tile)
const CROP_COL = { carrot: '#e8822a', turnip: '#efe3f2', radish: '#d8394f', tomato: '#e0402e', pumpkin: '#f09a1c', sunroot: '#f4cf3a', glowbean: '#8ff0d8', drumleek: '#b6d65a' };

/** Pixel sprite for a plot (exported for tests / shots). px(x,y,w,h,col) in a 16x16 grid. */
export function plotPixels(stage, crop, wet) {
  const out = [], px = (x, y, w, h, c) => out.push([x, y, w, h, c]);
  // Raised planter, furniture rules: 35deg tilt (top face 9 rows, front face 5), light from the top-left,
  // top face ~25% lighter than the front in greyscale (dry 87 vs 69, wet 74 vs 55). Opaque colours only.
  px(1, 2, 14, 9, '#a07446');                        // wooden rim (top face)
  px(1, 2, 14, 1, '#bc8e58'); px(1, 2, 1, 9, '#bc8e58'); // lit top + left edges
  px(14, 3, 1, 8, '#8a6238');                        // shaded right rim
  px(2, 3, 12, 7, wet ? '#664328' : '#74502f');      // soil top
  for (const y of [5, 8]) px(3, y, 10, 1, wet ? '#563823' : '#5e3e24'); // furrows
  px(1, 11, 14, 4, wet ? '#4c3120' : '#5e3e26');     // front face
  px(1, 12, 14, 1, wet ? '#3e2818' : '#4c3220');     // plank seam
  px(14, 11, 1, 4, wet ? '#3e2818' : '#4c3220');     // front right corner shade
  px(1, 15, 14, 1, '#2e1e14');                       // ground contact line
  if (stage === 'seed') for (const [x, y] of [[4, 8], [8, 8], [12, 8], [6, 11], [10, 11]]) px(x, y, 1, 1, '#d9c08a');
  if (stage === 'sprout') for (const x of [4, 8, 12]) { px(x, 8, 1, 3, '#4f9a3a'); px(x - 1, 7, 1, 1, '#6cc24a'); px(x + 1, 7, 1, 1, '#6cc24a'); }
  if (stage === 'growing') for (const x of [4, 8, 12]) { px(x, 5, 1, 6, '#3f8a30'); px(x - 2, 6, 2, 2, '#5fb043'); px(x + 1, 4, 2, 2, '#5fb043'); px(x - 1, 9, 1, 1, '#6cc24a'); }
  if (stage === 'ready') {
    const c = CROP_COL[crop] || '#e0b030';
    for (const x of [4, 8, 12]) { px(x, 3, 1, 4, '#3f8a30'); px(x - 1, 2, 3, 1, '#5fb043'); px(x - 2, 7, 4, 4, c); px(x - 2, 7, 1, 1, '#fff3d0'); }
  }
  return out;
}

export function attachGarden(scene, { sys, sstate }) {
  const S = () => sys(), day = () => scene.clock?.day || 0, g = () => gardenState(S()?.state || (scene._gardenState ||= {}));
  const bag = () => S()?.bag, nm = (id) => bag()?.nameOf?.(id) || id;
  const cropName = (c) => nm(c);

  // ---- drawing: soil + crop under characters ----
  const drawPlots = (ctx, v) => {
    const map = v.map?.name || scene.map?.name; if (!map) return;
    const z = v.zoom, u = (TILE * z) / 16;
    for (const pl of plotsOn(map)) {
      const st = plotState(g(), pl.id, day()), stage = stageOf(st), wet = st?.watered === day();
      const ox = (pl.x * TILE - v.cam.x) * z, oy = (pl.y * TILE - v.cam.y) * z;
      if (v.stage?.ready) v.stage.propShadow(ctx, v, pl.x, pl.y); // V2: same sun and same night as everything else
      for (const [x, y, w, h, c0] of plotPixels(stage, st?.crop, wet)) { const c = v.stage?.ready ? v.stage.hex(v, c0) : c0; ctx.fillStyle = c; ctx.fillRect(Math.round(ox + x * u), Math.round(oy + y * u), Math.ceil(w * u), Math.ceil(h * u)); }
    }
  };
  if (typeof scene.view === 'function' && !scene._gardenView) {
    const view0 = scene.view.bind(scene); scene._gardenView = view0;
    scene.view = () => {
      const v = view0(), life = v.life;
      v.life = Object.create(life || null);
      v.life.under = (c, vv) => { life?.under?.call(life, c, vv); if (vv.stage?.ready) return; drawPlots(c, vv); };
      if (v.stage) v.stage.plots = drawPlots; // V2: the depth stage draws the beds before the props that stand in front of them
      // v0.2.109 perf: over/top must run on the REAL life object. Called on the Object.create wrapper, every cache living.js
      // writes on `this` (_noise, _cloud, _sprites, ...) landed on a throwaway object, so the 768x768 cloud noise + mask were
      // rebuilt every frame (~70% of phone frame time).
      if (life) { v.life.over = (c, vv) => life.over(c, vv); v.life.top = (c, vv) => life.top(c, vv); }
      else { v.life.over = () => {}; v.life.top = () => {}; }
      return v;
    };
  }

  // ---- interaction ----
  const say = (t) => scene.say?.([t], { name: null, portrait: null });
  const ask = async (t, ch) => (scene.ask ? scene.ask([t], ch) : 0);
  async function usePlot(pl) {
    const G = g(), b = bag(), d = day(), st = plotState(G, pl.id, d), stage = stageOf(st);
    if (stage === 'empty') {
      const seeds = Object.keys(SEED_TO_CROP).filter((s) => b?.count(s) > 0);
      if (!seeds.length) { await say(gt('garden.empty')); await say(gt('garden.plant_none')); return; }
      const k = await ask(`${gt('garden.empty')} ${gt('garden.plant_ask')}`, [...seeds.map((s) => `${nm(s)} ×${b.count(s)}`), gt('garden.cancel')]);
      if (k == null || k < 0 || k >= seeds.length) return;
      const r = plant(G, pl.id, seeds[k], d, b); if (r.ok) scene.fx2?.sfx('dig'); if (r.ok) await say(gt('garden.planted', { crop: cropName(r.crop) }));
      scene._dirty = true; return;
    }
    const crop = cropName(st.crop);
    if (stage === 'ready') {
      const k = await ask(gt('garden.ready', { crop }), [gt('garden.harvest_yes'), gt('garden.cancel')]); if (k !== 0) return;
      const r = harvest(G, pl.id, d, b); scene.fx2?.sfx(r.ok ? 'pickup' : 'error');
      await say(r.ok ? gt('garden.harvested', { n: r.n, crop }) : gt('garden.bag_full', { crop })); scene._dirty = true; return;
    }
    const k = await ask(`${gt(`garden.stage.${stage}`, { crop })} ${gt('garden.water_ask')}`, [gt('garden.water_yes'), gt('garden.cancel')]); if (k !== 0) return;
    const r = water(G, pl.id, d, b); if (r.ok) scene.fx2?.sfx('pour');
    await say(r.ok ? gt(CANS[r.can].instant ? 'garden.watered_merit' : 'garden.watered', { crop }) : r.reason === 'no_can' ? gt('garden.no_can') : gt('garden.watered_done'));
    scene._dirty = true;
  }
  const hook = (s) => {
    if (!s || s._gardenHooked) return; s._gardenHooked = true;
    const prev = s.onInteract.bind(s);
    s.onInteract = (fx, fy) => {
      const pl = plotAt(scene.map?.name, fx, fy); if (!pl) return prev(fx, fy);
      scene.script(() => usePlot(pl)); return true;
    };
    const enter0 = s.onMapEnter?.bind(s); // plots are solid (v0.2.115): every map enter, before anything else reads collision
    s.onMapEnter = (m) => { solidifyPlots(m); return enter0?.(m); };
    solidifyPlots(scene.map);
  };
  hook(S());

  // ---- merit shop screen ----
  const ui = () => S()?.ui || globalThis.window?.kilumen?.ui;
  const installScreen = (U) => {
    if (!U || U.scr_merit_shop) return;
    U.scr_merit_shop = function (arg = {}) {
      // QA Oct 30 2026 (Director): labels read too small; bigger tabs, rows, price chips and side notes on this screen only.
      if (typeof document !== 'undefined' && !document.getElementById('merit-shop-css')) { const st = document.createElement('style'); st.id = 'merit-shop-css'; st.textContent = '.merit-shop .ui-tab{font-size:1.25em;font-weight:800}.merit-shop .ui-row{font-size:1.15em}.merit-shop .price{font-size:1.1em}.merit-shop #meritinfo{font-size:1.1em}.merit-shop #meritinfo .sys-small{font-size:.95em}'; document.head.appendChild(st); }
      let mode = 0;
      const list = () => (mode === 0 ? dailyStock(day()) : MERIT_FIXED).map((x) => ({ ...x, name: nm(x.id), owned: bag().isKey?.(x.id) && bag().count(x.id) > 0 }));
      const desc = (id) => (CANS[id] ? gt(`merit.shop.desc.${id}`) : SEED_TO_CROP[id] ? gt('merit.shop.desc.seeds', { days: CROPS[SEED_TO_CROP[id]].days }) : '');
      const pts = () => meritState(sstate()).points;
      const info = (it) => (it ? `<b>${esc(it.name)}</b><p class="soft">${esc(desc(it.id))}</p><p class="soft">${esc(gt('merit.shop.in_pack', { n: bag().count(it.id) }))}</p>${mode === 0 ? `<p class="soft sys-small">${esc(gt('merit.shop.rotates'))}</p>` : ''}` : '');
      const scr = { scr: 'shop', pat: 'awning', title: gt('merit.shop.title'), glyph: 'shop', sel: 0, cols: 1, count: () => list().length,
        chips: () => `<span class="ui-chip merit-pts" data-aa="merit-pts">★ ${esc(gt('merit.shop.points', { points: pts() }))}</span>`,
        render: () => {
          const l = list();
          return `<div class="merit-shop" style="display:contents"><div class="ui-tabs"><div class="ui-tab ${mode === 0 ? 'on' : ''}" data-tab="0">${esc(gt('merit.shop.tab_today'))}</div><div class="ui-tab ${mode === 1 ? 'on' : ''}" data-tab="1">${esc(gt('merit.shop.tab_always'))}</div></div>
          <div class="ui-body sys-split"><div class="ui-panel ui-pad ui-grow ui-scroll" data-scr="shop" data-pat="awning" data-scroll>
            <ul class="ui-list" data-aa="merit-shop-${mode}">${l.map((it, i) => `<li class="ui-row" data-i="${i}" data-k="${esc(it.id)}"><span class="grow">${esc(it.name)}</span>${it.owned ? `<span class="soft">${esc(gt('merit.shop.owned'))}</span>` : `<span class="price">★ ${it.price}</span>`}</li>`).join('')}</ul></div>
            <div class="plate ui-pad sys-side" id="meritinfo">${info(l[scr.sel])}</div></div></div>`;
        },
        onTab: (t) => { mode = +t; scr.sel = 0; U.rerender(); },
        onLR: () => scr.onTab((mode + 1) % 2),
        onSel: (i) => { const el = U.stage?.querySelector('#meritinfo'); if (el) el.innerHTML = info(list()[i]); },
        hint: () => U.hintText([['◀▶', gt('merit.shop.hint_tabs')], ['A', gt('merit.shop.hint_pick')], ['B', gt('merit.shop.hint_back')]]),
        onA: async (i) => {
          const it = list()[i]; if (!it) return;
          if (it.owned) { U.note(gt('merit.shop.already')); return; }
          if (pts() < it.price) { U.note(gt('merit.shop.short', { short: it.price - pts() })); return; }
          const max = bag().isKey?.(it.id) ? 1 : Math.max(1, Math.min(99, Math.floor(pts() / it.price)));
          const n = max === 1 ? 1 : await U.qty({ name: it.name, price: it.price, unit: '★' }, max); if (!n) return;
          const k = await U.ask('shop', [gt('merit.shop.confirm', { item: it.name, count: n, total: it.price * n })], [gt('merit.shop.confirm_yes'), gt('merit.shop.confirm_no')], { pat: 'awning' });
          if (k !== 0) return;
          const r = buyMerit(sstate(), bag(), it.id, n, day()); scene.fx2?.sfx(r.ok ? 'coin' : 'error');
          U.note(r.ok ? gt('merit.shop.bought') : r.reason === 'short' ? gt('merit.shop.short', { short: r.short }) : r.reason === 'owned' ? gt('merit.shop.already') : gt('merit.shop.bag_full'));
          scene._dirty = true; U.rerender();
        },
        onBack: () => { U.toastFn?.(gt('merit.shop.bye')); return true; },
      };
      if (arg.onClose) { const prev = U._onClose; U._onClose = () => { prev?.(); arg.onClose(); }; }
      return scr;
    };
  };
  installScreen(ui());
  async function openMeritShop() {
    await S()?.ready; const U = ui(); installScreen(U); if (!U) return;
    await new Promise((resolve) => U.open('merit_shop', { onClose: resolve }));
  }
  scene.openMeritShop = openMeritShop;
  // integ9 (Oct 30 2026): dev-only merit grant so testers can buy at the Merit Counter (kilumenDev exists only with ?dev, src/alpha.js)
  if (globalThis.kilumenDev) globalThis.kilumenDev.grantMerit = (n = 100) => grantMerit(sstate(), n);
  return { openMeritShop, usePlot, drawPlots };
}
