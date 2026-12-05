const fmt = (n, digits = 1) => (n == null ? '-' : Number(n).toFixed(digits));

export function formatMatchReport(result) {
  const { config, games, wins, reasons, rounds, perGame: g } = result;
  const pct = (n) => `${fmt((n / games) * 100)}%`;
  const hits = g.damaged + g.destroyed + g.defenceRemoved;
  return [
    `Matches: ${games}  Seed: ${result.seed}  Players: ${config.players}  Attacks: ${config.attacks ? 'on' : 'off'}`,
    `Grid ${config.gridSize}x${config.gridSize} | free blue ${config.freeBlue} | mulligan until ${config.minBlueCards}+ blue cards | max defence/card ${config.maxDefence} | repair cost ${config.repairCost} green | defence cost ${config.defenceCost} green | finish round ${config.finishRound} | turn order ${config.turnOrder} | jam ${config.jam ? `on (${config.jamCost} green, min value ${config.jamMinValue})` : 'off'} | salvage ${config.salvage ? `on (${config.salvageCost} blue)` : 'off'} | damaged cards ${config.damagedCountsAsFilled ? 'count' : 'do not count'} as filled`,
    '',
    `Wins by seat (ties split): ${wins.map((w, i) => `P${i + 1} ${pct(w)}`).join('  ')}  Ties: ${pct(result.ties)}  Timeouts: ${pct(reasons.timeout)}`,
    ...(config.turnOrder === 'fewestBlue'
      ? [`Order decided by dice in ${pct(result.orderTieRate * games)} of games. Avg landing blue joins by turn position: ${result.landingBlue.map((v, i) => `P${i + 1} ${fmt(v, 2)}`).join('  ')}`]
      : []),
    `Ended by: full grid ${pct(reasons.fullGrid)}, elimination ${pct(reasons.eliminated)}`,
    `Winning round: mean ${fmt(rounds.mean)} | p10 ${rounds.p10} | median ${rounds.median} | p90 ${rounds.p90} | max ${rounds.max} | std dev ${fmt(rounds.sd, 2)}`,
    '',
    `Per game (all players): attacks ${fmt(g.attacks)}, misses ${fmt(g.misses)}, ` +
      `defence removed ${fmt(g.defenceRemoved)}, cards damaged ${fmt(g.damaged)}, cards destroyed ${fmt(g.destroyed)}`,
    `Hit rate: ${fmt(g.attacks ? (hits / g.attacks) * 100 : 0)}% of attacks hit a card`,
    `Blue lock-out (turn with 0 blue joins): ${pct(result.lockStats.playersEver * games / result.lockStats.players)} of players ever, ${pct(result.lockStats.players3Plus * games / result.lockStats.players)} for 3+ turns in a row, ${pct(result.lockStats.playersLockedAtEnd * games / result.lockStats.players)} locked when game ended; ${pct(result.lockStats.gamesAny)} of games affected; ${fmt(result.lockStats.lockedTurns / result.lockStats.players, 2)} locked turns per player`,
    `Defence tokens added ${fmt(g.defenceAdded)}, repairs ${fmt(g.repairs)}, jams ${fmt(g.jams)} (resources blocked ${fmt(g.jamBlocked)}, of which blue ${fmt(g.jamBlockedBlue)}), salvaged ${fmt(g.salvaged)}`,
    `Blue spend per game: stage ${fmt(g.staged)}, draw ${fmt(g.draws)}, salvage ${fmt(g.salvaged * config.salvageCost)}`,
  ].join('\n');
}
