export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
export const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

export function env(name: string) {
  return Deno.env.get(name) || "";
}

export async function sb(path: string, init: RequestInit = {}) {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) },
  });
  const text = await r.text();
  const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error(typeof data === "object" ? JSON.stringify(data) : text);
  return data;
}

export async function requireAdmin(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/admin_me`, {
    method: "POST",
    headers: { apikey: env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY") || env("SUPABASE_SERVICE_ROLE_KEY"), Authorization: auth, "Content-Type": "application/json" },
    body: "{}",
  });
  const me = await r.json().catch(() => null);
  if (!r.ok || !me) throw new Error("admin only");
  return me;
}
