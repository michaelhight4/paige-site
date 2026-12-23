// Every lane 2 live check, in pairs that were seen to run cleanly side by side (more at once and timed key presses start to slip). About three minutes.
// Run: node tools/v2_audio_fx/check_all.mjs   (prints only failures and totals)
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const GROUPS = [['games_check', 'story_check'], ['live_check', 'deep_check'], ['menu_check', 'screens_check']]; let bad = 0;
const run = (n) => new Promise((res) => { let out = ''; const t = Date.now(), c = spawn(process.execPath, [fileURLToPath(new URL(n + '.mjs', import.meta.url))]); for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { out += d; });
  c.on('close', (code) => { const l = out.split(/\r?\n/); if (code) bad++; console.log(`${code ? 'FAIL' : 'ok  '} ${n}: ${l.filter((x) => x.startsWith('ok  ')).length} ok, ${Math.round((Date.now() - t) / 1000)} s`); for (const x of l) if (x && !x.startsWith('ok  ') && x !== 'all ok') console.log('     ' + x); res(); }); });
for (const g of GROUPS) await Promise.all(g.map(run)); process.exit(bad ? 1 : 0);
