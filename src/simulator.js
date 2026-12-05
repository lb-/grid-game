import { buildDeck, describeDeck } from './deck.js';
import { createRng, shuffle } from './rng.js';

// Solo "builder" simulation: one player, no opponents or attacks.
// It measures how fast a deck can fill the grid and how much of each
// resource the board generates. Green and red output is measured, not spent.

export const DEFAULT_CONFIG = {
  gridSize: 6,
  startingHand: 6,
  landingCards: 3,
  freeBlue: 0,
  minBlueCards: 2, // free mulligan until the hand has this many cards with a blue edge (0 = no mulligan)
  maxMulligans: 50,
  maxTurns: 200,
  policy: 'planner', // 'planner' (beam search) | 'greedy' (one card at a time) | 'random'
  blueJoinWeight: 1.5, // players favour blue joins: blue funds drawing and staging
  beamWidth: 8,
  branch: 8,
  // The landing turn has nothing to join at first, so it needs a much wider search.
  landingBeamWidth: 60,
  landingBranch: 200,
};

// Edge order is N, E, S, W.
const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];

export const rotate = (edges, turns) => edges.map((_, i) => edges[(i - turns + 4) % 4]);

export function emptyGrid(size) {
  return Array.from({ length: size }, () => Array(size).fill(null));
}

// jammed: optional Set of join keys `${row},${col},${1 for east | 2 for south}` that produce nothing.
export function countResources(grid, jammed = null) {
  const size = grid.length;
  const res = { B: 0, G: 0, R: 0 };
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const card = grid[r][c];
      if (!card || card.damaged) continue; // damaged cards produce nothing
      // East and south neighbours only, so each join is counted once.
      const east = c + 1 < size && !grid[r][c + 1]?.damaged ? grid[r][c + 1] : null;
      const south = r + 1 < size && !grid[r + 1][c]?.damaged ? grid[r + 1][c] : null;
      if (east && card.edges[1] !== '_' && card.edges[1] === east.edges[3] && !jammed?.has(`${r},${c},1`)) res[card.edges[1]]++;
      if (south && card.edges[2] !== '_' && card.edges[2] === south.edges[0] && !jammed?.has(`${r},${c},2`)) res[south.edges[0]]++;
    }
  }
  return res;
}

// Score = joins this card makes (blue weighted higher). Blank placement only breaks ties:
// blanks facing off the grid are free, blanks facing inward waste an edge.
function scorePlacement(grid, row, col, edges, blueWeight) {
  const size = grid.length;
  let score = 0;
  for (let d = 0; d < 4; d++) {
    const edge = edges[d];
    const nr = row + DIRS[d][0];
    const nc = col + DIRS[d][1];
    const outside = nr < 0 || nc < 0 || nr >= size || nc >= size;
    if (outside) {
      if (edge === '_') score += 0.05;
      continue;
    }
    if (edge === '_') {
      score -= 0.02;
      continue;
    }
    const neighbour = grid[nr][nc];
    if (neighbour && !neighbour.damaged && neighbour.edges[(d + 2) % 4] === edge) score += edge === 'B' ? blueWeight : 1;
  }
  return score;
}

function candidateCells(grid, landing) {
  const size = grid.length;
  const cells = [];
  // A grid wiped out by attacks restarts like the landing turn.
  if (!landing && !grid.some((line) => line.some(Boolean))) landing = true;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c]) continue;
      if (landing) {
        const onRowEdge = r === 0 || r === size - 1;
        const onColEdge = c === 0 || c === size - 1;
        if (onRowEdge !== onColEdge) cells.push([r, c]); // outer edge, not a corner
      } else if (DIRS.some(([dr, dc]) => grid[r + dr]?.[c + dc])) {
        cells.push([r, c]);
      }
    }
  }
  return cells;
}

function listPlacements(grid, hand, landing, blueWeight, rng) {
  const placements = [];
  const cells = candidateCells(grid, landing);
  for (let handIndex = 0; handIndex < hand.length; handIndex++) {
    const seen = new Set();
    for (let turns = 0; turns < 4; turns++) {
      const edges = rotate(hand[handIndex].edges, turns);
      const key = edges.join('');
      if (seen.has(key)) continue;
      seen.add(key);
      for (const [row, col] of cells) {
        placements.push({
          handIndex,
          row,
          col,
          edges,
          score: scorePlacement(grid, row, col, edges, blueWeight) + rng() * 0.001, // random tie-break
        });
      }
    }
  }
  return placements.sort((a, b) => b.score - a.score);
}

const withCard = (grid, { row, col, edges }, id) =>
  grid.map((line, r) => (r === row ? line.map((cell, c) => (c === col ? { id, edges, damaged: false, defence: 0 } : cell)) : line));

const gridKey = (grid) =>
  grid.flat().map((card) => (card ? `${card.id}:${card.edges.join('')}` : '.')).join('|');

// Chooses where `count` cards from the hand go this turn.
// Returns the resulting grid and remaining hand.
export function planPlacements(grid, hand, count, landing, cfg, rng) {
  if (cfg.policy === 'random') {
    let state = { grid, hand };
    for (let i = 0; i < count; i++) {
      const cells = candidateCells(state.grid, landing);
      const [row, col] = cells[Math.floor(rng() * cells.length)];
      const handIndex = Math.floor(rng() * state.hand.length);
      const edges = rotate(state.hand[handIndex].edges, Math.floor(rng() * 4));
      state = {
        grid: withCard(state.grid, { row, col, edges }, state.hand[handIndex].id),
        hand: state.hand.filter((_, i) => i !== handIndex),
      };
    }
    return state;
  }

  const width = cfg.policy === 'greedy' ? 1 : landing ? cfg.landingBeamWidth : cfg.beamWidth;
  const branch = cfg.policy === 'greedy' ? 1 : landing ? cfg.landingBranch : cfg.branch;
  let beam = [{ grid, hand, score: 0 }];
  for (let i = 0; i < count; i++) {
    const next = new Map();
    for (const state of beam) {
      for (const p of listPlacements(state.grid, state.hand, landing, cfg.blueJoinWeight, rng).slice(0, branch)) {
        const candidate = {
          grid: withCard(state.grid, p, state.hand[p.handIndex].id),
          hand: state.hand.filter((_, idx) => idx !== p.handIndex),
          score: state.score + p.score,
        };
        const key = gridKey(candidate.grid);
        if (!next.has(key) || next.get(key).score < candidate.score) next.set(key, candidate);
      }
    }
    beam = [...next.values()].sort((a, b) => b.score - a.score).slice(0, width);
  }
  return beam[0];
}

export function dealOpeningHand(deckCards, config, rng) {
  const blueCards = (cards) => cards.filter((card) => card.edges.includes('B')).length;
  let deck = shuffle(deckCards.slice(), rng);
  let hand = deck.splice(0, config.startingHand);
  let mulligans = 0;
  while (blueCards(hand) < config.minBlueCards && mulligans < config.maxMulligans) {
    mulligans++;
    deck = shuffle(deckCards.slice(), rng);
    hand = deck.splice(0, config.startingHand);
  }
  return { deck, hand, mulligans };
}

export function playGame(deckCards, config, rng) {
  const { gridSize, startingHand, landingCards, freeBlue, maxTurns } = config;
  const total = gridSize * gridSize;
  let { deck, hand, mulligans } = dealOpeningHand(deckCards, config, rng);
  let grid = emptyGrid(gridSize);
  const turns = [];
  let placed = 0;

  // Landing turn: no resources, cards on non-corner outer-edge cells.
  ({ grid, hand } = planPlacements(grid, hand, landingCards, true, config, rng));
  placed = landingCards;

  let turn = 1;
  while (placed < total && turn < maxTurns) {
    turn++;
    const res = countResources(grid);
    const blue = res.B + freeBlue;
    if (blue === 0) return { completed: false, stuck: true, mulligans, turnsToFull: turn, turns };
    const needed = total - placed;
    let staged = 0;
    let draws = 0;

    for (let spent = 0; spent < blue && staged < needed; spent++) {
      if (hand.length - staged > 0) staged++;
      else if (deck.length > 0 && hand.length < needed) {
        hand.push(deck.pop());
        draws++;
      } else break;
    }

    if (staged > 0) {
      ({ grid, hand } = planPlacements(grid, hand, staged, false, config, rng));
      placed += staged;
    }
    turns.push({ turn, B: res.B, G: res.G, R: res.R, blue, staged, draws });
  }

  return { completed: placed >= total, stuck: false, mulligans, turnsToFull: turn, turns };
}

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

export function simulate({ games = 1000, seed = 1, deck = buildDeck(), config = {} } = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const rng = createRng(seed);
  const finishTurns = [];
  const byTurn = [];
  const totals = { B: 0, G: 0, R: 0, blue: 0, turns: 0 };
  let completed = 0;
  let stuck = 0;
  let mulligans = 0;

  for (let g = 0; g < games; g++) {
    const result = playGame(deck, cfg, rng);
    if (result.stuck) stuck++;
    mulligans += result.mulligans;
    if (result.completed) {
      completed++;
      finishTurns.push(result.turnsToFull);
    }
    for (const t of result.turns) {
      const slot = (byTurn[t.turn] ??= { n: 0, B: 0, G: 0, R: 0, blue: 0 });
      slot.n++;
      slot.B += t.B;
      slot.G += t.G;
      slot.R += t.R;
      slot.blue += t.blue;
      totals.B += t.B;
      totals.G += t.G;
      totals.R += t.R;
      totals.blue += t.blue;
      totals.turns++;
    }
  }

  finishTurns.sort((a, b) => a - b);
  const mean = finishTurns.length
    ? finishTurns.reduce((sum, v) => sum + v, 0) / finishTurns.length
    : null;

  const timeline = byTurn
    .map((slot, turn) => slot && {
      turn,
      gamesActive: slot.n,
      B: slot.B / slot.n,
      G: slot.G / slot.n,
      R: slot.R / slot.n,
      blue: slot.blue / slot.n,
    })
    .filter(Boolean);

  return {
    config: cfg,
    games,
    seed,
    deck: describeDeck(deck),
    completionRate: completed / games,
    stuckRate: stuck / games, // no blue at all, so the board can never grow
    avgMulligans: mulligans / games,
    turnsToFull: {
      mean,
      min: finishTurns[0] ?? null,
      p10: percentile(finishTurns, 10),
      median: percentile(finishTurns, 50),
      p90: percentile(finishTurns, 90),
      max: finishTurns[finishTurns.length - 1] ?? null,
    },
    perTurnAverage: {
      B: totals.B / totals.turns,
      G: totals.G / totals.turns,
      R: totals.R / totals.turns,
      blue: totals.blue / totals.turns,
    },
    timeline,
  };
}
