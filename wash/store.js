// Local/demo store + optional Supabase/Edge Function bridge.
// Demo mode keeps the full quote, ledger, map, and card-on-file UI usable before Stripe/Supabase are wired.
import {
  DEFAULT_SETTINGS, DEFAULT_RATES, DEFAULT_CHEMICALS, DEFAULT_USAGE, DEFAULT_ADMIN_ACCOUNTS,
  normalizeAddress, normalizePhone, last4, newServiceId, todayCT, quoteLines, costAnalysis, roundTripMiles, canEditUpcomingJob,
} from './quote-math.js';
import { FUNCTIONS_BASE, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, STRIPE_PUBLISHABLE_KEY } from './config.js';
import { regionOf } from './route-math.js';
import { demoPropertyIntel } from './property-lookup.js';

const KEY = 'pw_demo_v4';

const CITY = {
  gulfport: { lat: 30.3674, lng: -89.0928 },
  biloxi: { lat: 30.3960, lng: -88.8853 },
  'ocean springs': { lat: 30.4113, lng: -88.8278 },
  'long beach': { lat: 30.3505, lng: -89.1528 },
  "d'iberville": { lat: 30.4263, lng: -88.8909 },
  gautier: { lat: 30.3858, lng: -88.6117 },
  'pass christian': { lat: 30.3157, lng: -89.2475 },
  'bay st louis': { lat: 30.3088, lng: -89.3300 },
};

export function uid() {
  return globalThis.crypto?.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}


export async function nominatimGeocode(address) {
  const q = String(address || '').trim();
  if (q.length < 4 || typeof fetch !== 'function') return null;
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(q)}`, {
      headers: { Accept: 'application/json' },
      signal: ctrl?.signal,
    });
    if (!r.ok) return null;
    const hits = await r.json();
    const lat = Number(hits?.[0]?.lat);
    const lng = Number(hits?.[0]?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng, display_name: hits[0].display_name || q, geocode_status: 'nominatim', mileage_source: 'nominatim' };
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function guessGeo(address) {
  const a = normalizeAddress(address);
  for (const [city, g] of Object.entries(CITY)) {
    if (a.includes(city.replace(/[^a-z0-9]+/g, ' '))) {
      const jitter = ((a.length % 17) - 8) * 0.002;
      return { lat: g.lat + jitter, lng: g.lng + jitter / 2, geocode_status: 'city' };
    }
  }
  return { lat: 30.3674 + ((a.length % 11) - 5) * 0.01, lng: -89.0928 + ((a.length % 9) - 4) * 0.01, geocode_status: 'approx' };
}

function seed() {
  const today = todayCT();
  const clients = [
    demoClient('Ava Martin', '2285550101', 'ava@example.com', '412 Courthouse Rd, Gulfport, MS', 'PW-1001', {
      pad: { sq_ft: 640, default_grime: 'mild', locked_pressure_wash_price: 96, locked_soft_wash_price: 45 },
      home: { sq_ft: 1750, default_grime: 'mild', locked_pressure_wash_price: 315, locked_soft_wash_price: 140 },
      roof: { sq_ft: 1900, default_grime: 'clean', locked_soft_wash_price: 418 },
    }),
    demoClient('Ben Carter', '2285550144', 'ben@example.com', '88 Howard Ave, Biloxi, MS', 'PW-1002', {
      pad: { sq_ft: 520, default_grime: 'dirty', locked_pressure_wash_price: 99 },
      home: { sq_ft: 1600, default_grime: 'mild', locked_pressure_wash_price: 288, locked_soft_wash_price: 128 },
    }),
    demoClient('Chris Nguyen', '2285550199', '', '15 Porter Ave, Ocean Springs, MS', 'PW-1003', {
      home: { sq_ft: 2100, default_grime: 'dirty', locked_pressure_wash_price: 483 },
      roof: { sq_ft: 2200, default_grime: 'mild', locked_soft_wash_price: 594 },
    }),
  ];
  const jobs = [
    demoJob(clients[0], today, 'scheduled', [{ surface_type: 'pad', pressure_wash: true }, { surface_type: 'home', pressure_wash: true, soft_wash: true }], 2500, 'paid'),
    demoJob(clients[1], today, 'scheduled', [{ surface_type: 'pad', pressure_wash: true }, { surface_type: 'home', soft_wash: true }], 0, 'not_required'),
    demoJob(clients[2], today, 'pending_review', [{ surface_type: 'roof', soft_wash: true }], 2500, 'card_on_file'),
  ];
  jobs[2].request_type = 'on_site_quote';
  jobs[2].client_id = null;
  jobs[2].service_id = null;
  jobs[2].req_name = 'Dana Brooks';
  jobs[2].req_phone = '+12285550177';
  jobs[2].req_address = '1512 45th Ave, Gulfport, MS';
  jobs[2].preferred_date = today;
  jobs[2].tos_signature_name = 'Dana Brooks';
  jobs[0].property_intel = demoPropertyIntel(clients[0].address);
  jobs[0].status = 'paid';
  jobs[0].scheduled_date = '2026-11-15';
  jobs[0].preferred_date = '2026-11-15';
  jobs[0].quoted_total = 612;
  jobs[0].amount_paid_cents = 61200;
  jobs[0].receipt_number = 'WW-2026-AVA001';
  jobs[0].completed_at = '2026-11-15T16:30:00-06:00';
  jobs[0].assigned_admin_id = 'gary';
  jobs[0].assigned_admin_name = 'Gary';
  jobs[1].property_intel = null;
  jobs[1].quoted_total = 285;
  jobs[1].assigned_admin_id = 'kevin';
  jobs[1].assigned_admin_name = 'Kevin';
  jobs[2].property_intel = null;
  jobs[2].assigned_admin_id = null;
  jobs[2].assigned_admin_name = null;
  const july = demoJob(clients[0], '2027-07-17', 'scheduled', [{ surface_type: 'pad', pressure_wash: true }, { surface_type: 'home', pressure_wash: true }, { surface_type: 'roof', soft_wash: true }], 0, 'not_required');
  july.quoted_total = 498.75;
  july.req_notes = 'Please call when you arrive.';
  july.assigned_admin_id = 'gary';
  july.assigned_admin_name = 'Gary';
  const december = demoJob(clients[0], '2027-12-18', 'scheduled', [{ surface_type: 'home', pressure_wash: true, soft_wash: true }], 0, 'not_required');
  december.quoted_total = 250;
  december.assigned_admin_id = 'kevin';
  december.assigned_admin_name = 'Kevin';
  const unpaid = demoJob(clients[0], '2026-12-12', 'scheduled', [{ surface_type: 'pad', pressure_wash: true }], 0, 'not_required');
  unpaid.status = 'payment_not_collected';
  unpaid.quoted_total = 300;
  unpaid.amount_paid_cents = 5000;
  unpaid.balance_due_cents = 25000;
  unpaid.scheduled_date = '2026-12-12';
  unpaid.completed_at = '2026-12-12T15:00:00-06:00';
  unpaid.assigned_admin_id = 'gary';
  unpaid.assigned_admin_name = 'Gary';
  jobs.push(july, december, unpaid);
  return {
    settings: { ...DEFAULT_SETTINGS },
    rates: DEFAULT_RATES.map((r) => ({ ...r })),
    chemicals: DEFAULT_CHEMICALS.map((c) => ({ ...c })),
    usage: DEFAULT_USAGE.map((u) => ({ ...u })),
    admin_accounts: DEFAULT_ADMIN_ACCOUNTS.map((a) => ({ ...a })),
    clients,
    jobs,
    expenses: seedExpenses(),
    status_log: [],
    next_sid: 1004,
  };
}

function seedExpenses() {
  return [
    { id: uid(), category: 'gas', amount_cents: 7842, card_used: 'Business Visa •••• 1234', notes: 'Truck fill-up before Biloxi jobs', expense_at: '2026-03-12T07:40:00-05:00', created_at: '2026-03-12T07:41:00-05:00', created_by: null },
    { id: uid(), category: 'chemicals', amount_cents: 12650, card_used: 'Business Visa •••• 1234', notes: 'SH and surfactant restock', expense_at: '2026-04-08T15:10:00-05:00', created_at: '2026-04-08T15:11:00-05:00', created_by: null },
    { id: uid(), category: 'tools', amount_cents: 8999, card_used: 'Personal Debit', notes: 'Replacement surface cleaner', expense_at: '2026-06-21T11:05:00-05:00', created_at: '2026-06-21T11:06:00-05:00', created_by: null },
    { id: uid(), category: 'repairs', amount_cents: 21400, card_used: 'Business Visa •••• 1234', notes: 'Pump seal kit and labor', expense_at: '2026-08-03T16:25:00-05:00', created_at: '2026-08-03T16:26:00-05:00', created_by: null },
    { id: uid(), category: 'gas', amount_cents: 6920, card_used: 'Cash', notes: 'Highway fill on the way to Ocean Springs', expense_at: '2026-11-14T06:55:00-06:00', created_at: '2026-11-14T06:56:00-06:00', created_by: null },
    { id: uid(), category: 'other', amount_cents: 3500, card_used: 'Cash', notes: 'Dump / wash-water disposal', expense_at: '2026-11-16T18:10:00-06:00', created_at: '2026-11-16T18:11:00-06:00', created_by: null },
    { id: uid(), category: 'gas', amount_cents: 7105, card_used: 'Business Visa •••• 1234', notes: 'December route fuel', expense_at: '2026-12-10T08:20:00-06:00', created_at: '2026-12-10T08:21:00-06:00', created_by: null },
    { id: uid(), category: 'chemicals', amount_cents: 4825, card_used: 'Personal Debit', notes: 'Prior-year SH leftover restock', expense_at: '2025-10-02T13:00:00-05:00', created_at: '2025-10-02T13:01:00-05:00', created_by: null },
    { id: uid(), category: 'repairs', amount_cents: 15600, card_used: 'Cash', notes: 'Prior-year trailer tire', expense_at: '2025-07-19T10:45:00-05:00', created_at: '2025-07-19T10:46:00-05:00', created_by: null },
  ];
}

function demoClient(name, phone, email, address, service_id, surfaces) {
  const geo = guessGeo(address);
  const home = { lat: DEFAULT_SETTINGS.home_lat, lng: DEFAULT_SETTINGS.home_lng };
  return {
    id: uid(), service_id, name, phone: normalizePhone(phone), email, address,
    normalized_address: normalizeAddress(address), ...geo,
    round_trip_miles: roundTripMiles(home, geo), mileage_source: 'approx',
    notes: '', sms_opt_in: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    stripe_customer_id: null, stripe_payment_method_id: null, card_brand: null, card_last4: null, card_exp_month: null, card_exp_year: null,
    surfaces: Object.entries(surfaces).map(([surface_type, s]) => ({ id: uid(), surface_type, ...s })),
  };
}

function demoJob(client, date, status, services, deposit, depositStatus) {
  return {
    id: uid(), client_id: client.id, service_id: client.service_id, request_type: 'repeat_booking',
    req_name: client.name, req_phone: client.phone, req_email: client.email, req_address: client.address,
    req_services: services, req_notes: '', preferred_date: date, scheduled_date: status === 'scheduled' ? date : null,
    scheduled_time: status === 'scheduled' ? '09:00' : null, status,
    baseline_quote: null, quoted_total: 0, adjusted_total: null, amount_paid_cents: 0, balance_due_cents: 0,
    payment_method: 'card', pay_in_cash: false, deposit_amount_cents: deposit, deposit_status: depositStatus,
    apply_deposit_to_balance: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    stripe_customer_id: null, stripe_payment_method_id: null, card_brand: deposit ? 'visa' : null, card_last4: deposit ? '4242' : null,
    card_exp_month: deposit ? 12 : null, card_exp_year: deposit ? 2030 : null, card_on_file: !!deposit,
    tos_signature_name: client.name, tos_accepted_at: new Date().toISOString(), tos_version: '2026-12-18-v1',
    inspection_notes: '', preexisting_damage_flags: [],
  };
}

export function loadDemo() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (!Array.isArray(data.expenses)) {
        data.expenses = seedExpenses();
        saveDemo(data);
      }
      return data;
    }
  } catch { /* reset */ }
  const data = seed();
  saveDemo(data);
  return data;
}

export function saveDemo(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function resetDemo() {
  localStorage.removeItem(KEY);
  return loadDemo();
}

export function isDemoForced() {
  const q = new URLSearchParams(location.search);
  return q.get('demo') === '1' || localStorage.getItem('pw_force_demo') === '1';
}

async function fn(name, body, token) {
  const headers = { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token || SUPABASE_PUBLISHABLE_KEY}` };
  const r = await fetch(`${FUNCTIONS_BASE}/${name}`, { method: 'POST', headers, body: JSON.stringify(body || {}) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Function ${name} failed (${r.status})`);
  if (j && j.error && j.ok === false) throw new Error(j.error);
  return j;
}

export function liveModeConfigured() {
  return !isDemoForced();
}

export async function portalCall(action, payload, token) {
  if (isDemoForced()) return demoPortal(action, payload);
  try {
    return await fn('pw-portal', { action, ...payload }, token);
  } catch (err) {
    throw new Error(err.message || 'Live booking service failed.');
  }
}

export async function setupIntentCall(payload, token) {
  if (isDemoForced()) return demoSetup(payload);
  try {
    const res = await fn('pw-setup-intent', payload, token);
    if (res?.demo && (STRIPE_PUBLISHABLE_KEY || res.stripe_publishable_key)) {
      throw new Error('Live card setup returned demo mode while Stripe is configured.');
    }
    if (res?.demo && !STRIPE_PUBLISHABLE_KEY) return demoSetup(payload);
    return res;
  } catch (err) {
    throw new Error(err.message || 'Live card setup failed.');
  }
}

export async function accountCall(action, payload, token) {
  if (!token) throw new Error('Sign in to view your Water Works account.');
  if (isDemoForced()) return demoAccount(action, payload);
  try {
    return await fn('pw-account', { action, ...(payload || {}) }, token);
  } catch (err) {
    throw new Error(err.message || 'Could not load your Water Works account.');
  }
}

function demoSetup(payload) {
  const last = String(payload.demo_last4 || '4242').replace(/\D/g, '').slice(-4) || '4242';
  const returning = payload.returning === true;
  return {
    demo: true,
    mode: returning ? 'setup' : 'payment',
    amount_cents: returning ? 0 : 2500,
    client_secret: returning ? `demo_seti_${uid()}` : `demo_pi_${uid()}`,
    payment_intent_id: returning ? null : `pi_demo_${last}`,
    setup_intent_id: returning ? `seti_demo_${last}` : null,
    stripe_customer_id: `cus_demo_${last}`,
    customer_id: `cus_demo_${last}`,
    stripe_payment_method_id: `pm_demo_${last}`,
    card_brand: payload.demo_brand || 'visa',
    card_last4: last,
    card_exp_month: Number(payload.demo_exp_month) || 12,
    card_exp_year: Number(payload.demo_exp_year) || 2030,
    deposit_paid_cents: returning ? 0 : 2500,
  };
}

function demoPortal(action, payload) {
  const db = loadDemo();
  if (action === 'lookup_returning' || action === 'check_returning') {
    const match = findDemoReturning(db, payload);
    if (action === 'check_returning') {
      return { ok: true, returning: !!match, matched_by: match?.matched_by || null, deposit_waived: !!match, signed_in: false };
    }
    if (!match) {
      const phone = String(payload.phone || '').replace(/\D/g, '');
      const addr = String(payload.address || '').trim();
      if (phone.length < 10 && addr.length < 6) return { ok: false, error: 'phone_or_address_required' };
      return { ok: true, returning: false, matched_by: null };
    }
    const c = match.client;
    const j = match.job;
    const name = String(c?.name || j?.req_name || '').trim();
    const parts = name.split(/\s+/);
    return {
      ok: true,
      returning: true,
      matched_by: match.matched_by,
      deposit_waived: true,
      request_type: 'repeat_booking',
      prefill: {
        first_name: parts[0] || '',
        last_name: match.matched_by === 'address' ? '' : (parts.length > 1 ? parts[parts.length - 1] : ''),
        address: c?.address || j?.req_address || payload.address || '',
        phone: c?.phone || j?.req_phone || payload.phone || '',
        email: c?.email || j?.req_email || '',
        service_id: c?.service_id || j?.service_id || null,
        surfaces: (c?.surfaces || []).map((s) => ({
          surface_type: s.surface_type, sq_ft: s.sq_ft,
          locked_pressure_wash_price: s.locked_pressure_wash_price ?? null,
          locked_soft_wash_price: s.locked_soft_wash_price ?? null,
        })),
        last_services: Array.isArray(j?.req_services) ? j.req_services : [],
      },
    };
  }
  if (action === 'lookup_service_id') {
    const sid = String(payload.service_id || '').trim().toUpperCase();
    const phone4 = last4(payload.phone);
    const c = db.clients.find((x) => x.service_id === sid && last4(x.phone) === phone4);
    if (!c) return { ok: false, error: 'not_found' };
    return {
      ok: true,
      client: {
        first_initial: (c.name || '?').slice(0, 1),
        last_name: (c.name || '').split(' ').slice(-1)[0],
        address: c.address,
        service_id: c.service_id,
        surfaces: (c.surfaces || []).map((s) => ({
          surface_type: s.surface_type, sq_ft: s.sq_ft,
          locked_pressure_wash_price: s.locked_pressure_wash_price ?? null,
          locked_soft_wash_price: s.locked_soft_wash_price ?? null,
        })),
      },
    };
  }
  if (action === 'submit_request') {
    if (!payload.tos_accepted || !String(payload.tos_signature_name || payload.tos_signed_name || '').trim()) return { ok: false, error: 'tos_required' };
    const job = {
      id: uid(),
      client_id: null,
      service_id: payload.service_id || null,
      request_type: payload.request_type,
      req_name: payload.name, req_phone: normalizePhone(payload.phone), req_email: payload.email || '',
      req_address: payload.address, req_services: payload.services || [], req_notes: payload.notes || '',
      preferred_date: payload.preferred_date, scheduled_date: null, scheduled_time: null,
      status: 'pending_review', baseline_quote: null, quoted_total: payload.quoted_total || 0,
      balance_due_cents: 0, payment_method: payload.pay_in_cash ? 'cash' : 'card',
      pay_in_cash: !!payload.pay_in_cash, deposit_amount_cents: payload.request_type === 'repeat_booking' ? 0 : 2500,
      deposit_status: payload.request_type === 'repeat_booking' ? 'not_required' : (Number(payload.deposit_paid_cents) === 2500 ? 'paid' : (payload.card_on_file ? 'card_on_file' : 'pending')),
      amount_paid_cents: payload.request_type === 'repeat_booking' ? 0 : (Number(payload.deposit_paid_cents) === 2500 ? 2500 : 0),
      stripe_payment_intent_id: payload.payment_intent_id || payload.stripe_payment_intent_id || null,
      apply_deposit_to_balance: true, sms_opt_in: !!payload.sms_opt_in,
      stripe_customer_id: payload.stripe_customer_id || null,
      stripe_payment_method_id: payload.stripe_payment_method_id || null,
      card_brand: payload.card_brand || null, card_last4: payload.card_last4 || null,
      card_exp_month: payload.card_exp_month || null, card_exp_year: payload.card_exp_year || null,
      card_on_file: !!payload.stripe_payment_method_id,
      tos_accepted_at: payload.tos_accepted_at || null, tos_version: payload.tos_version || null,
      tos_signature_name: payload.tos_signature_name || payload.tos_signed_name || null,
      inspection_notes: '', preexisting_damage_flags: [],
      property_intel: payload.property_intel && typeof payload.property_intel === 'object' ? payload.property_intel : null,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    };
    if (payload.service_id) {
      const c = db.clients.find((x) => x.service_id === String(payload.service_id).toUpperCase());
      if (c) {
        job.client_id = c.id;
        job.req_name = c.name;
        job.req_address = c.address;
        if (payload.stripe_payment_method_id) Object.assign(c, cardFields(payload));
      }
    }
    db.jobs.unshift(job);
    saveDemo(db);
    return { ok: true, demo: true, job_id: job.id, status: job.status, deposit_status: job.deposit_status };
  }
  if (action === 'public_config') {
    return { ok: true, demo: true, stripe_publishable_key: '', minimum_charge: db.settings.minimum_charge };
  }
  return { ok: false, error: 'unknown_action' };
}

function digitsPhone(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1);
  return d;
}

function findDemoReturning(db, payload) {
  const phone = digitsPhone(payload.phone);
  const addr = normalizeAddress(payload.address);
  const sid = String(payload.service_id || '').trim().toUpperCase();
  const email = String(payload.email || '').trim().toLowerCase();
  if (email) {
    const c = db.clients.find((x) => String(x.email || '').trim().toLowerCase() === email);
    if (c) return { matched_by: 'email_signin', client: c, job: db.jobs.find((j) => j.client_id === c.id) || null };
  }
  if (sid) {
    const c = db.clients.find((x) => String(x.service_id || '').toUpperCase() === sid);
    if (c) return { matched_by: 'service_id', client: c, job: db.jobs.find((j) => j.client_id === c.id) || null };
  }
  if (phone.length === 10) {
    const c = db.clients.find((x) => digitsPhone(x.phone) === phone);
    if (c) return { matched_by: 'phone', client: c, job: db.jobs.find((j) => j.client_id === c.id) || null };
    const j = db.jobs.find((x) => digitsPhone(x.req_phone) === phone);
    if (j) return { matched_by: 'phone', client: db.clients.find((c) => c.id === j.client_id) || null, job: j };
  }
  if (addr.length >= 6) {
    const c = db.clients.find((x) => normalizeAddress(x.address) === addr || normalizeAddress(x.address).startsWith(addr) || addr.startsWith(normalizeAddress(x.address)));
    if (c) return { matched_by: 'address', client: c, job: db.jobs.find((j) => j.client_id === c.id) || null };
  }
  return null;
}

function demoProfile(db) {
  const client = db.clients.find((c) => c.email === 'ava@example.com') || db.clients[0];
  const completed = db.jobs.some((j) => j.client_id === client?.id && (j.status === 'paid' || (j.amount_paid_cents || 0) > 0));
  const sq = (client?.surfaces || []).map((s) => Number(s.sq_ft || 0)).find((n) => n > 0) || 1750;
  return {
    name: client?.name || 'Ava Martin',
    phone: client?.phone || '+12285550101',
    address: client?.address || '412 Courthouse Rd, Gulfport, MS',
    email: client?.email || 'ava@example.com',
    sqft: sq,
    service_id: client?.service_id || null,
    has_completed_service: completed,
    tos_signed_name: client?.name || 'Ava Martin',
    tos_signature_name: client?.name || 'Ava Martin',
    surfaces: client?.surfaces || [],
  };
}

function demoAccount(action, payload) {
  const db = loadDemo();
  const profile = demoProfile(db);
  const jobs = db.jobs.filter((j) => String(j.req_email || '').toLowerCase() === profile.email || j.client_id === db.clients.find((c) => c.email === profile.email)?.id).map((j) => ({
    job_id: j.id,
    service_id: j.service_id,
    request_type: j.request_type,
    status: j.status,
    status_label: j.status,
    booked_at: j.created_at,
    preferred_date: j.preferred_date,
    scheduled_date: j.scheduled_date,
    scheduled_time: j.scheduled_time,
    address: j.req_address,
    notes: j.req_notes || '',
    req_notes: j.req_notes || '',
    req_sqft: j.req_sqft || profile.sqft,
    services: j.req_services || [],
    quoted_total: j.quoted_total || 0,
    adjusted_total: j.adjusted_total,
    total: j.adjusted_total ?? j.quoted_total ?? 0,
    amount_paid_cents: j.amount_paid_cents || 0,
    balance_due_cents: j.balance_due_cents || 0,
    deposit_amount_cents: j.deposit_amount_cents || 0,
    deposit_status: j.deposit_status,
    deposit_applied_cents: j.deposit_status === 'paid' ? (j.deposit_amount_cents || 0) : 0,
    payment_method: j.pay_in_cash ? 'cash' : 'card',
    payment_method_label: j.pay_in_cash ? 'Cash' : 'Card',
    receipt_number: j.receipt_number || null,
    receipt_requested: !!j.receipt_requested,
    receipt_available: (j.amount_paid_cents || 0) > 0 || j.status === 'paid' || !!j.receipt_requested,
    pre_estimate_low: j.pre_estimate_low || null,
    pre_estimate_high: j.pre_estimate_high || null,
  }));
  if (action === 'history' || action === 'me') {
    return {
      ok: true,
      demo: true,
      account: { email: profile.email, name: profile.name },
      profile,
      jobs,
      is_admin: false,
      admin_redirect: null,
    };
  }
  if (action === 'update_upcoming_job') {
    const job = db.jobs.find((j) => j.id === payload.job_id);
    if (!job) return { ok: false, error: 'not_found' };
    const gate = canEditUpcomingJob(job);
    if (!gate.ok) return { ok: false, error: 'edit_locked', message: gate.reason };
    if (Array.isArray(payload.req_services)) job.req_services = payload.req_services;
    if (payload.req_notes != null) job.req_notes = String(payload.req_notes).slice(0, 800);
    if (payload.preferred_date) {
      job.preferred_date = payload.preferred_date;
      job.scheduled_date = payload.preferred_date;
    }
    if (payload.req_sqft != null) job.req_sqft = Number(payload.req_sqft) || job.req_sqft;
    job.updated_at = new Date().toISOString();
    saveDemo(db);
    return { ok: true, job_id: job.id };
  }
  if (action === 'create_balance_payment_intent') {
    const job = db.jobs.find((j) => j.id === payload.job_id);
    if (!job) return { ok: false, error: 'not_found' };
    const total = Math.round(Number(job.adjusted_total ?? job.quoted_total ?? 0) * 100);
    const due = Math.max(0, total - (job.amount_paid_cents || 0));
    if (!(due > 0)) return { ok: false, error: 'no_balance_due', message: 'This visit has no remaining balance.' };
    return { ok: true, demo: true, amount_cents: due, client_secret: 'demo_balance', payment_intent_id: `pi_demo_${String(job.id).slice(0, 8)}` };
  }
  if (action === 'confirm_balance_payment') {
    const job = db.jobs.find((j) => j.id === payload.job_id);
    if (!job) return { ok: false, error: 'not_found' };
    const total = Math.round(Number(job.adjusted_total ?? job.quoted_total ?? 0) * 100);
    const due = Math.max(0, total - (job.amount_paid_cents || 0));
    job.amount_paid_cents = (job.amount_paid_cents || 0) + due;
    job.balance_due_cents = 0;
    if (total > 0) job.status = 'paid';
    job.receipt_available = true;
    job.updated_at = new Date().toISOString();
    saveDemo(db);
    return { ok: true, demo: true, job_id: job.id, amount_paid_cents: job.amount_paid_cents, balance_due_cents: 0 };
  }
  if (action === 'receipt' || action === 'request_receipt') {
    const job = db.jobs.find((j) => j.id === payload.job_id) || db.jobs[0];
    if (!job) return { ok: false, error: 'not_found' };
    if (action === 'request_receipt') {
      job.receipt_requested = true;
      job.receipt_number = job.receipt_number || `WW-2026-${String(job.id).slice(0, 8).toUpperCase()}`;
      saveDemo(db);
    }
    return {
      ok: true,
      receipt: {
        receipt_number: job.receipt_number || `WW-2026-${String(job.id).slice(0, 8).toUpperCase()}`,
        receipt_date: job.updated_at || job.created_at,
        business: {
          name: 'Water Works Wash and Cleaning Service',
          phone_label: 'Call or Text: 228-383-7645',
          email: 'Waterworksgulfcoast@gmail.com',
        },
        customer: { name: job.req_name, address: job.req_address },
        job: { service_date: job.scheduled_date || job.preferred_date, status_label: job.status },
        items: (job.req_services || []).map((s) => ({ surface_type: s.surface_type, service_type: s.pressure_wash ? 'pressure_wash' : 'soft_wash', amount: null })),
        totals: {
          quoted_total: job.quoted_total || 0,
          total: job.adjusted_total ?? job.quoted_total ?? 0,
          bundle_discount: null,
          deposit_applied_cents: job.deposit_status === 'paid' ? (job.deposit_amount_cents || 0) : 0,
          amount_paid_cents: job.amount_paid_cents || 0,
          balance_due_cents: job.balance_due_cents || 0,
        },
        payment: {
          method: job.pay_in_cash ? 'cash' : 'card',
          method_label: job.pay_in_cash ? 'Cash' : 'Card',
          status: (job.amount_paid_cents || 0) > 0 ? 'paid' : 'unpaid',
          stripe_receipt_url: null,
        },
      },
    };
  }
  return { ok: false, error: 'unknown_action' };
}

function cardFields(p) {
  return {
    stripe_customer_id: p.stripe_customer_id || null,
    stripe_payment_method_id: p.stripe_payment_method_id || null,
    card_brand: p.card_brand || null,
    card_last4: p.card_last4 || null,
    card_exp_month: p.card_exp_month || null,
    card_exp_year: p.card_exp_year || null,
  };
}

export function demoApi() {
  const api = {
    mode: 'demo',
    data: () => loadDemo(),
    save: (d) => saveDemo(d),
    reset: () => resetDemo(),
    settings: () => loadDemo().settings,
    saveSettings(patch) {
      const d = loadDemo();
      d.settings = { ...d.settings, ...patch };
      const home = { lat: Number(d.settings.home_lat), lng: Number(d.settings.home_lng) };
      if (Number.isFinite(home.lat) && Number.isFinite(home.lng)) {
        for (const c of d.clients || []) {
          if (c.lat != null && c.lng != null) {
            c.round_trip_miles = roundTripMiles(home, { lat: c.lat, lng: c.lng });
          }
        }
      }
      saveDemo(d);
      return d.settings;
    },
    saveRates(rates) { const d = loadDemo(); d.rates = rates; saveDemo(d); },
    saveChemicals(chemicals) { const d = loadDemo(); d.chemicals = chemicals; saveDemo(d); },
    clients: () => loadDemo().clients,
    jobs: () => loadDemo().jobs,
    client(id) { return loadDemo().clients.find((c) => c.id === id); },
    job(id) { return loadDemo().jobs.find((j) => j.id === id); },
    upsertClient(input) {
      const d = loadDemo();
      let c = input.id ? d.clients.find((x) => x.id === input.id) : null;
      const geo = guessGeo(input.address);
      const home = { lat: d.settings.home_lat, lng: d.settings.home_lng };
      if (!c) {
        c = { id: uid(), service_id: input.service_id || newServiceId(d.settings.service_id_prefix, d.next_sid++), surfaces: [], created_at: new Date().toISOString(), sms_opt_in: true, notes: '' };
        d.clients.push(c);
      }
      Object.assign(c, {
        name: input.name, phone: normalizePhone(input.phone), email: input.email || '', address: input.address,
        normalized_address: normalizeAddress(input.address), notes: input.notes || '',
        ...geo, round_trip_miles: input.round_trip_miles ?? roundTripMiles(home, geo),
        mileage_source: input.mileage_source || 'approx', updated_at: new Date().toISOString(),
      });
      if (input.surfaces) c.surfaces = input.surfaces;
      saveDemo(d);
      return c;
    },
    nextServiceId() {
      const d = loadDemo();
      const id = newServiceId(d.settings.service_id_prefix, d.next_sid++);
      saveDemo(d);
      return id;
    },
    saveJob(job) {
      normalizePayoutOverride(job);
      const d = loadDemo();
      const i = d.jobs.findIndex((j) => j.id === job.id);
      job.updated_at = new Date().toISOString();
      if (i >= 0) d.jobs[i] = job; else d.jobs.unshift(job);
      saveDemo(d);
      return job;
    },
    logStatus(job_id, from_status, to_status, note) {
      const d = loadDemo();
      d.status_log.unshift({ id: uid(), job_id, from_status, to_status, note: note || '', changed_at: new Date().toISOString() });
      saveDemo(d);
    },
    statusLog(job_id) { return loadDemo().status_log.filter((r) => r.job_id === job_id); },
    history(q) {
      const n = normalizeAddress(q);
      const d = loadDemo();
      const clients = d.clients.filter((c) => !n || c.normalized_address.includes(n) || normalizeAddress(c.name).includes(n) || String(c.service_id).toLowerCase().includes(n));
      return clients.map((c) => ({
        client: c,
        jobs: d.jobs.filter((j) => j.client_id === c.id || normalizeAddress(j.req_address) === c.normalized_address),
      }));
    },
    chargeOnsite(job, kind, amountCents) {
      const d = loadDemo();
      const j = d.jobs.find((x) => x.id === job.id) || job;
      if (kind === 'refund') {
        j.deposit_status = 'refunded';
        j.amount_paid_cents = Math.max(0, (j.amount_paid_cents || 0) - (j.deposit_amount_cents || 0));
      } else {
        j.amount_paid_cents = (j.amount_paid_cents || 0) + amountCents;
        if (kind === 'deposit' || kind === 'noshow') j.deposit_status = 'paid';
        const total = Math.round(((j.adjusted_total ?? j.quoted_total) || 0) * 100);
        j.balance_due_cents = Math.max(0, total - j.amount_paid_cents);
        if (j.balance_due_cents === 0 && total > 0) { j.status = 'paid'; j.completed_at = j.completed_at || new Date().toISOString(); }
      }
      j.updated_at = new Date().toISOString();
      saveDemo(d);
      return { ok: true, demo: true, job: j, charged_cents: kind === 'refund' ? 0 : amountCents };
    },
    refundPayment(job, payload) {
      const d = loadDemo();
      const j = d.jobs.find((x) => x.id === job.id) || job;
      const amount = Math.max(0, Math.round(Number(payload.amount_cents) || 0));
      const paid = Math.max(j.amount_paid_cents || 0, j.deposit_status === 'paid' ? (j.deposit_amount_cents || 0) : 0);
      if (!(amount > 0) || amount > paid) return { ok: false, error: 'invalid_refund_amount' };
      j.amount_paid_cents = Math.max(0, (j.amount_paid_cents || 0) - amount);
      const total = Math.round(((j.adjusted_total ?? j.quoted_total) || 0) * 100);
      j.balance_due_cents = Math.max(0, total - j.amount_paid_cents);
      if (j.amount_paid_cents === 0) j.deposit_status = j.deposit_status === 'paid' ? 'refunded' : j.deposit_status;
      j.refund_reason = payload.reason || '';
      j.cash_refund = !!payload.cash_refund;
      j.updated_at = new Date().toISOString();
      saveDemo(d);
      return { ok: true, demo: true, job: j, refunded_cents: amount };
    },
    expenses() {
      return [...(loadDemo().expenses || [])].sort((a, b) => String(b.expense_at).localeCompare(String(a.expense_at)));
    },
    addExpense(input) {
      const d = loadDemo();
      d.expenses = d.expenses || [];
      const row = {
        id: uid(),
        category: input.category,
        amount_cents: Math.max(0, Math.round(Number(input.amount_cents) || 0)),
        card_used: String(input.card_used || ''),
        notes: String(input.notes || ''),
        expense_at: input.expense_at || new Date().toISOString(),
        created_at: new Date().toISOString(),
        created_by: null,
      };
      d.expenses.unshift(row);
      saveDemo(d);
      return row;
    },
    deleteExpense(id) {
      const d = loadDemo();
      d.expenses = (d.expenses || []).filter((e) => e.id !== id);
      saveDemo(d);
      return { ok: true };
    },
    adminAccounts() {
      const d = loadDemo();
      return d.admin_accounts || DEFAULT_ADMIN_ACCOUNTS.map((a) => ({ ...a }));
    },
    saveAdminAccount(input) {
      const d = loadDemo();
      d.admin_accounts = d.admin_accounts || DEFAULT_ADMIN_ACCOUNTS.map((a) => ({ ...a }));
      const cleanName = String(input.display_name || '').trim() || 'Team Member';
      const id = String(input.id || '').trim() || (cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tech') + '-' + uid().slice(0, 4);
      const idx = d.admin_accounts.findIndex((a) => a.id === id);
      const row = {
        id,
        display_name: cleanName,
        role: ['owner', 'admin', 'tech'].includes(input.role) ? input.role : 'tech',
        email: String(input.email || '').trim(),
        phone: String(input.phone || '').trim(),
        color: String(input.color || '#38bdf8').trim() || '#38bdf8',
        active: input.active !== false,
        ...routeFields(input),
        ...taxFields(input),
      };
      if (idx >= 0) d.admin_accounts[idx] = { ...d.admin_accounts[idx], ...row };
      else d.admin_accounts.push(row);
      saveDemo(d);
      return row;
    },
    toggleAdminAccount(id, active) {
      const d = loadDemo();
      const acct = (d.admin_accounts || []).find((a) => a.id === id);
      if (acct) { acct.active = !!active; saveDemo(d); }
      return acct;
    },
    async geocodeAddress(address) {
      const nom = await nominatimGeocode(address);
      if (nom) return nom;
      return { ...guessGeo(address), mileage_source: 'demo' };
    },
  };
  return api;
}

export function liveQuote(client, jobSurfaces, db) {
  const surfaces = (client?.surfaces || []).map((s) => {
    const sel = (jobSurfaces || []).find((x) => x.surface_type === s.surface_type) || {};
    return {
      ...s,
      sq_ft: sel.sq_ft != null && sel.sq_ft !== '' ? Number(sel.sq_ft) : s.sq_ft,
      pressure_wash: sel.pressure_wash != null ? !!sel.pressure_wash : !!s.pressure_wash,
      soft_wash: sel.soft_wash != null ? !!sel.soft_wash : !!s.soft_wash,
      grime_level: sel.grime_level || s.grime_level || s.default_grime,
      override_pressure: sel.override_pressure ?? s.override_pressure,
      override_soft: sel.override_soft ?? s.override_soft,
    };
  });
  return quoteLines(surfaces, db.rates, db.settings.minimum_charge);
}

export function jobHasOnsiteAdjust(job) {
  if (job?.adjusted_total != null && job.adjusted_total !== '') return true;
  return (job?.req_services || []).some((s) => s.sq_ft != null || s.override_pressure != null || s.override_soft != null || s.grime_level);
}

// Per-tech route fields (home address, pre-service stops, MPG override). Only keys present in input are copied,
// so toggling active/inactive keeps a tech's saved route.
function routeFields(input) {
  const out = {};
  if ('home_address' in input) out.home_address = String(input.home_address || '').trim() || null;
  if ('home_lat' in input) out.home_lat = input.home_lat == null || input.home_lat === '' ? null : Number(input.home_lat);
  if ('home_lng' in input) out.home_lng = input.home_lng == null || input.home_lng === '' ? null : Number(input.home_lng);
  if ('pre_service_stops' in input) out.pre_service_stops = Array.isArray(input.pre_service_stops) ? input.pre_service_stops : [];
  if ('truck_mpg' in input) out.truck_mpg = input.truck_mpg == null || input.truck_mpg === '' || !(Number(input.truck_mpg) > 0) ? null : Math.round(Number(input.truck_mpg) * 100) / 100;
  return out;
}

// 1099 tracker fields: only included when the caller sends them, so other saves never reset them.
const asBool = (v) => v === true || v === 'true' || v === 't' || v === 1 || v === '1';
function taxFields(input) {
  const out = {};
  if ('is_1099_contractor' in input) out.is_1099_contractor = asBool(input.is_1099_contractor);
  if ('w9_on_file' in input) out.w9_on_file = asBool(input.w9_on_file);
  if ('payout_split_pct' in input) {
    const n = Number(input.payout_split_pct);
    if (input.payout_split_pct !== '' && input.payout_split_pct != null && Number.isFinite(n) && n >= 0 && n <= 100) out.payout_split_pct = Math.round(n * 100) / 100;
  }
  return out;
}

function normalizePayoutOverride(job) {
  if (!job || !('contractor_payout_cents' in job)) return job;
  const v = job.contractor_payout_cents;
  job.contractor_payout_cents = v == null || v === '' || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Math.round(Number(v));
  return job;
}

export function jobCost(job, client, db) {
  const live = liveQuote(client, job.req_services, db);
  const q = jobHasOnsiteAdjust(job) ? live : (job.baseline_quote || live);
  const miles = client?.round_trip_miles || 0;
  const revenue = job.adjusted_total ?? q.total ?? job.quoted_total ?? 0;
  return costAnalysis({
    lines: q.lines || [], revenue, roundTripMiles: miles,
    settings: db.settings, chemicals: db.chemicals, usage: db.usage, pay_in_cash: !!job?.pay_in_cash,
  });
}

export async function createLiveApi(opts) {
  const LOCAL_ACCOUNTS_KEY = 'pw_live_admin_accounts_v1';
  const LOCAL_ASSIGN_KEY = 'pw_live_job_assignments_v1';
  const readLocal = (k, fb) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; } };
  const writeLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
  const cache = { settings: {}, rates: [], chemicals: [], usage: [], clients: [], jobs: [], status_log: [], expenses: [], admin_accounts: [] };
  async function getToken() {
    try {
      const { data } = await opts.sb.auth.getSession();
      if (data?.session?.access_token) return data.session.access_token;
    } catch { /* fall back to initial token */ }
    return opts.token;
  }
  async function rpc(name, args) {
    const { data, error } = await opts.sb.rpc(name, args || {});
    if (error) throw new Error(error.message || `RPC ${name} failed`);
    return data;
  }
  async function refresh() {
    const boot = await rpc('pw_admin_bootstrap');
    cache.settings = boot?.settings || {};
    cache.rates = boot?.rates || [];
    cache.chemicals = boot?.chemicals || [];
    cache.usage = boot?.usage || [];
    cache.clients = boot?.clients || [];
    const localAssign = readLocal(LOCAL_ASSIGN_KEY, {});
    cache.jobs = (boot?.jobs || []).map((j) => {
      if (j.assigned_admin_id != null || !localAssign[j.id]) return j;
      return { ...j, ...localAssign[j.id] };
    });
    cache.status_log = boot?.status_log || [];
    if (Array.isArray(boot?.admin_accounts) && boot.admin_accounts.length) {
      cache.admin_accounts = boot.admin_accounts;
    } else {
      cache.admin_accounts = readLocal(LOCAL_ACCOUNTS_KEY, DEFAULT_ADMIN_ACCOUNTS.map((a) => ({ ...a })));
    }
    const { data: expenseRows, error: expenseError } = await opts.sb.from('pw_expenses').select('*').order('expense_at', { ascending: false });
    if (expenseError) throw new Error(expenseError.message || 'Could not load expenses');
    cache.expenses = expenseRows || [];
    return cache;
  }
  await refresh();
  return {
    mode: 'live',
    refresh,
    data: () => cache,
    save: () => cache,
    reset: () => { throw new Error('Live admin cannot reset production data from this button.'); },
    settings: () => cache.settings,
    async saveSettings(patch) {
      cache.settings = await rpc('pw_admin_save_settings', { p: patch });
      return cache.settings;
    },
    async saveRates(rates) {
      cache.rates = await rpc('pw_admin_save_rates', { p: rates });
    },
    async saveChemicals(chemicals) {
      cache.chemicals = await rpc('pw_admin_save_chemicals', { p: chemicals });
    },
    clients: () => cache.clients,
    jobs: () => cache.jobs,
    client(id) { return cache.clients.find((c) => c.id === id); },
    job(id) { return cache.jobs.find((j) => j.id === id); },
    async upsertClient(input) {
      const saved = await rpc('pw_admin_upsert_client', { p: input });
      await refresh();
      return cache.clients.find((c) => c.id === saved.id) || saved;
    },
    async nextServiceId() {
      return rpc('pw_admin_next_service_id');
    },
    async saveJob(job) {
      normalizePayoutOverride(job);
      if (job?.id && ('assigned_admin_id' in job || 'assigned_admin_name' in job)) {
        const localAssign = readLocal(LOCAL_ASSIGN_KEY, {});
        localAssign[job.id] = { assigned_admin_id: job.assigned_admin_id || null, assigned_admin_name: job.assigned_admin_name || null };
        writeLocal(LOCAL_ASSIGN_KEY, localAssign);
      }
      const saved = await rpc('pw_admin_save_job', { p: job });
      await refresh();
      return cache.jobs.find((j) => j.id === saved.id) || saved;
    },
    async logStatus(job_id, from_status, to_status, note) {
      await rpc('pw_admin_log_status', { p_job_id: job_id, p_from: from_status, p_to: to_status, p_note: note || '' });
      await refresh();
    },
    statusLog(job_id) { return cache.status_log.filter((r) => r.job_id === job_id); },
    history(q) {
      const n = normalizeAddress(q);
      const clients = cache.clients.filter((c) => !n || normalizeAddress(`${c.normalized_address || c.address || ''} ${c.name || ''} ${c.service_id || ''}`).includes(n));
      return clients.map((c) => {
        const cAddr = c.normalized_address || normalizeAddress(c.address);
        return {
          client: c,
          jobs: cache.jobs.filter((j) => j.client_id === c.id || (cAddr && normalizeAddress(j.req_address) === cAddr)),
        };
      });
    },
    async chargeOnsite(job, kind, amountCents) {
      const token = await getToken();
      const r = await fetch(`${FUNCTIONS_BASE}/pw-charge-onsite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token}` },
        body: JSON.stringify({ job_id: job.id, kind, amount_cents: amountCents }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `On-site charge failed (${r.status})`);
      await refresh();
      return j;
    },
    async refundPayment(job, payload) {
      const token = await getToken();
      const r = await fetch(`${FUNCTIONS_BASE}/pw-charge-onsite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: 'refund_payment',
          job_id: job.id,
          amount_cents: payload.amount_cents,
          reason: payload.reason || '',
          cash_refund: !!payload.cash_refund,
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Refund failed (${r.status})`);
      await refresh();
      return j;
    },
    expenses() { return cache.expenses; },
    async addExpense(input) {
      const { data: auth } = await opts.sb.auth.getUser();
      const row = {
        category: input.category,
        amount_cents: Math.max(0, Math.round(Number(input.amount_cents) || 0)),
        card_used: String(input.card_used || ''),
        notes: String(input.notes || ''),
        expense_at: input.expense_at || new Date().toISOString(),
        created_by: auth?.user?.id || null,
      };
      const { data, error } = await opts.sb.from('pw_expenses').insert(row).select().single();
      if (error) throw new Error(error.message || 'Could not save expense');
      await refresh();
      return data;
    },
    async deleteExpense(id) {
      const { error } = await opts.sb.from('pw_expenses').delete().eq('id', id);
      if (error) throw new Error(error.message || 'Could not delete expense');
      await refresh();
      return { ok: true };
    },
    adminAccounts() { return cache.admin_accounts; },
    async saveAdminAccount(input) {
      const cleanName = String(input.display_name || '').trim() || 'Team Member';
      const payload = {
        id: String(input.id || '').trim() || undefined,
        display_name: cleanName,
        role: ['owner', 'admin', 'tech'].includes(input.role) ? input.role : 'tech',
        email: String(input.email || '').trim(),
        phone: String(input.phone || '').trim(),
        color: String(input.color || '#38bdf8').trim() || '#38bdf8',
        active: input.active !== false,
        ...routeFields(input),
        ...taxFields(input),
      };
      try {
        const saved = await rpc('pw_admin_save_account', { p: payload });
        await refresh();
        return saved;
      } catch {
        const id = payload.id || (cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tech') + '-' + uid().slice(0, 4);
        const row = { ...payload, id };
        const idx = cache.admin_accounts.findIndex((a) => a.id === id);
        if (idx >= 0) cache.admin_accounts[idx] = { ...cache.admin_accounts[idx], ...row };
        else cache.admin_accounts.push(row);
        writeLocal(LOCAL_ACCOUNTS_KEY, cache.admin_accounts);
        return row;
      }
    },
    async toggleAdminAccount(id, active) {
      const existing = cache.admin_accounts.find((a) => a.id === id);
      if (!existing) return null;
      return this.saveAdminAccount({ ...existing, active: !!active });
    },
    async geocodeAddress(address) {
      try {
        const res = await fn('pw-geo', { address }, await getToken());
        if (res?.lat != null && res?.lng != null) return res;
      } catch { /* fall back to direct Nominatim */ }
      const nom = await nominatimGeocode(address);
      if (nom) return nom;
      throw new Error('Could not geocode that address.');
    },
  };
}

export { regionOf, SUPABASE_URL };
