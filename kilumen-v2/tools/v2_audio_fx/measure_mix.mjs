// Loudness gate: every V2 track rendered through the real music bus (engine.js buildMusicBus) on an OfflineAudioContext.
// Target: integrated -18 to -16 LUFS, all tracks within 2 LU of each other, true-ish peak under -1 dBFS.
// Usage: node tools/v2_audio_fx/measure_mix.mjs
import { serve, launch } from './browser.mjs';
const sv = await serve(), br = await launch(); let bad = 0; const all = [];
try {
  const list = ['loop:town', 'loop:route', 'loop:battle', 'boss:battle', 'loop:aurelith', 'loop:saltmere', 'loop:revival_heights', 'song:hearth', 'song:parlour', 'song:carer', 'song:hollow', 'song:trial', 'song:games', 'song:credits', 'song:far_town', 'song:far_frost', 'song:far_marsh', 'song:far_shore', 'song:far_ember'];
  await Promise.all([0, 1, 2, 3].map(async (w) => { const p = await br.page(); await p.goto(sv.url + '/robots.txt'); await p.until('location.protocol==="http:"');
    for (const it of list.filter((_, i) => i % 4 === w)) { const [kind, id] = it.split(':');
      const r = await p.evaluate(async (base, kind, id) => { const q = '?v=v0.2.115-alpha', E = await import(base + 'src/audio/v2/engine.js' + q), J = await import(base + 'src/audio/v2/render.js' + q), S = await import(base + 'src/audio/v2/synth.js' + q);
        const tmp = new OfflineAudioContext(2, 1, 44100), stems = []; let dur;
        if (kind !== 'song') { const b = await tmp.decodeAudioData(await (await fetch(base + `audio/music/kil_draft_${id}.ogg`)).arrayBuffer()); dur = b.duration; stems.push(b); }
        const o = J.renderJob({ kind: kind === 'song' ? 'song' : 'backing', id, rate: 32000, seconds: dur });
        for (const [k, s] of Object.entries(o)) if (k !== 'tension' && (k !== 'boss' || kind === 'boss')) { const b = tmp.createBuffer(2, s.L.length, 32000); b.copyToChannel(s.L, 0); b.copyToChannel(s.R, 1); stems.push(b); }
        const T = Math.min(40, dur || stems[0].duration), c = new OfflineAudioContext(2, Math.floor(T * 44100), 44100), bus = E.buildMusicBus(c, c.destination);
        for (const b of stems) { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(bus.input); s.start(); }
        const d = await c.startRendering(), L = d.getChannelData(0), R = d.getChannelData(1); let m = 0, sd = 0; for (let i = 0; i < L.length; i++) { m += (L[i] + R[i]) ** 2; sd += (L[i] - R[i]) ** 2; }
        return { lufs: S.lufs(L, R, 44100), peak: 20 * Math.log10(S.peak(L, R)), width: 10 * Math.log10(sd / m) }; }, sv.url + '/kilumen-v2/', kind, id);
      all.push(r.lufs); const ok = r.lufs > -18 && r.lufs < -16 && r.peak < -1; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', it.padEnd(24), r.lufs.toFixed(1), 'LUFS  peak', r.peak.toFixed(1), 'dB  side/mid', r.width.toFixed(1), 'dB'); } }));
  const spread = Math.max(...all) - Math.min(...all); console.log('spread', spread.toFixed(1), 'LU'); if (spread > 2) bad++;
} finally { await br.close(); sv.close(); }
process.exitCode = bad ? 1 : 0;
