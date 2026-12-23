// Shared pressure-wash quote, cost, and margin math. Pure functions — no DOM, no network.
export const SURFACES = ['pad', 'home', 'roof'];
export const SERVICES = ['pressure_wash', 'soft_wash'];
export const GRIME = ['clean', 'mild', 'dirty'];
export const SURFACE_LABEL = { pad: 'Driveway & Porch Slabs', home: 'Home Exterior / Commercial', roof: 'Roof Soft Wash Cleaning' };
export const SERVICE_LABEL = { pressure_wash: 'Classic Wash / Pressure Wash', soft_wash: 'Soft Wash / Cleaning' };
export const PRE_ESTIMATE = {
  padLowPerSqft: 125 / 1500, // $125 at 1,500 sq ft
  padHighPerSqft: 250 / 1500, // $250 at 1,500 sq ft
  homeLowPerSqft: 150 / 1500, // $0.10/sq ft, $150 at 1,500 sq ft
  homeHighPerSqft: 250 / 1500, // $0.167/sq ft, $250 at 1,500 sq ft
  roofLowPerSqft: 250 / 1500, // $250 at 1,500 sq ft
  roofHighPerSqft: 350 / 1500, // $350 at 1,500 sq ft
  addonSoftWashLowPerSqft: 60 / 1500, // $0.04/sq ft, $60 at 1,500 sq ft
  addonSoftWashHighPerSqft: 80 / 1500, // $0.0533/sq ft, $80 at 1,500 sq ft
  padFloorLow: 125,
  padFloorHigh: 250,
  homeFloorLow: 150,
  homeFloorHigh: 250,
  roofFloorLow: 250,
  roofFloorHigh: 350,
  addonSoftWashFloorLow: 60,
  addonSoftWashFloorHigh: 80,
  addonSoftWashCap: 200,
  packageFloor: 500,
  anchorSqft: 1500,
};
export const WHOLE_HOME_DISCOUNT = 0.05;
export const WHOLE_HOME_MULTIPLIER = 1 - WHOLE_HOME_DISCOUNT;
export const WHOLE_HOME_DISCOUNT_LABEL = 'Whole-Home Package Discount (5% off)';
export const ADDON_SOFT_WASH_SURFACES = ['pad', 'home'];
export const ESTIMATE_SURFACE_LABEL = {
  pad: 'Driveway & Porch Slabs',
  home: 'Home Exterior',
  roof: 'Roof Soft Wash Cleaning',
};
export const GRIME_LABEL = { clean: 'Clean', mild: 'Mild', dirty: 'Dirty' };
export const STATUS_LABEL = {
  pending_review: 'Pending review',
  scheduled: 'Scheduled',
  paid: 'Paid',
  customer_contact: 'Customer Contact',
  services_declined: 'Services Declined',
  payment_not_collected: 'Payment Not Collected',
  cancelled: 'Cancelled',
};

export const DEFAULT_SETTINGS = {
  business_name: 'Water Works Wash and Cleaning Service',
  business_short_name: 'Water Works',
  home_base_address: 'Gulfport, MS',
  home_lat: 30.3674,
  home_lng: -89.0928,
  fuel_price_per_gal: 3.15,
  truck_mpg: 8,
  default_labor_rate_per_hr: 0,
  labor_enabled: false,
  minimum_charge: 75,
  service_id_prefix: 'PW',
  sms_enabled: false,
  sms_template_confirmation: 'Hi {name}, your {services} at {address} is confirmed for {date}. We will call ahead before we arrive. Reply STOP to opt out. – Water Works Wash and Cleaning Service',
  due_repeat_months: 12,
  owner_phone: '',
  owner_email: 'Waterworksgulfcoast@gmail.com',
  deposit_cents: 2500,
  cash_upfront_pct: 50,
};

// Starter rates ~20–30% below typical Mississippi Gulf Coast averages. Fully editable in Settings.
export const DEFAULT_RATES = [
  { surface_type: 'pad', service_type: 'pressure_wash', grime_level: 'clean', rate_per_sqft: 0.083, enabled: true },
  { surface_type: 'pad', service_type: 'pressure_wash', grime_level: 'mild', rate_per_sqft: 0.125, enabled: true },
  { surface_type: 'pad', service_type: 'pressure_wash', grime_level: 'dirty', rate_per_sqft: 0.167, enabled: true },
  { surface_type: 'pad', service_type: 'soft_wash', grime_level: 'clean', rate_per_sqft: 0.04, enabled: true },
  { surface_type: 'pad', service_type: 'soft_wash', grime_level: 'mild', rate_per_sqft: 0.047, enabled: true },
  { surface_type: 'pad', service_type: 'soft_wash', grime_level: 'dirty', rate_per_sqft: 0.053, enabled: true },
  { surface_type: 'home', service_type: 'pressure_wash', grime_level: 'clean', rate_per_sqft: 0.10, enabled: true },
  { surface_type: 'home', service_type: 'pressure_wash', grime_level: 'mild', rate_per_sqft: 0.133, enabled: true },
  { surface_type: 'home', service_type: 'pressure_wash', grime_level: 'dirty', rate_per_sqft: 0.167, enabled: true },
  { surface_type: 'home', service_type: 'soft_wash', grime_level: 'clean', rate_per_sqft: 0.04, enabled: true },
  { surface_type: 'home', service_type: 'soft_wash', grime_level: 'mild', rate_per_sqft: 0.047, enabled: true },
  { surface_type: 'home', service_type: 'soft_wash', grime_level: 'dirty', rate_per_sqft: 0.053, enabled: true },
  { surface_type: 'roof', service_type: 'pressure_wash', grime_level: 'clean', rate_per_sqft: 0.18, enabled: false },
  { surface_type: 'roof', service_type: 'pressure_wash', grime_level: 'mild', rate_per_sqft: 0.22, enabled: false },
  { surface_type: 'roof', service_type: 'pressure_wash', grime_level: 'dirty', rate_per_sqft: 0.28, enabled: false },
  { surface_type: 'roof', service_type: 'soft_wash', grime_level: 'clean', rate_per_sqft: 0.167, enabled: true },
  { surface_type: 'roof', service_type: 'soft_wash', grime_level: 'mild', rate_per_sqft: 0.20, enabled: true },
  { surface_type: 'roof', service_type: 'soft_wash', grime_level: 'dirty', rate_per_sqft: 0.233, enabled: true },
];

export const DEFAULT_CHEMICALS = [
  { id: 'sh', name: 'Sodium hypochlorite (SH)', unit: 'gal', cost_per_unit: 4.5, active: true },
  { id: 'surf', name: 'Surfactant', unit: 'oz', cost_per_unit: 0.18, active: true },
  { id: 'deg', name: 'Degreaser', unit: 'oz', cost_per_unit: 0.22, active: true },
];

export const DEFAULT_USAGE = [
  { chemical_id: 'sh', surface_type: 'pad', service_type: 'pressure_wash', grime_level: 'clean', units_per_1000_sqft: 0 },
  { chemical_id: 'sh', surface_type: 'pad', service_type: 'pressure_wash', grime_level: 'mild', units_per_1000_sqft: 0 },
  { chemical_id: 'sh', surface_type: 'pad', service_type: 'pressure_wash', grime_level: 'dirty', units_per_1000_sqft: 0 },
  { chemical_id: 'deg', surface_type: 'pad', service_type: 'pressure_wash', grime_level: 'clean', units_per_1000_sqft: 0 },
  { chemical_id: 'deg', surface_type: 'pad', service_type: 'pressure_wash', grime_level: 'mild', units_per_1000_sqft: 0 },
  { chemical_id: 'deg', surface_type: 'pad', service_type: 'pressure_wash', grime_level: 'dirty', units_per_1000_sqft: 0 },
  { chemical_id: 'sh', surface_type: 'pad', service_type: 'soft_wash', grime_level: 'clean', units_per_1000_sqft: 0.3 },
  { chemical_id: 'sh', surface_type: 'pad', service_type: 'soft_wash', grime_level: 'mild', units_per_1000_sqft: 0.45 },
  { chemical_id: 'sh', surface_type: 'pad', service_type: 'soft_wash', grime_level: 'dirty', units_per_1000_sqft: 0.6 },
  { chemical_id: 'surf', surface_type: 'pad', service_type: 'soft_wash', grime_level: 'clean', units_per_1000_sqft: 4 },
  { chemical_id: 'surf', surface_type: 'pad', service_type: 'soft_wash', grime_level: 'mild', units_per_1000_sqft: 6 },
  { chemical_id: 'surf', surface_type: 'pad', service_type: 'soft_wash', grime_level: 'dirty', units_per_1000_sqft: 8 },
  { chemical_id: 'sh', surface_type: 'home', service_type: 'pressure_wash', grime_level: 'clean', units_per_1000_sqft: 0 },
  { chemical_id: 'sh', surface_type: 'home', service_type: 'pressure_wash', grime_level: 'mild', units_per_1000_sqft: 0 },
  { chemical_id: 'sh', surface_type: 'home', service_type: 'pressure_wash', grime_level: 'dirty', units_per_1000_sqft: 0 },
  { chemical_id: 'surf', surface_type: 'home', service_type: 'pressure_wash', grime_level: 'clean', units_per_1000_sqft: 0 },
  { chemical_id: 'surf', surface_type: 'home', service_type: 'pressure_wash', grime_level: 'mild', units_per_1000_sqft: 0 },
  { chemical_id: 'surf', surface_type: 'home', service_type: 'pressure_wash', grime_level: 'dirty', units_per_1000_sqft: 0 },
  { chemical_id: 'sh', surface_type: 'home', service_type: 'soft_wash', grime_level: 'clean', units_per_1000_sqft: 0.4 },
  { chemical_id: 'sh', surface_type: 'home', service_type: 'soft_wash', grime_level: 'mild', units_per_1000_sqft: 0.6 },
  { chemical_id: 'sh', surface_type: 'home', service_type: 'soft_wash', grime_level: 'dirty', units_per_1000_sqft: 0.85 },
  { chemical_id: 'surf', surface_type: 'home', service_type: 'soft_wash', grime_level: 'clean', units_per_1000_sqft: 5 },
  { chemical_id: 'surf', surface_type: 'home', service_type: 'soft_wash', grime_level: 'mild', units_per_1000_sqft: 7 },
  { chemical_id: 'surf', surface_type: 'home', service_type: 'soft_wash', grime_level: 'dirty', units_per_1000_sqft: 10 },
  { chemical_id: 'sh', surface_type: 'roof', service_type: 'soft_wash', grime_level: 'clean', units_per_1000_sqft: 0.6 },
  { chemical_id: 'sh', surface_type: 'roof', service_type: 'soft_wash', grime_level: 'mild', units_per_1000_sqft: 0.9 },
  { chemical_id: 'sh', surface_type: 'roof', service_type: 'soft_wash', grime_level: 'dirty', units_per_1000_sqft: 1.2 },
  { chemical_id: 'surf', surface_type: 'roof', service_type: 'soft_wash', grime_level: 'clean', units_per_1000_sqft: 6 },
  { chemical_id: 'surf', surface_type: 'roof', service_type: 'soft_wash', grime_level: 'mild', units_per_1000_sqft: 8 },
  { chemical_id: 'surf', surface_type: 'roof', service_type: 'soft_wash', grime_level: 'dirty', units_per_1000_sqft: 12 },
];

export const money = (n) => (Math.round((Number(n) || 0) * 100) / 100);
export const moneyFmt = (n) => money(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const num = (n, d = 0) => {
  const x = Number(n);
  return Number.isFinite(x) ? x : d;
};

export function rateKey(surface, service, grime) {
  return `${surface}|${service}|${grime}`;
}

export function rateMap(rates) {
  const m = new Map();
  for (const r of rates || []) m.set(rateKey(r.surface_type, r.service_type, r.grime_level), r);
  return m;
}

export function lookupRate(rates, surface, service, grime) {
  const row = (rates instanceof Map ? rates : rateMap(rates)).get(rateKey(surface, service, grime));
  if (!row || row.enabled === false) return null;
  return num(row.rate_per_sqft, 0);
}

export function linePrice(sqft, rate, override) {
  if (override != null && override !== '' && Number.isFinite(Number(override))) return money(override);
  return money(num(sqft) * num(rate));
}

export function pricePerSqft(price, sqft) {
  const s = num(sqft);
  if (!(s > 0)) return 0;
  return money(num(price) / s);
}

export function moneyRange(low, high) {
  return `$${Math.round(low)} – $${Math.round(high)}`;
}

function rangedEstimate(sqft, lowPer, highPer, floorLow, floorHigh, cap) {
  const sq = Math.max(0, num(sqft));
  let low = Math.max(floorLow, Math.round(sq * lowPer));
  let high = Math.max(floorHigh, Math.round(sq * highPer));
  if (cap != null) {
    low = Math.min(cap, low);
    high = Math.min(cap, high);
  }
  return { low, high: Math.max(low, high) };
}

export function preEstimateService(sqft, surface = 'pad') {
  if (surface === 'roof') {
    return rangedEstimate(sqft, PRE_ESTIMATE.roofLowPerSqft, PRE_ESTIMATE.roofHighPerSqft, PRE_ESTIMATE.roofFloorLow, PRE_ESTIMATE.roofFloorHigh);
  }
  if (surface === 'home') {
    return rangedEstimate(sqft, PRE_ESTIMATE.homeLowPerSqft, PRE_ESTIMATE.homeHighPerSqft, PRE_ESTIMATE.homeFloorLow, PRE_ESTIMATE.homeFloorHigh);
  }
  return rangedEstimate(sqft, PRE_ESTIMATE.padLowPerSqft, PRE_ESTIMATE.padHighPerSqft, PRE_ESTIMATE.padFloorLow, PRE_ESTIMATE.padFloorHigh);
}

export function preEstimateAddonSoftWash(sqft) {
  return rangedEstimate(
    sqft,
    PRE_ESTIMATE.addonSoftWashLowPerSqft,
    PRE_ESTIMATE.addonSoftWashHighPerSqft,
    PRE_ESTIMATE.addonSoftWashFloorLow,
    PRE_ESTIMATE.addonSoftWashFloorHigh,
    PRE_ESTIMATE.addonSoftWashCap,
  );
}

export function hasClassicWash(services) {
  return (services || []).some((s) => s.pressure_wash && s.surface_type !== 'roof');
}

export function hasWholeHomeCore(services) {
  const list = services || [];
  const pad = list.find((s) => s.surface_type === 'pad');
  const home = list.find((s) => s.surface_type === 'home');
  const roof = list.find((s) => s.surface_type === 'roof');
  return !!(pad?.pressure_wash && home?.pressure_wash && roof?.soft_wash);
}

export function wholeHomeApplies(services, wholeHome = false) {
  return !!wholeHome || hasWholeHomeCore(services);
}

export function softWashIsAddon(surface, services, wholeHome = false) {
  if (!ADDON_SOFT_WASH_SURFACES.includes(surface)) return false;
  return wholeHomeApplies(services, wholeHome) || hasClassicWash(services);
}

export function previewServiceRange(sqft, surface, service, services, wholeHome = false) {
  if (service === 'soft_wash' && softWashIsAddon(surface, services, wholeHome)) {
    return preEstimateAddonSoftWash(sqft);
  }
  return preEstimateService(sqft, surface);
}

function estimateLineLabel(surface, service, addon) {
  if (surface === 'roof') return ESTIMATE_SURFACE_LABEL.roof;
  const surfaceLabel = ESTIMATE_SURFACE_LABEL[surface] || SURFACE_LABEL[surface] || surface;
  const serviceLabel = service === 'pressure_wash' ? SERVICE_LABEL.pressure_wash : SERVICE_LABEL.soft_wash;
  return `${surfaceLabel}: ${serviceLabel}${addon ? ' (Add-On)' : ''}`;
}

function pushServiceLine(lines, sq, surface, service, services, wholeHome) {
  const addon = service === 'soft_wash' && softWashIsAddon(surface, services, wholeHome);
  const range = addon ? preEstimateAddonSoftWash(sq) : preEstimateService(sq, surface);
  lines.push({
    key: `${surface}-${service === 'pressure_wash' ? 'wash' : 'clean'}`,
    surface_type: surface,
    service_type: service,
    label: estimateLineLabel(surface, service, addon),
    addon,
    ...range,
  });
}

function sumLines(lines) {
  return (lines || []).reduce((acc, line) => ({
    low: money(acc.low + line.low),
    high: money(acc.high + line.high),
  }), { low: 0, high: 0 });
}

export function preEstimatePackage(sqft) {
  return buildPreEstimate(sqft, [
    { surface_type: 'pad', pressure_wash: true, soft_wash: false },
    { surface_type: 'home', pressure_wash: true, soft_wash: false },
    { surface_type: 'roof', pressure_wash: false, soft_wash: true },
  ], true).combined;
}

export function buildPreEstimate(sqft, services, wholeHome = false) {
  const sq = Math.max(0, num(sqft));
  const packageOn = wholeHomeApplies(services, wholeHome);
  const lines = [];
  if (packageOn) {
    pushServiceLine(lines, sq, 'pad', 'pressure_wash', services, true);
    pushServiceLine(lines, sq, 'home', 'pressure_wash', services, true);
    pushServiceLine(lines, sq, 'roof', 'soft_wash', services, true);
    for (const s of services || []) {
      if (s.soft_wash && ADDON_SOFT_WASH_SURFACES.includes(s.surface_type)) {
        pushServiceLine(lines, sq, s.surface_type, 'soft_wash', services, true);
      }
    }
  } else {
    for (const s of services || []) {
      if (s.pressure_wash && s.surface_type !== 'roof') {
        pushServiceLine(lines, sq, s.surface_type, 'pressure_wash', services, false);
      }
      if (s.soft_wash) {
        pushServiceLine(lines, sq, s.surface_type, 'soft_wash', services, false);
      }
    }
  }
  const subtotal = sumLines(lines);
  const discount = packageOn
    ? { low: money(subtotal.low * WHOLE_HOME_DISCOUNT), high: money(subtotal.high * WHOLE_HOME_DISCOUNT) }
    : { low: 0, high: 0 };
  const combined = packageOn
    ? { low: money(subtotal.low * WHOLE_HOME_MULTIPLIER), high: money(subtotal.high * WHOLE_HOME_MULTIPLIER) }
    : subtotal;
  return {
    sqft: sq,
    lines,
    subtotal,
    discount,
    discountApplied: packageOn,
    discountLabel: packageOn ? WHOLE_HOME_DISCOUNT_LABEL : '',
    combined,
    wholeHome: packageOn,
  };
}

export function applyMinimum(total, minimum) {
  const t = money(total);
  const m = money(minimum);
  if (t > 0 && t < m) return { total: m, minimum_applied: true, raw: t };
  return { total: t, minimum_applied: false, raw: t };
}

export function quoteLines(surfaces, rates, minimum) {
  const lines = [];
  for (const s of surfaces || []) {
    const sq = num(s.sq_ft);
    const grime = GRIME.includes(s.grime_level) ? s.grime_level : (s.default_grime || 'mild');
    for (const service of SERVICES) {
      const on = service === 'pressure_wash' ? !!s.pressure_wash : !!s.soft_wash;
      if (!on) continue;
      const rate = lookupRate(rates, s.surface_type, service, grime);
      if (rate == null) continue;
      const override = service === 'pressure_wash' ? s.override_pressure : s.override_soft;
      const locked = service === 'pressure_wash' ? s.locked_pressure_wash_price : s.locked_soft_wash_price;
      const useLocked = s.use_locked && locked != null && locked !== '';
      const price = useLocked ? money(locked) : linePrice(sq, rate, override);
      lines.push({
        surface_type: s.surface_type,
        service_type: service,
        sq_ft: sq,
        grime_level: grime,
        rate_per_sqft: useLocked ? pricePerSqft(price, sq) : rate,
        line_total: price,
        price_per_sqft: pricePerSqft(price, sq),
        source: useLocked ? 'locked' : (override != null && override !== '' ? 'onsite_adjust' : 'quoted'),
      });
    }
  }
  const raw = money(lines.reduce((a, l) => a + l.line_total, 0));
  const packageOn = hasWholeHomeCore(surfaces);
  const discount = packageOn ? money(raw * WHOLE_HOME_DISCOUNT) : 0;
  const afterDiscount = packageOn ? money(raw * WHOLE_HOME_MULTIPLIER) : raw;
  const min = applyMinimum(afterDiscount, minimum);
  return {
    lines,
    raw_total: raw,
    subtotal: raw,
    discount,
    discountApplied: packageOn,
    discountLabel: packageOn ? WHOLE_HOME_DISCOUNT_LABEL : '',
    total: min.total,
    minimum_applied: min.minimum_applied,
  };
}

export function fuelCost(roundTripMiles, mpg, pricePerGal) {
  const miles = Math.max(0, num(roundTripMiles));
  const m = num(mpg);
  const gallons = m > 0 ? miles / m : 0;
  return { gallons: money(gallons), cost: money(gallons * num(pricePerGal)) };
}

export function chemicalProjection(lines, chemicals, usage) {
  const chemById = new Map((chemicals || []).filter((c) => c.active !== false).map((c) => [c.id, c]));
  const breakdown = [];
  let total = 0;
  for (const line of lines || []) {
    for (const u of usage || []) {
      if (u.chemical_id && u.surface_type === line.surface_type && u.service_type === line.service_type && u.grime_level === line.grime_level) {
        if (line.service_type === 'pressure_wash' || !(num(u.units_per_1000_sqft) > 0)) continue;
        const chem = chemById.get(u.chemical_id);
        if (!chem) continue;
        const units = money((num(line.sq_ft) / 1000) * num(u.units_per_1000_sqft));
        const cost = money(units * num(chem.cost_per_unit));
        breakdown.push({ chemical_id: chem.id, name: chem.name, unit: chem.unit, units, cost, surface_type: line.surface_type, service_type: line.service_type });
        total += cost;
      }
    }
  }
  return { breakdown, cost: money(total) };
}

export function laborCost(minutes, ratePerHr, enabled) {
  if (!enabled) return 0;
  return money((num(minutes) / 60) * num(ratePerHr));
}

export function stripeProcessingFee(revenue, payInCash = false) {
  const rev = money(revenue);
  if (payInCash || !(rev > 0)) return 0;
  return money(rev * 0.029 + 0.3);
}

export function isConfirmedReturning(result) {
  return result?.returning === true;
}

export function requiresFirstVisitDeposit(returningConfirmed) {
  return returningConfirmed !== true;
}

export function bookingRequiresOnlineCard({ returningConfirmed, payInCash } = {}) {
  if (returningConfirmed === true && payInCash) return false;
  return true;
}

export function showRepeatAccountPanel(mode) {
  return mode === 'repeat';
}

export function costAnalysis({ lines, revenue, roundTripMiles, settings, chemicals, usage, laborMinutes, payInCash, pay_in_cash }) {
  const fuel = fuelCost(roundTripMiles, settings.truck_mpg, settings.fuel_price_per_gal);
  const chem = chemicalProjection(lines, chemicals, usage);
  const labor = laborCost(laborMinutes, settings.default_labor_rate_per_hr, settings.labor_enabled);
  const rev = money(revenue);
  const stripeFee = stripeProcessingFee(rev, payInCash ?? pay_in_cash ?? false);
  const totalCost = money(fuel.cost + chem.cost + labor + stripeFee);
  const profit = money(rev - totalCost);
  const margin = rev > 0 ? money((profit / rev) * 100) : 0;
  const travelShare = rev > 0 ? fuel.cost / rev : 0;
  const chemShare = rev > 0 ? chem.cost / rev : 0;
  const expenseShare = rev > 0 ? totalCost / rev : 0;
  const flags = [];
  if (rev > 0 && expenseShare >= 0.28) flags.push('Travel and chemical costs are eating into margin. Consider charging above the base rate.');
  else if (rev > 0 && travelShare >= 0.12) flags.push('Round-trip fuel is a large share of this quote. Consider a travel add-on.');
  if (rev > 0 && margin < 40) flags.push('Projected margin is under 40%. Review sq ft, grime, and mileage before locking.');
  if (profit < 0) flags.push('Projected cost is higher than the quote. Raise the price before accepting.');
  return {
    round_trip_miles: money(roundTripMiles),
    fuel_gallons: fuel.gallons,
    projected_fuel_cost: fuel.cost,
    projected_chem_breakdown: chem.breakdown,
    projected_chem_cost: chem.cost,
    projected_labor_cost: labor,
    projected_stripe_fee: stripeFee,
    projected_total_cost: totalCost,
    projected_revenue: rev,
    projected_profit: profit,
    projected_margin_pct: margin,
    travel_share: money(travelShare * 100),
    chem_share: money(chemShare * 100),
    flags,
    tone: profit < 0 || margin < 25 ? 'bad' : (margin < 40 || flags.length ? 'warn' : 'good'),
  };
}

export function actualsVariance(projected, actual) {
  const pc = money(projected?.projected_total_cost);
  const ac = money(actual?.actual_total_cost);
  const pp = money(projected?.projected_profit);
  const ap = money(actual?.actual_profit);
  const pm = money(projected?.projected_margin_pct);
  const am = money(actual?.actual_margin_pct);
  return {
    variance_cost: money(ac - pc),
    variance_profit: money(ap - pp),
    variance_margin_pct: money(am - pm),
  };
}

export function paymentPlan(total, paidCents, depositCents, applyDeposit) {
  const t = money(total);
  const paid = money((num(paidCents) + (applyDeposit ? num(depositCents) : 0)) / 100);
  const half = money(t * 0.5);
  return {
    total: t,
    half,
    paid,
    balance: money(Math.max(0, t - paid)),
    min_upfront: half,
  };
}

export function haversineMiles(aLat, aLng, bLat, bLng) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return money(2 * R * Math.asin(Math.min(1, Math.sqrt(s))));
}

export function roundTripMiles(home, job) {
  if (!home || !job || home.lat == null || job.lat == null) return 0;
  return money(haversineMiles(home.lat, home.lng, job.lat, job.lng) * 2 * 1.25);
}

export function normalizeAddress(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function normalizePhone(s) {
  const d = String(s || '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('1')) return `+${d}`;
  if (d.length === 10) return `+1${d}`;
  return d ? `+${d}` : '';
}

export function last4(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  return d.slice(-4);
}

export function newServiceId(prefix, n) {
  const p = String(prefix || 'PW').replace(/[^A-Za-z0-9]/g, '') || 'PW';
  return `${p}-${String(n).padStart(4, '0')}`;
}

export function canRefundDeposit(job) {
  if (!job || job.deposit_status !== 'paid') return { ok: false, reason: 'No paid deposit to refund.' };
  return { ok: true };
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ct = (t) => (t ? new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(t)) + ' CT' : '—');
export const ctDate = (t) => {
  if (!t) return '—';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(t)) ? new Date(`${t}T12:00:00-06:00`) : new Date(t);
  return new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric' }).format(d);
};
export const todayCT = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export function jobServiceDate(job) {
  return job?.scheduled_date || job?.preferred_date || '';
}

export function hoursUntilService(job, now = new Date()) {
  const when = jobServiceDate(job);
  if (!when) return null;
  const time = String(job?.scheduled_time || '08:00').slice(0, 5);
  const appt = new Date(`${when}T${time}:00`);
  if (Number.isNaN(appt.getTime())) return null;
  return (appt.getTime() - now.getTime()) / 36e5;
}

export function canEditUpcomingJob(job, now = new Date()) {
  const hours = hoursUntilService(job, now);
  if (hours == null) return { ok: true, hours: null };
  if (hours >= 72) return { ok: true, hours };
  return {
    ok: false,
    hours,
    reason: 'Within 3 days of your visit — call or text 228-383-7645 for changes',
  };
}

export function groupJobsByDate(jobs) {
  const groups = {};
  for (const job of jobs || []) {
    const date = jobServiceDate(job);
    if (!date) continue;
    (groups[date] ||= []).push(job);
  }
  return groups;
}

export function splitAccountJobs(jobs, today = todayCT()) {
  const future = [];
  const past = [];
  for (const job of jobs || []) {
    const date = jobServiceDate(job);
    const done = ['paid', 'cancelled', 'services_declined'].includes(job.status);
    if (!done && date && date >= today) future.push(job);
    else past.push(job);
  }
  future.sort((a, b) => String(jobServiceDate(a)).localeCompare(String(jobServiceDate(b))));
  past.sort((a, b) => String(jobServiceDate(b)).localeCompare(String(jobServiceDate(a))));
  return { future, past, futureByDate: groupJobsByDate(future), pastByDate: groupJobsByDate(past) };
}

export function canScheduleFromAccount(profile) {
  return !!(profile?.has_completed_service && profile?.name && profile?.phone && profile?.address);
}

export function formatAccountDate(date) {
  if (!date) return '—';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(date)) ? new Date(`${date}T12:00:00-06:00`) : new Date(date);
  return new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'long', day: 'numeric', year: 'numeric' }).format(d);
}

export function jobTotalDollars(job) {
  return money(job?.adjusted_total ?? job?.quoted_total ?? job?.total ?? 0);
}

export function jobPaidCents(job) {
  return Math.max(0, Math.round(Number(job?.amount_paid_cents) || 0));
}

export function jobBalanceDueCents(job) {
  if (job?.balance_due_cents != null && job.balance_due_cents !== '') {
    const stored = Math.round(Number(job.balance_due_cents) || 0);
    if (stored > 0) return stored;
  }
  const totalCents = Math.round(jobTotalDollars(job) * 100);
  return Math.max(0, totalCents - jobPaidCents(job));
}

export function jobHasPaidAmount(job) {
  return jobPaidCents(job) > 0 || job?.deposit_status === 'paid';
}

export function nextFridayDate(from = new Date()) {
  const d = new Date(from);
  const day = d.getDay();
  const add = (5 - day + 7) % 7;
  d.setDate(d.getDate() + add);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

export function isCompletedUnpaidJob(job) {
  if (!job || ['cancelled', 'services_declined'].includes(job.status)) return false;
  const completed = job.status === 'paid' || job.status === 'payment_not_collected' || !!job.completed_at;
  return completed && jobBalanceDueCents(job) > 0;
}

export const EXPENSE_CATEGORIES = ['gas', 'repairs', 'tools', 'chemicals', 'other'];
export const EXPENSE_CATEGORY_LABEL = {
  gas: 'Gas',
  repairs: 'Repairs',
  tools: 'Tools',
  chemicals: 'Chemicals',
  other: 'Other',
};
export const IRS_MILEAGE_RATE = 0.70;
export const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function chicagoYear(value) {
  if (!value) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(`${value}T12:00:00-06:00`) : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric' }).format(d));
}

export function chicagoMonth(value) {
  if (!value) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(`${value}T12:00:00-06:00`) : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'numeric' }).format(d));
}

export function jobYearDate(job) {
  return job?.paid_at || job?.scheduled_date || job?.preferred_date || job?.completed_at || job?.created_at || '';
}

export function jobCollectedDollars(job) {
  const paid = jobPaidCents(job) / 100;
  if (paid > 0) return money(paid);
  if (job?.deposit_status === 'paid') return money((Number(job.deposit_amount_cents) || 0) / 100);
  return 0;
}

export function dollarsToCents(dollars) {
  const n = Number(dollars);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function yearExpenseRollup({ jobs, expenses, year } = {}) {
  const y = Number(year);
  const paidJobs = (jobs || []).filter((j) => chicagoYear(jobYearDate(j)) === y && jobCollectedDollars(j) > 0);
  const grossRevenue = money(paidJobs.reduce((sum, j) => sum + jobCollectedDollars(j), 0));
  const stripeFees = money(paidJobs.reduce((sum, j) => sum + stripeProcessingFee(jobCollectedDollars(j), !!j.pay_in_cash), 0));
  const yearExpenses = (expenses || []).filter((e) => chicagoYear(e.expense_at) === y);
  const byCategory = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c, 0]));
  const monthly = Object.fromEntries(MONTH_LABELS.map((_, i) => [i + 1, 0]));
  for (const e of yearExpenses) {
    const amt = money((Number(e.amount_cents) || 0) / 100);
    const cat = EXPENSE_CATEGORIES.includes(e.category) ? e.category : 'other';
    byCategory[cat] = money(byCategory[cat] + amt);
    const month = chicagoMonth(e.expense_at);
    if (month) monthly[month] = money(monthly[month] + amt);
  }
  const totalExpenses = money(EXPENSE_CATEGORIES.reduce((sum, c) => sum + byCategory[c], 0));
  const netProfit = money(grossRevenue - stripeFees - totalExpenses);
  const marginPct = grossRevenue > 0 ? money((netProfit / grossRevenue) * 100) : 0;
  return {
    year: y,
    grossRevenue,
    stripeFees,
    byCategory,
    totalExpenses,
    netProfit,
    marginPct,
    monthly,
    expenseCount: yearExpenses.length,
    paidJobCount: paidJobs.length,
  };
}

export function jobCountsForMileage(job) {
  if (!job || ['cancelled', 'services_declined', 'pending_review'].includes(job.status)) return false;
  return job.status === 'scheduled' || job.status === 'paid' || job.status === 'payment_not_collected' || !!job.completed_at;
}

export function jobOdometerMiles(job) {
  const candidates = [job?.actual_round_trip_miles, job?.actuals?.actual_miles, job?.actual_miles];
  for (const value of candidates) {
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) return money(n);
  }
  return null;
}

export function jobTripPoint(job, client) {
  const lat = client?.lat ?? job?.lat ?? job?.property_intel?.lat;
  const lng = client?.lng ?? job?.lng ?? job?.property_intel?.lng;
  if (lat == null || lng == null) return null;
  return { lat: Number(lat), lng: Number(lng) };
}

export function jobTripMiles(job, client, settings = DEFAULT_SETTINGS) {
  const odometer = jobOdometerMiles(job);
  if (odometer != null) return { miles: odometer, source: 'odometer' };
  const home = {
    lat: num(settings?.home_lat, DEFAULT_SETTINGS.home_lat),
    lng: num(settings?.home_lng, DEFAULT_SETTINGS.home_lng),
  };
  const point = jobTripPoint(job, client);
  if (point) return { miles: roundTripMiles(home, point), source: 'estimated' };
  const stored = job?.round_trip_miles ?? client?.round_trip_miles;
  if (stored != null && stored !== '') return { miles: money(stored), source: 'saved' };
  return { miles: 0, source: 'missing' };
}

export function yearMileageRollup({ jobs, clients, settings, year } = {}) {
  const y = Number(year);
  const mpg = num(settings?.truck_mpg, DEFAULT_SETTINGS.truck_mpg) || 8;
  const clientById = new Map((clients || []).map((c) => [c.id, c]));
  const trips = (jobs || [])
    .filter((j) => jobCountsForMileage(j) && chicagoYear(j.scheduled_date || j.preferred_date || j.completed_at) === y)
    .map((job) => {
      const client = job.client_id ? clientById.get(job.client_id) : null;
      const trip = jobTripMiles(job, client, settings);
      const fuel = fuelCost(trip.miles, mpg, settings?.fuel_price_per_gal ?? DEFAULT_SETTINGS.fuel_price_per_gal);
      return {
        job,
        client,
        date: job.scheduled_date || job.preferred_date || String(job.completed_at || '').slice(0, 10),
        customer: job.req_name || client?.name || 'Customer',
        address: job.req_address || client?.address || '',
        miles: trip.miles,
        source: trip.source,
        gallons: fuel.gallons,
        fuelCost: fuel.cost,
      };
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const totalMiles = money(trips.reduce((sum, t) => sum + t.miles, 0));
  const gallons = money(mpg > 0 ? totalMiles / mpg : 0);
  const irsDeduction = money(totalMiles * IRS_MILEAGE_RATE);
  return { year: y, trips, totalMiles, gallons, mpg, irsRate: IRS_MILEAGE_RATE, irsDeduction, tripCount: trips.length };
}

export function csvEscape(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

export function expensesYearCsv(expenses, year) {
  const rows = [['Date & Time (CT)', 'Category', 'Amount', 'Card Used', 'Notes']];
  const list = (expenses || [])
    .filter((e) => chicagoYear(e.expense_at) === Number(year))
    .sort((a, b) => String(b.expense_at).localeCompare(String(a.expense_at)));
  for (const e of list) {
    rows.push([
      ct(e.expense_at),
      EXPENSE_CATEGORY_LABEL[e.category] || e.category,
      money((Number(e.amount_cents) || 0) / 100).toFixed(2),
      e.card_used || '',
      e.notes || '',
    ]);
  }
  return rows.map((r) => r.map(csvEscape).join(',')).join('\n');
}

export function mileageYearCsv(trips, homeAddress) {
  const home = homeAddress || DEFAULT_SETTINGS.home_base_address;
  const rows = [['Date', 'Start Address', 'Job Address', 'Return Address', 'Round-Trip Miles', 'Customer', 'Purpose']];
  for (const t of trips || []) {
    rows.push([
      t.date || '',
      home,
      t.address || '',
      home,
      money(t.miles).toFixed(1),
      t.customer || '',
      'Water Works job travel',
    ]);
  }
  return rows.map((r) => r.map(csvEscape).join(',')).join('\n');
}

export const DEFAULT_ADMIN_ACCOUNTS = [
  { id: 'gary', display_name: 'Gary', role: 'owner', email: 'Waterworksgulfcoast@gmail.com', phone: '228-383-7645', color: '#fde047', active: true, is_1099_contractor: false, payout_split_pct: 100, w9_on_file: false },
  { id: 'kevin', display_name: 'Kevin', role: 'tech', email: '', phone: '', color: '#38bdf8', active: true, is_1099_contractor: true, payout_split_pct: 70, w9_on_file: false }, // [BOT-DECIDED] Kevin 70% default split
];

export function isCustomerReturning(job, allJobs) {
  if (!job) return false;
  const phone = normalizePhone(job.req_phone);
  const addr = normalizeAddress(job.req_address);
  return (allJobs || []).some((other) => {
    if (!other || other.id === job.id) return false;
    const completed = other.status === 'paid' || !!other.completed_at;
    if (!completed) return false;
    if (job.client_id && other.client_id && job.client_id === other.client_id) return true;
    if (job.service_id && other.service_id && job.service_id === other.service_id) return true;
    if (phone && normalizePhone(other.req_phone) === phone) return true;
    if (addr && normalizeAddress(other.req_address) === addr) return true;
    return false;
  });
}

function rollupBucket(id, name, role, color, active) {
  return {
    id,
    display_name: name,
    role,
    color,
    active,
    quotesCount: 0,
    scheduledCount: 0,
    completedCount: 0,
    todayCount: 0,
    pendingDepositsCount: 0,
    unpaidBalance: 0,
    grossRevenue: 0,
    fuelCost: 0,
    chemCost: 0,
    stripeFees: 0,
    totalCosts: 0,
    netProfit: 0,
    marginPct: 0,
  };
}

export function overviewRollup({ jobs, clients, accounts, settings, chemicals, usage, rates, today = todayCT() } = {}) {
  const s = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const r = rates && rates.length ? rates : DEFAULT_RATES;
  const ch = chemicals && chemicals.length ? chemicals : DEFAULT_CHEMICALS;
  const us = usage && usage.length ? usage : DEFAULT_USAGE;
  const clientById = new Map((clients || []).map((c) => [c.id, c]));
  const acctList = (accounts && accounts.length ? accounts : DEFAULT_ADMIN_ACCOUNTS);
  const buckets = new Map();
  for (const a of acctList) {
    buckets.set(a.id, rollupBucket(a.id, a.display_name, a.role || 'tech', a.color || '#38bdf8', a.active !== false));
  }
  const unassigned = rollupBucket('unassigned', 'Unassigned', 'queue', '#94a3b8', true);
  const combined = rollupBucket('all', 'Company Combined', 'company', '#fde047', true);

  const addTo = (bucket, job, rev, costObj, dueDollars, isToday, isPendingDep) => {
    if (job.status === 'pending_review') bucket.quotesCount += 1;
    if (job.status === 'scheduled' || job.status === 'customer_contact') bucket.scheduledCount += 1;
    if (job.status === 'paid' || !!job.completed_at) bucket.completedCount += 1;
    if (isToday) bucket.todayCount += 1;
    if (isPendingDep) bucket.pendingDepositsCount += 1;
    if (dueDollars > 0 && !['cancelled', 'services_declined'].includes(job.status)) {
      bucket.unpaidBalance = money(bucket.unpaidBalance + dueDollars);
    }
    if (!['cancelled', 'services_declined'].includes(job.status)) {
      bucket.grossRevenue = money(bucket.grossRevenue + rev);
      bucket.fuelCost = money(bucket.fuelCost + costObj.projected_fuel_cost);
      bucket.chemCost = money(bucket.chemCost + costObj.projected_chem_cost);
      bucket.stripeFees = money(bucket.stripeFees + costObj.projected_stripe_fee);
      bucket.totalCosts = money(bucket.totalCosts + costObj.projected_total_cost);
      bucket.netProfit = money(bucket.grossRevenue - bucket.totalCosts);
      bucket.marginPct = bucket.grossRevenue > 0 ? money((bucket.netProfit / bucket.grossRevenue) * 100) : 0;
    }
  };

  for (const job of jobs || []) {
    const client = job.client_id ? clientById.get(job.client_id) : null;
    const surfaces = SURFACES.map((surface_type) => {
      const cSurf = (client?.surfaces || []).find((x) => x.surface_type === surface_type) || {};
      const req = (job.req_services || []).find((x) => x.surface_type === surface_type) || {};
      return {
        surface_type,
        sq_ft: req.sq_ft != null && req.sq_ft !== '' ? Number(req.sq_ft) : Number(cSurf.sq_ft || (surface_type === 'pad' ? 500 : 1600)),
        pressure_wash: req.pressure_wash != null ? !!req.pressure_wash : !!cSurf.pressure_wash,
        soft_wash: req.soft_wash != null ? !!req.soft_wash : !!cSurf.soft_wash,
        grime_level: req.grime_level || cSurf.grime_level || cSurf.default_grime || 'mild',
        override_pressure: req.override_pressure ?? cSurf.override_pressure ?? '',
        override_soft: req.override_soft ?? cSurf.override_soft ?? '',
      };
    });
    const q = quoteLines(surfaces, r, s.minimum_charge);
    const rev = job.status === 'paid'
      ? Math.max(jobCollectedDollars(job), jobTotalDollars(job))
      : (jobTotalDollars(job) || q.total);
    const trip = jobTripMiles(job, client, s);
    const costObj = costAnalysis({
      lines: q.lines,
      revenue: rev,
      roundTripMiles: trip.miles,
      settings: s,
      chemicals: ch,
      usage: us,
      pay_in_cash: !!job.pay_in_cash,
    });
    const dueDollars = money(jobBalanceDueCents(job) / 100);
    const date = jobServiceDate(job);
    const isToday = date === today && !['cancelled', 'services_declined'].includes(job.status);
    const isPendingDep = ['pending', 'card_on_file'].includes(job.deposit_status) && !['cancelled', 'services_declined', 'paid'].includes(job.status);

    addTo(combined, job, rev, costObj, dueDollars, isToday, isPendingDep);
    const targetId = job.assigned_admin_id;
    let target = targetId && buckets.has(targetId) ? buckets.get(targetId) : null;
    if (!target && targetId) {
      target = rollupBucket(targetId, job.assigned_admin_name || targetId, 'tech', '#94a3b8', false);
      buckets.set(targetId, target);
    }
    addTo(target || unassigned, job, rev, costObj, dueDollars, isToday, isPendingDep);
  }

  return {
    combined,
    people: [...buckets.values(), unassigned],
  };
}

// ===== Per-tech multi-leg route math (Dec 23, 2026) =====
// [BOT-DECIDED] Question: how to estimate drive miles/time per leg without a paid routing API?
// Options: (a) straight-line haversine, (b) haversine x 1.25 road factor (same factor the existing roundTripMiles uses), (c) OSRM per leg.
// Choice: (b) haversine x 1.25, so tech routes stay consistent with the existing Home Base round-trip math and work offline.
export const ROAD_FACTOR = 1.25;
// [BOT-DECIDED] Question: what average speed converts drive miles to minutes? Options: 25 / 30 / 35 mph.
// Choice: 30 mph average for local Gulf Coast driving (includes lights and turns). Change AVG_DRIVE_MPH to adjust.
export const AVG_DRIVE_MPH = 30;

const hasPoint = (p) => !!p && p.lat != null && p.lng != null && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng));

export function normalizeStops(stops) {
  let list = stops;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { list = []; } }
  if (!Array.isArray(list)) return [];
  return list.filter((s) => s && typeof s === 'object').map((s) => ({
    label: String(s.label || '').trim(),
    address: String(s.address || '').trim(),
    lat: s.lat != null && s.lat !== '' && Number.isFinite(Number(s.lat)) ? Number(s.lat) : null,
    lng: s.lng != null && s.lng !== '' && Number.isFinite(Number(s.lng)) ? Number(s.lng) : null,
    return_stop: s.return_stop === true || s.return_stop === 'true' || s.return_stop === 1,
  }));
}

export function legMiles(a, b) {
  if (!hasPoint(a) || !hasPoint(b)) return null;
  return money(haversineMiles(Number(a.lat), Number(a.lng), Number(b.lat), Number(b.lng)) * ROAD_FACTOR);
}

export function driveMinutes(miles, mph = AVG_DRIVE_MPH) {
  const m = num(mph) > 0 ? num(mph) : AVG_DRIVE_MPH;
  return Math.round((Math.max(0, num(miles)) / m) * 60);
}

// Picks the tech whose route applies: the assigned tech, otherwise the signed-in tech (previewing an unassigned job).
export function routeTechFor(job, accounts, signedInId) {
  const list = Array.isArray(accounts) ? accounts : [];
  if (job?.assigned_admin_id) {
    const a = list.find((x) => x.id === job.assigned_admin_id);
    if (a) return { tech: a, basis: 'assigned' };
  }
  const me = list.find((x) => x.id === signedInId);
  return { tech: me || null, basis: job?.assigned_admin_id ? 'assigned_missing' : 'signed_in' };
}

export function techMpg(tech, settings = DEFAULT_SETTINGS) {
  const own = tech?.truck_mpg;
  if (own != null && own !== '' && num(own) > 0) return { mpg: num(own), source: 'tech' };
  const g = num(settings?.truck_mpg, DEFAULT_SETTINGS.truck_mpg);
  return { mpg: g > 0 ? g : 8, source: 'global' };
}

// Builds Outbound (Tech Home -> stops -> Job) and Return (Job -> return stops reversed -> Tech Home).
export function techRoute({ tech, jobPoint, settings = DEFAULT_SETTINGS } = {}) {
  const globalHome = {
    lat: num(settings?.home_lat, DEFAULT_SETTINGS.home_lat),
    lng: num(settings?.home_lng, DEFAULT_SETTINGS.home_lng),
    label: settings?.home_base_address || DEFAULT_SETTINGS.home_base_address,
  };
  const techName = tech?.display_name || 'Tech';
  const usesTechHome = hasPoint({ lat: tech?.home_lat, lng: tech?.home_lng });
  const home = usesTechHome
    ? { lat: Number(tech.home_lat), lng: Number(tech.home_lng), label: `${techName}'s Home${tech.home_address ? ' (' + tech.home_address + ')' : ''}` }
    : { ...globalHome, label: `Company Home Base (${globalHome.label})` };
  const stops = normalizeStops(tech?.pre_service_stops);
  const missingStops = stops.filter((s) => !hasPoint(s)).map((s) => s.label || s.address || 'Unnamed stop');
  const usable = stops.filter((s) => hasPoint(s));
  const job = hasPoint(jobPoint) ? { lat: Number(jobPoint.lat), lng: Number(jobPoint.lng), label: 'Job Site' } : null;
  const outPts = [home, ...usable.map((s) => ({ ...s, label: s.label || s.address || 'Stop' })), ...(job ? [job] : [])];
  const retStops = usable.filter((s) => s.return_stop).reverse();
  const retPts = job ? [job, ...retStops.map((s) => ({ ...s, label: s.label || s.address || 'Stop' })), home] : [];
  const legsOf = (pts, dir) => pts.slice(1).map((to, i) => {
    const from = pts[i];
    const miles = legMiles(from, to) ?? 0;
    return { direction: dir, from: from.label, to: to.label, miles, minutes: driveMinutes(miles) };
  });
  const outbound = job ? legsOf(outPts, 'outbound') : [];
  const ret = job ? legsOf(retPts, 'return') : [];
  const outMiles = money(outbound.reduce((a, l) => a + l.miles, 0));
  const retMiles = money(ret.reduce((a, l) => a + l.miles, 0));
  const total = money(outMiles + retMiles);
  return {
    tech_id: tech?.id || null,
    tech_name: techName,
    uses_tech_home: usesTechHome,
    home_fallback: !usesTechHome,
    job_located: !!job,
    missing_stops: missingStops,
    outbound, return: ret,
    outbound_miles: outMiles,
    return_miles: retMiles,
    total_miles: total,
    outbound_minutes: driveMinutes(outMiles),
    return_minutes: driveMinutes(retMiles),
    total_minutes: driveMinutes(outMiles) + driveMinutes(retMiles),
  };
}

// Full personal cost breakdown for one job using the tech's route.
export function techJobBreakdown({ job, tech, jobPoint, lines, revenue, settings = DEFAULT_SETTINGS, chemicals = [], usage = [], laborMinutes } = {}) {
  const route = techRoute({ tech, jobPoint, settings });
  const { mpg, source } = techMpg(tech, settings);
  const fuel = fuelCost(route.total_miles, mpg, settings?.fuel_price_per_gal ?? DEFAULT_SETTINGS.fuel_price_per_gal);
  const chem = chemicalProjection(lines || [], chemicals, usage);
  const labor = laborCost(laborMinutes, settings?.default_labor_rate_per_hr, settings?.labor_enabled);
  const rev = money(revenue ?? job?.adjusted_total ?? job?.quoted_total ?? 0);
  const stripeFee = stripeProcessingFee(rev, !!job?.pay_in_cash);
  const totalCost = money(fuel.cost + chem.cost + labor + stripeFee);
  const profit = money(rev - totalCost);
  const margin = rev > 0 ? money((profit / rev) * 100) : 0;
  return {
    ...route,
    mpg, mpg_source: source,
    fuel_price_per_gal: num(settings?.fuel_price_per_gal, DEFAULT_SETTINGS.fuel_price_per_gal),
    fuel_gallons: fuel.gallons,
    fuel_cost: fuel.cost,
    chem_cost: chem.cost,
    labor_cost: labor,
    stripe_fee: stripeFee,
    revenue: rev,
    total_cost: totalCost,
    net_profit: profit,
    margin_pct: margin,
    tone: profit < 0 || margin < 25 ? 'bad' : (margin < 40 ? 'warn' : 'good'),
  };
}

// ==================== 1099 CONTRACTOR PAYOUT TRACKER ====================
// [BOT-DECIDED] Question: which date puts a paid job into a tax year? Options: completed_at, scheduled/visit date, created_at.
// Choice: completed_at (when the job was finished/paid), falling back to scheduled_date, preferred_date, then created_at; year is in Central Time.
// [BOT-DECIDED] Question: what counts as a "paid job" for 1099 purposes? Options: only status 'paid', or any job with money collected.
// Choice: any job assigned to the contractor with money collected (amount_paid_cents > 0, net of refunds), excluding cancelled / declined jobs.
// [BOT-DECIDED] Question: is the split applied to gross collected or net of Stripe fees? Options: gross, net.
// Choice: gross amount collected on the job x payout split %, unless the job has a contractor_payout_cents override.
// [BOT-DECIDED] IRS 1099-NEC thresholds: $600 for 2025 and earlier, $2,000 for 2026, $2,100 for 2027 (indexed; later years show $2,100 until the IRS updates it).

export const DEFAULT_CONTRACTOR_SPLIT_PCT = 70; // [BOT-DECIDED] Kevin's editable default split

export function nec1099Threshold(year) {
  const y = Number(year);
  if (y >= 2027) return 2100;
  if (y === 2026) return 2000;
  return 600;
}

const truthyFlag = (v) => v === true || v === 'true' || v === 't' || v === 1 || v === '1';

export function is1099Contractor(acct) {
  if (!acct) return false;
  if (acct.is_1099_contractor == null) return acct.id === 'kevin'; // demo/local rows saved before this feature
  return truthyFlag(acct.is_1099_contractor);
}

export function contractorSplitPct(acct) {
  const v = acct?.payout_split_pct;
  if (v == null || v === '' || !Number.isFinite(Number(v))) {
    return acct?.id === 'kevin' || is1099Contractor(acct) ? DEFAULT_CONTRACTOR_SPLIT_PCT : 100;
  }
  return Math.min(100, Math.max(0, Math.round(Number(v) * 100) / 100));
}

export function w9OnFile(acct) {
  return truthyFlag(acct?.w9_on_file);
}

export function jobPayoutOverrideCents(job) {
  const v = job?.contractor_payout_cents;
  if (v == null || v === '') return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function contractorJobPayoutCents(job, acct) {
  const override = jobPayoutOverrideCents(job);
  if (override != null) return override;
  return Math.round(jobPaidCents(job) * contractorSplitPct(acct) / 100);
}

export function jobTaxYear(job) {
  return chicagoYear(job?.completed_at || job?.scheduled_date || job?.preferred_date || job?.created_at);
}

export function jobTaxDate(job) {
  return job?.completed_at || job?.scheduled_date || job?.preferred_date || job?.created_at || '';
}

export function jobCountsFor1099(job) {
  if (!job) return false;
  if (['cancelled', 'services_declined'].includes(job.status)) return false;
  return jobPaidCents(job) > 0;
}

export function contractor1099Summary(acct, jobs, year) {
  const y = Number(year);
  const threshold = nec1099Threshold(y);
  const rows = (jobs || [])
    .filter((j) => j && j.assigned_admin_id === acct?.id && jobCountsFor1099(j) && jobTaxYear(j) === y)
    .map((j) => ({
      job: j,
      date: jobTaxDate(j),
      collected_cents: jobPaidCents(j),
      payout_cents: contractorJobPayoutCents(j, acct),
      override: jobPayoutOverrideCents(j) != null,
    }))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const gross = rows.reduce((s, r) => s + r.collected_cents, 0);
  const payout = rows.reduce((s, r) => s + r.payout_cents, 0);
  return {
    id: acct?.id,
    display_name: acct?.display_name || acct?.id || '',
    split_pct: contractorSplitPct(acct),
    w9_on_file: w9OnFile(acct),
    w9_label: w9OnFile(acct) ? 'W-9 on file' : 'W-9 needed',
    paid_jobs_count: rows.length,
    gross_collected_cents: gross,
    ytd_payout_cents: payout,
    threshold_dollars: threshold,
    required: payout >= threshold * 100,
    status_label: payout >= threshold * 100 ? '1099-NEC Required' : `Under $${threshold.toLocaleString('en-US')}`,
    remaining_cents: Math.max(0, threshold * 100 - payout),
    jobs: rows,
  };
}

export function contractor1099Csv(acct, jobs, year) {
  const s = contractor1099Summary(acct, jobs, year);
  const d = (c) => (c / 100).toFixed(2);
  const rows = [
    ['Water Works Wash and Cleaning Service - 1099 Contractor Payout Report'],
    ['Tax Year', String(year)],
    ['Contractor', s.display_name],
    ['W-9 Status', s.w9_label],
    ['Default Payout Split %', String(s.split_pct)],
    ['Paid Jobs', String(s.paid_jobs_count)],
    ['Gross Collected', d(s.gross_collected_cents)],
    ['YTD 1099 Payout', d(s.ytd_payout_cents)],
    ['1099-NEC Threshold', s.threshold_dollars.toFixed(2)],
    ['1099-NEC Status', s.status_label],
    [],
    ['Job Date', 'Customer', 'Service Address', 'Job Status', 'Payment Method', 'Gross Collected', 'Split %', 'Payout Override', 'Contractor Payout'],
  ];
  for (const r of s.jobs) {
    const j = r.job;
    rows.push([
      String(r.date).slice(0, 10),
      j.req_name || '',
      j.req_address || '',
      j.status || '',
      j.payment_method || (j.pay_in_cash ? 'cash' : ''),
      d(r.collected_cents),
      String(s.split_pct),
      r.override ? 'Yes' : '',
      d(r.payout_cents),
    ]);
  }
  rows.push([]);
  rows.push(['Totals', '', '', '', '', d(s.gross_collected_cents), '', '', d(s.ytd_payout_cents)]);
  return rows.map((r) => r.map(csvEscape).join(',')).join('\n');
}
