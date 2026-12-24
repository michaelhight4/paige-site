// Local test doubles: a static file server for the site, plus an in-memory stand-in for the online
// room API and the realtime socket. Nothing here (or in the QA run) ever contacts a live service.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { HEAPSTORM_DIR } from './engine.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };

export function serveSite(port) {
  const root = path.dirname(HEAPSTORM_DIR);
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok, bad) => { server.once('error', bad); server.listen(port, '127.0.0.1', () => ok(server)); });
}

/** In-memory rooms driven by the shipped engine. `log` records every API call for assertions. */
export class MockOnline {
  constructor(engine) { this.engine = engine; this.rooms = new Map(); this.log = []; this.sockets = new Set(); this.failNext = 0; this.failWhen = null; }
  store() {
    const { rooms } = this;
    return {
      exists: async c => rooms.has(c),
      load: async c => (rooms.has(c) ? structuredClone(rooms.get(c)) : null),
      save: async (r, rev) => {
        const cur = rooms.get(r.code);
        if (cur && rev !== null && (cur.rev ?? 0) !== rev) return false;
        rooms.set(r.code, structuredClone(r));
        this.dbChange(r.code);
        return true;
      },
      leaderboard: async () => null, saveLeaderboard: async () => {},
    };
  }
  decorate(out) {
    const room = out?.room && this.rooms.get(out.room.code);
    if (!room) return out;
    for (const s of out.seats ?? []) s.botSub = !!room.seats.find(z => z.id === s.id)?.botSub;
    out.room.hostTableBg = room.hostTableBg ?? null;
    return out;
  }
  async handle(method, pathname, query, body) {
    const parts = pathname.replace(/^\/+/, '').split('/');
    const op = parts.slice(2).join('/');
    this.log.push({ at: Date.now(), method, op: op || parts[0], code: parts[1], body });
    const code = parts[1], room = this.rooms.get(code);
    if (parts[0] === 'leaderboard') return [];
    if (op === 'disconnect') { // a present player reports that another seat dropped
      const s = room?.seats.find(z => z.id === body.targetSeatId);
      if (s && !s.bot) { s.bot = true; s.botSub = true; room.rev++; this.dbChange(code); }
      return this.decorate(await this.engine.api(this.store(), { method: 'GET', path: `/rooms/${code}/me`, body: {}, query: { token: body.token } }));
    }
    if (op === 'hostbg') { room.hostTableBg = body.hostTableBg; room.rev++; this.dbChange(code); return this.decorate(await this.engine.api(this.store(), { method: 'GET', path: `/rooms/${code}/me`, body: {}, query: { token: body.token } })); }
    if (op === 'join' && room) { // the owner coming back takes the seat over from the substitute
      const key = createHash('sha256').update('heapstorm:' + body.clientId).digest('hex').slice(0, 32);
      const s = room.seats.find(z => z.botSub && z.playerKey === key);
      if (s) { s.bot = false; s.botSub = false; }
    }
    return this.decorate(await this.engine.api(this.store(), { method, path: pathname, body, query }));
  }
  async route(route) {
    const req = route.request(), url = new URL(req.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const p = url.pathname.replace(/^\/functions\/v1\/heapstorm-api/, '');
    let status = 200, out;
    if (this.failWhen?.(p)) { status = 503; out = { error: 'mock outage' }; }
    else try { out = await this.handle(req.method(), p, Object.fromEntries(url.searchParams), req.postDataJSON() ?? {}); }
    catch (e) { status = e.status ?? 400; out = { error: e.message }; }
    await route.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(out) }).catch(() => {});
  }
  // ---- realtime (Phoenix protocol, array or object framing) ----
  socket(ws) {
    const c = { ws, topic: null, joinRef: null, arr: true, meta: null, ref: 'p' + Math.random().toString(36).slice(2), bindings: [] };
    this.sockets.add(c);
    const reply = (ref, response) => this.push(c, 'phx_reply', { status: 'ok', response }, ref);
    ws.onMessage(raw => {
      if (typeof raw !== 'string') { // binary "user broadcast push" frame: 7 length bytes, 5 strings, JSON payload
        const len = [...raw.subarray(1, 6)], payload = JSON.parse(raw.subarray(7 + len.reduce((a, b) => a + b, 0)).toString());
        const event = raw.subarray(7 + len[0] + len[1] + len[2]).subarray(0, len[3]).toString();
        for (const o of this.sockets) if (o !== c && o.topic === c.topic) this.push(o, 'broadcast', { type: 'broadcast', event, payload });
        return;
      }
      const m = JSON.parse(raw); c.arr = Array.isArray(m);
      const [joinRef, ref, topic, event, payload] = c.arr ? m : [m.join_ref, m.ref, m.topic, m.event, m.payload];
      if (event === 'heartbeat') return ws.send(JSON.stringify(c.arr ? [null, ref, 'phoenix', 'phx_reply', { status: 'ok', response: {} }] : { topic: 'phoenix', event: 'phx_reply', ref, payload: { status: 'ok', response: {} } }));
      if (event === 'phx_join') {
        c.topic = topic; c.joinRef = joinRef;
        c.bindings = (payload.config?.postgres_changes ?? []).map((b, i) => ({ ...b, id: i + 1 }));
        reply(ref, { postgres_changes: c.bindings });
        return this.push(c, 'presence_state', this.state(topic));
      }
      if (event === 'phx_leave') { reply(ref, {}); return this.dropPresence(c); }
      if (event === 'presence' && payload.event === 'track') {
        const old = c.meta; c.meta = { ...payload.payload, phx_ref: Math.random().toString(36).slice(2) };
        reply(ref, {});
        return this.toTopic(c.topic, 'presence_diff', { joins: { [c.ref]: { metas: [c.meta] } }, leaves: old ? { [c.ref]: { metas: [old] } } : {} });
      }
      if (event === 'broadcast') { for (const o of this.sockets) if (o !== c && o.topic === c.topic) this.push(o, 'broadcast', payload); }
      reply(ref, {});
    });
    ws.onClose(() => { this.dropPresence(c); this.sockets.delete(c); });
  }
  push(c, event, payload, ref = null) { try { c.ws.send(JSON.stringify(c.arr ? [c.joinRef, ref, c.topic, event, payload] : { topic: c.topic, event, payload, ref })); } catch {} }
  toTopic(topic, event, payload) { for (const o of this.sockets) if (o.topic === topic) this.push(o, event, payload); }
  state(topic) { const s = {}; for (const o of this.sockets) if (o.topic === topic && o.meta) s[o.ref] = { metas: [o.meta] }; return s; }
  dropPresence(c) { if (!c.meta) return; const m = c.meta; c.meta = null; this.toTopic(c.topic, 'presence_diff', { joins: {}, leaves: { [c.ref]: { metas: [m] } } }); }
  /** Second connection of a seat that then vanishes (e.g. the old socket of a refreshed phone timing out). */
  ghost(code, seatId, ms) {
    const topic = [...this.sockets].find(s => s.topic?.endsWith('-' + code))?.topic, ref = 'ghost' + Math.random(), meta = { seatId, phx_ref: ref };
    this.toTopic(topic, 'presence_diff', { joins: { [ref]: { metas: [meta] } }, leaves: {} });
    setTimeout(() => this.toTopic(topic, 'presence_diff', { joins: {}, leaves: { [ref]: { metas: [meta] } } }), ms);
  }
  dbChange(code) {
    for (const c of this.sockets) if (c.topic?.endsWith('-' + code) && c.bindings.length)
      this.push(c, 'postgres_changes', { ids: [c.bindings[0].id], data: { type: 'UPDATE', schema: 'public', table: 'cg_game_state', commit_timestamp: new Date().toISOString(), columns: [], record: {}, old_record: {}, errors: null } });
  }
}
