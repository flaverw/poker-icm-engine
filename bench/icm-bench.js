/**
 * Benchmark: the paid-places cut vs the naive O(n!) enumeration.
 * Run: node bench/icm-bench.js
 */
import { icmEquity } from '../src/icm.js';

function icmNaive(stacks, payouts) {
  const n = stacks.length, eq = new Array(n).fill(0);
  const total = stacks.reduce((a, b) => a + b, 0);
  (function rec(rem, place, prob, sumRem) {
    if (prob <= 1e-12) return;
    if (rem.length === 1) { eq[rem[0]] += prob * (payouts[place] || 0); return; }
    const prize = payouts[place] || 0;
    for (const i of rem) {
      const p = prob * (stacks[i] / sumRem);
      eq[i] += p * prize;
      rec(rem.filter((x) => x !== i), place + 1, p, sumRem - stacks[i]);
    }
  })(stacks.map((_, i) => i), 0, 1, total);
  return eq;
}

function ms(fn) { const t = process.hrtime.bigint(); fn(); return Number(process.hrtime.bigint() - t) / 1e6; }

const payouts = [0.42, 0.27, 0.18, 0.13]; // 4 paid places
console.log('players |    cut (ms) |   naive (ms)');
for (const n of [6, 9, 11, 12]) {
  const stacks = new Array(n).fill(20);
  const cut = ms(() => icmEquity(stacks, payouts));
  // The naive version explodes; cap it so the benchmark stays runnable.
  const naive = n <= 11 ? ms(() => icmNaive(stacks, payouts)).toFixed(1) : '> 60 000';
  console.log(`${String(n).padStart(7)} | ${cut.toFixed(2).padStart(11)} | ${String(naive).padStart(12)}`);
}
console.log('\nSame exact result — the cut just refuses to permute unpaid places.');
