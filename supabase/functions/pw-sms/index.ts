// Admin confirmation SMS. Falls back to a logged tap-to-text payload when no provider is configured.
import { cors, json, env, sb, requireAdmin } from "../_shared/pw-cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    await requireAdmin(req);
    const { job_id, body: text } = await req.json();
    const jobs = await sb(`pw_jobs?id=eq.${job_id}`);
    const job = jobs?.[0];
    if (!job) return json({ error: "job not found" }, 404);
    const sid = env("TWILIO_ACCOUNT_SID");
    const token = env("TWILIO_AUTH_TOKEN");
    const from = env("TWILIO_FROM");
    if (!sid || !token || !from) {
      await sb("pw_sms_log", { method: "POST", body: JSON.stringify({ job_id, to_masked: mask(job.req_phone), body: text, status: "manual_fallback" }) });
      return json({ ok: true, fallback: "sms", phone: job.req_phone, body: text });
    }
    const auth = btoa(`${sid}:${token}`);
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: job.req_phone, From: from, Body: String(text || "") }),
    });
    const j = await r.json();
    await sb("pw_sms_log", { method: "POST", body: JSON.stringify({ job_id, to_masked: mask(job.req_phone), body: text, provider_sid: j.sid, status: j.status, error: j.error_message }) });
    await sb(`pw_jobs?id=eq.${job_id}`, { method: "PATCH", body: JSON.stringify({ sms_confirmation_sent_at: new Date().toISOString(), sms_sid: j.sid, sms_status: j.status }) });
    return json({ ok: r.ok, sid: j.sid, status: j.status });
  } catch (e) {
    return json({ error: String(e) }, /admin only/.test(String(e)) ? 403 : 500);
  }
});

function mask(phone: string) {
  const d = String(phone || "").replace(/\D/g, "");
  return d ? `***${d.slice(-4)}` : "";
}
