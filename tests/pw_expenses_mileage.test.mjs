import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_SETTINGS, stripeProcessingFee, yearExpenseRollup, yearMileageRollup,
  jobTripMiles, jobOdometerMiles, dollarsToCents, expensesYearCsv, mileageYearCsv,
  IRS_MILEAGE_RATE, roundTripMiles, money,
} from '../wash/quote-math.js';

const jobs = [
  {
    id: 'paid-card', status: 'paid', scheduled_date: '2026-11-15', paid_at: '2026-11-15T18:00:00-06:00',
    amount_paid_cents: 61200, pay_in_cash: false, req_name: 'Ava Martin', req_address: '412 Courthouse Rd, Gulfport, MS',
    client_id: 'c1',
  },
  {
    id: 'partial-cash', status: 'payment_not_collected', scheduled_date: '2026-12-12',
    amount_paid_cents: 5000, pay_in_cash: true, req_name: 'Ava Martin', req_address: '412 Courthouse Rd, Gulfport, MS',
    client_id: 'c1', completed_at: '2026-12-12T16:00:00-06:00',
  },
  {
    id: 'sched', status: 'scheduled', scheduled_date: '2026-12-19', amount_paid_cents: 0,
    req_name: 'Ben Carter', req_address: '88 Howard Ave, Biloxi, MS', client_id: 'c2',
  },
  {
    id: 'next-year', status: 'scheduled', scheduled_date: '2027-07-17', amount_paid_cents: 0,
    req_name: 'Ava Martin', req_address: '412 Courthouse Rd, Gulfport, MS', client_id: 'c1',
  },
  {
    id: 'cancelled', status: 'cancelled', scheduled_date: '2026-10-01', amount_paid_cents: 0,
    req_name: 'Chris Nguyen', req_address: '15 Porter Ave, Ocean Springs, MS', client_id: 'c3',
  },
];

const expenses = [
  { id: 'e1', category: 'gas', amount_cents: 8450, card_used: 'Business Visa •••• 1234', notes: 'Truck fill-up', expense_at: '2026-03-04T14:20:00-06:00' },
  { id: 'e2', category: 'repairs', amount_cents: 12600, card_used: 'Personal Debit', notes: 'Hose reel', expense_at: '2026-06-18T09:05:00-06:00' },
  { id: 'e3', category: 'tools', amount_cents: 7999, card_used: 'Cash', notes: 'Surface cleaner', expense_at: '2026-08-02T11:40:00-06:00' },
  { id: 'e4', category: 'chemicals', amount_cents: 5400, card_used: 'Business Visa •••• 1234', notes: 'SH refill', expense_at: '2026-09-21T08:15:00-06:00' },
  { id: 'e5', category: 'other', amount_cents: 2200, card_used: 'Cash', notes: 'Dump fee', expense_at: '2026-11-09T17:30:00-06:00' },
  { id: 'e6', category: 'gas', amount_cents: 5000, card_used: 'Cash', notes: 'Prior year', expense_at: '2025-12-30T10:00:00-06:00' },
];

const rollup = yearExpenseRollup({ jobs, expenses, year: 2026 });
assert.equal(rollup.grossRevenue, 662);
assert.equal(rollup.stripeFees, stripeProcessingFee(612, false));
assert.equal(rollup.byCategory.gas, 84.5);
assert.equal(rollup.byCategory.repairs, 126);
assert.equal(rollup.byCategory.tools, 79.99);
assert.equal(rollup.byCategory.chemicals, 54);
assert.equal(rollup.byCategory.other, 22);
assert.equal(rollup.totalExpenses, 366.49);
assert.equal(rollup.netProfit, money(662 - stripeProcessingFee(612, false) - 366.49));
assert.equal(rollup.marginPct, money((rollup.netProfit / 662) * 100));
assert.equal(rollup.monthly[3], 84.5);
assert.equal(rollup.monthly[11], 22);
assert.equal(rollup.expenseCount, 5);
assert.equal(yearExpenseRollup({ jobs, expenses, year: 2025 }).totalExpenses, 50);
assert.equal(yearExpenseRollup({ jobs, expenses, year: 2025 }).grossRevenue, 0);

assert.equal(dollarsToCents('42.50'), 4250);
assert.equal(dollarsToCents(-1), null);

const clients = [
  { id: 'c1', name: 'Ava Martin', address: '412 Courthouse Rd, Gulfport, MS', lat: 30.3674, lng: -89.0928, round_trip_miles: 4 },
  { id: 'c2', name: 'Ben Carter', address: '88 Howard Ave, Biloxi, MS', lat: 30.3960, lng: -88.8853, round_trip_miles: 18 },
  { id: 'c3', name: 'Chris Nguyen', address: '15 Porter Ave, Ocean Springs, MS', lat: 30.4113, lng: -88.8278, round_trip_miles: 22 },
];

const estimated = jobTripMiles(jobs[2], clients[1], DEFAULT_SETTINGS);
assert.equal(estimated.source, 'estimated');
assert.equal(estimated.miles, roundTripMiles({ lat: DEFAULT_SETTINGS.home_lat, lng: DEFAULT_SETTINGS.home_lng }, clients[1]));

const odoJob = { ...jobs[0], actuals: { actual_miles: 11.4 } };
assert.equal(jobOdometerMiles(odoJob), 11.4);
assert.equal(jobTripMiles(odoJob, clients[0], DEFAULT_SETTINGS).source, 'odometer');
assert.equal(jobTripMiles(odoJob, clients[0], DEFAULT_SETTINGS).miles, 11.4);

const mileage = yearMileageRollup({ jobs, clients, settings: DEFAULT_SETTINGS, year: 2026 });
assert.equal(mileage.tripCount, 3);
assert.equal(mileage.mpg, 8);
assert.equal(mileage.irsRate, IRS_MILEAGE_RATE);
const expectedMiles = [
  jobTripMiles(jobs[0], clients[0], DEFAULT_SETTINGS).miles,
  jobTripMiles(jobs[1], clients[0], DEFAULT_SETTINGS).miles,
  jobTripMiles(jobs[2], clients[1], DEFAULT_SETTINGS).miles,
].reduce((a, b) => a + b, 0);
assert.equal(mileage.totalMiles, Math.round(expectedMiles * 100) / 100);
assert.equal(mileage.gallons, Math.round((mileage.totalMiles / 8) * 100) / 100);
assert.equal(mileage.irsDeduction, Math.round(mileage.totalMiles * 0.7 * 100) / 100);
assert.equal(yearMileageRollup({ jobs, clients, settings: DEFAULT_SETTINGS, year: 2027 }).tripCount, 1);
assert.equal(yearMileageRollup({
  jobs: [{ ...jobs[0], actuals: { actual_miles: 20 } }, jobs[1], jobs[2]],
  clients, settings: DEFAULT_SETTINGS, year: 2026,
}).trips.find((t) => t.job.id === 'paid-card').miles, 20);

const expenseCsv = expensesYearCsv(expenses, 2026);
assert.match(expenseCsv, /Date & Time \(CT\)/);
assert.match(expenseCsv, /Business Visa/);
assert.doesNotMatch(expenseCsv, /Prior year/);
const mileCsv = mileageYearCsv(mileage.trips, '123 Home Base, Gulfport, MS');
assert.match(mileCsv, /Start Address/);
assert.match(mileCsv, /123 Home Base, Gulfport, MS/);
assert.match(mileCsv, /Water Works job travel/);

const admin = readFileSync(new URL('../wash/admin/index.html', import.meta.url), 'utf8');
const adminJs = readFileSync(new URL('../wash/admin/admin-wash.js', import.meta.url), 'utf8');
const store = readFileSync(new URL('../wash/store.js', import.meta.url), 'utf8');
assert.match(admin, /data-tab="expenses"/);
assert.match(adminJs, /Expenses & Year Breakdown|function expenses/);
assert.match(adminJs, /Export Year CSV/);
assert.match(adminJs, /Export Mileage Log CSV/);
assert.match(adminJs, /Add Expense/);
assert.match(adminJs, /datetime-local/);
assert.match(adminJs, /Geocode/);
assert.match(adminJs, /home_lat/);
assert.match(store, /pw_expenses/);
assert.match(store, /addExpense/);
assert.match(store, /deleteExpense/);
assert.match(store, /geocodeAddress/);

console.log('pw_expenses_mileage ok');
