// Heapstorm production API: Supabase Edge Function. Authoritative rules, cg_* tables for storage + Realtime.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.8';
import { handle, HttpError, playerKeyFor, type Room, type Store } from './rooms.ts';
import { normalizeProfile, type PlayerProfile } from './store.ts';
import { RuleError } from './engine.ts';
import { clientInfo, configPayload, readAppVersions } from './version.ts';
import { cronSecretOk, rpcAutoApi, runAutoTick } from './autotourney.ts';

const sb: SupabaseClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-paige-token, x-heapstorm-version, x-heapstorm-platform',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<T> {
  const { data, error } = await p; if (error) throw new Error(what + ': ' + error.message); return data;
}

// The tournament database (hst_*). Same project unless HST_SUPABASE_URL / HST_SERVICE_ROLE_KEY point elsewhere.
let hstClient: SupabaseClient | null = null;
async function hstRpc(fn: string, args: Record<string, unknown>): Promise<unknown> {
  hstClient ??= createClient(Deno.env.get('HST_SUPABASE_URL') || Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('HST_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await hstClient.rpc(fn, args);
  if (error) throw new Error(fn + ': ' + error.message);
  return data;
}

type SecretState = { room?: Room; game?: unknown; lastHandScore?: number; recordedHand?: number; rev?: number };

const store: Store = {
  // Read on every request so a changed secret applies without a redeploy.
  appVersions() { return readAppVersions(name => Deno.env.get(name)); },
  async exists(code) {
    return !!(await must(sb.from('cg_rooms').select('code').eq('code', code).maybeSingle(), 'exists'));
  },
  async load(code) {
    const roomRow = await must(sb.from('cg_rooms').select('code').eq('code', code).maybeSingle(), 'load room');
    if (!roomRow) return null;
    const sec = await must(sb.from('cg_game_secrets').select('engine_state').eq('room_code', code).maybeSingle(), 'load secrets') as { engine_state: SecretState } | null;
    const es = sec?.engine_state;
    if (es?.room) { const r = es.room; r.rev = es.rev ?? r.rev ?? 0; return r; }
    // room row without edge-function state (e.g. old LAN prototype room)
    return null;
  },
  async save(room, expectRev) {
    const g = room.game; const now = new Date().toISOString();
    const everyone = [...room.seats, ...room.spectators];
    const host = room.seats.find(s => s.id === room.hostId);
    const rev = room.rev ?? 0;
    const secretRow = {
      room_code: room.code, draw_pile: g?.drawPile ?? [], discard_pile: g?.discard ?? [], set_aside: g?.setAside ?? [],
      engine_state: { room, rev }, updated_at: now,
    };
    if (expectRev === null) {
      const ins = await sb.from('cg_rooms').insert({ code: room.code, host_player_id: room.hostId, host_name: host?.name ?? '?', status: room.status, hand_number: room.handNumber, updated_at: now });
      if (ins.error) return false;
      await must(sb.from('cg_game_secrets').insert(secretRow), 'secrets insert');
    } else {
      // compare-and-swap on the revision stored inside engine_state
      let q = sb.from('cg_game_secrets').update(secretRow).eq('room_code', room.code);
      q = expectRev === 0 ? q.or('engine_state->>rev.is.null,engine_state->>rev.eq.0') : q.eq('engine_state->>rev', String(expectRev));
      const upd = await q.select('room_code');
      if (upd.error) throw new Error('secrets cas: ' + upd.error.message);
      if (!upd.data || upd.data.length === 0) return false;
      await must(sb.from('cg_rooms').update({ host_player_id: room.hostId, host_name: host?.name ?? '?', status: room.status, hand_number: room.handNumber, updated_at: now }).eq('code', room.code), 'rooms');
    }
    // players: remove seats that left, then upsert
    const ids = everyone.map(s => s.id);
    const existing = await must(sb.from('cg_players').select('id').eq('room_code', room.code), 'players list') as { id: string }[];
    const gone = existing.map(p => p.id).filter(id => !ids.includes(id));
    if (gone.length) await must(sb.from('cg_players').delete().in('id', gone), 'players delete');
    if (everyone.length) {
      await must(sb.from('cg_players').upsert(everyone.map(s => {
        const gp = g?.players.find(p => p.id === s.id);
        return { id: s.id, room_code: room.code, name: s.name, seat: s.spectator ? 100 + room.spectators.indexOf(s) : s.seat, player_key: s.playerKey, hand_count: gp?.hand.length ?? 0, is_out: gp?.out ?? false, called_last: gp?.calledLast ?? false, score: s.score, wins: s.wins };
      })), 'players');
      await must(sb.from('cg_player_hands').upsert(everyone.map(s => ({ player_id: s.id, room_code: room.code, token_hash: s.tokenHash, hand: g?.players.find(p => p.id === s.id)?.hand ?? [], updated_at: now }))), 'hands');
    }
    const pv = g ? (await import('./engine.ts')).publicView(g) : null;
    // public state last: its Realtime change event tells every client to refresh
    await must(sb.from('cg_game_state').upsert({
      room_code: room.code, version: (pv?.version ?? 0) + room.handNumber * 100000 + rev + room.botTick,
      phase: room.status === 'lobby' ? 'lobby' : pv?.phase ?? room.status,
      turn_order: room.seats.map(s => s.id), current_player_id: pv?.current ?? null, direction: pv?.direction ?? 1,
      top_card: pv?.top ?? null, active_color: pv?.activeColor ?? null, discard_count: pv?.discardCount ?? 0, draw_count: pv?.drawCount ?? 0,
      pending_draw: pv?.pendingDraw ?? 0, pending_min: pv?.pendingMin ?? 0, last_event: pv?.log.at(-1) ?? 'Waiting in lobby', winner_player_id: pv?.winner ?? null, updated_at: now,
    }), 'state');
    return true;
  },
  async listLobbyCodes() {
    // COD-441: candidate rooms for the Public Lobbies browser (visibility itself lives in the private room state)
    const since = new Date(Date.now() - 30 * 60_000).toISOString();
    const rows = await must(sb.from('cg_rooms').select('code').eq('status', 'lobby').gte('updated_at', since).order('updated_at', { ascending: false }).limit(60), 'list lobbies') as { code: string }[];
    return rows.map(r => r.code);
  },
  async leaderboard(key) {
    return await must(sb.from('cg_leaderboard').select('wins, points, games_played, knockouts').eq('player_key', key).maybeSingle(), 'lb read') as never;
  },
  async saveLeaderboard(row) { await must(sb.from('cg_leaderboard').upsert(row), 'lb write'); },
  async loadProfile(key) {
    const row = await must(sb.from('cg_player_profiles').select('store_points, owned_items, equipped_sleeve, equipped_wedge').eq('player_key', key).maybeSingle(), 'profile read') as { store_points: number; owned_items: string[]; equipped_sleeve: string; equipped_wedge: string } | null;
    if (!row) return null;
    return { points: row.store_points, owned: row.owned_items ?? ['classic', 'slate'], sleeveId: row.equipped_sleeve ?? 'classic', wedgeId: row.equipped_wedge ?? 'slate' };
  },
  async saveProfile(key, name, profile) {
    await must(sb.from('cg_player_profiles').upsert({
      player_key: key,
      display_name: name || 'Player',
      store_points: profile.points,
      owned_items: profile.owned,
      equipped_sleeve: profile.sleeveId,
      equipped_wedge: profile.wedgeId,
      updated_at: new Date().toISOString(),
    }), 'profile write');
  },
};


// ---- COD-404: account cloud saves. The device-keyed store profile (cg_player_profiles) is aligned with the
// signed-in player's local/cloud profile so online store buys and online win rewards use the account balance.
// The caller must present a valid Paige Games (site) access token for a non-anonymous account.
const PAIGE_URL = 'https://kjdubkeowcyuoazvpoyt.supabase.co';
const PAIGE_KEY = 'sb_publishable_NZC6vzmXDYRLnRh2vDHWAg_VCDi3FQc';
async function paigeUser(token: string): Promise<string | null> {
  if (!token || token.length < 20) return null;
  try {
    const r = await fetch(PAIGE_URL + '/auth/v1/user', { headers: { apikey: PAIGE_KEY, authorization: 'Bearer ' + token } });
    if (!r.ok) return null;
    const u = await r.json();
    if (!u || typeof u.id !== 'string' || u.is_anonymous) return null;
    return u.id;
  } catch { return null; }
}
function cleanProfileInput(p: unknown): PlayerProfile {
  const o = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
  const n = normalizeProfile({ points: o.points, owned: o.owned, sleeveId: o.sleeveId, wedgeId: o.wedgeId } as Partial<PlayerProfile>);
  return { ...n, points: Math.min(n.points, 10_000_000), owned: n.owned.filter(x => typeof x === 'string' && x.length <= 80).slice(0, 500) };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const url = new URL(req.url);
    let path = url.pathname.replace(/^\/functions\/v1/, '').replace(/^\/heapstorm-api/, '');
    const headers: Record<string, string> = {};
    for (const h of ['x-heapstorm-version', 'x-heapstorm-platform']) { const v = req.headers.get(h); if (v) headers[h] = v; }
    const query: Record<string, string> = {}; url.searchParams.forEach((v, k) => { query[k] = v; });
    if (path === '' || path === '/') return json(configPayload(readAppVersions(name => Deno.env.get(name)), clientInfo({}, query, headers)));
    if (path.replace(/\/$/, '') === '/leaderboard') {
      const rows = await must(sb.from('cg_leaderboard').select('display_name, wins, points, games_played, knockouts, updated_at').order('wins', { ascending: false }).order('points', { ascending: false }).limit(50), 'leaderboard');
      return json(rows);
    }
    // Auto tournaments: pg_cron on the tournament database calls this every minute.
    if (path.replace(/\/$/, '') === '/cron/auto-tournaments' && req.method === 'POST') {
      if (!cronSecretOk(Deno.env.get('HST_AUTO_CRON_SECRET'), req.headers.get('x-cron-secret'))) return json({ error: 'forbidden' }, 403);
      const report = await runAutoTick(rpcAutoApi(hstRpc));
      if (report.errors.length) console.error('auto tournaments', report.errors);
      return json(report);
    }
    // The next auto tournament and the last one's result, for the website's card. Empty when the tournament database can't be reached.
    if (path.replace(/\/$/, '') === '/tournaments/next') {
      try {
        const [next, last] = await Promise.all([hstRpc('hst_next_auto_tournament', {}), hstRpc('hst_last_auto_result', {})]);
        return json({ next: next ?? null, last: last ?? null });
      } catch (e) { console.error('next tournament', e); return json({ next: null, last: null }); }
    }
    if (path.replace(/\/$/, '') === '/cloud/profile' && req.method === 'POST') {
      const uid = await paigeUser(req.headers.get('x-paige-token') ?? '');
      if (!uid) return json({ error: 'Sign in to sync cloud saves' }, 401);
      const body = await req.json().catch(() => ({})) as { clientId?: unknown; profile?: unknown };
      const clientId = String(body.clientId ?? '');
      if (clientId.length < 8 || clientId.length > 100) return json({ error: 'clientId required' }, 400);
      const key = await playerKeyFor(clientId);
      const profile = cleanProfileInput(body.profile);
      const prev = await must(sb.from('cg_player_profiles').select('display_name').eq('player_key', key).maybeSingle(), 'profile name') as { display_name: string } | null;
      await store.saveProfile!(key, prev?.display_name ?? 'Player', profile);
      return json({ ok: true, profile });
    }
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const out = await handle(store, { method: req.method, path, query, body, headers });
    return json(out);
  } catch (e) {
    const status = e instanceof HttpError ? e.status : e instanceof RuleError ? 400 : 500;
    if (status === 500) console.error('heapstorm-api error', e);
    const extra = e instanceof HttpError && e.code ? { code: e.code, ...(e.detail ?? {}) } : {};
    return json({ error: (e as Error).message ?? 'Server error', ...extra }, status);
  }
});
