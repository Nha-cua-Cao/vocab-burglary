import { describe, expect, it } from 'vitest';
import type { VocabItem } from '../../data/types';
import { filterCards, initialSelection, type ReviewCard } from './cards';

const card = (id: string, term: string, meaning: string): ReviewCard => ({
  unitId: 'u01',
  grammar: [],
  item: { id, term, meaning, partOfSpeech: 'n', examples: [] } as VocabItem,
});
const cards = [card('a', 'colleague', 'đồng nghiệp'), card('b', 'deadline', 'hạn chót'), card('c', 'commute', 'đi làm hằng ngày')];

describe('filterCards', () => {
  it('matches term or meaning ignoring diacritics and case', () => {
    expect(filterCards(cards, 'DONG nghiep').map(c => c.item.id)).toEqual(['a']);
    expect(filterCards(cards, 'han chot').map(c => c.item.id)).toEqual(['b']);
    expect(filterCards(cards, 'comm').map(c => c.item.id)).toEqual(['c']);
  });
  it('returns everything for an empty query and nothing for no match', () => {
    expect(filterCards(cards, '  ')).toHaveLength(3);
    expect(filterCards(cards, 'zzz')).toHaveLength(0);
  });
});

describe('initialSelection', () => {
  it('prefers the current unit', () => {
    expect(initialSelection(['u01', 'u02'], 'u02')).toBe('u02');
  });
  it('falls back to the first unit, then to "all"', () => {
    expect(initialSelection(['u01'], 'u09')).toBe('u01');
    expect(initialSelection([], 'u09')).toBe('all');
  });
});
