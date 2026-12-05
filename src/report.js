const fmt = (n, digits = 2) => (n == null ? '-' : Number(n).toFixed(digits));

export function formatReport(result) {
  const { config, deck, turnsToFull: t, perTurnAverage: avg } = result;
  const e = deck.edgeCounts;
  const lines = [
    `Games: ${result.games}  Seed: ${result.seed}  Policy: ${config.policy}`,
    `Grid: ${config.gridSize}x${config.gridSize}  Free blue/turn: ${config.freeBlue}  Landing cards: ${config.landingCards}`,
    '',
    `Deck: ${deck.total} cards | edges B${e.B} G${e.G} R${e.R} blank${e._} | ` +
      `1-blank ${deck.singleBlank}, 2-blank ${deck.doubleBlank}`,
    '',
    `Mulligan: ${config.minBlueCards ? `until ${config.minBlueCards}+ cards with blue (avg ${fmt(result.avgMulligans)} redraws)` : 'none'}`,
    `Completed grid: ${fmt(result.completionRate * 100, 1)}%  Stuck with no blue: ${fmt(result.stuckRate * 100, 1)}%`,
    `Turn grid filled: mean ${fmt(t.mean, 1)} | min ${t.min} | p10 ${t.p10} | median ${t.median} | p90 ${t.p90} | max ${t.max}`,
    '',
    `Average resources per turn (turn 2+): blue ${fmt(avg.blue)} (incl. free), joined B ${fmt(avg.B)}, G ${fmt(avg.G)}, R ${fmt(avg.R)}`,
    '',
    'Turn  Active  Blue  Green  Red',
  ];
  const checkpoints = new Set([2, 3, 5, 8, 10, 15, 20, 25, 30, 40]);
  for (const row of result.timeline) {
    if (!checkpoints.has(row.turn)) continue;
    lines.push(
      `${String(row.turn).padStart(4)}  ${String(row.gamesActive).padStart(6)}  ` +
        `${fmt(row.blue).padStart(4)}  ${fmt(row.G).padStart(5)}  ${fmt(row.R).padStart(3)}`,
    );
  }
  return lines.join('\n');
}
