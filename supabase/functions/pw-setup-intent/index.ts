// Creates a Stripe Customer + SetupIntent so /wash/ can save a card on file with Elements.
// Never receives or stores PAN/CVV. Returns client_secret + publishable-safe card metadata after confirmation is client-side.
import { cors, json, env, sb } from "../_shared/pw-cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const body = await req.json();
    const secret = env("PW_STRIPE_SECRET_KEY") || env("STRIPE_SECRET_KEY");
    if (!secret) {
      return json({
        demo: true,
        client_secret: "demo_setup",
        stripe_customer_id: null,
        stripe_publishable_key: env("PW_STRIPE_PUBLISHABLE_KEY"),
      });
    }
    const customer = await stripe(secret, "customers", {
      name: String(body.name || "").slice(0, 80),
      email: String(body.email || "").slice(0, 120),
      phone: String(body.phone || "").slice(0, 20),
    });
    const intent = await stripe(secret, "setup_intents", {
      customer: customer.id,
      usage: "off_session",
      "automatic_payment_methods[enabled]": "true",
      "metadata[source]": "pw-portal",
    });
    return json({
      client_secret: intent.client_secret,
      stripe_customer_id: customer.id,
      setup_intent_id: intent.id,
      stripe_publishable_key: env("PW_STRIPE_PUBLISHABLE_KEY"),
    });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});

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

void sb;
