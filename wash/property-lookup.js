// Shared Water Works property lookup + intel rendering. Browser-only fetch; quote math stays in quote-math.js.
import { FUNCTIONS_BASE, SUPABASE_PUBLISHABLE_KEY } from './config.js';
import {
  esc, moneyFmt, moneyRange, num, preEstimateService, preEstimateAddonSoftWash, buildPreEstimate,
  roundTripMiles, fuelCost, DEFAULT_SETTINGS,
} from './quote-math.js';

export const PROPERTY_LOOKUP_URL = `${FUNCTIONS_BASE}/pw-property-lookup`;
export const MIN_LOOKUP_CHARS = 8;

export function hasPropertyIntel(intel) {
  if (!intel || typeof intel !== 'object' || Array.isArray(intel)) return false;
  return intel.ok !== false && !!(
    intel.projected_home_sqft != null
    || intel.projected_roof_sqft != null
    || intel.lat != null
    || intel.matched_address
    || intel.parcel
    || intel.satellite_url
  );
}

export function formatSqft(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || x <= 0) return '—';
  return `${Math.round(x).toLocaleString('en-US')} sq ft`;
}

export function pitchLabel(intel) {
  const deg = intel?.projected_roof_pitch_deg;
  const ratio = intel?.projected_roof_pitch_ratio;
  if (deg != null && Number.isFinite(Number(deg))) {
    return ratio ? `${Number(deg)}° · ${ratio}` : `${Number(deg)}°`;
  }
  if (ratio) return String(ratio);
  return 'Needs Google Solar key';
}

export function confidenceLabel(value) {
  const v = String(value || '').toLowerCase();
  if (v === 'high') return 'High';
  if (v === 'medium') return 'Medium';
  return 'Low';
}

export function crossCheckLabel(cross) {
  const c = cross || {};
  const bit = (label, n) => `${label} ${n != null && Number.isFinite(Number(n)) ? Math.round(Number(n)).toLocaleString('en-US') : '—'}`;
  return `${bit('OSM', c.osm)} · ${bit('FEMA', c.fema_usa_structures)} · ${bit('Microsoft', c.microsoft_building_footprints)}`;
}

export function demoPropertyIntel(address) {
  const addr = String(address || '').trim() || '1512 45th Ave, Gulfport, MS';
  return {
    ok: true,
    demo: true,
    address: addr,
    matched_address: addr,
    lat: 30.369507,
    lng: -89.114835,
    geocode_source: 'demo_gulfport',
    projected_home_sqft: 1893,
    projected_roof_sqft: 2082,
    projected_roof_pitch_deg: null,
    projected_roof_pitch_ratio: null,
    footprint_sqft: 1893,
    footprint_source: 'fema_usa_structures',
    footprint_match: 'contains_address_point',
    footprint_cross_check: { osm: 1860, fema_usa_structures: 1893, microsoft_building_footprints: 1910 },
    stories_used: 1,
    stories_source: 'assumed_1',
    roof_sqft_basis: 'footprint + 10% allowance for pitch/overhang (estimate; roof pitch needs Google Solar)',
    parcel: { source: 'harrison_county_parcels', parcel_id: '0811H-02-014.000', site: '1512 45TH AVE', lot_acres: 0.21, county: 'Harrison' },
    solar: null,
    confidence: 'medium',
    sources: ['Demo Gulfport fallback', 'Harrison County live parcels', 'FEMA USA Structures building footprint'],
    notes: [
      'Demo fallback for Gulfport while the live lookup is offline.',
      'Story count unknown from free data; projected home sq ft assumes a 1-story home (equals footprint). Verify on site.',
      'Google Solar API key not configured; roof pitch unavailable and roof sq ft is a footprint-based estimate.',
    ],
    satellite_url: 'https://www.google.com/maps/@30.369507,-89.114835,70m/data=!3m1!1e3',
    needs_solar_key: true,
    lookup_at: new Date().toISOString(),
    cached: false,
  };
}

export async function lookupProperty(address, opts = {}) {
  const addr = String(address || '').trim();
  if (addr.length < MIN_LOOKUP_CHARS) {
    const err = new Error('Enter a street address.');
    err.code = 'too_short';
    throw err;
  }
  const body = { address: addr };
  if (opts.lat != null && opts.lng != null) {
    body.lat = opts.lat;
    body.lng = opts.lng;
  }
  if (opts.no_cache) body.no_cache = true;
  try {
    const r = await fetch(PROPERTY_LOOKUP_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j && j.ok) return j;
    if (opts.demoFallback) return demoPropertyIntel(addr);
    const err = new Error(j.error === 'geocode_failed' ? 'Could not match that street address.' : (j.error || 'Property lookup failed.'));
    err.payload = j;
    throw err;
  } catch (err) {
    if (opts.demoFallback) return demoPropertyIntel(addr);
    throw err;
  }
}

export function phoneQuoteRanges(sqft) {
  const surfaces = sqft && typeof sqft === 'object'
    ? {
      pad: Math.max(0, num(sqft.pad ?? sqft.sqft)),
      home: Math.max(0, num(sqft.home ?? sqft.sqft)),
      roof: Math.max(0, num(sqft.roof ?? sqft.sqft)),
    }
    : { pad: Math.max(0, num(sqft)), home: Math.max(0, num(sqft)), roof: Math.max(0, num(sqft)) };
  const sq = surfaces.home || surfaces.pad || surfaces.roof;
  const pad = preEstimateService(surfaces.pad, 'pad');
  const home = preEstimateService(surfaces.home, 'home');
  const roof = preEstimateService(surfaces.roof, 'roof');
  const addon = preEstimateAddonSoftWash(surfaces.pad || surfaces.home || sq);
  const pack = buildPreEstimate(sq, [
    { surface_type: 'pad', pressure_wash: true, soft_wash: false },
    { surface_type: 'home', pressure_wash: true, soft_wash: false },
    { surface_type: 'roof', pressure_wash: false, soft_wash: true },
  ], true);
  return { sqft: sq, surfaces, pad, home, roof, addon, pack };
}

export function travelEstimate(intel, settings = DEFAULT_SETTINGS) {
  if (intel?.lat == null || intel?.lng == null) return null;
  const home = {
    lat: num(settings.home_lat, DEFAULT_SETTINGS.home_lat),
    lng: num(settings.home_lng, DEFAULT_SETTINGS.home_lng),
  };
  const miles = roundTripMiles(home, { lat: Number(intel.lat), lng: Number(intel.lng) });
  const mpg = num(settings.truck_mpg, DEFAULT_SETTINGS.truck_mpg) || 8;
  const price = num(settings.fuel_price_per_gal, DEFAULT_SETTINGS.fuel_price_per_gal);
  const fuel = fuelCost(miles, mpg, price);
  return { miles, mpg, price, gallons: fuel.gallons, cost: fuel.cost };
}

export function propertyIntelHtml(intel, opts = {}) {
  if (!hasPropertyIntel(intel)) return '';
  const conf = confidenceLabel(intel.confidence);
  const parcel = intel.parcel || {};
  const parcelBits = [
    parcel.parcel_id ? `Parcel ${esc(parcel.parcel_id)}` : '',
    parcel.lot_acres != null ? `${esc(String(parcel.lot_acres))} acres` : '',
  ].filter(Boolean).join(' · ');
  const sat = intel.satellite_url
    ? `<a class="btn ghost sm" href="${esc(intel.satellite_url)}" target="_blank" rel="noopener">${opts.satLabel || 'Open Satellite View'}</a>`
    : '';
  const notes = (intel.notes || []).map((n) => `<li>${esc(n)}</li>`).join('');
  const sources = (intel.sources || []).map((s) => esc(s)).join(' · ');
  return `<div class="property-intel">
    <div class="intel-head">
      <h3>Property Intel</h3>
      <span class="badge conf-${esc(conf.toLowerCase())}">${esc(conf)}</span>
    </div>
    ${intel.matched_address ? `<p class="meta">${esc(intel.matched_address)}</p>` : ''}
    <div class="intel-grid">
      <div><span>Projected Home</span><b>${esc(formatSqft(intel.projected_home_sqft))}</b></div>
      <div><span>Projected Roof</span><b>${esc(formatSqft(intel.projected_roof_sqft))}</b></div>
      <div><span>Roof Pitch</span><b>${esc(pitchLabel(intel))}</b></div>
      <div><span>Parcel / Lot</span><b>${parcelBits || '—'}</b></div>
    </div>
    <p class="hint">Footprint cross-check: ${esc(crossCheckLabel(intel.footprint_cross_check))}</p>
    ${sources ? `<p class="hint">Sources: ${sources}</p>` : ''}
    ${notes ? `<ul class="intel-notes">${notes}</ul>` : ''}
    ${sat ? `<div class="actions">${sat}</div>` : ''}
  </div>`;
}

export function phoneQuoteHtml(sqft, intel, settings, extras = {}) {
  const seed = sqft && typeof sqft === 'object' ? sqft : {
    pad: sqft,
    home: sqft,
    roof: intel?.projected_roof_sqft || sqft,
  };
  const q = phoneQuoteRanges(seed);
  const travel = travelEstimate(intel, settings);
  const row = (label, range) => `<div class="rowline"><span>${esc(label)}</span><b>${esc(moneyRange(range.low, range.high))}</b></div>`;
  const cost = extras.costHtml || '';
  return `<div class="phone-quote">
    <h3>Instant Rough Phone Quote</h3>
    <p class="hint">Ballpark ranges only. Override any surface square footage if the caller says the home is two stories or the public record looks off.</p>
    <div class="f"><label for="qq-sqft-pad">Driveway &amp; Porch Slabs sq ft</label>
      <input id="qq-sqft-pad" data-qq-sqft="pad" type="number" inputmode="numeric" min="1" max="20000" step="1" value="${esc(String(q.surfaces.pad || ''))}"></div>
    <div class="f"><label for="qq-sqft-home">Home Exterior sq ft</label>
      <input id="qq-sqft-home" data-qq-sqft="home" type="number" inputmode="numeric" min="1" max="20000" step="1" value="${esc(String(q.surfaces.home || ''))}"></div>
    <div class="f"><label for="qq-sqft-roof">Roof sq ft</label>
      <input id="qq-sqft-roof" data-qq-sqft="roof" type="number" inputmode="numeric" min="1" max="20000" step="1" value="${esc(String(q.surfaces.roof || ''))}"></div>
    <div class="cost">
      ${row('Driveway & Porch Slabs', q.pad)}
      ${row('Home Exterior', q.home)}
      ${row('Roof Soft Wash Cleaning', q.roof)}
      ${row('Add-On Soft Wash', q.addon)}
      <div class="rowline"><span>Whole-Home Package (5% off)</span><b>${esc(moneyRange(q.pack.combined.low, q.pack.combined.high))}</b></div>
      ${travel ? `<div class="rowline"><span>Round-trip distance</span><b>${esc(String(travel.miles))} mi</b></div>
      <div class="rowline"><span>Estimated fuel</span><b>${esc(String(travel.gallons))} gal · ${moneyFmt(travel.cost)}</b></div>` : ''}
      ${cost}
    </div>
  </div>`;
}

export function jobIntelBlock(job) {
  if (hasPropertyIntel(job?.property_intel)) {
    return propertyIntelHtml(job.property_intel, { satLabel: 'Satellite View' });
  }
  if (String(job?.req_address || '').trim().length >= MIN_LOOKUP_CHARS) {
    return `<div class="property-intel property-intel-empty">
      <h3>Property Intel</h3>
      <p class="hint">No public-record lookup saved for this address yet.</p>
      <div class="actions"><button class="btn sm" type="button" data-lookup="${esc(job.id)}">Look Up Property</button></div>
      <p class="err" data-lookup-err="${esc(job.id)}" role="alert"></p>
    </div>`;
  }
  return '';
}
