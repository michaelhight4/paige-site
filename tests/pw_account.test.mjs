import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  canEditUpcomingJob, groupJobsByDate, splitAccountJobs, canScheduleFromAccount, formatAccountDate,
  jobBalanceDueCents, nextFridayDate, isCompletedUnpaidJob,
} from '../wash/quote-math.js';

const far = canEditUpcomingJob(
  { scheduled_date: '2027-07-17', scheduled_time: '09:00' },
  new Date('2027-07-10T09:00:00'),
);
assert.equal(far.ok, true);
assert.ok(far.hours >= 72);

const locked = canEditUpcomingJob(
  { scheduled_date: '2027-07-17', scheduled_time: '09:00' },
  new Date('2027-07-15T10:00:00'),
);
assert.equal(locked.ok, false);
assert.match(locked.reason, /Within 3 days of your visit/);
assert.match(locked.reason, /228-383-7645/);

const exact = canEditUpcomingJob(
  { preferred_date: '2027-07-17', scheduled_time: '09:00' },
  new Date('2027-07-14T09:00:00'),
);
assert.equal(exact.ok, true);

const jobs = [
  { job_id: 'a', scheduled_date: '2027-07-17', status: 'scheduled' },
  { job_id: 'b', preferred_date: '2027-07-17', status: 'pending_review' },
  { job_id: 'c', scheduled_date: '2027-12-18', status: 'scheduled' },
  { job_id: 'd', scheduled_date: '2026-11-15', status: 'paid' },
];
const grouped = groupJobsByDate(jobs);
assert.equal(grouped['2027-07-17'].length, 2);
assert.equal(grouped['2027-12-18'][0].job_id, 'c');
assert.equal(grouped['2026-11-15'][0].job_id, 'd');

const split = splitAccountJobs(jobs, '2026-12-19');
assert.deepEqual(split.future.map((j) => j.job_id), ['a', 'b', 'c']);
assert.deepEqual(split.past.map((j) => j.job_id), ['d']);
assert.equal(split.futureByDate['2027-07-17'].length, 2);
assert.equal(formatAccountDate('2027-07-17'), 'July 17, 2027');
assert.equal(formatAccountDate('2027-12-18'), 'December 18, 2027');

assert.equal(canScheduleFromAccount({
  has_completed_service: true, name: 'Ava Martin', phone: '2285550101', address: '412 Courthouse Rd',
}), true);
assert.equal(canScheduleFromAccount({
  has_completed_service: false, name: 'Ava Martin', phone: '2285550101', address: '412 Courthouse Rd',
}), false);
assert.equal(canScheduleFromAccount({
  has_completed_service: true, name: 'Ava Martin', phone: '', address: '412 Courthouse Rd',
}), false);

const account = readFileSync(new URL('../wash/account.html', import.meta.url), 'utf8');
const accountJs = readFileSync(new URL('../wash/account.js', import.meta.url), 'utf8');
const book = readFileSync(new URL('../wash/book.html', import.meta.url), 'utf8');
assert.match(account, /id="schedule-service"/);
assert.match(account, /Future Services/);
assert.match(account, /Past Services/);
assert.match(accountJs, /update_upcoming_job/);
assert.match(accountJs, /tos_signed_name/);
assert.match(accountJs, /submit_request/);
assert.match(accountJs, /Pay Balance Ahead of Time|pay-balance/);
assert.match(accountJs, /create_balance_payment_intent/);
assert.match(accountJs, /confirm_balance_payment/);
assert.equal(jobBalanceDueCents({ quoted_total: 250, amount_paid_cents: 5000 }), 20000);
assert.equal(nextFridayDate(new Date('2026-12-19T12:00:00')), '2026-12-25');
assert.equal(isCompletedUnpaidJob({ status: 'payment_not_collected', quoted_total: 200, amount_paid_cents: 5000 }), true);
assert.doesNotMatch(book, /id="history-list"/);
assert.doesNotMatch(account, /Paige Industries/);
assert.doesNotMatch(account, /paigegames\.net/);

console.log('pw_account ok');
