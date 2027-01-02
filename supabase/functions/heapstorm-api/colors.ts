// Heapstorm card colours. This is the only place a card colour is defined on the server.
// The browser client loads the same table from heapstorm/colors.js; keep the two identical.
// Order matters: it is the deck build order and the roulette wheel order.
export const COLORS = ['blue', 'red', 'green', 'yellow'] as const;
export type Color = (typeof COLORS)[number];

export interface ColorInfo {
  id: Color;
  name: string; // what players read
  hex: string; // the card colour
  ink: string; // dark shade of the same colour for outlines and print on the card
  text: string; // readable text drawn on top of the colour
  suit: string; // shape shown with the colour for colour-blind players
}

export const COLOR_TABLE: Record<Color, ColorInfo> = {
  red: { id: 'red', name: 'Red', hex: '#e53935', ink: '#4a0d0b', text: '#ffffff', suit: '●' },
  blue: { id: 'blue', name: 'Blue', hex: '#1e88e5', ink: '#06294a', text: '#ffffff', suit: '▲' },
  green: { id: 'green', name: 'Green', hex: '#2e9e4f', ink: '#0b3318', text: '#ffffff', suit: '◆' },
  yellow: { id: 'yellow', name: 'Yellow', hex: '#f4b400', ink: '#3f2c00', text: '#1a1400', suit: '★' },
};

export const isColor = (v: unknown): v is Color => typeof v === 'string' && (COLORS as readonly string[]).includes(v);

/** Display name for a colour id ("Red"). Wild cards have no colour and get an empty string. */
export const colorName = (c: Color | null | undefined): string => (c ? COLOR_TABLE[c]?.name ?? '' : '');

// Ids sent by app builds up to 1.0.4 and stored in rooms made before the palette change.
// Accepted on input only; the server never sends them.
const LEGACY_IDS: Record<string, Color> = { coral: 'red', teal: 'blue', violet: 'green', amber: 'yellow' };

/** Map any colour id (current or legacy, any case) to a current id. Anything else passes through unchanged. */
export function normalizeColor<T>(v: T): T | Color {
  if (typeof v !== 'string') return v;
  const k = v.toLowerCase();
  if (isColor(k)) return k;
  return Object.hasOwn(LEGACY_IDS, k) ? LEGACY_IDS[k] : v;
}

const COLOR_KEYS = new Set(['color', 'activeColor', 'neilColor']);

/** Rewrite legacy colour ids anywhere in a stored game or an incoming action, in place. */
export function normalizeColorsDeep<T>(node: T): T {
  if (Array.isArray(node)) { for (const x of node) normalizeColorsDeep(x); return node; }
  if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>;
    for (const k of Object.keys(o)) {
      if (COLOR_KEYS.has(k) && typeof o[k] === 'string') o[k] = normalizeColor(o[k]);
      else if (o[k] && typeof o[k] === 'object') normalizeColorsDeep(o[k]);
    }
  }
  return node;
}

/** Old log lines saved with legacy ids read as the display names. Lowercase only, so a capitalised player name is left alone. */
export const relabelLegacyText = (line: string): string =>
  line.replace(/\b[a-z]+\b/g, w => (Object.hasOwn(LEGACY_IDS, w) ? COLOR_TABLE[LEGACY_IDS[w]].name : w));
