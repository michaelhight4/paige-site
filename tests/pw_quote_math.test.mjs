import assert from 'node:assert/strict';
import {
  DEFAULT_RATES, DEFAULT_SETTINGS, DEFAULT_CHEMICALS, DEFAULT_USAGE,
  quoteLines, costAnalysis, pricePerSqft, applyMinimum, fuelCost, canRefundDeposit,
  preEstimateService, preEstimatePackage, buildPreEstimate,
  esc, ct, last4, normalizePhone, paymentPlan,
} from '../wash/quote-math.js';
import { clusterOrder, googleMapsLegs, regionOf, twoOpt } from '../wash/route-math.js';

const surfaces = [
  { surface_type: 'pad', sq_ft: 600, grime_level: 'mild', pressure_wash: true, soft_wash: true },
  { surface_type: 'home', sq_ft: 1800, grime_level: 'dirty', pressure_wash: true, soft_wash: false },
  { surface_type: 'roof', sq_ft: 2000, grime_level: 'clean', pressure_wash: false, soft_wash: true },
];

const q = quoteLines(surfaces, DEFAULT_RATES, DEFAULT_SETTINGS.minimum_charge);
assert.equal(q.lines.length, 4);
assert.equal(q.lines.find((l) => l.surface_type === 'pad' && l.service_type === 'pressure_wash').line_total, 75);
assert.equal(q.lines.find((l) => l.surface_type === 'pad' && l.service_type === 'soft_wash').line_total, 28.2);
assert.equal(q.lines.find((l) => l.surface_type === 'home').line_total, 300.6);
assert.equal(q.lines.find((l) => l.surface_type === 'roof').line_total, 334);
assert.equal(q.subtotal, 737.8);
assert.equal(q.discountApplied, true);
assert.equal(q.discount, 36.89);
assert.equal(q.total, 700.91);
assert.equal(pricePerSqft(90, 600), 0.15);
assert.deepEqual(preEstimateService(1500), { low: 125, high: 250 });
assert.equal(preEstimateService(100).low, 125);
assert.equal(preEstimatePackage(1500).low, 498.75);
const combo = buildPreEstimate(1500, [
  { surface_type: 'pad', pressure_wash: true, soft_wash: true },
], false);
assert.equal(combo.lines.length, 2);
assert.equal(combo.combined.low, 185);

assert.equal(DEFAULT_SETTINGS.minimum_charge, 75);
const tiny = applyMinimum(40, DEFAULT_SETTINGS.minimum_charge);
assert.equal(tiny.total, 75);
assert.equal(tiny.minimum_applied, true);

assert.equal(DEFAULT_SETTINGS.truck_mpg, 8);
const fuel = fuelCost(32, DEFAULT_SETTINGS.truck_mpg, 3.15);
assert.equal(fuel.gallons, 4);
assert.equal(fuel.cost, 12.6);

const cost = costAnalysis({
  lines: q.lines, revenue: q.total, roundTripMiles: 24,
  settings: DEFAULT_SETTINGS, chemicals: DEFAULT_CHEMICALS, usage: DEFAULT_USAGE,
});
assert.ok(cost.projected_fuel_cost > 0);
assert.ok(cost.projected_chem_cost > 0);
assert.ok(cost.projected_profit < q.total);
assert.ok(['good', 'warn', 'bad'].includes(cost.tone));

assert.equal(esc('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
assert.equal(esc(`"'&`), '&quot;&#39;&amp;');
assert.match(ct('2026-12-19T18:00:00Z'), /CT$/);
assert.equal(last4('(228) 555-0199'), '0199');
assert.equal(normalizePhone('228-555-0199'), '+12285550199');

const plan = paymentPlan(200, 2500, 2500, true);
assert.equal(plan.half, 100);
assert.equal(plan.paid, 50);

const refundOk = canRefundDeposit({ deposit_status: 'paid', scheduled_date: '2099-01-02', scheduled_time: '09:00' }, new Date('2099-01-01T08:00:00'));
assert.equal(refundOk.ok, true);
assert.equal(refundOk.inside_window, undefined);

assert.equal(regionOf('123 Beach Blvd, Biloxi, MS'), 'Biloxi');
const home = { lat: 30.3674, lng: -89.0928, address: 'Gulfport, MS' };
const jobs = [
  { id: 1, address: 'Biloxi', lat: 30.396, lng: -88.885, region: 'Biloxi' },
  { id: 2, address: 'Gulfport', lat: 30.37, lng: -89.09, region: 'Gulfport' },
  { id: 3, address: 'Ocean Springs', lat: 30.411, lng: -88.828, region: 'Ocean Springs' },
  { id: 4, address: 'Gulfport 2', lat: 30.38, lng: -89.07, region: 'Gulfport' },
];
const ordered = clusterOrder(home, jobs);
assert.equal(ordered[0].region, 'Gulfport');
assert.equal(ordered[1].region, 'Gulfport');
assert.ok(ordered.findIndex((j) => j.region === 'Biloxi') < ordered.findIndex((j) => j.region === 'Ocean Springs'));
assert.equal(twoOpt(home, jobs).length, 4);

const many = Array.from({ length: 12 }, (_, i) => ({ address: `Stop ${i}`, lat: 30.37 + i * 0.01, lng: -89.09 }));
const legs = googleMapsLegs(home, many, 9);
assert.ok(legs.length >= 2);
assert.ok(legs[0].url.includes('google.com/maps/dir'));

console.log('pw_quote_math ok');
