import { buildDeck, describeDeck } from './deck.js';
import { createRng } from './rng.js';
import {
  DEFAULT_CONFIG,
  countResources,
  dealOpeningHand,
  emptyGrid,
  planPlacements,
} from './simulator.js';

// Multi-player match simulation with attacks, defence tokens and repair.
// Not simulated yet: opponent-aware placement and moving to dodge attacks.

export const MATCH_DEFAULTS = {
  ...DEFAULT_CONFIG,
  players: 2,
  maxDefence: 1, // defence tokens per card (Infinity = no limit)
  damagedCountsAsFilled: false, // false = a damaged card does not count towards a full grid
  repairCost: 2, // green per repair
  defenceCost: 2, // green per defence token
  // 'off': win by starting your own turn with a full grid (seat 1 gets there first).
  // 'draw' | 'spare': grids are checked together at the end of every round, so
  // everyone gets the same number of turns. Ties are shared ('draw') or go to the
  // player with the most spare cards in hand + deck ('spare'), then shared.
  finishRound: 'draw',
  // 'fixed': seat order is the setup order. 'fewestBlue': after the landing turn, the player
  // with the fewest blue joins goes first; ties are broken by a die roll each.
  turnOrder: 'fixed',
  // Move action (1 blue + 1 green): bots move a healthy card to an adjacent empty cell, re-rotating it,
  // only when that raises the weighted join score of the whole grid by at least moveMinGain.
  moves: false,
  moveGreen: 1, // green per move (0 = a move costs only 1 blue)
  moveMinGain: 2,
  attacks: true, // false = everyone just builds (baseline for comparison)
  maxRounds: 120,
};

const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];

// Value of the joins a card takes part in, as if it were undamaged and working.
function joinValue(grid, row, col, blueWeight) {
  const card = grid[row][col];
  let value = 0;
  for (let d = 0; d < 4; d++) {
    const neighbour = grid[row + DIRS[d][0]]?.[col + DIRS[d][1]];
    const edge = card.edges[d];
    if (neighbour && !neighbour.damaged && edge !== '_' && neighbour.edges[(d + 2) % 4] === edge) {
      value += edge === 'B' ? blueWeight : 1;
    }
  }
  return value;
}

// How good an attacker thinks hitting a cell is (open information).
function hitValue(grid, row, col, blueWeight) {
  const card = grid[row][col];
  if (!card) return 0;
  if (card.defence > 0) return 0.5;
  if (!card.damaged) return 1 + joinValue(grid, row, col, blueWeight);
  return 4 + joinValue(grid, row, col, blueWeight) * 0.5;
}

const occupied = (grid) => grid.reduce((sum, line) => sum + line.filter(Boolean).length, 0);

// Cards that count towards the win condition.
function progress(grid, cfg) {
  return grid.reduce(
    (sum, line) => sum + line.filter((card) => card && (cfg.damagedCountsAsFilled || !card.damaged)).length,
    0,
  );
}

function newPlayer(deckCards, cfg, rng) {
  const { deck, hand, mulligans } = dealOpeningHand(deckCards, cfg, rng);
  const placement = planPlacements(emptyGrid(cfg.gridSize), hand, cfg.landingCards, true, cfg, rng);
  return {
    deck,
    hand: placement.hand,
    grid: placement.grid,
    alive: true,
    lock: { turns: 0, streak: 0, longest: 0, lockedAtEnd: false },
    mulligans,
    stats: { attacks: 0, misses: 0, defenceRemoved: 0, damaged: 0, destroyed: 0, repairs: 0, defenceAdded: 0, moves: 0 },
  };
}

function planAttackBlocks(red, mode) {
  const blocks = [];
  while (red >= 2) {
    const dice = mode === 'auto' && red % 2 === 1 ? 3 : 2;
    blocks.push(dice);
    red -= dice;
  }
  return blocks;
}

function attack(attacker, target, dice, cfg, rng) {
  const rolls = Array.from({ length: dice }, () => 1 + Math.floor(rng() * 6));
  let best = null;
  for (let i = 0; i < dice; i++) {
    for (let j = 0; j < dice; j++) {
      if (i === j) continue;
      const row = rolls[i] - 1;
      const col = rolls[j] - 1;
      if (row >= cfg.gridSize || col >= cfg.gridSize) continue;
      const value = hitValue(target.grid, row, col, cfg.blueJoinWeight) + rng() * 0.001;
      if (!best || value > best.value) best = { row, col, value };
    }
  }
  attacker.stats.attacks++;
  const card = best && target.grid[best.row][best.col];
  if (!card) {
    attacker.stats.misses++;
  } else if (card.defence > 0) {
    card.defence--;
    attacker.stats.defenceRemoved++;
  } else if (!card.damaged) {
    card.damaged = true;
    attacker.stats.damaged++;
  } else {
    target.grid[best.row][best.col] = null; // destroyed cards leave the game
    attacker.stats.destroyed++;
  }
}

// Weighted value of every join on the grid (damaged cards join nothing).
function gridScore(grid, blueWeight) {
  let score = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid.length; c++) {
      const card = grid[r][c];
      if (!card || card.damaged) continue;
      for (const d of [1, 2]) { // east and south only, so each join counts once
        const n = grid[r + DIRS[d][0]]?.[c + DIRS[d][1]];
        if (n && !n.damaged && card.edges[d] !== '_' && n.edges[(d + 2) % 4] === card.edges[d]) {
          score += card.edges[d] === 'B' ? blueWeight : 1;
        }
      }
    }
  }
  return score;
}

function bestMove(grid, cfg) {
  const base = gridScore(grid, cfg.blueJoinWeight);
  let best = null;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid.length; c++) {
      const card = grid[r][c];
      if (!card || card.damaged) continue;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (grid[nr]?.[nc] !== null) continue; // must be an empty on-grid cell
        for (let rot = 0; rot < 4; rot++) {
          const edges = card.edges.map((_, i) => card.edges[(i + rot) % 4]);
          grid[r][c] = null;
          grid[nr][nc] = { ...card, edges };
          const gain = gridScore(grid, cfg.blueJoinWeight) - base;
          grid[nr][nc] = null;
          grid[r][c] = card;
          if (gain >= cfg.moveMinGain && (!best || gain > best.gain)) best = { r, c, nr, nc, edges, gain };
        }
      }
    }
  }
  return best;
}

// Spends 1 blue + 1 green per move. Returns what is left of each.
function spendMoves(player, res, cfg) {
  while (res.B >= 1 && res.G >= cfg.moveGreen) {
    const move = bestMove(player.grid, cfg);
    if (!move) break;
    const card = player.grid[move.r][move.c];
    player.grid[move.r][move.c] = null;
    card.edges = move.edges;
    player.grid[move.nr][move.nc] = card;
    res.B--;
    res.G -= cfg.moveGreen;
    player.stats.moves++;
  }
}

function spendGreen(player, res, cfg) {
  let green = res.G;
  const grid = player.grid;
  const listCells = () => {
    const found = [];
    grid.forEach((line, row) => line.forEach((card, col) => card && found.push({ row, col, card })));
    return found;
  };
  let cells = listCells();

  // Repair first, most valuable joins first.
  const damaged = cells
    .filter(({ card }) => card.damaged)
    .map((cell) => ({ ...cell, value: joinValue(grid, cell.row, cell.col, cfg.blueJoinWeight) }))
    .sort((a, b) => b.value - a.value);
  for (const { card } of damaged) {
    if (green < cfg.repairCost) break;
    card.damaged = false;
    player.stats.repairs++;
    green -= cfg.repairCost;
  }

  res.G = green;
  if (cfg.moves) {
    spendMoves(player, res, cfg);
    green = res.G;
    cells = listCells();
  }

  // Then defence tokens, spread over the cards that matter most.
  while (green >= cfg.defenceCost) {
    let best = null;
    for (const { row, col, card } of cells) {
      if (card.defence >= cfg.maxDefence) continue;
      const value = (joinValue(grid, row, col, cfg.blueJoinWeight) + 1) / (1 + card.defence);
      if (!best || value > best.value) best = { card, value };
    }
    if (!best) return; // every card is fully defended
    best.card.defence++;
    player.stats.defenceAdded++;
    green -= cfg.defenceCost;
  }
}

function spendBlue(player, blue, cfg, rng) {
  const total = cfg.gridSize * cfg.gridSize;
  const needed = total - occupied(player.grid);
  let staged = 0;
  for (let spent = 0; spent < blue && staged < needed; spent++) {
    if (player.hand.length - staged > 0) staged++;
    else if (player.deck.length > 0 && player.hand.length < needed) player.hand.push(player.deck.pop());
    else break;
  }
  if (staged > 0) {
    const { grid, hand } = planPlacements(player.grid, player.hand, staged, false, cfg, rng);
    player.grid = grid;
    player.hand = hand;
  }
}

function cannotFinish(player, cfg) {
  const empty = cfg.gridSize * cfg.gridSize - occupied(player.grid);
  return empty > player.hand.length + player.deck.length;
}

export function playMatch(deckCards, cfg, rng) {
  const total = cfg.gridSize * cfg.gridSize;
  const players = Array.from({ length: cfg.players }, () => newPlayer(deckCards, cfg, rng));
  const alive = () => players.filter((p) => p.alive);

  let orderTied = false;
  if (cfg.turnOrder === 'fewestBlue') {
    for (const p of players) {
      p.landingBlue = countResources(p.grid).B;
      p.dieRoll = rng(); // stands in for re-rolling dice until the tied players differ
    }
    const lowest = Math.min(...players.map((p) => p.landingBlue));
    orderTied = players.filter((p) => p.landingBlue === lowest).length > 1;
    players.sort((a, b) => a.landingBlue - b.landingBlue || a.dieRoll - b.dieRoll);
  }

  for (let round = 2; round <= cfg.maxRounds; round++) {
    for (const player of players) {
      if (!player.alive) continue;
      const survivors = alive();
      if (survivors.length === 1) return { winner: players.indexOf(player), reason: 'lastStanding', round, players, orderTied };
      if (cfg.finishRound === 'off' && progress(player.grid, cfg) === total) {
        // Report the round the grid was completed in, to compare with finish-round modes.
        return { winner: players.indexOf(player), reason: 'fullGrid', round: round - 1, players, orderTied };
      }
      if (cannotFinish(player, cfg)) {
        player.alive = false;
        if (alive().length === 1) return { winner: players.indexOf(alive()[0]), reason: 'eliminated', round, players, orderTied };
        continue;
      }

      const res = countResources(player.grid);
      const lock = player.lock;
      if (res.B + cfg.freeBlue === 0) {
        lock.turns++;
        lock.longest = Math.max(lock.longest, ++lock.streak);
      } else lock.streak = 0;
      const opponents = alive().filter((p) => p !== player);

      if (cfg.attacks) {
        for (const dice of planAttackBlocks(res.R, 'auto')) {
          // Target whoever is closest to winning.
          const target = opponents.filter((p) => p.alive).sort((a, b) => progress(b.grid, cfg) - progress(a.grid, cfg))[0];
          if (!target) break;
          attack(player, target, dice, cfg, rng);
          if (cannotFinish(target, cfg)) target.alive = false;
        }
        if (alive().length === 1) return { winner: players.indexOf(alive()[0]), reason: 'eliminated', round, players, orderTied };
        spendGreen(player, res, cfg);
      }
      spendBlue(player, Math.max(0, res.B) + cfg.freeBlue, cfg, rng);
    }

    if (cfg.finishRound !== 'off') {
      let finishers = alive().filter((p) => progress(p.grid, cfg) === total);
      if (finishers.length > 1 && cfg.finishRound === 'spare') {
        const spare = (p) => p.hand.length + p.deck.length;
        const most = Math.max(...finishers.map(spare));
        finishers = finishers.filter((p) => spare(p) === most);
      }
      if (finishers.length === 1) return { winner: players.indexOf(finishers[0]), reason: 'fullGrid', round, players, orderTied };
      if (finishers.length > 1) {
        return { winner: null, tied: finishers.map((p) => players.indexOf(p)), reason: 'fullGrid', round, players, orderTied };
      }
    }
  }
  return { winner: null, reason: 'timeout', round: cfg.maxRounds, players, orderTied };
}

export function simulateMatches({ games = 200, seed = 1, deck = buildDeck(), config = {} } = {}) {
  const cfg = { ...MATCH_DEFAULTS, ...config };
  const rng = createRng(seed);
  const wins = Array(cfg.players).fill(0);
  const reasons = { fullGrid: 0, eliminated: 0, lastStanding: 0, timeout: 0 };
  let ties = 0;
  let orderTies = 0;
  const landingBlue = Array(cfg.players).fill(0);
  const rounds = [];
  const lockStats = { playerTurns: 0, lockedTurns: 0, playersEver: 0, players3Plus: 0, playersLockedAtEnd: 0, winnersEver: 0, players: 0, gamesAny: 0 };
  const totals = { attacks: 0, misses: 0, defenceRemoved: 0, damaged: 0, destroyed: 0, repairs: 0, defenceAdded: 0, moves: 0 };

  for (let g = 0; g < games; g++) {
    const result = playMatch(deck, cfg, rng);
    reasons[result.reason]++;
    if (result.orderTied) orderTies++;
    result.players.forEach((p, seat) => (landingBlue[seat] += p.landingBlue ?? 0));
    if (result.winner !== null) {
      wins[result.winner]++;
      rounds.push(result.round);
    } else if (result.tied) {
      ties++;
      for (const seat of result.tied) wins[seat] += 1 / result.tied.length;
      rounds.push(result.round);
    }
    let any = false;
    result.players.forEach((p, seat) => {
      const l = p.lock;
      lockStats.players++;
      lockStats.lockedTurns += l.turns;
      if (l.turns > 0) { lockStats.playersEver++; any = true; }
      if (l.longest >= 3) lockStats.players3Plus++;
      if (l.streak > 0) lockStats.playersLockedAtEnd++;
      if (l.turns > 0 && result.winner === seat) lockStats.winnersEver++;
    });
    if (any) lockStats.gamesAny++;
    for (const p of result.players) for (const key of Object.keys(totals)) totals[key] += p.stats[key];
  }

  rounds.sort((a, b) => a - b);
  const pick = (p) => rounds[Math.min(rounds.length - 1, Math.floor(p * rounds.length))] ?? null;
  return {
    config: cfg,
    games,
    seed,
    deck: describeDeck(deck),
    wins,
    ties,
    orderTieRate: orderTies / games, // lowest landing blue was shared
    landingBlue: landingBlue.map((v) => v / games),
    reasons,
    lockStats,
    rounds: {
      mean: rounds.length ? rounds.reduce((a, b) => a + b, 0) / rounds.length : null,
      sd: rounds.length ? Math.sqrt(rounds.reduce((a, b) => a + (b - rounds.reduce((x, y) => x + y, 0) / rounds.length) ** 2, 0) / rounds.length) : null,
      p10: pick(0.1),
      median: pick(0.5),
      p90: pick(0.9),
      max: rounds[rounds.length - 1] ?? null,
    },
    perGame: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, v / games])),
  };
}
