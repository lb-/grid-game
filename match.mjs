// Node CLI: node match.mjs [games] [seed] [players] [attacks: on|off]
import { buildDeck, validateDeck } from './src/deck.js';
import { simulateMatches } from './src/match.js';
import { formatMatchReport } from './src/matchReport.js';

const [games = '100', seed = '1', players = '2', attacks = 'on'] = process.argv.slice(2);
const deck = buildDeck();
const problems = validateDeck(deck);
if (problems.length) console.warn('Deck problems:', problems.join('; '));

const result = simulateMatches({
  games: Number(games),
  seed: Number(seed),
  deck,
  config: { players: Number(players), attacks: attacks !== 'off' },
});
console.log(formatMatchReport(result));
