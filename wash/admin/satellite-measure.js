// Water Works admin: satellite polygon square-footage measurer + upgraded Quick Quote.
// Pure geodesic math is exported at the top (Node-testable); the browser UI lives below and is only
// touched when mountQuickQuote() is called, so this module can be imported by Node tests unchanged.
import { esc, moneyFmt, SURFACES, quoteLines, techJobBreakdown } from '../quote-math.js?v=18';
import { guessGeo } from '../store.js?v=19';
import { checkServiceArea, checkPoint, homeBaseFrom, adminWarningHtml, ensureServiceAreaStyle } from '../service-area.js?v=20261224sa1';

// ======================= PURE MATH =======================
export const SQ_METERS_TO_SQ_FEET = 10.763910416709722;
// [BOT-DECIDED] Question: which earth radius for spherical-excess area? Options: WGS84 equatorial 6,378,137 m,
// mean radius 6,371,008.8 m, authalic (equal-area) radius 6,371,007.2 m.
// Choice: WGS84 authalic radius 6,371,007.2 m, the sphere with the same surface area as the WGS84 ellipsoid,
// which keeps polygon areas within well under 1% at parcel scale.
export const EARTH_RADIUS_M = 6371007.2;

const toRad = (d) => (Number(d) * Math.PI) / 180;

function normPoint(p) {
  if (!p) return null;
  const lat = Array.isArray(p) ? p[0] : (p.lat ?? p.latitude);
  const lng = Array.isArray(p) ? p[1] : (p.lng ?? p.lon ?? p.longitude);
  const a = Number(lat); const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { lat: a, lng: b };
}

// Spherical excess polygon area (same family of formula Google Maps geometry uses), in square feet.
// Winding-order independent; returns 0 for fewer than 3 valid points.
export function geodesicPolygonAreaSqFt(latLngs) {
  const pts = (Array.isArray(latLngs) ? latLngs : []).map(normPoint).filter(Boolean);
  // drop a duplicated closing vertex if present
  if (pts.length > 1) {
    const f = pts[0]; const l = pts[pts.length - 1];
    if (Math.abs(f.lat - l.lat) < 1e-12 && Math.abs(f.lng - l.lng) < 1e-12) pts.pop();
  }
  if (pts.length < 3) return 0;
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    let dLng = toRad(p2.lng - p1.lng);
    if (dLng > Math.PI) dLng -= 2 * Math.PI;
    if (dLng < -Math.PI) dLng += 2 * Math.PI;
    total += dLng * (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
  }
  const sqm = Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
  return sqm * SQ_METERS_TO_SQ_FEET;
}

// Roof pitch multipliers: pitched roof surface = flat (plan) area x sqrt(1 + (rise/12)^2).
export const ROOF_PITCHES = {
  flat: { label: 'Flat / low-slope (0–2/12)', ratio: '0/12', multiplier: 1.0 },
  low: { label: 'Low pitch (4/12)', ratio: '4/12', multiplier: 1.054 },
  standard: { label: 'Standard pitch (6/12)', ratio: '6/12', multiplier: 1.118 },
  steep: { label: 'Steep pitch (8/12)', ratio: '8/12', multiplier: 1.202 },
  very_steep: { label: 'Very steep (10/12)', ratio: '10/12', multiplier: 1.302 },
};
export const DEFAULT_ROOF_PITCH = 'standard';

export function roofPitchMultiplier(pitchKey) {
  const p = ROOF_PITCHES[pitchKey];
  return p ? p.multiplier : 1;
}

export function applyRoofPitchMultiplier(sqFt, pitchKey) {
  const n = Number(sqFt);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n * roofPitchMultiplier(pitchKey);
}

export const MEASURE_SURFACES = {
  pad: { label: 'Driveway / Slabs', color: '#38bdf8' },
  home: { label: 'Home Footprint', color: '#fde047' },
  roof: { label: 'Roof', color: '#fb7185' },
};

// shapes: [{ id, surface: 'pad'|'home'|'roof', points: [{lat,lng}...], pitch?: pitchKey }]
// Returns plan (flat) sq ft and billed sq ft per surface; roof billed sq ft applies each shape's pitch
// (or defaultPitch when the shape has none).
export function summarizeMeasuredShapes(shapes, defaultPitch = DEFAULT_ROOF_PITCH) {
  const out = {
    pad: { count: 0, plan_sqft: 0, sqft: 0 },
    home: { count: 0, plan_sqft: 0, sqft: 0 },
    roof: { count: 0, plan_sqft: 0, sqft: 0 },
    shapes: [],
  };
  for (const s of Array.isArray(shapes) ? shapes : []) {
    if (!s || !out[s.surface]) continue;
    const plan = geodesicPolygonAreaSqFt(s.points);
    const pitch = s.surface === 'roof' ? (ROOF_PITCHES[s.pitch] ? s.pitch : defaultPitch) : null;
    const billed = s.surface === 'roof' ? applyRoofPitchMultiplier(plan, pitch) : plan;
    out[s.surface].count += 1;
    out[s.surface].plan_sqft += plan;
    out[s.surface].sqft += billed;
    out.shapes.push({ id: s.id, surface: s.surface, index: out[s.surface].count, plan_sqft: plan, sqft: billed, pitch });
  }
  for (const k of SURFACES) {
    out[k].plan_sqft = Math.round(out[k].plan_sqft);
    out[k].sqft = Math.round(out[k].sqft);
  }
  return out;
}

// ======================= TILE SOURCES =======================
export const ESRI_IMAGERY_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
export const ESRI_ATTRIBUTION = 'Imagery &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community';
export const GOOGLE_KEY_STORAGE = 'pw_google_maps_api_key';
export const IMAGERY_SOURCE_STORAGE = 'pw_satellite_imagery_source';

export function readGoogleMapsKey(storage) {
  try { return String(storage?.getItem(GOOGLE_KEY_STORAGE) || '').trim(); } catch { return ''; }
}

// Google Map Tiles API (the official way to use Google imagery in a non-Google map like Leaflet):
// POST createSession -> session token -> 2dtiles satellite tiles. Requires "Map Tiles API" enabled on the key.
export async function createGoogleTileSession(key, fetchImpl = globalThis.fetch) {
  const r = await fetchImpl('https://tile.googleapis.com/v1/createSession?key=' + encodeURIComponent(key), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mapType: 'satellite', language: 'en-US', region: 'US', scale: 'scaleFactor1x' }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.session) throw new Error(j?.error?.message || 'Google satellite tiles unavailable for this key.');
  return j.session;
}

export function googleTileUrl(session, key) {
  return 'https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=' + encodeURIComponent(session) + '&key=' + encodeURIComponent(key);
}

// ======================= QUICK QUOTE UI =======================
// [BOT-DECIDED] Question: the rate table has three grime tiers named Clean / Mild / Dirty; the brief asks for Mild / Moderate / Heavy.
// Choice: show Mild / Moderate / Heavy mapped in order to the existing clean / mild / dirty rates (no price changes).
export const QQ_GRIME = [
  { value: 'clean', label: 'Mild' },
  { value: 'mild', label: 'Moderate' },
  { value: 'dirty', label: 'Heavy' },
];

const QQ_SURFACE_LABEL = { pad: 'Driveway / Slabs', home: 'Home Footprint', roof: 'Roof' };

function injectStyles() {
  if (document.getElementById('sat-measure-css')) return;
  const st = document.createElement('style');
  st.id = 'sat-measure-css';
  st.textContent = `
.qq2{display:grid;gap:14px;margin-top:10px}
.qq2 *{box-sizing:border-box}
.qq2-grid{display:grid;gap:12px}
@media(min-width:900px){.qq2-grid.map-costs{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)}}
.qq2-modes,.qq2-tools,.qq2-src{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.qq2-pill{border:2px solid rgba(148,163,184,.5);background:rgba(8,20,48,.7);color:#e2e8f0;border-radius:999px;padding:8px 14px;font-weight:700;cursor:pointer;min-height:44px}
.qq2-apply-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:12px;border:1.5px solid rgba(56,189,248,.45);background:rgba(8,20,48,.82);margin-top:8px}
.qq2-apply-totals{font-size:14px;line-height:1.45;color:#e2e8f0}
.qq2-apply-totals b{color:#fde047}
@media(max-width:600px){#qq2-map{height:clamp(280px,48vh,400px)}.qq2-tools .btn,.qq2-apply-bar .btn{flex:1 1 auto;min-height:44px}.qq2-surf input[type=number],.qq2-surf select{max-width:none}}
.qq2-pill[aria-pressed=true]{border-color:var(--pill,#38bdf8);box-shadow:0 0 0 2px var(--pill,#38bdf8) inset;color:#fff}
.qq2-pill .dot{display:inline-block;width:12px;height:12px;border-radius:50%;background:var(--pill);margin-right:6px;vertical-align:-1px}
#qq2-map{width:100%;height:clamp(320px,55vh,560px);border-radius:14px;border:2px solid rgba(56,189,248,.6);background:#0b1220;cursor:crosshair;touch-action:none}
#qq2-map .leaflet-container{cursor:crosshair}
.qq2-mapwrap{position:relative}
.qq2-live{position:absolute;z-index:500;left:10px;bottom:22px;background:rgba(5,11,28,.85);color:#fff;padding:4px 10px;border-radius:8px;font-weight:700;pointer-events:none}
.qq2-shapes{list-style:none;padding:0;margin:6px 0 0;display:grid;gap:6px}
.qq2-shapes li{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;border-radius:10px;background:rgba(8,20,48,.7);border-left:5px solid var(--pill,#38bdf8);cursor:pointer}
.qq2-shapes li.sel{outline:2px solid #fff}
.qq2-shapes button{background:transparent;border:0;color:#fda4af;font-size:18px;cursor:pointer;min-width:36px;min-height:36px}
.qq2-surf{border:1.5px solid rgba(56,189,248,.35);border-radius:12px;padding:10px 12px;display:grid;gap:8px}
.qq2-surf h4{margin:0}
.qq2-surf .qq2-checks{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.qq2-surf label.check{display:inline-flex;gap:6px;align-items:center}
.qq2-surf input[type=number],.qq2-surf select{width:100%;max-width:220px}
.qq2-total{font-size:1.4rem}
.qq2 .cost .rowline{display:flex;justify-content:space-between;gap:10px}
.qq2-save{display:grid;gap:8px}
@media(min-width:720px){.qq2-save{grid-template-columns:1fr 1fr 1fr auto;align-items:end}}
.qq2 input,.qq2 select{max-width:100%}
`;
  document.head.appendChild(st);
}

export function mountQuickQuote(root, ctx) {
  const box = root.querySelector('#quick-quote');
  if (!box) return null;
  injectStyles();
  const { api, db, accounts, currentAdmin, toast, lookupProperty, propertyIntelHtml, MIN_LOOKUP_CHARS, show } = ctx;
  const storage = (() => { try { return window.localStorage; } catch { return null; } })();

  const state = {
    intel: null,
    point: null, // job location {lat,lng,approx,label}
    shapes: [],
    draft: [],
    mode: 'pad',
    pitch: DEFAULT_ROOF_PITCH,
    selected: null,
    nextId: 1,
    sqft: { pad: '', home: '', roof: '' },
    svc: {
      pad: { classic: true, soft: false, grime: 'mild' },
      home: { classic: true, soft: false, grime: 'mild' },
      roof: { classic: false, soft: true, grime: 'mild' },
    },
    source: 'esri',
  };
  try { if (storage?.getItem(IMAGERY_SOURCE_STORAGE) === 'google' && readGoogleMapsKey(storage)) state.source = 'google'; } catch { /* ignore */ }

  box.querySelector('.hint').textContent = 'Type square footage directly, look up a caller\u2019s address for public-record intel, or trace slabs on the satellite map. Pick services and grime per surface for a live customer estimate and your personal drive, fuel, and profit breakdown.';
  box.querySelector('.eyebrow').textContent = 'Satellite Sq-Ft Estimator · Quick Quote';
  box.querySelector('#qq-h').textContent = 'Satellite Slab, Home & Roof Estimator';
  const form = box.querySelector('#quick-quote-form');
  form.querySelector('label[for="qq-address"]').textContent = 'Street address (optional)';
  form.querySelector('#qq-go').textContent = 'Look Up Address';
  const results = box.querySelector('#qq-results');
  results.hidden = true;

  const ui = document.createElement('div');
  ui.className = 'qq2';
  ui.id = 'qq2';
  ui.innerHTML = `
    <div id="qq2-intel"></div>
    <div class="qq2-grid map-costs">
      <div class="qq2-mapcol">
        <div class="qq2-modes" role="group" aria-label="Surface to measure">
          ${Object.entries(MEASURE_SURFACES).map(([k, m]) => `<button type="button" class="qq2-pill" data-qq2-mode="${k}" style="--pill:${m.color}" aria-pressed="${k === 'pad'}"><span class="dot"></span>${esc(m.label)}</button>`).join('')}
          <label class="check" id="qq2-pitch-wrap">Roof pitch <select id="qq2-pitch" aria-label="Roof pitch">${Object.entries(ROOF_PITCHES).map(([k, p]) => `<option value="${k}" ${k === state.pitch ? 'selected' : ''}>${esc(p.label)} ×${p.multiplier.toFixed(3)}</option>`).join('')}</select></label>
        </div>
        <div class="qq2-src" id="qq2-src"></div>
        <div class="qq2-mapwrap"><div id="qq2-map" aria-label="Satellite measuring map"></div><div class="qq2-live" id="qq2-live" hidden></div></div>
        <p class="hint" id="qq2-maphint">Pick <b>Driveway / Slabs</b>, <b>Home Footprint</b>, or <b>Roof</b>, then tap each corner on the satellite image. Press <b>Finish Shape</b> after 3+ corners, then hit <b>Apply to Quote</b> (or override any sq ft by hand).</p>
        <div class="qq2-tools">
          <button class="btn ghost sm" type="button" id="qq2-undo">Undo Point</button>
          <button class="btn sm" type="button" id="qq2-finish">Finish Shape</button>
          <button class="btn ghost sm" type="button" id="qq2-del">Delete Selected / Last Shape</button>
          <button class="btn ghost sm" type="button" id="qq2-clear">Clear All</button>
          <button class="btn ghost sm" type="button" id="qq2-home">Center on Home Base</button>
        </div>
        <div class="qq2-apply-bar" id="qq2-apply-bar">
          <div class="qq2-apply-totals" id="qq2-apply-totals">Measured: <b>0</b> sq ft — draw polygons on the satellite map, then apply to quote.</div>
          <button class="btn sm" type="button" id="qq2-apply">Apply to Quote</button>
        </div>
        <div class="qq-row">
          <div class="f"><label for="qq2-search">Find another address on the map</label><input id="qq2-search" type="text" maxlength="160" placeholder="Any street address"></div>
          <button class="btn ghost sm" type="button" id="qq2-search-go">Go</button>
        </div>
        <ul class="qq2-shapes" id="qq2-shapes" aria-label="Measured shapes"></ul>
      </div>
      <div class="qq2-calc">
        <div id="qq2-surfaces"></div>
        <div id="qq2-out" aria-live="polite"></div>
        <details class="step-details qq2-savebox"><summary>Save as New Quote in Inbox</summary>
          <div class="step-details-body qq2-save">
            <div class="f"><label for="qq2-name">Customer name</label><input id="qq2-name" type="text" maxlength="80" autocomplete="name"></div>
            <div class="f"><label for="qq2-phone">Phone</label><input id="qq2-phone" type="tel" maxlength="24" autocomplete="tel"></div>
            <div class="f"><label for="qq2-assign">Assign to</label><select id="qq2-assign"></select></div>
            <button class="btn sm" type="button" id="qq2-save">Save Quote</button>
            <p class="err" id="qq2-save-err" role="alert"></p>
          </div>
        </details>
      </div>
    </div>`;
  results.insertAdjacentElement('afterend', ui);

  const $ = (sel) => ui.querySelector(sel);

  // ---------- surfaces / services ----------
  function renderSurfaces() {
    $('#qq2-surfaces').innerHTML = SURFACES.map((k) => {
      const s = state.svc[k];
      return `<div class="qq2-surf" data-qq2-surf="${k}">
        <h4>${esc(QQ_SURFACE_LABEL[k])}</h4>
        <div class="f"><label for="qq2-sqft-${k}">${esc(QQ_SURFACE_LABEL[k])} sq ft</label>
          <input id="qq2-sqft-${k}" data-qq2-sqft="${k}" type="number" inputmode="numeric" min="0" max="50000" step="1" value="${esc(String(state.sqft[k] ?? ''))}"></div>
        <div class="qq2-checks">
          <label class="check"><input type="checkbox" data-qq2-classic="${k}" ${s.classic ? 'checked' : ''}> Classic Wash</label>
          <label class="check"><input type="checkbox" data-qq2-soft="${k}" ${s.soft ? 'checked' : ''}> Soft Wash</label>
          <label>Grime <select data-qq2-grime="${k}" aria-label="${esc(QQ_SURFACE_LABEL[k])} grime level">${QQ_GRIME.map((g) => `<option value="${g.value}" ${g.value === s.grime ? 'selected' : ''}>${g.label}</option>`).join('')}</select></label>
        </div>
      </div>`;
    }).join('');
    ui.querySelectorAll('[data-qq2-sqft]').forEach((inp) => { inp.oninput = () => { state.sqft[inp.dataset.qq2Sqft] = inp.value; renderOutput(); }; });
    ui.querySelectorAll('[data-qq2-classic]').forEach((inp) => { inp.onchange = () => { state.svc[inp.dataset.qq2Classic].classic = inp.checked; renderOutput(); }; });
    ui.querySelectorAll('[data-qq2-soft]').forEach((inp) => { inp.onchange = () => { state.svc[inp.dataset.qq2Soft].soft = inp.checked; renderOutput(); }; });
    ui.querySelectorAll('[data-qq2-grime]').forEach((inp) => { inp.onchange = () => { state.svc[inp.dataset.qq2Grime].grime = inp.value; renderOutput(); }; });
  }

  function syncSqftInputs() {
    for (const k of SURFACES) {
      const inp = ui.querySelector(`[data-qq2-sqft="${k}"]`);
      if (inp && document.activeElement !== inp) inp.value = state.sqft[k] ?? '';
    }
  }

  function surfacesForQuote() {
    return SURFACES.map((k) => ({
      surface_type: k,
      sq_ft: Math.max(0, Number(state.sqft[k]) || 0),
      grime_level: state.svc[k].grime,
      default_grime: 'mild',
      pressure_wash: !!state.svc[k].classic,
      soft_wash: !!state.svc[k].soft,
    }));
  }

  function currentQuote() {
    const surfaces = surfacesForQuote();
    return { surfaces, q: quoteLines(surfaces, db().rates, db().settings.minimum_charge) };
  }

  function jobPoint() {
    if (state.point) return state.point;
    const addr = box.querySelector('#qq-address').value.trim();
    if (addr.length >= 5) { const g = guessGeo(addr); if (g && g.lat != null) return { lat: Number(g.lat), lng: Number(g.lng), approx: true }; }
    return null;
  }

  function renderOutput() {
    const { surfaces, q } = currentQuote();
    const me = currentAdmin();
    const tech = accounts().find((a) => a.id === me.id) || me;
    const point = jobPoint();
    const b = techJobBreakdown({
      job: { pay_in_cash: false }, tech, jobPoint: point, lines: q.lines, revenue: q.total,
      settings: db().settings, chemicals: db().chemicals, usage: db().usage,
    });
    const who = esc(b.tech_name);
    const lineRow = (l) => `<div class="rowline"><span>${esc(QQ_SURFACE_LABEL[l.surface_type] || l.surface_type)} · ${l.service_type === 'pressure_wash' ? 'Classic Wash' : 'Soft Wash'} · ${Number(l.sq_ft).toLocaleString('en-US')} sq ft × ${moneyFmt(l.rate_per_sqft)}</span><b>${moneyFmt(l.line_total)}</b></div>`;
    const skipped = surfaces.filter((s) => s.sq_ft > 0 && s.pressure_wash && s.surface_type === 'roof');
    const leg = (l, i) => `<div class="rowline leg"><span>${i + 1}. ${esc(l.from)} → ${esc(l.to)}</span><b>${l.miles.toFixed(1)} mi · ${l.minutes} min</b></div>`;
    $('#qq2-out').innerHTML = `
      <div class="cost" id="qq2-estimate">
        <h3>Customer Estimate</h3>
        ${q.lines.length ? q.lines.map(lineRow).join('') : '<p class="hint">Enter square footage (or trace shapes) and pick at least one service.</p>'}
        ${q.lines.length ? `<div class="rowline"><span>Subtotal</span><b>${moneyFmt(q.subtotal)}</b></div>` : ''}
        ${q.discountApplied ? `<div class="rowline"><span>${esc(q.discountLabel)}</span><b>−${moneyFmt(q.discount)}</b></div>` : ''}
        ${q.minimum_applied ? `<div class="rowline"><span>Minimum charge applied</span><b>${moneyFmt(db().settings.minimum_charge)}</b></div>` : ''}
        ${skipped.length ? '<p class="hint">Classic Wash is not offered on roofs (Soft Wash only), so it is not priced.</p>' : ''}
        <div class="rowline qq2-total"><span><b>Customer Estimate</b></span><b id="qq2-total">${moneyFmt(q.lines.length ? q.total : 0)}</b></div>
      </div>
      <details class="step-details tech-route" open id="qq2-route"><summary>${who}'s Personal Route &amp; Profit Breakdown</summary>
        <div class="step-details-body">
          <p class="hint">Signed in as ${who}${b.mpg_source === 'tech' ? ` · ${who}'s vehicle: ${esc(String(b.mpg))} MPG` : ` · Default ${esc(String(b.mpg))} MPG`} · Gas ${moneyFmt(b.fuel_price_per_gal)}/gal</p>
          ${b.home_fallback ? `<p class="hint route-prompt">Add your home address in Team for personal drive/fuel math. Using the company Home Base for now.</p>` : ''}
          ${!point ? '<p class="hint">Look up or type a street address to calculate drive miles.</p>' : ''}
          ${point?.approx ? '<p class="hint">Job location estimated from the address (city-level). Look Up Address for a precise pin.</p>' : ''}
          ${point ? `<div class="cost route-legs">
            <p class="route-leg-title">Outbound: ${who} Home → pre-service stops → Job Site</p>
            ${b.outbound.map(leg).join('')}
            <p class="route-leg-title">Return: Job Site → return stops → ${who} Home</p>
            ${b.return.map(leg).join('')}
            <div class="rowline"><span><b>Total drive</b></span><b>${b.total_miles.toFixed(1)} mi · ${b.total_minutes} min</b></div></div>` : ''}
          <div class="cost">
            <div class="rowline"><span>Fuel (${esc(String(b.mpg))} MPG)</span><b>${esc(String(b.fuel_gallons))} gal · ${moneyFmt(b.fuel_cost)}</b></div>
            <div class="rowline"><span>Chemicals (Classic = $0)</span><b>${moneyFmt(b.chem_cost)}</b></div>
            <div class="rowline"><span>Stripe processing fee (2.9% + $0.30)</span><b>${moneyFmt(b.stripe_fee)}</b></div>
            <div class="rowline"><span>Total cost</span><b>${moneyFmt(b.total_cost)}</b></div>
            <div class="rowline"><span>Net profit / margin</span><b class="tone-${b.tone}" id="qq2-profit">${moneyFmt(q.lines.length ? b.net_profit : 0)} · ${esc(String(q.lines.length ? b.margin_pct : 0))}%</b></div>
          </div>
        </div>
      </details>`;
  }

  function renderAssign() {
    const sel = $('#qq2-assign');
    const me = currentAdmin();
    sel.innerHTML = `<option value="${esc(me.id)}">Me (${esc(me.display_name)})</option><option value="">Unassigned</option>` +
      accounts().filter((a) => a.active !== false && a.id !== me.id).map((a) => `<option value="${esc(a.id)}">${esc(a.display_name)}</option>`).join('');
  }

  // ---------- map ----------
  let map = null; let layerGroup = null; let tileLayer = null; let pin = null; let googleSession = null;
  const L_ = () => globalThis.L;

  function esriLayer() {
    return L_().tileLayer(ESRI_IMAGERY_URL, { maxZoom: 20, maxNativeZoom: 19, attribution: ESRI_ATTRIBUTION });
  }

  async function setTileSource(src) {
    if (!map) return;
    const note = $('#qq2-src-note');
    if (tileLayer) map.removeLayer(tileLayer);
    if (src === 'google') {
      const key = readGoogleMapsKey(storage);
      try {
        if (!key) throw new Error('No Google Maps API key saved.');
        if (!googleSession) googleSession = await createGoogleTileSession(key);
        tileLayer = L_().tileLayer(googleTileUrl(googleSession, key), { maxZoom: 20, maxNativeZoom: 20, attribution: 'Imagery &copy; Google' });
        state.source = 'google';
        if (note) note.textContent = 'Showing Google satellite imagery (Map Tiles API).';
      } catch (e) {
        tileLayer = esriLayer();
        state.source = 'esri';
        if (note) note.textContent = 'Google satellite unavailable (' + (e.message || e) + '). Using free Esri World Imagery.';
      }
    } else {
      tileLayer = esriLayer();
      state.source = 'esri';
      if (note) note.textContent = '';
    }
    tileLayer.addTo(map);
    try { storage?.setItem(IMAGERY_SOURCE_STORAGE, state.source); } catch { /* ignore */ }
    renderSourceToggle();
  }

  function renderSourceToggle() {
    const key = readGoogleMapsKey(storage);
    const el = $('#qq2-src');
    if (!key) { el.innerHTML = '<span class="hint">Satellite: free Esri World Imagery. (Optional Google Maps key can be added in Settings.)</span>'; return; }
    el.innerHTML = `<span class="hint">Satellite source:</span>
      <button type="button" class="qq2-pill" data-qq2-src="esri" aria-pressed="${state.source === 'esri'}">Esri (free)</button>
      <button type="button" class="qq2-pill" data-qq2-src="google" aria-pressed="${state.source === 'google'}">Google Satellite</button>
      <span class="hint" id="qq2-src-note"></span>`;
    el.querySelectorAll('[data-qq2-src]').forEach((b) => { b.onclick = () => setTileSource(b.dataset.qq2Src); });
  }

  function ensureMap() {
    if (map || typeof L_ === 'undefined') return;
    const s = db().settings;
    map = L_().map('qq2-map', { maxZoom: 20, doubleClickZoom: false }).setView([Number(s.home_lat), Number(s.home_lng)], 18);
    layerGroup = L_().layerGroup().addTo(map);
    setTileSource(state.source);
    map.on('click', (e) => {
      state.draft.push({ lat: e.latlng.lat, lng: e.latlng.lng });
      drawShapes();
    });
    if (state.point) centerOn(state.point, 19);
  }

  function centerOn(pt, zoom = 19) {
    if (!map || !pt) return;
    map.setView([pt.lat, pt.lng], zoom);
    if (pin) map.removeLayer(pin);
    pin = L_().circleMarker([pt.lat, pt.lng], { radius: 6, color: '#fff', fillColor: '#f43f5e', fillOpacity: 1, weight: 2, interactive: false }).addTo(map);
  }

  function drawShapes() {
    if (!map) return;
    layerGroup.clearLayers();
    const summary = summarizeMeasuredShapes(state.shapes, state.pitch);
    for (const s of state.shapes) {
      const color = MEASURE_SURFACES[s.surface].color;
      const poly = L_().polygon(s.points.map((p) => [p.lat, p.lng]), { color, weight: s.id === state.selected ? 4 : 2, fillColor: color, fillOpacity: s.id === state.selected ? 0.45 : 0.28 });
      const info = summary.shapes.find((x) => x.id === s.id);
      poly.bindTooltip(`${MEASURE_SURFACES[s.surface].label} #${info?.index ?? ''} · ${Math.round(info?.sqft ?? 0).toLocaleString('en-US')} sq ft`, { permanent: false, direction: 'center' });
      poly.on('click', (e) => { L_().DomEvent.stopPropagation(e); state.selected = s.id; drawShapes(); renderShapeList(); });
      poly.addTo(layerGroup);
    }
    if (state.draft.length) {
      const color = MEASURE_SURFACES[state.mode].color;
      const ll = state.draft.map((p) => [p.lat, p.lng]);
      if (state.draft.length >= 3) L_().polygon(ll, { color, weight: 2, dashArray: '6 4', fillColor: color, fillOpacity: 0.2 }).addTo(layerGroup);
      else if (state.draft.length === 2) L_().polyline(ll, { color, weight: 2, dashArray: '6 4' }).addTo(layerGroup);
      for (const p of ll) L_().circleMarker(p, { radius: 5, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1, interactive: false }).addTo(layerGroup);
    }
    const live = $('#qq2-live');
    if (state.draft.length >= 3) {
      const plan = geodesicPolygonAreaSqFt(state.draft);
      const billed = state.mode === 'roof' ? applyRoofPitchMultiplier(plan, state.pitch) : plan;
      live.hidden = false;
      live.textContent = `Drawing ${MEASURE_SURFACES[state.mode].label}: ${Math.round(billed).toLocaleString('en-US')} sq ft`;
    } else {
      live.hidden = state.draft.length === 0;
      live.textContent = state.draft.length ? `${state.draft.length} corner${state.draft.length > 1 ? 's' : ''} · need ${3 - state.draft.length} more` : '';
    }
  }

  function renderShapeList() {
    const summary = summarizeMeasuredShapes(state.shapes, state.pitch);
    $('#qq2-shapes').innerHTML = summary.shapes.map((x) => `<li data-qq2-shape="${x.id}" class="${x.id === state.selected ? 'sel' : ''}" style="--pill:${MEASURE_SURFACES[x.surface].color}">
      <span>${esc(MEASURE_SURFACES[x.surface].label)} #${x.index} — ${Math.round(x.sqft).toLocaleString('en-US')} sq ft${x.surface === 'roof' ? ` <small>(flat ${Math.round(x.plan_sqft).toLocaleString('en-US')} × ${roofPitchMultiplier(x.pitch).toFixed(3)} ${esc(ROOF_PITCHES[x.pitch]?.ratio || '')})</small>` : ''}</span>
      <button type="button" data-qq2-rm="${x.id}" aria-label="Delete ${esc(MEASURE_SURFACES[x.surface].label)} #${x.index}">×</button></li>`).join('') +
      (summary.shapes.length ? `<li class="qq2-sum" style="cursor:default"><span>Measured totals: Driveway/Slabs ${summary.pad.sqft.toLocaleString('en-US')} · Home Footprint ${summary.home.sqft.toLocaleString('en-US')} · Roof ${summary.roof.sqft.toLocaleString('en-US')} sq ft</span></li>` : '');
    const applyTotals = $('#qq2-apply-totals');
    if (applyTotals) {
      applyTotals.innerHTML = summary.shapes.length
        ? `Measured: Driveway/Slabs <b>${summary.pad.sqft.toLocaleString('en-US')}</b> · Home <b>${summary.home.sqft.toLocaleString('en-US')}</b> · Roof <b>${summary.roof.sqft.toLocaleString('en-US')}</b> sq ft`
        : 'Measured: <b>0</b> sq ft — draw polygons on the satellite map, then apply to quote.';
    }
    ui.querySelectorAll('[data-qq2-shape]').forEach((li) => {
      li.onclick = (e) => {
        if (e.target.closest('[data-qq2-rm]')) return;
        state.selected = Number(li.dataset.qq2Shape) || li.dataset.qq2Shape;
        drawShapes(); renderShapeList();
      };
    });
    ui.querySelectorAll('[data-qq2-rm]').forEach((b) => { b.onclick = () => removeShape(Number(b.dataset.qq2Rm)); });
  }

  // After shapes change, copy measured totals into the sq ft boxes for surfaces that have shapes.
  function applyMeasured(changedSurfaces) {
    const summary = summarizeMeasuredShapes(state.shapes, state.pitch);
    for (const k of changedSurfaces) state.sqft[k] = summary[k].count ? summary[k].sqft : '';
    syncSqftInputs();
    renderOutput();
  }

  function removeShape(id) {
    const s = state.shapes.find((x) => x.id === id);
    if (!s) return;
    state.shapes = state.shapes.filter((x) => x.id !== id);
    if (state.selected === id) state.selected = null;
    drawShapes(); renderShapeList(); applyMeasured([s.surface]);
  }

  function finishShape() {
    if (state.draft.length < 3) { toast('Tap at least 3 corners on the map before finishing a shape.', true); return; }
    const shape = { id: state.nextId++, surface: state.mode, points: state.draft.slice(), pitch: state.mode === 'roof' ? state.pitch : undefined };
    state.shapes.push(shape);
    state.draft = [];
    state.selected = shape.id;
    drawShapes(); renderShapeList(); applyMeasured([shape.surface]);
  }

  // ---------- controls ----------
  ui.querySelectorAll('[data-qq2-mode]').forEach((b) => {
    b.onclick = () => {
      state.mode = b.dataset.qq2Mode;
      ui.querySelectorAll('[data-qq2-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      drawShapes();
    };
  });
  $('#qq2-pitch').onchange = (e) => {
    state.pitch = e.target.value;
    const hadRoof = state.shapes.some((s) => s.surface === 'roof');
    state.shapes.forEach((s) => { if (s.surface === 'roof') s.pitch = state.pitch; });
    drawShapes(); renderShapeList();
    if (hadRoof) applyMeasured(['roof']);
  };
  $('#qq2-undo').onclick = () => { state.draft.pop(); drawShapes(); };
  $('#qq2-finish').onclick = finishShape;
  $('#qq2-del').onclick = () => {
    if (state.draft.length) { state.draft = []; drawShapes(); return; }
    const id = state.selected ?? state.shapes[state.shapes.length - 1]?.id;
    if (id != null) removeShape(id);
  };
  $('#qq2-clear').onclick = () => {
    const touched = [...new Set(state.shapes.map((s) => s.surface))];
    state.shapes = []; state.draft = []; state.selected = null;
    drawShapes(); renderShapeList(); applyMeasured(touched);
  };
  $('#qq2-apply').onclick = () => {
    const summary = summarizeMeasuredShapes(state.shapes, state.pitch);
    const measuredSurfaces = SURFACES.filter((k) => summary[k].count > 0);
    if (!measuredSurfaces.length) {
      toast('Draw and finish at least one polygon on the map first.', true);
      return;
    }
    for (const k of measuredSurfaces) state.sqft[k] = summary[k].sqft;
    syncSqftInputs();
    renderOutput();
    toast(`Applied measured sq ft to quote (Driveway/Slabs: ${summary.pad.sqft.toLocaleString('en-US')} · Home: ${summary.home.sqft.toLocaleString('en-US')} · Roof: ${summary.roof.sqft.toLocaleString('en-US')}).`);
  };
  $('#qq2-home').onclick = () => {
    ensureMap();
    const hb = homeBaseFrom(db().settings);
    centerOn({ lat: hb.lat, lng: hb.lng }, 18);
  };
  $('#qq2-search-go').onclick = async () => {
    const addr = $('#qq2-search').value.trim();
    if (addr.length < 5) { toast('Type a street address to find it on the map.', true); return; }
    try {
      const g = await api.geocodeAddress(addr);
      if (g?.lat == null || g?.lng == null) throw new Error('Could not find that address.');
      ensureMap();
      state.point = { lat: Number(g.lat), lng: Number(g.lng), approx: g.geocode_status === 'approx' || g.geocode_status === 'city' };
      centerOn(state.point, 19);
      renderOutput();
      flagServiceArea(addr, state.point);
    } catch (e) { toast(e.message || 'Could not find that address.', true); }
  };

  // ---------- address lookup ----------
  const err = box.querySelector('#qq-err');
  const runLookup = async () => {
    err.textContent = '';
    const address = box.querySelector('#qq-address').value.trim();
    if (address.length < MIN_LOOKUP_CHARS) { err.textContent = 'Enter a street address to look up.'; return; }
    const btn = box.querySelector('#qq-go');
    if (btn) btn.disabled = true;
    const intelBox = $('#qq2-intel');
    intelBox.innerHTML = '<p class="hint">Looking up public records…</p>';
    try {
      const intel = await lookupProperty(address, { demoFallback: api.mode === 'demo' });
      state.intel = intel;
      intelBox.innerHTML = '<div data-sa-qq></div>' + propertyIntelHtml(intel);
      flagServiceArea(address, intel.demo ? null : intel);
      // [BOT-DECIDED] Public-record sq ft fills a surface box only when that surface has no measured shapes,
      // so a satellite measurement is never overwritten by the lookup.
      const measured = summarizeMeasuredShapes(state.shapes, state.pitch);
      const seed = {
        pad: intel.projected_home_sqft || '',
        home: intel.projected_home_sqft || '',
        roof: intel.projected_roof_sqft || intel.projected_home_sqft || '',
      };
      for (const k of SURFACES) if (!measured[k].count) state.sqft[k] = seed[k];
      syncSqftInputs();
      if (intel.lat != null && intel.lng != null) {
        state.point = { lat: Number(intel.lat), lng: Number(intel.lng), approx: false };
        ensureMap();
        centerOn(state.point, 19);
      }
      renderOutput();
    } catch (e) {
      state.intel = null;
      intelBox.innerHTML = '<div data-sa-qq></div>';
      flagServiceArea(address, null);
      err.textContent = (e.message || 'Property lookup failed.') + ' You can still type square footage or measure on the satellite map.';
      try {
        const g = await api.geocodeAddress(address);
        if (g?.lat != null) { state.point = { lat: Number(g.lat), lng: Number(g.lng), approx: false }; ensureMap(); centerOn(state.point, 19); }
      } catch { /* ignore */ }
      renderOutput();
    } finally {
      if (btn) btn.disabled = false;
    }
  };
  // 35-mile service-area flag: warn when the looked-up address is more than 35 miles from Home Base.
  async function flagServiceArea(address, intel) {
    const slot = box.querySelector('#qq2-intel [data-sa-qq]');
    if (!slot) return;
    try {
      ensureServiceAreaStyle();
      const home = homeBaseFrom(db().settings);
      const lat = Number(intel?.lat), lng = Number(intel?.lng);
      const res = intel && intel.lat != null && Number.isFinite(lat) && Number.isFinite(lng)
        ? await checkPoint({ lat, lng }, home, address)
        : await checkServiceArea(address, home);
      if (slot.isConnected && res?.status === 'non_serviceable') slot.innerHTML = adminWarningHtml(res);
    } catch { /* a failed distance check leaves the quote unflagged */ }
  }
  form.onsubmit = (e) => { e.preventDefault(); runLookup(); };
  box.querySelector('#qq-address').addEventListener('input', () => { if (!state.intel) renderOutput(); });

  // ---------- save ----------
  $('#qq2-save').onclick = async () => {
    const serr = $('#qq2-save-err');
    serr.textContent = '';
    const name = $('#qq2-name').value.trim();
    const phone = $('#qq2-phone').value.trim();
    const address = box.querySelector('#qq-address').value.trim();
    const { surfaces, q } = currentQuote();
    if (!name) { serr.textContent = 'Enter the customer name.'; return; }
    if (!phone) { serr.textContent = 'Enter the customer phone.'; return; }
    if (!q.lines.length) { serr.textContent = 'Add square footage and at least one service first.'; return; }
    const btn = $('#qq2-save');
    btn.disabled = true;
    try {
      const client = await api.upsertClient({ name, phone, email: '', address: address || 'Address pending', surfaces });
      const assignId = $('#qq2-assign').value || null;
      const tech = assignId ? accounts().find((a) => a.id === assignId) : null;
      const measured = summarizeMeasuredShapes(state.shapes, state.pitch);
      const noteBits = ['Quick Quote' + (state.shapes.length ? ' (satellite measured)' : '')];
      if (state.shapes.length) noteBits.push(`Measured: Pad ${measured.pad.sqft} · Home ${measured.home.sqft} · Roof ${measured.roof.sqft} sq ft`);
      await api.saveJob({
        id: crypto.randomUUID(), client_id: client.id, service_id: client.service_id, request_type: 'on_site_quote',
        req_name: name, req_phone: phone, req_email: '', req_address: address || 'Address pending',
        req_services: surfaces.map((s) => ({ surface_type: s.surface_type, pressure_wash: s.pressure_wash, soft_wash: s.soft_wash, sq_ft: s.sq_ft, grime_level: s.grime_level })),
        req_notes: noteBits.join(' · '),
        status: 'pending_review',
        quoted_total: q.total,
        baseline_quote: { total: q.total, lines: q.lines },
        amount_paid_cents: 0,
        property_intel: state.intel || undefined,
        assigned_admin_id: assignId, assigned_admin_name: tech ? tech.display_name : null,
        created_at: new Date().toISOString(),
      });
      toast(`Saved quote for ${name} (${moneyFmt(q.total)}) to Inbox${tech ? ` · assigned to ${tech.display_name}` : ' · Unassigned'}.`);
      $('#qq2-name').value = ''; $('#qq2-phone').value = '';
      show?.('inbox');
    } catch (e) {
      serr.textContent = e.message || 'Could not save the quote.';
    } finally {
      btn.disabled = false;
    }
  };

  // ---------- open/refresh ----------
  function refresh() {
    ensureMap();
    setTimeout(() => map?.invalidateSize(), 60);
    renderSourceToggle();
    renderAssign();
    renderOutput();
  }
  // Refresh whenever the panel opens (hero button or the panel's own Hide button), regardless of listener order.
  new MutationObserver(() => { if (!box.hidden) refresh(); }).observe(box, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('pw-google-key-changed', () => { googleSession = null; renderSourceToggle(); if (map) setTileSource(readGoogleMapsKey(storage) ? state.source : 'esri'); });
  window.addEventListener('pw-home-base-changed', () => { renderOutput(); });
  // Re-render the personal breakdown when the signed-in tech changes.
  root.querySelector('#team-bar')?.addEventListener('change', () => setTimeout(() => { renderAssign(); renderOutput(); }, 0));
  root.querySelector('#team-bar')?.addEventListener('click', () => setTimeout(() => { renderAssign(); renderOutput(); }, 0));
  window.addEventListener('storage', () => renderSourceToggle());

  renderSurfaces();
  renderShapeList();
  renderAssign();
  renderOutput();
  renderSourceToggle();

  return { state, refresh, finishShape };
}

// ======================= SETTINGS: OPTIONAL GOOGLE MAPS KEY =======================
export function googleKeySettingsHtml(storage) {
  const key = readGoogleMapsKey(storage);
  return `<div class="box qq2-gkey" id="qq2-gkey" style="margin-top:16px">
    <h3>Satellite Imagery (Quick Quote measurer)</h3>
    <p class="hint">The Quick Quote satellite measurer uses free <b>Esri World Imagery</b> by default — no key needed. Optional: paste a Google Maps API key to unlock a Google Satellite source toggle in Quick Quote. The key needs the <b>Map Tiles API</b> enabled and is stored only in this browser.</p>
    <div class="f"><label for="qq2-gkey-input">Google Maps API key (optional)</label>
      <input id="qq2-gkey-input" type="password" autocomplete="off" spellcheck="false" value="${esc(key)}" placeholder="Leave blank to use free Esri imagery"></div>
    <div class="actions"><button class="btn sm" type="button" id="qq2-gkey-save">Save key</button>
      <button class="btn ghost sm" type="button" id="qq2-gkey-clear">Clear key</button></div>
    <p class="hint" id="qq2-gkey-status">${key ? 'A Google Maps key is saved on this device.' : 'No Google Maps key saved — using free Esri World Imagery.'}</p>
  </div>`;
}

export function bindGoogleKeySettings(panel, storage, toast) {
  const save = panel.querySelector('#qq2-gkey-save');
  if (!save) return;
  const status = panel.querySelector('#qq2-gkey-status');
  save.onclick = () => {
    const v = panel.querySelector('#qq2-gkey-input').value.trim();
    try {
      if (v) storage.setItem(GOOGLE_KEY_STORAGE, v); else storage.removeItem(GOOGLE_KEY_STORAGE);
      if (!v) storage.removeItem(IMAGERY_SOURCE_STORAGE);
    } catch { /* ignore */ }
    status.textContent = v ? 'A Google Maps key is saved on this device.' : 'No Google Maps key saved — using free Esri World Imagery.';
    toast?.(v ? 'Saved Google Maps key on this device.' : 'Cleared Google Maps key.');
    try { window.dispatchEvent(new Event('pw-google-key-changed')); } catch { /* ignore */ }
  };
  panel.querySelector('#qq2-gkey-clear').onclick = () => {
    panel.querySelector('#qq2-gkey-input').value = '';
    try { storage.removeItem(GOOGLE_KEY_STORAGE); storage.removeItem(IMAGERY_SOURCE_STORAGE); } catch { /* ignore */ }
    status.textContent = 'No Google Maps key saved — using free Esri World Imagery.';
    toast?.('Cleared Google Maps key.');
    try { window.dispatchEvent(new Event('pw-google-key-changed')); } catch { /* ignore */ }
  };
}
