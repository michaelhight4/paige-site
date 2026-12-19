import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  JOBS, SH_STRENGTHS, TANK_SIZES, CHECKLIST_ITEMS, SUPPLIERS, SAFETY_CALLOUT,
  FIELD_TAB_TITLE, mixSh, formatGal, fieldReferenceHtml, defaultFieldState, normalizeFieldState,
} from '../wash/admin/field-reference.js';

assert.equal(FIELD_TAB_TITLE, 'Pressure washing for dummies');
assert.equal(SH_STRENGTHS.length, 2);
assert.deepEqual(SH_STRENGTHS.map((s) => s.pct), [10, 12.5]);
assert.deepEqual(TANK_SIZES.map((t) => t.gal), [4.2, 2, 1]);
assert.equal(JOBS.length, 5);
assert.equal(CHECKLIST_ITEMS.length, 5);
assert.equal(SUPPLIERS.length, 4);

const house = JOBS[0];
assert.equal(house.targetPct, 1);
assert.equal(house.surfactantOzPerGal, 0.5);
assert.equal(house.dwell, '5–10 min');
assert.equal(JOBS[1].targetPct, 1.5);
assert.equal(JOBS[1].surfactantOzPerGal, 0.75);
assert.equal(JOBS[2].targetPct, 2);
assert.equal(JOBS[3].targetPct, 3);
assert.equal(JOBS[3].surfactantOzPerGal, 1);
assert.equal(JOBS[4].targetPct, 4);
assert.equal(JOBS[4].surfactantOzPerGal, 1.25);

function expectMix(input, expected) {
  const mix = mixSh(input);
  assert.ok(Math.abs(mix.shGal - expected.shGal) < 1e-10, `shGal ${mix.shGal} != ${expected.shGal}`);
  assert.ok(Math.abs(mix.waterGal - expected.waterGal) < 1e-10, `waterGal ${mix.waterGal} != ${expected.waterGal}`);
  assert.equal(mix.shFlOz, expected.shFlOz);
  assert.equal(mix.waterFlOz, expected.waterFlOz);
  assert.equal(mix.surfactantOz, expected.surfactantOz);
  assert.equal(mix.shGal, input.tankGal * (input.targetPct / input.shStrengthPct));
  assert.equal(mix.waterGal, input.tankGal - mix.shGal);
  assert.equal(mix.shFlOz, Math.round(mix.shGal * 128));
  assert.equal(mix.waterFlOz, Math.round(mix.waterGal * 128));
  assert.equal(mix.surfactantOz, Math.max(1, Math.round(input.tankGal * input.surfactantOzPerGal * 10) / 10));
}

// House wash, 10% SH, 4.2 gal Gisam: 4.2 * (1/10) = 0.42
expectMix(
  { tankGal: 4.2, targetPct: 1, shStrengthPct: 10, surfactantOzPerGal: 0.5 },
  { shGal: 0.42, waterGal: 3.78, shFlOz: 54, waterFlOz: 484, surfactantOz: 2.1 },
);

// Same job on 12.5% commercial SH
expectMix(
  { tankGal: 4.2, targetPct: 1, shStrengthPct: 12.5, surfactantOzPerGal: 0.5 },
  { shGal: 0.336, waterGal: 3.864, shFlOz: 43, waterFlOz: 495, surfactantOz: 2.1 },
);

// HDX 2 gal hand pump, heavy siding 1.5% from 10% SH
expectMix(
  { tankGal: 2, targetPct: 1.5, shStrengthPct: 10, surfactantOzPerGal: 0.75 },
  { shGal: 0.3, waterGal: 1.7, shFlOz: 38, waterFlOz: 218, surfactantOz: 1.5 },
);

// 1 gal test batch: surfactant floor is 1 fl oz
expectMix(
  { tankGal: 1, targetPct: 1, shStrengthPct: 10, surfactantOzPerGal: 0.5 },
  { shGal: 0.1, waterGal: 0.9, shFlOz: 13, waterFlOz: 115, surfactantOz: 1 },
);

// Roof heavy moss, 12.5% SH, Gisam tank
expectMix(
  { tankGal: 4.2, targetPct: 4, shStrengthPct: 12.5, surfactantOzPerGal: 1.25 },
  { shGal: 1.344, waterGal: 2.856, shFlOz: 172, waterFlOz: 366, surfactantOz: 5.3 },
);

// Concrete 2% from 10% in 2 gal
expectMix(
  { tankGal: 2, targetPct: 2, shStrengthPct: 10, surfactantOzPerGal: 0.5 },
  { shGal: 0.4, waterGal: 1.6, shFlOz: 51, waterFlOz: 205, surfactantOz: 1 },
);

assert.equal(formatGal(0.42), '0.42');
assert.equal(formatGal(0.336), '0.336');
assert.equal(Math.round(0.42 * 128), 54);
assert.equal(Math.max(1, Math.round(1 * 0.5 * 10) / 10), 1);

const html = fieldReferenceHtml(defaultFieldState());
assert.match(html, /Pressure Washing &amp; Soft Wash Field Reference/);
assert.match(html, /Bleach \(SH\) Mix Ratio Calculator/);
assert.match(html, /Quick Mix Chart/);
assert.match(html, /0\.42 gal/);
assert.match(html, /54 fl oz/);
assert.match(html, /3\.78 gal/);
assert.match(html, /484 fl oz/);
assert.match(html, /2\.1 fl oz/);
assert.match(html, /Never mix sodium hypochlorite \(bleach\) with ammonia, vinegar, or acidic rust removers/);
assert.equal(html.includes(SAFETY_CALLOUT), true);
assert.match(html, /Chemicals &amp; Gulfport Suppliers/);
assert.match(html, /tel:2288659685/);
assert.match(html, /tel:2288645197/);
assert.match(html, /tel:2288329909/);
assert.match(html, /tel:2288679000/);
assert.match(html, /DIBS Chemical &amp; Supply/);
assert.match(html, /Ryobi 2900 PSI Pressure Washer Nozzles/);
assert.match(html, /Never use high pressure on shingles or vinyl siding/);
assert.match(html, /nozzle-red/);
assert.match(html, /nozzle-yellow/);
assert.match(html, /nozzle-green/);
assert.match(html, /nozzle-white/);
assert.match(html, /nozzle-black/);
assert.match(html, /Gisam 4.2-Gal Electric Soft-Wash Sprayer/);
assert.match(html, /19.7-inch corrosion-resistant wand/);
assert.match(html, /Reset checklist/);
assert.match(html, /Pre-wet all grass, bushes, and flower beds/);

const switched = fieldReferenceHtml({ shStrengthPct: 12.5, tankGal: 2, jobId: 'roof-heavy', checks: [true, false, false, false, false] });
assert.match(switched, /1\.5%/);
assert.match(switched, /12\.5%/);
assert.match(switched, /Roof — heavy moss/);
assert.match(switched, /data-check="0" checked/);

assert.deepEqual(normalizeFieldState({ shStrengthPct: 99, tankGal: 9, jobId: 'nope' }).shStrengthPct, 10);

const admin = readFileSync(new URL('../wash/admin/index.html', import.meta.url), 'utf8');
const adminJs = readFileSync(new URL('../wash/admin/admin-wash.js', import.meta.url), 'utf8');
assert.match(admin, /Pressure washing for dummies/);
assert.match(admin, /data-tab="dummies"/);
assert.match(adminJs, /field-reference\.js/);
assert.match(adminJs, /FIELD_TAB_ID/);
assert.match(adminJs, /fieldReference/);

console.log('pw_field_reference ok');
