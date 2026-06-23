/**
 * Exact tournament ICM (Independent Chip Model) engine.
 *
 * Implements the Malmuth-Harville model exactly, plus the two derived metrics
 * that matter for short-stack tournament decisions: the bubble factor and the
 * shove EV.
 *
 * Key optimisation: the recursion only descends through the *paid* finishing
 * positions. Beyond the last paid place every prize is 0, so permuting the
 * remaining players cannot change any equity. Cutting the recursion there turns
 * the naive O(n!) enumeration into O(P(n, k)) where k = number of paid places
 * (typically 3-5) — exact, just bounded. See README for the benchmark.
 *
 * @module icm
 */

/**
 * ICM equity per player: expected prize-money share given chip stacks.
 * The result sums to the total of the paid prizes.
 *
 * @param {number[]} stacks   Chip stacks, one per player.
 * @param {number[]} payouts  Prize for finishing 1st, 2nd, … (same currency unit). Unpaid places = 0.
 * @returns {number[]} Expected payout per player, aligned with `stacks`.
 */
export function icmEquity(stacks, payouts) {
  const n = stacks.length;
  const eq = new Array(n).fill(0);
  const total = stacks.reduce((a, b) => a + b, 0);
  if (total <= 0) return eq;

  // Number of paid finishing places (index of the last non-zero payout + 1).
  let paid = 0;
  for (let k = 0; k < payouts.length; k++) if (payouts[k] > 0) paid = k + 1;
  if (paid <= 0) return eq;

  (function rec(remaining, place, prob, sumRemaining) {
    if (prob <= 1e-12 || place >= paid) return; // beyond paid places: nothing left to win
    if (remaining.length === 1) {
      eq[remaining[0]] += prob * (payouts[place] || 0);
      return;
    }
    const prize = payouts[place] || 0;
    for (const i of remaining) {
      // P(player i finishes next) ∝ their share of the remaining chips (Harville).
      const p = prob * (stacks[i] / sumRemaining);
      if (prize > 0) eq[i] += p * prize;
      rec(remaining.filter((x) => x !== i), place + 1, p, sumRemaining - stacks[i]);
    }
  })(stacks.map((_, i) => i), 0, 1, total);

  return eq;
}

/**
 * Bubble factor of `hero` versus `villain`: how much losing a flip costs in ICM
 * terms relative to how much winning it gains. ≥ 1 near the money; the higher it
 * is, the tighter you must play. `breakeven` is the pot equity you need to call
 * an all-in for chips you can both lose.
 *
 * @param {number[]} stacks
 * @param {number[]} payouts
 * @param {number} [hero=0]
 * @param {number} [villain=1]
 * @returns {{bf:number, breakeven:number, dWin:number, dLose:number}}
 */
export function bubbleFactor(stacks, payouts, hero = 0, villain = 1) {
  const R = Math.min(stacks[hero], stacks[villain]); // chips actually at risk
  const base = icmEquity(stacks, payouts);

  const win = stacks.slice(); win[hero] += R; win[villain] -= R;
  const lose = stacks.slice(); lose[hero] -= R; lose[villain] += R;

  const dWin = icmEquity(win, payouts)[hero] - base[hero];
  const dLose = base[hero] - icmEquity(lose, payouts)[hero];
  const bf = dWin > 1e-9 ? dLose / dWin : Infinity;
  return { bf, breakeven: bf / (1 + bf), dWin, dLose };
}

/**
 * EV (in ICM units) of open-shoving, accounting for fold equity. Reduces to the
 * sign of chip-EV under a winner-take-all structure; folds marginal flips on the
 * bubble and shoves premiums, as expected.
 *
 * @param {number[]} stacks
 * @param {number[]} payouts
 * @param {number} eq          Hero equity when called (0..1).
 * @param {number} foldEquity  Probability everyone folds (0..1).
 * @param {number} dead        Dead money already in the pot (same unit as stacks).
 * @param {number} [hero=0]
 * @param {number} [villain=1]
 * @returns {{ev:number, bf:number, breakeven:number}}
 */
export function shoveEV(stacks, payouts, eq, foldEquity, dead, hero = 0, villain = 1) {
  const R = Math.min(stacks[hero], stacks[villain]);
  const base = icmEquity(stacks, payouts)[hero];

  const win = stacks.slice(); win[hero] += R; win[villain] -= R;
  const lose = stacks.slice(); lose[hero] -= R; lose[villain] += R;

  const dWin = icmEquity(win, payouts)[hero] - base;
  const dLose = base - icmEquity(lose, payouts)[hero];

  // Conservative ICM value of winning the dead money: priced at the marginal
  // ICM value of one risked chip (dWin / R), so a steal is never over-valued.
  const gFold = R > 1e-9 ? dead * (dWin / R) : 0;
  const ev = foldEquity * gFold + (1 - foldEquity) * (eq * dWin - (1 - eq) * dLose);
  const bf = dWin > 1e-9 ? dLose / dWin : Infinity;
  return { ev, bf, breakeven: bf / (1 + bf) };
}
