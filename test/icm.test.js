import test from 'node:test';
import assert from 'node:assert/strict';
import { icmEquity, bubbleFactor, shoveEV } from '../src/icm.js';

/** Reference implementation WITHOUT the paid-places cut, to prove the cut is exact. */
function icmRef(stacks, payouts) {
  const n = stacks.length, eq = new Array(n).fill(0);
  const total = stacks.reduce((a, b) => a + b, 0);
  if (total <= 0) return eq;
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

test('heads-up 80/20 with 70/30 payouts', () => {
  const eq = icmEquity([80, 20], [70, 30]);
  assert.ok(Math.abs(eq[0] - 62) < 0.5, `eq0=${eq[0]}`);
  assert.ok(Math.abs(eq[1] - 38) < 0.5, `eq1=${eq[1]}`);
});

test('equity sums to the total prize pool', () => {
  const eq = icmEquity([30, 30, 40], [65, 35, 0]);
  assert.ok(Math.abs(eq.reduce((a, b) => a + b, 0) - 100) < 1e-9);
});

test('unpaid seats add nothing (5 players, 2 paid)', () => {
  const eq = icmEquity([50, 50, 20, 20, 10], [65, 35, 0, 0, 0]);
  assert.ok(Math.abs(eq.reduce((a, b) => a + b, 0) - 100) < 1e-9);
  // bigger stacks have more equity
  assert.ok(eq[0] > eq[2]);
});

test('paid-places cut is EXACT vs the naive reference', () => {
  const payoutsSets = [[1, 0, 0, 0, 0, 0], [0.5, 0.3, 0.2, 0, 0, 0], [0.42, 0.27, 0.18, 0.13, 0, 0]];
  let maxDiff = 0;
  for (let n = 2; n <= 7; n++) {
    const stacks = Array.from({ length: n }, (_, i) => 10 + i * 7);
    for (const p of payoutsSets) {
      const a = icmEquity(stacks, p), b = icmRef(stacks, p);
      for (let i = 0; i < n; i++) maxDiff = Math.max(maxDiff, Math.abs(a[i] - b[i]));
    }
  }
  assert.ok(maxDiff < 1e-12, `max diff ${maxDiff}`);
});

test('bubble factor ≥ 1 near the money', () => {
  const { bf, breakeven } = bubbleFactor([20, 20, 20, 20], [0.42, 0.27, 0.18, 0.13], 0, 1);
  assert.ok(bf > 1, `bf=${bf}`);
  assert.ok(breakeven > 0.5, `breakeven=${breakeven}`); // ICM tax → need >50% to call a flip
});

test('winner-take-all → bubble factor 1 (pure chip EV)', () => {
  const { bf } = bubbleFactor([20, 20, 20], [1, 0, 0], 0, 1);
  assert.ok(Math.abs(bf - 1) < 1e-6, `bf=${bf}`);
});

test('shoveEV: premium shoves, trash folds on the bubble', () => {
  const stacks = [20, 20, 20, 20], pay = [0.42, 0.27, 0.18, 0.13];
  const strong = shoveEV(stacks, pay, 0.85, 0.4, 1.5, 0, 1); // AA-ish
  const weak = shoveEV(stacks, pay, 0.35, 0.4, 1.5, 0, 1);   // trash, low fold equity
  assert.ok(strong.ev > 0, `strong.ev=${strong.ev}`);
  assert.ok(weak.ev < strong.ev);
});
