import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GrammarFile, VocabularyFile } from '../../data/types';
import { flashcardExample, grammarForCard, restoreViewed, rubberBand, shuffled, stepIndex, swipeDirection } from './deck';

describe('shuffled', () => {
  it('keeps the same items and does not mutate the input', () => {
    const src = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffled(src);
    expect([...out].sort()).toEqual(src);
    expect(src).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it('is deterministic for a given rng and differs between rngs', () => {
    const seq = (vals: number[]) => {
      let i = 0;
      return () => vals[i++ % vals.length] as number;
    };
    const a = shuffled([1, 2, 3, 4, 5], seq([0.1, 0.9, 0.5, 0.3]));
    const b = shuffled([1, 2, 3, 4, 5], seq([0.1, 0.9, 0.5, 0.3]));
    const c = shuffled([1, 2, 3, 4, 5], seq([0.99, 0.01, 0.7, 0.2]));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
});

describe('restoreViewed', () => {
  it('keeps only known string ids', () => {
    const set = restoreViewed({ viewed: ['a', 'zz', 3, 'b'] }, ['a', 'b', 'c']);
    expect([...set].sort()).toEqual(['a', 'b']);
  });
  it('tolerates missing or malformed drafts', () => {
    expect(restoreViewed(undefined, ['a']).size).toBe(0);
    expect(restoreViewed({ viewed: 'a' }, ['a']).size).toBe(0);
  });
});

describe('gestures', () => {
  it('needs 60px to swipe', () => {
    expect(swipeDirection(-59)).toBe(0);
    expect(swipeDirection(-60)).toBe(1);
    expect(swipeDirection(60)).toBe(-1);
    expect(swipeDirection(10)).toBe(0);
  });
  it('rubber band is monotonic, bounded and stiffer at the edge', () => {
    expect(rubberBand(0, false)).toBe(0);
    expect(rubberBand(100, false)).toBeGreaterThan(rubberBand(50, false));
    expect(rubberBand(10_000, false)).toBeLessThan(140);
    expect(rubberBand(100, true)).toBeLessThan(rubberBand(100, false));
    expect(rubberBand(-80, false)).toBeLessThan(0);
  });
  it('never wraps around', () => {
    expect(stepIndex(0, -1, 5)).toBe(0);
    expect(stepIndex(4, 1, 5)).toBe(4);
    expect(stepIndex(2, 1, 5)).toBe(3);
  });
});

describe('sample unit', () => {
  const read = <T>(unit: string, f: string): T =>
    JSON.parse(readFileSync(`public/data/courses/en-vi-b1-work-life/units/${unit}/${f}`, 'utf8')) as T;

  it.each(['u01', 'u02'])('every card of %s has a flashcard example whose grammar point exists', unit => {
    const vocab = read<VocabularyFile>(unit, 'vocabulary.json');
    const grammar = read<GrammarFile>(unit, 'grammar.json');
    expect(vocab.items.length).toBeGreaterThan(0);
    for (const item of vocab.items) {
      expect(flashcardExample(item)?.role).toBe('flashcard');
      expect(grammarForCard(item, grammar.items)).toBeDefined();
    }
  });
});
