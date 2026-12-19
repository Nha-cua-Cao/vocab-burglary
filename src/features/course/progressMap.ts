import { parseSessionKey } from '../../engine/session-order';
import type { SessionStatus } from '../../storage/types';

export type ChipState = 'done' | 'current' | 'locked' | 'skipped';

export interface Chip {
  index: number;
  key: string;
  lesson: number;
  unit: number;
  state: ChipState;
}

/** Chips of the personal order. Sessions before `currentIndex` are done (or skipped-unavailable). */
export function buildChips(
  sessionOrder: string[],
  currentIndex: number,
  completed: boolean,
  statuses: ReadonlyMap<number, SessionStatus>,
): Chip[] {
  return sessionOrder.map((key, index) => {
    const { lesson, unit } = parseSessionKey(key);
    let state: ChipState;
    if (completed || index < currentIndex) state = statuses.get(index) === 'skipped-unavailable' ? 'skipped' : 'done';
    else if (index === currentIndex) state = 'current';
    else state = 'locked';
    return { index, key, lesson, unit, state };
  });
}

/** Matrix of `lessons × units`: the state of each (lesson, unit) session. */
export function buildMatrix(chips: Chip[], unitCount: number, lessonCount = 4): ChipState[][] {
  const rows: ChipState[][] = Array.from({ length: lessonCount }, () => Array<ChipState>(unitCount).fill('locked'));
  for (const c of chips) {
    const row = rows[c.lesson - 1];
    if (row && c.unit >= 1 && c.unit <= unitCount) row[c.unit - 1] = c.state;
  }
  return rows;
}

export const unitLabel = (unit: number): string => `U${String(unit).padStart(2, '0')}`;
