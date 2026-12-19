import { STRIPE_PUBLISHABLE_KEY, TOS_VERSION, BUSINESS_NAME } from './config.js';
import { esc, moneyFmt, SURFACE_LABEL, SERVICE_LABEL, SURFACES, todayCT, buildPreEstimate, moneyRange, previewServiceRange } from './quote-math.js?v=6';
import { isDemoForced, portalCall, setupIntentCall } from './store.js';
import { mountSpaceBackground } from './space-bg.js';

mountSpaceBackground(document.getElementById('space-bg'));

const $ = (id) => document.getElementById(id);
const started = Date.now();
let mode = 'first';
let lookup = null;
let stripe = null;
let elements = null;
let paymentEl = null;
let expressEl = null;
let stripeReady = false;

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

function setMode(next) {
  mode = next;
  $('mode-first').setAttribute('aria-pressed', String(mode === 'first'));
  $('mode-repeat').setAttribute('aria-pressed', String(mode === 'repeat'));
  $('lookup').hidden = mode !== 'repeat';
  $('first-fields').hidden = mode === 'repeat' && !!lookup;
  $('deposit-box').hidden = mode !== 'first';
  $('repeat-pay').hidden = mode !== 'repeat';
  $('surfaces').innerHTML = surfacesHtml(mode === 'repeat');
  updatePayUi();
  renderEstimate();
}

function payMethod() {
  return document.querySelector('input[name=pay]:checked')?.value || 'card';
}

function needsCard() {
  if (payMethod() === 'card') return true;
  return mode === 'first' && $('cash-card').checked;
}

function updatePayUi() {
  const cash = payMethod() === 'cash';
  $('cash-note').hidden = !cash;
  $('cash-ok-row').hidden = !cash;
  $('cash-card-row').hidden = !(cash && mode === 'first');
  $('card-wrap').hidden = !needsCard();
  $('submit-btn').textContent = needsCard()
    ? (mode === 'first' ? 'Pay $25 deposit and save booking' : 'Save booking and card on file')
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
  const firstVisit = mode !== 'repeat';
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
  // PAN and CVC stay in the input fields and are never written to storage or sent to Supabase.
  $('demo-pan').value = '';
  $('demo-cvc').value = '';
  return { demo_last4: last4, demo_brand: pan.startsWith('5') ? 'mastercard' : 'visa', demo_exp_month: mm, demo_exp_year: yy };
}

async function collectCard(name, email, phone) {
  if (!needsCard()) return {};
  const setup = await setupIntentCall({
    name, email, phone,
    service_id: lookup?.service_id || null,
    request_type: mode === 'repeat' ? 'repeat_booking' : 'on_site_quote',
    ...(stripeReady ? {} : demoCardPayload()),
  });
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
    const row = lookup.surfaces.find((x) => x.surface_type === s.surface_type);
    if (!row) continue;
    if (s.pressure_wash) t += Number(row.locked_pressure_wash_price || 0);
    if (s.soft_wash) t += Number(row.locked_soft_wash_price || 0);
  }
  return t;
}

$('mode-first').onclick = () => { lookup = null; $('repeat-card').hidden = true; setMode('first'); if (stripeReady) mountWalletElements(); };
$('mode-repeat').onclick = () => { setMode('repeat'); if (stripeReady) mountWalletElements(); };
document.querySelectorAll('input[name=pay]').forEach((el) => el.addEventListener('change', updatePayUi));
$('cash-card').addEventListener('change', updatePayUi);

$('lookup').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('lookup-err').textContent = '';
  const res = await portalCall('lookup_service_id', { service_id: $('sid').value, phone: $('sid-phone').value });
  if (!res.ok) { $('lookup-err').textContent = 'No matching Service ID and phone were found.'; return; }
  lookup = res.client;
  $('repeat-card').hidden = false;
  $('repeat-card').innerHTML = `<div class="okbox"><b>${esc(lookup.first_initial)}. ${esc(lookup.last_name)}</b><p>${esc(lookup.address)}</p><p>Service ID ${esc(lookup.service_id)} · locked rates shown on each sector.</p></div>`;
  $('first-fields').hidden = true;
  $('surfaces').innerHTML = surfacesHtml(true);
  renderEstimate();
  if (stripeReady) mountWalletElements();
});

$('sqft')?.addEventListener('input', renderEstimate);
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
  if (payMethod() === 'cash' && !$('cash-ok').checked) { $('form-err').textContent = 'Confirm the 50% cash-upfront notice.'; return; }
  if (!$('tos').checked) { $('form-err').textContent = 'Accept the Terms of Service and electronically sign the Release and Liability Waiver.'; return; }
  const tosName = $('tos-name').value.trim();
  if (tosName.length < 3) { $('form-err').textContent = 'Type your full name as your electronic signature.'; return; }
  const name = mode === 'repeat' && lookup ? `${lookup.first_initial}. ${lookup.last_name}` : $('name').value.trim();
  const address = mode === 'repeat' && lookup ? lookup.address : $('address').value.trim();
  const phone = mode === 'repeat' ? $('sid-phone').value : $('phone').value;
  const email = $('email').value.trim();
  if (mode === 'first' && (!name || !address || !phone)) { $('form-err').textContent = 'Name, address, and phone are required.'; return; }
  if (mode === 'repeat' && !lookup) { $('form-err').textContent = 'Look up your Service ID first.'; return; }
  $('submit-btn').disabled = true;
  try {
    const card = await collectCard(name, email, phone);
    const quoted = mode === 'repeat' ? lockedTotal() : 0;
    const est = currentEstimate();
    const noteBits = [$('notes').value.trim(), estimateNote(est)].filter(Boolean);
    const res = await portalCall('submit_request', {
      request_type: mode === 'repeat' ? 'repeat_booking' : 'on_site_quote',
      service_id: lookup?.service_id || null,
      name, address, phone, email, services, notes: noteBits.join('\n').slice(0, 1200),
      sq_ft: currentSqft(), pre_estimate_low: est.combined.low, pre_estimate_high: est.combined.high,
      preferred_date: $('date').value, sms_opt_in: $('sms').checked,
      pay_in_cash: payMethod() === 'cash', quoted_total: quoted, card_on_file: !!card.stripe_payment_method_id,
      deposit_paid_cents: card.deposit_paid_cents || 0, payment_intent_id: card.payment_intent_id || null,
      tos_accepted: true, tos_signature_name: tosName, tos_accepted_at: new Date().toISOString(), tos_version: TOS_VERSION,
      ...card,
    });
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
      <p>${payMethod() === 'cash' ? 'Cash job: 50% is due in cash on arrival before work starts.' : (card.deposit_paid_cents === 2500 ? 'Card, Apple Pay, or Google Pay saved. The $25 First-Visit Deposit was charged and counts toward your total balance.' : 'Payment method saved. $0 due at booking.')}</p>
      <p>${mode === 'first' ? '$25 First-Visit Deposit: first-time customers pay a $25 first-visit deposit when booking, which is counted toward your total balance. Refundable if you cancel at least 24 hours before your appointment. The deposit covers fuel expenses if the service provider shows up and you are not home.' : `Locked total preview: ${moneyFmt(quoted)}. $25 First-Visit Deposit waived for returning customers with a Service ID.`}</p>
      <p>Release &amp; Liability Waiver signed by ${esc(tosName)}.</p>
      ${card.card_last4 ? `<p>Card on file: ${esc(card.card_brand || 'card')} ···· ${esc(card.card_last4)}</p>` : ''}
      <p class="hint">${BUSINESS_NAME} will call ahead, confirm the on-site quote, then charge the card or collect cash before work begins.</p></div>`;
  } catch (err) {
    $('form-err').textContent = err.message || 'Something went wrong.';
  } finally {
    $('submit-btn').disabled = false;
  }
});

$('date').min = todayCT();
setMode('first');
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
