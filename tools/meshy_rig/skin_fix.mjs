// node skin_fix.mjs <file.glb ...> : the stock human characters shipped with placeholder colours (skin 0.013 = near black, white eyes and brows).
// Gives them natural skin and dark eyes by editing only the two material colours in the .glb header; geometry, rig and clips stay byte-identical.
import fs from 'fs'; import path from 'path';
const EYES = [0.022, 0.014, 0.011];   // same darkness as the goblin and zombie eyes
const TONE = { fair: [0.62, 0.36, 0.235], warm: [0.56, 0.30, 0.175], tan: [0.47, 0.235, 0.125] };   // linear RGB, from the 2D portraits
// not listed on purpose: the knight's visor slit and the ninja's mask are meant to be dark
const WHO = { casual_male: 'warm', chef_male: 'fair', cowboy_male: 'tan', doctor_male_young: 'fair', elf: 'fair', kimono_male: 'warm',
  pirate_male: 'tan', suit_male: 'fair', viking_male: 'fair', witch: 'fair', worker_male: 'warm' };
for (const f of process.argv.slice(2)) {
  const tone = TONE[WHO[path.basename(f, '.glb').replace('uac_', '')]]; if (!tone) { console.log('skip', f); continue; }
  const b = fs.readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n));
  for (const m of j.materials) { const c = m.name === 'Skin' ? tone : m.name === 'Face' ? EYES : null; if (c) m.pbrMetallicRoughness.baseColorFactor = [...c, 1]; }
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
  const head = Buffer.from(b.subarray(0, 20)), out = Buffer.concat([head, js, b.subarray(20 + n)]); out.writeUInt32LE(out.length, 8); out.writeUInt32LE(js.length, 12);
  fs.writeFileSync(f, out); console.log('ok', path.basename(f), out.length);
}
