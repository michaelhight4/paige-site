// Heapstorm card colours for the browser. Loaded before every other Heapstorm script.
// Same table as supabase/functions/heapstorm-api/colors.ts; keep the two identical.
(function () {
  'use strict';
  var ORDER = ['blue', 'red', 'green', 'yellow']; // deck build order and roulette wheel order
  var TABLE = {
    red: { id: 'red', name: 'Red', hex: '#e53935', ink: '#4a0d0b', text: '#ffffff', suit: '●' },
    blue: { id: 'blue', name: 'Blue', hex: '#1e88e5', ink: '#06294a', text: '#ffffff', suit: '▲' },
    green: { id: 'green', name: 'Green', hex: '#2e9e4f', ink: '#0b3318', text: '#ffffff', suit: '◆' },
    yellow: { id: 'yellow', name: 'Yellow', hex: '#f4b400', ink: '#3f2c00', text: '#1a1400', suit: '★' }
  };
  // Ids from servers and saved games made before the palette change. Input only.
  var LEGACY_IDS = { coral: 'red', teal: 'blue', violet: 'green', amber: 'yellow' };
  var COLOR_KEYS = { color: 1, activeColor: 1, neilColor: 1 };
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  function isColor(v) { return typeof v === 'string' && has(TABLE, v); }
  function normalize(v) {
    if (typeof v !== 'string') return v;
    var k = v.toLowerCase();
    if (has(TABLE, k)) return k;
    return has(LEGACY_IDS, k) ? LEGACY_IDS[k] : v;
  }
  function normalizeDeep(node) {
    if (Array.isArray(node)) { for (var i = 0; i < node.length; i++) normalizeDeep(node[i]); return node; }
    if (node && typeof node === 'object') {
      for (var k in node) {
        if (!has(node, k)) continue;
        if (has(COLOR_KEYS, k) && typeof node[k] === 'string') node[k] = normalize(node[k]);
        else if (node[k] && typeof node[k] === 'object') normalizeDeep(node[k]);
      }
    }
    return node;
  }
  function relabelLegacyText(line) {
    return String(line).replace(/\b[a-z]+\b/g, function (w) { return has(LEGACY_IDS, w) ? TABLE[LEGACY_IDS[w]].name : w; });
  }
  function info(id) { return TABLE[normalize(id)] || null; }

  var api = {
    order: ORDER.slice(),
    table: TABLE,
    isColor: isColor,
    normalize: normalize,
    normalizeDeep: normalizeDeep,
    relabelLegacyText: relabelLegacyText,
    info: info,
    name: function (id) { var c = info(id); return c ? c.name : ''; },
    hex: function (id) { var c = info(id); return c ? c.hex : ''; },
    text: function (id) { var c = info(id); return c ? c.text : '#ffffff'; },
    byName: function (label) {
      for (var i = 0; i < ORDER.length; i++) if (TABLE[ORDER[i]].name === label) return ORDER[i];
      return null;
    }
  };
  Object.freeze(api.order);
  for (var id in TABLE) Object.freeze(TABLE[id]);
  Object.freeze(TABLE);
  var g = typeof window !== 'undefined' ? window : globalThis;
  g.HS_COLORS = api;

  // CSS reads the same table: --hs-red, --hs-red-ink, --hs-red-text, ...
  if (typeof document !== 'undefined' && document.documentElement) {
    var st = document.documentElement.style;
    ORDER.forEach(function (id) {
      st.setProperty('--hs-' + id, TABLE[id].hex);
      st.setProperty('--hs-' + id + '-ink', TABLE[id].ink);
      st.setProperty('--hs-' + id + '-text', TABLE[id].text);
    });
  }
})();
