// Heapstorm: No Quarter — Store catalog (Card Sleeves + Table Wedges) and pure purchase/equip/payout logic.
export type ItemKind = 'sleeve' | 'wedge';
export type ItemTier = 'starter' | 'tint' | 'fantasy' | 'scenic' | 'animal' | 'rgb';

export interface StoreItem {
  id: string;
  kind: ItemKind;
  tier: ItemTier;
  name: string;
  price: number;
  desc: string;
  accent: string;
}

export interface PlayerProfile {
  points: number;
  owned: string[];
  sleeveId: string;
  wedgeId: string;
}

export const STARTER_POINTS = 50;
export const ONLINE_WIN_REWARD = 100;
export const BOTS_WIN_REWARD = 50;

export const SLEEVES: StoreItem[] = [
  { id: 'classic', kind: 'sleeve', tier: 'starter', name: 'Classic Storm', price: 0, desc: 'The 4-colour Layered Storm Waves emblem on a deep navy back.', accent: '#9fb4d8' },
  { id: 'arcane', kind: 'sleeve', tier: 'fantasy', name: 'Arcane Sigil', price: 100, desc: 'Deep indigo rune mandala with cyan & gold filigree.', accent: '#4de8ff' },
  { id: 'dragonscale', kind: 'sleeve', tier: 'fantasy', name: 'Obsidian Dragonscale', price: 150, desc: 'Forged black scales, molten veins & dragon eye crest.', accent: '#ff6a33' },
  { id: 'knight', kind: 'sleeve', tier: 'fantasy', name: 'Gilded Knight Crest', price: 150, desc: 'Royal crimson banner with gold heraldic shield & blades.', accent: '#f5c542' },
  { id: 'astrolabe', kind: 'sleeve', tier: 'fantasy', name: 'Celestial Astrolabe', price: 200, desc: 'Midnight star chart with golden orbital rings.', accent: '#b794f6' },
  { id: 'kraken', kind: 'sleeve', tier: 'fantasy', name: 'Coral Kraken', price: 200, desc: 'Abyssal sea teal with gilded tentacles & pearl compass.', accent: '#2fd4bf' },
  { id: 'sunfire', kind: 'sleeve', tier: 'fantasy', name: 'Sunfire Pyramid', price: 250, desc: 'Desert obsidian pyramid crowned with radiant solar rays.', accent: '#ffb830' },
  { id: 'q-cardback', kind: 'sleeve', tier: 'fantasy', name: 'Royal Emerald Crest', price: 100, desc: 'Gilded crimson crest with an emerald gem centerpiece.', accent: '#36d977' },
  { id: 'q-lightning', kind: 'sleeve', tier: 'fantasy', name: 'Stormcaller', price: 150, desc: 'Wizard summoning a jagged thunderbolt from storm clouds.', accent: '#6ecbff' },
  { id: 'q-book', kind: 'sleeve', tier: 'fantasy', name: 'Forbidden Grimoire', price: 175, desc: 'Arcane spellbook bound with glowing emerald sigil ribbons.', accent: '#7ce84b' },
  { id: 'q-bloodring', kind: 'sleeve', tier: 'fantasy', name: 'Crimson Signet', price: 200, desc: 'Forged golden battle ring over a deep scarlet crest.', accent: '#e54238' },
  { id: 'q-mimic', kind: 'sleeve', tier: 'fantasy', name: 'Cursed Mimic', price: 225, desc: 'Grinning dungeon mimic chest overflowing with gold loot.', accent: '#f29f38' },
];

export const WEDGES: StoreItem[] = [
  { id: 'slate', kind: 'wedge', tier: 'starter', name: 'Slate Storm', price: 0, desc: 'Classic dark tabletop felt.', accent: '#3d4c6e' },
  { id: 'crimson', kind: 'wedge', tier: 'tint', name: 'Crimson Ember', price: 50, desc: 'Deep crimson velvet glow.', accent: '#d93848' },
  { id: 'indigo', kind: 'wedge', tier: 'tint', name: 'Royal Indigo', price: 50, desc: 'Rich royal indigo felt.', accent: '#5b5ce6' },
  { id: 'emerald', kind: 'wedge', tier: 'tint', name: 'Emerald Grove', price: 50, desc: 'Lush emerald table felt.', accent: '#1ea86a' },
  { id: 'solar', kind: 'wedge', tier: 'tint', name: 'Solar Gold', price: 75, desc: 'Warm gilded amber radiance.', accent: '#e5a024' },
  { id: 'cyber', kind: 'wedge', tier: 'tint', name: 'Cyber Teal', price: 75, desc: 'Neon-edged cybernetic teal.', accent: '#00c8c8' },
  { id: 'underwater', kind: 'wedge', tier: 'scenic', name: 'Underwater', price: 150, desc: 'Deep ocean caustics & gently rising bubbles.', accent: '#17b5c9' },
  { id: 'desert', kind: 'wedge', tier: 'scenic', name: 'Desert Temple', price: 175, desc: 'Warm sandstone masonry with golden geometric trim.', accent: '#e6a245' },
  { id: 'volcanic', kind: 'wedge', tier: 'scenic', name: 'Volcanic Forge', price: 200, desc: 'Cracked basalt with glowing magma veins & embers.', accent: '#ff5226' },
  { id: 'void', kind: 'wedge', tier: 'scenic', name: 'Starlit Void', price: 250, desc: 'Deep nebula cosmos with twinkling constellations.', accent: '#9d7dff' },
  { id: 'forest', kind: 'wedge', tier: 'scenic', name: 'Enchanted Forest', price: 300, desc: 'Mossy woodland canopy with drifting golden fireflies.', accent: '#58c964' },
  { id: 'q-belltowers', kind: 'wedge', tier: 'scenic', name: 'Starlit Belltowers', price: 175, desc: 'Fantasy castle towers under a starry night sky.', accent: '#63b86b' },
  { id: 'q-treasure', kind: 'wedge', tier: 'scenic', name: 'Abyssal Treasure', price: 200, desc: 'Sunken golden chest guarded by kraken tentacles.', accent: '#28a9e0' },
  { id: 'q-cult', kind: 'wedge', tier: 'scenic', name: 'Monolith Shrine', price: 225, desc: 'Desert monolith lit by night-sky beams.', accent: '#d9a45b' },
  { id: 'q-seamonster', kind: 'wedge', tier: 'scenic', name: 'Kraken Bay', price: 250, desc: 'Shipwreck cove with a rising sea monster.', accent: '#2cd4c4' },
  { id: 'animal-cheetah', kind: 'wedge', tier: 'animal', name: 'Cheetah', price: 0, desc: 'Warm golden-amber felt with solid dark cheetah spots.', accent: '#d9a13b' },
  { id: 'animal-leopard', kind: 'wedge', tier: 'animal', name: 'Leopard', price: 0, desc: 'Golden-tan felt with rich dark leopard rosettes.', accent: '#c8923a' },
  { id: 'animal-tiger', kind: 'wedge', tier: 'animal', name: 'Tiger', price: 0, desc: 'Deep burnt orange felt with bold dark tiger stripes.', accent: '#e0762a' },
  { id: 'animal-zebra', kind: 'wedge', tier: 'animal', name: 'Zebra', price: 0, desc: 'Charcoal and cream zebra stripes under a soft felt vignette.', accent: '#d8d3c8' },
  { id: 'animal-cowhide', kind: 'wedge', tier: 'animal', name: 'Cowhide', price: 0, desc: 'Playful black-and-cream cowhide patches. Moo!', accent: '#e9e2d0' },
  { id: 'chasing-rgb', kind: 'wedge', tier: 'rgb', name: 'Chasing RGB', price: 0, desc: 'Obsidian gaming-desk felt with a rainbow glow chasing around the oval rail.', accent: '#ff3df0' },
  { id: 'animal-giraffe', kind: 'wedge', tier: 'animal', name: 'Giraffe', price: 0, desc: 'Sandy gold felt with warm brown giraffe patches.', accent: '#d8a64a' },
];

export const CATALOG: StoreItem[] = [...SLEEVES, ...WEDGES];
export const itemById = (id: string): StoreItem | undefined => CATALOG.find(x => x.id === id);

export function defaultProfile(): PlayerProfile {
  return { points: STARTER_POINTS, owned: ['classic', 'slate'], sleeveId: 'classic', wedgeId: 'slate' };
}

export function normalizeProfile(p?: Partial<PlayerProfile> | null): PlayerProfile {
  const base = defaultProfile();
  if (!p) return base;
  const ownedSet = new Set<string>(['classic', 'slate', 'animal-cheetah', 'animal-leopard', 'animal-tiger', 'animal-zebra', 'animal-cowhide', 'animal-giraffe', 'chasing-rgb', ...(Array.isArray(p.owned) ? p.owned : [])]);
  const sleeveId = typeof p.sleeveId === 'string' && ownedSet.has(p.sleeveId) && itemById(p.sleeveId)?.kind === 'sleeve' ? p.sleeveId : 'classic';
  const wedgeId = typeof p.wedgeId === 'string' && ownedSet.has(p.wedgeId) && itemById(p.wedgeId)?.kind === 'wedge' ? p.wedgeId : 'slate';
  return {
    points: Math.max(0, Math.floor(Number(p.points ?? base.points) || 0)),
    owned: Array.from(ownedSet),
    sleeveId,
    wedgeId,
  };
}

export class StoreError extends Error {}

export function buyItem(profile: PlayerProfile, itemId: string): PlayerProfile {
  const item = itemById(itemId);
  if (!item) throw new StoreError('Unknown store item');
  const p = normalizeProfile(profile);
  if (p.owned.includes(item.id)) throw new StoreError('Already owned');
  if (p.points < item.price) throw new StoreError('Not enough Storm Points (' + p.points + ' / ' + item.price + ')');
  const next: PlayerProfile = {
    points: p.points - item.price,
    owned: [...p.owned, item.id],
    sleeveId: item.kind === 'sleeve' ? item.id : p.sleeveId,
    wedgeId: item.kind === 'wedge' ? item.id : p.wedgeId,
  };
  return next;
}

export function equipItem(profile: PlayerProfile, itemId: string): PlayerProfile {
  const item = itemById(itemId);
  if (!item) throw new StoreError('Unknown store item');
  const p = normalizeProfile(profile);
  if (!p.owned.includes(item.id)) throw new StoreError('You do not own that item yet');
  return {
    ...p,
    sleeveId: item.kind === 'sleeve' ? item.id : p.sleeveId,
    wedgeId: item.kind === 'wedge' ? item.id : p.wedgeId,
  };
}

export function awardGameWin(profile: PlayerProfile, amount = ONLINE_WIN_REWARD): PlayerProfile {
  const p = normalizeProfile(profile);
  return { ...p, points: p.points + Math.max(0, Math.floor(amount)) };
}

export function randomBotCosmetics(seedIdx: number): { sleeveId: string; wedgeId: string } {
  const s = SLEEVES[(seedIdx * 3 + 1) % SLEEVES.length];
  const w = WEDGES[(seedIdx * 5 + 2) % WEDGES.length];
  return { sleeveId: s.id, wedgeId: w.id };
}
