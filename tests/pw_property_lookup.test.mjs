import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  demoPropertyIntel, hasPropertyIntel, pitchLabel, confidenceLabel, crossCheckLabel,
  phoneQuoteRanges, travelEstimate, propertyIntelHtml, jobIntelBlock, formatSqft,
} from '../wash/property-lookup.js';
import { preEstimateService, preEstimateAddonSoftWash, preEstimatePackage, DEFAULT_SETTINGS } from '../wash/quote-math.js';

const intel = demoPropertyIntel('1512 45th Ave, Gulfport, MS');
assert.equal(intel.address, '1512 45th Ave, Gulfport, MS');
assert.equal(demoPropertyIntel('88 Howard Ave, Biloxi, MS').matched_address, '88 Howard Ave, Biloxi, MS');
assert.equal(intel.ok, true);
assert.equal(intel.projected_home_sqft, 1893);
assert.equal(intel.projected_roof_sqft, 2082);
assert.equal(intel.needs_solar_key, true);
assert.equal(hasPropertyIntel(intel), true);
assert.equal(hasPropertyIntel(null), false);
assert.equal(hasPropertyIntel({}), false);
assert.equal(pitchLabel(intel), 'Needs Google Solar key');
assert.equal(pitchLabel({ projected_roof_pitch_deg: 22.5, projected_roof_pitch_ratio: '5/12' }), '22.5° · 5/12');
assert.equal(confidenceLabel('high'), 'High');
assert.equal(confidenceLabel('MEDIUM'), 'Medium');
assert.match(crossCheckLabel(intel.footprint_cross_check), /OSM 1,860/);
assert.match(crossCheckLabel(intel.footprint_cross_check), /FEMA 1,893/);
assert.match(crossCheckLabel(intel.footprint_cross_check), /Microsoft 1,910/);
assert.equal(formatSqft(1893), '1,893 sq ft');

const q = phoneQuoteRanges(1500);
assert.deepEqual(q.pad, preEstimateService(1500, 'pad'));
assert.deepEqual(q.home, preEstimateService(1500, 'home'));
assert.deepEqual(q.roof, preEstimateService(1500, 'roof'));
assert.deepEqual(q.addon, preEstimateAddonSoftWash(1500));
assert.deepEqual(q.pack.combined, preEstimatePackage(1500));
assert.deepEqual(phoneQuoteRanges(6000).addon, { low: 200, high: 200 });

const travel = travelEstimate(intel, DEFAULT_SETTINGS);
assert.ok(travel.miles > 0);
assert.equal(travel.mpg, 8);
assert.ok(travel.cost > 0);

const html = propertyIntelHtml(intel);
assert.match(html, /Property Intel/);
assert.match(html, /Needs Google Solar key/);
assert.match(html, /Open Satellite View/);
assert.match(html, /target="_blank" rel="noopener"/);
assert.match(html, /Medium/);

const missing = jobIntelBlock({ id: 'job-1', req_address: '220 Government St, Gulfport, MS' });
assert.match(missing, /Look Up Property/);
assert.match(missing, /data-lookup="job-1"/);
const present = jobIntelBlock({ id: 'job-2', req_address: '1512 45th Ave, Gulfport, MS', property_intel: intel });
assert.match(present, /Satellite View/);
assert.doesNotMatch(present, /Look Up Property/);

const lookupJs = readFileSync(new URL('../wash/property-lookup.js', import.meta.url), 'utf8');
assert.match(lookupJs, /pw-property-lookup/);
assert.match(lookupJs, /SUPABASE_PUBLISHABLE_KEY/);
assert.match(lookupJs, /demoFallback/);

const portal = readFileSync(new URL('../supabase/functions/pw-portal/index.ts', import.meta.url), 'utf8');
assert.match(portal, /property_intel: cleanPropertyIntel\(body.property_intel\)/);
assert.match(portal, /lookup_returning/);

const save = readFileSync(new URL('../supabase/migrations/20261219062000_pw_admin_save_job_property_intel.sql', import.meta.url), 'utf8');
assert.match(save, /property_intel = case when p \? 'property_intel'/);

console.log('pw_property_lookup ok');
