import { STRIPE_PUBLISHABLE_KEY, TOS_VERSION, BUSINESS_NAME } from './config.js';
import { esc, moneyFmt, SURFACE_LABEL, SERVICE_LABEL, SURFACES, todayCT } from './quote-math.js';
import { isDemoForced, portalCall, setupIntentCall } from './store.js';

const $ = (id) => document.getElementById(id);
const started = Date.now();
let mode = 'first';
let lookup = null;
let stripe = null;
let cardEl = null;
let stripeReady = false;

function surfacesHtml(repeat) {
  return SURFACES.map((surface) => {
    const locked = lookup?.surfaces?.find((s) => s.surface_type === surface);
    const extra = repeat && locked
      ? `<p class="hint">${esc(String(locked.sq_ft || '—'))} sq ft · PW ${locked.locked_pressure_wash_price != null ? moneyFmt(locked.locked_pressure_wash_price) : '—'} · SW ${locked.locked_soft_wash_price != null ? moneyFmt(locked.locked_soft_wash_price) : '—'}</p>`
      : '';
    return `<div class="surf"><h3>${esc(SURFACE_LABEL[surface])}</h3>${extra}
      <label class="check"><input type="checkbox" data-s="${surface}" data-v="pressure_wash"> Pressure Wash</label>
      <label class="check"><input type="checkbox" data-s="${surface}" data-v="soft_wash"> Soft Wash (add-on)</label></div>`;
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
  $('submit-btn').textContent = needsCard() ? 'Save booking and card on file' : 'Send cash booking request';
}

async function mountStripe() {
  const cfg = await portalCall('public_config', {});
  if (cfg?.demo) $('demo-banner').hidden = false;
  const pk = STRIPE_PUBLISHABLE_KEY || cfg?.stripe_publishable_key || '';
  if (!pk || isDemoForced() || cfg?.demo) {
    $('demo-card').hidden = false;
    $('card-element').hidden = true;
    stripeReady = false;
    return;
  }
  await loadStripeJs();
  stripe = window.Stripe(pk);
  const elements = stripe.elements();
  cardEl = elements.create('card', { hidePostalCode: false });
  cardEl.mount('#card-element');
  stripeReady = true;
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
  const setup = await setupIntentCall({ name, email, phone, ...(stripeReady ? {} : demoCardPayload()) });
  if (stripeReady) {
    const result = await stripe.confirmCardSetup(setup.client_secret, {
      payment_method: { card: cardEl, billing_details: { name, email: email || undefined, phone } },
    });
    if (result.error) throw new Error(result.error.message);
    const pm = result.setupIntent.payment_method;
    const card = result.setupIntent.payment_method_details?.card || {};
    return {
      stripe_customer_id: setup.stripe_customer_id,
      stripe_payment_method_id: typeof pm === 'string' ? pm : pm?.id,
      card_brand: card.brand || setup.card_brand,
      card_last4: card.last4 || setup.card_last4,
      card_exp_month: card.exp_month || setup.card_exp_month,
      card_exp_year: card.exp_year || setup.card_exp_year,
    };
  }
  return {
    stripe_customer_id: setup.stripe_customer_id,
    stripe_payment_method_id: setup.stripe_payment_method_id,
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

$('mode-first').onclick = () => { lookup = null; $('repeat-card').hidden = true; setMode('first'); };
$('mode-repeat').onclick = () => setMode('repeat');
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
});

$('book-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('form-err').textContent = '';
  if (document.querySelector('[name=company]').value) return;
  if (Date.now() - started < 2500) { $('form-err').textContent = 'Please wait a moment and try again.'; return; }
  const services = selectedServices();
  if (!services.length) { $('form-err').textContent = 'Pick at least one pressure wash or soft wash.'; return; }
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
    const res = await portalCall('submit_request', {
      request_type: mode === 'repeat' ? 'repeat_booking' : 'on_site_quote',
      service_id: lookup?.service_id || null,
      name, address, phone, email, services, notes: $('notes').value.trim(),
      preferred_date: $('date').value, sms_opt_in: $('sms').checked,
      pay_in_cash: payMethod() === 'cash', quoted_total: quoted, card_on_file: !!card.stripe_payment_method_id,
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
      <p>Preferred date: ${esc($('date').value)}</p>
      <p>${payMethod() === 'cash' ? 'Cash job: 50% is due in cash on arrival before work starts.' : 'Card saved on file. Nothing was charged today.'}</p>
      <p>${mode === 'first' ? (card.card_last4 ? 'First visit: $25 deposit protection is on file and is refundable if you cancel at least 24 hours before the appointment.' : 'First visit: $25 deposit is refundable if you cancel at least 24 hours before the appointment. This deposit covers my fuel expenses if I show up and you\'re not home.') : `Locked total preview: ${moneyFmt(quoted)}. No $25 deposit.`}</p>
      <p>Release &amp; Liability Waiver signed by ${esc(tosName)}.</p>
      ${card.card_last4 ? `<p>Card on file: ${esc(card.card_brand || 'card')} ···· ${esc(card.card_last4)}</p>` : ''}
      <p class="hint">${BUSINESS_NAME} will call ahead, confirm the on-site quote, then charge the card or collect cash before work begins.</p></div>`;
  } catch (err) {
    $('form-err').textContent = err.message || 'Something went wrong.';
  } finally {
    $('submit-btn').disabled = false;
  }
});

$('open-waiver')?.addEventListener('click', () => $('waiver-dlg').showModal());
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
