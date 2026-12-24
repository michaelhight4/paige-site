// Water Works 35-mile service-area check (Gary, Dec 24, 2026):
// any customer address more than 35 miles from Gary's house (the company Home Base) is Non-Serviceable.
//
// Home base: the admin Home Base pin (pw_settings.home_lat/home_lng, default Gulfport, MS 30.3674, -89.0928).
//   Admin pages pass the saved settings pin. Customer pages cannot read pw_settings (admin-only), so they
//   use DEFAULT_SETTINGS, which is the same default pin the admin starts from.
// Distance: one-way OSRM driving miles from Home Base (same OSRM router the admin mileage tools use),
//   falling back to the existing Water Works road estimate (straight-line haversine x 1.25 ROAD_FACTOR)
//   when OSRM is unavailable. Straight-line miles are never longer than road miles, so if the
//   straight-line distance alone is over 35 miles the address is Non-Serviceable without any lookup.
// Strictly greater than 35.0 miles = Non-Serviceable. Exactly 35.0 stays serviceable.
import { FUNCTIONS_BASE, SUPABASE_PUBLISHABLE_KEY } from './config.js';
import { DEFAULT_SETTINGS, haversineMiles } from './quote-math.js';

export const SERVICE_RADIUS_MILES = 35;
export const ROAD_FACTOR = 1.25;
export const NON_SERVICEABLE_LABEL = 'Non-Serviceable';
export const SERVICE_PHONE = '228-383-7645';

const PROPERTY_LOOKUP_URL = `${FUNCTIONS_BASE}/pw-property-lookup`;
const OSRM_ROUTE = 'https://router.project-osrm.org/route/v1/driving/';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const MIN_CHARS = 6;

export function homeBaseFrom(settings) {
  const lat = Number(settings?.home_lat);
  const lng = Number(settings?.home_lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
    return { lat, lng, label: settings?.home_base_address || DEFAULT_SETTINGS.home_base_address };
  }
  return { lat: DEFAULT_SETTINGS.home_lat, lng: DEFAULT_SETTINGS.home_lng, label: DEFAULT_SETTINGS.home_base_address };
}

export const DEFAULT_HOME_BASE = homeBaseFrom(DEFAULT_SETTINGS);

const round1 = (n) => Math.round(n * 10) / 10;
const keyOf = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function withTimeout(ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return { signal: ctrl.signal, done: () => clearTimeout(t) };
}

async function fetchJson(url, opts = {}, ms = 8000) {
  const t = withTimeout(ms);
  try {
    const r = await fetch(url, { ...opts, signal: t.signal });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    t.done();
  }
}

const geoCache = new Map();

// Returns { lat, lng, source } or null when the address cannot be located.
export async function locateAddress(address) {
  const addr = String(address || '').trim();
  if (addr.length < MIN_CHARS) return null;
  const key = keyOf(addr);
  if (geoCache.has(key)) return geoCache.get(key);
  let point = null;
  const lookupOpts = {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
    body: JSON.stringify({ address: addr }),
  };
  // The lookup function can cold-start slowly, so allow 20 s and retry once before falling back.
  let intel = await fetchJson(PROPERTY_LOOKUP_URL, lookupOpts, 20000);
  if (!intel) intel = await fetchJson(PROPERTY_LOOKUP_URL, lookupOpts, 20000);
  if (intel && intel.ok && Number.isFinite(Number(intel.lat)) && Number.isFinite(Number(intel.lng)) && intel.lat != null) {
    point = { lat: Number(intel.lat), lng: Number(intel.lng), source: 'property_lookup' };
  }
  if (!point) {
    const hits = await fetchJson(`${NOMINATIM}?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(addr)}`, {
      headers: { Accept: 'application/json' },
    });
    const lat = Number(hits?.[0]?.lat);
    const lng = Number(hits?.[0]?.lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) point = { lat, lng, source: 'nominatim' };
  }
  if (point) geoCache.set(key, point);
  return point;
}

const driveCache = new Map();

// One-way driving miles Home Base -> point. { miles, method: 'osrm' | 'road_estimate' }
export async function drivingMilesFromHome(point, home = DEFAULT_HOME_BASE) {
  const straight = haversineMiles(home.lat, home.lng, point.lat, point.lng);
  const estimate = { miles: straight * ROAD_FACTOR, method: 'road_estimate', straight };
  const key = [home.lat, home.lng, point.lat, point.lng].map((n) => Number(n).toFixed(5)).join(',');
  if (driveCache.has(key)) return driveCache.get(key);
  const j = await fetchJson(`${OSRM_ROUTE}${home.lng},${home.lat};${point.lng},${point.lat}?overview=false`, {}, 6000);
  const meters = j?.code === 'Ok' ? Number(j.routes?.[0]?.distance) : NaN;
  let out = estimate;
  if (Number.isFinite(meters) && meters > 0) {
    const miles = meters / 1609.344;
    // Guard against a bad route result: driving miles can never be shorter than straight-line miles.
    if (miles + 0.05 >= straight) out = { miles, method: 'osrm', straight };
  }
  driveCache.set(key, out);
  return out;
}

export function isBeyondRadius(miles) {
  return Number.isFinite(miles) && miles > SERVICE_RADIUS_MILES + 1e-9;
}

// Full check for a typed address.
// status: 'serviceable' | 'non_serviceable' | 'unknown' (could not locate) | 'too_short'
export async function checkServiceArea(address, home = DEFAULT_HOME_BASE) {
  const addr = String(address || '').trim();
  if (addr.length < MIN_CHARS) return { status: 'too_short', address: addr };
  const point = await locateAddress(addr);
  if (!point) return { status: 'unknown', address: addr };
  return checkPoint(point, home, addr);
}

export async function checkPoint(point, home = DEFAULT_HOME_BASE, address = '') {
  const straight = haversineMiles(home.lat, home.lng, point.lat, point.lng);
  if (isBeyondRadius(straight)) {
    return { status: 'non_serviceable', address, point, miles: round1(straight), method: 'straight_line', straight: round1(straight) };
  }
  const d = await drivingMilesFromHome(point, home);
  return {
    status: isBeyondRadius(d.miles) ? 'non_serviceable' : 'serviceable',
    address, point, miles: round1(d.miles), method: d.method, straight: round1(straight),
  };
}

export function milesText(result) {
  if (!result || !Number.isFinite(result.miles)) return '';
  const kind = result.method === 'straight_line' ? 'straight-line' : 'driving';
  return `about ${result.miles.toFixed(1)} ${kind} miles from our home base`;
}

export function customerMessage(result) {
  return `This address is ${milesText(result)}, which is outside our ${SERVICE_RADIUS_MILES}-mile service area, so we can't book it online. Please double-check the address, or call or text ${SERVICE_PHONE} if you think this is a mistake.`;
}

function ensureStyle() {
  if (typeof document === 'undefined' || document.getElementById('ww-service-area-css')) return;
  const s = document.createElement('style');
  s.id = 'ww-service-area-css';
  s.textContent = `
.ww-sa-note{border-radius:16px;padding:16px 18px;margin:12px 0 4px;line-height:1.5;font-size:15px}
.ww-sa-note[hidden]{display:none}
.ww-sa-note.ww-sa-bad{border:2px solid #f87171;background:rgba(127,29,29,.38);color:#fee2e2}
.ww-sa-note.ww-sa-ok{border:1.5px solid rgba(74,222,128,.55);background:rgba(20,83,45,.28);color:#dcfce7}
.ww-sa-note .ww-sa-badge{display:inline-block;border-radius:999px;padding:5px 12px;margin:0 0 8px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;font-size:13px}
.ww-sa-note.ww-sa-bad .ww-sa-badge{background:#dc2626;color:#fff}
.ww-sa-note.ww-sa-ok .ww-sa-badge{background:#15803d;color:#fff}
.ww-sa-note p{margin:0}
.ww-sa-admin{display:inline-block;border-radius:999px;padding:5px 12px;margin:6px 6px 2px 0;font-weight:800;font-size:13px;letter-spacing:.04em;background:#dc2626;color:#fff;border:2px solid #fecaca;vertical-align:middle}
.ww-sa-admin-warn{display:block;border-radius:14px;padding:12px 16px;margin:10px 0;border:2px solid #f87171;background:rgba(127,29,29,.38);color:#fee2e2;font-weight:700;line-height:1.45}
button.ww-sa-blocked,button.ww-sa-blocked:hover{opacity:.55;cursor:not-allowed;filter:grayscale(.4)}
`;
  document.head.appendChild(s);
}

// Wires a customer address input (or a fixed on-file address) to a notice box and submit buttons.
// Returns { guard(address), current() }.
export function attachServiceAreaGuard({ input, fixedAddress, noticeHost, buttons = [], home = DEFAULT_HOME_BASE, onChange } = {}) {
  ensureStyle();
  const host = typeof noticeHost === 'string' ? document.querySelector(noticeHost) : noticeHost;
  if (!host) return { guard: async () => ({ status: 'unknown' }), current: () => null };
  const note = document.createElement('div');
  note.className = 'ww-sa-note';
  note.hidden = true;
  note.setAttribute('role', 'status');
  note.setAttribute('aria-live', 'polite');
  host.insertAdjacentElement('afterend', note);
  const btns = buttons.map((b) => (typeof b === 'string' ? document.querySelector(b) : b)).filter(Boolean);
  let current = null;
  let currentAddr = '';
  let seq = 0;
  let timer = 0;
  const inflight = new Map();

  const readAddr = () => String((fixedAddress ? fixedAddress() : input?.value) || '').trim();

  function paint() {
    const blocked = current?.status === 'non_serviceable' && currentAddr === readAddr();
    for (const b of btns) {
      if (blocked) {
        b.disabled = true;
        b.classList.add('ww-sa-blocked');
        b.dataset.saBlocked = '1';
        b.setAttribute('aria-disabled', 'true');
      } else if (b.dataset.saBlocked === '1') {
        b.disabled = false;
        b.classList.remove('ww-sa-blocked');
        delete b.dataset.saBlocked;
        b.removeAttribute('aria-disabled');
      }
    }
    if (!current || currentAddr !== readAddr() || current.status === 'too_short' || current.status === 'unknown') {
      note.hidden = true;
      note.innerHTML = '';
      onChange?.(current);
      return;
    }
    note.hidden = false;
    if (current.status === 'non_serviceable') {
      note.className = 'ww-sa-note ww-sa-bad';
      note.innerHTML = `<span class="ww-sa-badge">${NON_SERVICEABLE_LABEL}</span><p>${customerMessage(current)}</p>`;
    } else {
      note.className = 'ww-sa-note ww-sa-ok';
      note.innerHTML = `<span class="ww-sa-badge">In Service Area</span><p>Good news — this address is ${milesText(current)}, inside our ${SERVICE_RADIUS_MILES}-mile service area.</p>`;
    }
    onChange?.(current);
  }

  async function evaluate(addr) {
    if (addr === currentAddr && current && current.status !== 'unknown') return current;
    if (inflight.has(addr)) return inflight.get(addr);
    const my = ++seq;
    const p = checkServiceArea(addr, home).then((res) => {
      inflight.delete(addr);
      if (readAddr() === addr) {
        current = res;
        currentAddr = addr;
        paint();
      }
      void my;
      return res;
    });
    inflight.set(addr, p);
    return p;
  }

  function schedule() {
    clearTimeout(timer);
    const addr = readAddr();
    if (current && currentAddr !== addr) paint();
    if (addr.length < MIN_CHARS) { current = null; currentAddr = ''; paint(); return; }
    timer = setTimeout(() => { evaluate(addr); }, 500);
  }

  if (input && !fixedAddress) {
    input.addEventListener('input', schedule);
    input.addEventListener('change', schedule);
    input.addEventListener('blur', schedule);
  }

  // Hard guard for submit handlers: resolves the check for the address being submitted.
  async function guard(address) {
    const addr = String(address ?? readAddr()).trim();
    const res = await evaluate(addr);
    if (readAddr() === addr) { current = res; currentAddr = addr; paint(); }
    return res;
  }

  // Programmatic fills (returning-customer prefill) do not fire input events.
  const poll = setInterval(() => {
    const addr = readAddr();
    if (addr !== currentAddr && addr.length >= MIN_CHARS) schedule();
    else if (addr !== currentAddr && addr.length < MIN_CHARS && currentAddr) { current = null; currentAddr = ''; paint(); }
  }, 700);
  if (typeof window !== 'undefined') window.addEventListener('pagehide', () => clearInterval(poll), { once: true });
  schedule();

  return { guard, current: () => current, refresh: schedule, isBlocked: () => current?.status === 'non_serviceable' && currentAddr === readAddr() };
}

export function blockedSubmitMessage(result) {
  return `${NON_SERVICEABLE_LABEL}: ${customerMessage(result)}`;
}

// ---------- Admin badges ----------
export function adminBadgeHtml(result) {
  if (result?.status !== 'non_serviceable') return '';
  return `<span class="ww-sa-admin" title="Outside the ${SERVICE_RADIUS_MILES}-mile service area">⚠ ${NON_SERVICEABLE_LABEL} · ${result.miles.toFixed(1)} mi</span>`;
}

export function adminWarningHtml(result) {
  if (result?.status !== 'non_serviceable') return '';
  return `<p class="ww-sa-admin-warn">⚠ ${NON_SERVICEABLE_LABEL}: this address is ${milesText(result)}, outside the ${SERVICE_RADIUS_MILES}-mile service area.</p>`;
}

export { ensureStyle as ensureServiceAreaStyle };
