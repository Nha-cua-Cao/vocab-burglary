import type { CatalogEntry, Language } from '../../data/types';

/** Lower-case, diacritic-free form used for matching ("công sở" → "cong so"). */
export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export interface HomeFilters {
  /** Language code, or '' for "all". */
  target: string;
  learner: string;
  /** `level.from`, or '' for "all". */
  level: string;
  /** Selected tags; a course must carry all of them. */
  tags: string[];
}

export const EMPTY_FILTERS: HomeFilters = { target: '', learner: '', level: '', tags: [] };

export const isFiltering = (f: HomeFilters, query: string): boolean =>
  query.trim() !== '' || f.target !== '' || f.learner !== '' || f.level !== '' || f.tags.length > 0;

/** Search haystack of a course: title, subtitle, description and tags. */
const haystack = (c: CatalogEntry): string => normalizeText([c.title, c.subtitle ?? '', c.description, ...c.tags].join(' '));

/** Every whitespace-separated word of the query must appear somewhere in the course text. */
export function matchesQuery(course: CatalogEntry, query: string): boolean {
  const q = normalizeText(query);
  if (!q) return true;
  const text = haystack(course);
  return q.split(' ').every(word => text.includes(word));
}

export function matchesFilters(course: CatalogEntry, f: HomeFilters): boolean {
  if (f.target && course.targetLanguage.code !== f.target) return false;
  if (f.learner && course.learnerLanguage.code !== f.learner) return false;
  if (f.level && course.level.from !== f.level) return false;
  return f.tags.every(tag => course.tags.includes(tag));
}

export function filterCourses(courses: CatalogEntry[], f: HomeFilters, query: string): CatalogEntry[] {
  return courses.filter(c => matchesFilters(c, f) && matchesQuery(c, query));
}

export interface FilterOptions {
  targets: Language[];
  learners: Language[];
  levels: string[];
  tags: string[];
}

const uniqueLanguages = (langs: Language[]): Language[] => {
  const byCode = new Map<string, Language>();
  for (const l of langs) if (!byCode.has(l.code)) byCode.set(l.code, l);
  return [...byCode.values()].sort((a, b) => a.name.localeCompare(b.name));
};

/** Filter options come from the catalog only; nothing is hard-coded. */
export function deriveOptions(courses: CatalogEntry[]): FilterOptions {
  return {
    targets: uniqueLanguages(courses.map(c => c.targetLanguage)),
    learners: uniqueLanguages(courses.map(c => c.learnerLanguage)),
    levels: [...new Set(courses.map(c => c.level.from))].sort(),
    tags: [...new Set(courses.flatMap(c => c.tags))].sort((a, b) => a.localeCompare(b)),
  };
}

export const FILTER_STORAGE_KEY = 'vb.home.filters';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string');

/** Reads persisted filters; any malformed or unavailable storage yields the empty state. */
export function loadFilters(storage: StorageLike | undefined): HomeFilters {
  try {
    const raw = storage?.getItem(FILTER_STORAGE_KEY);
    if (!raw) return EMPTY_FILTERS;
    const v = JSON.parse(raw) as Record<string, unknown>;
    const str = (x: unknown): string => (typeof x === 'string' ? x : '');
    return { target: str(v.target), learner: str(v.learner), level: str(v.level), tags: isStrings(v.tags) ? v.tags : [] };
  } catch {
    return EMPTY_FILTERS;
  }
}

export function saveFilters(storage: StorageLike | undefined, f: HomeFilters): void {
  try {
    storage?.setItem(FILTER_STORAGE_KEY, JSON.stringify(f));
  } catch {
    /* storage full or blocked: filters just are not persisted */
  }
}

/** Drops persisted choices that no longer exist in the catalog. */
export function sanitizeFilters(f: HomeFilters, o: FilterOptions): HomeFilters {
  return {
    target: o.targets.some(l => l.code === f.target) ? f.target : '',
    learner: o.learners.some(l => l.code === f.learner) ? f.learner : '',
    level: o.levels.includes(f.level) ? f.level : '',
    tags: f.tags.filter(t => o.tags.includes(t)),
  };
}
