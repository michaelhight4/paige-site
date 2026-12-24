// node glb_slim.mjs <in.glb> <out.glb> : makes a .glb smaller without changing what it shows. Mesh and picture data are copied byte for byte.
//  - animation tracks whose keys are all identical keep one key (every clip stays, same length, same motion)
//  - byte-identical data blocks are stored once
//  - numbers in the header are written at the 32-bit precision they really have
//  - an sRGB colour profile inside a WebP is dropped (the game always reads these pictures as sRGB)
import fs from 'fs';
const [, , src, dst] = process.argv, b = fs.readFileSync(src), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
const view = i => { const v = j.bufferViews[i]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); };
const COMP = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, TYPE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const elem = a => COMP[a.componentType] * TYPE[a.type];
const data = a => { const s = a.byteOffset || 0; if (j.bufferViews[a.bufferView].byteStride) throw Error('interleaved track'); return view(a.bufferView).subarray(s, s + a.count * elem(a)); };
const blobs = [], extra = []; let still = 0;
const addAcc = (a, bytes) => { j.accessors.push({ ...a, bufferView: -1 - extra.length, byteOffset: undefined }); extra.push(Buffer.from(bytes)); return j.accessors.length - 1; };
const one = new Map();
for (const an of j.animations || []) {
  const flat = an.samplers.map(s => { const o = j.accessors[s.output], d = data(o), z = elem(o); if (s.interpolation === 'CUBICSPLINE' || o.count < 2 || o.count !== j.accessors[s.input].count) return false; for (let k = 1; k < o.count; k++) if (d.compare(d, 0, z, k * z, k * z + z)) return false; return true; });
  const end = s => j.accessors[s.input].max[0], len = Math.max(...an.samplers.map(end)); if (!an.samplers.some((s, i) => !flat[i] && end(s) === len)) flat.fill(false);   // the clip must keep its length
  an.samplers.forEach((s, i) => { if (!flat[i]) return; still++; const o = j.accessors[s.output], t = j.accessors[s.input], first = data(t).subarray(0, 4), k = first.toString('hex');
    if (!one.has(k)) one.set(k, addAcc({ componentType: 5126, count: 1, type: 'SCALAR', min: [first.readFloatLE(0)], max: [first.readFloatLE(0)] }, first));
    s.input = one.get(k); s.output = addAcc({ componentType: o.componentType, count: 1, type: o.type, normalized: o.normalized }, data(o).subarray(0, elem(o))); delete s.interpolation; });   // one key: interpolation has no meaning
}
// keep only the accessors still in use, merge identical ones
const usedA = new Map(), keepA = [], keyA = new Map(), viewsOut = [], keyV = new Map();
const mapView = i => { const raw = i < 0 ? extra[-1 - i] : view(i), v = i < 0 ? {} : j.bufferViews[i]; const im = (j.images || []).some(m => m.bufferView === i); const d = im ? stripIcc(raw) : raw; const k = [v.byteStride, v.target, d.toString('latin1')].join('|'); if (!keyV.has(k)) { keyV.set(k, viewsOut.length); viewsOut.push({ d, v }); } return keyV.get(k); };
function stripIcc(d) {
  if (d.toString('latin1', 0, 4) !== 'RIFF' || d.toString('latin1', 12, 16) !== 'VP8X') return d; const parts = []; let p = 12, icc = null;
  while (p + 8 <= d.length) { const len = d.readUInt32LE(p + 4), e = p + 8 + len + (len & 1), id = d.toString('latin1', p, p + 4); if (id === 'ICCP') icc = d.subarray(p + 8, p + 8 + len); else parts.push(Buffer.from(d.subarray(p, e))); p = e; }
  if (!icc || !/s\0?R\0?G\0?B/.test(icc.toString('latin1'))) return d; parts[0][8] &= ~0x20;
  const body = Buffer.concat(parts), h = Buffer.from(d.subarray(0, 12)); h.writeUInt32LE(body.length + 4, 4); return Buffer.concat([h, body]);
}
const mapAcc = i => { if (usedA.has(i)) return usedA.get(i); const a = { ...j.accessors[i] }; if (a.bufferView !== undefined) a.bufferView = mapView(a.bufferView); const k = a.bufferView === undefined ? 'x' + i : JSON.stringify(a); if (!keyA.has(k)) { keyA.set(k, keepA.length); keepA.push(a); } usedA.set(i, keyA.get(k)); return keyA.get(k); };
for (const m of j.meshes) for (const p of m.primitives) { for (const k in p.attributes) p.attributes[k] = mapAcc(p.attributes[k]); if (p.targets) throw Error('morph targets not handled'); if ('indices' in p) p.indices = mapAcc(p.indices); const d = p.extensions?.KHR_draco_mesh_compression; if (d) d.bufferView = mapView(d.bufferView); }
for (const s of j.skins || []) if ('inverseBindMatrices' in s) s.inverseBindMatrices = mapAcc(s.inverseBindMatrices);
for (const an of j.animations || []) { const seen = new Map(), out = [], idx = an.samplers.map(s => { const x = { ...s, input: mapAcc(s.input), output: mapAcc(s.output) }, k = JSON.stringify(x); if (!seen.has(k)) { seen.set(k, out.length); out.push(x); } return seen.get(k); }); an.channels.forEach(c => { c.sampler = idx[c.sampler]; }); an.samplers = out; }
for (const m of j.images || []) m.bufferView = mapView(m.bufferView);
j.accessors = keepA; let off = 0;
j.bufferViews = viewsOut.map(({ d, v }) => { const r = { buffer: 0, byteLength: d.length, byteOffset: off, byteStride: v.byteStride, target: v.target }; const pad = (4 - d.length % 4) % 4; blobs.push(d, Buffer.alloc(pad)); off += d.length + pad; return r; }); j.buffers = [{ byteLength: off }];
const short = v => { if (Number.isInteger(v)) return v; const f = Math.fround(v); for (let p = 1; p < 10; p++) { const s = +v.toPrecision(p); if (Math.fround(s) === f) return s; } return v; };
let js = Buffer.from(JSON.stringify(j, (k, v) => typeof v === 'number' ? short(v) : v)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
const h = Buffer.from(b.subarray(0, 20)), bh = Buffer.alloc(8); h.writeUInt32LE(28 + js.length + off, 8); h.writeUInt32LE(js.length, 12); bh.writeUInt32LE(off, 0); bh.write('BIN\0', 4, 'latin1');
fs.writeFileSync(dst, Buffer.concat([h, js, bh, ...blobs])); console.log(dst, b.length, '->', 28 + js.length + off, 'bytes, still tracks', still);
