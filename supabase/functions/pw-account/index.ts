// Water Works returning-customer account: Google sign-in (Supabase Auth) history + receipts.
// Requires the signed-in user's Supabase access token: Authorization: Bearer <user_jwt>.
// Matches bookings by the user's VERIFIED email (case-insensitive) against pw_jobs.req_email
// and pw_clients.email (via pw_jobs.client_id). Never returns other customers' data.
import { cors, json, env, sb } from "../_shared/pw-cors.ts";

const BUSINESS = {
  name: "Water Works Wash and Cleaning Service",
  phone_label: "Call or Text: 228-383-7645",
  phone: "228-383-7645",
  email: "Waterworksgulfcoast@gmail.com",
  slogan: "Because your home is the center of your universe.",
  service_area: "Mississippi Gulf Coast",
};

const STATUS_LABEL: Record<string, string> = {
  pending_review: "Pending Review",
  scheduled: "Scheduled",
  paid: "Paid",
  customer_contact: "Customer Contact",
  services_declined: "Services Declined",
  payment_not_collected: "Payment Not Collected",
  cancelled: "Cancelled",
};

const hits = new Map<string, { n: number; t: number }>();
function allow(k: string) {
  const now = Date.now();
  const row = hits.get(k) || { n: 0, t: now };
  if (now - row.t > 10 * 60_000) { row.n = 0; row.t = now; }
  row.n++; hits.set(k, row);
  return row.n <= 120;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!allow(ip)) return json({ ok: false, error: "rate_limited" }, 429);

    const user = await getUser(req);
    if (!user) return json({ ok: false, error: "sign_in_required" }, 401);
    if (user.is_anonymous) return json({ ok: false, error: "sign_in_required" }, 401);
    const email = String(user.email || "").trim().toLowerCase();
    if (!email) return json({ ok: false, error: "no_email_on_account" }, 403);
    if (!user.email_confirmed_at) return json({ ok: false, error: "email_not_verified" }, 403);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "history");

    if (action === "me") {
      const jobs = await myJobs(email);
      return json({
        ok: true,
        account: { email, name: user.user_metadata?.full_name || user.user_metadata?.name || null, provider: user.app_metadata?.provider || null },
        service_ids: [...new Set(jobs.map((j: any) => j._service_id).filter(Boolean))],
        job_count: jobs.length,
        profile: await buildProfile(email, jobs, user),
        ...(await adminInfo(user)),
        business: BUSINESS,
      });
    }
    if (action === "history") {
      const jobs = await myJobs(email);
      const out = [];
      for (const j of jobs) out.push(await summarize(j));
      return json({
        ok: true,
        account: { email, name: user.user_metadata?.full_name || user.user_metadata?.name || null },
        service_ids: [...new Set(jobs.map((j: any) => j._service_id).filter(Boolean))],
        jobs: out,
        profile: await buildProfile(email, jobs, user),
        ...(await adminInfo(user)),
        business: BUSINESS,
      });
    }
    if (action === "update_upcoming_job") {
      return json(await updateUpcomingJob(email, body));
    }
    if (action === "create_balance_payment_intent") {
      return json(await createBalancePaymentIntent(email, body));
    }
    if (action === "confirm_balance_payment") {
      return json(await confirmBalancePayment(email, body));
    }
    if (action === "receipt" || action === "request_receipt") {
      const jobId = String(body.job_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(jobId)) return json({ ok: false, error: "bad_job_id" }, 400);
      const jobs = await myJobs(email);
      let job = jobs.find((j: any) => j.id === jobId);
      if (!job) return json({ ok: false, error: "not_found" }, 404);

      if (action === "request_receipt" && !job.receipt_requested) {
        const patched = await sb(`pw_jobs?id=eq.${jobId}`, { method: "PATCH", body: JSON.stringify({ receipt_requested: true, updated_at: new Date().toISOString() }) });
        job = { ...job, ...(patched?.[0] || {}) };
      }
      if (!receiptAvailable(job)) {
        return json({ ok: false, error: "receipt_not_available", message: "A receipt is available once payment is recorded, or after you request one." }, 409);
      }
      if (!job.receipt_number) {
        // Trigger assigns on update; touch the row to backfill older paid jobs.
        const patched = await sb(`pw_jobs?id=eq.${jobId}`, { method: "PATCH", body: JSON.stringify({ updated_at: new Date().toISOString() }) });
        job = { ...job, ...(patched?.[0] || {}) };
      }
      return json({ ok: true, receipt: await buildReceipt(job) });
    }
    return json({ ok: false, error: "unknown_action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "server_error" }, 500);
  }
});

async function getUser(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (!token || token.split(".").length !== 3) return null;
  const apikey = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY") || env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, { headers: { apikey, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  return await r.json().catch(() => null);
}

function pgQuote(v: string) {
  return '"' + v.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
}

async function myJobs(email: string) {
  const q = email.replace(/[\\%_*(),]/g, (m) => "\\" + m);
  const clients = await sb(`pw_clients?email=ilike.${q}&select=id,service_id,name,email,phone,address`);
  const clientIds: string[] = (clients || []).map((c: any) => c.id);
  const clientById = new Map<string, any>((clients || []).map((c: any) => [c.id, c]));
  const orParts = [`req_email.ilike.${q}`];
  if (clientIds.length) orParts.push(`client_id.in.(${clientIds.join(",")})`);
  const jobs = await sb(`pw_jobs?or=(${encodeURIComponent(orParts.join(","))})&select=*&order=created_at.desc&limit=500`);
  // Guard against ilike wildcard characters in an email matching other addresses.
  return (jobs || []).filter((j: any) => {
    const c = j.client_id ? clientById.get(j.client_id) : null;
    j._client = c || null;
    j._service_id = j.service_id || c?.service_id || null;
    return String(j.req_email || "").trim().toLowerCase() === email || (c && String(c.email || "").trim().toLowerCase() === email);
  });
}

function paidEnough(j: any) {
  return j.status === "paid" || Number(j.amount_paid_cents || 0) > 0;
}
function receiptAvailable(j: any) {
  return paidEnough(j) || !!j.receipt_requested;
}

function methodInfo(j: any) {
  const m = String(j.payment_method || (j.pay_in_cash ? "cash" : "card"));
  if (m === "cash") return { code: "cash", label: "Cash (In Person)", electronic: false };
  if (m === "check") return { code: "check", label: "Check (In Person)", electronic: false };
  if (m === "other") return { code: "other", label: "In Person", electronic: false };
  const w = j.payment_wallet;
  if (w === "apple_pay") return { code: "apple_pay", label: "Apple Pay", electronic: true };
  if (w === "google_pay") return { code: "google_pay", label: "Google Pay", electronic: true };
  if (w === "link") return { code: "link", label: "Link", electronic: true };
  const brand = j.card_brand ? `${String(j.card_brand).toUpperCase()} ` : "";
  return { code: "card", label: `Card${j.card_last4 ? ` (${brand}ending ${j.card_last4})` : ""}`, electronic: true };
}

function servicesOf(j: any, lines: any[]) {
  if (lines && lines.length) {
    return lines.map((l: any) => ({ surface_type: l.surface_type, service_type: l.service_type, sq_ft: l.sq_ft, grime_level: l.grime_level, amount: Number(l.line_total || 0), source: "final" }));
  }
  const base = j.baseline_quote;
  if (base && Array.isArray(base.lines) && base.lines.length) {
    return base.lines.map((l: any) => ({ surface_type: l.surface_type ?? null, service_type: l.service_type ?? null, sq_ft: l.sq_ft ?? null, grime_level: l.grime_level ?? null, amount: Number(l.line_total || 0), source: "baseline" }));
  }
  const req = Array.isArray(j.req_services) ? j.req_services : [];
  return req.map((s: any) => typeof s === "string"
    ? { surface_type: null, service_type: s, label: s, amount: null, source: "requested" }
    : { surface_type: s.surface_type ?? s.surface ?? null, service_type: s.service_type ?? s.service ?? null, label: s.label ?? s.name ?? null, sq_ft: s.sq_ft ?? null, amount: s.amount ?? s.price ?? null, source: "requested" });
}

async function linesFor(jobId: string) {
  const rows = await sb(`pw_job_line_items?job_id=eq.${jobId}&select=surface_type,service_type,sq_ft,grime_level,line_total,is_baseline,source`);
  const fin = (rows || []).filter((r: any) => !r.is_baseline);
  return fin.length ? fin : (rows || []);
}

function depositApplied(j: any) {
  if (!j.apply_deposit_to_balance) return 0;
  if (j.deposit_status !== "paid") return 0;
  return Number(j.deposit_amount_cents || 0);
}

async function summarize(j: any) {
  const lines = await linesFor(j.id);
  const pm = methodInfo(j);
  return {
    job_id: j.id,
    service_id: j._service_id,
    request_type: j.request_type,
    status: j.status,
    status_label: STATUS_LABEL[j.status] || j.status,
    booked_at: j.created_at,
    preferred_date: j.preferred_date,
    scheduled_date: j.scheduled_date,
    scheduled_time: j.scheduled_time,
    completed_at: j.completed_at,
    address: j.req_address || j._client?.address || null,
    notes: j.req_notes || "",
    req_notes: j.req_notes || "",
    req_sqft: j.req_sqft ?? null,
    req_services: Array.isArray(j.req_services) ? j.req_services : [],
    services: servicesOf(j, lines),
    quoted_total: Number(j.quoted_total || 0),
    adjusted_total: j.adjusted_total == null ? null : Number(j.adjusted_total),
    total: Number(j.adjusted_total ?? j.quoted_total ?? 0),
    amount_paid_cents: Number(j.amount_paid_cents || 0),
    balance_due_cents: j.balance_due_cents == null ? null : Number(j.balance_due_cents),
    deposit_amount_cents: Number(j.deposit_amount_cents || 0),
    deposit_status: j.deposit_status,
    deposit_applied_cents: depositApplied(j),
    payment_method: pm.code,
    payment_method_label: pm.label,
    paid_at: j.paid_at,
    receipt_number: j.receipt_number,
    receipt_requested: !!j.receipt_requested,
    receipt_available: receiptAvailable(j),
  };
}

async function stripePaymentInfo(j: any) {
  const secret = env("PW_STRIPE_SECRET_KEY") || env("STRIPE_SECRET_KEY");
  const out: any = { stripe_receipt_url: null, wallet: null, card_brand: j.card_brand || null, card_last4: j.card_last4 || null, payments: [] };
  if (!secret) return out;
  const pis = new Set<string>();
  if (j.stripe_payment_intent_id && String(j.stripe_payment_intent_id).startsWith("pi_")) pis.add(j.stripe_payment_intent_id);
  try {
    const log = await sb(`pw_charge_log?job_id=eq.${j.id}&select=kind,amount_cents,stripe_payment_intent_id,status,created_at&order=created_at.asc`);
    for (const r of log || []) if (r.stripe_payment_intent_id && String(r.stripe_payment_intent_id).startsWith("pi_") && r.status === "succeeded") pis.add(r.stripe_payment_intent_id);
  } catch { /* ignore */ }
  for (const pi of pis) {
    try {
      const r = await fetch(`https://api.stripe.com/v1/payment_intents/${pi}?expand[]=latest_charge`, { headers: { Authorization: `Bearer ${secret}` } });
      if (!r.ok) continue;
      const p = await r.json();
      const ch = p.latest_charge && typeof p.latest_charge === "object" ? p.latest_charge : null;
      const wallet = ch?.payment_method_details?.card?.wallet?.type || null;
      if (wallet && !out.wallet) out.wallet = wallet;
      if (ch?.payment_method_details?.card?.brand) out.card_brand = ch.payment_method_details.card.brand;
      if (ch?.payment_method_details?.card?.last4) out.card_last4 = ch.payment_method_details.card.last4;
      if (ch?.receipt_url && !out.stripe_receipt_url) out.stripe_receipt_url = ch.receipt_url;
      out.payments.push({ payment_intent: pi, amount_cents: p.amount_received ?? p.amount, status: p.status, refunded: !!ch?.refunded, receipt_url: ch?.receipt_url || null, created: p.created ? new Date(p.created * 1000).toISOString() : null });
    } catch { /* ignore */ }
  }
  return out;
}

async function buildReceipt(j: any) {
  const lines = await linesFor(j.id);
  const services = servicesOf(j, lines);
  const stripe = await stripePaymentInfo(j);
  const jj = { ...j };
  if (!jj.payment_wallet && stripe.wallet && ["apple_pay", "google_pay", "link"].includes(stripe.wallet)) jj.payment_wallet = stripe.wallet;
  if (stripe.card_brand) jj.card_brand = stripe.card_brand;
  if (stripe.card_last4) jj.card_last4 = stripe.card_last4;
  const pm = methodInfo(jj);
  const total = Number(j.adjusted_total ?? j.quoted_total ?? 0);
  const paid = Number(j.amount_paid_cents || 0);
  const refunded = j.deposit_status === "refunded" || stripe.payments.some((p: any) => p.refunded);
  let payment_status = "unpaid";
  if (refunded && paid === 0) payment_status = "refunded";
  else if (j.status === "paid" || (total > 0 && paid >= Math.round(total * 100))) payment_status = "paid";
  else if (paid > 0) payment_status = "partially_paid";
  const discount = j.baseline_quote && typeof j.baseline_quote === "object" ? (j.baseline_quote.discount ?? j.baseline_quote.bundle_discount ?? null) : null;
  return {
    receipt_number: j.receipt_number,
    receipt_date: j.paid_at || j.completed_at || j.receipt_requested_at || j.updated_at,
    issued_at: new Date().toISOString(),
    business: BUSINESS,
    customer: {
      name: j.req_name || j._client?.name || null,
      address: j.req_address || j._client?.address || null,
      service_id: j._service_id,
    },
    job: {
      job_id: j.id,
      status: j.status,
      status_label: STATUS_LABEL[j.status] || j.status,
      service_date: j.scheduled_date || j.preferred_date,
      service_time: j.scheduled_time,
      completed_at: j.completed_at,
      booked_at: j.created_at,
    },
    items: services,
    totals: {
      quoted_total: Number(j.quoted_total || 0),
      adjusted_total: j.adjusted_total == null ? null : Number(j.adjusted_total),
      total,
      bundle_discount: discount,
      adjustment_note: j.adjustment_note || null,
      deposit_amount_cents: Number(j.deposit_amount_cents || 0),
      deposit_status: j.deposit_status,
      deposit_applied_cents: depositApplied(j),
      amount_paid_cents: paid,
      balance_due_cents: Math.max(0, Math.round(total * 100) - paid),
    },
    payment: {
      method: pm.code,
      method_label: pm.label,
      electronic: pm.electronic,
      card_brand: jj.card_brand || null,
      card_last4: jj.card_last4 || null,
      status: payment_status,
      paid_at: j.paid_at,
      stripe_receipt_url: pm.electronic ? stripe.stripe_receipt_url : null,
      stripe_payments: pm.electronic ? stripe.payments : [],
    },
    receipt_requested: !!j.receipt_requested,
    footer: "Thank you for choosing Water Works Wash and Cleaning Service. Because your home is the center of your universe.",
  };
}

// Admin recognition: the signed-in user is an admin when their auth user id is in public.admins
// (owner allow-listed emails are added there by the pw_admin_email_allowlist trigger on sign-in).
async function adminInfo(user: any) {
  let role: string | null = null;
  try {
    const rows = await sb("admins?user_id=eq." + encodeURIComponent(String(user.id)) + "&select=role");
    role = rows?.[0]?.role || null;
  } catch { role = null; }
  if (!role) {
    try {
      const email = String(user.email || "").trim().toLowerCase();
      const rows = await sb("pw_admin_email_allowlist?select=email,role");
      const hit = (rows || []).find((r: any) => String(r.email).toLowerCase() === email);
      if (hit && user.email_confirmed_at && !user.is_anonymous) {
        await sb("admins?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" }, body: JSON.stringify({ user_id: user.id, role: hit.role }) }).catch(() => null);
        role = hit.role;
      }
    } catch { /* allowlist optional */ }
  }
  return { is_admin: !!role, admin_role: role, admin_redirect: role ? "/wash/admin/" : null };
}

function hoursUntil(job: any, now = new Date()) {
  const when = job.scheduled_date || job.preferred_date;
  if (!when) return null;
  const time = String(job.scheduled_time || "08:00").slice(0, 5);
  const appt = new Date(`${when}T${time}:00`);
  if (Number.isNaN(appt.getTime())) return null;
  return (appt.getTime() - now.getTime()) / 36e5;
}

async function buildProfile(email: string, jobs: any[], user: any) {
  const client = jobs.find((j) => j._client)?._client || null;
  const latest = jobs[0] || null;
  const completed = jobs.some((j) => j.status === "paid" || Number(j.amount_paid_cents || 0) > 0);
  let surfaces: any[] = [];
  if (client?.id) {
    try {
      surfaces = await sb(`pw_client_surfaces?client_id=eq.${client.id}&select=surface_type,sq_ft,locked_pressure_wash_price,locked_soft_wash_price`);
    } catch { surfaces = []; }
  }
  const sqft = surfaces.map((s) => Number(s.sq_ft || 0)).find((n) => n > 0)
    || Number(latest?.req_sqft || 0)
    || null;
  const tos = jobs.map((j) => j.tos_signature_name).find((n) => String(n || "").trim().length >= 3) || client?.name || latest?.req_name || null;
  return {
    name: client?.name || latest?.req_name || user.user_metadata?.full_name || user.user_metadata?.name || null,
    phone: client?.phone || latest?.req_phone || null,
    address: client?.address || latest?.req_address || null,
    email,
    sqft,
    service_id: client?.service_id || latest?._service_id || null,
    has_completed_service: completed,
    tos_signed_name: tos,
    tos_signature_name: tos,
    surfaces,
  };
}

async function updateUpcomingJob(email: string, body: Record<string, unknown>) {
  const jobId = String(body.job_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return { ok: false, error: "bad_job_id" };
  const jobs = await myJobs(email);
  const job = jobs.find((j: any) => j.id === jobId);
  if (!job) return { ok: false, error: "not_found" };
  if (["paid", "cancelled", "services_declined"].includes(String(job.status))) {
    return { ok: false, error: "not_editable", message: "That visit can no longer be edited online." };
  }
  const hours = hoursUntil(job);
  if (hours != null && hours < 72) {
    return { ok: false, error: "edit_locked", message: "Within 3 days of your visit — call or text 228-383-7645 for changes" };
  }
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (Array.isArray(body.req_services)) patch.req_services = body.req_services;
  if (body.req_notes != null) patch.req_notes = String(body.req_notes).slice(0, 800);
  if (body.preferred_date) patch.preferred_date = String(body.preferred_date).slice(0, 10);
  if (body.req_sqft != null && body.req_sqft !== "") {
    const services = Array.isArray(patch.req_services) ? patch.req_services as any[] : (Array.isArray(job.req_services) ? job.req_services : []);
    patch.req_services = services.map((s: any) => ({ ...s, sq_ft: Number(body.req_sqft) || s.sq_ft }));
  }
  const saved = await sb(`pw_jobs?id=eq.${jobId}`, { method: "PATCH", body: JSON.stringify(patch) });
  return { ok: true, job_id: jobId, job: saved?.[0] || null };
}

function balanceDueCents(job: any) {
  const total = Number(job.adjusted_total ?? job.quoted_total ?? 0);
  const paid = Number(job.amount_paid_cents || 0);
  const stored = job.balance_due_cents == null ? null : Number(job.balance_due_cents);
  if (stored != null && stored > 0) return Math.round(stored);
  return Math.max(0, Math.round(total * 100) - paid);
}

async function stripeForm(secret: string, path: string, params?: Record<string, string>, method = "POST") {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: method === "GET" ? undefined : new URLSearchParams(params || {}),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || "stripe error");
  return j;
}

async function createBalancePaymentIntent(email: string, body: Record<string, unknown>) {
  const jobId = String(body.job_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return { ok: false, error: "bad_job_id" };
  const jobs = await myJobs(email);
  const job = jobs.find((j: any) => j.id === jobId);
  if (!job) return { ok: false, error: "not_found" };
  const amount = balanceDueCents(job);
  if (!(amount > 0)) return { ok: false, error: "no_balance_due", message: "This visit has no remaining balance." };
  const secret = env("PW_STRIPE_SECRET_KEY") || env("STRIPE_SECRET_KEY");
  const pk = env("PW_STRIPE_PUBLISHABLE_KEY") || env("STRIPE_PUBLISHABLE_KEY");
  if (!secret) {
    return { ok: true, demo: true, amount_cents: amount, client_secret: "demo_balance", payment_intent_id: `pi_demo_${jobId.slice(0, 8)}`, stripe_publishable_key: pk };
  }
  const pi = await stripeForm(secret, "payment_intents", {
    amount: String(amount),
    currency: "usd",
    "automatic_payment_methods[enabled]": "true",
    description: "Water Works remaining service balance",
    "metadata[job_id]": job.id,
    "metadata[kind]": "balance_ahead",
    ...(job.stripe_customer_id ? { customer: job.stripe_customer_id } : {}),
  });
  await sb(`pw_jobs?id=eq.${job.id}`, { method: "PATCH", body: JSON.stringify({ stripe_payment_intent_id: pi.id, updated_at: new Date().toISOString() }) });
  return { ok: true, amount_cents: amount, client_secret: pi.client_secret, payment_intent_id: pi.id, stripe_publishable_key: pk };
}

async function confirmBalancePayment(email: string, body: Record<string, unknown>) {
  const jobId = String(body.job_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return { ok: false, error: "bad_job_id" };
  const jobs = await myJobs(email);
  const job = jobs.find((j: any) => j.id === jobId);
  if (!job) return { ok: false, error: "not_found" };
  const amount = balanceDueCents(job);
  const secret = env("PW_STRIPE_SECRET_KEY") || env("STRIPE_SECRET_KEY");
  const piId = String(body.payment_intent_id || job.stripe_payment_intent_id || "");
  if (secret && piId.startsWith("pi_") && !piId.startsWith("pi_demo_")) {
    const pi = await stripeForm(secret, `payment_intents/${piId}`, undefined, "GET");
    if (pi.status !== "succeeded") return { ok: false, error: "payment_incomplete", message: "The balance payment is not complete yet." };
    if (pi.metadata?.job_id && pi.metadata.job_id !== job.id) return { ok: false, error: "payment_mismatch" };
  }
  const paid = Number(job.amount_paid_cents || 0) + Math.max(amount, 0);
  const total = Math.round(Number(job.adjusted_total ?? job.quoted_total ?? 0) * 100);
  const patch: Record<string, unknown> = {
    amount_paid_cents: paid,
    balance_due_cents: Math.max(0, total - paid),
    updated_at: new Date().toISOString(),
  };
  if (total > 0 && paid >= total) patch.status = "paid";
  if (piId) patch.stripe_payment_intent_id = piId;
  await sb(`pw_jobs?id=eq.${job.id}`, { method: "PATCH", body: JSON.stringify(patch) });
  return { ok: true, job_id: job.id, amount_paid_cents: paid, balance_due_cents: patch.balance_due_cents };
}
