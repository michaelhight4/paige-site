// Kilumen V2: what the world sounds like (lane 2). Pure rules, node-testable: tile names -> footstep terrain, and
// map / clock / weather / surroundings -> ambience bed levels, wildlife and reverb space.
export const TERRAINS = ['grass', 'path', 'wood', 'bridge', 'stone', 'metal', 'carpet', 'sand', 'snow', 'mud', 'water', 'ice'];
const GROUND = [
  [/snow/, 'snow'], [/(^|_)ice(?!hall)/, 'ice'], [/flood/, 'water'], [/mud|bog|moss|swamp/, 'mud'], [/sand/, 'sand'], [/carpet|rug/, 'carpet'],
  [/metal|rail_track|wl_(grate|strip)/, 'metal'], [/floor_(oak|pine|drift|ash|parquet|wood)|station_floor|deck|plank|club_(stage|dance)/, 'wood'],
  [/floor|cave|city|pave|plaza|brick|asphalt|road|platform|stone|tile|marble|dais|dash_track/, 'stone'], [/path|trail|dirt|track/, 'path'], [/grass/, 'grass'], [/water|deep/, 'water'],
];
/** Footstep terrain for a cell. ground / deco: tile names (or ''); env: { indoor, water (standing in / riding on water) }. */
export function terrainOf(ground = '', deco = '', env = {}) {
  if (env.water) return 'water';
  if (/bridge|boardwalk|dock(?!_)/.test(deco)) return 'bridge';
  if (/rug|carpet|i_mat_|door_mat|station_mat/.test(deco)) return 'carpet';
  if (/stairs/.test(deco)) return env.indoor && !/cave|stone/.test(deco) ? 'wood' : 'stone';
  let g = ground || '';
  if (g.includes('>')) { const [a, b] = g.replace(/_[01]{4}.*$/, '').split('>'); g = /water|deep/.test(a) ? b : a; } // edge tiles: the drier side
  for (const [re, t] of GROUND) if (re.test(g)) return t;
  return env.indoor ? 'wood' : 'grass';
}
/** Terrain under map cell (x, y) of a live scene. */
export function terrainAt(scene, x, y) {
  const m = scene?.map; if (!m) return 'grass';
  const nm = (l) => { try { return m._byId?.get(m.tile(l, x, y))?.name || scene.tilesetIndex?.byId.get(m.tile(l, x, y))?.name || ''; } catch { return ''; } };
  const c = m.code?.(x, y), t = terrainOf(nm('ground'), nm('decoration'), { indoor: placeOf(m).indoor, water: c === 3 || c === 11 });
  return t === 'mud' && HOT.test(m.name) ? 'path' : t; // the volcano towns use the mud tiles as dry baked earth: no squelch
}
const INDOOR = /_int$|^(house_|greystone|home_|heal_|lab_|rt_|mart_|station_|hall_|fin_past_wlab_)/, CAVE = /greystone|cave|grotto|seam|icefall|b1$/; // same rule as overworld/clock.js INDOOR_OR_CAVE
export const isIndoorName = (n = '') => INDOOR.test(n);
export const isCaveName = (n = '') => CAVE.test(n);
const INNER = /(^|_)i?wall_|floor|^wl_|club_/, SNOWY = /snow|(^|_)ice(?!hall)/;
const places = new WeakMap();
/** What kind of place a loaded map is: { indoor, cave, snow }. The name rule misses ~26 rooms (town shops, arena rooms, lighthouse and
 *  lab floors) and the r9 snowfields, so the ground tiles decide: interiors are 84-100% floor + wall tiles, everything else under 10%. */
export function placeOf(map) {
  if (!map) return { indoor: false, cave: false, snow: false };
  let p = places.get(map); if (p) return p;
  const n = map.name || '', cave = isCaveName(n), rows = map.layers?.ground || []; let all = 0, inner = 0, snow = 0;
  for (const r of rows) for (const id of r) { const t = id && map._byId?.get(id)?.name; if (!t) continue; all++; if (INNER.test(t) && !/^cave/.test(t)) inner++; if (SNOWY.test(t)) snow++; }
  p = { cave, indoor: !cave && (isIndoorName(n) || inner > all * 0.5), snow: snow > all * 0.3 };
  if (all) places.set(map, p); return p; // no tiles yet (map still loading): ask again next time
}
const COAST = /tidewater|gullhaven|coast|saltmere|lanternport|harbour|seaport|lagoon/, SNOW = /frost|snow|summit|skylift|switchback|icefall|alp/, MARSH = /mirefen|swamp|marsh/, HOT = /caldera|cinder/;

/**
 * Soundscape for the moment. env: { map, place (placeOf, optional), phase, weather, water 0..1 (share of water cells near the player), trees 0..1, busy (battle up) }
 * -> { beds: { id: gain 0..1 }, life: [[cue, chance per second], ...], space: 'outdoor' | 'room' | 'cave' | 'hall' }
 */
export function soundscapeFor({ map = '', place = null, phase = 'day', weather = 'fair', water = 0, trees = 0, people = 0, busy = false, games = null, bolts = false } = {}) {
  const beds = {}, life = [], cave = place?.cave ?? isCaveName(map), indoor = place?.indoor ?? (!cave && isIndoorName(map)), night = phase === 'night' || phase === 'dusk', wet = weather === 'rain' || weather === 'storm';
  if (games != null) return { beds: { crowd: 0.35 + 0.65 * games }, life, space: 'outdoor' }; // a Games screen is up: 0 = menu, 1 = the stands on their feet
  if (busy) return { beds: indoor || cave ? {} : { wind: 0.35, ...(wet ? { rain: 0.7 } : {}) }, life: weather === 'storm' && !bolts ? [['thunder', 0.05]] : life, space: cave ? 'cave' : 'outdoor' }; // bolts: the lightning on screen brings its own thunder
  const talk = Math.min(1, Math.max(0, people - 0.8) * 0.3); // one passer-by is not a murmur
  if (cave) {
    beds.cave = 1; if (water > 0.03) beds.water = Math.min(0.7, water * 3); life.push(['drip', 0.28]);
    return { beds, life, space: 'cave' };
  }
  if (indoor) { beds.room = 1; if (wet) beds.rain = 0.22; if (talk > 0.05) beds.murmur = talk * 0.7; return { beds, life, space: /hall|arena|stadium|station/.test(map) ? 'hall' : 'room' }; }
  if (talk > 0.05) beds.murmur = talk * (night ? 0.4 : wet ? 0.5 : 1);
  const coast = COAST.test(map), snow = place?.snow || SNOW.test(map), marsh = MARSH.test(map), hot = HOT.test(map);
  beds.wind = snow ? 1 : coast ? 0.7 : 0.45;
  if (!snow && !hot) beds.leaves = Math.min(1, 0.25 + trees * 2.2);
  if (coast) beds.surf = Math.min(1, 0.35 + water * 1.6); else if (water > 0.02) beds.water = Math.min(1, 0.25 + water * 2.5);
  if (hot && /caldera/.test(map)) beds.lava = 0.9;
  if (wet) { beds.rain = 1; return { beds, life: weather === 'storm' ? [['thunder', 0.05]] : [], space: 'outdoor' }; }
  if (night) { if (!snow) { beds.crickets = marsh ? 1 : 0.8; life.push(['owl', 0.035]); } if (marsh || water > 0.08) life.push(['frog', 0.16]); }
  else {
    const k = phase === 'dawn' ? 1.8 : 1; // dawn chorus
    if (coast) life.push(['gull', 0.07 * k]);
    if (!snow && !hot) life.push(['bird_a', 0.09 * k], ['bird_b', 0.07 * k], ['bird_c', 0.03 * k]); else if (snow) life.push(['bird_b', 0.02 * k]);
  }
  if (water > 0.05) life.push(['plop', 0.05]);
  if (trees > 0.05 && !snow) life.push(['leaf_gust', 0.045]);
  return { beds, life, space: 'outdoor' };
}
/** Share of water / tree cells in the (2r+1)^2 box round the player, and how many people are near (each counts less with distance). */
export function surroundings(scene, r = 7) {
  const m = scene?.map, p = scene?.player; if (!m || !p) return { water: 0, trees: 0, people: 0 };
  let w = 0, t = 0, n = 0;
  for (let y = Math.max(0, p.y - r); y <= Math.min(m.height - 1, p.y + r); y++) for (let x = Math.max(0, p.x - r); x <= Math.min(m.width - 1, p.x + r); x++) {
    n++; const c = m.code(x, y); if (c === 3 || c === 11) w++;
    const name = m._byId?.get(m.tile('overlay', x, y))?.name || ''; if (/tree|pine|bush/.test(name)) t++;
  }
  let people = 0; for (const q of scene.npcs?.list || []) people += Math.max(0, 1 - Math.hypot(q.x - p.x, q.y - p.y) / 11);
  return n ? { water: w / n, trees: t / n, people } : { water: 0, trees: 0, people };
}
