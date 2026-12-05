# Grid Card Game: Rules & Initial Deck (Draft v2)

Browser game (JavaScript). Stack TBD. All numbers are starting values for playtesting.

## 1. Components
- **Deck:** 54 cards per player (a multiple of six). Every player has an identical, separate copy. Special cards may be added later.
- **Card:** square with 4 edges. Each edge is **Blue**, **Green**, **Red** or **Blank**.
  - 🟦 Blue = energy
  - 🟩 Green = strategy / defence
  - 🟥 Red = attack
- **Board:** one 6x6 grid per player. Rows and columns are numbered 1-6.
- **Players:** 2 for now; the design must allow more.

## 2. Setup
1. Each player shuffles their deck.
2. Each player draws 6 cards. This is a one-off. There is no draw each turn.
3. **Free mulligan:** if your opening hand has fewer than 2 cards with a blue edge, you may shuffle it back and draw 6 new cards. You may repeat until the hand qualifies. It costs nothing.

## 3. Landing turn (turn 1)
- Place **3 cards** from your hand onto **outer-edge, non-corner** cells. They may touch each other.
- No resources are produced or spent.
- Joins between these cards feed turn 2.

## 4. Card states
`In deck → In hand → Staged → On grid (healthy / defended / damaged) → Destroyed (own pile)`

- **Staged:** chosen for placement this turn. Visible to opponents, but cannot be attacked or removed.
- **Defended:** has a defence token. **Maximum 1 token per card.**
- **Damaged:** flipped upside down. Produces nothing.
- **Destroyed:** removed from the grid into the owner's **destroyed pile**. It is out of play, but a blue action can salvage it back into hand (section 8).

## 5. Rotation
- When a card is placed it can be put in **any rotation**.
- Once on the grid it cannot be rotated.

## 6. Resources
- Each **joined edge** gives 1 resource of that colour. A join is two orthogonally adjacent placed cards with matching, non-blank colours.
- A card can take part in up to 4 joins.
- Blank edges give nothing, and neither does blank-to-blank. Mismatched colours give nothing and have no penalty.
- **Damaged cards produce nothing.**
- Resources are counted at the **start of your turn** from the board as it stands.
- There is **no free blue**. All blue comes from joins, so the landing turn should aim for at least one blue join.
- **Jammed joins** (section 8) produce nothing at the start of the owner's next turn.
- Unspent resources are lost at end of turn.

## 7. Turn flow (turn 2 onwards)
1. Gain resources (joined edges).
2. Spend on actions and attacks, in any order.
3. Unspent resources are discarded.
4. Position all staged cards on the grid. Each must be **orthogonally adjacent** to an existing card (any rotation).
5. **End of round** (after the last player's turn): check for a win (section 10).

## 8. Spending
| Resource | Actions |
|---|---|
| 🟦 Blue | Draw a card (only if deck non-empty) · Stage a card from hand · **Salvage** a card from your destroyed pile into your hand (**1 blue**) |
| 🟩 Green | Repair a damaged card (**2 green**) · Add a defence token to a placed card (**2 green**) · **Jam** an opponent's red join (**2 green**) |
| 🟥 Red | Attacks only |

- Several cards can be staged per turn (1 blue each).
- **Jam:** choose one **red** join on an opponent's grid. It produces nothing at the start of that opponent's next turn, then returns. Only red joins can be jammed (blue and green cannot). Jamming never damages a card.
- **Salvage:** take any card from your own destroyed pile into your hand. It then needs to be staged (1 blue) as normal.

## 9. Attacks
- **Red only.** There is no blue cost.
- Each attack is separate: **declare the target opponent first, then pay and roll.**
- A d6 value is the row or column.
- **2 red:** roll 2 dice. One is X, the other is Y, giving one target cell.
- **3 red:** roll 3 dice. Choose any two as X/Y in any combination, giving one target cell.
- Only blocks of 2 or 3 red. Several attacks per turn are allowed, each with its own target.

**Hit resolution** on the target's grid cell:
1. Defence token present → remove the token.
2. Else card healthy → becomes damaged.
3. Else card damaged → destroyed.
4. Empty → miss.

## 10. Win and elimination
- **Win (finish round):** at the **end of every round**, after every remaining player has taken their turn, check all grids together. A player whose 36 cells are all filled with **undamaged** cards wins. Everyone therefore gets the same number of turns. A damaged card still occupies its cell but does not count, so it must be repaired first.
- **Tie:** if several players are full at the same end-of-round check, they **share the win**.
- **Eliminated:** empty cells > (cards in hand + staged + deck). Checked at the start of your turn and after any attack that destroys a card.
- Eliminated players stop playing and can no longer be targeted.
- A full grid does not stop play mid-round: remaining players still take their turn, and may attack to break the full grid before the check.

## 11. Initial deck (54 cards)
Perimeter cells: 20 (16 sides, 4 corners). So exactly 20 cards have a blank edge: 16 with one blank and 4 with two blanks. Edge order is irrelevant, because cards can be rotated.

### No blanks (32)
| Qty | Edges |
|---|---|
| 1 | 🟦🟦🟦🟦 |
| 1 | 🟩🟩🟩🟩 |
| 1 | 🟥🟥🟥🟥 |
| 1 | 🟦🟦🟦🟩 |
| 1 | 🟦🟦🟦🟥 |
| 1 | 🟩🟩🟩🟦 |
| 1 | 🟩🟩🟩🟥 |
| 1 | 🟥🟥🟥🟦 |
| 1 | 🟥🟥🟥🟩 |
| 4 | 🟦🟦🟩🟩 |
| 3 | 🟦🟦🟥🟥 |
| 3 | 🟩🟩🟥🟥 |
| 6 | 🟦🟦🟩🟥 |
| 4 | 🟦🟩🟩🟥 |
| 5 | 🟦🟩🟥🟥 |

### One blank (16)
| Qty | Edges |
|---|---|
| 2 | 🟦🟦🟦⬜ |
| 2 | 🟩🟩🟩⬜ |
| 2 | 🟥🟥🟥⬜ |
| 4 | 🟦🟩🟥⬜ |
| 1 | 🟦🟦🟩⬜ |
| 1 | 🟦🟦🟥⬜ |
| 1 | 🟩🟩🟦⬜ |
| 1 | 🟩🟩🟥⬜ |
| 1 | 🟥🟥🟦⬜ |
| 1 | 🟥🟥🟩⬜ |

### Two blanks (4)
| Qty | Edges |
|---|---|
| 1 | 🟦🟩⬜⬜ |
| 1 | 🟦🟥⬜⬜ |
| 1 | 🟩🟥⬜⬜ |
| 1 | 🟦🟦⬜⬜ |

### Edge totals (216 edges)
| Colour | Edges | Share |
|---|---|---|
| 🟦 Blue | 67 | 31% |
| 🟩 Green | 63 | 29% |
| 🟥 Red | 62 | 29% |
| ⬜ Blank | 24 | 11% |

A full grid needs 36 of the 54 cards, so 18 can be lost before elimination.

## 12. Tuning levers (for playtesting)
- Grid size (fixed at 6x6 so a d6 maps to rows and columns; solo simulation with the 54-card deck: about 12 turns to fill, median 11)
- Free blue amount (currently 0; 1 per turn is a fallback)
- Mulligan threshold (currently 2 blue-edge cards)
- Deck colour balance and blank counts
- Attack block sizes and costs
- Repair cost (currently 2 green) and defence cost (currently 2 green)
- Defence cap (currently 1 per card)
- Deck size: 54 (multiple of six). Going from 48 to 54 cards made no meaningful difference to lock-outs, length or balance
- Jam cost (currently 2 green, red joins only) and salvage cost (currently 1 blue)
- Simulation (2 players, bots, 54-card deck, jam + salvage, about 1,200 games): about 11-12 rounds to win (median 11), about 2.5 cards destroyed per game, about 25 attacks per game, ~99% of games end by a full grid; first player wins about 59% (jam favours the first player), ties under 1%. Jam is used about 17 times per game, salvage about 1.5 times

## 13. Open items
- **Blue lock-out (accepted as part of the strategy):** a player with no blue joins (usually after attacks damage their blue cards) cannot draw or stage. In simulation about 1 in 10 players is locked out at some point, about 1 in 20 for 3+ turns in a row, and about 1 in 5 games has at least one lock-out. Recovery is by repairing blue-producing cards (2 green each). No extra rule is planned.
- **First-player advantage:** the finish-round rule brings it to about 50/50 in simulation (60-66% without it). "Fewest landing blue joins goes first" was tested and overcorrects, so it is not used.
- Move action was removed (simulated, almost never used)
- **First-player advantage returned with jam** (about 59/41): jam at 2 green favours whoever jams first. Attacks are also weaker (red jammed), so attacks are being tuned next.
- Multi-player (3+) balance is untested; bot targeting skews the results
- Data model and tech stack
- Multiplayer turn order and UI
