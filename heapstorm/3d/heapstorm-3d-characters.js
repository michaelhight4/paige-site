// Heapstorm: No Quarter — purchasable 3D chibi characters (Store "Characters" tab + locker).
// Models: Quaternius "RPG Characters" (Nov 2020), CC0 1.0 — see models3d/QUATERNIUS_RPG_CHARACTERS_LICENSE.txt
// Currency: the existing Storm Points balance (profile.points). Wins: +100 online, +50 vs bots; start 50.

export const CHARACTERS = [
  { id: 'chibi-warrior', kind: 'character', tier: 'starter', name: 'Warrior', price: 0,   model: 'models3d/chibi_warrior.glb', desc: 'Steel-helmed champion with a broadsword. Free starter character.', accent: '#b8bcc8' },
  { id: 'chibi-rogue',   kind: 'character', tier: 'chibi',    name: 'Rogue',   price: 150, model: 'models3d/chibi_rogue.glb',   desc: 'Crimson-hooded trickster with twin daggers.', accent: '#c8322e' },
  { id: 'chibi-ranger',  kind: 'character', tier: 'chibi',    name: 'Ranger',  price: 150, model: 'models3d/chibi_ranger.glb',  desc: 'Green-hooded archer with a bow across the back.', accent: '#3f8f5a' },
  { id: 'chibi-monk',    kind: 'character', tier: 'chibi',    name: 'Monk',    price: 200, model: 'models3d/chibi_monk.glb',    desc: 'Bald, bearded martial artist in a tan gi.', accent: '#c9a36a' },
  { id: 'chibi-wizard',  kind: 'character', tier: 'chibi',    name: 'Wizard',  price: 250, model: 'models3d/chibi_wizard.glb',  desc: 'White-bearded storm mage in blue robes with a staff.', accent: '#3b6fd8' },
  { id: 'chibi-cleric',  kind: 'character', tier: 'chibi',    name: 'Cleric',  price: 250, model: 'models3d/chibi_cleric.glb',  desc: 'Silver-haired holy knight in pale plate with a staff.', accent: '#e6e2d6' },
];
export const DEFAULT_CHARACTER = 'chibi-warrior';
export const characterById = id => CHARACTERS.find(c => c.id === id);
// model key used by heapstorm-3d.js (file name chibi_<key>.glb)
export const modelKey = id => String(id || DEFAULT_CHARACTER).replace(/^chibi-/, '');

// Profile extension (backward compatible): add characterId to PlayerProfile.
//  normalizeProfile(): ownedSet always contains DEFAULT_CHARACTER; characterId kept only if owned and known, else DEFAULT_CHARACTER.
//  buyItem():  if item.kind === 'character' -> { ...p, owned: [...p.owned, id], characterId: id }
//  equipItem(): if item.kind === 'character' -> { ...p, characterId: id }
export function normalizeCharacter(p, ownedSet) {
  const id = p && typeof p.characterId === 'string' ? p.characterId : DEFAULT_CHARACTER;
  return ownedSet.has(id) && characterById(id) ? id : DEFAULT_CHARACTER;
}

// Online sync: Seat gets optional characterId next to sleeveId/wedgeId so every client renders each opponent's chibi.
// Bots get a deterministic pick.
export function botCharacter(seatIdx) { return CHARACTERS[(seatIdx * 5 + 1) % CHARACTERS.length].id; }
