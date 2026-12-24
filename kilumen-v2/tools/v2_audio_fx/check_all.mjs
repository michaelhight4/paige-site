// Every lane 2 live check, in pairs that were seen to run cleanly side by side (more at once and timed key presses start to slip). About three minutes.
// Run: node tools/v2_audio_fx/check_all.mjs   (prints only failures and totals; a check that fails is run once more on its own, because a full CPU makes timed key presses slip)
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const GROUPS = [['story_check', 'rides_check'], ['games_check', 'screens_check'], ['live_check', 'deep_check'], ['menu_check']]; let bad = 0; const again = [];
const run = (n, alone) => new Promise((res) => { let out = ''; const t = Date.now(), c = spawn(process.execPath, [fileURLToPath(new URL(n + '.mjs', import.meta.url))]); for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { out += d; });
  c.on('close', (code) => { const l = out.split(/\r?\n/); if (code) { if (alone) bad++; else again.push(n); } console.log(`${alone ? 'second run, alone: ' : ''}${code ? 'FAIL' : 'ok  '} ${n}: ${l.filter((x) => x.startsWith('ok  ')).length} ok, ${Math.round((Date.now() - t) / 1000)} s`); for (const x of l) if (x && !x.startsWith('ok  ') && x !== 'all ok') console.log('     ' + x); res(); }); });
for (const g of GROUPS) await Promise.all(g.map((n) => run(n))); for (const n of again) await run(n, true); process.exit(bad ? 1 : 0);
