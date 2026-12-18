// Komodo Card Clash — Duel Rimba: the card pool.
// Every creature, spell, name and emblem here is original to this game.
// Keywords: guard = enemies must attack it first, rush = may attack the
// turn it lands, venom = any damage it deals destroys the victim.
// Battlecries: heal (your hero), draw (cards), bolt (damage a target),
// sweep (damage every enemy minion), bless (buff a friendly minion).

export const POOL = [
  { id: 'kancil',    name: 'Kancil Scout',    cost: 1, atk: 2, hp: 1, kind: 'beast',  hue: 96,  text: 'Rush. Small hooves, big hurry.', kw: ['rush'] },
  { id: 'kodok',     name: 'Kodok Lantern',   cost: 1, atk: 1, hp: 3, kind: 'beast',  hue: 140, text: 'Guard. Its glow holds the path.', kw: ['guard'] },
  { id: 'camar',     name: 'Camar Skimmer',   cost: 2, atk: 3, hp: 2, kind: 'bird',   hue: 200, text: 'Rush. It rides the sea wind in.', kw: ['rush'] },
  { id: 'anoa',      name: 'Anoa Bulwark',    cost: 2, atk: 1, hp: 5, kind: 'beast',  hue: 28,  text: 'Guard. A wall with horns.', kw: ['guard'] },
  { id: 'sanca',     name: 'Sanca Viper',     cost: 2, atk: 1, hp: 2, kind: 'serpent',hue: 160, text: 'Venom. One bite settles it.', kw: ['venom'] },
  { id: 'dukun',     name: 'Dukun Rimba',     cost: 3, atk: 2, hp: 3, kind: 'sage',   hue: 265, text: 'Battlecry: heal your hero for 4.', kw: [], cry: ['heal', 4] },
  { id: 'tarsius',   name: 'Tarsius Watcher', cost: 3, atk: 2, hp: 4, kind: 'beast',  hue: 45,  text: 'Battlecry: draw a card.', kw: [], cry: ['draw', 1] },
  { id: 'banteng',   name: 'Banteng Charger', cost: 3, atk: 4, hp: 3, kind: 'beast',  hue: 12,  text: 'It lowers its head and the jungle parts.', kw: [] },
  { id: 'cendrawasih', name: 'Cendrawasih Muse', cost: 4, atk: 3, hp: 5, kind: 'bird', hue: 320, text: 'Battlecry: draw a card. Feathers like sunrise.', kw: [], cry: ['draw', 1] },
  { id: 'harimau',   name: 'Harimau Bayang',  cost: 4, atk: 5, hp: 4, kind: 'beast',  hue: 36,  text: 'Rush. The shadow arrives first.', kw: ['rush'] },
  { id: 'buaya',     name: 'Buaya Muara',     cost: 4, atk: 3, hp: 6, kind: 'serpent',hue: 120, text: 'Guard. The river mouth is closed.', kw: ['guard'] },
  { id: 'rafflesia', name: 'Rafflesia Bloom', cost: 5, atk: 2, hp: 8, kind: 'plant',  hue: 350, text: 'Guard. Battlecry: heal your hero for 5.', kw: ['guard'], cry: ['heal', 5] },
  { id: 'garuda',    name: 'Garuda Herald',   cost: 5, atk: 6, hp: 5, kind: 'bird',   hue: 48,  text: 'Rush. Wings over the canopy.', kw: ['rush'] },
  { id: 'candi',     name: 'Candi Guardian',  cost: 6, atk: 5, hp: 9, kind: 'stone',  hue: 210, text: 'Guard. Stone remembers every duel.', kw: ['guard'] },
  { id: 'elder',     name: 'Komodo Elder',    cost: 7, atk: 8, hp: 8, kind: 'dragon', hue: 8,   text: 'Venom. The rimba bows to the eldest.', kw: ['venom'] },
  { id: 'petir',     name: 'Petir Rimba',     cost: 2, atk: 0, hp: 0, kind: 'spell',  hue: 52,  text: 'Deal 3 damage to any target.', kw: [], cry: ['bolt', 3] },
  { id: 'hujan',     name: 'Hujan Bara',      cost: 4, atk: 0, hp: 0, kind: 'spell',  hue: 18,  text: 'Deal 2 damage to every enemy minion.', kw: [], cry: ['sweep', 2] },
  { id: 'berkat',    name: 'Berkat Daun',     cost: 1, atk: 0, hp: 0, kind: 'spell',  hue: 110, text: 'Give a friendly minion +2/+2.', kw: [], cry: ['bless', 2] },
  { id: 'mataair',   name: 'Mata Air',        cost: 2, atk: 0, hp: 0, kind: 'spell',  hue: 190, text: 'Heal your hero for 6. Draw a card.', kw: [], cry: ['spring', 6] },
];

export const byId = Object.fromEntries(POOL.map((c) => [c.id, c]));

// Two copies of everything except the legend and the sweep: 34 cards.
export function buildDeck() {
  const deck = [];
  for (const card of POOL) {
    deck.push(card.id);
    if (card.id !== 'elder' && card.id !== 'hujan') deck.push(card.id);
  }
  return deck;
}

export const KEYWORD_LABEL = { guard: 'GUARD', rush: 'RUSH', venom: 'VENOM' };
