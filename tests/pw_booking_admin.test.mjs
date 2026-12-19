import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_RATES, DEFAULT_SETTINGS, DEFAULT_CHEMICALS, DEFAULT_USAGE,
  quoteLines, costAnalysis, lookupRate, chemicalProjection,
  stripeProcessingFee, isConfirmedReturning, requiresFirstVisitDeposit,
  bookingRequiresOnlineCard, showRepeatAccountPanel, WHOLE_HOME_DISCOUNT,
} from '../wash/quote-math.js';

assert.equal(DEFAULT_SETTINGS.minimum_charge, 75);
assert.equal(lookupRate(DEFAULT_RATES, 'pad', 'pressure_wash', 'clean'), 0.083);
assert.equal(lookupRate(DEFAULT_RATES, 'pad', 'pressure_wash', 'mild'), 0.125);
assert.equal(lookupRate(DEFAULT_RATES, 'pad', 'pressure_wash', 'dirty'), 0.167);
assert.equal(lookupRate(DEFAULT_RATES, 'home', 'pressure_wash', 'clean'), 0.10);
assert.equal(lookupRate(DEFAULT_RATES, 'home', 'pressure_wash', 'mild'), 0.133);
assert.equal(lookupRate(DEFAULT_RATES, 'home', 'pressure_wash', 'dirty'), 0.167);
assert.equal(lookupRate(DEFAULT_RATES, 'roof', 'soft_wash', 'clean'), 0.167);
assert.equal(lookupRate(DEFAULT_RATES, 'roof', 'soft_wash', 'mild'), 0.20);
assert.equal(lookupRate(DEFAULT_RATES, 'roof', 'soft_wash', 'dirty'), 0.233);
assert.equal(lookupRate(DEFAULT_RATES, 'pad', 'soft_wash', 'clean'), 0.04);
assert.equal(lookupRate(DEFAULT_RATES, 'pad', 'soft_wash', 'mild'), 0.047);
assert.equal(lookupRate(DEFAULT_RATES, 'pad', 'soft_wash', 'dirty'), 0.053);
assert.equal(lookupRate(DEFAULT_RATES, 'home', 'soft_wash', 'clean'), 0.04);
assert.equal(lookupRate(DEFAULT_RATES, 'home', 'soft_wash', 'mild'), 0.047);
assert.equal(lookupRate(DEFAULT_RATES, 'home', 'soft_wash', 'dirty'), 0.053);

const aligned1500 = [
  { surface_type: 'pad', sq_ft: 1500, grime_level: 'clean', pressure_wash: true, soft_wash: false },
  { surface_type: 'home', sq_ft: 1500, grime_level: 'clean', pressure_wash: true, soft_wash: false },
  { surface_type: 'roof', sq_ft: 1500, grime_level: 'clean', pressure_wash: false, soft_wash: true },
];
const aligned = quoteLines(aligned1500, DEFAULT_RATES, DEFAULT_SETTINGS.minimum_charge);
assert.equal(aligned.lines.find((l) => l.surface_type === 'pad').line_total, 124.5);
assert.equal(aligned.lines.find((l) => l.surface_type === 'home').line_total, 150);
assert.equal(aligned.lines.find((l) => l.surface_type === 'roof').line_total, 250.5);
assert.equal(aligned.discountApplied, true);
assert.equal(aligned.discount, 26.25);
assert.equal(aligned.total, 498.75);

const noBundle = quoteLines([
  { surface_type: 'pad', sq_ft: 1500, grime_level: 'mild', pressure_wash: true, soft_wash: false },
], DEFAULT_RATES, DEFAULT_SETTINGS.minimum_charge);
assert.equal(noBundle.discountApplied, false);
assert.equal(noBundle.total, 187.5);

const underMin = quoteLines([
  { surface_type: 'pad', sq_ft: 100, grime_level: 'clean', pressure_wash: true, soft_wash: false },
], DEFAULT_RATES, DEFAULT_SETTINGS.minimum_charge);
assert.equal(underMin.minimum_applied, true);
assert.equal(underMin.total, 75);

assert.equal(WHOLE_HOME_DISCOUNT, 0.05);
for (const row of DEFAULT_USAGE.filter((u) => u.service_type === 'pressure_wash')) {
  assert.equal(row.units_per_1000_sqft, 0);
}

const classicOnly = quoteLines([
  { surface_type: 'pad', sq_ft: 1500, grime_level: 'dirty', pressure_wash: true, soft_wash: false },
  { surface_type: 'home', sq_ft: 1500, grime_level: 'dirty', pressure_wash: true, soft_wash: false },
], DEFAULT_RATES, DEFAULT_SETTINGS.minimum_charge);
const classicChem = chemicalProjection(classicOnly.lines, DEFAULT_CHEMICALS, DEFAULT_USAGE);
assert.equal(classicChem.cost, 0);
assert.equal(classicChem.breakdown.length, 0);

const softChem = chemicalProjection([
  { surface_type: 'roof', service_type: 'soft_wash', sq_ft: 1500, grime_level: 'mild' },
], DEFAULT_CHEMICALS, DEFAULT_USAGE);
assert.ok(softChem.cost > 0);

assert.equal(stripeProcessingFee(200, false), 6.1);
assert.equal(stripeProcessingFee(200, true), 0);
assert.equal(stripeProcessingFee(0, false), 0);

const cardCost = costAnalysis({
  lines: classicOnly.lines, revenue: 200, roundTripMiles: 0,
  settings: DEFAULT_SETTINGS, chemicals: DEFAULT_CHEMICALS, usage: DEFAULT_USAGE, pay_in_cash: false,
});
assert.equal(cardCost.projected_chem_cost, 0);
assert.equal(cardCost.projected_stripe_fee, 6.1);
assert.equal(cardCost.projected_total_cost, 6.1);
assert.equal(cardCost.projected_profit, 193.9);

const cashCost = costAnalysis({
  lines: classicOnly.lines, revenue: 200, roundTripMiles: 0,
  settings: DEFAULT_SETTINGS, chemicals: DEFAULT_CHEMICALS, usage: DEFAULT_USAGE, pay_in_cash: true,
});
assert.equal(cashCost.projected_stripe_fee, 0);
assert.equal(cashCost.projected_total_cost, 0);
assert.equal(cashCost.projected_profit, 200);

assert.equal(isConfirmedReturning({ returning: true }), true);
assert.equal(isConfirmedReturning({ returning: false }), false);
assert.equal(isConfirmedReturning({ mode: 'repeat' }), false);
assert.equal(requiresFirstVisitDeposit(false), true);
assert.equal(requiresFirstVisitDeposit(true), false);
assert.equal(bookingRequiresOnlineCard({ returningConfirmed: false, payInCash: true }), true);
assert.equal(bookingRequiresOnlineCard({ returningConfirmed: false, payInCash: false }), true);
assert.equal(bookingRequiresOnlineCard({ returningConfirmed: true, payInCash: true }), false);
assert.equal(bookingRequiresOnlineCard({ returningConfirmed: true, payInCash: false }), true);
assert.equal(showRepeatAccountPanel('first'), false);
assert.equal(showRepeatAccountPanel('repeat'), true);

const book = readFileSync(new URL('../wash/book.html', import.meta.url), 'utf8');
const portal = readFileSync(new URL('../wash/portal.js', import.meta.url), 'utf8');
const adminJs = readFileSync(new URL('../wash/admin/admin-wash.js', import.meta.url), 'utf8');
assert.doesNotMatch(book, /id="account-card"/);
assert.match(book, /\/wash\/account.html/);
assert.match(book, /\$25 First-Visit Deposit/);
assert.match(book, /The \$25 fee is a one-time fee that is deducted from your total service balance/);
assert.match(book, /After your first completed service, you'll never have to pay this deposit again/);
assert.doesNotMatch(book, /waived/);
assert.doesNotMatch(portal, /waived/);
assert.doesNotMatch(book, /Refundable if you cancel/);
assert.doesNotMatch(portal, /Refundable if you cancel/);
assert.doesNotMatch(book, /50%/);
assert.doesNotMatch(portal, /50%/);
assert.doesNotMatch(book, /cash-card/);
assert.doesNotMatch(portal, /cash-card/);
assert.match(portal, /check_returning/);
assert.match(portal, /lookup_returning/);
assert.match(portal, /returningConfirmed === true/);
assert.match(portal, /is_admin/);
assert.match(portal, /\/wash\/admin\//);
assert.match(adminJs, /projected_stripe_fee/);
assert.match(adminJs, /discountApplied/);
assert.match(adminJs, /onsiteReviewHtml/);
assert.match(adminJs, /Sq ft override|data-onsite-sq/);
assert.match(adminJs, /Save on-site adjustments/);
assert.match(adminJs, /Issue Refund/);
assert.match(adminJs, /refund_payment|refundPayment/);
assert.match(adminJs, /Unpaid balance — process on Friday/);
assert.match(adminJs, /Charge Remaining Balance Now/);
assert.match(adminJs, /Cancel booking/);
assert.match(adminJs, /Move \/ reschedule date/);
assert.match(adminJs, /clientDrafts/);
assert.match(adminJs, /if \(!Array\.isArray\(clientDrafts\[c\.id\]\)\)/);

console.log('pw_booking_admin ok');
