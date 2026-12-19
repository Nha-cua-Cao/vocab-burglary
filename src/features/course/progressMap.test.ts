import { describe, expect, it } from 'vitest';
import { buildChips, buildMatrix, unitLabel } from './progressMap';

const order = ['1st_Unit01', '2nd_Unit01', '1st_Unit02', '3rd_Unit01', '2nd_Unit02', '4th_Unit01'];

describe('buildChips', () => {
  it('marks done / current / locked in progress mode', () => {
    const chips = buildChips(order, 2, false, new Map());
    expect(chips.map(c => c.state)).toEqual(['done', 'done', 'current', 'locked', 'locked', 'locked']);
    expect(chips[2]).toMatchObject({ lesson: 1, unit: 2, index: 2 });
  });

  it('shows skipped-unavailable sessions', () => {
    const chips = buildChips(order, 2, false, new Map([[1, 'skipped-unavailable' as const]]));
    expect(chips[1]?.state).toBe('skipped');
    expect(chips[0]?.state).toBe('done');
  });

  it('has no current chip once completed', () => {
    const chips = buildChips(order, order.length, true, new Map());
    expect(chips.every(c => c.state === 'done')).toBe(true);
  });
});

describe('buildMatrix', () => {
  it('lays sessions out by lesson row and unit column', () => {
    const m = buildMatrix(buildChips(order, 2, false, new Map()), 2);
    expect(m).toHaveLength(4);
    expect(m[0]).toEqual(['done', 'current']); // lesson 1: U01 done, U02 current
    expect(m[1]).toEqual(['done', 'locked']);
    expect(m[2]).toEqual(['locked', 'locked']);
    expect(m[3]).toEqual(['locked', 'locked']);
  });
});

describe('unitLabel', () => {
  it('pads to two digits', () => {
    expect(unitLabel(3)).toBe('U03');
    expect(unitLabel(12)).toBe('U12');
  });
});
