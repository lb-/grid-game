// Node CLI: node run.mjs [games] [seed] [planner|greedy|random] [freeBlue] [minBlueCards]
import { buildDeck, validateDeck } from './src/deck.js';
import { simulate } from './src/simulator.js';
import { formatReport } from './src/report.js';

const [games = '1000', seed = '1', policy = 'planner', freeBlue = '0', minBlueCards = '2'] = process.argv.slice(2);
const deck = buildDeck();
const problems = validateDeck(deck);
if (problems.length) console.warn('Deck problems:', problems.join('; '));

const result = simulate({ games: Number(games), seed: Number(seed), deck, config: { policy, freeBlue: Number(freeBlue), minBlueCards: Number(minBlueCards) } });
console.log(formatReport(result));
