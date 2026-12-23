import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_SETTINGS, haversineMiles, techRoute, techJobBreakdown, techMpg, routeTechFor, normalizeStops, driveMinutes, ROAD_FACTOR,
} from '../wash/quote-math.js';

const settings = { ...DEFAULT_SETTINGS, truck_mpg: 8, fuel_price_per_gal: 3.15 };
const garyHome = { lat: 30.3674, lng: -89.0928 };
const kevinHome = { lat: 30.3960, lng: -88.8853 }; // Biloxi
const job = { lat: 30.4113, lng: -88.8278 }; // Ocean Springs

const gary = { id: 'gary', display_name: 'Gary', home_address: 'Gary home', home_lat: garyHome.lat, home_lng: garyHome.lng, pre_service_stops: [], truck_mpg: null };
const kevin = {
  id: 'kevin', display_name: 'Kevin', home_address: 'Kevin home', home_lat: kevinHome.lat, home_lng: kevinHome.lng, truck_mpg: null,
  pre_service_stops: [{ label: "Gary's House (Equipment Pickup)", address: 'Gary home', lat: garyHome.lat, lng: garyHome.lng, return_stop: true }],
};

const leg = (a, b) => Math.round(haversineMiles(a.lat, a.lng, b.lat, b.lng) * ROAD_FACTOR * 100) / 100;

// 1. Gary direct: Home -> Job -> Home
const g = techRoute({ tech: gary, jobPoint: job, settings });
assert.equal(g.outbound.length, 1);
assert.equal(g.return.length, 1);
assert.equal(g.uses_tech_home, true);
assert.equal(g.outbound[0].from, "Gary's Home (Gary home)");
assert.equal(g.outbound[0].to, 'Job Site');
assert.equal(g.return[0].to, "Gary's Home (Gary home)");
assert.ok(Math.abs(g.total_miles - 2 * leg(garyHome, job)) < 0.02, 'Gary total = out + back');

// 2. Kevin with pickup and return drop-off: Home -> Gary's House -> Job -> Gary's House -> Home
const k = techRoute({ tech: kevin, jobPoint: job, settings });
assert.deepEqual(k.outbound.map((l) => [l.from, l.to]), [
  ["Kevin's Home (Kevin home)", "Gary's House (Equipment Pickup)"],
  ["Gary's House (Equipment Pickup)", 'Job Site'],
]);
assert.deepEqual(k.return.map((l) => [l.from, l.to]), [
  ['Job Site', "Gary's House (Equipment Pickup)"],
  ["Gary's House (Equipment Pickup)", "Kevin's Home (Kevin home)"],
]);
const kevinExpected = leg(kevinHome, garyHome) + leg(garyHome, job) + leg(job, garyHome) + leg(garyHome, kevinHome);
assert.ok(Math.abs(k.total_miles - kevinExpected) < 0.03, `Kevin total ${k.total_miles} vs ${kevinExpected}`);
assert.ok(k.total_miles > g.total_miles, 'Kevin drives more than Gary for the same job');
assert.equal(k.total_minutes, driveMinutes(k.outbound_miles) + driveMinutes(k.return_miles));
assert.ok(k.total_minutes > g.total_minutes);

// 3. Return stop unchecked: Kevin goes straight home from the job
const kevinNoReturn = { ...kevin, pre_service_stops: [{ ...kevin.pre_service_stops[0], return_stop: false }] };
const kn = techRoute({ tech: kevinNoReturn, jobPoint: job, settings });
assert.equal(kn.outbound.length, 2);
assert.equal(kn.return.length, 1);
assert.equal(kn.return[0].to, "Kevin's Home (Kevin home)");

// 4. Multiple return stops come back in reverse order
const multi = { ...kevin, pre_service_stops: [
  { label: 'A', lat: 30.37, lng: -89.05, return_stop: true },
  { label: 'B', lat: 30.38, lng: -88.95, return_stop: false },
  { label: 'C', lat: 30.39, lng: -88.90, return_stop: true },
] };
const m = techRoute({ tech: multi, jobPoint: job, settings });
assert.deepEqual(m.outbound.map((l) => l.to), ['A', 'B', 'C', 'Job Site']);
assert.deepEqual(m.return.map((l) => l.to), ['C', 'A', "Kevin's Home (Kevin home)"]);

// 5. No home address -> company Home Base fallback + prompt flag
const noHome = techRoute({ tech: { id: 'kevin', display_name: 'Kevin' }, jobPoint: job, settings });
assert.equal(noHome.home_fallback, true);
assert.ok(noHome.outbound[0].from.startsWith('Company Home Base'));

// 6. MPG: personal override vs global default; fuel scales with miles
assert.deepEqual(techMpg({ truck_mpg: 14 }, settings), { mpg: 14, source: 'tech' });
assert.deepEqual(techMpg({ truck_mpg: null }, settings), { mpg: 8, source: 'global' });
const lines = [{ surface_type: 'pad', sq_ft: 1000, pressure_wash: true, soft_wash: false, grime_level: 'mild' }];
const gb = techJobBreakdown({ job: { pay_in_cash: false }, tech: gary, jobPoint: job, lines, revenue: 200, settings, chemicals: [], usage: [] });
const kb = techJobBreakdown({ job: { pay_in_cash: false }, tech: kevin, jobPoint: job, lines, revenue: 200, settings, chemicals: [], usage: [] });
assert.ok(kb.fuel_cost > gb.fuel_cost, 'Kevin fuel cost higher');
assert.ok(kb.net_profit < gb.net_profit, 'Kevin net profit lower for same revenue');
assert.equal(gb.stripe_fee, Math.round((200 * 0.029 + 0.3) * 100) / 100);
assert.ok(Math.abs(gb.fuel_cost - Math.round((gb.total_miles / 8) * 3.15 * 100) / 100) < 0.011);
const cash = techJobBreakdown({ job: { pay_in_cash: true }, tech: gary, jobPoint: job, lines, revenue: 200, settings });
assert.equal(cash.stripe_fee, 0);

// 7. Tech selection: assigned tech wins; unassigned previews signed-in tech
const accts = [gary, kevin];
assert.equal(routeTechFor({ assigned_admin_id: 'gary' }, accts, 'kevin').tech.id, 'gary');
assert.equal(routeTechFor({ assigned_admin_id: null }, accts, 'kevin').tech.id, 'kevin');
assert.equal(routeTechFor({}, accts, 'kevin').basis, 'signed_in');

// 8. Stop normalization keeps order and flags
assert.deepEqual(normalizeStops(JSON.stringify([{ label: 'x', return_stop: 'true' }])).map((s) => s.return_stop), [true]);

// 9. UI + migration wiring present
const admin = readFileSync(new URL('../wash/admin/admin-wash.js', import.meta.url), 'utf8');
for (const needle of ['jobInfoHtml(j)', 'techBreakdownHtml(j)', 'id="ta-home"', 'id="ta-mpg"', 'id="ta-add-stop"', 'Also stop here on return?', 'Add your home address in Team for personal drive/fuel math']) {
  assert.ok(admin.includes(needle), 'admin UI missing ' + needle);
}
assert.equal((admin.match(/techBreakdownHtml\(j\)/g) || []).length, 3, 'breakdown defined once + on Inbox and Jobs cards');
const mig = readFileSync(new URL('../supabase/migrations/20261223130000_pw_admin_tech_routes.sql', import.meta.url), 'utf8');
for (const col of ['home_address', 'home_lat', 'home_lng', 'pre_service_stops', 'truck_mpg']) assert.ok(mig.includes(col), col);

console.log('pw_admin_tech_routes ok');
