import {
  esc, ct, ctDate, moneyFmt, todayCT, SURFACES, SERVICES, GRIME, SURFACE_LABEL, SERVICE_LABEL, GRIME_LABEL, STATUS_LABEL,
  quoteLines, costAnalysis, canRefundDeposit, paymentPlan, normalizeAddress, roundTripMiles, stripeProcessingFee,
  WHOLE_HOME_DISCOUNT_LABEL, jobBalanceDueCents, jobHasPaidAmount, jobPaidCents, nextFridayDate, isCompletedUnpaidJob, formatAccountDate,
  EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABEL, yearExpenseRollup, yearMileageRollup, dollarsToCents,
  expensesYearCsv, mileageYearCsv, MONTH_LABELS, chicagoYear, IRS_MILEAGE_RATE,
  DEFAULT_ADMIN_ACCOUNTS, isCustomerReturning, overviewRollup,
  routeTechFor, techJobBreakdown, normalizeStops,
  nec1099Threshold, is1099Contractor, contractorSplitPct, w9OnFile, contractorJobPayoutCents, jobPayoutOverrideCents,
  contractor1099Summary, contractor1099Csv,
} from '../quote-math.js?v=17';
import { demoApi, guessGeo, jobCost, createLiveApi } from '../store.js?v=19';
import { buildManifest, regionOf } from '../route-math.js';
import {
  lookupProperty, propertyIntelHtml, phoneQuoteHtml, jobIntelBlock, MIN_LOOKUP_CHARS,
} from '../property-lookup.js?v=13';
import {
  FIELD_TAB_ID, loadFieldState, saveFieldState, fieldReferenceHtml, bindFieldReference,
} from './field-reference.js?v=20';
import { mountQuickQuote, googleKeySettingsHtml, bindGoogleKeySettings } from './satellite-measure.js?v=20';
import {
  checkServiceArea, checkPoint, homeBaseFrom, adminBadgeHtml, adminWarningHtml, ensureServiceAreaStyle,
} from '../service-area.js?v=20261224sa1';

// [BOT-DECIDED] Default landing tab is 'overview' so Gary, Kevin, or any new admin sees Company Combined Totals + Per-Person Breakdown immediately.
// [BOT-DECIDED] Active admin identity ('gary', 'kevin', etc.) persists in localStorage ('pw_active_admin_id') so each phone stays signed into its own queue.
const ACTIVE_ADMIN_KEY = 'pw_active_admin_id';
const SWATCH_COLORS = ['#fde047', '#38bdf8', '#4ade80', '#f472b6', '#fb923c', '#a78bfa'];

export async function mountAdmin(root, opts) {
  const api = opts.mode === 'demo' ? demoApi() : await createLiveApi(opts);
  const panel = root.querySelector('#panel');
  const teamBar = root.querySelector('#team-bar');
  const toastEl = root.querySelector('#admin-toast');
  const tabs = [...root.querySelectorAll('[role=tab]')];
  let tab = 'overview';
  let activeAdminId = loadSavedAdminId();
  let queueFilter = 'all'; // 'all' | 'mine' | 'unassigned' | <adminId>
  let jobsStatusFilter = 'all';
  let selectedClient = null;
  let selectedJob = null;
  let editingAccountId = null;
  let teamStopsDraft = null; // ordered pre-service stops being edited in the Team form
  let teamStopsDraftFor = undefined;
  let calMonth = todayCT().slice(0, 7);
  let calDay = todayCT();
  let map;
  let expenseYear = Number(todayCT().slice(0, 4));
  let expenseFilter = 'all';
  let homeGeo = null;
  let toastTimer = null;
  const clientDrafts = {};
  let fieldState = loadFieldState(typeof localStorage === 'undefined' ? null : localStorage);

  function loadSavedAdminId() {
    try { return localStorage.getItem(ACTIVE_ADMIN_KEY) || 'gary'; } catch { return 'gary'; }
  }
  function saveAdminId(id) {
    activeAdminId = id;
    try { localStorage.setItem(ACTIVE_ADMIN_KEY, id); } catch { /* ignore */ }
  }

  function accounts() {
    const list = api.adminAccounts ? api.adminAccounts() : DEFAULT_ADMIN_ACCOUNTS;
    return Array.isArray(list) && list.length ? list : DEFAULT_ADMIN_ACCOUNTS;
  }
  function activeAccounts() {
    return accounts().filter((a) => a.active !== false);
  }
  function currentAdmin() {
    const act = activeAccounts();
    return act.find((a) => a.id === activeAdminId) || act[0] || DEFAULT_ADMIN_ACCOUNTS[0];
  }
  function accountById(id) {
    if (!id) return null;
    return accounts().find((a) => a.id === id) || null;
  }

  function toast(message, isErr = false) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.toggle('is-err', !!isErr);
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4500);
  }

  function filterByQueue(list) {
    if (queueFilter === 'all') return list;
    if (queueFilter === 'mine') {
      const me = currentAdmin();
      return list.filter((j) => j.assigned_admin_id === me.id);
    }
    if (queueFilter === 'unassigned') {
      return list.filter((j) => !j.assigned_admin_id);
    }
    return list.filter((j) => j.assigned_admin_id === queueFilter);
  }

  function queueLabel() {
    if (queueFilter === 'all') return 'All Team';
    if (queueFilter === 'mine') return `My Queue (${currentAdmin().display_name})`;
    if (queueFilter === 'unassigned') return 'Unassigned';
    return accountById(queueFilter)?.display_name || queueFilter;
  }

  function updateTabCounts() {
    const allJobs = api.jobs();
    const inboxCount = filterByQueue(allJobs.filter((j) => j.status === 'pending_review')).length;
    const activeCount = filterByQueue(allJobs.filter((j) => ['scheduled', 'customer_contact', 'payment_not_collected'].includes(j.status))).length;
    const tcInbox = root.querySelector('#tc-inbox');
    const tcJobs = root.querySelector('#tc-jobs');
    if (tcInbox) tcInbox.textContent = inboxCount ? String(inboxCount) : '';
    if (tcJobs) tcJobs.textContent = activeCount ? String(activeCount) : '';
  }

  function renderTeamBar() {
    if (!teamBar) return;
    const act = activeAccounts();
    const me = currentAdmin();
    activeAdminId = me.id;
    teamBar.innerHTML = `
      <div class="team-who">
        <label for="active-admin-sel">Signed in as</label>
        <select id="active-admin-sel" aria-label="Active team member">
          ${act.map((a) => `<option value="${esc(a.id)}" ${a.id === me.id ? 'selected' : ''}>${esc(a.display_name)} (${esc(a.role)})</option>`).join('')}
        </select>
      </div>
      <div class="team-pills" role="group" aria-label="Filter queue by team member">
        <button type="button" class="pill-btn" data-qfilter="all" aria-pressed="${queueFilter === 'all'}">All Team</button>
        <button type="button" class="pill-btn" data-qfilter="mine" aria-pressed="${queueFilter === 'mine'}"><span class="pill-dot" style="background:${esc(me.color || '#fde047')}"></span>My Queue (${esc(me.display_name)})</button>
        ${act.map((a) => `<button type="button" class="pill-btn" data-qfilter="${esc(a.id)}" aria-pressed="${queueFilter === a.id}"><span class="pill-dot" style="background:${esc(a.color || '#38bdf8')}"></span>${esc(a.display_name)}</button>`).join('')}
        <button type="button" class="pill-btn" data-qfilter="unassigned" aria-pressed="${queueFilter === 'unassigned'}">Unassigned</button>
      </div>
    `;
    teamBar.querySelector('#active-admin-sel').onchange = (e) => {
      saveAdminId(e.target.value);
      renderTeamBar();
      updateTabCounts();
      RENDER[tab]();
      toast(`Switched active view to ${currentAdmin().display_name}.`);
    };
    teamBar.querySelectorAll('[data-qfilter]').forEach((btn) => {
      btn.onclick = () => {
        queueFilter = btn.dataset.qfilter;
        renderTeamBar();
        updateTabCounts();
        RENDER[tab]();
      };
    });
  }

  // Hero action buttons (outside #app in main header)
  const toggleQqBtn = document.getElementById('toggle-qq');
  const qqBox = root.querySelector('#quick-quote');
  const closeQqBtn = root.querySelector('#close-qq');
  const goTeamBtn = document.getElementById('go-team');
  if (toggleQqBtn && qqBox) {
    toggleQqBtn.onclick = () => {
      if (tab === 'estimator') {
        show('overview');
      } else {
        show('estimator');
        root.querySelector('#qq-address')?.focus();
      }
    };
  }
  if (closeQqBtn && qqBox) {
    closeQqBtn.onclick = () => {
      qqBox.hidden = true;
      toggleQqBtn?.setAttribute('aria-expanded', 'false');
      if (tab === 'estimator') show('overview');
    };
  }
  if (goTeamBtn) {
    goTeamBtn.onclick = () => show('team');
  }

  tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  function estimatorView() {
    panel.innerHTML = '';
    if (qqBox) {
      qqBox.hidden = false;
      toggleQqBtn?.setAttribute('aria-expanded', 'true');
    }
  }

  function show(id) {
    if (!RENDER[id]) id = 'overview';
    tab = id;
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === id)));
    root.querySelector(`[data-tab="${id}"]`)?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    if (qqBox) {
      const open = id === 'estimator';
      qqBox.hidden = !open;
      toggleQqBtn?.setAttribute('aria-expanded', String(open));
    }
    renderTeamBar();
    updateTabCounts();
    RENDER[id]();
    decorateServiceArea();
  }

  const RENDER = {
    overview,
    estimator: estimatorView,
    inbox,
    jobs,
    clients,
    calendar,
    route,
    map: mapView,
    history,
    expenses,
    team,
    settings,
    [FIELD_TAB_ID]: fieldReference,
  };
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
        out.innerHTML = `<div data-sa-qq></div>${propertyIntelHtml(quickIntel)}${phoneQuoteHtml(sq, quickIntel, db().settings, { costHtml: quickCostHtml(sq) })}`;
        flagQuickQuoteArea(address, quickIntel);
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
    return `<div class="cost"><div class="rowline"><span>Fuel (${esc(String(db().settings.truck_mpg || 8))} MPG)</span><b>${esc(String(cost.fuel_gallons))} gal · ${moneyFmt(cost.projected_fuel_cost)}</b></div>
      <div class="rowline"><span>Chemicals (Classic = $0)</span><b>${moneyFmt(cost.projected_chem_cost)}</b></div>
      <div class="rowline"><span>Stripe processing fee (2.9% + $0.30)</span><b>${moneyFmt(cost.projected_stripe_fee)}</b></div>
      <div class="rowline"><span>Projected cost</span><b>${moneyFmt(cost.projected_total_cost)}</b></div>
      <div class="rowline"><span>Net profit / margin</span><b class="tone-${cost.tone}">${moneyFmt(cost.projected_profit)} · ${esc(String(cost.projected_margin_pct))}%</b></div></div>`;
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

  // Update only the calculated quote & cost block so inputs never lose cursor or mobile keyboard focus.
  function bindQuickSqft() {
    const inputs = [...root.querySelectorAll('[data-qq-sqft]')];
    if (!inputs.length) return;
    const refresh = () => {
      const box = root.querySelector('#qq-results .phone-quote');
      if (!box || !quickIntel) return;
      const sq = {
        pad: root.querySelector('#qq-sqft-pad')?.value,
        home: root.querySelector('#qq-sqft-home')?.value,
        roof: root.querySelector('#qq-sqft-roof')?.value,
      };
      const tmp = document.createElement('div');
      tmp.innerHTML = phoneQuoteHtml(sq, quickIntel, db().settings, { costHtml: quickCostHtml(sq) });
      const nextCost = tmp.querySelector('.cost');
      const curCost = box.querySelector('.cost');
      if (nextCost && curCost) curCost.replaceWith(nextCost);
    };
    inputs.forEach((inp) => { inp.oninput = refresh; });
  }

  function travelMiles(intel) {
    if (intel?.lat == null || intel?.lng == null) return 0;
    return roundTripMiles(
      { lat: db().settings.home_lat, lng: db().settings.home_lng },
      { lat: Number(intel.lat), lng: Number(intel.lng) },
    );
  }

  // ==================== 1. GENERAL OVERVIEW TAB ====================
  // ==================== YTD 1099 CONTRACTOR PAYOUTS (Overview) ====================
  let tax1099Year = Number(todayCT().slice(0, 4));

  function contractors1099() {
    return accounts().filter((a) => is1099Contractor(a));
  }

  function tax1099YearChoices() {
    const years = new Set([Number(todayCT().slice(0, 4)), tax1099Year]);
    for (const j of api.jobs()) {
      const y = chicagoYear(j.completed_at || j.scheduled_date || j.preferred_date || j.created_at);
      if (y) years.add(y);
    }
    return [...years].sort((a, b) => b - a);
  }

  function contractor1099CardHtml() {
    const list = contractors1099();
    const threshold = nec1099Threshold(tax1099Year);
    const thresholdLabel = '$' + threshold.toLocaleString('en-US');
    const rows = list.map((a) => {
      const s = contractor1099Summary(a, api.jobs(), tax1099Year);
      const pct = Math.min(100, Math.round((s.ytd_payout_cents / (threshold * 100)) * 100));
      return `<article class="c1099-row" data-c1099-row="${esc(a.id)}">
        <div class="person-head">
          <div class="person-id">
            <span class="avatar-dot" style="background:${esc(a.color || '#38bdf8')}">${esc((a.display_name || '?').charAt(0).toUpperCase())}</span>
            <div>
              <h3>${esc(a.display_name)}</h3>
              <span class="person-role">1099 Contractor · ${esc(String(s.split_pct))}% split${a.id === 'kevin' && Number(s.split_pct) === 70 ? ' <span class="bot-decided">[BOT-DECIDED] 70% default</span>' : ''}</span>
            </div>
          </div>
          <span class="badge ${s.w9_on_file ? 'c1099-ok' : 'c1099-warn'}" data-c1099-w9>${esc(s.w9_label)}</span>
        </div>
        <div class="c1099-stats">
          <div><b data-c1099-jobs>${s.paid_jobs_count}</b><span>Paid Jobs</span></div>
          <div><b data-c1099-gross>${moneyFmt(s.gross_collected_cents / 100)}</b><span>Gross Collected</span></div>
          <div><b>${esc(String(s.split_pct))}%</b><span>Payout Split</span></div>
          <div class="is-payout"><b data-c1099-payout>${moneyFmt(s.ytd_payout_cents / 100)}</b><span>YTD 1099 Payout</span></div>
        </div>
        <div class="c1099-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(a.display_name)} progress toward the ${esc(thresholdLabel)} 1099-NEC threshold">
          <span style="width:${pct}%" class="${s.required ? 'is-required' : ''}"></span>
        </div>
        <div class="c1099-foot">
          <span class="badge ${s.required ? 'c1099-required' : 'c1099-under'}" data-c1099-status>${esc(s.status_label)}</span>
          <span class="hint">${s.required ? `At or above the ${esc(thresholdLabel)} ${esc(String(tax1099Year))} threshold.` : `${moneyFmt(s.remaining_cents / 100)} more until the ${esc(thresholdLabel)} threshold.`}</span>
          <button class="btn sm" type="button" data-c1099-csv="${esc(a.id)}">Export 1099 CSV</button>
        </div>
      </article>`;
    }).join('');
    return `<section class="box c1099-card" id="c1099-card" aria-labelledby="c1099-h">
      <div class="sec-head">
        <div>
          <h2 id="c1099-h">Year-to-Date 1099 Contractor Payouts</h2>
          <p class="sec-sub">Tracks what each 1099 contractor was paid on jobs assigned to them. Payout = amount collected × their split %, unless a job has a custom payout override in Jobs &amp; Ledger.</p>
        </div>
        <div class="f c1099-year"><label for="c1099-year">Tax Year</label>
          <select id="c1099-year">${tax1099YearChoices().map((y) => `<option value="${y}" ${y === tax1099Year ? 'selected' : ''}>${y}</option>`).join('')}</select>
        </div>
      </div>
      <p class="hint" data-c1099-threshold>IRS Form 1099-NEC filing threshold for ${esc(String(tax1099Year))}: <b>${esc(thresholdLabel)}</b>${tax1099Year >= 2027 ? ' (2027 and later; indexed for inflation)' : tax1099Year === 2026 ? ' (raised from $600 starting with 2026 payments)' : ''}. Forms are due to contractors and the IRS by January 31 of the following year (moved to the next business day when that falls on a weekend).</p>
      ${list.length ? `<div class="c1099-list">${rows}</div>` : `<div class="empty-state"><h3>No 1099 contractors yet</h3><p>Open the Team tab, edit a team member, and turn on <b>1099 Contractor</b>.</p><button class="btn sm" type="button" id="c1099-go-team">Open Team</button></div>`}
    </section>`;
  }

  function bind1099Card() {
    panel.querySelector('#c1099-year')?.addEventListener('change', (ev) => {
      tax1099Year = Number(ev.target.value) || tax1099Year;
      overview();
    });
    panel.querySelector('#c1099-go-team')?.addEventListener('click', () => show('team'));
    panel.querySelectorAll('[data-c1099-csv]').forEach((b) => {
      b.onclick = () => {
        const a = accountById(b.dataset.c1099Csv);
        if (!a) return;
        const slug = String(a.display_name || a.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'contractor';
        downloadCsv(`water-works-1099-${slug}-${tax1099Year}.csv`, contractor1099Csv(a, api.jobs(), tax1099Year));
        toast(`Exported ${tax1099Year} 1099 CSV for ${a.display_name}.`);
      };
    });
  }

  // ==================== 1099 PAYOUT ON JOBS & LEDGER ====================
  function contractorPayoutHtml(j) {
    const acct = j.assigned_admin_id ? accountById(j.assigned_admin_id) : null;
    if (!acct || !is1099Contractor(acct)) return '';
    const override = jobPayoutOverrideCents(j);
    const payout = contractorJobPayoutCents(j, acct);
    const split = contractorSplitPct(acct);
    const collected = jobPaidCents(j);
    return `<div class="c1099-job" data-c1099-job="${esc(j.id)}">
      <div class="rowline"><span>1099 payout to ${esc(acct.display_name)}</span><b data-c1099-job-payout>${moneyFmt(payout / 100)}</b></div>
      <p class="hint">${override != null
        ? `Custom payout override for this job (split would be ${esc(String(split))}% of ${moneyFmt(collected / 100)} collected).`
        : `${esc(String(split))}% of ${moneyFmt(collected / 100)} collected${collected ? '' : ' (nothing collected yet)'}.`}</p>
      <div class="c1099-override">
        <div class="f"><label for="c1099-ov-${esc(j.id)}">Custom payout for this job ($, optional)</label>
          <input id="c1099-ov-${esc(j.id)}" data-c1099-ov="${esc(j.id)}" type="number" inputmode="decimal" min="0" step="0.01" value="${override != null ? esc((override / 100).toFixed(2)) : ''}" placeholder="${esc((Math.round(collected * split / 100) / 100).toFixed(2))}"></div>
        <button class="btn ghost sm" type="button" data-c1099-ov-save="${esc(j.id)}">Save Payout</button>
      </div>
    </div>`;
  }

  function bindContractorPayouts() {
    panel.querySelectorAll('[data-c1099-ov-save]').forEach((b) => {
      b.onclick = async () => {
        const id = b.dataset.c1099OvSave;
        const j = api.job(id);
        if (!j) return;
        const raw = panel.querySelector(`[data-c1099-ov="${id}"]`).value.trim();
        if (raw !== '' && (!(Number(raw) >= 0))) { toast('Custom payout must be $0 or more, or blank to use the split %.', true); return; }
        j.contractor_payout_cents = raw === '' ? null : Math.round(Number(raw) * 100);
        try {
          await api.saveJob(j);
          toast(raw === '' ? `Payout for ${j.req_name} reset to the split %.` : `Saved custom payout of ${moneyFmt(Number(raw))} for ${j.req_name}.`);
        } catch (e) {
          toast(e.message || 'Could not save custom payout.', true);
        }
        jobs();
      };
    });
  }

  function overview() {
    const data = db();
    const rollup = overviewRollup({
      jobs: api.jobs(),
      clients: api.clients(),
      accounts: accounts(),
      settings: data.settings,
      chemicals: data.chemicals,
      usage: data.usage,
      rates: data.rates,
    });
    const c = rollup.combined;
    const activeName = currentAdmin().display_name;
    panel.innerHTML = `
      <div class="sec-head">
        <div>
          <h2>General Overview</h2>
          <p class="sec-sub">Company-wide totals and per-person breakdown across every quote and job. Tap any person to jump straight to their queue.</p>
        </div>
        <div class="actions">
          <button class="btn sm" type="button" id="ov-my-queue">Open ${esc(activeName)}’s Queue</button>
          <button class="btn ghost sm" type="button" id="ov-manage-team">Manage Team</button>
        </div>
      </div>

      <div class="kpi-grid" aria-label="Company combined totals">
        <div class="kpi-card">
          <span class="kpi-label">Total Quotes</span>
          <b class="kpi-val">${c.quotesCount}</b>
          <span class="kpi-sub">Waiting in Inbox</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Scheduled Jobs</span>
          <b class="kpi-val">${c.scheduledCount}</b>
          <span class="kpi-sub">${c.todayCount} on today’s schedule</span>
        </div>
        <div class="kpi-card is-profit">
          <span class="kpi-label">Completed Jobs</span>
          <b class="kpi-val">${c.completedCount}</b>
          <span class="kpi-sub">Marked paid / finished</span>
        </div>
        <div class="kpi-card is-rev">
          <span class="kpi-label">Gross Revenue</span>
          <b class="kpi-val">${moneyFmt(c.grossRevenue)}</b>
          <span class="kpi-sub">Active &amp; completed jobs</span>
        </div>
        <div class="kpi-card is-cost">
          <span class="kpi-label">Total Costs</span>
          <b class="kpi-val">${moneyFmt(c.totalCosts)}</b>
          <span class="kpi-sub">Fuel ${moneyFmt(c.fuelCost)} · Chems ${moneyFmt(c.chemCost)} · Stripe ${moneyFmt(c.stripeFees)}</span>
        </div>
        <div class="kpi-card is-profit">
          <span class="kpi-label">Net Profit</span>
          <b class="kpi-val">${moneyFmt(c.netProfit)}</b>
          <span class="kpi-sub">${esc(String(c.marginPct))}% net margin (@ ${esc(String(data.settings.truck_mpg || 8))} MPG)</span>
        </div>
      </div>

      <div class="action-strip" aria-label="Quick field actions">
        <button class="action-tile" type="button" id="ov-jump-estimator">
          <div><b>Sq-Ft</b><span>Satellite Slab, Home &amp; Roof Estimator</span></div>
          <span>Measure →</span>
        </button>
        <button class="action-tile" type="button" id="ov-jump-today">
          <div><b>${c.todayCount}</b><span>Today’s Jobs (${esc(ctDate(todayCT()))})</span></div>
          <span>View →</span>
        </button>
        <button class="action-tile" type="button" id="ov-jump-deposits">
          <div><b>${c.pendingDepositsCount}</b><span>Pending $25 Deposits</span></div>
          <span>Review →</span>
        </button>
        <button class="action-tile" type="button" id="ov-jump-unpaid">
          <div><b>${moneyFmt(c.unpaidBalance)}</b><span>Remaining Balance to Collect</span></div>
          <span>Collect →</span>
        </button>
      </div>

      <div class="sec-head" style="margin-top:8px">
        <div>
          <h2>Per-Person Breakdown</h2>
          <p class="sec-sub">Click any team member (or Unassigned) to open their filtered quotes and schedule.</p>
        </div>
      </div>

      <div class="person-grid">
        ${rollup.people.map((p) => {
          const initial = (p.display_name || '?').trim().charAt(0).toUpperCase();
          return `<button type="button" class="person-card" data-person-jump="${esc(p.id)}">
            <div class="person-head">
              <div class="person-id">
                <span class="avatar-dot" style="background:${esc(p.color || '#38bdf8')}">${esc(initial)}</span>
                <div>
                  <h3>${esc(p.display_name)}</h3>
                  <span class="person-role">${esc(p.role)}${p.active === false ? ' · inactive' : ''}</span>
                </div>
              </div>
              <span class="person-cta">Open Queue →</span>
            </div>
            <div class="person-counts">
              <div><b>${p.quotesCount}</b><span>Quotes</span></div>
              <div><b>${p.scheduledCount}</b><span>Scheduled</span></div>
              <div><b>${p.completedCount}</b><span>Completed</span></div>
            </div>
            <div class="person-money">
              <div class="rowline"><span>Revenue</span><b>${moneyFmt(p.grossRevenue)}</b></div>
              <div class="rowline"><span>Costs (Fuel+Chem+Stripe)</span><b>${moneyFmt(p.totalCosts)}</b></div>
              <div class="rowline"><span>Net Profit</span><b class="tone-${p.netProfit >= 0 ? 'good' : 'bad'}">${moneyFmt(p.netProfit)} (${esc(String(p.marginPct))}%)</b></div>
            </div>
          </button>`;
        }).join('')}
      </div>

      ${contractor1099CardHtml()}
    `;

    bind1099Card();
    panel.querySelector('#ov-my-queue').onclick = () => { queueFilter = 'mine'; show('jobs'); };
    panel.querySelector('#ov-manage-team').onclick = () => show('team');
    panel.querySelector('#ov-jump-estimator').onclick = () => show('estimator');
    panel.querySelector('#ov-jump-today').onclick = () => { jobsStatusFilter = 'today'; show('jobs'); };
    panel.querySelector('#ov-jump-deposits').onclick = () => show('inbox');
    panel.querySelector('#ov-jump-unpaid').onclick = () => { jobsStatusFilter = 'unpaid'; show('jobs'); };
    panel.querySelectorAll('[data-person-jump]').forEach((btn) => {
      btn.onclick = () => {
        const pid = btn.dataset.personJump;
        queueFilter = pid;
        const pJobs = filterByQueue(api.jobs());
        const hasPending = pJobs.some((j) => j.status === 'pending_review');
        const hasActive = pJobs.some((j) => j.status !== 'pending_review');
        show(hasPending && !hasActive ? 'inbox' : 'jobs');
      };
    });
  }

  // ==================== SHARED JOB HELPERS ====================
  function assignSelectHtml(job) {
    const act = activeAccounts();
    const curId = job.assigned_admin_id || '';
    const extraInactive = curId && !act.some((a) => a.id === curId)
      ? `<option value="${esc(curId)}" selected>${esc(job.assigned_admin_name || curId)} (inactive)</option>`
      : '';
    return `<div class="job-assign-row">
      <label for="assign-${esc(job.id)}">Assigned to</label>
      <select id="assign-${esc(job.id)}" data-assign-job="${esc(job.id)}">
        <option value="" ${!curId ? 'selected' : ''}>Unassigned</option>
        ${act.map((a) => `<option value="${esc(a.id)}" ${curId === a.id ? 'selected' : ''}>${esc(a.display_name)}</option>`).join('')}
        ${extraInactive}
      </select>
    </div>`;
  }

  function bindAssignments() {
    panel.querySelectorAll('[data-assign-job]').forEach((sel) => {
      sel.onchange = async () => {
        const job = api.job(sel.dataset.assignJob);
        if (!job) return;
        const nextId = sel.value || null;
        const acct = nextId ? accountById(nextId) : null;
        job.assigned_admin_id = nextId;
        job.assigned_admin_name = acct ? acct.display_name : null;
        try {
          await api.saveJob(job);
          toast(acct ? `Assigned ${job.req_name} to ${acct.display_name}.` : `Moved ${job.req_name} to Unassigned.`);
          updateTabCounts();
          RENDER[tab]();
        } catch (e) {
          toast(e.message || 'Could not update assignment.', true);
        }
      };
    });
  }

  function customerBadgesHtml(j) {
    const returning = isCustomerReturning(j, api.jobs());
    const retBadge = returning
      ? '<span class="badge returning">Returning · No $25 Deposit · 50% Upfront</span>'
      : '<span class="badge first-visit">First Visit · $25 Deposit Applies</span>';
    const cash = j.pay_in_cash ? '<span class="badge cash">Collect 50% Cash Upfront</span>' : '';
    const card = j.card_on_file || j.card_last4 ? `<span class="badge card">Card · ${esc(j.card_brand || 'card')} ···· ${esc(j.card_last4 || '')}</span>` : '';
    const depAmt = ((j.deposit_amount_cents || 2500) / 100).toFixed(0);
    const dep = j.deposit_status === 'paid'
      ? `<span class="badge">Deposit Paid · $${esc(depAmt)} applied to balance</span>`
      : (j.deposit_status === 'card_on_file' ? '<span class="badge">Deposit card on file</span>' : '');
    const assigned = j.assigned_admin_name
      ? `<span class="badge assignee">Tech: ${esc(j.assigned_admin_name)}</span>`
      : '<span class="badge">Unassigned</span>';
    return `<div style="margin:6px 0 10px">${assigned}${retBadge}${cash}${card}${dep}</div>`;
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
        pressure_wash: surface_type === 'roof' ? false : (req.pressure_wash != null ? !!req.pressure_wash : !!s.pressure_wash),
        soft_wash: req.soft_wash != null ? !!req.soft_wash : !!s.soft_wash,
        grime_level: req.grime_level || s.grime_level || s.default_grime || 'mild',
        override_pressure: req.override_pressure ?? s.override_pressure ?? '',
        override_soft: req.override_soft ?? s.override_soft ?? '',
      };
    });
  }

  function quoteBlockHtml(q, cost, total, job) {
    const paidDollars = job ? (jobPaidCents(job) / 100) : 0;
    const balanceDollars = job ? Math.max(0, Number(total || 0) - paidDollars) : null;
    return `${q.discountApplied ? `<p class="hint">Subtotal ${moneyFmt(q.subtotal)} · ${esc(q.discountLabel || WHOLE_HOME_DISCOUNT_LABEL)} −${moneyFmt(q.discount)}</p>` : ''}
      <p style="margin:6px 0"><b>Job total ${moneyFmt(total)}</b>${q.minimum_applied ? ' · $' + db().settings.minimum_charge + ' minimum applied' : ''}${balanceDollars != null ? ` · <b style="color:#fde047">Balance due ${moneyFmt(balanceDollars)}</b>` : ''}</p>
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
    return `<fieldset class="onsite-review" data-onsite="${esc(job.id)}"><legend>Step 2 · On-site review / adjustment</legend>
      <p class="hint">Confirm square footage on the driveway or override any line price. Quote, chemicals ($0 Classic), Stripe fee (2.9%+$0.30), fuel (@ ${esc(String(db().settings.truck_mpg || 8))} MPG), balance due, and net profit update live.</p>
      ${upcoming ? `<div class="surf-grid-admin">
        <div class="f"><label>Move / reschedule date</label><input data-move-date="${esc(job.id)}" type="date" value="${esc(job.scheduled_date || job.preferred_date || '')}"></div>
        <div class="f"><label>Move / reschedule time</label><input data-move-time="${esc(job.id)}" type="time" value="${esc(String(job.scheduled_time || '09:00').slice(0, 5))}"></div>
      </div>` : ''}
      <div class="surf-grid-admin">
      ${surfaces.map((s) => `<div class="surf"><h3>${esc(SURFACE_LABEL[s.surface_type])}</h3>
        <div class="f"><label>${esc(SURFACE_LABEL[s.surface_type])} sq ft</label>
        <input data-onsite-sq="${esc(job.id)}" data-surface="${esc(s.surface_type)}" type="number" inputmode="numeric" min="0" value="${esc(String(s.sq_ft || 0))}"></div>
        ${s.surface_type === 'roof' ? '' : `<label class="check"><input type="checkbox" data-onsite-pw-on="${esc(job.id)}" data-surface="${esc(s.surface_type)}" ${s.pressure_wash ? 'checked' : ''}> Classic Wash (water only)</label>`}
        <label class="check"><input type="checkbox" data-onsite-sw-on="${esc(job.id)}" data-surface="${esc(s.surface_type)}" ${s.soft_wash ? 'checked' : ''}> ${s.surface_type === 'roof' ? 'Roof Soft Wash' : 'Soft Wash (solution)'}</label>
        ${s.surface_type === 'roof' ? '' : `<div class="f" data-wrap-pw="${esc(job.id)}-${esc(s.surface_type)}" ${s.pressure_wash ? '' : 'hidden'}><label>Classic Wash price override ($)</label>
        <input data-onsite-pw="${esc(job.id)}" data-surface="${esc(s.surface_type)}" type="number" min="0" step="0.01" value="${esc(String(s.override_pressure ?? ''))}" placeholder="Auto: sq ft × rate"></div>`}
        <div class="f" data-wrap-sw="${esc(job.id)}-${esc(s.surface_type)}" ${s.soft_wash ? '' : 'hidden'}><label>Soft Wash price override ($)</label>
        <input data-onsite-sw="${esc(job.id)}" data-surface="${esc(s.surface_type)}" type="number" min="0" step="0.01" value="${esc(String(s.override_soft ?? ''))}" placeholder="Auto: sq ft × rate"></div>
      </div>`).join('')}
      </div>
      <div class="f"><label>Override final price ($)</label>
        <input data-final="${esc(job.id)}" type="number" min="0" step="0.01" value="${esc(job.adjusted_total != null ? String(job.adjusted_total) : '')}" placeholder="Leave blank to use recalculated quote"></div>
      <div data-onsite-live="${esc(job.id)}">${quoteBlockHtml(q, cost, total, job)}</div>
      <div class="actions">
        <button class="btn sm" type="button" data-onsite-save="${esc(job.id)}">Save on-site adjustments</button>
        ${upcoming ? `<button class="btn ghost sm" type="button" data-cancel-job="${esc(job.id)}">Cancel booking</button>` : ''}
      </div>
      ${upcoming ? `<div class="f" style="margin-top:8px"><label>Cancellation note (optional)</label><input data-cancel-note="${esc(job.id)}" type="text" maxlength="240" placeholder="Reason if cancelling"></div>` : ''}
      <p class="hint" data-onsite-msg="${esc(job.id)}"></p>
    </fieldset>
    ${refundAndFridayHtml(job)}`;
  }

  function refundAndFridayHtml(job) {
    const paid = jobPaidCents(job);
    const due = jobBalanceDueCents(job);
    const friday = nextFridayDate();
    const unpaid = isCompletedUnpaidJob(job) || (due > 0 && ['paid', 'payment_not_collected'].includes(job.status));
    return `${unpaid ? `<div class="notice" style="margin:10px 0"><p style="margin:0 0 8px"><span class="badge cash">Unpaid balance — process on Friday</span> Next Friday: ${esc(formatAccountDate(friday))}. Balance due <b>${moneyFmt(due / 100)}</b>.</p>
      <div class="actions"><button class="btn sm" type="button" data-charge-balance="${esc(job.id)}">Charge Remaining Balance Now</button></div></div>` : ''}
      ${jobHasPaidAmount(job) ? `<details class="step-details"><summary>Issue Refund (Paid: ${moneyFmt(Math.max(paid, job.deposit_status === 'paid' ? (job.deposit_amount_cents || 2500) : 0) / 100)})</summary>
      <div class="step-details-body"><fieldset class="refund-box" data-refund="${esc(job.id)}"><legend>Issue Refund</legend>
        <div class="f"><label>Refund amount ($)</label><input data-refund-amt="${esc(job.id)}" type="number" min="0.01" step="0.01" value="${esc((Math.max(paid, job.deposit_status === 'paid' ? (job.deposit_amount_cents || 2500) : 0) / 100).toFixed(2))}"></div>
        <div class="f"><label>Reason</label><input data-refund-reason="${esc(job.id)}" type="text" maxlength="240" placeholder="Optional reason"></div>
        <label class="check"><input type="checkbox" data-refund-cash="${esc(job.id)}" ${job.pay_in_cash ? 'checked' : ''}> Record as cash refund</label>
        <div class="actions"><button class="btn sm" type="button" data-refund-go="${esc(job.id)}">Issue Refund</button></div>
        <p class="hint" data-refund-msg="${esc(job.id)}"></p>
      </fieldset></div></details>` : ''}`;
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
        pressure_wash: s.surface_type === 'roof' ? false : (pwOn ? pwOn.checked : !!s.pressure_wash),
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
    for (const s of surfaces) {
      const pwWrap = panel.querySelector(`[data-wrap-pw="${jobId}-${s.surface_type}"]`);
      const swWrap = panel.querySelector(`[data-wrap-sw="${jobId}-${s.surface_type}"]`);
      if (pwWrap) pwWrap.hidden = !s.pressure_wash;
      if (swWrap) swWrap.hidden = !s.soft_wash;
    }
    const q = quoteLines(surfaces, db().rates, db().settings.minimum_charge);
    const finalEl = panel.querySelector(`[data-final="${jobId}"]`);
    const total = finalEl && finalEl.value !== '' ? Number(finalEl.value) : q.total;
    const client = job.client_id ? api.client(job.client_id) : null;
    const cost = costAnalysis({
      lines: q.lines, revenue: total, roundTripMiles: client?.round_trip_miles || travelMiles(job.property_intel),
      settings: db().settings, chemicals: db().chemicals, usage: db().usage, pay_in_cash: !!job.pay_in_cash,
    });
    live.innerHTML = quoteBlockHtml(q, cost, total, job);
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
      job.balance_due_cents = Math.max(0, totalCents - jobPaidCents(job));
      await api.saveJob(job);
      toast(`Saved on-site adjustments for ${job.req_name} (Total ${moneyFmt(job.adjusted_total)}).`);
      show(tab);
    } catch (e) {
      if (msg) msg.textContent = e.message || 'Could not save on-site adjustments.';
      toast(e.message || 'Could not save on-site adjustments.', true);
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
      toast(`Cancelled booking for ${job.req_name}.`);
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
      toast(res.demo ? `Demo refund recorded: ${moneyFmt(amount_cents / 100)}` : `Refund issued: ${moneyFmt(amount_cents / 100)}`);
      if (api.mode === 'live' && api.refresh) await api.refresh();
      show(tab);
    } catch (e) {
      if (msg) msg.textContent = e.message || 'Could not issue that refund.';
      toast(e.message || 'Could not issue that refund.', true);
    }
  }

  // ==================== FULL JOB INFO + PER-TECH ROUTE BREAKDOWN ====================
  function jobPointFor(j) {
    const c = j.client_id ? api.client(j.client_id) : null;
    const pick = [j.property_intel, c, c?.property_intel].find((p) => p && p.lat != null && p.lng != null && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)));
    if (pick) return { lat: Number(pick.lat), lng: Number(pick.lng), approx: false };
    // [BOT-DECIDED] Question: what if a job has no saved coordinates? Options: hide drive math, or estimate from the address with the
    // existing offline city lookup (guessGeo). Choice: estimate from the service address and label it "estimated" on the card.
    const addr = j.req_address || c?.address;
    if (!addr) return null;
    const g = guessGeo(addr);
    return g && g.lat != null ? { lat: Number(g.lat), lng: Number(g.lng), approx: true } : null;
  }

  function fmtTime(t) {
    if (!t) return '';
    const [h, m] = String(t).slice(0, 5).split(':').map(Number);
    if (!Number.isFinite(h)) return String(t);
    return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  }

  function jobInfoHtml(j) {
    const client = j.client_id ? api.client(j.client_id) : null;
    const surfaces = jobSurfaces(j, client).filter((x) => x.pressure_wash || x.soft_wash);
    const svc = surfaces.length
      ? `<ul class="job-svc-list">${surfaces.map((x) => `<li>${esc(SURFACE_LABEL[x.surface_type] || x.surface_type)}: ${[x.pressure_wash && 'Classic Wash', x.soft_wash && 'Soft Wash'].filter(Boolean).join(' + ')} · ${esc(String(x.sq_ft || 0))} sq ft · Grime: ${esc(GRIME_LABEL[x.grime_level] || x.grime_level || 'Mild')}</li>`).join('')}</ul>`
      : '<span class="muted">No services selected yet</span>';
    const tech = j.assigned_admin_id ? (accountById(j.assigned_admin_id)?.display_name || j.assigned_admin_name || j.assigned_admin_id) : 'Unassigned';
    const depMap = { paid: 'Paid', card_on_file: 'Card on file', not_required: 'Not required', refunded: 'Refunded', pending: 'Pending' };
    const dep = j.deposit_status ? (depMap[j.deposit_status] || j.deposit_status) : 'Not required';
    const depAmt = j.deposit_amount_cents ? ` (${moneyFmt(j.deposit_amount_cents / 100)})` : '';
    const quoted = j.quoted_total != null ? moneyFmt(j.quoted_total) : 'Not quoted yet';
    const adjusted = j.adjusted_total != null && Number(j.adjusted_total) !== Number(j.quoted_total) ? ` · Adjusted ${moneyFmt(j.adjusted_total)}` : '';
    const paid = jobPaidCents(j) / 100;
    const due = jobBalanceDueCents(j) / 100;
    const row = (k, v) => `<div class="rowline"><span>${k}</span><b>${v}</b></div>`;
    return `<div class="job-info" aria-label="Full job information">
      ${row('Customer', esc(j.req_name || '—'))}
      ${row('Phone', j.req_phone ? `<a href="tel:${esc(j.req_phone)}">${esc(j.req_phone)}</a>` : '—')}
      ${row('Email', j.req_email ? `<a href="mailto:${esc(j.req_email)}">${esc(j.req_email)}</a>` : '—')}
      ${row('Service address', esc(j.req_address || '—'))}
      <div class="rowline job-svc-row"><span>Services</span><b>${svc}</b></div>
      ${row('Customer notes', j.req_notes ? esc(j.req_notes) : '<span class="muted">None</span>')}
      ${row('Preferred date', esc(j.preferred_date ? ctDate(j.preferred_date) : '—'))}
      ${row('Scheduled', j.scheduled_date ? `${esc(ctDate(j.scheduled_date))}${j.scheduled_time ? ' · ' + esc(fmtTime(j.scheduled_time)) : ' · Time not set'}` : (j.scheduled_time ? esc(fmtTime(j.scheduled_time)) : 'Not scheduled yet'))}
      ${row('Quoted total', `${quoted}${adjusted}`)}
      ${row('Deposit', `${esc(dep)}${esc(depAmt)}`)}
      ${row('Paid / Owed', `Paid ${moneyFmt(paid)} · <span style="color:#fde047">Owed ${moneyFmt(due)}</span>${j.pay_in_cash ? ' · Cash' : ''}`)}
      ${row('Assigned tech', esc(tech))}
    </div>`;
  }

  function techBreakdownHtml(j) {
    const { tech, basis } = routeTechFor(j, accounts(), currentAdmin().id);
    const client = j.client_id ? api.client(j.client_id) : null;
    const surfaces = jobSurfaces(j, client);
    const q = quoteLines(surfaces, db().rates, db().settings.minimum_charge);
    const revenue = j.adjusted_total ?? (j.baseline_quote?.total) ?? q.total ?? j.quoted_total ?? 0;
    const point = jobPointFor(j);
    const b = techJobBreakdown({
      job: j, tech, jobPoint: point, lines: q.lines || [], revenue,
      settings: db().settings, chemicals: db().chemicals, usage: db().usage,
    });
    const who = esc(b.tech_name);
    const basisNote = basis === 'assigned' ? `Assigned tech: ${who}` : `Not assigned yet · previewing for ${who} (signed in)`;
    const leg = (l, i) => `<div class="rowline leg"><span>${i + 1}. ${esc(l.from)} → ${esc(l.to)}</span><b>${esc(l.miles.toFixed(1))} mi · ${esc(String(l.minutes))} min</b></div>`;
    const legs = point
      ? `<p class="route-leg-title">Outbound: ${who} Home → pre-service stops → Job Site</p>
         ${b.outbound.map(leg).join('')}
         <div class="rowline"><span>Outbound total</span><b>${b.outbound_miles.toFixed(1)} mi · ${b.outbound_minutes} min</b></div>
         <p class="route-leg-title">Return: Job Site → return stops (reverse order) → ${who} Home</p>
         ${b.return.map(leg).join('')}
         <div class="rowline"><span>Return total</span><b>${b.return_miles.toFixed(1)} mi · ${b.return_minutes} min</b></div>
         <div class="rowline"><span><b>Total drive</b></span><b>${b.total_miles.toFixed(1)} mi · ${b.total_minutes} min</b></div>`
      : '<p class="hint">Job location not mapped yet, so drive miles can\'t be calculated. Use Look Up Property on this job to map it.</p>';
    return `<details class="step-details tech-route" open><summary>${who}'s Drive, Cost &amp; Profit Breakdown</summary>
      <div class="step-details-body">
        <p class="hint">${basisNote}${b.mpg_source === 'tech' ? ` · ${who}'s vehicle: ${esc(String(b.mpg))} MPG` : ` · Default ${esc(String(b.mpg))} MPG`} · Gas ${moneyFmt(b.fuel_price_per_gal)}/gal</p>
        ${b.home_fallback ? `<p class="hint route-prompt">Add your home address in Team for personal drive/fuel math. Using the company Home Base (${esc(db().settings.home_base_address || 'Gulfport, MS')}) for now.</p>` : ''}
        ${point?.approx ? '<p class="hint">Job pin estimated from the service address (city-level). Look Up Property for a precise pin.</p>' : ''}
        ${b.missing_stops.length ? `<p class="hint route-prompt">Not mapped yet (skipped): ${esc(b.missing_stops.join(', '))}. Re-save the stop in Team to geocode it.</p>` : ''}
        <div class="cost route-legs">${legs}</div>
        <div class="cost">
          <div class="rowline"><span>Fuel (${esc(String(b.mpg))} MPG)</span><b>${esc(String(b.fuel_gallons))} gal · ${moneyFmt(b.fuel_cost)}</b></div>
          <div class="rowline"><span>Chemicals (Classic = $0)</span><b>${moneyFmt(b.chem_cost)}</b></div>
          ${b.labor_cost ? `<div class="rowline"><span>Labor</span><b>${moneyFmt(b.labor_cost)}</b></div>` : ''}
          <div class="rowline"><span>Stripe processing fee (2.9% + $0.30)</span><b>${moneyFmt(b.stripe_fee)}</b></div>
          <div class="rowline"><span>Total cost</span><b>${moneyFmt(b.total_cost)}</b></div>
          <div class="rowline"><span>Revenue</span><b>${moneyFmt(b.revenue)}</b></div>
          <div class="rowline"><span>Net profit / margin</span><b class="tone-${b.tone}">${moneyFmt(b.net_profit)} · ${esc(String(b.margin_pct))}%</b></div>
        </div>
      </div>
    </details>`;
  }


  // ==================== 35-mile service-area flags (Non-Serviceable) ====================
  // [BOT-DECIDED] Question: which coordinates decide an admin record's distance? Options: saved client lat/lng
  // (often a rough city guess from guessGeo), saved property intel, or a fresh lookup of the address text.
  // Choice: saved property intel first (precise), otherwise look the address text up with the same
  // geocoder the booking page uses, cached per address in this browser. Rough client pins are not trusted.
  const SA_CACHE_KEY = 'pw_service_area_geo_v1';
  const saResults = new Map(); // result key -> result
  const saInflight = new Map();
  const saKey = (a) => String(a || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  let saGeoCache = null;
  function saLoadCache() {
    if (saGeoCache) return saGeoCache;
    try { saGeoCache = JSON.parse(localStorage.getItem(SA_CACHE_KEY) || '{}') || {}; } catch { saGeoCache = {}; }
    return saGeoCache;
  }
  function saSaveCache() {
    try { localStorage.setItem(SA_CACHE_KEY, JSON.stringify(saGeoCache || {})); } catch { /* storage full or blocked */ }
  }
  const saHome = () => homeBaseFrom(db().settings);
  const saHomeKey = () => { const h = saHome(); return `${h.lat.toFixed(5)},${h.lng.toFixed(5)}`; };
  function saIntelPoint(intel) {
    if (!intel || intel.demo || intel.lat == null || intel.lng == null) return null;
    const lat = Number(intel.lat), lng = Number(intel.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }
  function saJobIntel(j) {
    const c = j?.client_id ? api.client(j.client_id) : null;
    return saIntelPoint(j?.property_intel) || saIntelPoint(c?.property_intel);
  }
  function saJobSlot(j) {
    if (!j) return '';
    const pt = saJobIntel(j);
    return `<span class="sa-slot" data-sa-addr="${esc(j.req_address || j.address || '')}"${pt ? ` data-sa-lat="${pt.lat}" data-sa-lng="${pt.lng}"` : ''}></span>`;
  }
  function saClientSlot(c, warn = false) {
    if (!c) return '';
    const pt = saIntelPoint(c.property_intel);
    return `<span class="sa-slot" data-sa-addr="${esc(c.address || '')}"${pt ? ` data-sa-lat="${pt.lat}" data-sa-lng="${pt.lng}"` : ''}${warn ? ' data-sa-warn="1"' : ''}></span>`;
  }
  function saSlotPoint(slot) {
    return slot.dataset.saLat != null && slot.dataset.saLng != null ? { lat: Number(slot.dataset.saLat), lng: Number(slot.dataset.saLng) } : null;
  }
  function saResultKey(addr, pt) {
    return `${saHomeKey()}|${saKey(addr)}${pt ? `@${pt.lat.toFixed(5)},${pt.lng.toFixed(5)}` : ''}`;
  }
  function saResolve(addr, pt) {
    const key = saResultKey(addr, pt);
    if (saResults.has(key)) return Promise.resolve(saResults.get(key));
    if (saInflight.has(key)) return saInflight.get(key);
    const home = saHome();
    const run = (async () => {
      let point = pt;
      if (!point) {
        const cached = saLoadCache()[saKey(addr)];
        if (cached && Number.isFinite(cached.lat) && Number.isFinite(cached.lng)) point = cached;
      }
      let res;
      if (point) {
        res = await checkPoint(point, home, addr);
      } else {
        res = await checkServiceArea(addr, home);
        if (res?.point) { saLoadCache()[saKey(addr)] = { lat: res.point.lat, lng: res.point.lng }; saSaveCache(); }
      }
      if (res && (res.status === 'serviceable' || res.status === 'non_serviceable')) saResults.set(key, res);
      return res;
    })().finally(() => saInflight.delete(key));
    saInflight.set(key, run);
    return run;
  }
  function saPaintSlot(slot) {
    const addr = slot.dataset.saAddr;
    const res = saResults.get(saResultKey(addr, saSlotPoint(slot)));
    if (!res) return false;
    const html = res.status !== 'non_serviceable' ? '' : (slot.dataset.saWarn ? adminWarningHtml(res) : adminBadgeHtml(res));
    if (slot.innerHTML !== html) slot.innerHTML = html;
    slot.dataset.saDone = '1';
    return true;
  }
  function decorateServiceArea() {
    ensureServiceAreaStyle();
    root.querySelectorAll('.sa-slot[data-sa-addr]').forEach((slot) => {
      const addr = slot.dataset.saAddr;
      if (!addr || saKey(addr).length < 6) return;
      if (saPaintSlot(slot)) return;
      saResolve(addr, saSlotPoint(slot)).then(() => {
        root.querySelectorAll('.sa-slot[data-sa-addr]').forEach((el) => { if (!el.dataset.saDone) saPaintSlot(el); });
      }).catch(() => {});
    });
  }
  async function flagQuickQuoteArea(address, intel) {
    const box = root.querySelector('#qq-results [data-sa-qq]');
    if (!box) return;
    const pt = saIntelPoint(intel);
    try {
      const res = pt ? await checkPoint(pt, saHome(), address) : await checkServiceArea(address, saHome());
      if (box.isConnected && res?.status === 'non_serviceable') box.innerHTML = adminWarningHtml(res);
    } catch { /* lookup failure leaves the quote unflagged */ }
  }
  // Slots that appear after async renders (route manifest, history search, client filter) get decorated too.
  let saDecorTimer = 0;
  new MutationObserver((muts) => {
    const added = muts.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && !n.classList?.contains('ww-sa-admin') && !n.classList?.contains('ww-sa-admin-warn')));
    if (!added) return;
    clearTimeout(saDecorTimer);
    saDecorTimer = setTimeout(() => { decorateServiceArea(); }, 150);
  }).observe(root, { childList: true, subtree: true });

  // ==================== 2. INBOX TAB ====================
  function inbox() {
    const allPending = api.jobs().filter((j) => j.status === 'pending_review');
    const rows = filterByQueue(allPending);
    panel.innerHTML = `
      <div class="sec-head">
        <div>
          <h2>Inbox · New Quote Requests</h2>
          <p class="sec-sub">Showing <b>${esc(queueLabel())}</b> (${rows.length} of ${allPending.length} pending). Review address, assign a tech, confirm sq ft, then lock in.</p>
        </div>
      </div>
      ${rows.length
        ? rows.map(jobCard).join('')
        : `<div class="empty-state"><h3>Inbox is clear for ${esc(queueLabel())}</h3>
            <p>${allPending.length ? `There are ${allPending.length} pending request(s) in other queues.` : 'New customer quote requests from /wash/book.html will appear right here.'}</p>
            ${allPending.length && queueFilter !== 'all' ? '<button class="btn sm" type="button" id="inbox-show-all">Show All Team Requests</button>' : ''}
          </div>`}`;
    panel.querySelector('#inbox-show-all')?.addEventListener('click', () => { queueFilter = 'all'; show('inbox'); });
    bindJobCards();
  }

  function jobCard(j) {
    return `<article class="jobcard">
      <div class="job-top">
        <div>
          <h3>${esc(j.req_name)} <span class="badge status-${esc(j.status)}">${esc(STATUS_LABEL[j.status] || j.status)}</span> ${saJobSlot(j)}</h3>
          <p class="meta"><b>Step 1:</b> ${esc(j.req_address)} · <a href="tel:${esc(j.req_phone)}">${esc(j.req_phone)}</a><br>
          ${esc(j.request_type === 'repeat_booking' ? 'Repeat · ' + (j.service_id || '') : 'Needs on-site quote')} · Preferred ${esc(ctDate(j.preferred_date))}<br>
          ${esc(svcText(j.req_services) || 'No surfaces selected yet')}${j.req_notes ? `<br>Note: ${esc(j.req_notes)}` : ''}<br>
          ${j.tos_signature_name ? `Waiver signed by ${esc(j.tos_signature_name)} · ${esc(ct(j.tos_accepted_at))}` : 'Waiver not signed yet'}</p>
        </div>
        ${assignSelectHtml(j)}
      </div>
      ${customerBadgesHtml(j)}
      ${jobInfoHtml(j)}
      ${techBreakdownHtml(j)}
      ${jobIntelBlock(j)}
      ${onsiteReviewHtml(j)}
      <div class="actions">
        <button class="btn sm" data-accept="${esc(j.id)}">Accept &amp; Lock In</button>
        <button class="btn ghost sm" data-open="${esc(j.id)}">Open in Quote Engine</button>
        <a class="btn ghost sm" href="tel:${esc(j.req_phone)}">Call</a>
        <a class="btn ghost sm" href="${smsHref(j)}">Tap to text</a>
        <button class="btn ghost sm" data-decline="${esc(j.id)}">Decline</button>
      </div>
    </article>`;
  }

  function bindJobCards() {
    panel.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => openQuote(b.dataset.open));
    panel.querySelectorAll('[data-accept]').forEach((b) => b.onclick = () => acceptJob(b.dataset.accept));
    panel.querySelectorAll('[data-decline]').forEach((b) => b.onclick = () => setStatus(b.dataset.decline, 'services_declined', 'Declined from inbox'));
    bindAssignments();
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
      toast(`Saved property intel for ${job.req_address}.`);
      show(tab);
    } catch (e) {
      if (err) err.textContent = e.message || 'Property lookup failed.';
      if (btn) btn.disabled = false;
    }
  }

  function svcText(list) {
    return (list || []).map((s) => `${SURFACE_LABEL[s.surface_type] || s.surface_type}: ${[s.pressure_wash && 'Classic', s.soft_wash && 'Soft Wash'].filter(Boolean).join(' + ')}`).join(' · ');
  }

  function smsHref(j) {
    const sender = currentAdmin().display_name || 'Gary';
    const body = `Hi ${j.req_name || ''}, this is ${sender} with Water Works Wash and Cleaning Service. Confirming ${j.scheduled_date || j.preferred_date || 'your visit'} at ${j.req_address || ''}. We'll call ahead.`;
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
      return {
        surface_type,
        sq_ft: surface_type === 'pad' ? 500 : 1600,
        default_grime: 'mild',
        pressure_wash: surface_type === 'roof' ? false : !!req.pressure_wash,
        soft_wash: !!req.soft_wash,
      };
    });
  }

  async function acceptJob(id) {
    const job = api.job(id);
    if (!job) return;
    const inlineDate = panel.querySelector(`[data-move-date="${id}"]`)?.value;
    const inlineTime = panel.querySelector(`[data-move-time="${id}"]`)?.value;
    const date = inlineDate || prompt('Schedule date (YYYY-MM-DD)', job.preferred_date || todayCT());
    if (!date) return;
    const time = inlineTime || '09:00';
    if (!job.client_id) {
      const c = await api.upsertClient({ name: job.req_name, phone: job.req_phone, email: job.req_email, address: job.req_address, surfaces: defaultSurfaces(job) });
      job.client_id = c.id; job.service_id = c.service_id; await api.saveJob(job);
    }
    const fresh = api.job(id);
    const client = api.client(fresh.client_id);
    const q = buildQuote(client, fresh);
    fresh.baseline_quote = q;
    fresh.baseline_frozen_at = new Date().toISOString();
    fresh.quoted_total = q.total;
    fresh.scheduled_date = date;
    fresh.scheduled_time = time;
    if (!fresh.assigned_admin_id) {
      const me = currentAdmin();
      fresh.assigned_admin_id = me.id;
      fresh.assigned_admin_name = me.display_name;
    }
    const from = fresh.status;
    fresh.status = 'scheduled';
    await api.saveJob(fresh);
    await api.logStatus(fresh.id, from, 'scheduled', `Accepted and assigned to ${fresh.assigned_admin_name || 'team'}`);
    toast(`Locked in ${fresh.req_name} for ${ctDate(date)} (${fresh.assigned_admin_name}). Use Tap to Text to confirm.`);
    show('inbox');
  }

  async function setStatus(id, status, note) {
    const job = api.job(id);
    if (!job) return;
    const from = job.status;
    job.status = status;
    if (status === 'services_declined') job.adjusted_total = 0;
    if (status === 'paid') {
      job.completed_at = job.completed_at || new Date().toISOString();
      const totalCents = Math.round(Number(job.adjusted_total ?? job.quoted_total ?? 0) * 100);
      if (totalCents > 0 && jobPaidCents(job) < totalCents) {
        job.amount_paid_cents = totalCents;
        job.balance_due_cents = 0;
      }
    }
    await api.saveJob(job);
    await api.logStatus(id, from, status, note || '');
    toast(`Updated ${job.req_name} to ${STATUS_LABEL[status] || status}.`);
    show(tab);
  }

  // ==================== 3. CLIENTS & QUOTE ENGINE TAB ====================
  function clients() {
    const prevQ = panel.querySelector('#cq')?.value || '';
    panel.innerHTML = `
      <div class="sec-head">
        <div>
          <h2>Clients &amp; Quote Engine</h2>
          <p class="sec-sub">Search any customer, tune surface square footage, check real-time net profit, or charge a saved card on-site.</p>
        </div>
        <button class="btn sm" id="addc" type="button">+ Add Client</button>
      </div>
      <div class="f"><label for="cq">Search client name, address, phone, or Service ID</label><input id="cq" type="search" value="${esc(prevQ)}" placeholder="Type to filter…"></div>
      <div class="split2"><div id="clist"></div><div id="cedit"></div></div>`;
    const renderListAndEditor = () => {
      const q = (panel.querySelector('#cq')?.value || '').toLowerCase();
      const list = api.clients().filter((c) => !q || `${c.name} ${c.address} ${c.service_id} ${c.phone}`.toLowerCase().includes(q));
      const client = selectedClient && list.some((c) => c.id === selectedClient) ? api.client(selectedClient) : list[0];
      if (client) selectedClient = client.id;
      const clist = panel.querySelector('#clist');
      const cedit = panel.querySelector('#cedit');
      clist.innerHTML = list.length
        ? list.map((c) => `<button class="clientcard" data-c="${esc(c.id)}" data-sa-client="${esc(c.id)}" style="width:100%;text-align:left;cursor:pointer;${client?.id === c.id ? 'border-color:#fde047' : ''}"><h3>${esc(c.name)}</h3><p class="meta">${esc(c.service_id)} · ${esc(c.address)}</p>${saClientSlot(c)}</button>`).join('')
        : '<div class="empty-state"><h3>No matching clients</h3><p>Try a different search or click Add Client.</p></div>';
      cedit.innerHTML = client ? clientEditor(client) : '<div class="empty-state"><h3>Select or add a client</h3><p>Pick a client on the left to build a quote.</p></div>';
      clist.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => {
        if (selectedClient) delete clientDrafts[selectedClient];
        selectedClient = b.dataset.c;
        renderListAndEditor();
      });
      if (client) bindClient(client);
    };
    panel.querySelector('#cq').oninput = renderListAndEditor;
    panel.querySelector('#addc').onclick = async () => {
      const c = await api.upsertClient({ name: 'New client', phone: '', email: '', address: 'Gulfport, MS', surfaces: SURFACES.map((surface_type) => ({ surface_type, sq_ft: 0, default_grime: 'mild' })) });
      selectedClient = c.id;
      toast('Created new client record.');
      renderListAndEditor();
    };
    renderListAndEditor();
  }

  function clientEditor(c) {
    const job = selectedJob && selectedJob.client_id === c.id ? api.job(selectedJob.id) : api.jobs().find((j) => j.client_id === c.id && ['pending_review', 'scheduled', 'customer_contact'].includes(j.status));
    if (!Array.isArray(clientDrafts[c.id])) {
      clientDrafts[c.id] = (c.surfaces || SURFACES.map((surface_type) => ({ surface_type, sq_ft: 0, default_grime: 'mild' }))).map((s) => {
        const req = (job?.req_services || []).find((x) => x.surface_type === s.surface_type) || {};
        return {
          ...s,
          sq_ft: req.sq_ft != null && req.sq_ft !== '' ? Number(req.sq_ft) : s.sq_ft,
          pressure_wash: s.surface_type === 'roof' ? false : (s.pressure_wash ?? !!req.pressure_wash),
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
      <p class="meta">Service ID <b>${esc(c.service_id)}</b> · Round trip ${esc(String(c.round_trip_miles || 0))} mi from ${esc(db().settings.home_base_address)}</p>${saClientSlot(c, true)}
      ${surfaces.map((s, i) => surfaceEditor(s, i, q)).join('')}
      ${q.discountApplied ? `<p>Subtotal ${moneyFmt(q.subtotal)}</p><p>${esc(q.discountLabel || WHOLE_HOME_DISCOUNT_LABEL)} −${moneyFmt(q.discount)}</p>` : ''}
      <p><b>Job total ${moneyFmt(q.total)}</b>${q.minimum_applied ? ' · $' + db().settings.minimum_charge + ' minimum applied' : ''}</p>
      <div class="actions"><button class="btn sm" id="save-c" type="button">Save client</button>
      <button class="btn sm" id="lock-c" type="button">Lock prices</button>
      <button class="btn ghost sm" id="sid-c" type="button">Generate Service ID</button></div>
      <div class="cost box" style="margin-top:12px"><h2>Live cost analysis</h2>
      <div class="rowline"><span>Standalone round trip</span><b>${esc(String(cost.round_trip_miles))} mi</b></div>
      <div class="rowline"><span>Fuel (@ ${esc(String(db().settings.truck_mpg || 8))} MPG)</span><b>${esc(String(cost.fuel_gallons))} gal · ${moneyFmt(cost.projected_fuel_cost)}</b></div>
      <div class="rowline"><span>Chemicals (Classic = $0)</span><b>${moneyFmt(cost.projected_chem_cost)}</b></div>
      <div class="rowline"><span>Stripe processing fee (2.9% + $0.30)</span><b>${moneyFmt(cost.projected_stripe_fee)}</b></div>
      <div class="rowline"><span>Projected cost</span><b>${moneyFmt(cost.projected_total_cost)}</b></div>
      <div class="rowline"><span>Profit / margin</span><b class="tone-${cost.tone}">${moneyFmt(cost.projected_profit)} · ${esc(String(cost.projected_margin_pct))}%</b></div>
      ${cost.flags.map((f) => `<p class="flag">${esc(f)}</p>`).join('')}
      </div>
      ${job ? onsitePay(job, q.total) : ''}
      </div>`;
  }

  function surfaceEditor(s, i, q) {
    const lines = q.lines.filter((l) => l.surface_type === s.surface_type);
    return `<fieldset class="step-box"><legend>${esc(SURFACE_LABEL[s.surface_type])}</legend>
      <div class="f"><label>Sq ft override</label><input data-sq="${i}" type="number" min="0" value="${esc(String(s.sq_ft || 0))}"></div>
      <div class="grime">${GRIME.map((g) => `<button type="button" data-g="${i}" data-gv="${g}" aria-pressed="${(s.grime_level || s.default_grime) === g}">${GRIME_LABEL[g]}</button>`).join('')}</div>
      ${s.surface_type === 'roof' ? '' : `<label class="check"><input type="checkbox" data-pw="${i}" ${s.pressure_wash ? 'checked' : ''}> Classic Wash (Pressure Wash)</label>`}
      <label class="check"><input type="checkbox" data-sw="${i}" ${s.soft_wash ? 'checked' : ''}> ${s.surface_type === 'roof' ? 'Roof Soft Wash' : 'Soft Wash (Cleaning Solution)'}</label>
      ${s.pressure_wash && s.surface_type !== 'roof' ? `<div class="f"><label>Classic Wash price override</label><input data-ov-pw="${i}" type="number" min="0" step="0.01" value="${esc(String(s.override_pressure ?? ''))}" placeholder="Leave blank to use sq ft × rate"></div>` : ''}
      ${s.soft_wash ? `<div class="f"><label>Soft Wash price override</label><input data-ov-sw="${i}" type="number" min="0" step="0.01" value="${esc(String(s.override_soft ?? ''))}" placeholder="Leave blank to use sq ft × rate"></div>` : ''}
      ${lines.map((l) => `<p class="hint">${esc(SERVICE_LABEL[l.service_type])}: ${moneyFmt(l.line_total)} · ${moneyFmt(l.price_per_sqft)}/sq ft · ${esc(GRIME_LABEL[l.grime_level])}</p>`).join('')}
      </fieldset>`;
  }

  function bindClient(c) {
    const draft = () => clientDrafts[c.id];
    panel.querySelectorAll('[data-sq]').forEach((inp) => inp.oninput = () => { draft()[+inp.dataset.sq].sq_ft = Number(inp.value) || 0; refreshQuote(c, inp); });
    panel.querySelectorAll('[data-ov-pw]').forEach((inp) => inp.oninput = () => { draft()[+inp.dataset.ovPw].override_pressure = inp.value === '' ? '' : Number(inp.value); refreshQuote(c, inp); });
    panel.querySelectorAll('[data-ov-sw]').forEach((inp) => inp.oninput = () => { draft()[+inp.dataset.ovSw].override_soft = inp.value === '' ? '' : Number(inp.value); refreshQuote(c, inp); });
    panel.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => { draft()[+b.dataset.g].grime_level = b.dataset.gv; draft()[+b.dataset.g].default_grime = b.dataset.gv; refreshQuote(c); });
    panel.querySelectorAll('[data-pw]').forEach((inp) => inp.onchange = () => { draft()[+inp.dataset.pw].pressure_wash = inp.checked; refreshQuote(c); });
    panel.querySelectorAll('[data-sw]').forEach((inp) => inp.onchange = () => { draft()[+inp.dataset.sw].soft_wash = inp.checked; refreshQuote(c); });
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
        job.balance_due_cents = Math.max(0, Math.round(q.total * 100) - jobPaidCents(job));
        await api.saveJob(job);
      }
      toast(`Saved client ${c.name}.`);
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
      toast(`Locked prices for ${c.name}.`);
      clients();
    };
    panel.querySelector('#sid-c').onclick = async () => { c.service_id = await api.nextServiceId(); await api.upsertClient(c); toast(`Assigned Service ID ${c.service_id}.`); clients(); };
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
      return { ...s, pressure_wash: s.surface_type === 'roof' ? false : !!req.pressure_wash, soft_wash: !!req.soft_wash, grime_level: s.default_grime || s.grime_level || 'mild' };
    });
    return quoteLines(surfaces, db().rates, db().settings.minimum_charge);
  }

  function onsitePay(job, total) {
    const plan = paymentPlan(job.adjusted_total ?? job.quoted_total ?? total, job.amount_paid_cents || 0, job.deposit_status === 'paid' && !job.amount_paid_cents ? (job.deposit_amount_cents || 0) : 0, job.apply_deposit_to_balance);
    const depNote = job.deposit_status === 'paid'
      ? `$25 First-Visit Deposit already collected and counted toward balance.`
      : (job.pay_in_cash ? 'Cash job — collect 50% upfront on arrival.' : 'Card on file can be charged on-site with no redirect.');
    return `<div class="box" style="margin-top:12px"><h2>On-site charge</h2>
      <p class="meta">${esc(depNote)}</p>
      <p>Paid ${moneyFmt((job.amount_paid_cents || 0) / 100)} · Balance due <b>${moneyFmt(plan.balance)}</b> · 50% mark ${moneyFmt(plan.half)}</p>
      <label class="check"><input type="checkbox" id="apply-dep" ${job.apply_deposit_to_balance ? 'checked' : ''}> Apply $25 deposit to balance</label>
      <div class="actions">
        <button class="btn sm" data-ch="deposit">Charge $25 Deposit</button>
        <button class="btn sm" data-ch="half">Charge 50% Upfront</button>
        <button class="btn sm" data-ch="balance">Charge Remaining Balance</button>
        <button class="btn sm" data-ch="full">Charge Full Amount</button>
        <button class="btn ghost sm" id="cash-rec">Record Cash Receipt</button>
      </div>
      <p class="hint" id="pay-msg"></p></div>`;
  }

  function bindPay(c) {
    const job = selectedJob && selectedJob.client_id === c.id ? api.job(selectedJob.id) : api.jobs().find((j) => j.client_id === c.id);
    if (!job || !panel.querySelector('[data-ch]')) return;
    panel.querySelector('#apply-dep')?.addEventListener('change', async (e) => { job.apply_deposit_to_balance = e.target.checked; await api.saveJob(job); refreshQuote(c); });
    panel.querySelectorAll('[data-ch]').forEach((b) => b.onclick = () => charge(job, b.dataset.ch));
    panel.querySelector('#cash-rec')?.addEventListener('click', async () => {
      const amt = Number(prompt('Cash received ($)', String(((job.adjusted_total ?? job.quoted_total) || 0) / 2)));
      if (!(amt > 0)) return;
      job.amount_paid_cents = (job.amount_paid_cents || 0) + Math.round(amt * 100);
      job.payment_method = 'cash';
      const totalCents = Math.round(Number(job.adjusted_total ?? job.quoted_total ?? 0) * 100);
      job.balance_due_cents = Math.max(0, totalCents - job.amount_paid_cents);
      if (totalCents > 0 && job.balance_due_cents === 0) {
        job.status = 'paid';
        job.completed_at = job.completed_at || new Date().toISOString();
      }
      await api.saveJob(job);
      toast(`Recorded ${moneyFmt(amt)} cash payment.`);
      show(tab);
    });
  }

  async function charge(job, kind) {
    if (!job) return;
    const total = Number(job.adjusted_total ?? job.quoted_total ?? 0);
    const paid = jobPaidCents(job) / 100;
    const balance = jobBalanceDueCents(job) / 100;
    let amount = 0;
    if (kind === 'deposit') amount = 25;
    if (kind === 'half') amount = Math.max(0, total * 0.5 - paid);
    if (kind === 'full') amount = Math.max(0, total - paid);
    if (kind === 'balance') amount = balance > 0 ? balance : Math.max(0, total - paid);
    if (kind === 'refund') {
      const chk = canRefundDeposit(job);
      if (chk.warn && !confirm(chk.warn + ' Refund anyway?')) return;
    }
    const msg = panel.querySelector('#pay-msg');
    try {
      const res = await api.chargeOnsite(job, kind, Math.round(amount * 100));
      if (!res || res.ok === false) throw new Error(res?.error || 'Charge failed');
      const note = res.demo ? `Demo charge recorded: ${kind} ${moneyFmt(amount)}` : `Charged ${kind}: ${moneyFmt(amount)}`;
      if (msg) msg.textContent = note;
      toast(note);
      if (api.mode === 'live' && api.refresh) await api.refresh();
      show(tab);
    } catch (e) {
      if (msg) msg.textContent = e.message;
      toast(e.message || 'Charge failed.', true);
    }
  }

  // ==================== 4. JOBS & LEDGER TAB ====================
  function jobs() {
    const today = todayCT();
    const queueRows = filterByQueue(api.jobs());
    const rows = queueRows.filter((j) => {
      if (jobsStatusFilter === 'today') return (j.scheduled_date || j.preferred_date) === today && !['cancelled', 'services_declined'].includes(j.status);
      if (jobsStatusFilter === 'scheduled') return ['scheduled', 'customer_contact'].includes(j.status);
      if (jobsStatusFilter === 'unpaid') return jobBalanceDueCents(j) > 0 && !['cancelled', 'services_declined'].includes(j.status);
      if (jobsStatusFilter === 'paid') return j.status === 'paid';
      return true;
    });
    const paidSum = queueRows.filter((j) => j.status === 'paid').reduce((a, j) => a + (jobPaidCents(j) / 100), 0);
    const outstanding = queueRows.filter((j) => j.status === 'payment_not_collected' || isCompletedUnpaidJob(j)).length;
    panel.innerHTML = `
      <div class="sec-head">
        <div>
          <h2>Jobs &amp; Ledger</h2>
          <p class="sec-sub">Queue: <b>${esc(queueLabel())}</b>. Follow Steps 1–4 on each card to verify sq ft, log pre-existing damage, collect balance, and mark complete.</p>
        </div>
        <button class="btn ghost sm" id="csv" type="button">Export CSV</button>
      </div>
      <div class="kpi-grid">
        <div class="kpi-card is-profit"><span class="kpi-label">Paid Total</span><b class="kpi-val">${moneyFmt(paidSum)}</b></div>
        <div class="kpi-card is-warn"><span class="kpi-label">Unpaid / Follow-up</span><b class="kpi-val">${outstanding}</b></div>
        <div class="kpi-card"><span class="kpi-label">Scheduled</span><b class="kpi-val">${queueRows.filter((j) => j.status === 'scheduled').length}</b></div>
        <div class="kpi-card"><span class="kpi-label">Declined / Cancelled</span><b class="kpi-val">${queueRows.filter((j) => ['services_declined', 'cancelled'].includes(j.status)).length}</b></div>
      </div>
      <div class="team-pills" style="margin-bottom:14px" role="group" aria-label="Filter jobs by status">
        ${[['all', 'All Jobs'], ['today', 'Today'], ['scheduled', 'Scheduled'], ['unpaid', 'Unpaid Balance'], ['paid', 'Paid & Complete']].map(([k, lab]) =>
          `<button type="button" class="pill-btn" data-jstatus="${k}" aria-pressed="${jobsStatusFilter === k}">${lab}</button>`
        ).join('')}
      </div>
      ${rows.length
        ? rows.map((j) => ledgerCard(j)).join('')
        : `<div class="empty-state"><h3>No jobs match this view</h3>
            <p>Try switching the status filter or team queue above.</p>
            <button class="btn sm" type="button" id="jobs-reset-filter">Show All Team Jobs</button></div>`}`;
    panel.querySelector('#csv').onclick = exportCsv;
    panel.querySelector('#jobs-reset-filter')?.addEventListener('click', () => { queueFilter = 'all'; jobsStatusFilter = 'all'; show('jobs'); });
    panel.querySelectorAll('[data-jstatus]').forEach((b) => b.onclick = () => { jobsStatusFilter = b.dataset.jstatus; jobs(); });
    panel.querySelectorAll('[data-st]').forEach((b) => b.onclick = () => setStatus(b.dataset.id, b.dataset.st, 'Ledger status'));
    panel.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => saveActuals(b.dataset.act));
    panel.querySelectorAll('[data-insp-save]').forEach((b) => b.onclick = () => saveInspection(b.dataset.inspSave));
    bindAssignments();
    bindLookups();
    bindOnsiteReviews();
    bindContractorPayouts();
  }

  async function saveInspection(id) {
    const j = api.job(id);
    if (!j) return;
    j.preexisting_damage_flags = [...panel.querySelectorAll(`[data-job="${id}"][data-flag]:checked`)].map((el) => el.dataset.flag);
    j.inspection_notes = panel.querySelector(`[data-insp="${id}"]`).value.trim();
    await api.saveJob(j);
    toast(`Saved pre-wash inspection notes for ${j.req_name}.`);
    jobs();
  }

  function ledgerCard(j) {
    const base = j.baseline_quote;
    const proj = j.client_id ? jobCost(j, api.client(j.client_id), db()) : null;
    const dueCents = jobBalanceDueCents(j);
    return `<article class="jobcard">
      <div class="job-top">
        <div>
          <h3>${esc(j.req_name)} <span class="badge status-${esc(j.status)}">${esc(STATUS_LABEL[j.status] || j.status)}</span> ${saJobSlot(j)}</h3>
          <p class="meta"><b>Step 1:</b> ${esc(j.req_address)} · <a href="tel:${esc(j.req_phone)}">${esc(j.req_phone)}</a><br>
          Visit: ${esc(ctDate(j.scheduled_date || j.preferred_date))}${j.scheduled_time ? ' at ' + esc(String(j.scheduled_time).slice(0, 5)) : ''} · Quoted ${moneyFmt(j.adjusted_total ?? j.quoted_total ?? 0)} · Paid ${moneyFmt(jobPaidCents(j) / 100)} · Due <b>${moneyFmt(dueCents / 100)}</b>
          ${j.completed_at ? `<br>Completed ${esc(ct(j.completed_at))}` : ''}</p>
        </div>
        ${assignSelectHtml(j)}
      </div>
      ${customerBadgesHtml(j)}
      ${jobInfoHtml(j)}
      ${techBreakdownHtml(j)}
      ${contractorPayoutHtml(j)}
      <p class="hint">${j.tos_signature_name ? `Waiver signed by ${esc(j.tos_signature_name)} · ${esc(ct(j.tos_accepted_at))} · ${esc(j.tos_version || '')}` : 'Waiver not signed yet'}${base ? ` · Frozen baseline: ${moneyFmt(base.total)}` : ''}</p>
      ${jobIntelBlock(j)}
      ${onsiteReviewHtml(j)}
      <fieldset class="step-box"><legend>Step 3 · Pre-Wash Inspection &amp; Pre-Existing Damage Notes</legend>
        <p class="hint">Check off any pre-existing cracks, loose trim, or wear before washing.</p>
        <div class="surf-grid-admin">
        ${['cracked_concrete:Cracked concrete','peeling_paint:Peeling paint','brittle_shingles:Brittle shingles','loose_siding:Loose siding/trim','unsecured_fixtures:Unsecured fixtures','poor_seals:Poor seals'].map((pair) => { const [k, lab] = pair.split(':'); const on = (j.preexisting_damage_flags || []).includes(k); return `<label class="check"><input type="checkbox" data-flag="${esc(k)}" data-job="${esc(j.id)}" ${on ? 'checked' : ''}> ${esc(lab)}</label>`; }).join('')}
        </div>
        <div class="f"><label>Inspection notes</label><textarea data-insp="${esc(j.id)}" rows="2" placeholder="Note cracks, oxidation, or areas avoided…">${esc(j.inspection_notes || '')}</textarea></div>
        <button class="btn sm" type="button" data-insp-save="${esc(j.id)}">Save inspection notes</button>
      </fieldset>
      <div class="step-box">
        <p class="step-title"><span class="step-num">4</span> Collect Payment &amp; Finish Job</p>
        <div class="actions">
          ${dueCents > 0 && !j.pay_in_cash ? `<button class="btn sm" type="button" data-charge-balance="${esc(j.id)}">Charge Balance (${moneyFmt(dueCents / 100)})</button>` : ''}
          <button class="btn sm" data-st="paid" data-id="${esc(j.id)}">Mark Paid &amp; Complete</button>
          <button class="btn ghost sm" data-st="customer_contact" data-id="${esc(j.id)}">Customer Contact</button>
          <button class="btn ghost sm" data-st="payment_not_collected" data-id="${esc(j.id)}">Payment Not Collected</button>
          <button class="btn ghost sm" data-st="services_declined" data-id="${esc(j.id)}">Services Declined</button>
        </div>
      </div>
      <details class="step-details"><summary>Post-Job Actuals &amp; Cost Variance${j.actuals ? ` (Actual ${moneyFmt(j.actuals.actual_total_cost)})` : ''}</summary>
        <div class="step-details-body">
          <div class="surf-grid-admin">
            <div class="f"><label>Actual miles</label><input data-am="${esc(j.id)}" type="number" step="0.1" value="${esc(String(j.actuals?.actual_miles || ''))}"></div>
            <div class="f"><label>Actual fuel ($)</label><input data-af="${esc(j.id)}" type="number" step="0.01" value="${esc(String(j.actuals?.actual_fuel_cost || ''))}"></div>
            <div class="f"><label>Actual chemicals ($)</label><input data-ac="${esc(j.id)}" type="number" step="0.01" value="${esc(String(j.actuals?.actual_chem_cost || ''))}"></div>
            <div class="f"><label>Minutes on site</label><input data-at="${esc(j.id)}" type="number" value="${esc(String(j.actuals?.actual_labor_minutes || ''))}"></div>
            <div class="f"><label>Other ($)</label><input data-ao="${esc(j.id)}" type="number" step="0.01" value="${esc(String(j.actuals?.other_cost || ''))}"></div>
          </div>
          <button class="btn sm" data-act="${esc(j.id)}" type="button">Save actuals</button>
          ${j.actuals && proj ? `<p class="hint" style="margin-top:8px">Projected cost ${moneyFmt(proj.projected_total_cost)} vs Actual (incl. Stripe fee) ${moneyFmt(j.actuals.actual_total_cost)} · Variance ${moneyFmt(j.actuals.variance_cost)}</p>` : ''}
        </div>
      </details>
      <p class="hint">Status log: ${api.statusLog(j.id).map((r) => `${esc(r.from_status)} → ${esc(r.to_status)} ${esc(ct(r.changed_at))}`).join(' · ') || 'none yet'}</p>
    </article>`;
  }

  async function saveActuals(id) {
    const j = api.job(id);
    const fuel = Number(panel.querySelector(`[data-af="${id}"]`).value) || 0;
    const chem = Number(panel.querySelector(`[data-ac="${id}"]`).value) || 0;
    const other = Number(panel.querySelector(`[data-ao="${id}"]`).value) || 0;
    const revenue = (jobPaidCents(j) / 100) || Number(j.adjusted_total ?? j.quoted_total ?? 0);
    const stripeFee = stripeProcessingFee(revenue, !!j.pay_in_cash);
    const actual_total_cost = fuel + chem + other + stripeFee;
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
    await api.saveJob(j);
    toast(`Saved post-job actuals for ${j.req_name}.`);
    jobs();
  }

  function exportCsv() {
    const rows = [['id', 'name', 'assigned_to', 'status', 'quoted', 'paid_cents', 'date']].concat(
      api.jobs().map((j) => [j.id, j.req_name, j.assigned_admin_name || 'Unassigned', j.status, j.adjusted_total ?? j.quoted_total, j.amount_paid_cents, j.scheduled_date || j.preferred_date])
    );
    const blob = new Blob([rows.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pw-ledger.csv'; a.click();
  }

  // ==================== 5. HISTORY TAB ====================
  function history() {
    panel.innerHTML = `<div class="sec-head"><div><h2>Service History</h2><p class="sec-sub">Look up any property to see every past wash, price, and date.</p></div></div>
      <div class="f"><label for="hq">Search address, name, or Service ID</label><input id="hq" type="search" placeholder="e.g., Courthouse Rd or PW-1001"></div><div id="hout"></div>`;
    const run = () => {
      const hits = api.history(panel.querySelector('#hq').value);
      panel.querySelector('#hout').innerHTML = hits.map(({ client, jobs }) => {
        const last = {};
        for (const j of jobs) for (const s of j.req_services || []) {
          const key = `${s.surface_type}-${s.pressure_wash ? 'pw' : ''}${s.soft_wash ? 'sw' : ''}`;
          const d = j.scheduled_date || j.preferred_date;
          if (!last[key] || d > last[key].d) last[key] = { d, label: `${SURFACE_LABEL[s.surface_type]} ${[s.pressure_wash && 'Classic Wash', s.soft_wash && 'Soft Wash'].filter(Boolean).join(' + ')}` };
        }
        return `<article class="clientcard"><h3>${esc(client.name)} · ${esc(client.service_id)}</h3><p class="meta">${esc(client.address)}</p>${saClientSlot(client)}
          <p>${Object.values(last).map((x) => `${esc(x.label)} — last done ${esc(ctDate(x.d))}`).join('<br>') || 'No visits yet.'}</p>
          <ol>${jobs.map((j) => `<li>${esc(ctDate(j.scheduled_date || j.preferred_date))} · ${esc(STATUS_LABEL[j.status] || j.status)} · ${moneyFmt(j.adjusted_total ?? j.quoted_total ?? 0)} · ${esc(j.assigned_admin_name || 'Unassigned')} · ${esc(svcText(j.req_services))}</li>`).join('')}</ol></article>`;
      }).join('') || '<div class="empty-state"><h3>No matching properties</h3><p>Try searching by street name or customer name.</p></div>';
    };
    panel.querySelector('#hq').oninput = run; run();
  }

  // ==================== 6. CALENDAR TAB ====================
  function calendar() {
    const [y, m] = calMonth.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const startPad = first.getUTCDay();
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const jobsBy = {};
    for (const j of filterByQueue(api.jobs())) {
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
    const act = activeAccounts();
    const defaultTechId = queueFilter === 'mine' ? currentAdmin().id : (act.some((a) => a.id === queueFilter) ? queueFilter : currentAdmin().id);
    panel.innerHTML = `<div class="sec-head"><div><h2>Calendar</h2><p class="sec-sub">Showing <b>${esc(queueLabel())}</b>. Tap any date to see stops or schedule a cleaning.</p></div></div>
      <div class="actions" style="align-items:center;margin-bottom:10px"><button class="btn ghost sm" id="prev-m" type="button">← Previous</button><b style="font:800 18px var(--disp)">${esc(calMonth)}</b><button class="btn ghost sm" id="next-m" type="button">Next →</button></div>
      ${cells}
      <h3 style="margin-top:16px">${esc(ctDate(calDay))}</h3>
      ${dayJobs.map((j) => `<article class="jobcard"><h3>${esc(j.req_name)} <span class="badge status-${esc(j.status)}">${esc(STATUS_LABEL[j.status] || j.status)}</span> ${saJobSlot(j)}</h3>
        <p class="meta">${esc(j.req_address)} · Tech: <b>${esc(j.assigned_admin_name || 'Unassigned')}</b></p></article>`).join('') || '<p class="hint">No jobs scheduled on this day for this queue.</p>'}
      <form id="sched" class="box" style="margin-top:14px"><h2>Schedule cleaning</h2>
      <div class="surf-grid-admin">
        <div class="f"><label for="sd">Date</label><input id="sd" type="date" value="${esc(calDay)}"></div>
        <div class="f"><label for="s-tech">Assign to tech</label>
          <select id="s-tech">
            <option value="">Unassigned</option>
            ${act.map((a) => `<option value="${esc(a.id)}" ${a.id === defaultTechId ? 'selected' : ''}>${esc(a.display_name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="f"><label for="sa">Client address</label><input id="sa" list="addrs" placeholder="Start typing an address…"><datalist id="addrs">${api.clients().map((c) => `<option value="${esc(c.address)}">`).join('')}</datalist></div>
      <button class="btn" type="submit">Schedule Job</button></form>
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
      const addr = panel.querySelector('#sa').value.trim();
      if (!addr) { toast('Enter a client address first.', true); return; }
      const c = api.clients().find((x) => normalizeAddress(x.address) === normalizeAddress(addr)) || await api.upsertClient({ name: 'Scheduled client', phone: '', address: addr, surfaces: [] });
      const techId = panel.querySelector('#s-tech').value || null;
      const tech = techId ? accountById(techId) : null;
      await api.saveJob({
        id: crypto.randomUUID(), client_id: c.id, service_id: c.service_id, request_type: 'repeat_booking',
        req_name: c.name, req_phone: c.phone, req_email: c.email, req_address: c.address, req_services: [],
        preferred_date: panel.querySelector('#sd').value, scheduled_date: panel.querySelector('#sd').value, status: 'scheduled',
        quoted_total: 0, amount_paid_cents: 0, assigned_admin_id: techId, assigned_admin_name: tech ? tech.display_name : null,
        created_at: new Date().toISOString(),
      });
      toast(`Scheduled ${c.name} on ${ctDate(panel.querySelector('#sd').value)}${tech ? ` for ${tech.display_name}` : ''}.`);
      calendar();
    };
  }

  function shiftMonth(ym, delta) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  // ==================== 7. MAP TAB ====================
  function isGenericHomeBase(s) {
    const addr = String(s?.home_base_address || '').trim().toLowerCase();
    return !addr || addr === 'gulfport, ms';
  }

  function mapView() {
    const s = db().settings;
    const hb = homeBaseFrom(s);
    const generic = isGenericHomeBase(s);
    panel.innerHTML = `<div class="sec-head"><div><h2>Client Map &amp; 35-Mile Service Area</h2>
      <p class="sec-sub">Home Base: <b>${esc(s.home_base_address || 'Not set (using Gulfport, MS fallback)')}</b> · Dashed circle shows the 35-mile service radius.</p></div>
      <div class="actions"><button class="btn ghost sm" type="button" id="map-edit-hb">Edit Home Base in Settings</button></div></div>
      ${generic ? '<div class="notice" style="margin:8px 0 12px">Home Base is currently on the generic Gulfport, MS fallback. Open <b>Settings</b> and enter your current Home Base address to pin your exact location for mileage and the 35-mile radius.</div>' : ''}
      <div class="f"><label for="md">Highlight date</label><input id="md" type="date" value="${esc(calDay)}"></div><div id="map"></div>`;
    panel.querySelector('#map-edit-hb').onclick = () => show('settings');
    const day = panel.querySelector('#md');
    const draw = () => {
      if (typeof L === 'undefined') return;
      if (map) { map.remove(); map = null; }
      map = L.map('map').setView([hb.lat, hb.lng], 9);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(map);
      // 35-mile service radius circle around Home Base
      L.circle([hb.lat, hb.lng], {
        radius: 35 * 1609.344,
        color: '#38bdf8',
        weight: 2,
        dashArray: '8 6',
        fillColor: '#38bdf8',
        fillOpacity: 0.06,
      }).addTo(map);
      const hbIcon = L.divIcon({
        className: 'ww-hb-pin',
        html: '<div style="width:20px;height:20px;border-radius:50%;background:#fde047;border:3px solid #050b1c;box-shadow:0 0 0 3px #38bdf8,0 0 12px rgba(253,224,71,.9);"></div>',
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });
      L.marker([hb.lat, hb.lng], { icon: hbIcon, zIndexOffset: 1000 })
        .addTo(map)
        .bindPopup(`<b>Home Base</b><br>${esc(hb.label)}<br><small>${hb.lat.toFixed(5)}, ${hb.lng.toFixed(5)} · 35 mi radius origin</small>`)
        .openPopup();
      const dayIds = new Set(filterByQueue(api.jobs()).filter((j) => (j.scheduled_date || j.preferred_date) === day.value).map((j) => j.client_id));
      for (const c of api.clients()) {
        if (c.lat == null) continue;
        const mk = L.marker([c.lat, c.lng]).addTo(map);
        const upcoming = api.jobs().find((j) => j.client_id === c.id && j.status === 'scheduled');
        mk.bindPopup(`<b>${esc(c.name)}</b><br>${esc(c.address)}<br>${esc(c.service_id)}<br>${upcoming ? 'Upcoming ' + esc(upcoming.scheduled_date) : 'No upcoming job'}${dayIds.has(c.id) ? '<br>On selected day' : ''}`);
      }
    };
    day.onchange = draw; setTimeout(draw, 30);
  }

  // ==================== 8. ROUTE TAB ====================
  async function route() {
    panel.innerHTML = `<div class="sec-head"><div><h2>Daily Route Manifest</h2><p class="sec-sub">Build an optimized driving route for <b>${esc(queueLabel())}</b> and launch straight into Google Maps.</p></div></div>
      <div class="f"><label for="rd">Day</label><input id="rd" type="date" value="${esc(calDay)}"></div>
      <button class="btn" id="build-r" type="button">Build Daily Manifest</button>
      <div id="rout" style="margin-top:14px"></div>`;
    panel.querySelector('#build-r').onclick = async () => {
      const date = panel.querySelector('#rd').value;
      const home = { lat: db().settings.home_lat, lng: db().settings.home_lng, address: db().settings.home_base_address, home_base_address: db().settings.home_base_address };
      const dayJobs = filterByQueue(api.jobs()).filter((j) => (j.scheduled_date || j.preferred_date) === date && !['services_declined', 'cancelled'].includes(j.status)).map((j) => {
        const c = j.client_id ? api.client(j.client_id) : null;
        const geo = c || guessGeo(j.req_address);
        return { ...j, address: j.req_address, lat: geo.lat, lng: geo.lng, round_trip_miles: c?.round_trip_miles, region: regionOf(j.req_address, geo.lat, geo.lng), name: j.req_name, phone: j.req_phone };
      });
      const man = await buildManifest(home, dayJobs);
      panel.querySelector('#rout').innerHTML = `<p class="meta">Source: ${esc(man.source)} · Clustered day <b>${esc(String(man.clustered_miles))} mi</b> · Standalone ${esc(String(man.standalone_miles))} mi · Saved ${esc(String(man.saved_miles))} mi</p>
        <div class="actions">${man.maps.map((leg, i) => `<a class="btn" target="_blank" rel="noopener" href="${esc(leg.url)}">Launch Route in Google Maps${man.maps.length > 1 ? ' · Leg ' + (i + 1) : ''}</a>`).join('')}</div>
        ${man.stops.map((s) => `<article class="stop"><h3>Stop ${s.stop} · ${esc(s.name)} ${saJobSlot(s)}</h3>
          <p class="meta">${esc(s.region)} · ${esc(s.address)} · ${esc(String(s.drive_min_from_prev))} min from previous · Tech: ${esc(s.assigned_admin_name || 'Unassigned')}<br>${esc(svcText(s.req_services))} · ${moneyFmt(s.adjusted_total ?? s.quoted_total ?? 0)}</p>
          <div class="actions"><a class="btn sm" href="tel:${esc(s.phone)}">Call</a>
          <a class="btn sm" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.address)}">Navigate This Stop</a>
          <a class="btn ghost sm" href="${smsHref(s)}">Tap to text</a></div></article>`).join('') || '<div class="empty-state"><h3>No stops on this day</h3><p>Pick another date or switch to All Team.</p></div>'}`;
    };
  }

  // ==================== 9. TEAM ACCOUNTS TAB ====================
  function team() {
    const list = accounts();
    const allJobs = api.jobs();
    const editing = editingAccountId ? accountById(editingAccountId) : null;
    const chosenColor = editing?.color || SWATCH_COLORS[list.length % SWATCH_COLORS.length];
    panel.innerHTML = `
      <div class="sec-head">
        <div>
          <h2>Team Accounts</h2>
          <p class="sec-sub">Add, edit, or deactivate internal Water Works admin &amp; tech accounts. Quotes and scheduled jobs can be assigned to any active member.</p>
        </div>
      </div>

      <div class="team-list">
        ${list.map((a) => {
          const assignedCount = allJobs.filter((j) => j.assigned_admin_id === a.id && !['cancelled', 'services_declined'].includes(j.status)).length;
          const isMe = currentAdmin().id === a.id;
          return `<article class="team-card ${a.active === false ? 'is-inactive' : ''}">
            <div class="person-head" style="margin-bottom:8px">
              <div class="person-id">
                <span class="avatar-dot" style="background:${esc(a.color || '#38bdf8')}">${esc((a.display_name || '?').charAt(0).toUpperCase())}</span>
                <div>
                  <h3>${esc(a.display_name)} ${isMe ? '<span class="badge returning">Active User</span>' : ''}</h3>
                  <span class="person-role">${esc(a.role)} · ${a.active === false ? 'Inactive' : 'Active'}</span>
                </div>
              </div>
              <span class="badge">${assignedCount} jobs</span>
            </div>
            <p class="meta">${esc(a.email || 'No email set')} · ${esc(a.phone || 'No phone set')}</p>
            ${(() => { const st = normalizeStops(a.pre_service_stops); return `<p class="meta team-route-meta">Home: ${a.home_address ? esc(a.home_address) + (a.home_lat == null ? ' (not mapped yet)' : '') : '<span class="muted">Not set (uses company Home Base)</span>'}<br>
              MPG: ${a.truck_mpg ? esc(String(a.truck_mpg)) + ' (personal)' : esc(String(db().settings.truck_mpg || 8)) + ' (default)'} · Pre-service stops: ${st.length ? esc(st.map((x, i) => `${i + 1}. ${x.label || x.address}${x.return_stop ? ' (also on return)' : ''}`).join(' · ')) : 'None'}</p>`; })()}
            ${is1099Contractor(a) ? `<p class="meta team-1099-meta"><span class="badge c1099-tag">1099 Contractor</span> <span class="badge ${w9OnFile(a) ? 'c1099-ok' : 'c1099-warn'}">${w9OnFile(a) ? 'W-9 on file' : 'W-9 needed'}</span> · Payout split: <b>${esc(String(contractorSplitPct(a)))}%</b>${a.id === 'kevin' && contractorSplitPct(a) === 70 ? ' <span class="bot-decided">[BOT-DECIDED] 70% default, editable</span>' : ''}</p>` : ''}
            <div class="actions">
              ${a.active !== false && !isMe ? `<button class="btn sm" type="button" data-use-acct="${esc(a.id)}">Use Account</button>` : ''}
              <button class="btn ghost sm" type="button" data-edit-acct="${esc(a.id)}">Edit</button>
              ${a.id !== 'gary' ? `<button class="btn ghost sm" type="button" data-toggle-acct="${esc(a.id)}" data-next="${a.active === false ? '1' : '0'}">${a.active === false ? 'Reactivate' : 'Deactivate'}</button>` : ''}
            </div>
          </article>`;
        }).join('')}
      </div>

      <form id="team-form" class="box">
        <h2>${editing ? `Edit ${esc(editing.display_name)}` : 'Add New Team Account'}</h2>
        <p class="hint">Manage team member accounts below. Add any helper, partner, or office admin.</p>
        <input type="hidden" id="ta-id" value="${esc(editing?.id || '')}">
        <div class="surf-grid-admin">
          <div class="f"><label for="ta-name">Display Name</label><input id="ta-name" required maxlength="60" value="${esc(editing?.display_name || '')}" placeholder="e.g., Marcus"></div>
          <div class="f"><label for="ta-role">Role</label>
            <select id="ta-role">
              <option value="tech" ${(editing?.role || 'tech') === 'tech' ? 'selected' : ''}>Tech / Field Crew</option>
              <option value="admin" ${editing?.role === 'admin' ? 'selected' : ''}>Admin / Office</option>
              <option value="owner" ${editing?.role === 'owner' ? 'selected' : ''}>Owner</option>
            </select>
          </div>
          <div class="f"><label for="ta-email">Email (optional)</label><input id="ta-email" type="email" value="${esc(editing?.email || '')}" placeholder="name@example.com"></div>
          <div class="f"><label for="ta-phone">Phone (optional)</label><input id="ta-phone" type="tel" value="${esc(editing?.phone || '')}" placeholder="228-555-0100"></div>
        </div>
        <fieldset class="step-box team-route-fields"><legend>Home, Vehicle &amp; Pre-Service Stops</legend>
          <p class="hint">Used for this tech's personal drive miles, drive time, fuel, and profit on each job. Leave MPG blank to use the default ${esc(String(db().settings.truck_mpg || 8))} MPG.</p>
          <div class="surf-grid-admin">
            <div class="f"><label for="ta-home">Home Address</label><input id="ta-home" maxlength="200" value="${esc(editing?.home_address || '')}" placeholder="Street, City, MS" autocomplete="street-address">
              <span class="hint" id="ta-home-status">${editing?.home_address ? (editing.home_lat != null ? `Mapped: ${esc(Number(editing.home_lat).toFixed(5))}, ${esc(Number(editing.home_lng).toFixed(5))}` : 'Not mapped yet. It will be mapped when you save.') : 'Not set. Jobs use the company Home Base until a home address is added.'}</span></div>
            <div class="f"><label for="ta-mpg">Vehicle MPG (optional)</label><input id="ta-mpg" type="number" inputmode="decimal" min="1" max="200" step="0.1" value="${esc(editing?.truck_mpg != null ? String(editing.truck_mpg) : '')}" placeholder="Default ${esc(String(db().settings.truck_mpg || 8))}"></div>
          </div>
          <p class="step-title" style="margin-top:10px">Pre-Service Stops (in order, before the job)</p>
          <p class="hint">Example: "Home Base (Equipment Pickup)". Check "Also stop here on return?" if equipment has to be dropped back off on the way home.</p>
          <div id="ta-stops" class="team-stops"></div>
          <div class="actions"><button class="btn ghost sm" type="button" id="ta-add-stop">+ Add Stop</button></div>
        </fieldset>
        <fieldset class="step-box team-1099-fields"><legend>1099 Contractor &amp; Payouts</legend>
          <p class="hint">Turn on for independent contractors paid per job (for example Kevin). Their paid jobs roll up in the Year-to-Date 1099 Contractor Payouts card on Overview.</p>
          <label class="check"><input type="checkbox" id="ta-1099" ${editing && is1099Contractor(editing) ? 'checked' : ''}> <b>1099 Contractor</b></label>
          <label class="check"><input type="checkbox" id="ta-w9" ${editing && w9OnFile(editing) ? 'checked' : ''}> <b>W-9 on file</b></label>
          <div class="f"><label for="ta-split">Default Payout Split (%)</label>
            <input id="ta-split" type="number" inputmode="decimal" min="0" max="100" step="0.5" value="${esc(String(editing ? contractorSplitPct(editing) : 100))}">
            <span class="hint">Share of the amount collected on each job paid to this contractor. ${editing?.id === 'kevin' ? '<span class="bot-decided">[BOT-DECIDED]</span> Kevin starts at 70%. Change it here anytime.' : 'Owner default is 100%.'}</span></div>
        </fieldset>
        <div class="f"><label>Badge Color</label>
          <input type="hidden" id="ta-color" value="${esc(chosenColor)}">
          <div class="color-swatches">
            ${SWATCH_COLORS.map((hex) => `<button type="button" class="swatch-opt" data-swatch="${hex}" style="background:${hex}" aria-pressed="${chosenColor === hex}" aria-label="Color ${hex}"></button>`).join('')}
          </div>
        </div>
        <p class="err" id="ta-err" role="alert"></p>
        <div class="actions">
          <button class="btn" type="submit">${editing ? 'Save Changes' : 'Add Team Member'}</button>
          ${editing ? '<button class="btn ghost" type="button" id="ta-cancel">Cancel Edit</button>' : ''}
        </div>
      </form>
    `;

    // Pre-service stops editor
    const draftKey = editing?.id || '__new__';
    if (teamStopsDraftFor !== draftKey || !teamStopsDraft) {
      teamStopsDraft = normalizeStops(editing?.pre_service_stops);
      teamStopsDraftFor = draftKey;
    }
    const stopsBox = panel.querySelector('#ta-stops');
    const readStopsFromDom = () => {
      teamStopsDraft = [...stopsBox.querySelectorAll('[data-stop-row]')].map((row) => {
        const i = Number(row.dataset.stopRow);
        const prev = teamStopsDraft[i] || {};
        const address = row.querySelector('[data-stop-address]').value.trim();
        const same = address === (prev.address || '');
        return {
          label: row.querySelector('[data-stop-label]').value.trim(),
          address,
          lat: same ? prev.lat ?? null : null,
          lng: same ? prev.lng ?? null : null,
          return_stop: row.querySelector('[data-stop-return]').checked,
        };
      });
    };
    const renderStops = () => {
      stopsBox.innerHTML = teamStopsDraft.length ? teamStopsDraft.map((st, i) => `<div class="team-stop-row" data-stop-row="${i}">
          <div class="team-stop-num">Stop ${i + 1}</div>
          <div class="f"><label>Label</label><input data-stop-label maxlength="80" value="${esc(st.label || '')}" placeholder="e.g., Home Base (Equipment Pickup)"></div>
          <div class="f"><label>Address</label><input data-stop-address maxlength="200" value="${esc(st.address || '')}" placeholder="Street, City, MS"><span class="hint">${st.address ? (st.lat != null ? 'Mapped' : 'Will be mapped on save') : ''}</span></div>
          <label class="check"><input type="checkbox" data-stop-return ${st.return_stop ? 'checked' : ''}> Also stop here on return?</label>
          <div class="actions">
            <button class="btn ghost sm" type="button" data-stop-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move stop ${i + 1} up">↑</button>
            <button class="btn ghost sm" type="button" data-stop-down="${i}" ${i === teamStopsDraft.length - 1 ? 'disabled' : ''} aria-label="Move stop ${i + 1} down">↓</button>
            <button class="btn ghost sm" type="button" data-stop-del="${i}">Remove</button>
          </div>
        </div>`).join('') : '<p class="hint">No pre-service stops. Tap + Add Stop to add one.</p>';
      stopsBox.querySelectorAll('[data-stop-up]').forEach((b) => b.onclick = () => { readStopsFromDom(); const i = Number(b.dataset.stopUp); [teamStopsDraft[i - 1], teamStopsDraft[i]] = [teamStopsDraft[i], teamStopsDraft[i - 1]]; renderStops(); });
      stopsBox.querySelectorAll('[data-stop-down]').forEach((b) => b.onclick = () => { readStopsFromDom(); const i = Number(b.dataset.stopDown); [teamStopsDraft[i + 1], teamStopsDraft[i]] = [teamStopsDraft[i], teamStopsDraft[i + 1]]; renderStops(); });
      stopsBox.querySelectorAll('[data-stop-del]').forEach((b) => b.onclick = () => { readStopsFromDom(); teamStopsDraft.splice(Number(b.dataset.stopDel), 1); renderStops(); });
    };
    renderStops();
    panel.querySelector('#ta-add-stop').onclick = () => { readStopsFromDom(); teamStopsDraft.push({ label: '', address: '', lat: null, lng: null, return_stop: false }); renderStops(); const last = stopsBox.querySelector('[data-stop-row]:last-child [data-stop-label]'); last?.focus(); };

    panel.querySelectorAll('[data-swatch]').forEach((b) => {
      b.onclick = () => {
        panel.querySelector('#ta-color').value = b.dataset.swatch;
        panel.querySelectorAll('[data-swatch]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      };
    });
    panel.querySelectorAll('[data-use-acct]').forEach((b) => {
      b.onclick = () => { saveAdminId(b.dataset.useAcct); renderTeamBar(); team(); toast(`Switched active account to ${currentAdmin().display_name}.`); };
    });
    panel.querySelectorAll('[data-edit-acct]').forEach((b) => {
      b.onclick = () => { editingAccountId = b.dataset.editAcct; teamStopsDraft = null; team(); };
    });
    panel.querySelector('#ta-cancel')?.addEventListener('click', () => { editingAccountId = null; teamStopsDraft = null; team(); });
    panel.querySelectorAll('[data-toggle-acct]').forEach((b) => {
      b.onclick = async () => {
        const nextActive = b.dataset.next === '1';
        await api.toggleAdminAccount(b.dataset.toggleAcct, nextActive);
        toast(nextActive ? 'Reactivated team account.' : 'Deactivated team account.');
        renderTeamBar();
        team();
      };
    });
    panel.querySelector('#team-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const err = panel.querySelector('#ta-err');
      err.textContent = '';
      const name = panel.querySelector('#ta-name').value.trim();
      if (!name) { err.textContent = 'Enter a display name.'; return; }
      try {
        readStopsFromDom();
        const submitBtn = ev.target.querySelector('button[type=submit]');
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Saving & mapping addresses…'; }
        const geoCache = new Map();
        const geo = async (address) => {
          if (!address) return null;
          if (geoCache.has(address)) return geoCache.get(address);
          let pt = null;
          try { const g = await api.geocodeAddress(address); if (g?.lat != null && g?.lng != null) pt = { lat: Number(g.lat), lng: Number(g.lng) }; } catch { pt = null; }
          geoCache.set(address, pt);
          return pt;
        };
        const homeAddress = panel.querySelector('#ta-home').value.trim();
        let homePt = null;
        if (homeAddress) {
          if (editing?.home_address === homeAddress && editing?.home_lat != null) homePt = { lat: Number(editing.home_lat), lng: Number(editing.home_lng) };
          else homePt = await geo(homeAddress);
        }
        const stops = [];
        for (const st of teamStopsDraft) {
          if (!st.label && !st.address) continue;
          let pt = st.lat != null && st.lng != null ? { lat: st.lat, lng: st.lng } : await geo(st.address);
          stops.push({ label: st.label, address: st.address, lat: pt?.lat ?? null, lng: pt?.lng ?? null, return_stop: !!st.return_stop });
        }
        const mpgRaw = panel.querySelector('#ta-mpg').value.trim();
        const mpg = mpgRaw === '' ? null : Number(mpgRaw);
        const splitRaw = panel.querySelector('#ta-split').value.trim();
        const splitPct = splitRaw === '' ? (editing ? contractorSplitPct(editing) : 100) : Number(splitRaw);
        if (!Number.isFinite(splitPct) || splitPct < 0 || splitPct > 100) { err.textContent = 'Default Payout Split must be between 0 and 100%.'; if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = editing ? 'Save Changes' : 'Add Team Member'; } return; }
        if (mpg != null && (!(mpg > 0) || mpg > 200)) { err.textContent = 'Vehicle MPG must be between 1 and 200, or blank for the default.'; if (submitBtn) { submitBtn.disabled = false; } return; }
        const savedAcct = await api.saveAdminAccount({
          id: panel.querySelector('#ta-id').value || undefined,
          display_name: name,
          role: panel.querySelector('#ta-role').value,
          email: panel.querySelector('#ta-email').value.trim(),
          phone: panel.querySelector('#ta-phone').value.trim(),
          color: panel.querySelector('#ta-color').value || '#38bdf8',
          active: editing ? editing.active !== false : true,
          home_address: homeAddress || null,
          home_lat: homePt?.lat ?? null,
          home_lng: homePt?.lng ?? null,
          pre_service_stops: stops,
          truck_mpg: mpg,
          is_1099_contractor: panel.querySelector('#ta-1099').checked,
          w9_on_file: panel.querySelector('#ta-w9').checked,
          payout_split_pct: splitPct,
        });
        editingAccountId = null;
        teamStopsDraft = null;
        const unmapped = [homeAddress && !homePt ? 'home address' : '', ...stops.filter((x) => x.address && x.lat == null).map((x) => x.label || x.address)].filter(Boolean);
        if (unmapped.length) toast(`Saved ${name}, but could not map: ${unmapped.join(', ')}. Check the address and save again.`, true);
        toast(`Saved team account: ${name}.`);
        renderTeamBar();
        team();
      } catch (e) {
        const sb = ev.target.querySelector('button[type=submit]');
        if (sb) { sb.disabled = false; sb.textContent = editing ? 'Save Changes' : 'Add Team Member'; }
        err.textContent = e.message || 'Could not save team account.';
      }
    };
  }

  // ==================== 10. EXPENSES & MILEAGE TAB ====================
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
      <div class="table-wrap"><table class="rates"><thead><tr><th>Month</th><th>Logged expenses</th></tr></thead><tbody>
        ${MONTH_LABELS.map((label, i) => `<tr><td>${label}</td><td>${moneyFmt(rollup.monthly[i + 1] || 0)}</td></tr>`).join('')}
      </tbody></table></div>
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
        <p class="meta">${esc(home)} → ${esc(t.address)} → ${esc(home)}</p>${saJobSlot(t.job)}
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
    panel.querySelector('#exp-year').onchange = () => { expenseYear = Number(panel.querySelector('#exp-year').value); expenses(); };
    panel.querySelector('#exp-filter').onchange = () => { expenseFilter = panel.querySelector('#exp-filter').value; expenses(); };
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
        toast('Logged business expense.');
        expenses();
      } catch (e) {
        err.textContent = e.message;
      }
    };
    panel.querySelectorAll('[data-del-exp]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('Delete this expense?')) return;
        await api.deleteExpense(b.dataset.delExp);
        toast('Deleted expense.');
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
        toast('Saved odometer mileage.');
        expenses();
      };
    });
  }

  // ==================== 11. FIELD REFERENCE TAB ====================
  function fieldReference() {
    panel.innerHTML = fieldReferenceHtml(fieldState);
    bindFieldReference(panel, fieldState, (next) => {
      fieldState = next;
      saveFieldState(typeof localStorage === 'undefined' ? null : localStorage, fieldState);
      fieldReference();
    });
  }

  // ==================== 12. SETTINGS TAB ====================
  function settings() {
    const s = db().settings;
    const lat = homeGeo?.lat ?? s.home_lat;
    const lng = homeGeo?.lng ?? s.home_lng;
    panel.innerHTML = `<div class="sec-head"><div><h2>Settings</h2><p class="sec-sub">Core pricing ($75 min), fuel (8 MPG default), home base pin, and per-sq-ft rates.</p></div></div>
      <div class="f"><label for="bn">Business name</label><input id="bn" value="${esc(s.business_name || 'Water Works Wash and Cleaning Service')}"></div>
      <div class="f"><label for="hb">Home Base Address</label><input id="hb" value="${esc(s.home_base_address || '')}" placeholder="Enter your current street address, city, state, ZIP"></div>
      <div class="actions">
        <button class="btn sm" id="geo-home" type="button">Geocode Address</button>
        <button class="btn ghost sm" id="clear-home" type="button">Clear Home Base</button>
      </div>
      <p class="hint" id="home-geo">Home Base coordinates: ${lat != null && lng != null ? `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}` : 'Not set (using Gulfport, MS fallback)'}. Mileage and the 35-mile service radius are measured from this pin. Saving a new address automatically geocodes it via OpenStreetMap / Nominatim.</p>
      <p class="err" id="home-geo-err" role="alert"></p>
      <div class="surf-grid-admin">
        <div class="f"><label for="fp">Fuel $/gal</label><input id="fp" type="number" step="0.01" value="${esc(String(s.fuel_price_per_gal))}"></div>
        <div class="f"><label for="mpg">Truck MPG</label><input id="mpg" type="number" step="0.1" value="${esc(String(s.truck_mpg))}"></div>
        <div class="f"><label for="mn">Minimum charge ($)</label><input id="mn" type="number" value="${esc(String(s.minimum_charge))}"></div>
        <div class="f"><label for="due">Due-for-repeat months</label><input id="due" type="number" value="${esc(String(s.due_repeat_months))}"></div>
      </div>
      <h3>Rate table ($/sq ft)</h3>
      <div class="table-wrap"><table class="rates rate-settings"><thead><tr><th>Surface</th><th>Service</th><th>Grime</th><th>Rate ($/sq ft)</th><th>Enabled</th></tr></thead><tbody>
      ${db().rates.map((r, i) => `<tr>
        <td data-label="Surface">${esc(SURFACE_LABEL[r.surface_type])}</td>
        <td data-label="Service">${esc(SERVICE_LABEL[r.service_type])}</td>
        <td data-label="Grime">${esc(GRIME_LABEL[r.grime_level])}</td>
        <td data-label="Rate ($/sq ft)"><input data-rate="${i}" type="number" step="0.01" value="${esc(String(r.rate_per_sqft))}"></td>
        <td data-label="Enabled"><input data-en="${i}" type="checkbox" ${r.enabled !== false ? 'checked' : ''}></td></tr>`).join('')}
      </tbody></table></div>
      <h3>Chemicals (Soft Wash only — Classic Wash is $0)</h3>
      <div class="surf-grid-admin">
      ${db().chemicals.map((c, i) => `<div class="f"><label>${esc(c.name)} cost / ${esc(c.unit)}</label><input data-chem="${i}" type="number" step="0.01" value="${esc(String(c.cost_per_unit))}"></div>`).join('')}
      </div>
      <div class="actions"><button class="btn" id="save-s" type="button">Save settings</button>
      ${api.mode === 'demo' ? '<button class="btn ghost" id="reset-d" type="button">Reset demo data</button>' : ''}</div>
      <p class="hint">SMS stays on tap-to-text until a provider is registered. Webhook hooks live in the pw-sms and pw-portal Edge Functions.</p>`;
    panel.insertAdjacentHTML('beforeend', googleKeySettingsHtml(typeof localStorage === 'undefined' ? null : localStorage));
    bindGoogleKeySettings(panel, typeof localStorage === 'undefined' ? null : localStorage, toast);
    panel.querySelector('#hb').addEventListener('input', () => { homeGeo = null; });
    panel.querySelector('#geo-home').onclick = async () => {
      const err = panel.querySelector('#home-geo-err');
      err.textContent = '';
      const address = panel.querySelector('#hb').value.trim();
      if (address.length < 5) { err.textContent = 'Enter the full Home Base street address.'; return; }
      const btn = panel.querySelector('#geo-home');
      btn.disabled = true;
      try {
        const geo = await api.geocodeAddress(address);
        if (geo?.lat == null || geo?.lng == null) throw new Error('Could not geocode that Home Base address.');
        homeGeo = { lat: Number(geo.lat), lng: Number(geo.lng), address };
        panel.querySelector('#home-geo').textContent = `Pinned: ${homeGeo.lat.toFixed(5)}, ${homeGeo.lng.toFixed(5)} (${geo.geocode_status || 'geocoded'}). Click Save settings to apply to the map, mileage, and 35-mile radius.`;
      } catch (e) {
        err.textContent = e.message;
      } finally {
        btn.disabled = false;
      }
    };
    panel.querySelector('#clear-home').onclick = async () => {
      const err = panel.querySelector('#home-geo-err');
      err.textContent = '';
      homeGeo = null;
      panel.querySelector('#hb').value = '';
      await api.saveSettings({
        home_base_address: 'Gulfport, MS',
        home_lat: 30.3674,
        home_lng: -89.0928,
      });
      try { window.dispatchEvent(new Event('pw-home-base-changed')); } catch { /* ignore */ }
      toast('Cleared custom Home Base address (reverted to Gulfport, MS fallback).');
      settings();
    };
    panel.querySelector('#save-s').onclick = async () => {
      const err = panel.querySelector('#home-geo-err');
      err.textContent = '';
      const saveBtn = panel.querySelector('#save-s');
      saveBtn.disabled = true;
      try {
        const rawAddr = panel.querySelector('#hb').value.trim();
        let nextAddr = rawAddr || 'Gulfport, MS';
        let nextLat = db().settings.home_lat;
        let nextLng = db().settings.home_lng;
        if (!rawAddr) {
          nextLat = 30.3674;
          nextLng = -89.0928;
        } else if (homeGeo && homeGeo.address === rawAddr) {
          nextLat = homeGeo.lat;
          nextLng = homeGeo.lng;
        } else if (rawAddr !== (db().settings.home_base_address || '').trim()) {
          // Auto-geocode whenever the Home Base address text changed so coordinates never stay stale.
          const geo = await api.geocodeAddress(rawAddr);
          if (geo?.lat == null || geo?.lng == null) {
            err.textContent = 'Could not geocode that Home Base address. Check the street, city, and state and try again.';
            return;
          }
          nextLat = Number(geo.lat);
          nextLng = Number(geo.lng);
        }
        await api.saveSettings({
          business_name: panel.querySelector('#bn').value,
          home_base_address: nextAddr,
          home_lat: nextLat,
          home_lng: nextLng,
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
        try { window.dispatchEvent(new Event('pw-home-base-changed')); } catch { /* ignore */ }
        toast('Saved settings, Home Base pin, rates, and chemical costs.');
        settings();
      } catch (e) {
        err.textContent = e.message || 'Could not save settings.';
      } finally {
        saveBtn.disabled = false;
      }
    };
    panel.querySelector('#reset-d')?.addEventListener('click', () => { api.reset(); toast('Reset demo data.'); settings(); });
  }

  // Upgraded Quick Quote + satellite polygon measurer lives in ./satellite-measure.js (COD-362) to keep this file's diff small.
  mountQuickQuote(root, {
    api, db, accounts, currentAdmin, toast, lookupProperty, propertyIntelHtml, MIN_LOOKUP_CHARS, show,
  });
  show('overview');
}
