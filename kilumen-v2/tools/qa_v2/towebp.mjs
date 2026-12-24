// PNG shots -> webp in shots/v2_ux: node tools/qa_v2/towebp.mjs <pngDir> <outDir> <name regex>   (KV2_PW set; Chrome does the encoding).
import fs from 'node:fs'; import path from 'node:path'; import { start } from './harness.mjs';
const [src, dst, re] = process.argv.slice(2), h = await start(), page = await h.browser.newPage(); fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src).filter((f) => f.endsWith('.png') && new RegExp(re || '.').test(f))) {
  const b = await page.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.86).split(',')[1]; }, 'data:image/png;base64,' + fs.readFileSync(path.join(src, f)).toString('base64'));
  fs.writeFileSync(path.join(dst, f.replace(/\.png$/, '.webp')), Buffer.from(b, 'base64')); }
await h.close(); process.exit();
