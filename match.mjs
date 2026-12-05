// Node CLI: node match.mjs [games] [seed] [players] [attacks: on|off] [maxDefence: number|inf] [damagedCounts: yes|no] [repairCost] [defenceCost] [finishRound: off|draw|spare] [turnOrder: fixed|fewestBlue] [moves: on|off] [moveMinGain] [moveGreen]
import { buildDeck, validateDeck } from './src/deck.js';
import { simulateMatches } from './src/match.js';
import { formatMatchReport } from './src/matchReport.js';

const [games = '100', seed = '1', players = '2', attacks = 'on', maxDefence = '1', damagedCounts = 'no', repairCost = '2', defenceCost = '2', finishRound = 'draw', turnOrder = 'fixed', moves = 'off', moveMinGain = '2', moveGreen = '1'] = process.argv.slice(2);
const deck = buildDeck();
const problems = validateDeck(deck);
if (problems.length) console.warn('Deck problems:', problems.join('; '));

const result = simulateMatches({
  games: Number(games),
  seed: Number(seed),
  deck,
  config: { players: Number(players), attacks: attacks !== 'off',
    finishRound,
    turnOrder,
    moves: moves === 'on',
    moveMinGain: Number(moveMinGain),
    moveGreen: Number(moveGreen),
    repairCost: Number(repairCost),
    defenceCost: Number(defenceCost),
    damagedCountsAsFilled: damagedCounts === 'yes',
    maxDefence: maxDefence === 'inf' ? Infinity : Number(maxDefence),
  },
});
console.log(formatMatchReport(result));
