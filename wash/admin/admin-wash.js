import {
  esc, ct, ctDate, moneyFmt, todayCT, SURFACES, SERVICES, GRIME, SURFACE_LABEL, SERVICE_LABEL, GRIME_LABEL, STATUS_LABEL,
  quoteLines, costAnalysis, canRefundDeposit, paymentPlan, normalizeAddress, roundTripMiles,
  WHOLE_HOME_DISCOUNT_LABEL, jobBalanceDueCents, jobHasPaidAmount, jobPaidCents, nextFridayDate, isCompletedUnpaidJob, formatAccountDate,
  EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABEL, yearExpenseRollup, yearMileageRollup, dollarsToCents,
  expensesYearCsv, mileageYearCsv, MONTH_LABELS, chicagoYear, IRS_MILEAGE_RATE,
} from '../quote-math.js?v=13';
import { demoApi, guessGeo, jobCost, createLiveApi } from '../store.js?v=13';
import { buildManifest, regionOf } from '../route-math.js';
import {
  lookupProperty, propertyIntelHtml, phoneQuoteHtml, jobIntelBlock, MIN_LOOKUP_CHARS,
} from '../property-lookup.js?v=13';
import {
  FIELD_TAB_ID, loadFieldState, saveFieldState, fieldReferenceHtml, bindFieldReference,
} from './field-reference.js?v=14';

export async function mountAdmin(root, opts) {
  const api = opts.mode === 'demo' ? demoApi() : await createLiveApi(opts);
  const panel = root.querySelector('#panel');
  const tabs = [...root.querySelectorAll('[role=tab]')];
  let tab = 'inbox';
  let selectedClient = null;
  let selectedJob = null;
  let calMonth = todayCT().slice(0, 7);
  let calDay = todayCT();
  let map;
  let expenseYear = Number(todayCT().slice(0, 4));
  let expenseFilter = 'all';
  let homeGeo = null;
  const clientDrafts = {};
  let fieldState = loadFieldState(typeof localStorage === 'undefined' ? null : localStorage);

  tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  function show(id) {
    tab = id;
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === id)));
    root.querySelector(`[data-tab="${id}"]`)?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    RENDER[id]();
  }

  const RENDER = { inbox, clients, jobs, history, calendar, map: mapView, route, expenses, settings, [FIELD_TAB_ID]: fieldReference };
  let quickIntel = null;

  function db() { return api.data(); }

  function bindQuickQuote() {
    const form = root.querySelector('#quick-quote-form');
    const input = root.querySelector('#qq-address');
    const err = root.querySelector('#qq-err');
    const out = root.querySelector('#qq-results');
    if (!form || !input || !out) return;
    const run = async () => {
      err.textContent = '';
      const address = input.value.trim();
      if (address.length < MIN_LOOKUP_CHARS) {
        err.textContent = 'Enter a street address to look up.';
        return;
      }
      const btn = root.querySelector('#qq-go');
      if (btn) btn.disabled = true;
      out.hidden = false;
      out.innerHTML = '<p class="hint">Looking up public records…</p>';
      try {
        quickIntel = await lookupProperty(address, { demoFallback: api.mode === 'demo' });
        const sq = {
          pad: quickIntel.projected_home_sqft || '',
          home: quickIntel.projected_home_sqft || '',
          roof: quickIntel.projected_roof_sqft || quickIntel.projected_home_sqft || '',
        };
        out.innerHTML = `${propertyIntelHtml(quickIntel)}${phoneQuoteHtml(sq, quickIntel, db().settings, { costHtml: quickCostHtml(sq) })}`;
        bindQuickSqft();
      } catch (e) {
        quickIntel = null;
        out.hidden = true;
        err.textContent = e.message || 'Property lookup failed.';
      } finally {
        if (btn) btn.disabled = false;
      }
    };
    form.onsubmit = (e) => { e.preventDefault(); run(); };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); run(); }
    });
  }

  function quickSurfaces(sq) {
    return SURFACES.map((surface_type) => ({
      surface_type,
      sq_ft: Number(sq?.[surface_type] || 0),
      grime_level: 'mild',
      default_grime: 'mild',
      pressure_wash: surface_type !== 'roof',
      soft_wash: surface_type === 'roof',
    }));
  }

  function costBreakdownHtml(cost) {
    return `<div class="cost"><div class="rowline"><span>Fuel</span><b>${esc(String(cost.fuel_gallons))} gal · ${moneyFmt(cost.projected_fuel_cost)}</b></div>
      <div class="rowline"><span>Chemicals</span><b>${moneyFmt(cost.projected_chem_cost)}</b></div>
      <div class="rowline"><span>Stripe processing fee</span><b>${moneyFmt(cost.projected_stripe_fee)}</b></div>
      <div class="rowline"><span>Projected cost</span><b>${moneyFmt(cost.projected_total_cost)}</b></div>
      <div class="rowline"><span>Profit / margin</span><b class="tone-${cost.tone}">${moneyFmt(cost.projected_profit)} · ${esc(String(cost.projected_margin_pct))}%</b></div></div>`;
  }

  function quickCostHtml(sq) {
    const surfaces = quickSurfaces(sq);
    const q = quoteLines(surfaces, db().rates, db().settings.minimum_charge);
    const miles = travelMiles(quickIntel);
    const cost = costAnalysis({
      lines: q.lines, revenue: q.total, roundTripMiles: miles,
      settings: db().settings, chemicals: db().chemicals, usage: db().usage, pay_in_cash: false,
    });
    return `<div class="cost"><div class="rowline"><span>Admin quote total</span><b>${moneyFmt(q.total)}</b></div></div>${costBreakdownHtml(cost)}`;
  }

  function travelMiles(intel) {
    if (intel?.lat == null || intel?.lng == null) return 0;
    return roundTripMiles(
      { lat: db().settings.home_lat, lng: db().settings.home_lng },
      { lat: Number(intel.lat), lng: Number(intel.lng) },
    );
  }

  function jobSurfaces(job, client) {
    const base = (client?.surfaces && client.surfaces.length)
      ? client.surfaces
      : defaultSurfaces(job || { req_services: [] });
    return SURFACES.map((surface_type) => {
      const s = base.find((x) => x.surface_type === surface_type) || { surface_type, sq_ft: surface_type === 'pad' ? 500 : 1600, default_grime: 'mild' };
      const req = (job?.req_services || []).find((x) => x.surface_type === surface_type) || {};
      return {
        ...s,
        surface_type,
        sq_ft: req.sq_ft != null && req.sq_ft !== '' ? Number(req.sq_ft) : Number(s.sq_ft || 0),
        pressure_wash: req.pressure_wash != null ? !!req.pressure_wash : !!s.pressure_wash,
        soft_wash: req.soft_wash != null ? !!req.soft_wash : !!s.soft_wash,
        grime_level: req.grime_level || s.grime_level || s.default_grime || 'mild',
        override_pressure: req.override_pressure ?? s.override_pressure ?? '',
        override_soft: req.override_soft ?? s.override_soft ?? '',
      };
    });
  }

  function quoteBlockHtml(q, cost, total) {
    return `${q.discountApplied ? `<p>Subtotal ${moneyFmt(q.subtotal)}</p><p>${esc(q.discountLabel || WHOLE_HOME_DISCOUNT_LABEL)} −${moneyFmt(q.discount)}</p>` : ''}
      <p><b>Job total ${moneyFmt(total)}</b>${q.minimum_applied ? ' · $' + db().settings.minimum_charge + ' minimum applied' : ''}</p>
      ${costBreakdownHtml(cost)}`;
  }

  function onsiteReviewHtml(job) {
    const client = job.client_id ? api.client(job.client_id) : null;
    const surfaces = jobSurfaces(job, client);
    const q = quoteLines(surfaces, db().rates, db().settings.minimum_charge);
    const total = job.adjusted_total ?? q.total;
    const cost = costAnalysis({
      lines: q.lines, revenue: total, roundTripMiles: client?.round_trip_miles || travelMiles(job.property_intel),
      settings: db().settings, chemicals: db().chemicals, usage: db().usage, pay_in_cash: !!job.pay_in_cash,
    });
    const upcoming = ['pending_review', 'scheduled', 'customer_contact'].includes(job.status);
    return `<fieldset class="onsite-review" data-onsite="${esc(job.id)}"><legend>On-site review / adjustment</legend>
      <p class="hint">Override square footage or a line price, then save. Quote, chemicals, Stripe fee, fuel, and profit update live.</p>
      ${upcoming ? `<div class="f"><label>Move / reschedule date</label><input data-move-date="${esc(job.id)}" type="date" value="${esc(job.scheduled_date || job.preferred_date || '')}"></div>
      <div class="f"><label>Move / reschedule time</label><input data-move-time="${esc(job.id)}" type="time" value="${esc(String(job.scheduled_time || '09:00').slice(0, 5))}"></div>` : ''}
      ${surfaces.map((s) => `<div class="surf"><h3>${esc(SURFACE_LABEL[s.surface_type])}</h3>
        <div class="f"><label>${esc(SURFACE_LABEL[s.surface_type])} sq ft</label>
        <input data-onsite-sq="${esc(job.id)}" data-surface="${esc(s.surface_type)}" type="number" min="0" value="${esc(String(s.sq_ft || 0))}"></div>
        ${s.surface_type === 'roof' ? '' : `<label class="check"><input type="checkbox" data-onsite-pw-on="${esc(job.id)}" data-surface="${esc(s.surface_type)}" ${s.pressure_wash ? 'checked' : ''}> Classic Wash</label>`}
        <label class="check"><input type="checkbox" data-onsite-sw-on="${esc(job.id)}" data-surface="${esc(s.surface_type)}" ${s.soft_wash ? 'checked' : ''}> ${s.surface_type === 'roof' ? 'Roof Soft Wash' : 'Soft Wash'}</label>
        ${s.pressure_wash ? `<div class="f"><label>${esc(SURFACE_LABEL[s.surface_type])} Classic Wash price override</label>
        <input data-onsite-pw="${esc(job.id)}" data-surface="${esc(s.surface_type)}" type="number" min="0" step="0.01" value="${esc(String(s.override_pressure ?? ''))}" placeholder="Leave blank to use sq ft × rate"></div>` : ''}
        ${s.soft_wash ? `<div class="f"><label>${esc(SURFACE_LABEL[s.surface_type])} Soft Wash price override</label>
        <input data-onsite-sw="${esc(job.id)}" data-surface="${esc(s.surface_type)}" type="number" min="0" step="0.01" value="${esc(String(s.override_soft ?? ''))}" placeholder="Leave blank to use sq ft × rate"></div>` : ''}</div>`).join('')}
      <div class="f"><label>Override final price</label>
        <input data-final="${esc(job.id)}" type="number" min="0" step="0.01" value="${esc(job.adjusted_total != null ? String(job.adjusted_total) : '')}" placeholder="Leave blank to use the recalculated quote"></div>
      <div data-onsite-live="${esc(job.id)}">${quoteBlockHtml(q, cost, total)}</div>
      <div class="actions"><button class="btn sm" type="button" data-onsite-save="${esc(job.id)}">Save on-site adjustments</button></div>
      ${upcoming ? `<div class="f"><label>Cancellation note</label><input data-cancel-note="${esc(job.id)}" type="text" maxlength="240" placeholder="Optional note"></div>
      <div class="actions"><button class="btn ghost sm" type="button" data-cancel-job="${esc(job.id)}">Cancel booking</button></div>` : ''}
      <p class="hint" data-onsite-msg="${esc(job.id)}"></p>
    </fieldset>
    ${refundAndFridayHtml(job)}`;
  }

  function refundAndFridayHtml(job) {
    const paid = jobPaidCents(job);
    const due = jobBalanceDueCents(job);
    const friday = nextFridayDate();
    const unpaid = isCompletedUnpaidJob(job) || (due > 0 && ['paid', 'payment_not_collected'].includes(job.status));
    return `${unpaid ? `<p class="notice"><span class="badge cash">Unpaid balance — process on Friday</span> Next Friday: ${esc(formatAccountDate(friday))}. Balance due ${moneyFmt(due / 100)}.</p>
      <div class="actions"><button class="btn sm" type="button" data-charge-balance="${esc(job.id)}">Charge Remaining Balance Now</button></div>` : ''}
      ${jobHasPaidAmount(job) ? `<fieldset class="refund-box" data-refund="${esc(job.id)}"><legend>Issue Refund</legend>
        <div class="f"><label>Refund amount ($)</label><input data-refund-amt="${esc(job.id)}" type="number" min="0.01" step="0.01" value="${esc((Math.max(paid, job.deposit_status === 'paid' ? (job.deposit_amount_cents || 2500) : 0) / 100).toFixed(2))}"></div>
        <div class="f"><label>Reason</label><input data-refund-reason="${esc(job.id)}" type="text" maxlength="240" placeholder="Optional reason"></div>
        <label class="check"><input type="checkbox" data-refund-cash="${esc(job.id)}" ${job.pay_in_cash ? 'checked' : ''}> Record as cash refund</label>
        <div class="actions"><button class="btn sm" type="button" data-refund-go="${esc(job.id)}">Issue Refund</button></div>
        <p class="hint" data-refund-msg="${esc(job.id)}"></p>
      </fieldset>` : ''}`;
  }

  function readOnsiteDraft(jobId) {
    const job = api.job(jobId);
    const client = job?.client_id ? api.client(job.client_id) : null;
    return jobSurfaces(job, client).map((s) => {
      const sq = panel.querySelector(`[data-onsite-sq="${jobId}"][data-surface="${s.surface_type}"]`);
      const pw = panel.querySelector(`[data-onsite-pw="${jobId}"][data-surface="${s.surface_type}"]`);
      const sw = panel.querySelector(`[data-onsite-sw="${jobId}"][data-surface="${s.surface_type}"]`);
      const pwOn = panel.querySelector(`[data-onsite-pw-on="${jobId}"][data-surface="${s.surface_type}"]`);
      const swOn = panel.querySelector(`[data-onsite-sw-on="${jobId}"][data-surface="${s.surface_type}"]`);
      return {
        ...s,
        sq_ft: sq ? Number(sq.value) || 0 : s.sq_ft,
        pressure_wash: pwOn ? pwOn.checked : !!s.pressure_wash,
        soft_wash: swOn ? swOn.checked : !!s.soft_wash,
        override_pressure: pw && pw.value !== '' ? Number(pw.value) : '',
        override_soft: sw && sw.value !== '' ? Number(sw.value) : '',
      };
    });
  }

  function refreshOnsiteLive(jobId) {
    const job = api.job(jobId);
    const live = panel.querySelector(`[data-onsite-live="${jobId}"]`);
    if (!job || !live) return;
    const surfaces = readOnsiteDraft(jobId);
    const q = quoteLines(surfaces, db().rates, db().settings.minimum_charge);
    const finalEl = panel.querySelector(`[data-final="${jobId}"]`);
    const total = finalEl && finalEl.value !== '' ? Number(finalEl.value) : q.total;
    const client = job.client_id ? api.client(job.client_id) : null;
    const cost = costAnalysis({
      lines: q.lines, revenue: total, roundTripMiles: client?.round_trip_miles || travelMiles(job.property_intel),
      settings: db().settings, chemicals: db().chemicals, usage: db().usage, pay_in_cash: !!job.pay_in_cash,
    });
    live.innerHTML = quoteBlockHtml(q, cost, total);
  }

  async function saveOnsiteReview(jobId) {
    const job = api.job(jobId);
    const msg = panel.querySelector(`[data-onsite-msg="${jobId}"]`);
    if (!job) return;
    try {
      const surfaces = readOnsiteDraft(jobId);
      let client = job.client_id ? api.client(job.client_id) : null;
      const savedClient = await api.upsertClient({
        ...(client || {}),
        name: client?.name || job.req_name,
        phone: client?.phone || job.req_phone,
        email: client?.email || job.req_email,
        address: client?.address || job.req_address,
        surfaces,
      });
      job.client_id = savedClient.id;
      job.service_id = savedClient.service_id;
      const q = quoteLines(surfaces, db().rates, db().settings.minimum_charge);
      const finalEl = panel.querySelector(`[data-final="${jobId}"]`);
      job.req_services = surfaces.map((s) => ({
        surface_type: s.surface_type,
        pressure_wash: !!s.pressure_wash,
        soft_wash: !!s.soft_wash,
        sq_ft: s.sq_ft,
        grime_level: s.grime_level,
        override_pressure: s.override_pressure === '' ? null : s.override_pressure,
        override_soft: s.override_soft === '' ? null : s.override_soft,
      }));
      job.adjusted_total = finalEl && finalEl.value !== '' ? Number(finalEl.value) : q.total;
      if (!(job.quoted_total > 0)) job.quoted_total = q.total;
      const moveDate = panel.querySelector(`[data-move-date="${jobId}"]`)?.value;
      const moveTime = panel.querySelector(`[data-move-time="${jobId}"]`)?.value;
      if (moveDate) {
        job.scheduled_date = moveDate;
        job.preferred_date = moveDate;
      }
      if (moveTime) job.scheduled_time = moveTime;
      const totalCents = Math.round(Number(job.adjusted_total ?? job.quoted_total ?? 0) * 100);
      job.balance_due_cents = Math.max(0, totalCents - (job.amount_paid_cents || 0));
      await api.saveJob(job);
      if (msg) msg.textContent = 'Saved square footage, services, schedule, and recalculated totals.';
      show(tab);
    } catch (e) {
      if (msg) msg.textContent = e.message || 'Could not save on-site adjustments.';
    }
  }

  function bindOnsiteReviews() {
    panel.querySelectorAll('[data-onsite-sq], [data-onsite-pw], [data-onsite-sw], [data-final]').forEach((inp) => {
      inp.oninput = () => refreshOnsiteLive(inp.dataset.onsiteSq || inp.dataset.onsitePw || inp.dataset.onsiteSw || inp.dataset.final);
    });
    panel.querySelectorAll('[data-onsite-pw-on], [data-onsite-sw-on]').forEach((inp) => {
      inp.onchange = () => refreshOnsiteLive(inp.dataset.onsitePwOn || inp.dataset.onsiteSwOn);
    });
    panel.querySelectorAll('[data-onsite-save]').forEach((b) => {
      b.onclick = () => saveOnsiteReview(b.dataset.onsiteSave);
    });
    panel.querySelectorAll('[data-cancel-job]').forEach((b) => {
      b.onclick = () => cancelJob(b.dataset.cancelJob);
    });
    panel.querySelectorAll('[data-refund-go]').forEach((b) => {
      b.onclick = () => issueRefund(b.dataset.refundGo);
    });
    panel.querySelectorAll('[data-charge-balance]').forEach((b) => {
      b.onclick = () => charge(api.job(b.dataset.chargeBalance), 'balance');
    });
  }

  async function cancelJob(jobId) {
    const job = api.job(jobId);
    const msg = panel.querySelector(`[data-onsite-msg="${jobId}"]`);
    if (!job) return;
    const note = panel.querySelector(`[data-cancel-note="${jobId}"]`)?.value.trim() || '';
    if (!confirm(`Cancel this booking${note ? ` (${note})` : ''}?`)) return;
    const from = job.status;
    job.status = 'cancelled';
    job.canceled_at = new Date().toISOString();
    if (note) job.req_notes = [job.req_notes, `Cancelled: ${note}`].filter(Boolean).join('\n');
    try {
      await api.saveJob(job);
      await api.logStatus(job.id, from, 'cancelled', note || 'Cancelled from admin');
      show(tab);
    } catch (e) {
      if (msg) msg.textContent = e.message || 'Could not cancel that booking.';
    }
  }

  async function issueRefund(jobId) {
    const job = api.job(jobId);
    const msg = panel.querySelector(`[data-refund-msg="${jobId}"]`);
    if (!job) return;
    const dollars = Number(panel.querySelector(`[data-refund-amt="${jobId}"]`)?.value);
    const amount_cents = Math.round(dollars * 100);
    const paid = Math.max(jobPaidCents(job), job.deposit_status === 'paid' ? (job.deposit_amount_cents || 2500) : 0);
    if (!(amount_cents > 0) || amount_cents > paid) {
      if (msg) msg.textContent = 'Enter a refund amount up to the paid total.';
      return;
    }
    try {
      const res = await api.refundPayment(job, {
        amount_cents,
        reason: panel.querySelector(`[data-refund-reason="${jobId}"]`)?.value.trim() || '',
        cash_refund: !!panel.querySelector(`[data-refund-cash="${jobId}"]`)?.checked,
      });
      if (!res || res.ok === false) throw new Error(res?.error || 'Refund failed');
      if (msg) msg.textContent = res.demo ? `Demo refund recorded: ${moneyFmt(amount_cents / 100)}` : 'Refund issued.';
      if (api.mode === 'live' && api.refresh) await api.refresh();
      show(tab);
    } catch (e) {
      if (msg) msg.textContent = e.message || 'Could not issue that refund.';
    }
  }

  function bindQuickSqft() {
    const inputs = [...root.querySelectorAll('[data-qq-sqft]')];
    if (!inputs.length) return;
    const refresh = (focusId) => {
      const box = root.querySelector('#qq-results .phone-quote');
      if (!box || !quickIntel) return;
      const sq = {
        pad: root.querySelector('#qq-sqft-pad')?.value,
        home: root.querySelector('#qq-sqft-home')?.value,
        roof: root.querySelector('#qq-sqft-roof')?.value,
      };
      const wrap = document.createElement('div');
      wrap.innerHTML = phoneQuoteHtml(sq, quickIntel, db().settings, { costHtml: quickCostHtml(sq) });
      box.replaceWith(wrap.firstElementChild);
      bindQuickSqft();
      root.querySelector(`#${focusId}`)?.focus();
    };
    inputs.forEach((inp) => {
      inp.oninput = () => refresh(inp.id);
    });
  }

  function inbox() {
    const rows = api.jobs().filter((j) => j.status === 'pending_review');
    panel.innerHTML = `<h2>Inbox</h2>` + (rows.length ? rows.map(jobCard).join('') : '<p class="hint">No pending requests.</p>');
    bindJobCards();
  }

  function jobCard(j) {
    const cash = j.pay_in_cash ? '<span class="badge cash">Collect 50% Cash Upfront</span>' : '';
    const card = j.card_on_file || j.card_last4 ? `<span class="badge card">Card on file · ${esc(j.card_brand || 'card')} ···· ${esc(j.card_last4 || '')}</span>` : '';
    const dep = j.deposit_status === 'card_on_file' || j.deposit_status === 'paid' ? `<span class="badge">${esc(j.deposit_status === 'paid' ? `Deposit Paid · $${((j.amount_paid_cents || j.deposit_amount_cents || 2500) / 100).toFixed(0)} counted toward balance` : 'Deposit card on file')}</span>` : '';
    return `<article class="jobcard"><h3>${esc(j.req_name)}</h3>
      <p class="meta">${esc(j.req_address)} · <a href="tel:${esc(j.req_phone)}">${esc(j.req_phone)}</a><br>
      ${esc(j.request_type === 'repeat_booking' ? 'Repeat · ' + (j.service_id || '') : 'Needs on-site quote')} · preferred ${esc(ctDate(j.preferred_date))}<br>
      ${esc(svcText(j.req_services))}<br>
      ${j.req_notes ? `${esc(j.req_notes)}<br>` : ''}
      ${j.tos_signature_name ? `Waiver signed by ${esc(j.tos_signature_name)} · ${esc(ct(j.tos_accepted_at))}` : 'Waiver not signed'}</p>${cash}${card}${dep}
      ${jobIntelBlock(j)}
      ${onsiteReviewHtml(j)}
      <div class="actions">
        <button class="btn sm" data-open="${esc(j.id)}">Open in Quote Engine</button>
        <button class="btn sm" data-accept="${esc(j.id)}">Accept &amp; Lock In</button>
        <a class="btn ghost sm" href="${smsHref(j)}">Tap to text</a>
        <button class="btn ghost sm" data-decline="${esc(j.id)}">Decline</button>
      </div></article>`;
  }

  function bindJobCards() {
    panel.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => openQuote(b.dataset.open));
    panel.querySelectorAll('[data-accept]').forEach((b) => b.onclick = () => acceptJob(b.dataset.accept));
    panel.querySelectorAll('[data-decline]').forEach((b) => b.onclick = () => setStatus(b.dataset.decline, 'services_declined', 'Declined from inbox'));
    bindLookups();
    bindOnsiteReviews();
  }

  function bindLookups() {
    panel.querySelectorAll('[data-lookup]').forEach((b) => {
      b.onclick = () => lookupJobProperty(b.dataset.lookup, b);
    });
  }

  async function lookupJobProperty(id, btn) {
    const job = api.job(id);
    const err = panel.querySelector(`[data-lookup-err="${id}"]`);
    if (!job) return;
    if (btn) btn.disabled = true;
    if (err) err.textContent = '';
    try {
      const intel = await lookupProperty(job.req_address, { demoFallback: api.mode === 'demo' });
      job.property_intel = intel;
      await api.saveJob(job);
      show(tab);
    } catch (e) {
      if (err) err.textContent = e.message || 'Property lookup failed.';
      if (btn) btn.disabled = false;
    }
  }

  function svcText(list) {
    return (list || []).map((s) => `${SURFACE_LABEL[s.surface_type] || s.surface_type}: ${[s.pressure_wash && 'PW', s.soft_wash && 'SW'].filter(Boolean).join('+')}`).join(' · ');
  }

  function smsHref(j) {
    const body = `Hi ${j.req_name || ''}, this is Gary with Water Works Wash and Cleaning Service. Confirming ${j.scheduled_date || j.preferred_date || 'your visit'} at ${j.req_address || ''}. I'll call ahead.`;
    return `sms:${encodeURIComponent(j.req_phone || '')}?&body=${encodeURIComponent(body)}`;
  }

  async function openQuote(jobId) {
    const job = api.job(jobId);
    selectedJob = job;
    if (job.client_id) selectedClient = job.client_id;
    else {
      const c = await api.upsertClient({ name: job.req_name, phone: job.req_phone, email: job.req_email, address: job.req_address, surfaces: defaultSurfaces(job) });
      job.client_id = c.id; job.service_id = c.service_id; await api.saveJob(job); selectedClient = c.id;
    }
    show('clients');
  }

  function defaultSurfaces(job) {
    return SURFACES.map((surface_type) => {
      const req = (job.req_services || []).find((s) => s.surface_type === surface_type) || {};
      return { surface_type, sq_ft: surface_type === 'pad' ? 500 : 1600, default_grime: 'mild', pressure_wash: !!req.pressure_wash, soft_wash: !!req.soft_wash };
    });
  }

  async function acceptJob(id) {
    const job = api.job(id);
    const date = prompt('Schedule date (YYYY-MM-DD)', job.preferred_date || todayCT());
    if (!date) return;
    const time = prompt('Schedule time (HH:MM)', '09:00') || '09:00';
    if (!job.client_id) await openQuote(id);
    const fresh = api.job(id);
    const client = api.client(fresh.client_id);
    const q = buildQuote(client, fresh);
    fresh.baseline_quote = q;
    fresh.baseline_frozen_at = new Date().toISOString();
    fresh.quoted_total = q.total;
    fresh.scheduled_date = date;
    fresh.scheduled_time = time;
    const from = fresh.status;
    fresh.status = 'scheduled';
    await api.saveJob(fresh);
    await api.logStatus(fresh.id, from, 'scheduled', 'Accepted and baseline frozen');
    alert('Locked in. Baseline quote is frozen. Use tap-to-text to confirm with the customer.');
    show('inbox');
  }

  async function setStatus(id, status, note) {
    const job = api.job(id);
    const from = job.status;
    job.status = status;
    if (status === 'services_declined') job.adjusted_total = 0;
    await api.saveJob(job);
    await api.logStatus(id, from, status, note || '');
    show(tab);
  }

  function clients() {
    const q = (panel.querySelector('#cq')?.value || '').toLowerCase();
    const list = api.clients().filter((c) => !q || `${c.name} ${c.address} ${c.service_id} ${c.phone}`.toLowerCase().includes(q));
    const client = selectedClient ? api.client(selectedClient) : list[0];
    if (client) selectedClient = client.id;
    panel.innerHTML = `<h2>Clients &amp; quote engine</h2>
      <div class="tools"><div class="f"><label for="cq">Search</label><input id="cq" type="search" value="${esc(q)}"></div>
      <button class="btn sm" id="addc" type="button">Add client</button></div>
      <div class="split2"><div>${list.map((c) => `<button class="clientcard" data-c="${esc(c.id)}" style="width:100%;text-align:left;cursor:pointer"><h3>${esc(c.name)}</h3><p class="meta">${esc(c.service_id)} · ${esc(c.address)}</p></button>`).join('')}</div>
      <div id="cedit">${client ? clientEditor(client) : '<p class="hint">Add a client to start quoting.</p>'}</div></div>`;
    panel.querySelector('#cq').oninput = () => clients();
    panel.querySelector('#addc').onclick = async () => {
      const c = await api.upsertClient({ name: 'New client', phone: '', email: '', address: 'Gulfport, MS', surfaces: SURFACES.map((surface_type) => ({ surface_type, sq_ft: 0, default_grime: 'mild' })) });
      selectedClient = c.id; clients();
    };
    panel.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => {
      if (selectedClient) delete clientDrafts[selectedClient];
      selectedClient = b.dataset.c;
      clients();
    });
    if (client) bindClient(client);
  }

  function clientEditor(c) {
    const job = selectedJob && selectedJob.client_id === c.id ? api.job(selectedJob.id) : api.jobs().find((j) => j.client_id === c.id && ['pending_review', 'scheduled', 'customer_contact'].includes(j.status));
    if (!Array.isArray(clientDrafts[c.id])) {
      clientDrafts[c.id] = (c.surfaces || SURFACES.map((surface_type) => ({ surface_type, sq_ft: 0, default_grime: 'mild' }))).map((s) => {
        const req = (job?.req_services || []).find((x) => x.surface_type === s.surface_type) || {};
        return {
          ...s,
          sq_ft: req.sq_ft != null && req.sq_ft !== '' ? Number(req.sq_ft) : s.sq_ft,
          pressure_wash: s.pressure_wash ?? !!req.pressure_wash,
          soft_wash: s.soft_wash ?? !!req.soft_wash,
          grime_level: req.grime_level || s.grime_level || s.default_grime || 'mild',
          override_pressure: req.override_pressure ?? s.override_pressure ?? '',
          override_soft: req.override_soft ?? s.override_soft ?? '',
        };
      });
    }
    const surfaces = clientDrafts[c.id];
    const q = quoteLines(surfaces, db().rates, db().settings.minimum_charge);
    const cost = costAnalysis({ lines: q.lines, revenue: q.total, roundTripMiles: c.round_trip_miles || 0, settings: db().settings, chemicals: db().chemicals, usage: db().usage, pay_in_cash: !!job?.pay_in_cash });
    return `<div class="box"><h2>${esc(c.name)}</h2>
      <div class="f"><label>Name</label><input id="cn" value="${esc(c.name)}"></div>
      <div class="f"><label>Phone</label><input id="cp" value="${esc(c.phone)}"></div>
      <div class="f"><label>Email</label><input id="ce" value="${esc(c.email || '')}"></div>
      <div class="f"><label>Address</label><input id="ca" value="${esc(c.address)}"></div>
      <p class="meta">Service ID <b>${esc(c.service_id)}</b> · round trip ${esc(String(c.round_trip_miles || 0))} mi from ${esc(db().settings.home_base_address)}</p>
      ${surfaces.map((s, i) => surfaceEditor(s, i, q)).join('')}
      ${q.discountApplied ? `<p>Subtotal ${moneyFmt(q.subtotal)}</p><p>${esc(q.discountLabel || WHOLE_HOME_DISCOUNT_LABEL)} −${moneyFmt(q.discount)}</p>` : ''}
      <p><b>Job total ${moneyFmt(q.total)}</b>${q.minimum_applied ? ' · $' + db().settings.minimum_charge + ' minimum applied' : ''}</p>
      <div class="actions"><button class="btn sm" id="save-c" type="button">Save client</button>
      <button class="btn sm" id="lock-c" type="button">Lock prices</button>
      <button class="btn ghost sm" id="sid-c" type="button">Generate Service ID</button></div>
      <div class="cost box" style="margin-top:12px"><h2>Live cost analysis</h2>
      <div class="rowline"><span>Standalone round trip</span><b>${esc(String(cost.round_trip_miles))} mi</b></div>
      <div class="rowline"><span>Fuel</span><b>${esc(String(cost.fuel_gallons))} gal · ${moneyFmt(cost.projected_fuel_cost)}</b></div>
      <div class="rowline"><span>Chemicals</span><b>${moneyFmt(cost.projected_chem_cost)}</b></div>
      <div class="rowline"><span>Stripe processing fee</span><b>${moneyFmt(cost.projected_stripe_fee)}</b></div>
      <div class="rowline"><span>Projected cost</span><b>${moneyFmt(cost.projected_total_cost)}</b></div>
      <div class="rowline"><span>Profit / margin</span><b class="tone-${cost.tone}">${moneyFmt(cost.projected_profit)} · ${esc(String(cost.projected_margin_pct))}%</b></div>
      ${cost.flags.map((f) => `<p class="flag">${esc(f)}</p>`).join('')}
      </div>
      ${job ? onsitePay(job, q.total) : ''}
      </div>`;
  }

  function surfaceEditor(s, i, q) {
    const lines = q.lines.filter((l) => l.surface_type === s.surface_type);
    return `<fieldset><legend>${esc(SURFACE_LABEL[s.surface_type])}</legend>
      <div class="f"><label>Sq ft override</label><input data-sq="${i}" type="number" min="0" value="${esc(String(s.sq_ft || 0))}"></div>
      <div class="grime">${GRIME.map((g) => `<button type="button" data-g="${i}" data-gv="${g}" aria-pressed="${(s.grime_level || s.default_grime) === g}">${GRIME_LABEL[g]}</button>`).join('')}</div>
      <label class="check"><input type="checkbox" data-pw="${i}" ${s.pressure_wash ? 'checked' : ''}> Pressure Wash</label>
      <label class="check"><input type="checkbox" data-sw="${i}" ${s.soft_wash ? 'checked' : ''}> Soft Wash</label>
      ${s.pressure_wash ? `<div class="f"><label>Classic Wash price override</label><input data-ov-pw="${i}" type="number" min="0" step="0.01" value="${esc(String(s.override_pressure ?? ''))}" placeholder="Leave blank to use sq ft × rate"></div>` : ''}
      ${s.soft_wash ? `<div class="f"><label>Soft Wash price override</label><input data-ov-sw="${i}" type="number" min="0" step="0.01" value="${esc(String(s.override_soft ?? ''))}" placeholder="Leave blank to use sq ft × rate"></div>` : ''}
      ${lines.map((l) => `<p class="hint">${esc(SERVICE_LABEL[l.service_type])}: ${moneyFmt(l.line_total)} · ${moneyFmt(l.price_per_sqft)}/sq ft · ${esc(GRIME_LABEL[l.grime_level])}</p>`).join('')}
      </fieldset>`;
  }

  function bindClient(c) {
    const draft = () => clientDrafts[c.id];
    panel.querySelectorAll('[data-sq]').forEach((inp) => inp.oninput = () => { draft()[+inp.dataset.sq].sq_ft = Number(inp.value) || 0; refreshQuote(c, inp); });
    panel.querySelectorAll('[data-ov-pw]').forEach((inp) => inp.oninput = () => { draft()[+inp.dataset.ovPw].override_pressure = inp.value === '' ? '' : Number(inp.value); refreshQuote(c, inp); });
    panel.querySelectorAll('[data-ov-sw]').forEach((inp) => inp.oninput = () => { draft()[+inp.dataset.ovSw].override_soft = inp.value === '' ? '' : Number(inp.value); refreshQuote(c, inp); });
    panel.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => { draft()[+b.dataset.g].grime_level = b.dataset.gv; draft()[+b.dataset.g].default_grime = b.dataset.gv; clients(); });
    panel.querySelectorAll('[data-pw]').forEach((inp) => inp.onchange = () => { draft()[+inp.dataset.pw].pressure_wash = inp.checked; clients(); });
    panel.querySelectorAll('[data-sw]').forEach((inp) => inp.onchange = () => { draft()[+inp.dataset.sw].soft_wash = inp.checked; clients(); });
    panel.querySelector('#save-c').onclick = async () => {
      const surfaces = draft();
      await api.upsertClient({ ...c, name: panel.querySelector('#cn').value, phone: panel.querySelector('#cp').value, email: panel.querySelector('#ce').value, address: panel.querySelector('#ca').value, surfaces });
      delete clientDrafts[c.id];
      const job = selectedJob && selectedJob.client_id === c.id ? api.job(selectedJob.id) : api.jobs().find((j) => j.client_id === c.id && ['pending_review', 'scheduled', 'customer_contact'].includes(j.status));
      if (job) {
        const q = quoteLines(surfaces, db().rates, db().settings.minimum_charge);
        job.req_services = surfaces.filter((s) => s.pressure_wash || s.soft_wash).map((s) => ({
          surface_type: s.surface_type, pressure_wash: !!s.pressure_wash, soft_wash: !!s.soft_wash,
          sq_ft: s.sq_ft, grime_level: s.grime_level, override_pressure: s.override_pressure === '' ? null : s.override_pressure, override_soft: s.override_soft === '' ? null : s.override_soft,
        }));
        job.adjusted_total = q.total;
        if (!(job.quoted_total > 0)) job.quoted_total = q.total;
        await api.saveJob(job);
      }
      clients();
    };
    panel.querySelector('#lock-c').onclick = async () => {
      const q = quoteLines(draft(), db().rates, db().settings.minimum_charge);
      const surfaces = draft().map((s) => {
        const pw = q.lines.find((l) => l.surface_type === s.surface_type && l.service_type === 'pressure_wash');
        const sw = q.lines.find((l) => l.surface_type === s.surface_type && l.service_type === 'soft_wash');
        return { ...s, locked_pressure_wash_price: pw ? pw.line_total : s.locked_pressure_wash_price, locked_soft_wash_price: sw ? sw.line_total : s.locked_soft_wash_price, locked_at: new Date().toISOString() };
      });
      await api.upsertClient({ ...c, surfaces });
      delete clientDrafts[c.id];
      clients();
    };
    panel.querySelector('#sid-c').onclick = async () => { c.service_id = await api.nextServiceId(); await api.upsertClient(c); clients(); };
    bindPay(c);
  }

  function refreshQuote(c, focusEl) {
    const box = panel.querySelector('#cedit');
    const key = focusEl?.dataset?.sq != null ? `[data-sq="${focusEl.dataset.sq}"]`
      : focusEl?.dataset?.ovPw != null ? `[data-ov-pw="${focusEl.dataset.ovPw}"]`
      : focusEl?.dataset?.ovSw != null ? `[data-ov-sw="${focusEl.dataset.ovSw}"]`
      : null;
    const start = focusEl?.selectionStart;
    if (box) { box.innerHTML = clientEditor(c); bindClient(c); }
    if (key) {
      const next = panel.querySelector(key);
      next?.focus();
      if (next && start != null) try { next.setSelectionRange(start, start); } catch { /* number inputs */ }
    }
  }

  function buildQuote(client, job) {
    const surfaces = (client.surfaces || []).map((s) => {
      const req = (job.req_services || []).find((x) => x.surface_type === s.surface_type) || s;
      return { ...s, pressure_wash: !!req.pressure_wash, soft_wash: !!req.soft_wash, grime_level: s.default_grime || s.grime_level || 'mild' };
    });
    return quoteLines(surfaces, db().rates, db().settings.minimum_charge);
  }

  function onsitePay(job, total) {
    const plan = paymentPlan(job.adjusted_total ?? job.quoted_total ?? total, job.amount_paid_cents || 0, job.deposit_amount_cents || 0, job.apply_deposit_to_balance);
    return `<div class="box" style="margin-top:12px"><h2>On-site charge</h2>
      <p class="meta">${job.pay_in_cash ? 'Cash job — collect 50% upfront on arrival.' : 'Card on file can be charged here. Nothing was charged at booking.'}</p>
      <p>Paid ${moneyFmt((job.amount_paid_cents || 0) / 100)} · balance ${moneyFmt(plan.balance)} · 50% mark ${moneyFmt(plan.half)}</p>
      <label class="check"><input type="checkbox" id="apply-dep" ${job.apply_deposit_to_balance ? 'checked' : ''}> Apply $25 deposit to balance</label>
      <div class="actions">
        <button class="btn sm" data-ch="deposit">Charge $25 Deposit / No-Show</button>
        <button class="btn sm" data-ch="half">Charge 50% Upfront</button>
        <button class="btn sm" data-ch="balance">Charge Remaining Balance</button>
        <button class="btn sm" data-ch="full">Charge Full Amount</button>
        <button class="btn ghost sm" data-ch="refund">Refund</button>
        <button class="btn ghost sm" id="cash-rec">Record cash receipt</button>
      </div>
      <p class="hint" id="pay-msg"></p></div>`;
  }

  function bindPay(c) {
    const job = selectedJob && selectedJob.client_id === c.id ? api.job(selectedJob.id) : api.jobs().find((j) => j.client_id === c.id);
    if (!job || !panel.querySelector('[data-ch]')) return;
    panel.querySelector('#apply-dep')?.addEventListener('change', async (e) => { job.apply_deposit_to_balance = e.target.checked; await api.saveJob(job); clients(); });
    panel.querySelectorAll('[data-ch]').forEach((b) => b.onclick = () => charge(job, b.dataset.ch));
    panel.querySelector('#cash-rec')?.addEventListener('click', async () => {
      const amt = Number(prompt('Cash received ($)', String(((job.adjusted_total ?? job.quoted_total) || 0) / 2)));
      if (!(amt > 0)) return;
      job.amount_paid_cents = (job.amount_paid_cents || 0) + Math.round(amt * 100);
      job.payment_method = 'cash';
      await api.saveJob(job); clients();
    });
  }

  async function charge(job, kind) {
    const total = Number(job.adjusted_total ?? job.quoted_total ?? 0);
    const paid = (job.amount_paid_cents || 0) / 100;
    let amount = 0;
    if (kind === 'deposit') amount = 25;
    if (kind === 'half') amount = Math.max(0, total * 0.5 - paid);
    if (kind === 'full') amount = Math.max(0, total - paid);
    if (kind === 'balance') amount = Math.max(0, total - paid);
    if (kind === 'refund') {
      const chk = canRefundDeposit(job);
      if (chk.warn && !confirm(chk.warn + ' Refund anyway?')) return;
    }
    const msg = panel.querySelector('#pay-msg');
    try {
      const res = await api.chargeOnsite(job, kind, Math.round(amount * 100));
      if (!res || res.ok === false) throw new Error(res?.error || 'Charge failed');
      if (msg) msg.textContent = res.demo ? `Demo charge recorded: ${kind} ${moneyFmt(amount)}` : `Charged ${kind}`;
      if (api.mode === 'live' && api.refresh) await api.refresh();
      clients();
    } catch (e) {
      if (msg) msg.textContent = e.message;
    }
  }

  function jobs() {
    const rows = api.jobs();
    const paid = rows.filter((j) => j.status === 'paid').reduce((a, j) => a + ((j.amount_paid_cents || 0) / 100), 0);
    const outstanding = rows.filter((j) => j.status === 'payment_not_collected').length;
    panel.innerHTML = `<h2>Jobs &amp; ledger</h2>
      <div class="cards"><div class="sc"><b>${moneyFmt(paid)}</b><span>Paid total</span></div>
      <div class="sc"><b>${outstanding}</b><span>Payment not collected</span></div>
      <div class="sc"><b>${rows.filter((j) => j.status === 'customer_contact').length}</b><span>Customer Contact</span></div>
      <div class="sc"><b>${rows.filter((j) => j.status === 'services_declined').length}</b><span>Declined</span></div></div>
      <p><button class="btn sm" id="csv" type="button">Export CSV</button></p>
      ${rows.map((j) => ledgerCard(j)).join('')}`;
    panel.querySelector('#csv').onclick = exportCsv;
    panel.querySelectorAll('[data-st]').forEach((b) => b.onclick = () => setStatus(b.dataset.id, b.dataset.st, 'Ledger status'));
    panel.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => saveActuals(b.dataset.act));
    panel.querySelectorAll('[data-ref]').forEach((b) => b.onclick = () => charge(api.job(b.dataset.ref), 'refund'));
    panel.querySelectorAll('[data-insp-save]').forEach((b) => b.onclick = () => saveInspection(b.dataset.inspSave));
    bindLookups();
    bindOnsiteReviews();
  }

  async function saveInspection(id) {
    const j = api.job(id);
    j.preexisting_damage_flags = [...panel.querySelectorAll(`[data-job="${id}"][data-flag]:checked`)].map((el) => el.dataset.flag);
    j.inspection_notes = panel.querySelector(`[data-insp="${id}"]`).value.trim();
    await api.saveJob(j);
    jobs();
  }

  function ledgerCard(j) {
    const base = j.baseline_quote;
    const proj = j.client_id ? jobCost(j, api.client(j.client_id), db()) : null;
    return `<article class="jobcard"><h3>${esc(j.req_name)} · ${esc(STATUS_LABEL[j.status] || j.status)}</h3>
      <p class="meta">${esc(j.req_address)} · ${esc(ctDate(j.scheduled_date || j.preferred_date))} · quoted ${moneyFmt(j.quoted_total || 0)}
      ${j.baseline_frozen_at ? ' · baseline frozen ' + esc(ct(j.baseline_frozen_at)) : ''}</p>
      ${jobIntelBlock(j)}
      ${onsiteReviewHtml(j)}
      ${j.pay_in_cash ? '<span class="badge cash">Collect 50% Cash Upfront</span>' : ''}
      <p class="hint">${j.tos_signature_name ? `Waiver signed by ${esc(j.tos_signature_name)} · ${esc(ct(j.tos_accepted_at))} · ${esc(j.tos_version || '')}` : 'Waiver not signed'}</p>
      ${base ? `<p class="hint">Frozen baseline: ${(base.lines || []).map((l) => `${esc(SURFACE_LABEL[l.surface_type])} ${esc(SERVICE_LABEL[l.service_type])} ${moneyFmt(l.line_total)}`).join(' · ')} · total ${moneyFmt(base.total)}</p>` : ''}
      <fieldset><legend>Pre-Wash Inspection &amp; Pre-Existing Damage Notes</legend>
        ${['cracked_concrete:Cracked concrete','peeling_paint:Peeling paint','brittle_shingles:Brittle shingles','loose_siding:Loose siding/trim','unsecured_fixtures:Unsecured fixtures','poor_seals:Poor seals'].map((pair) => { const [k, lab] = pair.split(':'); const on = (j.preexisting_damage_flags || []).includes(k); return `<label class="check"><input type="checkbox" data-flag="${esc(k)}" data-job="${esc(j.id)}" ${on ? 'checked' : ''}> ${esc(lab)}</label>`; }).join('')}
        <div class="f"><label>Inspection notes</label><textarea data-insp="${esc(j.id)}" rows="2">${esc(j.inspection_notes || '')}</textarea></div>
        <button class="btn sm" type="button" data-insp-save="${esc(j.id)}">Save inspection notes</button>
      </fieldset>
      <div class="actions">
        <button class="btn sm" data-st="paid" data-id="${esc(j.id)}">Paid</button>
        <button class="btn sm" data-st="customer_contact" data-id="${esc(j.id)}">Customer Contact</button>
        <button class="btn sm" data-st="services_declined" data-id="${esc(j.id)}">Services Declined</button>
        <button class="btn sm" data-st="payment_not_collected" data-id="${esc(j.id)}">Payment Not Collected</button>
        <button class="btn ghost sm" data-ref="${esc(j.id)}">Refund $25 Deposit</button>
      </div>
      <fieldset><legend>Post-job actuals</legend>
        <label class="check"><input type="checkbox" data-r="gas" data-j="${esc(j.id)}"> Gas</label>
        <label class="check"><input type="checkbox" data-r="chem" data-j="${esc(j.id)}"> Chemicals</label>
        <label class="check"><input type="checkbox" data-r="time" data-j="${esc(j.id)}"> Time</label>
        <label class="check"><input type="checkbox" data-r="other" data-j="${esc(j.id)}"> Other</label>
        <div class="f"><label>Actual miles</label><input data-am="${esc(j.id)}" type="number" value="${esc(String(j.actuals?.actual_miles || ''))}"></div>
        <div class="f"><label>Actual fuel $</label><input data-af="${esc(j.id)}" type="number" step="0.01" value="${esc(String(j.actuals?.actual_fuel_cost || ''))}"></div>
        <div class="f"><label>Actual chemicals $</label><input data-ac="${esc(j.id)}" type="number" step="0.01" value="${esc(String(j.actuals?.actual_chem_cost || ''))}"></div>
        <div class="f"><label>Minutes</label><input data-at="${esc(j.id)}" type="number" value="${esc(String(j.actuals?.actual_labor_minutes || ''))}"></div>
        <div class="f"><label>Other $</label><input data-ao="${esc(j.id)}" type="number" step="0.01" value="${esc(String(j.actuals?.other_cost || ''))}"></div>
        <button class="btn sm" data-act="${esc(j.id)}" type="button">Save actuals</button>
        ${j.actuals && proj ? `<p>Projected cost ${moneyFmt(proj.projected_total_cost)} vs actual ${moneyFmt(j.actuals.actual_total_cost)} · variance ${moneyFmt(j.actuals.variance_cost)}</p>` : ''}
      </fieldset>
      <p class="hint">Status log: ${api.statusLog(j.id).map((r) => `${esc(r.from_status)} → ${esc(r.to_status)} ${esc(ct(r.changed_at))}`).join(' · ') || 'none yet'}</p>
      </article>`;
  }

  async function saveActuals(id) {
    const j = api.job(id);
    const fuel = Number(panel.querySelector(`[data-af="${id}"]`).value) || 0;
    const chem = Number(panel.querySelector(`[data-ac="${id}"]`).value) || 0;
    const other = Number(panel.querySelector(`[data-ao="${id}"]`).value) || 0;
    const actual_total_cost = fuel + chem + other;
    const revenue = (j.amount_paid_cents || 0) / 100 || Number(j.adjusted_total ?? j.quoted_total ?? 0);
    const actual_profit = revenue - actual_total_cost;
    const proj = j.client_id ? jobCost(j, api.client(j.client_id), db()) : { projected_total_cost: 0 };
    j.actuals = {
      actual_miles: Number(panel.querySelector(`[data-am="${id}"]`).value) || 0,
      actual_fuel_cost: fuel, actual_chem_cost: chem, other_cost: other,
      actual_labor_minutes: Number(panel.querySelector(`[data-at="${id}"]`).value) || 0,
      actual_total_cost, actual_revenue: revenue, actual_profit,
      actual_margin_pct: revenue ? (actual_profit / revenue) * 100 : 0,
      variance_cost: actual_total_cost - (proj.projected_total_cost || 0),
      logged_at: new Date().toISOString(),
    };
    await api.saveJob(j); jobs();
  }

  function exportCsv() {
    const rows = [['id', 'name', 'status', 'quoted', 'paid_cents', 'date']].concat(api.jobs().map((j) => [j.id, j.req_name, j.status, j.quoted_total, j.amount_paid_cents, j.scheduled_date || j.preferred_date]));
    const blob = new Blob([rows.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pw-ledger.csv'; a.click();
  }

  function history() {
    panel.innerHTML = `<h2>Service history</h2><div class="f"><label for="hq">Search address, name, or Service ID</label><input id="hq" type="search"></div><div id="hout"></div>`;
    const run = () => {
      const hits = api.history(panel.querySelector('#hq').value);
      panel.querySelector('#hout').innerHTML = hits.map(({ client, jobs }) => {
        const last = {};
        for (const j of jobs) for (const s of j.req_services || []) {
          const key = `${s.surface_type}-${s.pressure_wash ? 'pw' : ''}${s.soft_wash ? 'sw' : ''}`;
          const d = j.scheduled_date || j.preferred_date;
          if (!last[key] || d > last[key].d) last[key] = { d, label: `${SURFACE_LABEL[s.surface_type]} ${[s.pressure_wash && 'pressure wash', s.soft_wash && 'soft wash'].filter(Boolean).join(' + ')}` };
        }
        return `<article class="clientcard"><h3>${esc(client.name)} · ${esc(client.service_id)}</h3><p class="meta">${esc(client.address)}</p>
          <p>${Object.values(last).map((x) => `${esc(x.label)} — last done ${esc(ctDate(x.d))}`).join('<br>') || 'No visits yet.'}</p>
          <ol>${jobs.map((j) => `<li>${esc(ctDate(j.scheduled_date || j.preferred_date))} · ${esc(STATUS_LABEL[j.status] || j.status)} · ${moneyFmt(j.adjusted_total ?? j.quoted_total ?? 0)} · ${esc(svcText(j.req_services))}</li>`).join('')}</ol></article>`;
      }).join('') || '<p class="hint">No matching properties.</p>';
    };
    panel.querySelector('#hq').oninput = run; run();
  }

  function calendar() {
    const [y, m] = calMonth.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const startPad = first.getUTCDay();
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const jobsBy = {};
    for (const j of api.jobs()) {
      const d = j.scheduled_date || j.preferred_date;
      if (d) (jobsBy[d] ||= []).push(j);
    }
    let cells = '<div class="cal">' + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<b>${d}</b>`).join('');
    for (let i = 0; i < startPad; i++) cells += '<span></span>';
    for (let d = 1; d <= days; d++) {
      const key = `${calMonth}-${String(d).padStart(2, '0')}`;
      cells += `<button type="button" data-day="${key}" class="${jobsBy[key] ? 'has' : ''}" aria-pressed="${calDay === key}">${d}</button>`;
    }
    cells += '</div>';
    const dayJobs = jobsBy[calDay] || [];
    panel.innerHTML = `<h2>Calendar</h2>
      <div class="actions"><button class="btn sm" id="prev-m" type="button">Previous</button><b>${esc(calMonth)}</b><button class="btn sm" id="next-m" type="button">Next</button></div>
      ${cells}
      <h3>${esc(ctDate(calDay))}</h3>
      ${dayJobs.map((j) => `<p>${esc(j.req_name)} · ${esc(j.req_address)} · ${esc(STATUS_LABEL[j.status] || j.status)}</p>`).join('') || '<p class="hint">No jobs this day.</p>'}
      <form id="sched" class="box"><h2>Schedule cleaning</h2>
      <div class="f"><label>Date</label><input id="sd" type="date" value="${esc(calDay)}"></div>
      <div class="f"><label>Client address</label><input id="sa" list="addrs"><datalist id="addrs">${api.clients().map((c) => `<option value="${esc(c.address)}">`).join('')}</datalist></div>
      <button class="btn" type="submit">Schedule</button></form>
      <div id="hist-drawer" class="hint"></div>`;
    panel.querySelector('#prev-m').onclick = () => { calMonth = shiftMonth(calMonth, -1); calendar(); };
    panel.querySelector('#next-m').onclick = () => { calMonth = shiftMonth(calMonth, 1); calendar(); };
    panel.querySelectorAll('[data-day]').forEach((b) => b.onclick = () => { calDay = b.dataset.day; calendar(); });
    panel.querySelector('#sa').oninput = () => {
      const hits = api.history(panel.querySelector('#sa').value);
      panel.querySelector('#hist-drawer').textContent = hits[0] ? `History: ${hits[0].jobs.length} visits · last ${hits[0].jobs[0] ? (hits[0].jobs[0].scheduled_date || hits[0].jobs[0].preferred_date) : '—'}` : '';
    };
    panel.querySelector('#sched').onsubmit = async (e) => {
      e.preventDefault();
      const addr = panel.querySelector('#sa').value;
      const c = api.clients().find((x) => normalizeAddress(x.address) === normalizeAddress(addr)) || await api.upsertClient({ name: 'Scheduled client', phone: '', address: addr, surfaces: [] });
      await api.saveJob({
        id: crypto.randomUUID(), client_id: c.id, service_id: c.service_id, request_type: 'repeat_booking',
        req_name: c.name, req_phone: c.phone, req_email: c.email, req_address: c.address, req_services: [],
        preferred_date: panel.querySelector('#sd').value, scheduled_date: panel.querySelector('#sd').value, status: 'scheduled',
        quoted_total: 0, amount_paid_cents: 0, created_at: new Date().toISOString(),
      });
      calendar();
    };
  }

  function shiftMonth(ym, delta) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  function mapView() {
    panel.innerHTML = `<h2>Client map</h2><p class="hint">Pins show every client. Pick a date to highlight that day's jobs.</p>
      <div class="f"><label>Highlight date</label><input id="md" type="date" value="${esc(calDay)}"></div><div id="map"></div>`;
    const day = panel.querySelector('#md');
    const draw = () => {
      if (map) { map.remove(); map = null; }
      map = L.map('map').setView([db().settings.home_lat, db().settings.home_lng], 11);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(map);
      L.marker([db().settings.home_lat, db().settings.home_lng]).addTo(map).bindPopup('Home base');
      const dayIds = new Set(api.jobs().filter((j) => (j.scheduled_date || j.preferred_date) === day.value).map((j) => j.client_id));
      for (const c of api.clients()) {
        if (c.lat == null) continue;
        const mk = L.marker([c.lat, c.lng]).addTo(map);
        const upcoming = api.jobs().find((j) => j.client_id === c.id && j.status === 'scheduled');
        mk.bindPopup(`<b>${esc(c.name)}</b><br>${esc(c.address)}<br>${esc(c.service_id)}<br>${upcoming ? 'Upcoming ' + esc(upcoming.scheduled_date) : 'No upcoming job'}${dayIds.has(c.id) ? '<br>On selected day' : ''}`);
      }
    };
    day.onchange = draw; setTimeout(draw, 30);
  }

  async function route() {
    panel.innerHTML = `<h2>Daily route manifest</h2>
      <div class="f"><label>Day</label><input id="rd" type="date" value="${esc(calDay)}"></div>
      <button class="btn" id="build-r" type="button">Build Daily Manifest</button>
      <div id="rout"></div>`;
    panel.querySelector('#build-r').onclick = async () => {
      const date = panel.querySelector('#rd').value;
      const home = { lat: db().settings.home_lat, lng: db().settings.home_lng, address: db().settings.home_base_address, home_base_address: db().settings.home_base_address };
      const jobs = api.jobs().filter((j) => (j.scheduled_date || j.preferred_date) === date && !['services_declined', 'cancelled'].includes(j.status)).map((j) => {
        const c = j.client_id ? api.client(j.client_id) : null;
        const geo = c || guessGeo(j.req_address);
        return { ...j, address: j.req_address, lat: geo.lat, lng: geo.lng, round_trip_miles: c?.round_trip_miles, region: regionOf(j.req_address, geo.lat, geo.lng), name: j.req_name, phone: j.req_phone };
      });
      const man = await buildManifest(home, jobs);
      panel.querySelector('#rout').innerHTML = `<p>Source: ${esc(man.source)} · clustered day ${esc(String(man.clustered_miles))} mi · standalone quoted ${esc(String(man.standalone_miles))} mi · saved ${esc(String(man.saved_miles))} mi</p>
        <div class="actions">${man.maps.map((leg, i) => `<a class="btn" target="_blank" rel="noopener" href="${esc(leg.url)}">Launch Route in Google Maps${man.maps.length > 1 ? ' · Leg ' + (i + 1) : ''}</a>`).join('')}</div>
        ${man.stops.map((s) => `<article class="stop"><h3>Stop ${s.stop} · ${esc(s.name)}</h3>
          <p class="meta">${esc(s.region)} · ${esc(s.address)} · ${esc(String(s.drive_min_from_prev))} min from previous<br>${esc(svcText(s.req_services))} · ${moneyFmt(s.quoted_total || 0)}</p>
          <div class="actions"><a class="btn sm" href="tel:${esc(s.phone)}">Call</a>
          <a class="btn sm" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.address)}">Navigate This Stop</a>
          <a class="btn ghost sm" href="${smsHref(s)}">Tap to text</a></div></article>`).join('') || '<p class="hint">No jobs on this day.</p>'}`;
    };
  }

  function localDateTimeValue(d = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function downloadCsv(filename, csv) {
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  }

  function yearChoices() {
    const years = new Set([Number(todayCT().slice(0, 4)), expenseYear]);
    for (const j of api.jobs()) {
      const y = chicagoYear(j.scheduled_date || j.preferred_date || j.paid_at || j.completed_at);
      if (y) years.add(y);
    }
    for (const e of api.expenses()) {
      const y = chicagoYear(e.expense_at);
      if (y) years.add(y);
    }
    return [...years].sort((a, b) => b - a);
  }

  function expenses() {
    const year = expenseYear;
    const allExpenses = api.expenses();
    const rollup = yearExpenseRollup({ jobs: api.jobs(), expenses: allExpenses, year });
    const mileage = yearMileageRollup({ jobs: api.jobs(), clients: api.clients(), settings: db().settings, year });
    const ledger = allExpenses
      .filter((e) => chicagoYear(e.expense_at) === year)
      .filter((e) => expenseFilter === 'all' || e.category === expenseFilter)
      .sort((a, b) => String(b.expense_at).localeCompare(String(a.expense_at)));
    const home = db().settings.home_base_address || 'Home base';
    panel.innerHTML = `<h2>Expenses &amp; Year Breakdown</h2>
      <div class="year-bar">
        <div class="f"><label for="exp-year">Year</label>
          <select id="exp-year">${yearChoices().map((y) => `<option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select>
        </div>
        <div class="actions">
          <button class="btn sm" id="exp-csv" type="button">Export Year CSV</button>
          <button class="btn ghost sm" id="mile-csv" type="button">Export Mileage Log CSV</button>
        </div>
      </div>
      <div class="cards">
        <div class="sc"><b>${moneyFmt(rollup.grossRevenue)}</b><span>Gross Revenue Collected</span></div>
        <div class="sc"><b>${moneyFmt(rollup.stripeFees)}</b><span>Estimated Stripe Fees</span></div>
        <div class="sc"><b>${moneyFmt(rollup.totalExpenses)}</b><span>Logged Business Expenses</span></div>
        <div class="sc"><b>${moneyFmt(rollup.netProfit)}</b><span>True Net Profit</span></div>
        <div class="sc"><b>${esc(String(rollup.marginPct))}%</b><span>Net margin</span></div>
      </div>
      <p class="hint">True Net Profit = Gross Revenue − Stripe Fees − Logged Business Expenses. Mileage is tracked separately for tax prep.</p>
      <div class="cost year-cost">
        <div class="rowline"><span>Gas</span><b>${moneyFmt(rollup.byCategory.gas)}</b></div>
        <div class="rowline"><span>Repairs</span><b>${moneyFmt(rollup.byCategory.repairs)}</b></div>
        <div class="rowline"><span>Tools</span><b>${moneyFmt(rollup.byCategory.tools)}</b></div>
        <div class="rowline"><span>Chemicals</span><b>${moneyFmt(rollup.byCategory.chemicals)}</b></div>
        <div class="rowline"><span>Other</span><b>${moneyFmt(rollup.byCategory.other)}</b></div>
        <div class="rowline"><span>Total Expenses</span><b>${moneyFmt(rollup.totalExpenses)}</b></div>
      </div>
      <h3>Monthly expenses</h3>
      <table class="rates"><thead><tr><th>Month</th><th>Logged expenses</th></tr></thead><tbody>
        ${MONTH_LABELS.map((label, i) => `<tr><td>${label}</td><td>${moneyFmt(rollup.monthly[i + 1] || 0)}</td></tr>`).join('')}
      </tbody></table>
      <h3>Year Mileage Summary</h3>
      <div class="cards">
        <div class="sc"><b>${esc(String(mileage.totalMiles))}</b><span>Total Business Miles</span></div>
        <div class="sc"><b>${esc(String(mileage.gallons))} gal</b><span>Estimated Fuel Used at ${esc(String(mileage.mpg))} MPG</span></div>
        <div class="sc"><b>${moneyFmt(mileage.irsDeduction)}</b><span>Estimated IRS Mileage Deduction at $${IRS_MILEAGE_RATE.toFixed(2)}/mi</span></div>
      </div>
      <p class="hint">IRS amount is an estimate for tax prep, using $${IRS_MILEAGE_RATE.toFixed(2)} per business mile. Round-trip miles are Home Base → Job Address → Home Base from ${esc(home)}.</p>
      <h3>Add an Expense</h3>
      <form id="exp-form" class="expense-form">
        <div class="f"><label for="exp-cat">Category</label>
          <select id="exp-cat">${EXPENSE_CATEGORIES.map((c) => `<option value="${c}">${esc(EXPENSE_CATEGORY_LABEL[c])}</option>`).join('')}</select>
        </div>
        <div class="f"><label for="exp-cost">Cost ($)</label><input id="exp-cost" type="number" min="0" step="0.01" required></div>
        <div class="f"><label for="exp-card">Card / Payment Method Used</label><input id="exp-card" placeholder="Business Visa ••1234, Personal Debit, or Cash"></div>
        <div class="f"><label for="exp-notes">Notes</label><textarea id="exp-notes" rows="2"></textarea></div>
        <div class="f"><label for="exp-when">Date &amp; Time</label><input id="exp-when" type="datetime-local" required></div>
        <p class="err" id="exp-err" role="alert"></p>
        <button class="btn" type="submit">Add Expense</button>
      </form>
      <h3>Expense Ledger</h3>
      <div class="f"><label for="exp-filter">Filter by category</label>
        <select id="exp-filter">
          <option value="all" ${expenseFilter === 'all' ? 'selected' : ''}>All categories</option>
          ${EXPENSE_CATEGORIES.map((c) => `<option value="${c}" ${expenseFilter === c ? 'selected' : ''}>${esc(EXPENSE_CATEGORY_LABEL[c])}</option>`).join('')}
        </select>
      </div>
      ${ledger.map((e) => `<article class="jobcard expense-row">
        <h3>${moneyFmt((e.amount_cents || 0) / 100)} · <span class="badge exp-${esc(e.category)}">${esc(EXPENSE_CATEGORY_LABEL[e.category] || e.category)}</span></h3>
        <p class="meta">${esc(ct(e.expense_at))} · ${esc(e.card_used || 'Payment method not noted')}</p>
        <p>${esc(e.notes || 'No notes')}</p>
        <button class="btn ghost sm" type="button" data-del-exp="${esc(e.id)}">Delete</button>
      </article>`).join('') || '<p class="hint">No expenses logged for this year yet.</p>'}
      <h3>Mileage Tracker</h3>
      ${mileage.trips.map((t) => `<article class="jobcard mile-row">
        <h3>${esc(ctDate(t.date))} · ${esc(t.customer)}</h3>
        <p class="meta">${esc(home)} → ${esc(t.address)} → ${esc(home)}</p>
        <p class="hint">${t.source === 'odometer' ? 'Odometer override' : 'Estimated round trip'} · Est. Fuel ${esc(String(t.gallons))} gal</p>
        <div class="mile-edit">
          <div class="f"><label for="mi-${esc(t.job.id)}">Round-Trip Miles</label>
            <input id="mi-${esc(t.job.id)}" data-mile="${esc(t.job.id)}" type="number" min="0" step="0.1" value="${esc(String(t.miles))}">
          </div>
          <button class="btn sm" type="button" data-save-mile="${esc(t.job.id)}">Save</button>
        </div>
      </article>`).join('') || '<p class="hint">No scheduled, paid, or completed jobs in this year.</p>'}`;

    const when = panel.querySelector('#exp-when');
    if (when && !when.value) when.value = localDateTimeValue();
    panel.querySelector('#exp-year').onchange = () => {
      expenseYear = Number(panel.querySelector('#exp-year').value);
      expenses();
    };
    panel.querySelector('#exp-filter').onchange = () => {
      expenseFilter = panel.querySelector('#exp-filter').value;
      expenses();
    };
    panel.querySelector('#exp-csv').onclick = () => downloadCsv(`water-works-expenses-${year}.csv`, expensesYearCsv(allExpenses, year));
    panel.querySelector('#mile-csv').onclick = () => downloadCsv(`water-works-mileage-${year}.csv`, mileageYearCsv(mileage.trips, home));
    panel.querySelector('#exp-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const err = panel.querySelector('#exp-err');
      err.textContent = '';
      const cents = dollarsToCents(panel.querySelector('#exp-cost').value);
      const whenVal = panel.querySelector('#exp-when').value;
      if (cents == null) { err.textContent = 'Enter a cost of $0 or more.'; return; }
      if (!whenVal) { err.textContent = 'Pick the date and time for this expense.'; return; }
      try {
        await api.addExpense({
          category: panel.querySelector('#exp-cat').value,
          amount_cents: cents,
          card_used: panel.querySelector('#exp-card').value.trim(),
          notes: panel.querySelector('#exp-notes').value.trim(),
          expense_at: new Date(whenVal).toISOString(),
        });
        expenseYear = chicagoYear(new Date(whenVal).toISOString()) || expenseYear;
        expenses();
      } catch (e) {
        err.textContent = e.message;
      }
    };
    panel.querySelectorAll('[data-del-exp]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('Delete this expense?')) return;
        await api.deleteExpense(b.dataset.delExp);
        expenses();
      };
    });
    panel.querySelectorAll('[data-save-mile]').forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.saveMile;
        const miles = Number(panel.querySelector(`[data-mile="${id}"]`).value);
        if (!Number.isFinite(miles) || miles < 0) return;
        const job = api.job(id);
        job.actuals = { ...(job.actuals || {}), actual_miles: miles, logged_at: new Date().toISOString() };
        job.round_trip_miles = miles;
        await api.saveJob(job);
        expenses();
      };
    });
  }

  function fieldReference() {
    panel.innerHTML = fieldReferenceHtml(fieldState);
    bindFieldReference(panel, fieldState, (next) => {
      fieldState = next;
      saveFieldState(typeof localStorage === 'undefined' ? null : localStorage, fieldState);
      fieldReference();
    });
  }

  function settings() {
    const s = db().settings;
    const lat = homeGeo?.lat ?? s.home_lat;
    const lng = homeGeo?.lng ?? s.home_lng;
    panel.innerHTML = `<h2>Settings</h2>
      <div class="f"><label>Business name</label><input id="bn" value="${esc(s.business_name || 'Water Works Wash and Cleaning Service')}"></div>
      <div class="f"><label for="hb">Home Base Address</label><input id="hb" value="${esc(s.home_base_address)}" placeholder="Street address, city, MS"></div>
      <div class="actions"><button class="btn sm" id="geo-home" type="button">Geocode</button></div>
      <p class="hint" id="home-geo">Home base coordinates: ${esc(String(lat ?? '—'))}, ${esc(String(lng ?? '—'))}. Round-trip job miles start and end here.</p>
      <p class="err" id="home-geo-err" role="alert"></p>
      <div class="f"><label>Fuel $/gal</label><input id="fp" type="number" step="0.01" value="${esc(String(s.fuel_price_per_gal))}"></div>
      <div class="f"><label>Truck MPG</label><input id="mpg" type="number" step="0.1" value="${esc(String(s.truck_mpg))}"></div>
      <div class="f"><label>Minimum charge</label><input id="mn" type="number" value="${esc(String(s.minimum_charge))}"></div>
      <div class="f"><label>Due-for-repeat months</label><input id="due" type="number" value="${esc(String(s.due_repeat_months))}"></div>
      <h3>Rate table ($/sq ft)</h3>
      <table class="rates"><thead><tr><th>Surface</th><th>Service</th><th>Grime</th><th>Rate</th><th>On</th></tr></thead><tbody>
      ${db().rates.map((r, i) => `<tr><td>${esc(SURFACE_LABEL[r.surface_type])}</td><td>${esc(SERVICE_LABEL[r.service_type])}</td><td>${esc(GRIME_LABEL[r.grime_level])}</td>
        <td><input data-rate="${i}" type="number" step="0.01" value="${esc(String(r.rate_per_sqft))}"></td>
        <td><input data-en="${i}" type="checkbox" ${r.enabled !== false ? 'checked' : ''}></td></tr>`).join('')}
      </tbody></table>
      <h3>Chemicals</h3>
      ${db().chemicals.map((c, i) => `<div class="f"><label>${esc(c.name)} cost / ${esc(c.unit)}</label><input data-chem="${i}" type="number" step="0.01" value="${esc(String(c.cost_per_unit))}"></div>`).join('')}
      <div class="actions"><button class="btn" id="save-s" type="button">Save settings</button>
      <button class="btn ghost" id="reset-d" type="button">Reset demo data</button></div>
      <p class="hint">SMS stays on tap-to-text until a provider is registered. Webhook hooks live in the pw-sms and pw-portal Edge Functions.</p>`;
    panel.querySelector('#geo-home').onclick = async () => {
      const err = panel.querySelector('#home-geo-err');
      err.textContent = '';
      const address = panel.querySelector('#hb').value.trim();
      if (address.length < 5) { err.textContent = 'Enter the full home base street address.'; return; }
      try {
        const geo = await api.geocodeAddress(address);
        if (geo?.lat == null || geo?.lng == null) throw new Error('Could not geocode that home base address.');
        homeGeo = { lat: Number(geo.lat), lng: Number(geo.lng) };
        panel.querySelector('#home-geo').textContent = `Home base coordinates: ${homeGeo.lat}, ${homeGeo.lng}. Save settings to use this pin for round-trip miles.`;
      } catch (e) {
        err.textContent = e.message;
      }
    };
    panel.querySelector('#save-s').onclick = async () => {
      await api.saveSettings({
        business_name: panel.querySelector('#bn').value,
        home_base_address: panel.querySelector('#hb').value,
        home_lat: homeGeo?.lat ?? db().settings.home_lat,
        home_lng: homeGeo?.lng ?? db().settings.home_lng,
        fuel_price_per_gal: Number(panel.querySelector('#fp').value),
        truck_mpg: Number(panel.querySelector('#mpg').value),
        minimum_charge: Number(panel.querySelector('#mn').value),
        due_repeat_months: Number(panel.querySelector('#due').value),
      });
      homeGeo = null;
      const rates = db().rates.map((r, i) => ({ ...r, rate_per_sqft: Number(panel.querySelector(`[data-rate="${i}"]`).value), enabled: panel.querySelector(`[data-en="${i}"]`).checked }));
      await api.saveRates(rates);
      const chemicals = db().chemicals.map((c, i) => ({ ...c, cost_per_unit: Number(panel.querySelector(`[data-chem="${i}"]`).value) }));
      await api.saveChemicals(chemicals);
      settings();
    };
    panel.querySelector('#reset-d').onclick = () => { api.reset(); settings(); };
  }

  bindQuickQuote();
  show('inbox');
}
