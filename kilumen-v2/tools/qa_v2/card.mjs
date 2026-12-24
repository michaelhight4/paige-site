// Site card for the games page, taken from the V2 title screen: node tools/qa_v2/card.mjs   (KV2_PW set, see harness.mjs)
import fs from 'node:fs'; import path from 'node:path'; import { start, sleep, GAME } from './harness.mjs';
const h = await start(), out = path.join(GAME, 'art/ui/site/kilumen-v2-card.webp');
try {
  const g = await h.open(1200, 675, { title: true }); await sleep(1500);
  await g.ev(() => { for (const e of document.querySelectorAll('body *')) if (!e.children.length && /^(Press Enter|v\d)/.test(e.textContent.trim())) (e.closest('button') || e).style.visibility = 'hidden'; }); await sleep(100);
  const png = (await g.page.screenshot()).toString('base64');
  const url = await g.ev(async (b) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.86); }, png);
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
} finally { await h.close(); }
