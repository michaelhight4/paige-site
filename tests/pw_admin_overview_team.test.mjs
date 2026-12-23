import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_ADMIN_ACCOUNTS, DEFAULT_SETTINGS, DEFAULT_RATES, DEFAULT_CHEMICALS, DEFAULT_USAGE,
  overviewRollup, isCustomerReturning, stripeProcessingFee, money,
} from '../wash/quote-math.js';

// 1. Pre-seeded internal accounts (Gary + Kevin)
assert.equal(DEFAULT_ADMIN_ACCOUNTS.length, 2);
assert.equal(DEFAULT_ADMIN_ACCOUNTS[0].id, 'gary');
assert.equal(DEFAULT_ADMIN_ACCOUNTS[0].display_name, 'Gary');
assert.equal(DEFAULT_ADMIN_ACCOUNTS[1].id, 'kevin');
assert.equal(DEFAULT_ADMIN_ACCOUNTS[1].display_name, 'Kevin');

// 2. Returning customer rule: only returning once >= 1 completed job (status === 'paid' or completed_at != null)
const jCompleted = { id: 'j1', client_id: 'c1', req_phone: '228-555-0101', req_address: '412 Courthouse Rd, Gulfport, MS', status: 'paid', completed_at: '2026-11-15T16:00:00Z' };
const jRepeat = { id: 'j2', client_id: 'c1', req_phone: '228-555-0101', req_address: '412 Courthouse Rd, Gulfport, MS', status: 'scheduled' };
const jFirstTime = { id: 'j3', client_id: 'c2', req_phone: '228-555-0199', req_address: '1512 45th Ave, Gulfport, MS', status: 'pending_review' };
assert.equal(isCustomerReturning(jRepeat, [jCompleted, jRepeat, jFirstTime]), true);
assert.equal(isCustomerReturning(jFirstTime, [jCompleted, jRepeat, jFirstTime]), false);

// 3. Overview rollup combined + per-person breakdown (Gary, Kevin, Unassigned)
const clients = [
  { id: 'c1', round_trip_miles: 16, lat: 30.3674, lng: -89.0928, surfaces: [{ surface_type: 'pad', sq_ft: 1000, default_grime: 'mild' }] },
];
const jobs = [
  {
    id: 'j-gary-paid', client_id: 'c1', status: 'paid', completed_at: '2026-12-20T15:00:00Z',
    scheduled_date: '2026-12-20', quoted_total: 200, amount_paid_cents: 20000, pay_in_cash: false,
    req_services: [{ surface_type: 'pad', pressure_wash: true, soft_wash: false, sq_ft: 1000 }],
    assigned_admin_id: 'gary', assigned_admin_name: 'Gary',
  },
  {
    id: 'j-kevin-sched', client_id: 'c1', status: 'scheduled',
    scheduled_date: '2026-12-23', quoted_total: 300, amount_paid_cents: 0, pay_in_cash: true,
    req_services: [{ surface_type: 'roof', pressure_wash: false, soft_wash: true, sq_ft: 1500 }],
    assigned_admin_id: 'kevin', assigned_admin_name: 'Kevin',
  },
  {
    id: 'j-unassigned-quote', client_id: null, status: 'pending_review',
    preferred_date: '2026-12-24', quoted_total: 150, amount_paid_cents: 0, pay_in_cash: false,
    req_services: [{ surface_type: 'pad', pressure_wash: true, soft_wash: false, sq_ft: 1000 }],
    assigned_admin_id: null, assigned_admin_name: null,
  },
];

const rollup = overviewRollup({
  jobs, clients, accounts: DEFAULT_ADMIN_ACCOUNTS,
  settings: DEFAULT_SETTINGS, chemicals: DEFAULT_CHEMICALS, usage: DEFAULT_USAGE, rates: DEFAULT_RATES,
  today: '2026-12-23',
});

assert.equal(rollup.combined.quotesCount, 1);
assert.equal(rollup.combined.scheduledCount, 1);
assert.equal(rollup.combined.completedCount, 1);
assert.equal(rollup.combined.grossRevenue, 650);
// Classic Wash jobs have $0 chem; Roof Soft Wash has > $0 chem
assert.ok(rollup.combined.chemCost > 0);
// Stripe fees: $200 card + $150 card (Kevin's $300 is cash -> $0 Stripe)
assert.equal(rollup.combined.stripeFees, money(stripeProcessingFee(200, false) + stripeProcessingFee(150, false)));
assert.equal(rollup.combined.netProfit, money(rollup.combined.grossRevenue - rollup.combined.totalCosts));

const gary = rollup.people.find((p) => p.id === 'gary');
const kevin = rollup.people.find((p) => p.id === 'kevin');
const unassigned = rollup.people.find((p) => p.id === 'unassigned');
assert.equal(gary.completedCount, 1);
assert.equal(gary.grossRevenue, 200);
assert.equal(gary.chemCost, 0); // Classic Wash = $0 chem!
assert.equal(kevin.scheduledCount, 1);
assert.equal(kevin.grossRevenue, 300);
assert.equal(kevin.stripeFees, 0); // Cash job = $0 Stripe fee!
assert.equal(unassigned.quotesCount, 1);
assert.equal(unassigned.grossRevenue, 150);

// 4. Static checks on admin HTML & migration
const adminHtml = readFileSync(new URL('../wash/admin/index.html', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20261223120000_pw_admin_accounts_and_fixes.sql', import.meta.url), 'utf8');
assert.match(adminHtml, /data-tab="overview"/);
assert.match(adminHtml, /data-tab="team"/);
assert.match(adminHtml, /Because your home is the center of your universe./);
assert.doesNotMatch(adminHtml, /Paige Industries|paigegames.net/);
assert.match(migration, /wash_admin_accounts/);
assert.match(migration, /assigned_admin_id/);
assert.match(migration, /'gary'/);
assert.match(migration, /'kevin'/);

console.log('pw_admin_overview_team ok');
