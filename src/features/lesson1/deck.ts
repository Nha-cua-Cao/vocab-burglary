import type { GrammarItem, VocabExample, VocabItem } from '../../data/types';

/** Fisher–Yates on a copy. */
export function shuffled<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

export interface Lesson1Draft {
  cardOrder: string[];
  index: number;
  viewed: string[];
}

/**
 * Reads a stored draft defensively. Only the viewed ids that still exist are kept. The order is always
 * reshuffled by the caller, so the stored `cardOrder`/`index` are informative only.
 */
export function restoreViewed(state: Record<string, unknown> | undefined, validIds: readonly string[]): Set<string> {
  const raw = state?.viewed;
  const known = new Set(validIds);
  const out = new Set<string>();
  if (Array.isArray(raw)) for (const id of raw) if (typeof id === 'string' && known.has(id)) out.add(id);
  return out;
}

export const SWIPE_THRESHOLD_PX = 60;

/** -1 = previous card (swipe right), 1 = next card (swipe left), 0 = not enough movement. */
export function swipeDirection(dx: number, threshold = SWIPE_THRESHOLD_PX): -1 | 0 | 1 {
  if (dx <= -threshold) return 1;
  if (dx >= threshold) return -1;
  return 0;
}

/** Rubber-band easing: follows the finger, never exceeds `limit`, and resists twice as hard at the ends. */
export function rubberBand(dx: number, atEdge: boolean, limit = 140): number {
  const resistance = atEdge ? 0.5 : 1;
  const mag = Math.abs(dx);
  const eased = limit * (1 - 1 / ((mag * resistance) / limit + 1));
  return Math.sign(dx) * eased;
}

/** Next index without wrapping. */
export const stepIndex = (index: number, dir: -1 | 1, length: number): number => Math.min(length - 1, Math.max(0, index + dir));

/** The example shown on the back of the card: the first `flashcard`-role example. */
export function flashcardExample(item: VocabItem): VocabExample | undefined {
  return item.examples.find(e => e.role === 'flashcard') ?? item.examples[0];
}

/** The grammar point of the card's flashcard example. */
export function grammarForCard(item: VocabItem, grammar: readonly GrammarItem[]): GrammarItem | undefined {
  const ex = flashcardExample(item);
  return ex ? grammar.find(g => g.id === ex.grammarId) : undefined;
}
