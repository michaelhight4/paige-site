/* Heapstorm: No Quarter — account cloud saves (COD-404).
 * Signed-in Paige Games accounts (same Supabase Auth session the site's portal sign-in stores on this
 * origin, project kjdubkeowcyuoazvpoyt) sync their Heapstorm progress to public.heapstorm_cloud_saves
 * (owner-only RLS). Guests keep using localStorage exactly as before.
 * localStorage stays the instant cache; the cloud copy follows it.
 */
(function () {
  'use strict';
  if (window.HeapstormCloud) return;

  var SB_URL = 'https://kjdubkeowcyuoazvpoyt.supabase.co';
  var SB_KEY = 'sb_publishable_NZC6vzmXDYRLnRh2vDHWAg_VCDi3FQc';
  var SB_SESSION_KEY = 'sb-kjdubkeowcyuoazvpoyt-auth-token';
  var TABLE = 'heapstorm_cloud_saves';
  var SCHEMA_VERSION = 1;
  var META_KEY = 'hs_cloud_meta_v1';      // { userId, shadow:{points,owned}|null, syncedAt, base, dirty }
  var CACHE_KEY = 'hs_cloud_cache_v1';    // last cloud row seen { userId, blob, updated_at }
  var DEVICE_KEY = 'hs_cloud_device_v1';
  var CLIENT_ID_KEY = 'hs_client_id';
  var HS_API = 'https://svsvjhertztdubbhidxf.supabase.co/functions/v1/heapstorm-api';

  // Progress + preferences that follow the account. Session/room keys (hs_room, hs_token_*, hs_table_*,
  // hs_local_game) and the device id itself are deliberately NOT synced.
  var KEYS = ['hs_profile_v1', 'hs_skins_pack_v1', 'hs_3d_characters_v1', 'hs_avatar_id', 'hs_host_table_bg_local',
    'hs_name', 'hs_view_mode', 'hs_speed', 'hs_sr_view', 'hs_instant_draw', 'hs_muted', 'hs_hand_sort'];
  var KEYSET = {}; KEYS.forEach(function (k) { KEYSET[k] = 1; });
  var PREFS = ['hs_name', 'hs_view_mode', 'hs_speed', 'hs_sr_view', 'hs_instant_draw', 'hs_muted', 'hs_hand_sort'];

  var NATIVE_PRICE = { classic: 0, arcane: 100, dragonscale: 150, knight: 150, astrolabe: 200, kraken: 200, sunfire: 250,
    'q-cardback': 100, 'q-lightning': 150, 'q-book': 175, 'q-bloodring': 200, 'q-mimic': 225, slate: 0, crimson: 50, indigo: 50,
    emerald: 50, solar: 75, cyber: 75, underwater: 150, desert: 175, volcanic: 200, void: 250, forest: 300, 'q-belltowers': 175,
    'q-treasure': 200, 'q-cult': 225, 'q-seamonster': 250 };
  var PACK_PRICE = { 'sleeve-cheetah': 60, 'sleeve-leopard': 60, 'sleeve-tiger': 60, 'sleeve-zebra': 60, 'sleeve-cowhide': 60,
    'sleeve-giraffe': 60, 'sleeve-chasing-rgb': 150 };
  var CHAR_PRICE = { 'chibi-rogue': 150, 'chibi-ranger': 150, 'chibi-monk': 200, 'chibi-wizard': 250, 'chibi-cleric': 250 };
  function packPrice(id) { if (id in PACK_PRICE) return PACK_PRICE[id]; return /^(sleeve|animal)-/.test(id) ? 75 : 0; }

  // ---------- raw storage (bypasses our own hooks) ----------
  var LS = window.localStorage;
  var rawGet = Storage.prototype.getItem, rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem;
  function get(k) { try { return rawGet.call(LS, k); } catch (e) { return null; } }
  function set(k, v) { try { rawSet.call(LS, k, String(v)); } catch (e) {} }
  function del(k) { try { rawRemove.call(LS, k); } catch (e) {} }
  function getJSON(k, d) { try { var v = JSON.parse(get(k)); return v == null ? d : v; } catch (e) { return d; } }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function now() { return Date.now(); }

  function deviceId() { var d = get(DEVICE_KEY); if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)); set(DEVICE_KEY, d); } return d; }

  // ---------- session (site account) ----------
  function readSession() {
    var s = getJSON(SB_SESSION_KEY, null);
    if (s && s.currentSession) s = s.currentSession;
    if (!s || !s.access_token || !s.user) return null;
    return s;
  }
  function realUser(s) { return s && s.user && !s.user.is_anonymous ? s.user : null; }
  function writeSession(s) { if (s) set(SB_SESSION_KEY, JSON.stringify(s)); else del(SB_SESSION_KEY); }

  function authFetch(path, body) {
    return fetch(SB_URL + '/auth/v1/' + path, { method: 'POST', headers: { apikey: SB_KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.msg || j.error_description || j.message || j.error || ('Sign-in failed (' + r.status + ')')); e.status = r.status; throw e; } return j; }); });
  }
  var refreshing = null;
  function freshSession() {
    var s = readSession();
    if (!s) return Promise.resolve(null);
    var exp = Number(s.expires_at || 0) * 1000;
    if (exp && exp - now() > 60000) return Promise.resolve(s);
    if (!s.refresh_token) return Promise.resolve(s);
    if (!refreshing) {
      refreshing = authFetch('token?grant_type=refresh_token', { refresh_token: s.refresh_token }).then(function (j) {
        if (j && j.access_token) { if (!j.expires_at && j.expires_in) j.expires_at = Math.floor(now() / 1000) + j.expires_in; writeSession(j); return j; }
        return s;
      }).catch(function () { return readSession(); }).then(function (x) { refreshing = null; return x; });
    }
    return refreshing;
  }

  // ---------- cloud row ----------
  function rest(method, path, body, token, extra) {
    var h = { apikey: SB_KEY, authorization: 'Bearer ' + token, 'content-type': 'application/json' };
    if (extra) Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    return fetch(SB_URL + '/rest/v1/' + path, { method: method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }).then(function (r) {
      return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok) { var err = new Error((j && (j.message || j.msg)) || ('Cloud save error ' + r.status)); err.status = r.status; throw err; } return j; });
    });
  }
  function cloudGet(user, token) {
    return rest('GET', TABLE + '?user_id=eq.' + encodeURIComponent(user.id) + '&select=save_data,updated_at,revision,schema_version', undefined, token)
      .then(function (rows) { return rows && rows[0] ? rows[0] : null; });
  }
  function cloudPut(user, token, blob) {
    return rest('POST', TABLE + '?on_conflict=user_id', { user_id: user.id, save_data: blob, schema_version: SCHEMA_VERSION, device_id: deviceId() }, token,
      { Prefer: 'resolution=merge-duplicates,return=representation' }).then(function (rows) { return rows && rows[0] ? rows[0] : null; });
  }

  // ---------- snapshots ----------
  function snapshotLocal() {
    var kv = {};
    KEYS.forEach(function (k) { var v = get(k); if (v != null) kv[k] = v; });
    return kv;
  }
  function parseJ(v, d) { if (v == null) return d; try { var o = JSON.parse(v); return o == null ? d : o; } catch (e) { return d; } }
  // starter profile owns the free animal prints + Chasing RGB at price 0; those do not count as progress
  var FREE_OWNED = { classic: 1, slate: 1, 'animal-cheetah': 1, 'animal-leopard': 1, 'animal-tiger': 1, 'animal-zebra': 1, 'animal-cowhide': 1, 'animal-giraffe': 1, 'chasing-rgb': 1 };
  function isDefaultKV(kv) {
    var p = parseJ(kv.hs_profile_v1, null);
    if (p && ((Number(p.points) || 0) !== 50 || (p.owned || []).some(function (x) { return !FREE_OWNED[x]; }) || (p.sleeveId && p.sleeveId !== 'classic') || (p.wedgeId && p.wedgeId !== 'slate'))) return false;
    var s = parseJ(kv.hs_skins_pack_v1, null); if (s && ((s.owned || []).length || s.wedge || s.sleeve)) return false;
    var c = parseJ(kv.hs_3d_characters_v1, null);
    // COD-403 marks every portrait-matched 3D character (incl. Meshy roster) as free and may auto-equip one, so only paid
    // characters or ledger purchases count as character progress.
    if (c && ((c.owned || []).some(function (x) { return CHAR_PRICE[x] > 0; }) || (c.ledger && Object.keys(c.ledger).length))) return false;
    if (kv.hs_avatar_id && kv.hs_avatar_id !== 'knight') return false;
    if (kv.hs_host_table_bg_local) return false;
    return true;
  }
  function uniq(a) { var s = [], o = {}; (a || []).forEach(function (x) { if (typeof x === 'string' && !o[x]) { o[x] = 1; s.push(x); } }); return s; }

  // Merge two key/value snapshots. `a` is this device, `b` is the cloud. Neither side loses unlocks.
  function mergeKV(a, b, aT, bT) {
    if (!b) return clone(a);
    if (!a) return clone(b);
    var aNewer = (aT || 0) >= (bT || 0);
    var newer = aNewer ? a : b, older = aNewer ? b : a;
    var out = {};
    var aDef = isDefaultKV(a), bDef = isDefaultKV(b);

    // Storm Points economy: profile points minus the skins-pack + 3D-character ledgers = spendable balance.
    var pa = parseJ(a.hs_profile_v1, null), pb = parseJ(b.hs_profile_v1, null);
    var sa = parseJ(a.hs_skins_pack_v1, null), sb = parseJ(b.hs_skins_pack_v1, null);
    var ca = parseJ(a.hs_3d_characters_v1, null), cb = parseJ(b.hs_3d_characters_v1, null);
    var prof = null;
    if (pa || pb) {
      var P, O;
      if (pa && !pb) { P = pa; O = null; }
      else if (!pa && pb) { P = pb; O = null; }
      else if (aDef !== bDef) { P = aDef ? pb : pa; O = null; }
      else {
        // Both sides have real progress: keep the most recently changed balance (never summed, so points
        // can't be farmed by signing in on several devices). Items only the older side owns are merged in as unlocks.
        P = aNewer ? pa : pb;
      }
     var owned = uniq([].concat((pa && pa.owned) || [], (pb && pb.owned) || [], ['classic', 'slate']));
      var src = aNewer ? [pa, pb] : [pb, pa];
      if (aDef !== bDef) src = aDef ? [pb, pa] : [pa, pb];
      function pickEquip(field, dflt) {
        for (var i = 0; i < src.length; i++) { var v = src[i] && src[i][field]; if (typeof v === 'string' && owned.indexOf(v) >= 0) return v; }
        return dflt;
      }
      prof = { points: Math.max(0, Math.floor(Number(P.points) || 0)), owned: owned, sleeveId: pickEquip('sleeveId', 'classic'), wedgeId: pickEquip('wedgeId', 'slate') };
      out.hs_profile_v1 = JSON.stringify(prof);
    }
    if (sa || sb) {
      var ownedS = uniq([].concat((sa && sa.owned) || [], (sb && sb.owned) || []));
      var spent = 0; ownedS.forEach(function (x) { spent += packPrice(x); });
      spent = Math.max(spent, (sa && Number(sa.spent)) || 0, (sb && Number(sb.spent)) || 0);
      var sn = aNewer ? [sa, sb] : [sb, sa];
      var w = null, sl = null;
      [sn[0], sn[1], sa, sb].forEach(function (s) { if (!s) return; if (w == null && s.wedge) w = s.wedge; if (sl == null && s.sleeve) sl = s.sleeve; });
      // a newer side that explicitly cleared its pack override (null) while owning items keeps null only if neither side has one
      out.hs_skins_pack_v1 = JSON.stringify({ owned: ownedS, spent: Math.floor(spent), wedge: w, sleeve: sl });
    }
    if (ca || cb) {
      var ownedC = uniq([].concat((ca && ca.owned) || [], (cb && cb.owned) || [], ['chibi-warrior']));
      var ledger = {};
      [ca, cb].forEach(function (c) { var l = c && c.ledger && typeof c.ledger === 'object' ? c.ledger : {}; Object.keys(l).forEach(function (id) {
        var e = l[id] || {}; var price = Math.max(0, Math.floor(Number(e.price) || CHAR_PRICE[id] || 0));
        if (!ledger[id]) ledger[id] = { price: price, after: Math.max(0, Math.floor(Number(e.after) || 0)) };
        else ledger[id].after = Math.min(ledger[id].after, Math.max(0, Math.floor(Number(e.after) || 0)));
      }); });
      // characters owned only on the older side and missing a ledger entry still cost points
      var cn = aNewer ? ca : cb, co = aNewer ? cb : ca;
      if (cn && co && aDef === bDef) {
        var cno = {}; (cn.owned || []).forEach(function (x) { cno[x] = 1; });
        (co.owned || []).forEach(function (x) { if (!cno[x] && CHAR_PRICE[x] && !ledger[x]) ledger[x] = { price: CHAR_PRICE[x], after: 0 }; });
      }
      Object.keys(ledger).forEach(function (id) { if (ownedC.indexOf(id) < 0) ownedC.push(id); });
      var eq = null; [aNewer ? ca : cb, aNewer ? cb : ca].forEach(function (c) { if (eq == null && c && typeof c.equipped === 'string' && ownedC.indexOf(c.equipped) >= 0) eq = c.equipped; });
      out.hs_3d_characters_v1 = JSON.stringify({ owned: ownedC, equipped: eq || 'chibi-warrior', ledger: ledger });
    }
    ['hs_avatar_id', 'hs_host_table_bg_local'].concat(PREFS).forEach(function (k) {
      var v = newer[k] != null ? newer[k] : older[k];
      if (k === 'hs_avatar_id' && newer[k] == null && older[k] != null) v = older[k];
      if (v != null) out[k] = v;
    });
    // keep any unknown keys from either side (forward compatibility)
    [newer, older].forEach(function (s) { Object.keys(s).forEach(function (k) { if (!(k in out) && KEYSET[k]) out[k] = s[k]; }); });
    return out;
  }

  function stable(kv) { var o = {}; Object.keys(kv || {}).sort().forEach(function (k) { var v = kv[k]; try { v = JSON.stringify(JSON.parse(v)); } catch (e) {} o[k] = v; }); return JSON.stringify(o); }

  // Write a merged snapshot into localStorage. Returns list of keys whose value changed.
  function applyKV(kv) {
    var changed = [];
    KEYS.forEach(function (k) {
      var cur = get(k);
      if (kv[k] == null) { if (cur != null && k === 'hs_host_table_bg_local') { del(k); changed.push(k); } return; }
      if (cur !== kv[k]) {
        var same = false; try { same = cur != null && JSON.stringify(JSON.parse(cur)) === JSON.stringify(JSON.parse(kv[k])); } catch (e) {}
        if (!same) { set(k, kv[k]); changed.push(k); }
      }
    });
    return changed;
  }

  // ---------- meta ----------
  function meta() { return getJSON(META_KEY, {}) || {}; }
  function setMeta(m) { set(META_KEY, JSON.stringify(m)); }

  // ---------- state ----------
  var state = { status: 'guest', user: null, lastSync: 0, error: null, busy: false };
  var listeners = [];
  function emit() { render(); listeners.forEach(function (f) { try { f(state); } catch (e) {} }); }
  function setStatus(s, err) { state.status = s; state.error = err || null; emit(); }

  function active() { var s = readSession(); var u = realUser(s); var m = meta(); return !!(u && m.userId === u.id); }

  // Reconcile the game's device-keyed server profile (cg_player_profiles, keyed by hs_client_id) with local.
  // Called from the patched bundle when it merges GET /profile. Server deltas (online win rewards, online
  // store buys) are applied on top of the local/cloud balance instead of Math.max, so points spent on
  // another device are not refilled.
  function mergeProfile(E, Q, forceRemote) {
    var owned = uniq([].concat((E && E.owned) || [], (Q && Q.owned) || []));
    if (!active()) {
      return forceRemote ? Object.assign({}, Q, { owned: owned })
        : Object.assign({}, Q, { points: Math.max(E.points, Q.points), owned: owned, sleeveId: E.sleeveId !== 'classic' ? E.sleeveId : Q.sleeveId, wedgeId: E.wedgeId !== 'slate' ? E.wedgeId : Q.wedgeId });
    }
    var m = meta();
    var pts = Math.max(0, Math.floor(Number(E.points) || 0));
    if (m.shadow && typeof m.shadow.points === 'number') {
      pts = Math.max(0, pts + (Math.floor(Number(Q.points) || 0) - m.shadow.points));
      var so = {}; (m.shadow.owned || []).forEach(function (x) { so[x] = 1; });
      (Q.owned || []).forEach(function (x) { if (!so[x] && owned.indexOf(x) < 0) owned.push(x); });
    }
    m.shadow = { points: Math.floor(Number(Q.points) || 0), owned: (Q.owned || []).slice() };
    setMeta(m);
    var sleeve = E.sleeveId, wedge = E.wedgeId;
    var out = Object.assign({}, E, { points: pts, owned: owned, sleeveId: sleeve, wedgeId: wedge });
    schedule(1200);
    return out;
  }

  // Make this device's server profile equal the local profile so online store buys/rewards use the account balance.
  function alignServer() {
    var s = readSession(); var u = realUser(s); if (!u) return Promise.resolve();
    var cid = get(CLIENT_ID_KEY); if (!cid || cid.length < 8) return Promise.resolve();
    var p = getJSON('hs_profile_v1', null) || { points: 50, owned: ['classic', 'slate'], sleeveId: 'classic', wedgeId: 'slate' };
    return freshSession().then(function (fs) {
      if (!fs) return;
      return fetch(HS_API + '/cloud/profile', { method: 'POST', headers: { 'content-type': 'application/json', 'x-paige-token': fs.access_token },
        body: JSON.stringify({ clientId: cid, profile: { points: p.points, owned: p.owned, sleeveId: p.sleeveId, wedgeId: p.wedgeId } }) })
        .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
          if (!r.ok || !j || !j.profile) return;
          var m = meta(); m.shadow = { points: Math.floor(Number(j.profile.points) || 0), owned: (j.profile.owned || []).slice() }; setMeta(m);
        }); });
    }).catch(function () {});
  }

  // ---------- sync ----------
  var timer = null, syncing = null, again = false;
  function schedule(ms) {
    if (!active()) return;
    clearTimeout(timer);
    timer = setTimeout(function () { sync('change'); }, ms == null ? 2500 : ms);
  }
  function sync(reason) {
    if (syncing) { again = true; return syncing; }
    var s0 = readSession(); var u = realUser(s0);
    if (!u) return Promise.resolve();
    setStatus('syncing');
    syncing = freshSession().then(function (s) {
      if (!s) throw new Error('Not signed in');
      return cloudGet(u, s.access_token).then(function (row) {
        var m = meta();
        var local = snapshotLocal();
        var merged = local;
        if (row && row.save_data && row.save_data.kv) {
          var cloud = row.save_data.kv;
          var cloudT = Date.parse(row.save_data.savedAt || row.updated_at) || 0;
          var base = m.base || null;
          var cachedRow = getJSON(CACHE_KEY, null);
          if (cachedRow && cachedRow.userId === u.id && cachedRow.blob && cachedRow.blob.kv) base = stable(cachedRow.blob.kv);
          if (base && stable(cloud) === base) merged = local;            // cloud unchanged since our last sync
          else if (base && stable(local) === base) merged = cloud;      // only the cloud changed
          else merged = mergeKV(local, cloud, m.localAt || 0, cloudT);
        }
        var changed = applyKV(merged);
        var blob = { schema_version: SCHEMA_VERSION, savedAt: new Date().toISOString(), device: deviceId(), kv: snapshotLocal(),
          clientId: get(CLIENT_ID_KEY) || null };
        var needWrite = !row || stable((row.save_data && row.save_data.kv) || {}) !== stable(blob.kv);
        var p = needWrite ? cloudPut(u, s.access_token, blob) : Promise.resolve(row);
        return p.then(function (saved) {
          m = meta();
          m.userId = u.id; m.base = stable(blob.kv); m.syncedAt = now(); m.dirty = false;
          if (saved && saved.updated_at) m.cloudAt = saved.updated_at;
          setMeta(m);
          set(CACHE_KEY, JSON.stringify({ userId: u.id, blob: blob, updated_at: (saved && saved.updated_at) || null }));
          state.lastSync = m.syncedAt;
          return alignServer().then(function () {
            setStatus('synced');
            if (changed.length) afterRestore(changed);
          });
        });
      });
    }).catch(function (e) {
      setStatus(navigator.onLine === false ? 'offline' : 'error', e && e.message);
    }).then(function () {
      syncing = null;
      if (again) { again = false; schedule(800); }
    });
    return syncing;
  }

  // The app + add-ons read localStorage at boot, so when a sync changed visible progress we reload once
  // (never mid-match: reload is deferred until the player is back on a menu screen).
  var reloadPending = false;
  function inMatch() { return !!document.querySelector('.app.game'); }
  function afterRestore(changed) {
    try { window.dispatchEvent(new CustomEvent('hs-cloud-restored', { detail: { changed: changed } })); } catch (e) {}
    if (sessionStorage.getItem('hs_cloud_reloaded') === stable(snapshotLocal())) return;
    reloadPending = true;
    tryReload();
  }
  function tryReload() {
    if (!reloadPending || inMatch()) return;
    reloadPending = false;
    try { sessionStorage.setItem('hs_cloud_reloaded', stable(snapshotLocal())); } catch (e) {}
    location.reload();
  }

  // Fast boot: if signed in and we cached this account's cloud copy, and nothing local changed since the last
  // sync, apply the cached copy synchronously before the app scripts read localStorage.
  (function fastBoot() {
    var u = realUser(readSession()); var m = meta();
    if (!u) return;
    var c = getJSON(CACHE_KEY, null);
    if (m.userId === u.id && c && c.userId === u.id && c.blob && c.blob.kv && m.base && stable(snapshotLocal()) === m.base) applyKV(c.blob.kv);
  })();

  // Called after an interactive sign-in (or when a different account signs in on this device).
  function onSignedIn(u, interactive) {
    var m = meta();
    setStatus('syncing');
    return freshSession().then(function (s) {
      return cloudGet(u, s.access_token).then(function (row) {
        var local = snapshotLocal();
        var merged = local;
        var cloudClient = null;
        if (row && row.save_data && row.save_data.kv) {
          var cloudT = Date.parse(row.save_data.savedAt || row.updated_at) || 0;
          merged = mergeKV(local, row.save_data.kv, m.localAt || 0, cloudT);
          cloudClient = row.save_data.clientId || null;
        }
        var changed = applyKV(merged);
        // Leaderboard stats live server-side under the device id. A fresh device adopts the account's device id
        // so online stats follow the account too; a device with its own progress keeps its id (documented limit).
        if (cloudClient && cloudClient !== get(CLIENT_ID_KEY) && isDefaultKV(local)) { set(CLIENT_ID_KEY, cloudClient); changed.push(CLIENT_ID_KEY); }
        m = meta(); m.userId = u.id; m.shadow = null; m.base = null; m.dirty = true; setMeta(m);
        state.user = u;
        if (changed.length) { try { sessionStorage.removeItem('hs_cloud_reloaded'); } catch (e) {} }
        return sync('signin').then(function () { if (changed.length) afterRestore(changed); });
      });
    }).catch(function (e) { setStatus('error', e && e.message); });
  }

  // ---------- storage hooks ----------
  var applying = false;
  Storage.prototype.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === LS) onKeyWrite(String(k));
  };
  Storage.prototype.removeItem = function (k) {
    rawRemove.call(this, k);
    if (this === LS) onKeyWrite(String(k));
  };
  function onKeyWrite(k) {
    if (KEYSET[k]) {
      var m = meta(); m.localAt = now(); m.dirty = true; setMeta(m);
      schedule(k === 'hs_profile_v1' ? 1200 : 2500);
    } else if (k === SB_SESSION_KEY) {
      setTimeout(checkAccount, 0);
    }
  }
  window.addEventListener('storage', function (e) {
    if (e.key === SB_SESSION_KEY) checkAccount();
    else if (e.key && KEYSET[e.key]) schedule(2500);
  });

  var knownUserId = null;
  function checkAccount() {
    var u = realUser(readSession());
    var id = u ? u.id : null;
    if (id === knownUserId) return;
    var prev = knownUserId; knownUserId = id;
    if (!u) { state.user = null; setStatus('guest'); return; }
    state.user = u;
    var m = meta();
    if (m.userId === u.id && prev === null && !m.pendingSignin) { sync('boot'); return; }
    onSignedIn(u, true);
  }

  // ---------- auth actions ----------
  function signIn(email, password) {
    return authFetch('token?grant_type=password', { email: email, password: password }).then(function (j) {
      if (!j.expires_at && j.expires_in) j.expires_at = Math.floor(now() / 1000) + j.expires_in;
      var m = meta(); m.pendingSignin = false; setMeta(m);
      writeSession(j); checkAccount();
      return j;
    });
  }
  function signUp(email, password) {
    return authFetch('signup', { email: email, password: password }).then(function (j) {
      if (j && j.access_token) { if (!j.expires_at && j.expires_in) j.expires_at = Math.floor(now() / 1000) + j.expires_in; writeSession(j); checkAccount(); return { signedIn: true }; }
      return { signedIn: false, confirm: true };
    });
  }
  function signOut() {
    var s = readSession();
    var done = function () {
      // push anything pending first is handled by caller; local progress stays on this device as a guest cache
      writeSession(null);
      var m = meta(); m.userId = null; m.shadow = null; m.base = null; setMeta(m);
      knownUserId = null; state.user = null; setStatus('guest');
    };
    var pre = active() ? sync('signout') : Promise.resolve();
    return pre.then(function () {
      if (s && s.access_token) return fetch(SB_URL + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: SB_KEY, authorization: 'Bearer ' + s.access_token } }).catch(function () {});
    }).then(done, done);
  }

  // ---------- UI ----------
  var btn = null, panel = null;
  function ago(t) {
    if (!t) return '';
    var s = Math.round((now() - t) / 1000);
    if (s < 10) return 'just now';
    if (s < 60) return s + 's ago';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  function statusText() {
    switch (state.status) {
      case 'syncing': return '☁ Syncing…';
      case 'synced': return '☁ Cloud synced' + (state.lastSync ? ' · ' + ago(state.lastSync) : '');
      case 'offline': return '☁ Offline · will sync later';
      case 'error': return '☁ Sync paused · will retry';
      default: return '☁ Not signed in · saved on this device';
    }
  }
  function ensureButton() {
    var nav = document.querySelector('header.top nav');
    var inGame = inMatch();
    if (!nav || inGame) { if (btn) btn.hidden = true; return; }
    if (!btn || !btn.isConnected) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'hs-cloud-btn'; btn.id = 'hs-cloud-btn';
      btn.addEventListener('click', function () { openPanel(); });
    }
    if (btn.parentNode !== nav) nav.insertBefore(btn, nav.firstChild);
    btn.hidden = false;
    var u = state.user;
    btn.textContent = u ? (state.status === 'synced' ? '☁' : state.status === 'syncing' ? '☁…' : '☁!') + ' Account' : '☁ Sign in';
    btn.title = u ? statusText() : 'Sign in to sync progress across devices';
    btn.dataset.status = state.status;
  }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { e.appendChild(c); });
    return e;
  }
  function openPanel() {
    closePanel();
    panel = h('div', { class: 'modal hs-cloud-modal', id: 'hs-cloud-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Account and cloud saves' });
    var box = h('div', { class: 'panel hs-cloud-panel' });
    panel.appendChild(box);
    panel.addEventListener('click', function (e) { if (e.target === panel) closePanel(); });
    document.body.appendChild(panel);
    renderPanel();
  }
  function closePanel() { if (panel) { panel.remove(); panel = null; } }
  function renderPanel() {
    if (!panel) return;
    var box = panel.firstChild; box.innerHTML = '';
    var u = realUser(readSession());
    box.appendChild(h('button', { class: 'hs-cloud-x', type: 'button', 'aria-label': 'Close', text: 'X' }));
    box.querySelector('.hs-cloud-x').addEventListener('click', closePanel);
    box.appendChild(h('h2', { text: u ? 'Your account' : 'Sign in to sync' }));
    if (u) {
      box.appendChild(h('p', { class: 'hs-cloud-email', text: u.email || 'Signed in' }));
      var st = h('p', { class: 'hs-cloud-status', id: 'hs-cloud-status', text: statusText() }); st.dataset.status = state.status; box.appendChild(st);
      box.appendChild(h('p', { class: 'muted hs-cloud-note', text: 'Storm Points, unlocks, equipped sleeves, table styles, characters, portraits and settings follow this account on every device.' }));
      var row = h('div', { class: 'hs-cloud-row' });
      var nowBtn = h('button', { type: 'button', text: 'Sync now' }); nowBtn.addEventListener('click', function () { sync('manual'); });
      var outBtn = h('button', { type: 'button', class: 'alt', text: 'Sign out' }); outBtn.addEventListener('click', function () { signOut().then(renderPanel); });
      row.appendChild(nowBtn); row.appendChild(outBtn); box.appendChild(row);
    } else {
      box.appendChild(h('p', { class: 'muted hs-cloud-note', text: 'Use your Paige Games account. Progress on this device is merged into your account, never wiped.' }));
      var form = h('form', { class: 'hs-cloud-form' });
      var em = h('input', { type: 'email', name: 'email', placeholder: 'Email', autocomplete: 'email', required: '', 'aria-label': 'Email' });
      var pw = h('input', { type: 'password', name: 'password', placeholder: 'Password', autocomplete: 'current-password', required: '', minlength: '6', 'aria-label': 'Password' });
      var msg = h('p', { class: 'hs-cloud-msg', id: 'hs-cloud-msg', role: 'status' });
      var row = h('div', { class: 'hs-cloud-row' });
      var inB = h('button', { type: 'submit', text: 'Sign in' });
      var upB = h('button', { type: 'button', class: 'alt', text: 'Create account' });
      row.appendChild(inB); row.appendChild(upB);
      form.appendChild(em); form.appendChild(pw); form.appendChild(row); form.appendChild(msg);
      form.addEventListener('submit', function (e) {
        e.preventDefault(); msg.textContent = 'Signing in…';
        signIn(em.value.trim(), pw.value).then(function () { renderPanel(); }).catch(function (err) { msg.textContent = err.message; msg.classList.add('err'); });
      });
      upB.addEventListener('click', function () {
        if (!em.value.trim() || pw.value.length < 8) { msg.textContent = 'Enter an email and a password of at least 8 characters.'; return; }
        msg.textContent = 'Creating account…';
        signUp(em.value.trim(), pw.value).then(function (r) { if (r.signedIn) renderPanel(); else msg.textContent = 'Check your email to confirm your account, then sign in.'; }).catch(function (err) { msg.textContent = err.message; });
      });
      box.appendChild(form);
      var g = h('a', { class: 'hs-cloud-portal', href: '/portal.html', text: 'Prefer Google? Sign in on the site portal, then come back here.' });
      box.appendChild(g);
    }
  }
  function render() {
    ensureButton();
    if (panel) { var st = panel.querySelector('#hs-cloud-status'); if (st) { st.textContent = statusText(); st.dataset.status = state.status; } }
  }

  function boot() {
    var pending = false;
    new MutationObserver(function () { if (pending) return; pending = true; requestAnimationFrame(function () { pending = false; ensureButton(); tryReload(); }); })
      .observe(document.documentElement, { childList: true, subtree: true });
    ensureButton();
    knownUserId = null;
    checkAccount();
    setInterval(function () { if (active() && document.visibilityState === 'visible') sync('interval'); render(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && active() && meta().dirty) sync('hide'); });
    window.addEventListener('pagehide', function () { if (active() && meta().dirty) sync('hide'); });
    window.addEventListener('online', function () { if (active()) sync('online'); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.HeapstormCloud = {
    active: active, mergeProfile: mergeProfile, sync: function () { return sync('api'); }, mergeKV: mergeKV,
    state: function () { return clone(state); }, snapshot: snapshotLocal, keys: KEYS.slice(),
    signIn: signIn, signOut: signOut, open: openPanel
  };
})();
