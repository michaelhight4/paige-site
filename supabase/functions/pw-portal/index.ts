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
    if (action === "submit_request") return json(await submit(body));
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

async function submit(body: Record<string, unknown>) {
  if (body.company) return { ok: true };
  const name = String(body.name || "").trim().slice(0, 80);
  const address = String(body.address || "").trim().slice(0, 160);
  const phone = String(body.phone || "").trim().slice(0, 20);
  if (!name || !address || !phone) return { ok: false, error: "missing fields" };
  const tosName = String(body.tos_signature_name || "").trim().slice(0, 80);
  if (!body.tos_accepted || tosName.length < 3) return { ok: false, error: "tos_required" };
  const request_type = body.request_type === "repeat_booking" ? "repeat_booking" : "on_site_quote";
  const row = {
    request_type,
    service_id: body.service_id || null,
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
  };
  const inserted = await sb("pw_jobs", { method: "POST", body: JSON.stringify(row) });
  const job = inserted?.[0];
  await notifyOwner(job || row);
  return { ok: true, job_id: job?.id, status: "pending_review", deposit_status: row.deposit_status };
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
