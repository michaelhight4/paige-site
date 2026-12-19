// Daily route helpers: region-first clustering, 2-opt, Google Maps URL splitting.
import { haversineMiles, money } from './quote-math.js';

const CITY_HINTS = [
  ['ocean springs', 'Ocean Springs'],
  ['st martin', 'St. Martin'],
  ['d iberbille', "D'Iberville"],
  ['diberville', "D'Iberville"],
  ['diberbille', "D'Iberville"],
  ['gulfport', 'Gulfport'],
  ['biloxi', 'Biloxi'],
  ['long beach', 'Long Beach'],
  ['pass christian', 'Pass Christian'],
  ['bay st louis', 'Bay St. Louis'],
  ['bay saint louis', 'Bay St. Louis'],
  ['waveland', 'Waveland'],
  ['gautier', 'Gautier'],
  ['pascagoula', 'Pascagoula'],
  ['moss point', 'Moss Point'],
  ['diamondhead', 'Diamondhead'],
  ['kiln', 'Kiln'],
  ['saucier', 'Saucier'],
  ['lucedale', 'Lucedale'],
];

export function regionOf(address, lat, lng) {
  const a = String(address || '').toLowerCase();
  for (const [needle, label] of CITY_HINTS) if (a.includes(needle)) return label;
  if (lat != null && lng != null) {
    if (lng < -89.25) return 'West Coast';
    if (lng < -89.02) return 'Gulfport';
    if (lng < -88.85) return 'Biloxi';
    if (lng < -88.65) return 'Ocean Springs';
    return 'East Coast';
  }
  return 'Other';
}

function dist(a, b) {
  if (a?.lat == null || b?.lat == null) return 8;
  return haversineMiles(a.lat, a.lng, b.lat, b.lng);
}

function pathLength(home, stops) {
  if (!stops.length) return 0;
  let miles = dist(home, stops[0]);
  for (let i = 1; i < stops.length; i++) miles += dist(stops[i - 1], stops[i]);
  miles += dist(stops[stops.length - 1], home);
  return money(miles * 1.25);
}

export function twoOpt(home, stops) {
  const route = stops.slice();
  let improved = true;
  let guard = 0;
  while (improved && guard++ < 80) {
    improved = false;
    for (let i = 0; i < route.length - 1; i++) {
      for (let k = i + 1; k < route.length; k++) {
        const next = route.slice(0, i).concat(route.slice(i, k + 1).reverse(), route.slice(k + 1));
        if (pathLength(home, next) + 0.01 < pathLength(home, route)) {
          route.splice(0, route.length, ...next);
          improved = true;
        }
      }
    }
  }
  return route;
}

export function clusterOrder(home, jobs) {
  const groups = new Map();
  for (const j of jobs) {
    const region = j.region || regionOf(j.address, j.lat, j.lng);
    if (!groups.has(region)) groups.set(region, []);
    groups.get(region).push({ ...j, region });
  }
  const clusters = [...groups.entries()].map(([region, stops]) => {
    const lat = stops.reduce((a, s) => a + (s.lat || home.lat), 0) / stops.length;
    const lng = stops.reduce((a, s) => a + (s.lng || home.lng), 0) / stops.length;
    return { region, stops, lat, lng, fromHome: dist(home, { lat, lng }) };
  });
  clusters.sort((a, b) => a.fromHome - b.fromHome);
  const ordered = [];
  let cursor = home;
  const remaining = clusters.slice();
  while (remaining.length) {
    remaining.sort((a, b) => dist(cursor, a) - dist(cursor, b));
    const next = remaining.shift();
    const local = twoOpt(cursor, next.stops);
    ordered.push(...local);
    cursor = local[local.length - 1] || cursor;
  }
  return ordered;
}

export function annotateRoute(home, stops) {
  let prev = home;
  let clustered = 0;
  const rows = stops.map((s, i) => {
    const leg = money(dist(prev, s) * 1.25);
    clustered += dist(prev, s);
    const driveMin = Math.max(1, Math.round((leg / 28) * 60));
    prev = s;
    return { ...s, stop: i + 1, drive_miles_from_prev: leg, drive_min_from_prev: driveMin };
  });
  if (stops.length) clustered += dist(prev, home);
  const standalone = money(stops.reduce((a, s) => a + (s.round_trip_miles || dist(home, s) * 2 * 1.25), 0));
  return {
    stops: rows,
    clustered_miles: money(clustered * 1.25),
    standalone_miles: standalone,
    saved_miles: money(Math.max(0, standalone - clustered * 1.25)),
  };
}

export function googleMapsLegs(home, stops, maxWaypoints = 9) {
  if (!stops.length) return [];
  const pts = [{ address: home.address || home.home_base_address, lat: home.lat, lng: home.lng }, ...stops, { address: home.address || home.home_base_address, lat: home.lat, lng: home.lng }];
  const legs = [];
  let start = 0;
  while (start < pts.length - 1) {
    const chunk = [pts[start]];
    let i = start + 1;
    while (i < pts.length && chunk.length < maxWaypoints + 2) {
      chunk.push(pts[i]);
      i++;
    }
    if (chunk[chunk.length - 1] !== pts[pts.length - 1] && i < pts.length) {
      // keep last of this chunk as destination; next leg starts there
    }
    const origin = encodeURIComponent(fmtPt(chunk[0]));
    const dest = encodeURIComponent(fmtPt(chunk[chunk.length - 1]));
    const wps = chunk.slice(1, -1).map((p) => encodeURIComponent(fmtPt(p))).join('|');
    const url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}${wps ? `&waypoints=${wps}` : ''}&travelmode=driving`;
    legs.push({ url, origin: fmtPt(chunk[0]), destination: fmtPt(chunk[chunk.length - 1]), stops: chunk.length - 2 });
    start = i - 1;
    if (start >= pts.length - 1) break;
  }
  return legs;
}

function fmtPt(p) {
  if (p.lat != null && p.lng != null) return `${p.lat},${p.lng}`;
  return p.address || '';
}

export async function osrmTrip(home, stops) {
  if (!stops.length) return null;
  const coords = [[home.lng, home.lat], ...stops.map((s) => [s.lng, s.lat])].filter((c) => c[0] != null && c[1] != null);
  if (coords.length !== stops.length + 1) return null;
  const path = coords.map((c) => c.join(',')).join(';');
  const url = `https://router.project-osrm.org/trip/v1/driving/${path}?source=first&roundtrip=true&overview=false`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    if (j.code !== 'Ok' || !Array.isArray(j.waypoints)) return null;
    const order = j.waypoints
      .map((w, idx) => ({ idx, pos: w.waypoint_index }))
      .filter((w) => w.idx > 0)
      .sort((a, b) => a.pos - b.pos)
      .map((w) => stops[w.idx - 1]);
    return { stops: order, miles: money((j.trips?.[0]?.distance || 0) / 1609.344), source: 'osrm' };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export async function buildManifest(home, jobs) {
  const clustered = clusterOrder(home, jobs);
  let source = '2opt';
  let ordered = clustered;
  const osrm = await osrmTrip(home, clustered);
  if (osrm?.stops?.length === clustered.length) {
    // Keep region blocks: if OSRM jumps cities, prefer cluster order.
    const regions = clustered.map((s) => s.region).join('|');
    const osrmRegions = osrm.stops.map((s) => s.region).join('|');
    if (sameRegionBlocks(clustered, osrm.stops)) {
      ordered = osrm.stops;
      source = 'osrm';
    } else {
      ordered = clustered;
      source = '2opt-region';
    }
    void regions; void osrmRegions;
  }
  const annotated = annotateRoute(home, ordered);
  return { ...annotated, source, maps: googleMapsLegs(home, annotated.stops) };
}

function sameRegionBlocks(a, b) {
  const seq = (rows) => rows.map((r) => r.region).filter((v, i, arr) => i === 0 || v !== arr[i - 1]).join('|');
  return seq(a) === seq(b);
}
