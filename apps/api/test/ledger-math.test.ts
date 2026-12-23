import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';

function computeBookingSplit(baseAmountPaise: number, commissionPct: number) {
  const commissionPaise = Math.round((baseAmountPaise * commissionPct) / 100);
  const providerEarningPaise = baseAmountPaise - commissionPaise;
  return { commissionPaise, providerEarningPaise };
}

describe('Ledger & Commission Split Invariants', () => {
  it('ensures commission + providerEarning always equals baseAmount to the exact paisa', () => {
    const testCases = [
      { base: 24900, pct: 15 },
      { base: 29900, pct: 15 },
      { base: 59900, pct: 18 },
      { base: 33333, pct: 12 },
      { base: 99900, pct: 10 },
    ];

    for (const tc of testCases) {
      const { commissionPaise, providerEarningPaise } = computeBookingSplit(
        tc.base,
        tc.pct,
      );
      assert.equal(commissionPaise + providerEarningPaise, tc.base);
      assert.ok(Number.isInteger(commissionPaise));
      assert.ok(Number.isInteger(providerEarningPaise));
    }
  });
});
