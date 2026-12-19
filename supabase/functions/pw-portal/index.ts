// Public intake + Service ID lookup. Rate-limited. Never returns phone, email, notes, cost, or margin.
import { cors, json, env, sb } from "../_shared/pw-cors.ts";

const hits = new Map<string, { n: number; t: number }>();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!allow(ip)) return json({ error: "rate limited" }, 429);
    const body = await req.json();
    const action = String(body.action || "");
    if (action === "public_config") {
      return json({ ok: true, stripe_publishable_key: env("PW_STRIPE_PUBLISHABLE_KEY"), minimum_charge: 75 });
    }
    if (action === "lookup_service_id") return json(await lookup(body));
    if (action === "lookup_returning") return json(await lookupReturning(body));
    if (action === "check_returning") return json(await checkReturning(body, req));
    if (action === "submit_request") return json(await submit(body, req));
    return json({ error: "unknown_action" }, 400);
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});

function allow(ip: string) {
  const now = Date.now();
  const row = hits.get(ip) || { n: 0, t: now };
  if (now - row.t > 10 * 60_000) { row.n = 0; row.t = now; }
  row.n++; hits.set(ip, row);
  return row.n <= 30;
}

function last4(phone: string) {
  return String(phone || "").replace(/\D/g, "").slice(-4);
}

async function lookup(body: Record<string, unknown>) {
  const sid = String(body.service_id || "").trim().toUpperCase();
  const phone4 = last4(String(body.phone || ""));
  if (!/^PW-[A-Z0-9]{4,}$/.test(sid) || phone4.length < 4) return { ok: false, error: "not_found" };
  const rows = await sb(`pw_clients?service_id=eq.${encodeURIComponent(sid)}&select=id,service_id,name,phone,address`);
  const c = rows?.[0];
  if (!c || last4(c.phone) !== phone4) return { ok: false, error: "not_found" };
  const surfaces = await sb(`pw_client_surfaces?client_id=eq.${c.id}&select=surface_type,sq_ft,locked_pressure_wash_price,locked_soft_wash_price`);
  const parts = String(c.name || "").trim().split(/\s+/);
  return {
    ok: true,
    client: {
      first_initial: (parts[0] || "?").slice(0, 1),
      last_name: parts.slice(-1)[0] || "",
      address: c.address,
      service_id: c.service_id,
      surfaces,
    },
  };
}

// Optional property intel from /wash/book.html (pw-property-lookup result). Public input: keep only known
// fields, cap sizes, and drop anything that is not a plain JSON object. Invalid input is ignored, never an error.
const INTEL_NUM = ["lat", "lng", "projected_home_sqft", "projected_roof_sqft", "projected_roof_pitch_deg", "footprint_sqft", "stories_used"];
const INTEL_STR = ["address", "matched_address", "geocode_source", "projected_roof_pitch_ratio", "footprint_source", "footprint_match", "stories_source", "roof_sqft_basis", "confidence", "satellite_url", "lookup_at"];
const INTEL_OBJ = ["footprint_cross_check", "parcel", "solar", "errors"];
function cleanPropertyIntel(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  let raw = "";
  try { raw = JSON.stringify(v); } catch { return null; }
  if (!raw || raw.length > 20000) return null;
  const src = v as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of INTEL_NUM) {
    const n = src[k];
    if (typeof n === "number" && Number.isFinite(n)) out[k] = n;
    else if (n === null) out[k] = null;
  }
  for (const k of INTEL_STR) {
    const t = src[k];
    if (typeof t === "string") out[k] = t.slice(0, 300);
    else if (t === null) out[k] = null;
  }
  for (const k of INTEL_OBJ) {
    const o = src[k];
    if (o && typeof o === "object" && JSON.stringify(o).length <= 6000) out[k] = o;
    else if (o === null) out[k] = null;
  }
  if (Array.isArray(src.sources)) out.sources = src.sources.filter((x) => typeof x === "string").slice(0, 12).map((x) => String(x).slice(0, 160));
  if (Array.isArray(src.notes)) out.notes = src.notes.filter((x) => typeof x === "string").slice(0, 12).map((x) => String(x).slice(0, 300));
  if (typeof src.needs_solar_key === "boolean") out.needs_solar_key = src.needs_solar_key;
  if (typeof src.ok === "boolean") out.ok = src.ok;
  if (!Object.keys(out).length) return null;
  out.saved_at = new Date().toISOString();
  return out;
}

async function submit(body: Record<string, unknown>, req: Request) {
  if (body.company) return { ok: true };
  const name = String(body.name || "").trim().slice(0, 80);
  const address = String(body.address || "").trim().slice(0, 160);
  const phone = String(body.phone || "").trim().slice(0, 20);
  if (!name || !address || !phone) return { ok: false, error: "missing fields" };
  const tosName = String(body.tos_signature_name || body.tos_signed_name || "").trim().slice(0, 80);
  if (!body.tos_accepted || tosName.length < 3) return { ok: false, error: "tos_required" };
  let request_type = body.request_type === "repeat_booking" ? "repeat_booking" : "on_site_quote";
  // Returning customers are recognized by phone, service address, Service ID, or verified sign-in email.
  const ret = await findReturning({ phone, address, service_id: body.service_id, email: await signedInEmail(req) });
  if (ret.returning) request_type = "repeat_booking";
  const row = {
    client_id: ret.client_id || null,
    request_type,
    service_id: body.service_id || ret.service_id || null,
    req_name: name,
    req_phone: phone,
    req_email: String(body.email || "").slice(0, 120),
    req_address: address,
    req_services: Array.isArray(body.services) ? body.services : [],
    req_notes: String(body.notes || "").slice(0, 1200),
    preferred_date: body.preferred_date || null,
    status: "pending_review",
    quoted_total: Number(body.quoted_total) || 0,
    pay_in_cash: !!body.pay_in_cash,
    payment_method: body.pay_in_cash ? "cash" : "card",
    deposit_amount_cents: request_type === "repeat_booking" ? 0 : 2500,
    deposit_status: request_type === "repeat_booking" ? "not_required" : (Number(body.deposit_paid_cents) === 2500 ? "paid" : (body.stripe_payment_method_id ? "card_on_file" : "pending")),
    amount_paid_cents: request_type === "repeat_booking" ? 0 : (Number(body.deposit_paid_cents) === 2500 ? 2500 : 0),
    stripe_payment_intent_id: body.payment_intent_id || body.stripe_payment_intent_id || null,
    apply_deposit_to_balance: true,
    stripe_customer_id: body.stripe_customer_id || null,
    stripe_payment_method_id: body.stripe_payment_method_id || null,
    card_brand: body.card_brand || null,
    card_last4: body.card_last4 || null,
    card_exp_month: body.card_exp_month || null,
    card_exp_year: body.card_exp_year || null,
    card_on_file: !!body.stripe_payment_method_id,
    sms_opt_in: !!body.sms_opt_in,
    tos_accepted_at: new Date().toISOString(),
    tos_version: String(body.tos_version || "2026-12-18-v1").slice(0, 40),
    tos_signature_name: tosName,
    inspection_notes: "",
    preexisting_damage_flags: [],
    property_intel: cleanPropertyIntel(body.property_intel),
  };
  const inserted = await sb("pw_jobs", { method: "POST", body: JSON.stringify(row) });
  const job = inserted?.[0];
  // Keep the linked returning client's latest property intel in sync (never blocks the booking).
  if (row.property_intel && ret.client_id) {
    await sb("pw_clients?id=eq." + encodeURIComponent(ret.client_id), { method: "PATCH", body: JSON.stringify({ property_intel: row.property_intel }) }).catch(() => null);
  }
  await notifyOwner(job || row);
  return { ok: true, job_id: job?.id, status: "pending_review", deposit_status: row.deposit_status, request_type, returning_customer: ret.returning, matched_by: ret.matched_by };
}

async function notifyOwner(job: Record<string, unknown>) {
  const to = env("PW_OWNER_EMAIL") || "Waterworksgulfcoast@gmail.com";
  const key = env("RESEND_API_KEY") || env("PW_RESEND_API_KEY");
  const text = `New Water Works Wash and Cleaning Service booking: ${job.req_name} · ${job.req_address} · ${job.req_phone} · deposit ${job.deposit_status} · cash ${job.pay_in_cash}${job.req_notes ? ` · ${job.req_notes}` : ""}`;
  if (key) {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: "Water Works Wash and Cleaning Service <noreply@paigegames.net>", to: [to], subject: "New Water Works Wash and Cleaning Service booking", text }),
    }).catch(() => null);
  }
  const hook = env("PW_OWNER_ALERT_WEBHOOK");
  if (hook) await fetch(hook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, job }) }).catch(() => null);
}

// ---------- Returning-customer lookup by phone OR service address (no Service ID needed) ----------
type RetMatch = { returning: boolean; matched_by: string | null; client_id: string | null; service_id: string | null; client: any | null; job: any | null };

function digits(p: unknown) {
  let d = String(p || "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
  return d;
}
function normAddr(a: unknown) {
  return String(a || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}
const ADDR_ABBR: Record<string, string> = { street: "st", drive: "dr", avenue: "ave", road: "rd", boulevard: "blvd", lane: "ln", court: "ct", circle: "cir", place: "pl", parkway: "pkwy", highway: "hwy", terrace: "ter", trail: "trl", north: "n", south: "s", east: "e", west: "w" };
function canonAddr(a: unknown) {
  return normAddr(a).split(" ").map((w) => ADDR_ABBR[w] || w).join(" ");
}
function houseNo(a: string) { const m = a.match(/^\d+/); return m ? m[0] : ""; }

async function signedInEmail(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token || token.split(".").length !== 3) return "";
  const apikey = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY") || env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(env("SUPABASE_URL") + "/auth/v1/user", { headers: { apikey, Authorization: "Bearer " + token } });
  if (!r.ok) return "";
  const u = await r.json().catch(() => null);
  if (!u || u.is_anonymous || !u.email_confirmed_at) return "";
  return String(u.email || "").trim().toLowerCase();
}

async function findReturning(q: { phone?: unknown; address?: unknown; service_id?: unknown; email?: unknown }): Promise<RetMatch> {
  const none: RetMatch = { returning: false, matched_by: null, client_id: null, service_id: null, client: null, job: null };
  const phone = digits(q.phone);
  const addr = canonAddr(q.address);
  const sid = String(q.service_id || "").trim().toUpperCase();
  const email = String(q.email || "").trim().toLowerCase();
  const [clients, jobs] = await Promise.all([
    sb("pw_clients?select=id,service_id,name,phone,email,address,normalized_address&limit=5000"),
    sb("pw_jobs?select=id,client_id,service_id,req_name,req_phone,req_email,req_address,req_services,status,created_at&order=created_at.desc&limit=5000"),
  ]);
  const done = (matched_by: string, c: any | null, j: any | null): RetMatch => ({
    returning: true, matched_by, client_id: c?.id || j?.client_id || null, service_id: c?.service_id || j?.service_id || null, client: c, job: j,
  });
  const clientOf = (j: any) => (j?.client_id ? (clients || []).find((c: any) => c.id === j.client_id) || null : null);

  if (email) {
    const c = (clients || []).find((c: any) => String(c.email || "").trim().toLowerCase() === email);
    if (c) return done("email_signin", c, null);
    const j = (jobs || []).find((j: any) => String(j.req_email || "").trim().toLowerCase() === email);
    if (j) return done("email_signin", clientOf(j), j);
  }
  if (sid && phone.length >= 4) {
    const c = (clients || []).find((c: any) => String(c.service_id || "").toUpperCase() === sid && digits(c.phone).slice(-4) === phone.slice(-4));
    if (c) return done("service_id", c, null);
  }
  if (phone.length === 10) {
    const c = (clients || []).find((c: any) => digits(c.phone) === phone);
    if (c) return done("phone", c, null);
    const j = (jobs || []).find((j: any) => digits(j.req_phone) === phone);
    if (j) return done("phone", clientOf(j), j);
  }
  if (addr.length >= 6 && houseNo(addr)) {
    const same = (a: unknown, n?: unknown) => {
      const x = canonAddr(n || a);
      if (!x || houseNo(x) !== houseNo(addr)) return false;
      return x === addr || x.startsWith(addr + " ") || addr.startsWith(x + " ");
    };
    const cs = (clients || []).filter((c: any) => same(c.address, c.normalized_address));
    const js = (jobs || []).filter((j: any) => same(j.req_address));
    if (cs.length === 1) return done("address", cs[0], js[0] || null);
    if (cs.length === 0 && js.length >= 1 && new Set(js.map((j: any) => canonAddr(j.req_address))).size === 1) return done("address", clientOf(js[0]), js[0]);
    if (cs.length > 1 || js.length > 1) return { ...none, matched_by: "address_ambiguous" };
  }
  return none;
}

async function surfacesFor(clientId: string | null) {
  if (!clientId) return [];
  return await sb("pw_client_surfaces?client_id=eq." + clientId + "&select=surface_type,sq_ft,locked_pressure_wash_price,locked_soft_wash_price");
}

async function lookupReturning(body: Record<string, unknown>) {
  const phone = digits(body.phone);
  const addr = String(body.address || "").trim();
  if (phone.length !== 10 && addr.length < 6) return { ok: false, error: "phone_or_address_required" };
  const ret = await findReturning({ phone: body.phone, address: addr });
  if (!ret.returning) return { ok: true, returning: false, matched_by: ret.matched_by };
  const c = ret.client; const j = ret.job;
  const name = String(c?.name || j?.req_name || "").trim();
  const parts = name.split(/\s+/);
  const surfaces = await surfacesFor(ret.client_id);
  const byAddressOnly = ret.matched_by === "address";
  return {
    ok: true,
    returning: true,
    matched_by: ret.matched_by,
    deposit_waived: true,
    request_type: "repeat_booking",
    prefill: {
      first_name: parts[0] || "",
      last_name: byAddressOnly ? "" : (parts.length > 1 ? parts[parts.length - 1] : ""),
      address: c?.address || j?.req_address || addr,
      service_id: ret.service_id,
      surfaces,
      last_services: Array.isArray(j?.req_services) ? j.req_services : [],
    },
  };
}

async function checkReturning(body: Record<string, unknown>, req: Request) {
  const email = await signedInEmail(req);
  const ret = await findReturning({ phone: body.phone, address: body.address, service_id: body.service_id, email });
  return { ok: true, returning: ret.returning, matched_by: ret.matched_by, deposit_waived: ret.returning, signed_in: !!email };
}
