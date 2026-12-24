// Kilumen V2 look: ledges, cliffs and stairs as raised ground (art: tools/v2_look/build_cliffs.py). The kit picture is picked from what
// surrounds a square, so the same map ledge is a grassy bank, a snow shelf, cave rock or a city kerb. Nothing here changes collision:
// a ledge stays inside its own square (hop down), a cliff inside its two rows; only the foot shadow touches the ground below.
import { TILE, WALKABLE } from '../overworld/constants.js?v=v0.2.115-alpha';
import { isIndoor } from '../overworld/clock.js?v=v0.2.115-alpha';

const LEDGE = /^(cave_)?ledge_[lmr]$/, CLIFF = /^(cliff|cliffd|x_snowcliff|x_snowcliffd)_([ul])[lmr]$/, STAIR = /^(cave_stairs|stairs_up|stairs_down|i_stairs_(up|down)_(stone|wood|steel))$/;
export const isTerrain = (n = '') => LEDGE.test(n) || CLIFF.test(n) || STAIR.test(n);
/** Ground name -> kit style. */
export function groundStyle(n = '') { return /snow|ice/.test(n) ? 'snow' : /cave/.test(n) ? 'cave' : /city|pave|road|zebra|plaza|cobble|stone|marble/.test(n) ? 'city' : /dark|moss|mud/.test(n) ? 'dark' : /grass|trail|flower/.test(n) ? 'grass' : /sand|path|desert|dirt/.test(n) ? 'sand' : ''; }

/** Raised pieces of a map (pure): [{key, x, y, X, Y, col, rows}] in draw order. */
export function placeTerrain(m, byId) {
  const N = (l, x, y) => (m.inBounds(x, y) ? byId.get(m.tile(l, x, y))?.name || '' : ''), out = [], at = (x, y) => N('decoration', x, y);
  const joins = (x, y, re) => !m.inBounds(x, y) || re.test(at(x, y)) || !WALKABLE.has(m.code(x, y)) && m.code(x, y) !== 2; // runs into its own kind, a wall or a tree
  const end = (x, y, re) => { const l = !joins(x - 1, y, re), r = !joins(x + 1, y, re); return l && r ? 'o' : l ? 'l' : r ? 'r' : 'm'; };
  const run = (x, y) => { // one ledge = one style: the ground most of it stands on
    let a = x; while (LEDGE.test(at(a - 1, y))) a--; const c = {}; for (; LEDGE.test(at(a, y)); a++) for (const gy of [y - 1, y]) { const s = groundStyle(N('ground', a, gy)); if (s) c[s] = (c[s] || 0) + 1; }
    return Object.entries(c).sort((p, q) => q[1] - p[1])[0]?.[0] || 'grass'; };
  for (let y = 0; y < m.height; y++) { let style = ''; for (let x = 0; x < m.width; x++) {
    const n = at(x, y), g = N('ground', x, y), c = CLIFF.exec(n);
    if (LEDGE.test(n)) { if (!style) style = n[0] === 'c' ? 'cave' : run(x, y); out.push({ key: `ledge_${style}_${end(x, y, LEDGE)}`, x, y, X: x * TILE, Y: y * TILE, col: x & 3, rows: 1 }); continue; }
    style = '';
    if (c && (c[2] === 'u' || !CLIFF.test(at(x, y - 1)))) { const s = c[1].startsWith('x_snow') ? 'snow' : c[1] === 'cliffd' ? 'dark' : 'grass'; if (c[2] === 'u' && CLIFF.test(at(x, y + 1))) out.push({ key: `cliff_${s}_${end(x, y, CLIFF)}`, x, y, X: x * TILE, Y: y * TILE, col: x & 3, rows: 2 }); else out.push({ key: `ledge_${s}_${end(x, y, CLIFF)}`, x, y, X: x * TILE, Y: y * TILE, col: x & 3, rows: 1 }); continue; }
    const s = STAIR.test(n) ? n : STAIR.test(g) ? g : ''; if (!s) continue;
    const near = groundStyle(STAIR.test(g) ? N('ground', x, y + 1) || N('ground', x, y - 1) : g), i = /_(up|down)(?:_(\w+))?$/.exec(s);
    // stairs in a north wall climb; a cave stair out in the open floor leads down
    const dir = i ? i[1] : /wall/.test(N('ground', x, y - 1)) || m.code(x, y - 1) === 1 ? 'up' : 'down', mat = near === 'snow' ? 'snow' : i?.[2] || (s === 'cave_stairs' ? 'cave' : isIndoor(m.name) ? 'wood' : 'stone');
    out.push({ key: `stairs_${mat}_${dir}`, x, y, X: x * TILE, Y: y * TILE, col: 0, rows: 1 });
  } }
  return out;
}
