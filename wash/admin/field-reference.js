// Pressure Washing & Soft Wash Field Reference — mix math and admin tab UI.
import { esc } from '../quote-math.js';

export const FIELD_TAB_ID = 'dummies';
export const FIELD_TAB_TITLE = 'Pressure washing for dummies';
export const FIELD_STORAGE_KEY = 'pw_field_reference';

export const SH_STRENGTHS = [
  { pct: 10, label: '10%', hint: "Walmart / Lowe's" },
  { pct: 12.5, label: '12.5%', hint: 'Commercial / Pool' },
];

export const TANK_SIZES = [
  { gal: 4, label: '4 gal', hint: 'Field King backpack (15 L)' },
  { gal: 2, label: '2 gal', hint: 'Hand pump' },
  { gal: 1, label: '1 gal', hint: 'Test batch' },
];

export const SOFT_WASH_SPRAYER = {
  name: 'D.B. Smith Field King Professional Backpack Sprayer',
  model: '190328',
  capacity: '4 gallon (15 L)',
  pump: 'No Leak internal piston pump (up to 150 PSI)',
  seals: 'Viton seals and gaskets',
  nozzlesCount: 4,
  priceRange: '~$89–$99',
  careNote: 'Flush tank, internal pump, hose, and wand with clean water after every bleach/SH job and never let mix sit in the tank.',
};

export const JOBS = [
  {
    id: 'house',
    name: 'House wash (1%)',
    targetPct: 1,
    surfactantOzPerGal: 0.5,
    surfactantLabel: '0.5 fl oz/gal',
    dwell: '5–10 min',
    rinse: 'Low-pressure rinse top to bottom before it dries',
    bestFor: 'Vinyl, painted siding, soffits, and gutters with normal green algae.',
  },
  {
    id: 'heavy',
    name: 'Heavy siding / stucco (1.5%)',
    targetPct: 1.5,
    surfactantOzPerGal: 0.75,
    surfactantLabel: '0.75 fl oz/gal',
    dwell: '8–10 min',
    rinse: 'Thorough low-pressure rinse; re-wet plants after',
    bestFor: 'Brick, stucco, or shady siding with stubborn dark organic buildup.',
  },
  {
    id: 'concrete',
    name: 'Concrete pre / post-treat (2%)',
    targetPct: 2,
    surfactantOzPerGal: 0.5,
    surfactantLabel: '0.5 fl oz/gal',
    dwell: '10–15 min',
    rinse: 'Surface-clean after pre-treat; leave light post-treat or rinse edges',
    bestFor: 'Driveways, sidewalks, and patios to brighten lines and kill deep spores.',
  },
  {
    id: 'roof-light',
    name: 'Roof — light streaks (3%)',
    targetPct: 3,
    surfactantOzPerGal: 1,
    surfactantLabel: '1 fl oz/gal',
    dwell: '15–20 min',
    rinse: 'Do not pressure wash; let rain rinse or mist gently if needed',
    bestFor: 'Shingle roofs with mild black streaks; apply bottom-up or evenly.',
  },
  {
    id: 'roof-heavy',
    name: 'Roof — heavy moss / black (4%)',
    targetPct: 4,
    surfactantOzPerGal: 1.25,
    surfactantLabel: '1.25 fl oz/gal',
    dwell: '15–20 min',
    rinse: 'Never use high pressure on shingles; soak all plants below heavily',
    bestFor: 'Heavy Gloeocapsa magma streaks or lichen; apply a second coat if needed.',
  },
];

export const SAFETY_CALLOUT = 'Never mix sodium hypochlorite (bleach) with ammonia, vinegar, or acidic rust removers. Add water to the tank first, then SH, then surfactant last so it does not foam over.';

export const CHECKLIST_ITEMS = [
  'Pre-wet all grass, bushes, and flower beds with plain water before spraying SH, and soak again after rinsing.',
  'Fill the 4-gal Field King tank with water first, then SH, then surfactant last so it blends cleanly without foaming over.',
  'Flush the Field King tank, No Leak internal pump, hose, and wand with 1–2 gallons of clean water immediately after every bleach/SH job.',
  'Never let bleach/SH mix sit in the tank between jobs or overnight — drain, rinse clean, and relieve pressure to protect the Viton seals and gaskets.',
  'Use the 40° White tip or garden hose for siding rinses; save the 15" surface cleaner and 25° Green tip for concrete.',
];

export const SUPPLIERS = [
  { name: 'DIBS Chemical & Supply', product: '12.5% commercial SH (bulk)', price: '~$3.00–$4.50/gal (call for quote)', address: '542 Pass Rd, Gulfport', phone: '(228) 865-9685', tel: '2288659685' },
  { name: 'Walmart Supercenter', product: '10% Pool Essentials liquid chlorine', price: '~$5.97–$6.43/gal ($12.86 2-pack)', address: '9350 US 49, Gulfport', phone: '(228) 864-5197', tel: '2288645197' },
  { name: 'Clearwater Gulf Coast', product: '12.5% pool SH / refills', price: 'Call for contractor / refill pricing', address: '11296 Lorraine Rd, Gulfport', phone: '(228) 832-9909', tel: '2288329909' },
  { name: "Lowe's Home Improvement", product: '10% Kem-Tek / Pool Essentials', price: '$6.99/gal (2-pack) or $7.98 single', address: '2151 John Hill Blvd, Gulfport', phone: '(228) 867-9000', tel: '2288679000' },
];

export const RYOBI_NOZZLES = [
  { id: 'red', badge: 'Red', color: 'red', title: '0° Red (Avoid on surfaces)', body: 'Pinpoint jet — almost never use on customer property; etches concrete, gouges wood, blows holes through siding.' },
  { id: 'yellow', badge: 'Yellow', color: 'yellow', title: '15° Yellow (Concrete & brick)', body: 'Heavy stripping for driveway borders, curbs, and brick mortar where the surface cleaner can\'t reach; keep moving and angled.' },
  { id: 'green', badge: 'Green', color: 'green', title: '25° Green (Everyday tip)', body: 'All-purpose workhorse for rinsing concrete after surface cleaning, patio furniture, fences (from a safe distance), and general wash-downs.' },
  { id: 'white', badge: 'White', color: 'white', title: '40° White (Safe for siding)', body: 'Wide gentle fan for rinsing house wash mix off vinyl, painted wood, screens, gutters, and around windows.' },
  { id: 'black', badge: 'Black', color: 'black', title: '65° Black (Low pressure)', body: 'Low-pressure soap / downstream tip for the Ryobi siphon tube or very soft rinse.' },
  { id: 'turbo', badge: 'Turbo', color: 'turbo', title: 'Turbo nozzle (Hard masonry only)', body: 'Spinning 0° jet for heavily blackened concrete, curbing, or brick; never point at siding, wood, paint, or shingles.' },
  { id: 'surface', badge: 'Surface Cleaner', color: 'surface', title: '15" Surface cleaner (Flatwork)', body: 'Dual spinning jets under a shroud for driveways, walkways, and patios without zebra stripes; overlap slightly and rinse slurry with 25° Green.' },
];

export const FIELD_KING_NOZZLES = [
  { title: 'Low-volume fan tip', body: 'Controlled, even soft-wash fan for vinyl siding, soffits, trim, and light passes with minimal drift near plants and windows.' },
  { title: 'Adjustable brass nozzle', body: 'Twists smoothly from fine mist to long-range stream for high eaves, gable peaks, and spot-treating stubborn moss or lichen.' },
  { title: 'High-volume fan tip', body: 'Wide, heavy-output fan for fast driveway and slab pre/post-treating or broad roof and wall coverage.' },
  { title: 'Foaming nozzle', body: 'Lays down a thicker, clinging foam layer so mix stays put longer on vertical siding, gutters, and heavy organic buildup.' },
];

export function mixSh({ tankGal, targetPct, shStrengthPct, surfactantOzPerGal }) {
  const tank = Number(tankGal);
  const target = Number(targetPct);
  const strength = Number(shStrengthPct);
  const shGal = tank * (target / strength);
  const waterGal = tank - shGal;
  return {
    shGal,
    waterGal,
    shFlOz: Math.round(shGal * 128),
    waterFlOz: Math.round(waterGal * 128),
    surfactantOz: Math.max(1, Math.round(tank * Number(surfactantOzPerGal) * 10) / 10),
  };
}

export function formatGal(gal) {
  const rounded = Math.round(gal * 1000) / 1000;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

export function defaultFieldState() {
  return {
    shStrengthPct: 10,
    tankGal: 4,
    jobId: 'house',
    checks: CHECKLIST_ITEMS.map(() => false),
  };
}

export function normalizeFieldState(raw) {
  const base = defaultFieldState();
  if (!raw || typeof raw !== 'object') return base;
  const strength = SH_STRENGTHS.some((s) => s.pct === Number(raw.shStrengthPct)) ? Number(raw.shStrengthPct) : base.shStrengthPct;
  const tank = TANK_SIZES.some((t) => t.gal === Number(raw.tankGal)) ? Number(raw.tankGal) : base.tankGal;
  const jobId = JOBS.some((j) => j.id === raw.jobId) ? raw.jobId : base.jobId;
  const checks = CHECKLIST_ITEMS.map((_, i) => !!(Array.isArray(raw.checks) && raw.checks[i]));
  return { shStrengthPct: strength, tankGal: tank, jobId, checks };
}

export function loadFieldState(storage) {
  try {
    const raw = storage?.getItem?.(FIELD_STORAGE_KEY);
    return normalizeFieldState(raw ? JSON.parse(raw) : null);
  } catch {
    return defaultFieldState();
  }
}

export function saveFieldState(storage, state) {
  try {
    storage?.setItem?.(FIELD_STORAGE_KEY, JSON.stringify(normalizeFieldState(state)));
  } catch { /* ignore storage quota errors */ }
}

export function activeMix(state) {
  const job = JOBS.find((j) => j.id === state.jobId) || JOBS[0];
  return mixSh({
    tankGal: state.tankGal,
    targetPct: job.targetPct,
    shStrengthPct: state.shStrengthPct,
    surfactantOzPerGal: job.surfactantOzPerGal,
  });
}

function toggleGroup(legend, name, items, activeValue, valueKey) {
  return `<fieldset class="field-toggles">
    <legend>${esc(legend)}</legend>
    <div class="field-toggle-row" role="group" aria-label="${esc(legend)}">
      ${items.map((item) => {
        const value = item[valueKey];
        const on = String(value) === String(activeValue);
        return `<button type="button" data-field-${name}="${esc(String(value))}" aria-pressed="${on}">
          <b>${esc(item.label)}</b><span>${esc(item.hint)}</span>
        </button>`;
      }).join('')}
    </div>
  </fieldset>`;
}

export function fieldReferenceHtml(state) {
  const s = normalizeFieldState(state);
  const job = JOBS.find((j) => j.id === s.jobId) || JOBS[0];
  const tank = TANK_SIZES.find((x) => x.gal === s.tankGal) || TANK_SIZES[0];
  const strength = SH_STRENGTHS.find((x) => x.pct === s.shStrengthPct) || SH_STRENGTHS[0];
  const mix = activeMix(s);

  return `<div class="field-ref" id="field-ref">
    <p class="eyebrow">Jobsite field reference</p>
    <h2>Pressure Washing &amp; Soft Wash Field Reference</h2>
    <p class="hint">Pull this up on a phone during a job. Mix numbers update with SH strength, tank size, and surface.</p>

    <section class="field-block" aria-labelledby="mix-h">
      <h3 id="mix-h">Bleach (SH) Mix Ratio Calculator</h3>
      ${toggleGroup('SH Strength', 'strength', SH_STRENGTHS, s.shStrengthPct, 'pct')}
      ${toggleGroup('Tank Size', 'tank', TANK_SIZES, s.tankGal, 'gal')}
      <fieldset class="field-toggles">
        <legend>Job / Surface</legend>
        <div class="field-toggle-row field-jobs" role="group" aria-label="Job / Surface">
          ${JOBS.map((j) => `<button type="button" data-field-job="${esc(j.id)}" aria-pressed="${j.id === job.id}">
            <b>${esc(j.name)}</b><span>${esc(j.dwell)} dwell</span>
          </button>`).join('')}
        </div>
      </fieldset>

      <div class="cards field-readouts" id="mix-readouts">
        <div class="sc"><b id="mix-sh">${esc(formatGal(mix.shGal))} gal</b><span>Bleach (SH) · ${esc(String(mix.shFlOz))} fl oz</span></div>
        <div class="sc"><b id="mix-water">${esc(formatGal(mix.waterGal))} gal</b><span>Clean Water · ${esc(String(mix.waterFlOz))} fl oz</span></div>
        <div class="sc"><b id="mix-surf">${esc(String(mix.surfactantOz))} fl oz</b><span>Surfactant (add last)</span></div>
      </div>
      <div class="cost field-meta">
        <div class="rowline"><span>Dwell time</span><b>${esc(job.dwell)}</b></div>
        <div class="rowline"><span>Rinse</span><b>${esc(job.rinse)}</b></div>
        <div class="rowline"><span>Best for</span><b>${esc(job.bestFor)}</b></div>
        <div class="rowline"><span>Current mix</span><b>${esc(job.name)} · ${esc(strength.label)} SH · ${esc(tank.label)} ${esc(tank.hint)}</b></div>
      </div>
      <p class="hint">Surfactant: ${esc(job.surfactantLabel)} · Target ${esc(String(job.targetPct))}% SH in the tank.</p>

      <div class="field-warn" role="note">
        <b>Safety:</b> ${esc(SAFETY_CALLOUT)}
      </div>
    </section>

    <section class="field-block" aria-labelledby="chart-h">
      <h3 id="chart-h">Quick Mix Chart</h3>
      <p class="hint">All 5 jobs for ${esc(strength.label)} SH in a ${esc(tank.label)} tank. Changes when strength or tank size changes.</p>
      <div class="table-wrap">
        <table class="rates">
          <thead><tr>
            <th>Job</th><th>Target</th><th>Bleach (SH)</th><th>Water</th><th>Surfactant</th><th>Dwell</th>
          </tr></thead>
          <tbody>
            ${JOBS.map((j) => {
              const row = mixSh({ tankGal: s.tankGal, targetPct: j.targetPct, shStrengthPct: s.shStrengthPct, surfactantOzPerGal: j.surfactantOzPerGal });
              return `<tr class="${j.id === job.id ? 'is-active' : ''}">
                <td data-label="Job"><b>${esc(j.name)}</b></td>
                <td data-label="Target">${esc(String(j.targetPct))}%</td>
                <td data-label="Bleach (SH)">${esc(formatGal(row.shGal))} gal · ${esc(String(row.shFlOz))} fl oz</td>
                <td data-label="Water">${esc(formatGal(row.waterGal))} gal · ${esc(String(row.waterFlOz))} fl oz</td>
                <td data-label="Surfactant">${esc(String(row.surfactantOz))} fl oz</td>
                <td data-label="Dwell">${esc(j.dwell)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </section>

    <section class="field-block" aria-labelledby="chem-h">
      <h3 id="chem-h">Chemicals &amp; Gulfport Suppliers</h3>
      <div class="field-cards">
        <article class="jobcard">
          <h3>Bleach / SH (Active killer)</h3>
          <p>Sodium hypochlorite (SH — 10% or 12.5% liquid chlorine). Kills algae, mildew, mold, and black roof streaks at the root. Buy locally rather than shipped online to avoid hazmat freight markups. (Apply with the D.B. Smith Field King 4-gal backpack sprayer with Viton seals.)</p>
        </article>
        <article class="jobcard">
          <h3>Surfactant (Cling &amp; soap)</h3>
          <p>Bleach-stable surfactant (Elemonator, Cling On, or plain blue Dawn at startup). Breaks surface tension so SH clings to vertical siding and sloped roofs (~0.5–1.25 fl oz per gal of mix).</p>
        </article>
        <article class="jobcard">
          <h3>Degreaser &amp; Rust Remover (Spot work only)</h3>
          <p>Sodium hydroxide degreaser for driveway oil stains; oxalic or dedicated rust remover for orange fertilizer/irrigation stains. Never mix with bleach.</p>
        </article>
      </div>

      <div class="field-suppliers">
        ${SUPPLIERS.map((sup) => `<article class="jobcard supplier-card">
          <div class="job-head">
            <div>
              <h3>${esc(sup.name)}</h3>
              <p class="meta">${esc(sup.product)} · ${esc(sup.price)}</p>
              <p class="meta">${esc(sup.address)}</p>
            </div>
            <a class="btn sm ghost" href="tel:${esc(sup.tel)}">Call ${esc(sup.phone)}</a>
          </div>
        </article>`).join('')}
      </div>
    </section>

    <section class="field-block" aria-labelledby="ryobi-h">
      <h3 id="ryobi-h">Ryobi 2900 PSI Pressure Washer Nozzles</h3>
      <div class="field-warn" role="note">
        <b>Never use high pressure on shingles or vinyl siding.</b> Soft wash with bleach mix and rinse gently with the 40° White tip or a garden hose.
      </div>
      <div class="nozzle-grid">
        ${RYOBI_NOZZLES.map((n) => `<article class="jobcard nozzle-card">
          <p><span class="nozzle-badge nozzle-${esc(n.color)}">${esc(n.badge)}</span></p>
          <h3>${esc(n.title)}</h3>
          <p>${esc(n.body)}</p>
        </article>`).join('')}
      </div>
    </section>

    <section class="field-block" aria-labelledby="field-king-h">
      <h3 id="field-king-h">${esc(SOFT_WASH_SPRAYER.name)}</h3>
      <p class="hint">${esc(SOFT_WASH_SPRAYER.capacity)} · ${esc(SOFT_WASH_SPRAYER.pump)} · ${esc(SOFT_WASH_SPRAYER.seals)} · ${esc(String(SOFT_WASH_SPRAYER.nozzlesCount))} nozzles · Typical retail ${esc(SOFT_WASH_SPRAYER.priceRange)} (Model ${esc(SOFT_WASH_SPRAYER.model)}).</p>
      <div class="cost field-meta">
        <div class="rowline"><span>Capacity</span><b>${esc(SOFT_WASH_SPRAYER.capacity)}</b></div>
        <div class="rowline"><span>Pump</span><b>${esc(SOFT_WASH_SPRAYER.pump)}</b></div>
        <div class="rowline"><span>Seals &amp; Gaskets</span><b>${esc(SOFT_WASH_SPRAYER.seals)}</b></div>
        <div class="rowline"><span>Replacement Cost</span><b>${esc(SOFT_WASH_SPRAYER.priceRange)}</b></div>
      </div>
      <div class="field-warn" role="note">
        <b>Sprayer Care:</b> ${esc(SOFT_WASH_SPRAYER.careNote)}
      </div>
      <div class="nozzle-grid">
        ${FIELD_KING_NOZZLES.map((tip) => `<article class="jobcard">
          <h3>${esc(tip.title)}</h3>
          <p>${esc(tip.body)}</p>
        </article>`).join('')}
      </div>
    </section>

    <section class="field-block" aria-labelledby="check-h">
      <h3 id="check-h">Jobsite &amp; Sprayer Care Checklist</h3>
      <p class="hint">Check these off on each job. Reset when you start the next one.</p>
      <div class="field-checklist" id="field-checklist">
        ${CHECKLIST_ITEMS.map((item, i) => `<label class="check field-check">
          <input type="checkbox" data-check="${i}" ${s.checks[i] ? 'checked' : ''}>
          <span>${esc(item)}</span>
        </label>`).join('')}
      </div>
      <div class="actions">
        <button class="btn ghost" type="button" id="reset-checklist">Reset checklist</button>
      </div>
    </section>
  </div>`;
}

export function bindFieldReference(panel, state, onChange) {
  const apply = (next) => {
    const normalized = normalizeFieldState(next);
    onChange(normalized);
  };
  panel.querySelectorAll('[data-field-strength]').forEach((btn) => {
    btn.onclick = () => apply({ ...state, shStrengthPct: Number(btn.dataset.fieldStrength) });
  });
  panel.querySelectorAll('[data-field-tank]').forEach((btn) => {
    btn.onclick = () => apply({ ...state, tankGal: Number(btn.dataset.fieldTank) });
  });
  panel.querySelectorAll('[data-field-job]').forEach((btn) => {
    btn.onclick = () => apply({ ...state, jobId: btn.dataset.fieldJob });
  });
  panel.querySelectorAll('[data-check]').forEach((inp) => {
    inp.onchange = () => {
      const checks = CHECKLIST_ITEMS.map((_, i) => !!panel.querySelector(`[data-check="${i}"]`)?.checked);
      apply({ ...state, checks });
    };
  });
  const reset = panel.querySelector('#reset-checklist');
  if (reset) {
    reset.onclick = () => apply({ ...state, checks: CHECKLIST_ITEMS.map(() => false) });
  }
}
