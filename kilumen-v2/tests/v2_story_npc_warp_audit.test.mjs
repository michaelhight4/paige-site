// Kilumen V2: Full Story Progression (New Game -> Ending 1 + Credits -> Region 9 / Flashback Lab -> Ending 2 + Epilogue),
// Zero Invisible NPCs / Missing Sprites / Blocked NPCs across every map, and Zero Broken Warps / Raw i18n Keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const V = '?v=v0.2.115-alpha';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const MAPS_DIR = path.join(ROOT, 'art/world/overworld/maps');
const PIXEL_DIR = path.join(ROOT, 'art/characters/pixel');

const { QuestBook, QFLAG } = await import('../src/progression/quests.js' + V);
const { ENDING, hasAllCoins, syncAllBadges, endingDue } = await import('../src/progression/ending.js' + V);
const { R9, FLASHBACK, REPORT, CORALIE_COVE, WLAB_MAPS, WLAB_TRAINERS, courierDue, warpBlockedFor } = await import('../src/region9/index.js' + V);
const { spriteFor } = await import('../src/overworld/npcs.js' + V);

const mapFiles = fs.readdirSync(MAPS_DIR).filter((f) => f.endsWith('.json')).sort();
const maps = new Map();
for (const f of mapFiles) {
  const j = JSON.parse(fs.readFileSync(path.join(MAPS_DIR, f), 'utf8'));
  maps.set(f.replace(/\.json$/, ''), j);
}

function pngHasVisiblePixels(filePath) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length > 32 && buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), `not a valid PNG: ${filePath}`);
  let off = 8, w = 0, h = 0, colorType = 0;
  const idats = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); colorType = data[9]; }
    else if (type === 'IDAT') idats.push(data);
    off += 12 + len;
  }
  assert.ok(w > 0 && h > 0, `zero dimensions in ${filePath}`);
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const stride = w * bpp;
  let visible = 0;
  for (let y = 0; y < h && visible < 16; y++) {
    const rowStart = y * (stride + 1) + 1;
    for (let x = 0; x < w; x++) {
      const a = colorType === 6 ? raw[rowStart + x * 4 + 3] : colorType === 4 ? raw[rowStart + x * 2 + 1] : 255;
      if (a > 0) { visible++; break; }
    }
  }
  return { w, h, visible };
}

test('full main-story chain progresses from New Game through all 16 main quests, Ending 1 & Credits, and Region 9 Flashback Lab / Ending 2 with 0 dead ends', () => {
  const qData = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/quests.json'), 'utf8'));
  const mainQ = qData.quests.filter((q) => q.type === 'main').sort((a, b) => a.order - b.order);
  assert.equal(mainQ.length, 16, 'expected 16 main quests');

  // Every main quest is marked built and every map it references exists on disk
  for (const q of mainQ) {
    assert.equal(q.map_status, 'built', `${q.id} still marked ${q.map_status}`);
    if (q.giver?.map) assert.ok(maps.has(q.giver.map), `${q.id} giver map missing: ${q.giver.map}`);
    for (const s of q.steps || []) {
      if (s.map) assert.ok(maps.has(s.map), `${q.id} step ${s.id} map missing: ${s.map}`);
    }
  }

  // Simulate playing through the full campaign in QuestBook
  const qb = new QuestBook(qData);
  const flags = new Set();
  const scene = { flags, setFlag: (f) => flags.add(f) };
  const tick = (map, x = 5, y = 5) => {
    for (let pass = 0; pass < 8; pass++) {
      let tx = x, ty = y;
      for (const q of mainQ) {
        if (qb.status(q, flags) === 'active') {
          const cur = qb.current(q, flags);
          if (cur && cur.map === map && cur.at) {
            const tm = maps.get(map);
            assert.ok(cur.at.x >= 0 && cur.at.y >= 0 && cur.at.x < tm.width && cur.at.y < tm.height, `step ${cur.id} at (${cur.at.x},${cur.at.y}) OOB on ${map}`);
            tx = cur.at.x; ty = cur.at.y; break;
          }
        }
      }
      const acts = qb.update({ flags, map, x: tx, y: ty });
      if (!acts.length) break;
      for (const a of acts) {
        if (a.type === 'start') flags.add(QFLAG.on(a.q.id));
        if (a.type === 'complete') flags.add(QFLAG.done(a.q.id));
        if (a.type === 'set' && a.flag) flags.add(a.flag);
      }
    }
  };

  // Act 1: Brookhollow opening -> promotion -> starter
  tick('house_2f'); tick('house_1f'); tick('office_int');
  flags.add('flg_promoted'); tick('office_int');
  flags.add('got_starter'); tick('lab_brookhollow');
  assert.equal(qb.status(qb.byId.get('mq_brookhollow_promotion'), flags), 'done');

  // Act 2: Route 1 -> Ron 1 -> Trail Runners -> Fernwick Hall -> Thornwood & Greystone camps
  tick('route1');
  flags.add('beat_rival_ron_1'); flags.add('has_run_shoes'); tick('fernwick');
  assert.equal(qb.status(qb.byId.get('mq_route1_benchmark'), flags), 'done');

  flags.add('beat_master_fernwick'); tick('fernwick_hall_int'); tick('office_int', 13, 5);
  assert.equal(qb.status(qb.byId.get('mq_fernwick_hall'), flags), 'done');

  flags.add('camp_restored_thornwood'); tick('thornwood');
  assert.equal(qb.status(qb.byId.get('mq_thornwood_camp'), flags), 'done');

  flags.add('camp_restored_greystone'); tick('greystone_entrance'); tick('greystone_b1');
  assert.equal(qb.status(qb.byId.get('mq_greystone_camp'), flags), 'done');

  // Regions 2-8: Remaining 7 Master Halls + Region transitions
  flags.add('has_survey_parcel'); flags.add('has_bike'); flags.add('beat_master_saltmere'); tick('saltmere_hall_int');
  assert.equal(qb.status(qb.byId.get('mq_saltmere_parcel'), flags), 'done');

  flags.add('beat_master_revival'); flags.add('has_rail_pass'); tick('revival_hall_int');
  assert.equal(qb.status(qb.byId.get('mq_revival_heights'), flags), 'done');

  flags.add('beat_rival_ron_4'); flags.add('camp_restored_frostspire'); flags.add('beat_master_frostspire'); flags.add('has_skylift'); tick('frostspire_hall_int');
  assert.equal(qb.status(qb.byId.get('mq_frostspire'), flags), 'done');

  tick('route1'); tick('mirefen');
  assert.equal(qb.status(qb.byId.get('mq_sunmeadow_crossing'), flags), 'done');

  flags.add('camp_restored_mirefen'); flags.add('read_log_mirefen'); flags.add('beat_master_mirefen'); flags.add('storm_season'); tick('mirefen_hall_int');
  assert.equal(qb.status(qb.byId.get('mq_mirefen'), flags), 'done');

  flags.add('beat_master_tidewater'); tick('tidewater_hall_int'); tick('lanternport');
  assert.equal(qb.status(qb.byId.get('mq_tidewater'), flags), 'done');

  flags.add('beat_master_lanternport'); tick('lanternport_hall_int');
  assert.equal(qb.status(qb.byId.get('mq_lanternport'), flags), 'done');

  flags.add('beat_master_cindervale');
  assert.ok(hasAllCoins(flags), 'all 8 master coins should be held');
  assert.equal(syncAllBadges(scene), true, 'syncAllBadges should set all_badges');
  tick('cindervale_hall_int'); tick('cindervale');
  assert.equal(qb.status(qb.byId.get('mq_cindervale'), flags), 'done');

  // Act 3: Aurelith Arena Tower -> Final Ron -> Ending 1 & Credits
  flags.add('tower_done');
  assert.equal(endingDue(flags), false, 'ending waits for final Ron after tower_done');
  flags.add('beat_n_ron_7');
  assert.equal(endingDue(flags), true, 'endingDue fires after Final Ron');
  flags.add(ENDING.done); flags.add(ENDING.ending1);
  tick('aurelith_arena'); tick('brookhollow');
  assert.equal(qb.status(qb.byId.get('mq_finale'), flags), 'done');
  assert.equal(qb.status(qb.byId.get('mq_aurelith_arena'), flags), 'done');

  // Act 4: Post-Ending 1 Region 9 Courier -> Wellspire -> 10-room WD Flashback Lab -> Ending 2 + Epilogue
  assert.equal(courierDue(flags, 'brookhollow'), true, 'Region 9 courier fires in Brookhollow after Ending 1');
  for (const f of R9.courierFlags) flags.add(f);
  assert.equal(courierDue(flags, 'brookhollow'), false);

  // Verify all 10 WD Flashback Lab rooms exist and forward gates unlock cleanly once room trainers are beaten
  const seen = {};
  for (let i = 0; i < WLAB_MAPS.length; i++) {
    assert.ok(maps.has(WLAB_MAPS[i]), `missing WLAB map ${WLAB_MAPS[i]}`);
    if (i < WLAB_MAPS.length - 1) {
      assert.equal(warpBlockedFor(WLAB_MAPS[i], WLAB_MAPS[i + 1], flags, seen), true, `gate ${i} should start locked`);
      for (const tid of WLAB_TRAINERS[i]) seen[`defeated:${WLAB_MAPS[i]}.${tid}`] = true;
      assert.equal(warpBlockedFor(WLAB_MAPS[i], WLAB_MAPS[i + 1], flags, seen), false, `gate ${i} should unlock after beating trainers`);
    }
  }
  assert.ok(maps.has(FLASHBACK.to.map) && maps.has(FLASHBACK.home.map) && maps.has(REPORT.work.map) && maps.has(CORALIE_COVE.map));
  flags.add('ending2_done'); flags.add('field_team_home');
  tick('house_2f'); tick('office_int');
  assert.equal(qb.status(qb.byId.get('mq_welcome_back'), flags), 'done');

  // Final assertion: ALL 16 main quests are done!
  for (const q of mainQ) {
    assert.equal(qb.status(q, flags), 'done', `main quest ${q.id} did not reach done`);
  }
});

test('zero invisible NPCs, zero missing/blank sprite sheets, and zero solid-collision blocked NPCs across every map', () => {
  const sm = JSON.parse(fs.readFileSync(path.join(PIXEL_DIR, 'npcs/npc_sprite_map.json'), 'utf8')).map || {};
  const verifiedSheets = new Map();
  let totalChecked = 0;

  for (const [mname, j] of maps) {
    const col = j.layers?.collision;
    const all = [...(j.npcs || []), ...(j.npcs_pending_text || []), ...(j.trainers || [])];
    for (const d of all) {
      if (!Number.isInteger(d.x) || d.kind === 'spawn' || d.kind === 'object') continue;
      totalChecked++;
      // 1. Must resolve to a real sprite entry (no invisible NPCs)
      const sp = spriteFor(sm, mname, d);
      assert.ok(sp && sp.overworld_sheet, `invisible NPC: ${mname}.${d.id} (kind=${d.kind})`);
      // 2. Sprite sheet file must exist on disk with non-zero size and visible non-transparent pixels
      const sheetPath = path.join(PIXEL_DIR, sp.overworld_sheet);
      if (!verifiedSheets.has(sheetPath)) {
        assert.ok(fs.existsSync(sheetPath), `missing sprite sheet for ${mname}.${d.id}: ${sp.overworld_sheet}`);
        const info = pngHasVisiblePixels(sheetPath);
        assert.ok(info.visible > 0, `blank transparent sprite sheet: ${sp.overworld_sheet}`);
        verifiedSheets.set(sheetPath, info);
      }
      // 3. Coordinates must be in bounds and not inside solid wall collision (code 1)
      assert.ok(d.x >= 0 && d.y >= 0 && d.x < j.width && d.y < j.height, `OOB NPC: ${mname}.${d.id} at (${d.x},${d.y})`);
      if (col) {
        const c = Array.isArray(col[0]) ? col[d.y]?.[d.x] : col[d.y * j.width + d.x];
        assert.notEqual(c, 1, `NPC spawned inside solid collision: ${mname}.${d.id} at (${d.x},${d.y})`);
      }
    }
  }
  assert.ok(totalChecked >= 480, `expected >=480 NPCs audited, got ${totalChecked}`);
});

test('zero broken warps across all maps and zero raw i18n keys in quests or system dialogue', () => {
  let warpCount = 0;
  for (const [mname, j] of maps) {
    for (const w of [...(j.warps || []), ...(j.doors || []), ...(j.portals || [])]) {
      warpCount++;
      const to = w.to_map || w.target_map || w.map || w.to;
      assert.ok(to, `${mname}: warp missing target map`);
      if (to === '$return') continue;
      assert.ok(maps.has(to), `${mname}: warp points to nonexistent map "${to}"`);
      const tm = maps.get(to);
      const tx = w.to_x ?? w.target_x ?? w.tx, ty = w.to_y ?? w.target_y ?? w.ty;
      if (tx != null && ty != null) {
        assert.ok(tx >= 0 && ty >= 0 && tx < tm.width && ty < tm.height, `${mname} -> ${to}: target (${tx},${ty}) out of bounds`);
        if (tm.layers?.collision) {
          const c = Array.isArray(tm.layers.collision[0]) ? tm.layers.collision[ty][tx] : tm.layers.collision[ty * tm.width + tx];
          assert.ok(c !== 1 && c !== 2, `${mname} -> ${to}: target (${tx},${ty}) lands on unwalkable collision=${c}`);
        }
      }
    }
    if (j.edges) {
      for (const [dir, ed] of Object.entries(j.edges)) {
        const to = typeof ed === 'string' ? ed : ed?.map || ed?.to_map;
        if (to) assert.ok(maps.has(to), `${mname} edge ${dir} points to nonexistent map "${to}"`);
      }
    }
  }
  assert.ok(warpCount >= 450, `expected >=450 warps audited, got ${warpCount}`);

  // Check quests.json & system_ending strings for raw i18n keys
  const RAW_KEY = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+){2,}$/;
  const qData = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/quests.json'), 'utf8'));
  for (const q of qData.quests) {
    assert.ok(!RAW_KEY.test(q.title || ''), `raw i18n key in quest title: ${q.title}`);
    for (const s of q.steps || []) assert.ok(!RAW_KEY.test(s.desc || ''), `raw i18n key in quest step desc: ${s.desc}`);
  }
  const lines = JSON.parse(fs.readFileSync(path.join(ROOT, 'text/overworld_lines.json'), 'utf8'));
  const checkText = (node, p) => {
    if (typeof node === 'string') assert.ok(!RAW_KEY.test(node.trim()), `raw i18n key at ${p}: ${node}`);
    else if (Array.isArray(node)) node.forEach((v, i) => checkText(v, `${p}[${i}]`));
    else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) if (!k.startsWith('_') && !['key','id','flag','map','npc','sprite','sound','bgm','sfx'].includes(k)) checkText(v, `${p}.${k}`);
  };
  for (const sysKey of Object.keys(lines).filter((k) => k.startsWith('system_'))) checkText(lines[sysKey], sysKey);
});
