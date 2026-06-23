# poker-icm-engine

Exact tournament **ICM** (Independent Chip Model) in dependency-free Node.js: equity, **bubble factor**, and **shove EV** — with an optimisation that keeps the exact model fast enough for real-time use.

## Why it matters

ICM is the maths behind every short-stack tournament decision. The textbook
Malmuth-Harville computation enumerates all finishing orders — **O(n!)**, which
becomes unusable past ~11 players. This engine returns the **exact same numbers**
but only descends through the *paid* finishing places: beyond the last paid spot
every prize is 0, so permuting the rest changes nothing. That cut turns the cost
into **O(P(n, k))** with `k` = number of paid places (3-5 in practice).

```
players |  cut (ms) |  naive (ms)
      9 |      ~0.1 |       ~28
     11 |      ~0.9 |     ~2 100
     12 |      ~1.8 |   > 60 000     (naive runs for minutes)
```
Indicative, varies by machine — same exact result either way. See `bench/icm-bench.js`.

## Install

```bash
npm install   # no runtime dependencies
```

## Usage

```js
import { icmEquity, bubbleFactor, shoveEV } from 'poker-icm-engine';

// Expected prize share per player (sums to the prize pool)
icmEquity([80, 20], [70, 30]);            // → [~62, ~38]

// Bubble factor of player 0 vs player 1
const { bf, breakeven } = bubbleFactor([20, 20, 20, 20], [0.42, 0.27, 0.18, 0.13]);
// bf > 1 near the money; `breakeven` is the equity you need to call a flip.

// EV of open-shoving, with fold equity and dead money
const { ev } = shoveEV([20, 20, 20, 20], [0.42, 0.27, 0.18, 0.13],
                       /* eq */ 0.85, /* foldEquity */ 0.4, /* dead */ 1.5);
```

## API

| Function | Returns |
|---|---|
| `icmEquity(stacks, payouts)` | `number[]` — expected payout per player |
| `bubbleFactor(stacks, payouts, hero?, villain?)` | `{ bf, breakeven, dWin, dLose }` |
| `shoveEV(stacks, payouts, eq, foldEquity, dead, hero?, villain?)` | `{ ev, bf, breakeven }` |

## Tests

```bash
npm test
```
Covers the canonical values, the prize-pool conservation, the bubble-factor
invariants, and a property test proving the paid-places cut is **bit-identical**
to the naive enumeration for n = 2..7.

## Architecture

Pure functions, no state, no dependencies. The recursion is the only non-trivial
piece; it is documented inline in `src/icm.js`.

## License

© 2026 Flavien Verwaerde — All rights reserved. See LICENSE (proprietary, evaluation only).
