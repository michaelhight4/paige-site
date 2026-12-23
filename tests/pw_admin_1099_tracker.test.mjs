import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  nec1099Threshold, is1099Contractor, contractorSplitPct, w9OnFile, contractorJobPayoutCents,
  jobPayoutOverrideCents, contractor1099Summary, contractor1099Csv, jobTaxYear, DEFAULT_ADMIN_ACCOUNTS,
} from '../wash/quote-math.js';

// 1. IRS 1099-NEC thresholds by tax year
assert.equal(nec1099Threshold(2025), 600);
assert.equal(nec1099Threshold(2024), 600);
assert.equal(nec1099Threshold(2026), 2000);
assert.equal(nec1099Threshold(2027), 2100);
assert.equal(nec1099Threshold('2027'), 2100);

// 2. Defaults: Gary owner not 1099 at 100%, Kevin 1099 at [BOT-DECIDED] 70%
const gary = DEFAULT_ADMIN_ACCOUNTS.find((a) => a.id === 'gary');
const kevin = DEFAULT_ADMIN_ACCOUNTS.find((a) => a.id === 'kevin');
assert.equal(is1099Contractor(gary), false);
assert.equal(is1099Contractor(kevin), true);
assert.equal(contractorSplitPct(gary), 100);
assert.equal(contractorSplitPct(kevin), 70);
// Legacy local rows without the new columns
assert.equal(is1099Contractor({ id: 'kevin' }), true);
assert.equal(is1099Contractor({ id: 'gary' }), false);
assert.equal(contractorSplitPct({ id: 'kevin' }), 70);
// Explicit edits win
assert.equal(is1099Contractor({ id: 'kevin', is_1099_contractor: false }), false);
assert.equal(contractorSplitPct({ id: 'kevin', payout_split_pct: '65.5' }), 65.5);
assert.equal(contractorSplitPct({ id: 'kevin', payout_split_pct: 150 }), 100);

const k70 = { ...kevin, payout_split_pct: 70 };
const mk = (id, extra) => ({ id, assigned_admin_id: 'kevin', req_name: `Cust ${id}`, req_address: '1 Main St, Gulfport, MS', status: 'paid', amount_paid_cents: 0, ...extra });

// 3. Split % math
assert.equal(contractorJobPayoutCents(mk('a', { amount_paid_cents: 61200 }), k70), 42840);
assert.equal(contractorJobPayoutCents(mk('b', { amount_paid_cents: 28500 }), { ...kevin, payout_split_pct: 60 }), 17100);
assert.equal(contractorJobPayoutCents(mk('c', { amount_paid_cents: 10001 }), { ...kevin, payout_split_pct: 33.33 }), 3333);

// 4. Per-job override
assert.equal(contractorJobPayoutCents(mk('d', { amount_paid_cents: 61200, contractor_payout_cents: 50000 }), k70), 50000);
assert.equal(contractorJobPayoutCents(mk('e', { amount_paid_cents: 61200, contractor_payout_cents: 0 }), k70), 0);
assert.equal(contractorJobPayoutCents(mk('f', { amount_paid_cents: 61200, contractor_payout_cents: null }), k70), 42840);
assert.equal(jobPayoutOverrideCents({ contractor_payout_cents: '' }), null);

// 5. Tax year uses completed_at (Central Time)
assert.equal(jobTaxYear({ completed_at: '2027-01-01T03:00:00Z', scheduled_date: '2027-01-02' }), 2026); // 9 PM CT Dec 31
assert.equal(jobTaxYear({ scheduled_date: '2025-06-01' }), 2025);

const jobs = [
  mk('j1', { amount_paid_cents: 100000, completed_at: '2026-03-10T15:00:00-05:00' }),           // 700.00
  mk('j2', { amount_paid_cents: 200000, completed_at: '2026-11-15T16:30:00-06:00', contractor_payout_cents: 150000 }), // override 1500.00
  mk('j3', { amount_paid_cents: 50000, status: 'payment_not_collected', completed_at: '2026-12-12T15:00:00-06:00' }), // partial 350.00
  mk('j4', { amount_paid_cents: 90000, status: 'cancelled', completed_at: '2026-05-01T12:00:00-05:00' }), // excluded
  mk('j5', { amount_paid_cents: 0, status: 'scheduled', scheduled_date: '2026-12-30' }), // nothing collected
  mk('j6', { amount_paid_cents: 80000, completed_at: '2025-08-01T12:00:00-05:00' }), // other year
  mk('j7', { amount_paid_cents: 80000, completed_at: '2026-08-01T12:00:00-05:00', assigned_admin_id: 'gary' }), // other tech
];
const s26 = contractor1099Summary(k70, jobs, 2026);
assert.equal(s26.paid_jobs_count, 3);
assert.equal(s26.gross_collected_cents, 350000);
assert.equal(s26.ytd_payout_cents, 70000 + 150000 + 35000);
assert.equal(s26.threshold_dollars, 2000);
assert.equal(s26.required, true);
assert.equal(s26.status_label, '1099-NEC Required');
assert.equal(s26.jobs[0].job.id, 'j1');

// 6. Threshold status per year
const small = [mk('s1', { amount_paid_cents: 100000, completed_at: '2025-03-10T15:00:00-05:00' })]; // payout 700
const s25 = contractor1099Summary(k70, small, 2025);
assert.equal(s25.threshold_dollars, 600);
assert.equal(s25.status_label, '1099-NEC Required');
const mid = [mk('m1', { amount_paid_cents: 250000, completed_at: '2026-03-10T15:00:00-05:00' })]; // payout 1750
const m26 = contractor1099Summary(k70, mid, 2026);
assert.equal(m26.ytd_payout_cents, 175000);
assert.equal(m26.required, false);
assert.equal(m26.status_label, 'Under $2,000');
assert.equal(m26.remaining_cents, 25000);
const big27 = [mk('b1', { amount_paid_cents: 300000, completed_at: '2027-03-10T15:00:00-05:00' })]; // payout 2100 exactly
const b27 = contractor1099Summary(k70, big27, 2027);
assert.equal(b27.ytd_payout_cents, 210000);
assert.equal(b27.threshold_dollars, 2100);
assert.equal(b27.status_label, '1099-NEC Required');
const under27 = contractor1099Summary(k70, [mk('b2', { amount_paid_cents: 290000, completed_at: '2027-03-10T15:00:00-05:00' })], 2027);
assert.equal(under27.status_label, 'Under $2,100');

// 7. W-9 badge
assert.equal(w9OnFile(kevin), false);
assert.equal(contractor1099Summary(kevin, jobs, 2026).w9_label, 'W-9 needed');
assert.equal(contractor1099Summary({ ...kevin, w9_on_file: true }, jobs, 2026).w9_label, 'W-9 on file');

// 8. CSV export rows
const csv = contractor1099Csv(k70, jobs, 2026);
const lines = csv.split('\n');
assert.ok(lines.some((l) => l.startsWith('"Tax Year","2026"')));
assert.ok(lines.some((l) => l.startsWith('"Contractor","Kevin"')));
assert.ok(lines.some((l) => l.startsWith('"W-9 Status","W-9 needed"')));
assert.ok(lines.some((l) => l.startsWith('"YTD 1099 Payout","2550.00"')));
assert.ok(lines.some((l) => l.startsWith('"1099-NEC Threshold","2000.00"')));
const headerIdx = lines.findIndex((l) => l.startsWith('"Job Date","Customer"'));
assert.ok(headerIdx > 0);
const itemRows = lines.slice(headerIdx + 1).filter((l) => /^"\d{4}-\d{2}-\d{2}",/.test(l));
assert.equal(itemRows.length, 3);
assert.ok(itemRows[1].includes(',"Yes","1500.00"'), itemRows[1]);
assert.ok(itemRows[0].includes('"700.00"'));
assert.ok(lines.some((l) => l.startsWith('"Totals",') && l.endsWith(',"2550.00"')));
// CSV escaping of commas in names
const csvComma = contractor1099Csv(k70, [mk('c1', { req_name: 'Smith, John', amount_paid_cents: 10000, completed_at: '2026-02-01T12:00:00-06:00' })], 2026);
assert.ok(csvComma.includes('"Smith, John"'));

// 9. Migration + UI wiring checks
const mig = readFileSync(new URL('../supabase/migrations/20261223140000_pw_admin_1099_tracker.sql', import.meta.url), 'utf8');
for (const needle of ['add column if not exists is_1099_contractor boolean not null default false', 'add column if not exists payout_split_pct numeric(5,2) not null default 100.00', 'add column if not exists w9_on_file boolean not null default false', "set is_1099_contractor = true where id = 'kevin'", "set payout_split_pct = 70.00 where id = 'kevin'", 'add column if not exists contractor_payout_cents integer', 'home_address = case when p ? \'home_address\'', 'pre_service_stops = case when p ? \'pre_service_stops\'', '[BOT-DECIDED]']) {
  assert.ok(mig.includes(needle), `migration missing: ${needle}`);
}
const ui = readFileSync(new URL('../wash/admin/admin-wash.js', import.meta.url), 'utf8');
for (const needle of ['Year-to-Date 1099 Contractor Payouts', 'Export 1099 CSV', 'id="ta-1099"', 'id="ta-w9"', 'id="ta-split"', 'contractorPayoutHtml(j)', 'bindContractorPayouts();']) {
  assert.ok(ui.includes(needle), `admin UI missing: ${needle}`);
}
assert.ok(!/paige industries|paigegames\.net/i.test(ui.slice(ui.indexOf('YTD 1099 CONTRACTOR'))));

console.log('pw_admin_1099_tracker: all assertions passed');
