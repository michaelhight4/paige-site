import test from 'node:test';
import assert from 'node:assert/strict';
import {
  geodesicPolygonAreaSqFt, applyRoofPitchMultiplier, summarizeMeasuredShapes, roofPitchMultiplier, ROOF_PITCHES,
} from '../wash/admin/satellite-measure.js';

const FT = 0.3048;
const R = 6371007.2;
// Build a lat/lng rectangle of given width (E-W) and height (N-S) in feet around a Gulfport point.
function rect(wFt, hFt, lat0 = 30.3674, lng0 = -89.0928) {
  const dLat = ((hFt * FT) / R) * (180 / Math.PI);
  const dLng = ((wFt * FT) / (R * Math.cos((lat0 * Math.PI) / 180))) * (180 / Math.PI);
  return [
    { lat: lat0, lng: lng0 },
    { lat: lat0, lng: lng0 + dLng },
    { lat: lat0 + dLat, lng: lng0 + dLng },
    { lat: lat0 + dLat, lng: lng0 },
  ];
}

test('geodesicPolygonAreaSqFt: 100 ft x 100 ft rectangle ≈ 10,000 sq ft within 1%', () => {
  const a = geodesicPolygonAreaSqFt(rect(100, 100));
  assert.ok(Math.abs(a - 10000) / 10000 < 0.01, 'area=' + a);
});

test('geodesicPolygonAreaSqFt: 40 ft x 20 ft driveway ≈ 800 sq ft within 1%', () => {
  const a = geodesicPolygonAreaSqFt(rect(40, 20));
  assert.ok(Math.abs(a - 800) / 800 < 0.01, 'area=' + a);
});

test('geodesicPolygonAreaSqFt: winding order independent', () => {
  const cw = rect(60, 35);
  const ccw = [...cw].reverse();
  const a = geodesicPolygonAreaSqFt(cw);
  const b = geodesicPolygonAreaSqFt(ccw);
  assert.ok(a > 0);
  assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b);
});

test('geodesicPolygonAreaSqFt: fewer than 3 points = 0; closed ring and [lat,lng] arrays work', () => {
  assert.equal(geodesicPolygonAreaSqFt([]), 0);
  assert.equal(geodesicPolygonAreaSqFt([{ lat: 30, lng: -89 }]), 0);
  assert.equal(geodesicPolygonAreaSqFt([{ lat: 30, lng: -89 }, { lat: 30.001, lng: -89 }]), 0);
  assert.equal(geodesicPolygonAreaSqFt(null), 0);
  const r = rect(50, 50);
  const closed = [...r, r[0]];
  assert.ok(Math.abs(geodesicPolygonAreaSqFt(closed) - geodesicPolygonAreaSqFt(r)) < 1e-6);
  const arr = r.map((p) => [p.lat, p.lng]);
  assert.ok(Math.abs(geodesicPolygonAreaSqFt(arr) - geodesicPolygonAreaSqFt(r)) < 1e-6);
});

test('applyRoofPitchMultiplier: pitch table', () => {
  assert.equal(roofPitchMultiplier('flat'), 1.0);
  assert.equal(applyRoofPitchMultiplier(1000, 'flat'), 1000);
  assert.ok(Math.abs(applyRoofPitchMultiplier(1000, 'low') - 1054) < 1e-9);
  assert.ok(Math.abs(applyRoofPitchMultiplier(1000, 'standard') - 1118) < 1e-9);
  assert.ok(Math.abs(applyRoofPitchMultiplier(1000, 'steep') - 1202) < 1e-9);
  assert.ok(Math.abs(applyRoofPitchMultiplier(1000, 'very_steep') - 1302) < 1e-9);
  assert.equal(applyRoofPitchMultiplier(1000, 'unknown'), 1000);
  assert.equal(applyRoofPitchMultiplier(-5, 'steep'), 0);
  assert.equal(Object.keys(ROOF_PITCHES).length, 5);
});

test('summarizeMeasuredShapes: multi-slab summation per surface with roof pitch', () => {
  const shapes = [
    { id: 1, surface: 'pad', points: rect(40, 20) },      // ~800
    { id: 2, surface: 'pad', points: rect(30, 4) },       // ~120 sidewalk
    { id: 3, surface: 'pad', points: rect(15, 12) },      // ~180 patio
    { id: 4, surface: 'home', points: rect(50, 30) },     // ~1500
    { id: 5, surface: 'roof', points: rect(50, 30), pitch: 'steep' }, // ~1500 x 1.202
    { id: 6, surface: 'roof', points: rect(10, 10) },     // default pitch (standard) ~100 x 1.118
    { id: 7, surface: 'bogus', points: rect(10, 10) },
  ];
  const s = summarizeMeasuredShapes(shapes);
  assert.equal(s.pad.count, 3);
  assert.ok(Math.abs(s.pad.sqft - 1100) / 1100 < 0.01, 'pad=' + s.pad.sqft);
  assert.equal(s.home.count, 1);
  assert.ok(Math.abs(s.home.sqft - 1500) / 1500 < 0.01, 'home=' + s.home.sqft);
  assert.equal(s.roof.count, 2);
  assert.ok(Math.abs(s.roof.plan_sqft - 1600) / 1600 < 0.01, 'roof plan=' + s.roof.plan_sqft);
  const expectedRoof = 1500 * 1.202 + 100 * 1.118;
  assert.ok(Math.abs(s.roof.sqft - expectedRoof) / expectedRoof < 0.01, 'roof=' + s.roof.sqft);
  assert.deepEqual(s.shapes.map((x) => x.index), [1, 2, 3, 1, 1, 2]);
  const empty = summarizeMeasuredShapes([]);
  assert.equal(empty.pad.sqft, 0);
});
