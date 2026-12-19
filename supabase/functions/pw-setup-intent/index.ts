// First-time bookings charge the $25 First-Visit Deposit with a PaymentIntent.
// Returning Service ID bookings save a payment method with a SetupIntent ($0 due now).
// Never receives or stores PAN/CVV.
import { cors, json, env, sb } from "../_shared/pw-cors.ts";

const DEPOSIT_CENTS = 2500;
const DEPOSIT_DESCRIPTION = "Water Works $25 First-Visit Deposit (counted toward total balance)";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const body = await req.json();
    const secret = env("PW_STRIPE_SECRET_KEY") || env("STRIPE_SECRET_KEY");
    const returning = await isVerifiedReturning(body);
    if (!secret) {
      return json({
        demo: true,
        mode: returning ? "setup" : "payment",
        amount_cents: returning ? 0 : DEPOSIT_CENTS,
        client_secret: returning ? "demo_setup" : "demo_payment",
        stripe_customer_id: null,
        customer_id: null,
        stripe_publishable_key: env("PW_STRIPE_PUBLISHABLE_KEY"),
      });
    }
    const customer = await stripe(secret, "customers", {
      name: String(body.name || "").slice(0, 80),
      email: String(body.email || "").slice(0, 120),
      phone: String(body.phone || "").slice(0, 20),
    });
    if (returning) {
      const intent = await stripe(secret, "setup_intents", {
        customer: customer.id,
        usage: "off_session",
        "automatic_payment_methods[enabled]": "true",
        "metadata[source]": "pw-portal",
        "metadata[mode]": "setup",
      });
      return json({
        mode: "setup",
        amount_cents: 0,
        client_secret: intent.client_secret,
        setup_intent_id: intent.id,
        customer_id: customer.id,
        stripe_customer_id: customer.id,
        stripe_publishable_key: env("PW_STRIPE_PUBLISHABLE_KEY"),
      });
    }
    const intent = await stripe(secret, "payment_intents", {
      amount: String(DEPOSIT_CENTS),
      currency: "usd",
      customer: customer.id,
      "automatic_payment_methods[enabled]": "true",
      setup_future_usage: "off_session",
      description: DEPOSIT_DESCRIPTION,
      "metadata[source]": "pw-portal",
      "metadata[mode]": "payment",
      "metadata[kind]": "first_visit_deposit",
    });
    return json({
      mode: "payment",
      amount_cents: DEPOSIT_CENTS,
      client_secret: intent.client_secret,
      payment_intent_id: intent.id,
      customer_id: customer.id,
      stripe_customer_id: customer.id,
      stripe_publishable_key: env("PW_STRIPE_PUBLISHABLE_KEY"),
    });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});

async function isVerifiedReturning(body: Record<string, unknown>) {
  const sid = String(body.service_id || "").trim().toUpperCase();
  const phone4 = String(body.phone || "").replace(/\D/g, "").slice(-4);
  if (!sid || phone4.length < 4) return false;
  try {
    const rows = await sb(`pw_clients?service_id=eq.${encodeURIComponent(sid)}&select=service_id,phone`);
    const c = rows?.[0];
    return !!(c && String(c.phone || "").replace(/\D/g, "").slice(-4) === phone4);
  } catch {
    return false;
  }
}

async function stripe(secret: string, path: string, params: Record<string, string>) {
  const body = new URLSearchParams(params);
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || "stripe error");
  return j;
}
