// profile-store.js — Card Lounge's own profile and career stats (vault note 07).
// Uses only cl_ keys. Never reads or writes Heapstorm's hs_ keys or stats.
// Heapstorm's equipped character may be READ for display, with a safe default fallback.

export const KEYS = {
  profile: 'cl_profile_v1',
  blackjack: 'cl_stats_blackjack_v1',
  threecard: 'cl_stats_threecard_v1',
  holdem: 'cl_stats_holdem_v1',
  tournament: 'cl_tournament_stats_v1',
  pendingHand: 'cl_pending_blackjack_v1',
};

export const COSMETIC_UNLOCK_MODE = 'all_free'; // vault note 10: everything free until slot machines (step 5)

export const FELTS = [
  { id: 'burgundy', name: 'Burgundy', base: '#5a1424', dark: '#3c0c18', line: '#e8c36a' },
  { id: 'emerald', name: 'Emerald', base: '#0f4d33', dark: '#093222', line: '#e8c36a' },
  { id: 'teal', name: 'Teal', base: '#0e4a55', dark: '#083038', line: '#f0d38a' },
  { id: 'midnight', name: 'Midnight Blue', base: '#16264f', dark: '#0c1733', line: '#e8c36a' },
];
export const CARD_BACKS = [
  { id: 'crimson', name: 'Crimson Lattice', a: '#7a1426', b: '#e8c36a' },
  { id: 'royal', name: 'Royal Blue', a: '#1b3478', b: '#dfe8ff' },
  { id: 'emerald', name: 'Emerald Weave', a: '#0f5a3a', b: '#f0d38a' },
  { id: 'onyx', name: 'Onyx Gold', a: '#161616', b: '#d4af37' },
];
export const CHARACTERS = [
  { id: 'chibi_warrior', name: 'Warrior' },
  { id: 'chibi_rogue', name: 'Rogue' },
  { id: 'chibi_wizard', name: 'Wizard' },
  { id: 'chibi_ranger', name: 'Ranger' },
  { id: 'chibi_cleric', name: 'Cleric' },
  { id: 'chibi_monk', name: 'Monk' },
];

function safeGet(key) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; }
}
function safeSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked: play without saving */ }
}

export function loadProfile() {
  const p = safeGet(KEYS.profile) || {};
  let character = p.character;
  if (!character) {
    // Read-only look at Heapstorm's equipped character, if it names one of our models.
    try {
      const hs = localStorage.getItem('hs_avatar_id') || '';
      const hit = CHARACTERS.find(c => hs.includes(c.id.replace('chibi_', '')));
      if (hit) character = hit.id;
    } catch { /* ignore */ }
  }
  return {
    character: CHARACTERS.some(c => c.id === character) ? character : 'chibi_warrior',
    felt: FELTS.some(f => f.id === p.felt) ? p.felt : 'burgundy',
    cardBack: CARD_BACKS.some(b => b.id === p.cardBack) ? p.cardBack : 'crimson',
    guidance: p.guidance !== false,
    viewMode: p.viewMode === '2d' ? '2d' : '3d',
  };
}
export function saveProfile(p) { safeSet(KEYS.profile, p); }

export function loadStats(game = 'blackjack') {
  const s = safeGet(KEYS[game]) || {};
  return { netProfitLoss: s.netProfitLoss || 0, handsWon: s.handsWon || 0, handsLost: s.handsLost || 0, handsPushed: s.handsPushed || 0, roundsPlayed: s.roundsPlayed || 0 };
}
export function saveStats(stats, game = 'blackjack') { safeSet(KEYS[game], stats); }

export function savePending(data) { safeSet(KEYS.pendingHand, data); }
export function loadPending() { return safeGet(KEYS.pendingHand); }
export function clearPending() { try { localStorage.removeItem(KEYS.pendingHand); } catch { /* ignore */ } }
