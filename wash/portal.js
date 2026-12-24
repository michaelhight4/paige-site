import { STRIPE_PUBLISHABLE_KEY, TOS_VERSION, BUSINESS_NAME, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';
import { esc, moneyFmt, SURFACE_LABEL, SERVICE_LABEL, SURFACES, todayCT, buildPreEstimate, moneyRange, previewServiceRange, isConfirmedReturning, requiresFirstVisitDeposit, bookingRequiresOnlineCard } from './quote-math.js?v=10';
import { isDemoForced, portalCall, setupIntentCall, accountCall } from './store.js?v=10';
import { lookupProperty, hasPropertyIntel, MIN_LOOKUP_CHARS } from './property-lookup.js?v=10';
import { mountSpaceBackground } from './space-bg.js';
import { attachServiceAreaGuard, blockedSubmitMessage } from './service-area.js?v=20261224sa1';

mountSpaceBackground(document.getElementById('space-bg'));

const $ = (id) => document.getElementById(id);
const started = Date.now();
const stayOnPage = new URLSearchParams(location.search).get('stay') === '1';
let mode = 'first';
let lookup = null;
let returningConfirmed = false;
let stripe = null;
let elements = null;
let paymentEl = null;
let expressEl = null;
let stripeReady = false;
let sb = null;
let session = null;
let account = null;
let propertyIntel = null;
let propertyIntelAddress = '';
let propertyLookupTimer = 0;
let propertyLookupSeq = 0;

function accessToken() {
  return session?.access_token || '';
}

function currentSqft() {
  return Number($('sqft')?.value || 0);
}

function currentEstimate() {
  return buildPreEstimate(currentSqft(), selectedServices(), !!$('whole-home')?.checked);
}

function discountRange(low, high) {
  return `-$${Math.round(low)} – -$${Math.round(high)}`;
}

function estimateNote(est) {
  if (!est.sqft || (!est.lines.length && !est.wholeHome)) return '';
  const lines = est.lines.map((l) => `${l.label} ${moneyRange(l.low, l.high)}`).join('; ');
  const discount = est.discountApplied ? ` · ${est.discountLabel} ${discountRange(est.discount.low, est.discount.high)}` : '';
  const totalLabel = est.discountApplied ? 'New Estimated Total' : 'Estimated Total';
  return `Pre-estimate: ${est.sqft} sq ft · Subtotal ${moneyRange(est.subtotal.low, est.subtotal.high)}${discount} · ${totalLabel} ${moneyRange(est.combined.low, est.combined.high)}${lines ? ` · ${lines}` : ''}`;
}

function renderEstimate() {
  const board = $('estimate-board');
  const linesEl = $('estimate-lines');
  const combinedEl = $('combined-est');
  if (!board || !linesEl || !combinedEl) return;
  const sq = currentSqft();
  const selected = selectedServices();
  const wholeHome = !!$('whole-home')?.checked;
  document.querySelectorAll('[data-est]').forEach((el) => {
    if (!(sq > 0)) { el.textContent = ''; return; }
    const range = previewServiceRange(sq, el.dataset.s, el.dataset.v, selected, wholeHome);
    el.textContent = moneyRange(range.low, range.high);
  });
  const est = currentEstimate();
  if (!(sq > 0) || !est.lines.length) {
    board.hidden = true;
    return;
  }
  board.hidden = false;
  const rows = est.lines.map((l) => `<p class="est-line"><span>${esc(l.label)}</span><b>${esc(moneyRange(l.low, l.high))}</b></p>`);
  rows.push(`<p class="est-line est-subtotal"><span>Subtotal</span><b>${esc(moneyRange(est.subtotal.low, est.subtotal.high))}</b></p>`);
  if (est.discountApplied) {
    rows.push(`<p class="est-line est-discount"><span>${esc(est.discountLabel)}</span><b>${esc(discountRange(est.discount.low, est.discount.high))}</b></p>`);
  }
  linesEl.innerHTML = rows.join('');
  const totalLabel = est.discountApplied ? 'New Estimated Total' : 'Estimated Total';
  combinedEl.innerHTML = `<span>${esc(totalLabel)}</span><b class="price-pop">${esc(moneyRange(est.combined.low, est.combined.high))}</b>`;
}

function surfacesHtml(repeat) {
  return SURFACES.map((surface) => {
    const locked = lookup?.surfaces?.find((s) => s.surface_type === surface);
    const extra = repeat && locked
      ? `<p class="hint">${esc(String(locked.sq_ft || '—'))} sq ft · PW ${locked.locked_pressure_wash_price != null ? moneyFmt(locked.locked_pressure_wash_price) : '—'} · SW ${locked.locked_soft_wash_price != null ? moneyFmt(locked.locked_soft_wash_price) : '—'}</p>`
      : '';
    const wash = surface === 'roof'
      ? ''
      : `<label class="check"><input type="checkbox" data-s="${surface}" data-v="pressure_wash"> ${esc(SERVICE_LABEL.pressure_wash)} <span class="svc-est" data-est data-s="${surface}" data-v="pressure_wash"></span></label>`;
    return `<div class="surf"><h3>${esc(SURFACE_LABEL[surface])}</h3>${extra}
      ${wash}
      <label class="check"><input type="checkbox" data-s="${surface}" data-v="soft_wash"> ${esc(surface === 'roof' ? 'Roof Soft Wash Cleaning' : SERVICE_LABEL.soft_wash)} <span class="svc-est" data-est data-s="${surface}" data-v="soft_wash"></span></label></div>`;
  }).join('');
}

function selectedServices() {
  return SURFACES.map((surface) => ({
    surface_type: surface,
    pressure_wash: !!document.querySelector(`[data-s="${surface}"][data-v="pressure_wash"]`)?.checked,
    soft_wash: !!document.querySelector(`[data-s="${surface}"][data-v="soft_wash"]`)?.checked,
  })).filter((s) => s.pressure_wash || s.soft_wash);
}

function applyLastServices(list) {
  for (const s of list || []) {
    if (s.pressure_wash) {
      const el = document.querySelector(`[data-s="${s.surface_type}"][data-v="pressure_wash"]`);
      if (el) el.checked = true;
    }
    if (s.soft_wash) {
      const el = document.querySelector(`[data-s="${s.surface_type}"][data-v="soft_wash"]`);
      if (el) el.checked = true;
    }
  }
}

function wantsRepeatView() {
  return new URLSearchParams(location.search).get('repeat') === '1';
}

function prefillFromQuery() {
  const params = new URLSearchParams(location.search);
  if (params.get('name') && $('name') && !$('name').value) $('name').value = params.get('name');
  if (params.get('email') && $('email') && !$('email').value) $('email').value = params.get('email');
}

function setMode(next) {
  mode = next;
  $('mode-first').setAttribute('aria-pressed', String(mode === 'first'));
  $('mode-repeat').setAttribute('aria-pressed', String(mode === 'repeat'));
  $('lookup').hidden = mode !== 'repeat';
  $('first-fields').hidden = false;
  $('deposit-box').hidden = !requiresFirstVisitDeposit(returningConfirmed);
  $('repeat-pay').hidden = requiresFirstVisitDeposit(returningConfirmed);
  $('surfaces').innerHTML = surfacesHtml(mode === 'repeat' && returningConfirmed);
  if (lookup?.last_services) applyLastServices(lookup.last_services);
  updatePayUi();
  renderEstimate();
}

function payMethod() {
  return document.querySelector('input[name=pay]:checked')?.value || 'card';
}

function isRepeatBooking() {
  return returningConfirmed === true;
}

function needsCard() {
  return bookingRequiresOnlineCard({ returningConfirmed, payInCash: payMethod() === 'cash' });
}

function updatePayUi() {
  const cash = payMethod() === 'cash';
  $('cash-note').hidden = !cash;
  $('cash-ok-row').hidden = !cash;
  $('card-wrap').hidden = !needsCard();
  $('submit-btn').textContent = needsCard()
    ? (isRepeatBooking() ? 'Save booking and card on file' : 'Pay $25 deposit and save booking')
    : 'Send cash booking request';
}

async function mountStripe() {
  const cfg = await portalCall('public_config', {});
  if (cfg?.demo) $('demo-banner').hidden = false;
  const pk = STRIPE_PUBLISHABLE_KEY || cfg?.stripe_publishable_key || '';
  if (!pk || isDemoForced() || cfg?.demo) {
    $('demo-card').hidden = false;
    $('card-element').hidden = true;
    if ($('express-checkout')) $('express-checkout').hidden = true;
    if ($('stripe-preview-note')) $('stripe-preview-note').hidden = false;
    stripeReady = false;
    return;
  }
  await loadStripeJs();
  stripe = window.Stripe(pk);
  mountWalletElements();
  stripeReady = true;
}

function mountWalletElements() {
  try { paymentEl?.unmount(); } catch { /* first mount */ }
  try { expressEl?.unmount(); } catch { /* first mount */ }
  const firstVisit = !isRepeatBooking();
  elements = stripe.elements({
    mode: firstVisit ? 'payment' : 'setup',
    amount: firstVisit ? 2500 : undefined,
    currency: 'usd',
    setupFutureUsage: 'off_session',
    appearance: { theme: 'night', variables: { colorPrimary: '#38bdf8' } },
  });
  paymentEl = elements.create('payment', {
    wallets: { applePay: 'auto', googlePay: 'auto' },
  });
  paymentEl.mount('#card-element');
  if ($('express-checkout')) {
    expressEl = elements.create('expressCheckout', {
      paymentMethods: { applePay: 'auto', googlePay: 'auto' },
    });
    expressEl.mount('#express-checkout');
    expressEl.on('confirm', async () => {
      $('book-form').requestSubmit();
    });
  }
}

function loadStripeJs() {
  if (window.Stripe) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://js.stripe.com/v3/';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load Stripe.js'));
    document.head.appendChild(s);
  });
}

function demoCardPayload() {
  const pan = String($('demo-pan').value || '').replace(/\D/g, '');
  const last4 = pan.slice(-4);
  const mm = Number($('demo-exp-m').value);
  const yy = Number($('demo-exp-y').value);
  if (pan.length < 12 || last4.length !== 4) throw new Error('Enter a demo card number. Only the last 4 digits are kept.');
  if (!(mm >= 1 && mm <= 12) || !(yy >= 2026)) throw new Error('Enter a valid demo expiration.');
  $('demo-pan').value = '';
  $('demo-cvc').value = '';
  return { demo_last4: last4, demo_brand: pan.startsWith('5') ? 'mastercard' : 'visa', demo_exp_month: mm, demo_exp_year: yy };
}

async function collectCard(name, email, phone, address) {
  if (!needsCard()) return {};
  const setup = await setupIntentCall({
    name, email, phone, address,
    service_id: lookup?.service_id || null,
    request_type: isRepeatBooking() ? 'repeat_booking' : 'on_site_quote',
    returning: isRepeatBooking(),
    ...(stripeReady ? {} : demoCardPayload()),
  }, accessToken());
  if (stripeReady) {
    const { error: submitError } = await elements.submit();
    if (submitError) throw new Error(submitError.message);
    const confirmParams = {
      return_url: `${location.origin}/wash/book.html`,
      payment_method_data: { billing_details: { name, email: email || undefined, phone } },
    };
    const result = setup.mode === 'payment'
      ? await stripe.confirmPayment({ elements, clientSecret: setup.client_secret, confirmParams, redirect: 'if_required' })
      : await stripe.confirmSetup({ elements, clientSecret: setup.client_secret, confirmParams, redirect: 'if_required' });
    if (result.error) throw new Error(result.error.message);
    const intent = result.paymentIntent || result.setupIntent;
    const pm = intent?.payment_method;
    return {
      stripe_customer_id: setup.stripe_customer_id || setup.customer_id,
      stripe_payment_method_id: typeof pm === 'string' ? pm : pm?.id,
      payment_intent_id: setup.payment_intent_id || result.paymentIntent?.id || null,
      stripe_payment_intent_id: setup.payment_intent_id || result.paymentIntent?.id || null,
      deposit_paid_cents: setup.mode === 'payment' && (result.paymentIntent?.status === 'succeeded' || setup.demo) ? 2500 : 0,
      card_brand: setup.card_brand,
      card_last4: setup.card_last4,
      card_exp_month: setup.card_exp_month,
      card_exp_year: setup.card_exp_year,
    };
  }
  return {
    stripe_customer_id: setup.stripe_customer_id || setup.customer_id,
    stripe_payment_method_id: setup.stripe_payment_method_id,
    payment_intent_id: setup.payment_intent_id || null,
    stripe_payment_intent_id: setup.payment_intent_id || null,
    deposit_paid_cents: setup.mode === 'payment' ? 2500 : 0,
    card_brand: setup.card_brand,
    card_last4: setup.card_last4,
    card_exp_month: setup.card_exp_month,
    card_exp_year: setup.card_exp_year,
  };
}

function lockedTotal() {
  if (!lookup) return 0;
  let t = 0;
  for (const s of selectedServices()) {
    const row = (lookup.surfaces || []).find((x) => x.surface_type === s.surface_type);
    if (!row) continue;
    if (s.pressure_wash) t += Number(row.locked_pressure_wash_price || 0);
    if (s.soft_wash) t += Number(row.locked_soft_wash_price || 0);
  }
  return t;
}

function classifyLookup(raw) {
  const value = String(raw || '').trim();
  if (/^PW-[A-Z0-9-]{3,}$/i.test(value)) return { kind: 'sid', service_id: value.toUpperCase() };
  const digits = value.replace(/\D/g, '');
  const compact = value.replace(/[\s().+-]/g, '');
  if (digits.length >= 10 && digits.length <= 11 && /^\d+$/.test(compact)) return { kind: 'phone', phone: value };
  return { kind: 'address', address: value };
}

function lookupName(prefill) {
  return [prefill?.first_name, prefill?.last_name].filter(Boolean).join(' ').trim();
}

function applyReturning(prefill, extras = {}) {
  lookup = {
    ...prefill,
    returning: true,
    first_name: prefill.first_name || '',
    last_name: prefill.last_name || '',
    address: prefill.address || extras.address || '',
    service_id: prefill.service_id || null,
    surfaces: prefill.surfaces || [],
    last_services: prefill.last_services || [],
    phone: extras.phone || prefill.phone || $('phone').value,
  };
  returningConfirmed = true;
  const name = lookupName(lookup);
  if (name) $('name').value = name;
  if (lookup.address) $('address').value = lookup.address;
  if (lookup.phone) $('phone').value = lookup.phone;
  if (prefill.email && !$('email').value) $('email').value = prefill.email;
  if (session?.user?.email && !$('email').value) $('email').value = session.user.email;
  const lockedSq = (lookup.surfaces || []).map((s) => Number(s.sq_ft || 0)).find((n) => n > 0);
  if (lockedSq && !$('sqft').value) $('sqft').value = String(lockedSq);
  $('repeat-card').hidden = false;
  $('repeat-card').innerHTML = `<div class="okbox"><b>Welcome back.</b>
    <p>${esc(name || lookup.first_name || 'Returning customer')} · ${esc(lookup.address || '')}</p>
    <p>After your first completed service, you'll never have to pay this deposit again.</p>
    <p>Locked rates are shown on each service when they are on file.</p></div>`;
  setMode('repeat');
  if (stripeReady) mountWalletElements();
}

async function confirmReturningFromBackend(payload = {}) {
  try {
    const res = await portalCall('check_returning', payload, accessToken());
    if (isConfirmedReturning(res)) returningConfirmed = true;
    return res;
  } catch {
    return { ok: false, returning: false };
  }
}

async function runLookup(raw) {
  const classified = classifyLookup(raw);
  if (classified.kind === 'sid') {
    const phone = $('phone').value.trim();
    const address = $('address').value.trim();
    if (!phone && !address) {
      throw new Error('Enter the phone number or street address on file to find this visit.');
    }
    const res = await portalCall('lookup_returning', {
      phone: phone || undefined,
      address: address || undefined,
      service_id: classified.service_id,
    }, accessToken());
    return { res, classified, phone, address };
  }
  const payload = classified.kind === 'phone' ? { phone: classified.phone } : { address: classified.address };
  const res = await portalCall('lookup_returning', payload, accessToken());
  return { res, classified, phone: classified.phone || '', address: classified.address || '' };
}

function payLabel(job) {
  const code = String(job.payment_method || '').toLowerCase();
  if (code === 'apple_pay') return 'Apple Pay';
  if (code === 'google_pay') return 'Google Pay';
  if (code === 'cash') return 'Cash';
  if (code === 'other' || code === 'in_person' || code === 'check') return 'In-Person';
  if (job.payment_method_label) {
    if (/apple/i.test(job.payment_method_label)) return 'Apple Pay';
    if (/google/i.test(job.payment_method_label)) return 'Google Pay';
    if (/cash/i.test(job.payment_method_label)) return 'Cash';
    if (/in person|check/i.test(job.payment_method_label)) return 'In-Person';
  }
  return 'Card';
}

function statusLabel(status) {
  const map = {
    paid: 'Paid',
    partially_paid: 'Partially Paid',
    unpaid: 'Unpaid',
    refunded: 'Refunded',
  };
  return map[status] || status || '—';
}

function moneyFromCents(cents) {
  return moneyFmt((Number(cents) || 0) / 100);
}

function jobDate(job) {
  return job.scheduled_date || job.preferred_date || (job.booked_at || '').slice(0, 10) || '—';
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

function renderHistory(jobs) {
  const box = $('history-list');
  if (!jobs?.length) {
    box.innerHTML = '<p class="hint">No past services are on this account yet. Book a visit and it will show up here.</p>';
    return;
  }
  box.innerHTML = jobs.map((job) => {
    const receiptBtn = job.receipt_available || job.receipt_number
      ? `<button class="btn sm" type="button" data-receipt="${esc(job.job_id)}">View / Print Receipt</button>`
      : `<button class="btn ghost sm" type="button" data-request-receipt="${esc(job.job_id)}">Request Receipt</button>`;
    return `<article class="history-card">
      <h3>${esc(jobDate(job))} · ${esc(job.status_label || job.status || '')}</h3>
      <p class="meta">${esc(job.address || '')}</p>
      <p>${esc(serviceText(job.services))}</p>
      <p>Total ${esc(moneyFmt(job.total || 0))} · ${esc(payLabel(job))} · Deposit applied ${esc(moneyFromCents(job.deposit_applied_cents))}</p>
      <div class="actions">${receiptBtn}</div>
    </article>`;
  }).join('');
  box.querySelectorAll('[data-receipt]').forEach((btn) => {
    btn.onclick = () => openReceipt(btn.dataset.receipt, 'receipt');
  });
  box.querySelectorAll('[data-request-receipt]').forEach((btn) => {
    btn.onclick = () => openReceipt(btn.dataset.requestReceipt, 'request_receipt');
  });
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
  const discount = totals.bundle_discount;
  const discountText = discount == null || discount === ''
    ? (totals.adjustment_note || '—')
    : (typeof discount === 'number' ? moneyFmt(discount) : String(discount));
  const stripeLink = pay.stripe_receipt_url
    ? `<p><a href="${esc(pay.stripe_receipt_url)}" target="_blank" rel="noopener">View Stripe receipt</a></p>`
    : '';
  $('receipt-body').innerHTML = `
    <p class="receipt-contact">${esc(biz.phone_label || 'Call or Text: 228-383-7645')}<br>${esc(biz.email || 'Waterworksgulfcoast@gmail.com')}</p>
    <p><b>Receipt</b> ${esc(receipt.receipt_number || '—')}<br>
    Receipt date: ${esc((receipt.receipt_date || receipt.issued_at || '').slice(0, 10) || '—')}<br>
    Service date: ${esc(receipt.job?.service_date || '—')}</p>
    <p><b>${esc(receipt.customer?.name || 'Customer')}</b><br>${esc(receipt.customer?.address || '')}</p>
    <table class="receipt-table"><thead><tr><th>Service</th><th>Amount</th></tr></thead><tbody>${receiptItemRows(receipt.items)}</tbody></table>
    <p>Subtotal: ${esc(moneyFmt(totals.quoted_total ?? totals.total ?? 0))}</p>
    <p>Bundle discount / adjustment: ${esc(discountText)}</p>
    <p>Deposit applied: ${esc(moneyFromCents(totals.deposit_applied_cents))}</p>
    <p>Amount paid: ${esc(moneyFromCents(totals.amount_paid_cents))}</p>
    <p>Balance due: ${esc(moneyFromCents(totals.balance_due_cents))}</p>
    <p>Payment method: ${esc(payLabel(pay))}</p>
    <p>Payment status: ${esc(statusLabel(pay.status))}</p>
    ${stripeLink}
    <p class="hint">${esc(receipt.footer || 'Thank you for choosing Water Works Wash and Cleaning Service.')}</p>`;
  $('receipt-dlg').showModal();
}

async function openReceipt(jobId, action) {
  $('auth-err').textContent = '';
  try {
    const res = await accountCall(action, { job_id: jobId }, accessToken() || (isDemoForced() ? 'demo' : ''));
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

function showSignedIn(email) {
  $('account-signed-out').hidden = true;
  $('account-signed-in').hidden = false;
  $('account-email').textContent = email || '';
}

async function refreshAccount() {
  if (!session?.access_token && !isDemoForced()) {
    account = null;
    return;
  }
  const data = await accountCall('history', {}, session?.access_token || 'demo');
  if (data.is_admin === true && !stayOnPage) {
    location.replace(data.admin_redirect || '/wash/admin/');
    return;
  }
  account = data;
  if (session?.user?.email && $('email') && !$('email').value) $('email').value = session.user.email;
  if (data.account?.name && $('name') && !$('name').value) $('name').value = data.account.name;
  if (mode === 'repeat') {
    await confirmReturningFromBackend({
      email: data.account?.email || session?.user?.email || undefined,
      phone: $('phone')?.value || undefined,
      address: $('address')?.value || undefined,
    });
    setMode('repeat');
    if (stripeReady) mountWalletElements();
  }
}

async function startAuth() {
  if (isDemoForced()) return;
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.45.4');
  sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const { data } = await sb.auth.getSession();
  session = data.session && !data.session.user?.is_anonymous ? data.session : null;
  sb.auth.onAuthStateChange(async (_event, next) => {
    session = next && !next.user?.is_anonymous ? next : null;
    if (session) {
      try { await refreshAccount(); } catch { /* booking stays available */ }
    } else {
      account = null;
    }
  });
  if (session) await refreshAccount();
}

async function bookRepeatFromAccount() {
  setMode('repeat');
  const latest = (account?.jobs || [])[0];
  if (session?.user?.email) $('email').value = session.user.email;
  if (account?.account?.name && !$('name').value) $('name').value = account.account.name;
  if (latest?.address) {
    $('lookup-q').value = latest.address;
    $('address').value = latest.address;
    try {
      const { res } = await runLookup(latest.address);
      if (isConfirmedReturning(res) && res.prefill) applyReturning(res.prefill, { address: latest.address });
    } catch { /* keep the typed address */ }
  }
  $('book').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

$('mode-first').onclick = () => {
  lookup = null;
  returningConfirmed = false;
  $('repeat-card').hidden = true;
  ['name', 'address', 'phone', 'email'].forEach((id) => { if ($(id)) $(id).value = ''; });
  setMode('first');
  if (stripeReady) mountWalletElements();
};
$('mode-repeat').onclick = () => { setMode('repeat'); if (session) confirmReturningFromBackend({ email: session.user?.email }).then(() => { setMode('repeat'); if (stripeReady) mountWalletElements(); }); else if (stripeReady) mountWalletElements(); };
document.querySelectorAll('input[name=pay]').forEach((el) => el.addEventListener('change', updatePayUi));

$('lookup').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('lookup-err').textContent = '';
  try {
    const { res, classified, phone, address } = await runLookup($('lookup-q').value);
    if (!res.ok) {
      $('lookup-err').textContent = res.error === 'phone_or_address_required'
        ? 'Enter a phone number or street address.'
        : 'No matching previous visit was found.';
      return;
    }
    if (!isConfirmedReturning(res) || !res.prefill) {
      $('lookup-err').textContent = res.matched_by === 'address_ambiguous'
        ? 'More than one visit matches that address. Try the phone number on file.'
        : 'No matching previous visit was found for that phone number or street address.';
      return;
    }
    applyReturning(res.prefill, {
      phone: classified.kind === 'phone' ? classified.phone : phone,
      address: classified.kind === 'address' ? classified.address : address,
    });
  } catch (err) {
    $('lookup-err').textContent = err.message || 'Could not look up that visit.';
  }
});

function hideSqftChip() {
  const chip = $('sqft-chip');
  if (chip) chip.hidden = true;
}

function showSqftChip(intel) {
  const chip = $('sqft-chip');
  if (!chip) return;
  const sq = Number(intel?.projected_home_sqft);
  if (!(sq > 0) || String($('sqft')?.value || '').trim()) {
    chip.hidden = true;
    return;
  }
  chip.hidden = false;
  chip.textContent = `Public record footprint: ~${Math.round(sq).toLocaleString('en-US')} sq ft — Use this`;
}

async function runPropertyLookup() {
  const address = ($('address')?.value || '').trim();
  if (address.length < MIN_LOOKUP_CHARS) {
    propertyIntel = null;
    propertyIntelAddress = '';
    hideSqftChip();
    return;
  }
  if (propertyIntel && propertyIntelAddress === address && hasPropertyIntel(propertyIntel)) {
    showSqftChip(propertyIntel);
    return;
  }
  const seq = ++propertyLookupSeq;
  try {
    const intel = await lookupProperty(address, { demoFallback: isDemoForced() });
    if (seq !== propertyLookupSeq) return;
    propertyIntel = intel;
    propertyIntelAddress = address;
    showSqftChip(intel);
  } catch {
    if (seq !== propertyLookupSeq) return;
    propertyIntel = null;
    propertyIntelAddress = '';
    hideSqftChip();
  }
}

function schedulePropertyLookup() {
  clearTimeout(propertyLookupTimer);
  propertyLookupTimer = setTimeout(() => { runPropertyLookup(); }, 350);
}

// 35-mile service-area check: marks addresses outside 35 miles of Home Base as Non-Serviceable and blocks booking.
const serviceArea = $('address') ? attachServiceAreaGuard({
  input: $('address'),
  noticeHost: $('address').closest('.f') || $('address'),
  buttons: [$('submit-btn')],
}) : null;

$('address')?.addEventListener('blur', schedulePropertyLookup);
$('address')?.addEventListener('input', () => {
  const address = ($('address')?.value || '').trim();
  if (propertyIntelAddress && address !== propertyIntelAddress) {
    propertyIntel = null;
    hideSqftChip();
  }
});
$('sqft-chip')?.addEventListener('click', () => {
  const sq = Number(propertyIntel?.projected_home_sqft);
  if (!(sq > 0) || String($('sqft')?.value || '').trim()) return;
  $('sqft').value = String(Math.round(sq));
  hideSqftChip();
  renderEstimate();
});
$('sqft')?.addEventListener('input', () => {
  if (String($('sqft')?.value || '').trim()) hideSqftChip();
  renderEstimate();
});
$('whole-home')?.addEventListener('change', () => {
  if ($('whole-home').checked) {
    document.querySelectorAll('[data-s="pad"][data-v="pressure_wash"], [data-s="home"][data-v="pressure_wash"], [data-s="roof"][data-v="soft_wash"]').forEach((el) => { el.checked = true; });
  }
  renderEstimate();
});
$('surfaces')?.addEventListener('change', renderEstimate);

$('book-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('form-err').textContent = '';
  if (document.querySelector('[name=company]').value) return;
  if (Date.now() - started < 2500) { $('form-err').textContent = 'Please wait a moment and try again.'; return; }
  const services = selectedServices();
  if (!services.length && !$('whole-home')?.checked) { $('form-err').textContent = 'Pick at least one Classic Wash or Soft Wash / Cleaning.'; return; }
  if (!(currentSqft() > 0)) { $('form-err').textContent = 'Enter square footage for the pre-estimate.'; return; }
  if (!$('date').value) { $('form-err').textContent = 'Pick a preferred date.'; return; }
  if (payMethod() === 'cash' && !$('cash-ok').checked) { $('form-err').textContent = 'Confirm that you will pay in cash for this service.'; return; }
  if (!$('tos').checked) { $('form-err').textContent = 'Accept the Terms of Service and electronically sign the Release and Liability Waiver.'; return; }
  const tosName = $('tos-name').value.trim();
  if (tosName.length < 3) { $('form-err').textContent = 'Type your full name as your electronic signature.'; return; }
  const name = $('name').value.trim() || lookupName(lookup);
  const address = $('address').value.trim() || lookup?.address || '';
  const phone = $('phone').value.trim() || lookup?.phone || '';
  const email = $('email').value.trim() || session?.user?.email || '';
  if (!name || !address || !phone) { $('form-err').textContent = 'Name, address, and phone are required.'; return; }
  if (mode === 'repeat' && !lookup) { $('form-err').textContent = 'Find your previous visit with a phone number or street address first.'; return; }
  $('submit-btn').disabled = true;
  if (serviceArea) {
    // Hard guard: re-check the submitted address so a Non-Serviceable booking cannot slip through.
    const area = await serviceArea.guard(address);
    if (area?.status === 'non_serviceable') {
      $('form-err').textContent = blockedSubmitMessage(area);
      $('submit-btn').disabled = true;
      $('submit-btn').classList.add('ww-sa-blocked');
      serviceArea.refresh();
      return;
    }
  }
  try {
    const card = await collectCard(name, email, phone, address);
    const quoted = isRepeatBooking() ? lockedTotal() : 0;
    const est = currentEstimate();
    const noteBits = [$('notes').value.trim(), estimateNote(est)].filter(Boolean);
    if ((!propertyIntel || propertyIntelAddress !== address) && address.length >= MIN_LOOKUP_CHARS) {
      await runPropertyLookup();
    }
    const res = await portalCall('submit_request', {
      request_type: isRepeatBooking() ? 'repeat_booking' : 'on_site_quote',
      service_id: lookup?.service_id || null,
      name, address, phone, email, services, notes: noteBits.join('\n').slice(0, 1200),
      sq_ft: currentSqft(), pre_estimate_low: est.combined.low, pre_estimate_high: est.combined.high,
      preferred_date: $('date').value, sms_opt_in: $('sms').checked,
      pay_in_cash: payMethod() === 'cash', quoted_total: quoted, card_on_file: !!card.stripe_payment_method_id,
      deposit_paid_cents: card.deposit_paid_cents || 0, payment_intent_id: card.payment_intent_id || null,
      tos_accepted: true, tos_signature_name: tosName, tos_accepted_at: new Date().toISOString(), tos_version: TOS_VERSION,
      property_intel: hasPropertyIntel(propertyIntel) && propertyIntelAddress === address ? propertyIntel : null,
      ...card,
    }, accessToken());
    if (!res.ok) throw new Error(res.error || 'Could not save the booking.');
    $('book-form').hidden = true;
    $('lookup').hidden = true;
    const svc = services.map((s) => `${SURFACE_LABEL[s.surface_type]}: ${[s.pressure_wash && SERVICE_LABEL.pressure_wash, s.soft_wash && SERVICE_LABEL.soft_wash].filter(Boolean).join(' + ')}`).join('; ');
    $('thanks').hidden = false;
    $('thanks').innerHTML = `<div class="okbox"><h2>Request received</h2>
      <p>${esc(name)} · ${esc(address)}</p>
      <p>${esc(svc)}</p>
      <p>${esc(estimateNote(est) || '')}</p>
      <p>Preferred date: ${esc($('date').value)}</p>
      <p>${payMethod() === 'cash' ? 'Cash job: payment for the service will be collected in cash.' : (card.deposit_paid_cents === 2500 ? 'Card, Apple Pay, or Google Pay saved. The $25 First-Visit Deposit was charged and is deducted from your total service balance.' : 'Payment method saved. $0 due at booking.')}</p>
      <p>${isRepeatBooking() ? `Locked total preview: ${moneyFmt(quoted)}. Repeat visit booked with your rates already on file. After your first completed service, you'll never have to pay this deposit again.` : '$25 First-Visit Deposit: The $25 fee is a one-time fee that is deducted from your total service balance. The deposit protects us from being sent to false addresses or empty homes. After your first completed service, you\'ll never have to pay this deposit again.'}</p>
      <p>Release &amp; Liability Waiver signed by ${esc(tosName)}.</p>
      ${card.card_last4 ? `<p>Card on file: ${esc(card.card_brand || 'card')} ···· ${esc(card.card_last4)}</p>` : ''}
      <p class="hint">${BUSINESS_NAME} will call ahead, confirm the on-site quote, then charge the card or collect cash before work begins.</p></div>`;
  } catch (err) {
    $('form-err').textContent = err.message || 'Something went wrong.';
  } finally {
    $('submit-btn').disabled = !!serviceArea?.isBlocked();
  }
});

$('date').min = todayCT();
prefillFromQuery();
setMode(wantsRepeatView() ? 'repeat' : 'first');
const sticky = document.querySelector('.sticky-book');
const book = document.getElementById('book');
if (sticky && book && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => { sticky.hidden = entry.isIntersecting; }, { threshold: 0.15 }).observe(book);
}
mountStripe().catch((err) => {
  if (isDemoForced()) {
    $('demo-card').hidden = false;
    $('demo-banner').hidden = false;
    return;
  }
  $('form-err').textContent = err.message || 'Could not start live card setup.';
});
startAuth().catch(() => { /* booking stays available without account tools */ });
