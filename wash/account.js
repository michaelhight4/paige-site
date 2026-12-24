import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, TOS_VERSION, STRIPE_PUBLISHABLE_KEY } from './config.js';
import {
  esc, moneyFmt, SURFACE_LABEL, SERVICE_LABEL, SURFACES, todayCT, buildPreEstimate, moneyRange,
  canEditUpcomingJob, splitAccountJobs, canScheduleFromAccount, formatAccountDate, jobServiceDate, jobBalanceDueCents,
} from './quote-math.js?v=11';
import { isDemoForced, portalCall, accountCall } from './store.js?v=11';
import { mountSpaceBackground } from './space-bg.js';
import { attachServiceAreaGuard, blockedSubmitMessage } from './service-area.js?v=20261224sa1';

mountSpaceBackground(document.getElementById('space-bg'));

const $ = (id) => document.getElementById(id);
const stayOnPage = new URLSearchParams(location.search).get('stay') === '1';
let sb = null;
let session = null;
let account = null;
let calMonth = todayCT().slice(0, 7);
let selectedFutureDate = '';
let selectedPastId = '';
let payJobId = '';
let payIntentId = '';
let stripe = null;
let payElements = null;
let payEl = null;

function accessToken() {
  return session?.access_token || (isDemoForced() ? 'demo' : '');
}

function profile() {
  return account?.profile || {};
}

function jobs() {
  return account?.jobs || [];
}

function bookFirstVisitUrl() {
  const p = profile();
  const q = new URLSearchParams();
  if (p.name || account?.account?.name) q.set('name', p.name || account.account.name);
  if (p.email || account?.account?.email || session?.user?.email) q.set('email', p.email || account?.account?.email || session.user.email);
  const qs = q.toString();
  return `/wash/book.html${qs ? `?${qs}` : ''}`;
}

function surfacesFromJob(job) {
  const list = job?.req_services || job?.services || [];
  return SURFACES.map((surface) => {
    const row = list.find((s) => s.surface_type === surface) || {};
    return {
      surface_type: surface,
      pressure_wash: !!(row.pressure_wash || row.service_type === 'pressure_wash'),
      soft_wash: !!(row.soft_wash || row.service_type === 'soft_wash'),
    };
  }).filter((s) => s.pressure_wash || s.soft_wash);
}

function serviceText(list) {
  return (list || []).map((s) => {
    if (s.label) return s.label;
    const surface = SURFACE_LABEL[s.surface_type] || s.surface_type || '';
    const svc = SERVICE_LABEL[s.service_type] || [s.pressure_wash && SERVICE_LABEL.pressure_wash, s.soft_wash && SERVICE_LABEL.soft_wash].filter(Boolean).join(' + ');
    const amount = s.amount != null ? ` ${moneyFmt(s.amount)}` : '';
    return `${[surface, svc].filter(Boolean).join(': ')}${amount}`.trim();
  }).filter(Boolean).join(' · ') || 'Services on file';
}

function projectedCost(job) {
  if (Number(job.quoted_total) > 0 || Number(job.total) > 0) return moneyFmt(job.adjusted_total ?? job.quoted_total ?? job.total);
  if (job.pre_estimate_low != null && job.pre_estimate_high != null) return moneyRange(job.pre_estimate_low, job.pre_estimate_high);
  const sq = Number(job.req_sqft || profile().sqft || 0);
  if (sq > 0) {
    const est = buildPreEstimate(sq, surfacesFromJob(job), false);
    if (est.combined.low || est.combined.high) return moneyRange(est.combined.low, est.combined.high);
  }
  return 'Quoted on site';
}

function lockedRateText(surface, service) {
  const row = (profile().surfaces || []).find((s) => s.surface_type === surface);
  const locked = service === 'pressure_wash' ? row?.locked_pressure_wash_price : row?.locked_soft_wash_price;
  return locked != null ? moneyFmt(locked) : '';
}

function scheduleSurfacesHtml() {
  return SURFACES.map((surface) => {
    const wash = surface === 'roof'
      ? ''
      : `<label class="check"><input type="checkbox" data-s="${surface}" data-v="pressure_wash"> ${esc(SERVICE_LABEL.pressure_wash)} <span class="svc-est" data-est="${surface}-pw"></span></label>`;
    const lockedWash = lockedRateText(surface, 'pressure_wash');
    const lockedSoft = lockedRateText(surface, 'soft_wash');
    return `<div class="surf"><h3>${esc(SURFACE_LABEL[surface])}</h3>
      ${lockedWash || lockedSoft ? `<p class="hint">Locked rate${lockedWash ? ` · PW ${esc(lockedWash)}` : ''}${lockedSoft ? ` · SW ${esc(lockedSoft)}` : ''}</p>` : ''}
      ${wash}
      <label class="check"><input type="checkbox" data-s="${surface}" data-v="soft_wash"> ${esc(surface === 'roof' ? 'Roof Soft Wash Cleaning' : 'Soft Wash add-on')} <span class="svc-est" data-est="${surface}-sw"></span></label></div>`;
  }).join('');
}

function selectedScheduleServices() {
  return SURFACES.map((surface) => ({
    surface_type: surface,
    pressure_wash: !!document.querySelector(`#sched-surfaces [data-s="${surface}"][data-v="pressure_wash"]`)?.checked,
    soft_wash: !!document.querySelector(`#sched-surfaces [data-s="${surface}"][data-v="soft_wash"]`)?.checked,
  })).filter((s) => s.pressure_wash || s.soft_wash);
}

function renderScheduleEstimate() {
  const sq = Number(profile().sqft || 0);
  const selected = selectedScheduleServices();
  const wholeHome = !!$('sched-whole-home')?.checked;
  const board = $('sched-estimate');
  if (!board) return;
  if (!(sq > 0) || !selected.length) {
    board.hidden = true;
    return;
  }
  const est = buildPreEstimate(sq, selected, wholeHome);
  board.hidden = false;
  $('sched-estimate-lines').innerHTML = est.lines.map((l) => `<p class="est-line"><span>${esc(l.label)}</span><b>${esc(moneyRange(l.low, l.high))}</b></p>`).join('');
  $('sched-combined').innerHTML = `<span>${est.discountApplied ? 'New Estimated Total' : 'Estimated Total'}</span><b class="price-pop">${esc(moneyRange(est.combined.low, est.combined.high))}</b>`;
}

function renderCalendar(futureByDate) {
  const [y, m] = calMonth.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const startPad = first.getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  $('cal-label').textContent = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first);
  let cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<b>${d}</b>`).join('');
  for (let i = 0; i < startPad; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const key = `${calMonth}-${String(d).padStart(2, '0')}`;
    const has = !!futureByDate[key];
    cells += `<button type="button" data-day="${key}" class="${has ? 'has' : ''}" aria-pressed="${selectedFutureDate === key}">${d}</button>`;
  }
  $('account-cal').innerHTML = cells;
  $('account-cal').querySelectorAll('[data-day]').forEach((btn) => {
    btn.onclick = () => openFutureDate(btn.dataset.day);
  });
}

function dateCards(groups, kind) {
  return Object.keys(groups).sort(kind === 'past' ? (a, b) => b.localeCompare(a) : undefined).map((date) => {
    const list = groups[date];
    return `<button type="button" class="date-card" data-${kind}-date="${esc(date)}">
      <b>${esc(formatAccountDate(date))}</b>
      <span>${esc(list.map((j) => j.address || '').filter(Boolean)[0] || `${list.length} visit${list.length === 1 ? '' : 's'}`)}</span>
    </button>`;
  }).join('') || `<p class="hint">${kind === 'future' ? 'No upcoming visits are on this account yet.' : 'No past services are on this account yet.'}</p>`;
}

function renderAccount() {
  const split = splitAccountJobs(jobs());
  if (!selectedFutureDate) selectedFutureDate = Object.keys(split.futureByDate).sort()[0] || '';
  if (selectedFutureDate) calMonth = selectedFutureDate.slice(0, 7);
  renderCalendar(split.futureByDate);
  $('date-jumps').innerHTML = Object.keys(split.futureByDate).sort().map((date) => `<button type="button" class="btn ghost sm" data-jump="${esc(date)}">${esc(formatAccountDate(date))}</button>`).join('');
  $('date-jumps').querySelectorAll('[data-jump]').forEach((btn) => { btn.onclick = () => openFutureDate(btn.dataset.jump); });
  $('future-cards').innerHTML = dateCards(split.futureByDate, 'future');
  $('future-cards').querySelectorAll('[data-future-date]').forEach((btn) => { btn.onclick = () => openFutureDate(btn.dataset.futureDate); });
  $('past-cards').innerHTML = dateCards(split.pastByDate, 'past');
  $('past-cards').querySelectorAll('[data-past-date]').forEach((btn) => { btn.onclick = () => openPastDate(btn.dataset.pastDate); });
  if (selectedFutureDate && split.futureByDate[selectedFutureDate]) openFutureDate(selectedFutureDate);
}

function openFutureDate(date) {
  selectedFutureDate = date;
  calMonth = date.slice(0, 7);
  const split = splitAccountJobs(jobs());
  renderCalendar(split.futureByDate);
  const list = split.futureByDate[date] || [];
  const box = $('future-detail');
  box.hidden = false;
  box.innerHTML = list.map((job) => futureDetailHtml(job)).join('') || '<p class="hint">No visit on that date.</p>';
  bindFutureDetail(list);
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function futureDetailHtml(job) {
  const gate = canEditUpcomingJob(job);
  const services = surfacesFromJob(job);
  const checks = SURFACES.map((surface) => {
    const row = services.find((s) => s.surface_type === surface) || {};
    const wash = surface === 'roof' ? '' : `<label class="check"><input type="checkbox" data-edit-s="${surface}" data-edit-v="pressure_wash" ${row.pressure_wash ? 'checked' : ''} ${gate.ok ? '' : 'disabled'}> ${esc(SERVICE_LABEL.pressure_wash)}</label>`;
    return `<div class="surf"><h3>${esc(SURFACE_LABEL[surface])}</h3>${wash}
      <label class="check"><input type="checkbox" data-edit-s="${surface}" data-edit-v="soft_wash" ${row.soft_wash ? 'checked' : ''} ${gate.ok ? '' : 'disabled'}> ${esc(surface === 'roof' ? 'Roof Soft Wash Cleaning' : SERVICE_LABEL.soft_wash)}</label></div>`;
  }).join('');
  return `<article class="history-card" data-future-job="${esc(job.job_id)}">
    <h3>${esc(formatAccountDate(jobServiceDate(job)))}</h3>
    <p class="meta">${esc(job.address || '')}</p>
    <p><b>Planned services:</b> ${esc(serviceText(job.services || job.req_services))}</p>
    <p><b>Projected cost:</b> ${esc(projectedCost(job))}</p>
    ${payBalanceButton(job)}
    ${gate.ok ? `<form class="edit-upcoming" data-edit-job="${esc(job.job_id)}">
      <p class="hint">You can edit planned services, notes, and the preferred date until 3 full days before the visit.</p>
      ${checks}
      <div class="f"><label>Preferred date</label><input data-edit-date type="date" value="${esc(jobServiceDate(job))}"></div>
      <div class="f"><label>Notes</label><textarea data-edit-notes rows="2">${esc(job.req_notes || job.notes || '')}</textarea></div>
      <p class="err" data-edit-err role="alert"></p>
      <button class="btn sm" type="submit">Save changes</button>
    </form>` : `<p class="notice"><b>${esc(gate.reason)}</b></p>`}
  </article>`;
}

function bindFutureDetail(list) {
  bindPayButtons($('future-detail'));
  $('future-detail').querySelectorAll('[data-edit-job]').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const job = list.find((j) => j.job_id === form.dataset.editJob);
      const err = form.querySelector('[data-edit-err]');
      err.textContent = '';
      const req_services = SURFACES.map((surface) => ({
        surface_type: surface,
        pressure_wash: !!form.querySelector(`[data-edit-s="${surface}"][data-edit-v="pressure_wash"]`)?.checked,
        soft_wash: !!form.querySelector(`[data-edit-s="${surface}"][data-edit-v="soft_wash"]`)?.checked,
      })).filter((s) => s.pressure_wash || s.soft_wash);
      try {
        const res = await accountCall('update_upcoming_job', {
          job_id: job.job_id,
          req_services,
          req_sqft: job.req_sqft || profile().sqft || null,
          req_notes: form.querySelector('[data-edit-notes]').value.trim(),
          preferred_date: form.querySelector('[data-edit-date]').value,
        }, accessToken());
        if (!res.ok) throw new Error(res.message || res.error || 'Could not save those changes.');
        await refreshAccount();
      } catch (ex) {
        err.textContent = ex.message || 'Could not save those changes.';
      }
    };
  });
}

function openPastDate(date) {
  const split = splitAccountJobs(jobs());
  const list = split.pastByDate[date] || [];
  selectedPastId = list[0]?.job_id || '';
  const box = $('past-detail');
  box.hidden = false;
  box.innerHTML = list.map((job) => {
    const receiptBtn = job.receipt_available || job.receipt_number
      ? `<button class="btn sm" type="button" data-receipt="${esc(job.job_id)}">View / Print Receipt</button>`
      : `<button class="btn ghost sm" type="button" data-request-receipt="${esc(job.job_id)}">Request Receipt</button>`;
    return `<article class="history-card">
      <h3>${esc(formatAccountDate(jobServiceDate(job) || date))}</h3>
      <p class="meta">${esc(job.address || '')}</p>
      <p><b>Services performed:</b> ${esc(serviceText(job.services || job.req_services))}</p>
      <p><b>Charged:</b> ${esc(moneyFmt(job.total || job.quoted_total || 0))}</p>
      ${payBalanceButton(job)}
      <div class="actions">${receiptBtn}</div>
    </article>`;
  }).join('');
  box.querySelectorAll('[data-receipt]').forEach((btn) => { btn.onclick = () => openReceipt(btn.dataset.receipt, 'receipt'); });
  box.querySelectorAll('[data-request-receipt]').forEach((btn) => { btn.onclick = () => openReceipt(btn.dataset.requestReceipt, 'request_receipt'); });
  bindPayButtons(box);
}

function payBalanceButton(job) {
  const due = jobBalanceDueCents(job);
  if (!(due > 0)) return '';
  return `<p>Balance due ${esc(moneyFmt(due / 100))}</p>
    <div class="actions"><button class="btn sm" type="button" data-pay-balance="${esc(job.job_id)}">Pay Balance Ahead of Time</button></div>`;
}

function bindPayButtons(rootEl) {
  rootEl?.querySelectorAll('[data-pay-balance]').forEach((btn) => {
    btn.onclick = () => startBalancePay(btn.dataset.payBalance);
  });
}

async function startBalancePay(jobId) {
  $('pay-balance-err').textContent = '';
  payJobId = jobId;
  try {
    const res = await accountCall('create_balance_payment_intent', { job_id: jobId }, accessToken());
    if (!res.ok) throw new Error(res.message || res.error || 'Could not start that balance payment.');
    payIntentId = res.payment_intent_id || '';
    $('pay-balance-panel').hidden = false;
    $('pay-balance-amount').textContent = `Balance due ${moneyFmt((res.amount_cents || 0) / 100)}. Pay with Card, Apple Pay, or Google Pay.`;
    const pk = STRIPE_PUBLISHABLE_KEY || res.stripe_publishable_key || '';
    if (!pk || isDemoForced() || res.demo) {
      $('pay-balance-demo').hidden = false;
      $('pay-balance-element').innerHTML = '';
      stripe = null;
    } else {
      $('pay-balance-demo').hidden = true;
      await mountBalanceElement(pk, res.client_secret, res.amount_cents);
    }
    $('pay-balance-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    $('pay-balance-err').textContent = err.message || 'Could not start that balance payment.';
    $('pay-balance-panel').hidden = false;
  }
}

async function mountBalanceElement(pk, clientSecret, amountCents) {
  if (!window.Stripe) {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://js.stripe.com/v3/';
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load Stripe.js'));
      document.head.appendChild(s);
    });
  }
  stripe = window.Stripe(pk);
  try { payEl?.unmount(); } catch { /* first mount */ }
  payElements = stripe.elements({
    mode: 'payment',
    amount: amountCents,
    currency: 'usd',
    appearance: { theme: 'night', variables: { colorPrimary: '#38bdf8' } },
  });
  payEl = payElements.create('payment', { wallets: { applePay: 'auto', googlePay: 'auto' } });
  payEl.mount('#pay-balance-element');
  payElements._clientSecret = clientSecret;
}

async function confirmBalancePay() {
  $('pay-balance-err').textContent = '';
  $('pay-balance-confirm').disabled = true;
  try {
    if (stripe && payElements?._clientSecret) {
      const { error: submitError } = await payElements.submit();
      if (submitError) throw new Error(submitError.message);
      const result = await stripe.confirmPayment({
        elements: payElements,
        clientSecret: payElements._clientSecret,
        confirmParams: { return_url: `${location.origin}/wash/account.html` },
        redirect: 'if_required',
      });
      if (result.error) throw new Error(result.error.message);
      payIntentId = result.paymentIntent?.id || payIntentId;
    }
    const res = await accountCall('confirm_balance_payment', { job_id: payJobId, payment_intent_id: payIntentId }, accessToken());
    if (!res.ok) throw new Error(res.message || res.error || 'Could not confirm that balance payment.');
    $('pay-balance-panel').hidden = true;
    await refreshAccount();
    await openReceipt(payJobId, 'receipt');
  } catch (err) {
    $('pay-balance-err').textContent = err.message || 'Could not confirm that balance payment.';
  } finally {
    $('pay-balance-confirm').disabled = false;
  }
}

function payLabel(job) {
  const code = String(job.payment_method || '').toLowerCase();
  if (code === 'apple_pay') return 'Apple Pay';
  if (code === 'google_pay') return 'Google Pay';
  if (code === 'cash') return 'Cash';
  return job.payment_method_label || 'Card';
}

function receiptItemRows(items) {
  return (items || []).map((item) => {
    const label = item.label || [SURFACE_LABEL[item.surface_type] || item.surface_type, SERVICE_LABEL[item.service_type] || item.service_type].filter(Boolean).join(' · ') || 'Service';
    const amount = item.amount != null ? moneyFmt(item.amount) : '—';
    return `<tr><td>${esc(label)}</td><td>${esc(amount)}</td></tr>`;
  }).join('') || '<tr><td>Services</td><td>—</td></tr>';
}

function renderReceipt(receipt) {
  const biz = receipt.business || {};
  const totals = receipt.totals || {};
  const pay = receipt.payment || {};
  $('receipt-body').innerHTML = `
    <p class="receipt-contact">${esc(biz.phone_label || 'Call or Text: 228-383-7645')}<br>${esc(biz.email || 'Waterworksgulfcoast@gmail.com')}</p>
    <p><b>Receipt</b> ${esc(receipt.receipt_number || '—')}<br>
    Receipt date: ${esc((receipt.receipt_date || receipt.issued_at || '').slice(0, 10) || '—')}<br>
    Service date: ${esc(receipt.job?.service_date || '—')}</p>
    <p><b>${esc(receipt.customer?.name || 'Customer')}</b><br>${esc(receipt.customer?.address || '')}</p>
    <table class="receipt-table"><thead><tr><th>Service</th><th>Amount</th></tr></thead><tbody>${receiptItemRows(receipt.items)}</tbody></table>
    <p>Amount paid: ${esc(moneyFmt((Number(totals.amount_paid_cents) || 0) / 100))}</p>
    <p>Payment method: ${esc(payLabel(pay))}</p>
    <p class="hint">${esc(receipt.footer || 'Thank you for choosing Water Works Wash and Cleaning Service.')}</p>`;
  $('receipt-dlg').showModal();
}

async function openReceipt(jobId, action) {
  $('auth-err').textContent = '';
  try {
    const res = await accountCall(action, { job_id: jobId }, accessToken());
    if (!res.ok || !res.receipt) throw new Error(res.message || res.error || 'Could not load that receipt.');
    renderReceipt(res.receipt);
    if (action === 'request_receipt') await refreshAccount();
  } catch (err) {
    $('auth-err').textContent = err.message || 'Could not load that receipt.';
  }
}

function showSignedOut() {
  $('account-signed-out').hidden = false;
  $('account-signed-in').hidden = true;
}

function showSignedIn() {
  $('account-signed-out').hidden = true;
  $('account-signed-in').hidden = false;
  $('account-email').textContent = account?.account?.email || session?.user?.email || '';
}

async function refreshAccount() {
  if (!session?.access_token && !isDemoForced()) {
    account = null;
    showSignedOut();
    return;
  }
  const data = await accountCall('history', {}, accessToken());
  if (data.is_admin === true && !stayOnPage) {
    location.replace(data.admin_redirect || '/wash/admin/');
    return;
  }
  account = data;
  if (!account.profile) {
    account.profile = {
      name: data.account?.name,
      email: data.account?.email,
      has_completed_service: (data.jobs || []).some((j) => j.status === 'paid' || (j.amount_paid_cents || 0) > 0),
    };
  }
  showSignedIn();
  renderAccount();
}

async function startAuth() {
  if (isDemoForced()) {
    $('demo-banner').hidden = false;
    await refreshAccount();
    return;
  }
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.45.4');
  sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const { data } = await sb.auth.getSession();
  session = data.session && !data.session.user?.is_anonymous ? data.session : null;
  sb.auth.onAuthStateChange(async (_event, next) => {
    session = next && !next.user?.is_anonymous ? next : null;
    if (session) {
      try { await refreshAccount(); } catch (err) { $('auth-err').textContent = err.message; }
    } else {
      account = null;
      showSignedOut();
    }
  });
  if (session) await refreshAccount();
  else showSignedOut();
}

// 35-mile service-area check on the address on file (account scheduling books at the saved address).
const scheduleArea = $('schedule-profile') ? attachServiceAreaGuard({
  fixedAddress: () => profile()?.address || '',
  noticeHost: $('schedule-profile'),
  buttons: [$('sched-submit')],
}) : null;

function openSchedule() {
  if (!canScheduleFromAccount(profile())) {
    location.href = bookFirstVisitUrl();
    return;
  }
  $('schedule-panel').hidden = false;
  $('schedule-profile').textContent = `${profile().name} · ${profile().phone} · ${profile().address}`;
  $('sched-surfaces').innerHTML = scheduleSurfacesHtml();
  $('sched-date').min = todayCT();
  renderScheduleEstimate();
  $('schedule-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('google-signin')?.addEventListener('click', async () => {
  $('auth-err').textContent = '';
  if (!sb) { $('auth-err').textContent = 'Sign-in is unavailable in demo mode.'; return; }
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/wash/account.html` },
  });
  if (error) $('auth-err').textContent = error.message;
});

$('magic-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  $('auth-err').textContent = '';
  $('magic-msg').hidden = true;
  const email = $('magic-email').value.trim();
  if (!email) { $('auth-err').textContent = 'Enter the email for your sign-in link.'; return; }
  if (!sb) { $('auth-err').textContent = 'Sign-in is unavailable in demo mode.'; return; }
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/wash/account.html` },
  });
  if (error) { $('auth-err').textContent = error.message; return; }
  $('magic-msg').hidden = false;
  $('magic-msg').textContent = 'Check your email for the Water Works sign-in link.';
});

$('sign-out')?.addEventListener('click', async () => {
  if (sb) await sb.auth.signOut();
  session = null;
  account = null;
  showSignedOut();
});
$('schedule-service')?.addEventListener('click', openSchedule);
$('cal-prev')?.addEventListener('click', () => {
  const [y, m] = calMonth.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  calMonth = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  renderCalendar(splitAccountJobs(jobs()).futureByDate);
});
$('cal-next')?.addEventListener('click', () => {
  const [y, m] = calMonth.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 1));
  calMonth = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  renderCalendar(splitAccountJobs(jobs()).futureByDate);
});
$('sched-whole-home')?.addEventListener('change', () => {
  if ($('sched-whole-home').checked) {
    document.querySelectorAll('#sched-surfaces [data-s="pad"][data-v="pressure_wash"], #sched-surfaces [data-s="home"][data-v="pressure_wash"], #sched-surfaces [data-s="roof"][data-v="soft_wash"]').forEach((el) => { el.checked = true; });
  }
  renderScheduleEstimate();
});
$('sched-surfaces')?.addEventListener('change', renderScheduleEstimate);
$('schedule-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  $('sched-err').textContent = '';
  const p = profile();
  if (!canScheduleFromAccount(p)) {
    location.href = bookFirstVisitUrl();
    return;
  }
  if ($('sched-whole-home').checked) {
    document.querySelectorAll('#sched-surfaces [data-s="pad"][data-v="pressure_wash"], #sched-surfaces [data-s="home"][data-v="pressure_wash"], #sched-surfaces [data-s="roof"][data-v="soft_wash"]').forEach((el) => { el.checked = true; });
  }
  const services = selectedScheduleServices();
  if (!services.length) { $('sched-err').textContent = 'Pick at least one service.'; return; }
  if (!$('sched-date').value) { $('sched-err').textContent = 'Pick a preferred date.'; return; }
  if (scheduleArea) {
    const area = await scheduleArea.guard(p.address);
    if (area?.status === 'non_serviceable') {
      $('sched-err').textContent = blockedSubmitMessage(area);
      $('sched-submit').disabled = true;
      $('sched-submit').classList.add('ww-sa-blocked');
      return;
    }
  }
  const sq = Number(p.sqft || 0);
  const est = sq > 0 ? buildPreEstimate(sq, services, !!$('sched-whole-home').checked) : { combined: { low: 0, high: 0 } };
  $('sched-submit').disabled = true;
  try {
    const res = await portalCall('submit_request', {
      request_type: 'repeat_booking',
      service_id: p.service_id || null,
      name: p.name,
      phone: p.phone,
      email: p.email || account?.account?.email || session?.user?.email || '',
      address: p.address,
      services,
      notes: $('sched-notes').value.trim(),
      sq_ft: sq || null,
      sqft: sq || null,
      pre_estimate_low: est.combined.low,
      pre_estimate_high: est.combined.high,
      preferred_date: $('sched-date').value,
      pay_in_cash: false,
      quoted_total: 0,
      card_on_file: false,
      tos_accepted: true,
      tos_signed_name: p.tos_signed_name || p.tos_signature_name || p.name,
      tos_signature_name: p.tos_signature_name || p.tos_signed_name || p.name,
      tos_accepted_at: new Date().toISOString(),
      tos_version: TOS_VERSION,
    }, accessToken());
    if (!res.ok) throw new Error(res.error || 'Could not save the visit.');
    $('schedule-form').reset();
    $('schedule-panel').hidden = true;
    await refreshAccount();
  } catch (err) {
    $('sched-err').textContent = err.message || 'Could not save the visit.';
  } finally {
    $('sched-submit').disabled = !!scheduleArea?.isBlocked();
  }
});
$('pay-balance-confirm')?.addEventListener('click', () => { confirmBalancePay(); });
$('pay-balance-cancel')?.addEventListener('click', () => { $('pay-balance-panel').hidden = true; });
$('print-receipt')?.addEventListener('click', () => window.print());

startAuth().catch((err) => {
  $('auth-err').textContent = err.message || 'Could not start customer sign-in.';
});
