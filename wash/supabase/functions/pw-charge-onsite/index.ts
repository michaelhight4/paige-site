// Admin-only off-session charges/refunds against a saved payment method.
// Kinds: deposit | noshow | half | balance | full | refund
import { cors, json, env, sb, requireAdmin } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    await requireAdmin(req);
    const body = await req.json();
    const kind = String(body.kind || "");
    const jobId = encodeURIComponent(String(body.job_id || ""));
    if (!jobId) return json({ error: "job_id required" }, 400);
    const jobs = await sb(`pw_jobs?id=eq.${jobId}`);
    const job = jobs?.[0];
    if (!job) return json({ error: "job not found" }, 404);
    const secret = env("PW_STRIPE_SECRET_KEY") || env("STRIPE_SECRET_KEY");

    if (String(body.action || "") === "refund_payment") {
      const amount = Math.max(0, Math.floor(Number(body.amount_cents) || 0));
      const paid = Math.max(Number(job.amount_paid_cents || 0), job.deposit_status === "paid" ? Number(job.deposit_amount_cents || 0) : 0);
      if (!(amount > 0) || amount > paid) return json({ error: "invalid refund amount" }, 400);
      let refundId = null;
      let status = "recorded";
      if (!body.cash_refund) {
        if (!secret) return json({ error: "Stripe is not configured", demo: true }, 503);
        if (!job.stripe_payment_intent_id) return json({ error: "no payment to refund" }, 400);
        const refund = await stripe(secret, "refunds", {
          payment_intent: job.stripe_payment_intent_id,
          amount: String(amount),
          ...(body.reason ? { "metadata[reason]": String(body.reason).slice(0, 240) } : {}),
        });
        refundId = refund.id;
        status = refund.status;
      }
      const nextPaid = Math.max(0, Number(job.amount_paid_cents || 0) - amount);
      const total = Math.round(Number(job.adjusted_total ?? job.quoted_total ?? 0) * 100);
      await sb(`pw_jobs?id=eq.${encodeURIComponent(job.id)}`, { method: "PATCH", body: JSON.stringify({
        amount_paid_cents: nextPaid,
        balance_due_cents: Math.max(0, total - nextPaid),
        deposit_status: nextPaid === 0 && job.deposit_status === "paid" ? "refunded" : job.deposit_status,
        updated_at: new Date().toISOString(),
      }) });
      await sb("pw_charge_log", { method: "POST", body: JSON.stringify({ job_id: job.id, kind: body.cash_refund ? "cash_refund" : "refund_payment", amount_cents: amount, stripe_payment_intent_id: refundId, status }) });
      return json({ ok: true, refunded_cents: amount, cash_refund: !!body.cash_refund, status });
    }

    if (!secret) return json({ error: "Stripe is not configured", demo: true }, 503);

    if (kind === "refund") {
      if (!job.stripe_payment_intent_id) return json({ error: "no payment to refund" }, 400);
      const refund = await stripe(secret, "refunds", { payment_intent: job.stripe_payment_intent_id });
      const depCents = Number(job.deposit_amount_cents || 0);
      const nextPaid = Math.max(0, Number(job.amount_paid_cents || 0) - depCents);
      const total = Math.round(Number(job.adjusted_total ?? job.quoted_total ?? 0) * 100);
      await sb(`pw_jobs?id=eq.${encodeURIComponent(job.id)}`, { method: "PATCH", body: JSON.stringify({
        deposit_status: "refunded",
        amount_paid_cents: nextPaid,
        balance_due_cents: Math.max(0, total - nextPaid),
        updated_at: new Date().toISOString(),
      }) });
      await sb("pw_charge_log", { method: "POST", body: JSON.stringify({ job_id: job.id, kind, amount_cents: depCents, stripe_payment_intent_id: refund.id, status: refund.status }) });
      return json({ ok: true, refund });
    }

    const amount = Math.max(0, Math.floor(Number(body.amount_cents) || 0));
    if (!(amount > 0)) return json({ error: "amount required" }, 400);
    if (!job.stripe_customer_id || !job.stripe_payment_method_id) return json({ error: "no card on file" }, 400);

    const pi = await stripe(secret, "payment_intents", {
      amount: String(amount),
      currency: "usd",
      customer: job.stripe_customer_id,
      payment_method: job.stripe_payment_method_id,
      off_session: "true",
      confirm: "true",
      "metadata[job_id]": job.id,
      "metadata[kind]": kind,
    });
    const now = new Date().toISOString();
    const paid = (job.amount_paid_cents || 0) + (pi.status === "succeeded" ? amount : 0);
    const total = Math.round(Number(job.adjusted_total ?? job.quoted_total ?? 0) * 100);
    const patch: Record<string, unknown> = {
      amount_paid_cents: paid,
      balance_due_cents: Math.max(0, total - paid),
      stripe_payment_intent_id: pi.id,
      updated_at: now,
    };
    if (kind === "deposit" || kind === "noshow") patch.deposit_status = pi.status === "succeeded" ? "paid" : job.deposit_status;
    if (total > 0 && paid >= total) {
      patch.status = "paid";
      patch.completed_at = job.completed_at || now;
    }
    await sb(`pw_jobs?id=eq.${encodeURIComponent(job.id)}`, { method: "PATCH", body: JSON.stringify(patch) });
    await sb("pw_charge_log", { method: "POST", body: JSON.stringify({ job_id: job.id, kind, amount_cents: amount, stripe_payment_intent_id: pi.id, status: pi.status }) });
    return json({ ok: true, payment_intent: pi.id, status: pi.status, amount_paid_cents: paid });
  } catch (e) {
    const msg = String(e);
    return json({ error: msg }, /admin only/.test(msg) ? 403 : 500);
  }
});

async function stripe(secret: string, path: string, params: Record<string, string>) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || "stripe error");
  return j;
}
