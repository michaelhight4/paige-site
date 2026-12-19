// Admin geocode + standalone round-trip mileage. Nominatim + OSRM, cached by the caller.
import { cors, json, requireAdmin } from "../_shared/pw-cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    await requireAdmin(req);
    const { address, home_lat, home_lng } = await req.json();
    const q = encodeURIComponent(String(address || ""));
    const g = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${q}`, {
      headers: { "User-Agent": "paigegames-wash/1.0 (https://paigegames.net/wash/)" },
    });
    const hits = await g.json();
    const lat = Number(hits?.[0]?.lat), lng = Number(hits?.[0]?.lon);
    if (!Number.isFinite(lat)) return json({ error: "geocode failed" }, 404);
    let miles = null;
    if (home_lat != null && home_lng != null) {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${home_lng},${home_lat};${lng},${lat};${home_lng},${home_lat}?overview=false`);
      const j = await r.json();
      if (j.routes?.[0]?.distance) miles = Math.round((j.routes[0].distance / 1609.344) * 10) / 10;
    }
    return json({ lat, lng, round_trip_miles: miles, mileage_source: miles != null ? "osrm" : "manual" });
  } catch (e) {
    return json({ error: String(e) }, /admin only/.test(String(e)) ? 403 : 500);
  }
});
