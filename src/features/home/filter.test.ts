import { describe, expect, it } from 'vitest';
import catalog from '../../../public/data/catalog.json';
import type { CatalogEntry } from '../../data/types';
import {
  deriveOptions,
  EMPTY_FILTERS,
  filterCourses,
  FILTER_STORAGE_KEY,
  loadFilters,
  matchesQuery,
  normalizeText,
  sanitizeFilters,
  saveFilters,
} from './filter';

const course = catalog.courses[0] as CatalogEntry;
const other: CatalogEntry = {
  ...course,
  id: 'fr-en',
  title: 'French basics',
  subtitle: null,
  description: 'Bonjour',
  targetLanguage: { code: 'fr', name: 'Français', englishName: 'French', speechLocale: 'fr-FR' },
  learnerLanguage: { code: 'en', name: 'English', englishName: 'English', speechLocale: 'en-US' },
  level: { from: 'A2', to: 'B1', framework: 'CEFR' },
  tags: ['travel', 'work'],
};
const all = [course, other];

describe('normalizeText', () => {
  it('removes diacritics, case and đ', () => {
    expect(normalizeText('Công Sở')).toBe('cong so');
    expect(normalizeText('Đường')).toBe('duong');
  });
});

describe('search', () => {
  it('"cong so" matches "công sở" in the text', () => {
    const c = { ...course, description: 'Tình huống công sở hằng ngày' };
    expect(matchesQuery(c, 'cong so')).toBe(true);
    expect(matchesQuery(c, 'CÔNG SỞ')).toBe(true);
    expect(matchesQuery(c, 'khong co')).toBe(false);
  });
  it('searches title, subtitle and tags', () => {
    expect(matchesQuery(course, 'work life')).toBe(true);
    expect(matchesQuery(course, 'nguoi di lam')).toBe(true);
    expect(matchesQuery(course, 'daily-life')).toBe(true);
  });
  it('empty query matches everything', () => {
    expect(matchesQuery(course, '   ')).toBe(true);
  });
});

describe('filters', () => {
  it('derives options from data', () => {
    const o = deriveOptions(all);
    expect(o.targets.map(l => l.code).sort()).toEqual(['en', 'fr']);
    expect(o.learners.map(l => l.code).sort()).toEqual(['en', 'vi']);
    expect(o.levels).toEqual(['A2', 'B1']);
    expect(o.tags).toContain('travel');
    expect(o.tags).toContain('work');
  });
  it('combines filters', () => {
    expect(filterCourses(all, { ...EMPTY_FILTERS, target: 'en' }, '')).toEqual([course]);
    expect(filterCourses(all, { ...EMPTY_FILTERS, learner: 'en' }, '')).toEqual([other]);
    expect(filterCourses(all, { ...EMPTY_FILTERS, level: 'B1' }, '')).toEqual([course]);
    expect(filterCourses(all, { ...EMPTY_FILTERS, tags: ['work'] }, '')).toHaveLength(2);
    expect(filterCourses(all, { ...EMPTY_FILTERS, tags: ['work', 'travel'] }, '')).toEqual([other]);
    expect(filterCourses(all, { ...EMPTY_FILTERS, target: 'en', tags: ['travel'] }, '')).toEqual([]);
    expect(filterCourses(all, { ...EMPTY_FILTERS, level: 'A2' }, 'french')).toEqual([other]);
  });
});

describe('persistence', () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it('round-trips', () => {
    const s = mem();
    const f = { target: 'en', learner: 'vi', level: 'B1', tags: ['work'] };
    saveFilters(s, f);
    expect(loadFilters(s)).toEqual(f);
  });
  it('tolerates garbage and missing storage', () => {
    const s = mem();
    s.setItem(FILTER_STORAGE_KEY, '{nope');
    expect(loadFilters(s)).toEqual(EMPTY_FILTERS);
    s.setItem(FILTER_STORAGE_KEY, JSON.stringify({ target: 5, tags: [1] }));
    expect(loadFilters(s)).toEqual(EMPTY_FILTERS);
    expect(loadFilters(undefined)).toEqual(EMPTY_FILTERS);
  });
  it('drops stale choices', () => {
    const o = deriveOptions(all);
    expect(sanitizeFilters({ target: 'zz', learner: 'vi', level: 'C2', tags: ['work', 'gone'] }, o)).toEqual({
      target: '',
      learner: 'vi',
      level: '',
      tags: ['work'],
    });
  });
});
