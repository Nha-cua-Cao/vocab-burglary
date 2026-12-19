import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../design/Button';
import { GlassPanel } from '../../design/GlassPanel';
import { ScrollArea } from '../../design/ScrollArea';
import { AsyncView } from '../../data/AsyncView';
import { loadCatalog } from '../../data/loader';
import type { Catalog, Language } from '../../data/types';
import { useAsync } from '../../data/useAsync';
import { useT } from '../../i18n/context';
import { useTutorial } from '../../mascot/context';
import { enrollmentRepo } from '../../storage/enrollmentRepo';
import type { Enrollment } from '../../storage/types';
import { AssetImage } from './AssetImage';
import { CourseCard } from './CourseCard';
import {
  deriveOptions,
  EMPTY_FILTERS,
  filterCourses,
  isFiltering,
  loadFilters,
  sanitizeFilters,
  saveFilters,
  type HomeFilters,
} from './filter';
import s from './home.module.css';

const SEARCH_DEBOUNCE_MS = 150;

const session = (): Storage | undefined => {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
};

function Mascot({ name, pose, emoji }: { name: 'fox' | 'dog'; pose: string; emoji: string }) {
  return (
    <AssetImage
      className={s.mascot}
      src={`assets/mascot/mascot-${name}-${pose}.png`}
      fallback={
        <span className={s.mascotFallback} aria-hidden="true">
          {emoji}
        </span>
      }
    />
  );
}

function SelectFilter({
  label,
  value,
  allLabel,
  options,
  onChange,
}: {
  label: string;
  value: string;
  allLabel: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  // Hide a dimension that offers no choice at all.
  if (options.length === 0) return null;
  return (
    <label className={s.group}>
      <span className={s.groupLabel}>{label}</span>
      <select className={s.select} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{allLabel}</option>
        {options.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const langOptions = (langs: Language[]) => langs.map(l => ({ value: l.code, label: l.name }));

function HomeContent({ catalog, enrollments }: { catalog: Catalog; enrollments: Map<string, Enrollment> }) {
  const t = useT();
  const options = useMemo(() => deriveOptions(catalog.courses), [catalog]);
  const [filters, setFilters] = useState<HomeFilters>(() => sanitizeFilters(loadFilters(session()), options));
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const id = window.setTimeout(() => setQuery(input), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [input]);

  useEffect(() => saveFilters(session(), filters), [filters]);

  const visible = useMemo(() => filterCourses(catalog.courses, filters, query), [catalog, filters, query]);
  const patch = (p: Partial<HomeFilters>) => setFilters(f => ({ ...f, ...p }));
  const toggleTag = (tag: string) =>
    patch({ tags: filters.tags.includes(tag) ? filters.tags.filter(x => x !== tag) : [...filters.tags, tag] });
  const clear = () => {
    setFilters(EMPTY_FILTERS);
    setInput('');
    setQuery('');
  };

  // First visit: the provider skips it when the tutorial was completed or skipped before.
  useTutorial('home', catalog.courses.length > 0);

  const all = t('home.filter.all');
  return (
    <div className={s.page}>
      <GlassPanel className={s.hero} padding="none">
        <div className={s.heroText}>
          <AssetImage
            className={s.logo}
            src="assets/brand/logo-wordmark.png"
            alt={t('app.title')}
            fallback={<span className={s.logoText}>{t('app.title')}</span>}
          />
          <p className={s.tagline}>{t('app.tagline')}</p>
        </div>
        <div className={s.mascots} aria-hidden="true">
          <Mascot name="fox" pose="waving" emoji="🦊" />
          <Mascot name="dog" pose="waving" emoji="🐶" />
        </div>
      </GlassPanel>

      <GlassPanel className={s.toolbar} padding="none">
        <div className={s.searchRow}>
          <input
            className={s.search}
            type="search"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={t('home.searchPlaceholder')}
            aria-label={t('home.searchPlaceholder')}
            data-tour="home-search"
          />
          <Button variant="secondary" onClick={clear} disabled={!isFiltering(filters, input)}>
            {t('home.filter.clear')}
          </Button>
        </div>
        <div className={s.filters} data-tour="home-filters">
          <SelectFilter
            label={t('home.filter.targetLanguage')}
            value={filters.target}
            allLabel={all}
            options={langOptions(options.targets)}
            onChange={target => patch({ target })}
          />
          <SelectFilter
            label={t('home.filter.learnerLanguage')}
            value={filters.learner}
            allLabel={all}
            options={langOptions(options.learners)}
            onChange={learner => patch({ learner })}
          />
          <SelectFilter
            label={t('home.filter.level')}
            value={filters.level}
            allLabel={all}
            options={options.levels.map(l => ({ value: l, label: l }))}
            onChange={level => patch({ level })}
          />
          {options.tags.length > 0 && (
            <div className={s.group} role="group" aria-label={t('home.filter.tags')}>
              <span className={s.groupLabel}>{t('home.filter.tags')}</span>
              {options.tags.map(tag => (
                <button key={tag} type="button" className={s.chip} aria-pressed={filters.tags.includes(tag)} onClick={() => toggleTag(tag)}>
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>
      </GlassPanel>

      <ScrollArea className={s.gridScroll}>
        {visible.length === 0 ? (
          <div className={s.empty} role="status">
            <Mascot name="fox" pose="thinking" emoji="🦊" />
            <p>{t('home.empty')}</p>
            {isFiltering(filters, input) && (
              <Button variant="secondary" onClick={clear}>
                {t('home.filter.clear')}
              </Button>
            )}
          </div>
        ) : (
          <div className={s.grid}>
            {visible.map((c, i) => (
              <CourseCard key={c.id} course={c} enrollment={enrollments.get(c.id)} tourTarget={i === 0} />
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

/** Enrollments only decorate the cards, so a storage failure must not block the catalog. */
const loadEnrollments = async (): Promise<Map<string, Enrollment>> => {
  try {
    return new Map((await enrollmentRepo.getAll()).map(e => [e.courseId, e]));
  } catch {
    return new Map();
  }
};

export function HomePage() {
  const state = useAsync(async () => ({ catalog: await loadCatalog(), enrollments: await loadEnrollments() }), []);
  return <AsyncView state={state}>{d => <HomeContent catalog={d.catalog} enrollments={d.enrollments} />}</AsyncView>;
}
