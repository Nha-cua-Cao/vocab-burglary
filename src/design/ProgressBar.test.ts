import { describe, expect, it } from 'vitest';
import { progressFraction } from './ProgressBar';

describe('progressFraction', () => {
  it('clamps to [0, 1]', () => {
    expect(progressFraction(5, 10)).toBe(0.5);
    expect(progressFraction(-3, 10)).toBe(0);
    expect(progressFraction(30, 10)).toBe(1);
  });

  it('is 0 for invalid input', () => {
    expect(progressFraction(1, 0)).toBe(0);
    expect(progressFraction(Number.NaN, 10)).toBe(0);
  });
});
