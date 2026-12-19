import assert from 'node:assert/strict';
import {
  WHOLE_HOME_DISCOUNT,
  WHOLE_HOME_DISCOUNT_LABEL,
  preEstimateService,
  preEstimateAddonSoftWash,
  preEstimatePackage,
  previewServiceRange,
  buildPreEstimate,
} from '../wash/quote-math.js';

assert.equal(WHOLE_HOME_DISCOUNT, 0.05);
assert.equal(WHOLE_HOME_DISCOUNT_LABEL, 'Whole-Home Package Discount (5% off)');

assert.deepEqual(preEstimateService(1500, 'pad'), { low: 125, high: 250 });
assert.deepEqual(preEstimateService(1500, 'home'), { low: 150, high: 250 });
assert.deepEqual(preEstimateService(1500, 'roof'), { low: 250, high: 350 });
assert.equal(preEstimateService(100, 'pad').low, 125);
assert.equal(preEstimateService(100, 'home').low, 150);
assert.equal(preEstimateService(100, 'roof').low, 250);
assert.deepEqual(preEstimateService(3000, 'pad'), { low: 250, high: 500 });
assert.deepEqual(preEstimateService(3000, 'home'), { low: 300, high: 500 });
assert.deepEqual(preEstimateService(3000, 'roof'), { low: 500, high: 700 });

assert.deepEqual(preEstimateAddonSoftWash(1500), { low: 60, high: 80 });
assert.deepEqual(preEstimateAddonSoftWash(1000), { low: 60, high: 80 });
assert.deepEqual(preEstimateAddonSoftWash(2500), { low: 100, high: 133 });
assert.deepEqual(preEstimateAddonSoftWash(3500), { low: 140, high: 187 });
assert.deepEqual(preEstimateAddonSoftWash(6000), { low: 200, high: 200 });

const standalonePadSoft = buildPreEstimate(1500, [
  { surface_type: 'pad', pressure_wash: false, soft_wash: true },
], false);
assert.equal(standalonePadSoft.lines.length, 1);
assert.equal(standalonePadSoft.lines[0].label, 'Driveway & Porch Slabs: Soft Wash / Cleaning');
assert.deepEqual({ low: standalonePadSoft.lines[0].low, high: standalonePadSoft.lines[0].high }, { low: 125, high: 250 });
assert.equal(standalonePadSoft.discountApplied, false);
assert.deepEqual(standalonePadSoft.subtotal, { low: 125, high: 250 });
assert.deepEqual(standalonePadSoft.combined, { low: 125, high: 250 });

const standaloneHomeSoft = buildPreEstimate(1500, [
  { surface_type: 'home', pressure_wash: false, soft_wash: true },
], false);
assert.equal(standaloneHomeSoft.lines[0].label, 'Home Exterior: Soft Wash / Cleaning');
assert.deepEqual({ low: standaloneHomeSoft.lines[0].low, high: standaloneHomeSoft.lines[0].high }, { low: 150, high: 250 });

const roofOnly = buildPreEstimate(1500, [
  { surface_type: 'roof', pressure_wash: false, soft_wash: true },
], false);
assert.equal(roofOnly.lines[0].label, 'Roof Soft Wash Cleaning');
assert.deepEqual({ low: roofOnly.lines[0].low, high: roofOnly.lines[0].high }, { low: 250, high: 350 });

const pairedPad = buildPreEstimate(1500, [
  { surface_type: 'pad', pressure_wash: true, soft_wash: true },
], false);
assert.equal(pairedPad.lines.length, 2);
assert.equal(pairedPad.lines[1].label, 'Driveway & Porch Slabs: Soft Wash / Cleaning (Add-On)');
assert.deepEqual({ low: pairedPad.lines[1].low, high: pairedPad.lines[1].high }, { low: 60, high: 80 });
assert.deepEqual(pairedPad.subtotal, { low: 185, high: 330 });
assert.deepEqual(pairedPad.combined, { low: 185, high: 330 });

const pairedHome = buildPreEstimate(1500, [
  { surface_type: 'home', pressure_wash: true, soft_wash: true },
], false);
assert.equal(pairedHome.lines[0].label, 'Home Exterior: Classic Wash / Pressure Wash');
assert.equal(pairedHome.lines[1].label, 'Home Exterior: Soft Wash / Cleaning (Add-On)');
assert.deepEqual({ low: pairedHome.lines[1].low, high: pairedHome.lines[1].high }, { low: 60, high: 80 });

assert.deepEqual(
  previewServiceRange(1500, 'pad', 'soft_wash', [{ surface_type: 'pad', pressure_wash: false, soft_wash: true }], false),
  { low: 125, high: 250 },
);
assert.deepEqual(
  previewServiceRange(1500, 'pad', 'soft_wash', [{ surface_type: 'pad', pressure_wash: true, soft_wash: false }], false),
  { low: 60, high: 80 },
);
assert.deepEqual(
  previewServiceRange(1500, 'home', 'soft_wash', [], true),
  { low: 60, high: 80 },
);
assert.deepEqual(
  previewServiceRange(1500, 'home', 'soft_wash', [], false),
  { low: 150, high: 250 },
);

const wholeHome = buildPreEstimate(1500, [
  { surface_type: 'pad', pressure_wash: true, soft_wash: false },
  { surface_type: 'home', pressure_wash: true, soft_wash: false },
  { surface_type: 'roof', pressure_wash: false, soft_wash: true },
], true);
assert.deepEqual(wholeHome.lines.map((l) => l.label), [
  'Driveway & Porch Slabs: Classic Wash / Pressure Wash',
  'Home Exterior: Classic Wash / Pressure Wash',
  'Roof Soft Wash Cleaning',
]);
assert.deepEqual({ low: wholeHome.lines[0].low, high: wholeHome.lines[0].high }, { low: 125, high: 250 });
assert.deepEqual({ low: wholeHome.lines[1].low, high: wholeHome.lines[1].high }, { low: 150, high: 250 });
assert.deepEqual({ low: wholeHome.lines[2].low, high: wholeHome.lines[2].high }, { low: 250, high: 350 });
assert.deepEqual(wholeHome.subtotal, { low: 525, high: 850 });
assert.equal(wholeHome.discountApplied, true);
assert.equal(wholeHome.discountLabel, 'Whole-Home Package Discount (5% off)');
assert.deepEqual(wholeHome.discount, { low: 26.25, high: 42.5 });
assert.deepEqual(wholeHome.combined, { low: 498.75, high: 807.5 });
assert.deepEqual(preEstimatePackage(1500), { low: 498.75, high: 807.5 });

const wholeHomeAddon = buildPreEstimate(1500, [
  { surface_type: 'pad', pressure_wash: true, soft_wash: true },
  { surface_type: 'home', pressure_wash: true, soft_wash: true },
  { surface_type: 'roof', pressure_wash: false, soft_wash: true },
], true);
assert.equal(wholeHomeAddon.lines.length, 5);
assert.equal(wholeHomeAddon.lines[3].label, 'Driveway & Porch Slabs: Soft Wash / Cleaning (Add-On)');
assert.equal(wholeHomeAddon.lines[4].label, 'Home Exterior: Soft Wash / Cleaning (Add-On)');
assert.deepEqual({ low: wholeHomeAddon.lines[3].low, high: wholeHomeAddon.lines[3].high }, { low: 60, high: 80 });
assert.deepEqual(wholeHomeAddon.subtotal, { low: 645, high: 1010 });
assert.deepEqual(wholeHomeAddon.discount, { low: 32.25, high: 50.5 });
assert.deepEqual(wholeHomeAddon.combined, { low: 612.75, high: 959.5 });

const autoBundle = buildPreEstimate(1500, [
  { surface_type: 'pad', pressure_wash: true, soft_wash: false },
  { surface_type: 'home', pressure_wash: true, soft_wash: false },
  { surface_type: 'roof', pressure_wash: false, soft_wash: true },
], false);
assert.equal(autoBundle.discountApplied, true);
assert.deepEqual(autoBundle.subtotal, { low: 525, high: 850 });
assert.deepEqual(autoBundle.combined, { low: 498.75, high: 807.5 });

for (const sq of [1500, 1800, 2400, 3000, 3600]) {
  const est = buildPreEstimate(sq, [
    { surface_type: 'pad', pressure_wash: true, soft_wash: false },
    { surface_type: 'home', pressure_wash: true, soft_wash: false },
    { surface_type: 'roof', pressure_wash: false, soft_wash: true },
  ], true);
  const pad = preEstimateService(sq, 'pad');
  const home = preEstimateService(sq, 'home');
  const roof = preEstimateService(sq, 'roof');
  assert.equal(est.subtotal.low, pad.low + home.low + roof.low);
  assert.equal(est.subtotal.high, pad.high + home.high + roof.high);
  assert.equal(est.discount.low, Math.round(est.subtotal.low * 0.05 * 100) / 100);
  assert.equal(est.discount.high, Math.round(est.subtotal.high * 0.05 * 100) / 100);
  assert.equal(est.combined.low, Math.round(est.subtotal.low * 0.95 * 100) / 100);
  assert.equal(est.combined.high, Math.round(est.subtotal.high * 0.95 * 100) / 100);
}

console.log('pw_quote ok');
