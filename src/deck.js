// B = blue (energy), G = green (strategy), R = red (attack), _ = blank.
// Edge order within a spec string is irrelevant, as cards can be rotated.
export const EMOJI = { B: '🟦', G: '🟩', R: '🟥', _: '⬜' };

// [quantity, edges]
export const DECK_SPEC = [
  // No blanks (32)
  [1, 'BBBB'], [1, 'GGGG'], [1, 'RRRR'],
  [1, 'BBBG'], [1, 'BBBR'], [1, 'GGGB'], [1, 'GGGR'], [1, 'RRRB'], [1, 'RRRG'],
  [4, 'BBGG'], [3, 'BBRR'], [3, 'GGRR'],
  [6, 'BBGR'], [4, 'BGGR'], [5, 'BGRR'],
  // One blank (16)
  [2, 'BBB_'], [2, 'GGG_'], [2, 'RRR_'],
  [4, 'BGR_'],
  [1, 'BBG_'], [1, 'BBR_'], [1, 'GGB_'], [1, 'GGR_'], [1, 'RRB_'], [1, 'RRG_'],
  // Two blanks (4)
  [1, 'BG__'], [1, 'BR__'], [1, 'GR__'], [1, 'BB__'],
];

export function buildDeck(spec = DECK_SPEC) {
  const cards = [];
  for (const [qty, edges] of spec) {
    for (let i = 0; i < qty; i++) {
      cards.push({ id: cards.length, edges: edges.split('') });
    }
  }
  return cards;
}

export function describeDeck(deck) {
  const edgeCounts = { B: 0, G: 0, R: 0, _: 0 };
  let singleBlank = 0;
  let doubleBlank = 0;
  let otherBlank = 0;
  for (const card of deck) {
    let blanks = 0;
    for (const edge of card.edges) {
      edgeCounts[edge]++;
      if (edge === '_') blanks++;
    }
    if (blanks === 1) singleBlank++;
    else if (blanks === 2) doubleBlank++;
    else if (blanks > 2) otherBlank++;
  }
  return { total: deck.length, edgeCounts, singleBlank, doubleBlank, otherBlank };
}

// Returns a list of problems; empty means the deck matches the design rules.
export function validateDeck(deck, { gridSize = 6 } = {}) {
  const info = describeDeck(deck);
  const errors = [];
  const sides = (gridSize - 2) * 4;
  if (info.singleBlank > sides) errors.push(`More than ${sides} single-blank cards`);
  if (info.doubleBlank > 4) errors.push('More than 4 double-blank cards');
  if (info.otherBlank > 0) errors.push('Cards with 3+ blank edges are not allowed');
  if (info.total < gridSize * gridSize) errors.push('Deck is smaller than the grid');
  return errors;
}
