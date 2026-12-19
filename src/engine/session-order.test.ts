import { describe, expect, it } from 'vitest';
import { generateSessionOrder, mulberry32, parseSessionKey, validateSessionOrder } from './session-order';

const EXAMPLE =
  '1st_Unit01, 1st_Unit02, 1st_Unit03, 2nd_Unit01, 2nd_Unit02, 2nd_Unit03, 1st_Unit04, 1st_Unit05, 3rd_Unit01, 2nd_Unit04, 2nd_Unit05, 3rd_Unit02, 3rd_Unit03, 3rd_Unit04, 1st_Unit06, 3rd_Unit05, 1st_Unit07, 2nd_Unit06, 4th_Unit01, 2nd_Unit07, 1st_Unit08, 3rd_Unit06, 4th_Unit02, 2nd_Unit08, 3rd_Unit07, 4th_Unit03, 4th_Unit04, 4th_Unit05, 3rd_Unit08, 4th_Unit06, 4th_Unit07, 1st_Unit09, 1st_Unit10, 2nd_Unit09, 2nd_Unit10, 1st_Unit11, 4th_Unit08, 1st_Unit12, 2nd_Unit11, 2nd_Unit12, 3rd_Unit09, 3rd_Unit10, 3rd_Unit11, 3rd_Unit12, 1st_Unit13, 1st_Unit14, 1st_Unit15, 2nd_Unit13, 2nd_Unit14, 2nd_Unit15, 4th_Unit09, 3rd_Unit13, 3rd_Unit14, 3rd_Unit15, 4th_Unit10, 4th_Unit11, 4th_Unit12, 4th_Unit13, 4th_Unit14, 4th_Unit15';

describe('session-order', () => {
  it('accepts the product-owner example order', () => {
    const order = EXAMPLE.split(', ').map(parseSessionKey);
    expect(order).toHaveLength(60);
    expect(validateSessionOrder(order, 15)).toBe(true);
  });

  it('rejects an order with two sessions swapped', () => {
    const order = EXAMPLE.split(', ').map(parseSessionKey);
    [order[0], order[1]] = [order[1]!, order[0]!];
    expect(validateSessionOrder(order, 15)).toBe(false);
  });

  it('rejects an order of the wrong length', () => {
    expect(validateSessionOrder([], 15)).toBe(false);
  });

  it('generates valid orders for 50 seeds with 15 units', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const r = generateSessionOrder(15, { seed });
      expect(r, `seed ${seed}`).not.toBeNull();
      expect(validateSessionOrder(r!.order, 15), `seed ${seed}`).toBe(true);
      expect(r!.order[0]!.key).toBe('1st_Unit01');
      expect(r!.seed).toBe(seed);
    }
  }, 120_000);

  it('is reproducible from its seed', () => {
    const a = generateSessionOrder(15, { seed: 7 });
    const b = generateSessionOrder(15, { seed: 7 });
    expect(a!.order.map(e => e.key)).toEqual(b!.order.map(e => e.key));
  });

  it('returns null when the time budget is exhausted', () => {
    expect(generateSessionOrder(15, { seed: 1, timeBudgetMs: 0 })).toBeNull();
  });

  it('parses and formats session keys', () => {
    expect(parseSessionKey('2nd_Unit07')).toEqual({ lesson: 2, unit: 7, key: '2nd_Unit07' });
    expect(() => parseSessionKey('5th_Unit01')).toThrow();
  });

  it('mulberry32 is deterministic and in [0,1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 20; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
