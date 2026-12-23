// Placement audit (pure, no browser): node tools/qa_v2/placement.mjs [mapRegex]
//  ghost   = a floor square that stops you although nothing is drawn on it
//  through = a solid piece you can walk through (tile says block, map says open)
//  wall    = furniture whose lowest row is still on a wall square, so it looks set into the wall instead of standing in front of it
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const D = fileURLToPath(new URL('../../art/world/overworld/', import.meta.url)), J = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), only = new RegExp(process.argv[2] || '.');
const by = new Map(); for (const f of fs.readdirSync(D)) if (/^tileset(_[a-z]\w*)?\.json$/.test(f)) for (const t of J(D + f).tiles || []) by.set(t.id, t);
const { isIndoor } = await import(new URL('../../src/overworld/clock.js', import.meta.url).href);
const HUNG = /window|poster|picture|photo|painting|clock|sign|banner|flag|sconce|lamp_wall|torch|logo|panel|door|stairs|screen|map_|board|vent|shelf_wall|wallart|frame|plaque|curtain|pipe|kettle|calendar|mirror|notice|light/;
const out = { ghost: [], through: [], wall: [] };
export function audit(j) {
  const L = j.layers, W = j.width, H = j.height, n = (l, x, y) => by.get(L[l]?.[y]?.[x])?.name || '', wall = (x, y) => /wall/.test(n('ground', x, y)), r = { ghost: [], through: [], wall: [] };
  const spot = new Set([...(j.npcs || []), ...(j.signs || []), ...(j.items || []), ...(j.warps || []), ...(j.interact_spots || []), ...(j.story_gates || []).flatMap((g) => g.cells || [])].map((o) => o.x + ',' + o.y));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = L.collision[y][x], d = by.get(L.decoration?.[y]?.[x]), g = n('ground', x, y);
    if (c === 1 && g && !d && !L.overlay?.[y]?.[x] && !/wall|void|water|cliff|ledge|rock|mountain|roof/.test(g) && by.get(L.ground[y][x]).collision === 'walk' && !spot.has(x + ',' + y)) r.ghost.push([x, y, g]);
    if (c === 0 && d && d.collision === 'block') r.through.push([x, y, d.name]);
    if (d && isIndoor(j.name) && wall(x, y) && !wall(x, y + 1) && n('ground', x, y + 1) && !HUNG.test(d.name)) { const m = /^(.*)_(\d+)_(\d+)$/.exec(d.name), below = m && n('decoration', x, y + 1).startsWith(m[1] + '_' + (+m[2] + 1)); if (!below) r.wall.push([x, y, d.name.replace(/_\d+_\d+$/, '')]); }
  }
  return r;
}
const files = fs.readdirSync(D + 'maps').filter((f) => f.endsWith('.json'));
for (const f of files) { const j = J(D + 'maps/' + f); if (!j.layers?.collision || !j.name || !only.test(j.name)) continue; const r = audit(j); for (const k in r) if (r[k].length) out[k].push([f.replace('.json', ''), r[k]]); }
for (const k in out) { const all = out[k].flatMap(([, l]) => l); console.log(`\n${k}: ${all.length} squares on ${out[k].length} maps`); const c = {}; for (const [, , nm] of all) c[nm] = (c[nm] || 0) + 1; console.log('  by picture: ' + Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 25).map((e) => e.join(' ')).join(', '));
  for (const [m, l] of out[k].slice(0, process.argv[2] ? 99 : 40)) console.log(`  ${m}: ${l.length} e.g. ${l.slice(0, 3).map((e) => e.join(',')).join('  ')}`); }
