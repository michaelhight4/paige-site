/* Heapstorm: No Quarter — early Supabase Realtime room-socket tap (COD-430 / COD-432).
 *
 * Loaded synchronously in index.html BEFORE the app bundle, so it sees the room WebSocket being created
 * and the phx_join frame even when the 3D modules load later (e.g. a refresh straight back into a room).
 *
 * Supabase realtime-js in this bundle defaults to protocol vsn=2.0.0, whose frames are JSON arrays
 *   [join_ref, ref, topic, event, payload]
 * (vsn 1.0.0 uses objects {join_ref, ref, topic, event, payload}). Room topics are "realtime:heapstorm-<CODE>".
 * A broadcast sent by a client is { type: 'broadcast', event: <name>, payload: {...} } with phoenix event
 * "broadcast"; the server relays it to the other clients in the same shape.
 *
 * Exposes window.__hsRT:
 *   .ws, .topic, .joinRef, .vsn        the live room socket (captured from ANY room frame, sent or received)
 *   .send(event, payload)             send a broadcast event on the room channel
 *   .on(fn)                           fn(eventName, body, frame) for every broadcast relayed on the room channel
 *   .onJoin(fn)                       fn(topic) whenever the room channel joins / becomes ready
 *   .debug()                          diagnostics
 */
(function () {
  'use strict';
  if (window.__hsRT) return;
  var RT = window.__hsRT = { ws: null, topic: null, joinRef: null, vsn: null, handlers: [], joinHandlers: [], sent: 0, recv: 0, seen: [] };
  var ROOM = 'realtime:heapstorm-';
  var NativeWS = window.WebSocket;
  if (!NativeWS) return;
  var nativeSend = NativeWS.prototype.send;

  function parse(data) {
    if (typeof data !== 'string') {
      if (data instanceof ArrayBuffer) { try { data = new TextDecoder().decode(data); } catch (e) { return null; } }
      else return null;
    }
    if (data.indexOf(ROOM) === -1) return null;
    var m; try { m = JSON.parse(data); } catch (e) { return null; }
    if (Array.isArray(m)) return { vsn: '2', joinRef: m[0], ref: m[1], topic: m[2], event: m[3], payload: m[4] };
    if (m && typeof m === 'object') return { vsn: '1', joinRef: m.join_ref, ref: m.ref, topic: m.topic, event: m.event, payload: m.payload };
    return null;
  }
  function isRoom(f) { return !!(f && typeof f.topic === 'string' && f.topic.indexOf(ROOM) === 0); }

  function fireJoin(topic) {
    RT.joinHandlers.slice().forEach(function (fn) { try { fn(topic); } catch (e) { console.warn('[heapstorm-rt] join handler failed', e); } });
  }

  function watch(ws) {
    if (!ws || ws.__hsRTWatched) return;
    ws.__hsRTWatched = true;
    try {
      ws.addEventListener('message', function (ev) {
        var d = ev.data;
        if (typeof Blob !== 'undefined' && d instanceof Blob) { d.text().then(function (t) { onIncoming(ws, t); }).catch(function () {}); return; }
        onIncoming(ws, d);
      });
      ws.addEventListener('close', function () {
        if (RT.ws === ws) { RT.ws = null; RT.joinRef = null; }
      });
    } catch (e) {}
  }
  function capture(ws, f) {
    if (!isRoom(f)) return;
    watch(ws);
    var changed = (RT.ws !== ws || RT.topic !== f.topic);
    if (changed) {
      RT.ws = ws;
      RT.topic = f.topic;
      RT.joinRef = f.joinRef != null ? f.joinRef : null;
    }
    RT.vsn = f.vsn;
    if (f.event === 'phx_join') {
      RT.joinRef = f.joinRef != null ? f.joinRef : f.ref;
    } else if (RT.joinRef == null && f.joinRef != null) {
      RT.joinRef = f.joinRef;
    }
    if (changed || (f.event === 'phx_reply' && f.payload && f.payload.status === 'ok' && f.ref === RT.joinRef)) {
      if (RT.ready()) fireJoin(RT.topic);
    }
  }
  function onIncoming(ws, data) {
    var f = parse(data); if (!isRoom(f)) return;
    capture(ws, f);
    if (f.event !== 'broadcast') return;
    var p = f.payload || {};
    var name = p.event, body = p.payload;
    if (!name && p.payload && typeof p.payload === 'object' && p.payload.event) { name = p.payload.event; body = p.payload.payload; }
    if (!name) return;
    RT.recv++;
    if (RT.seen.length > 30) RT.seen.shift(); RT.seen.push(name);
    RT.handlers.slice().forEach(function (fn) { try { fn(name, body, f); } catch (e) { console.warn('[heapstorm-rt] handler failed', e); } });
  }

  NativeWS.prototype.send = function (data) {
    try { var f = parse(data); if (isRoom(f)) capture(this, f); } catch (e) {}
    return nativeSend.apply(this, arguments);
  };

  // Wrap the constructor so every socket gets a message listener from birth.
  function TappedWebSocket(url, protocols) {
    var ws = protocols === undefined ? new NativeWS(url) : new NativeWS(url, protocols);
    try { if (/realtime|\/websocket/i.test(String(url))) watch(ws); } catch (e) {}
    return ws;
  }
  TappedWebSocket.prototype = NativeWS.prototype;
  try { Object.setPrototypeOf(TappedWebSocket, NativeWS); } catch (e) {}
  ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(function (k) { try { TappedWebSocket[k] = NativeWS[k]; } catch (e) {} });
  try { window.WebSocket = TappedWebSocket; } catch (e) {}

  RT.on = function (fn) { if (typeof fn === 'function' && RT.handlers.indexOf(fn) === -1) RT.handlers.push(fn); };
  RT.onJoin = function (fn) {
    if (typeof fn !== 'function') return;
    if (RT.joinHandlers.indexOf(fn) === -1) RT.joinHandlers.push(fn);
    if (RT.ready()) { try { fn(RT.topic); } catch (e) {} }
  };
  RT.ready = function () { return !!(RT.ws && RT.topic && RT.ws.readyState === 1); };
  RT.send = function (event, payload) {
    if (!RT.ready()) return false;
    var ref = String(Date.now() % 1000000) + String(Math.floor(Math.random() * 1000));
    var body = { type: 'broadcast', event: event, payload: payload };
    var frame = RT.vsn === '1'
      ? { topic: RT.topic, event: 'broadcast', payload: body, ref: ref, join_ref: RT.joinRef }
      : [RT.joinRef, ref, RT.topic, 'broadcast', body];
    try { nativeSend.call(RT.ws, JSON.stringify(frame)); RT.sent++; return true; } catch (e) { return false; }
  };
  RT.debug = function () { return { topic: RT.topic, joinRef: RT.joinRef, vsn: RT.vsn, open: RT.ready(), sent: RT.sent, recv: RT.recv, seen: RT.seen.slice(-10), handlers: RT.handlers.length }; };
})();
