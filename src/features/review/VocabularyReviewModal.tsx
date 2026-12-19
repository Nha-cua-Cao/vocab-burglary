import { useCallback, useMemo, useState, type KeyboardEvent } from 'react';
import { AsyncView } from '../../data/AsyncView';
import { loadUnitPart } from '../../data/loader';
import type { Course } from '../../data/types';
import { useAsync } from '../../data/useAsync';
import { IconButton } from '../../design/Button';
import { Modal } from '../../design/Modal';
import { ArrowLeftIcon, ArrowRightIcon } from '../../design/icons';
import { cx } from '../../design/cx';
import { useMediaQuery } from '../../design/useMediaQuery';
import { getLearnedUnitIds } from '../../engine/progression';
import { useT } from '../../i18n/context';
import { isTtsSupported, speak } from '../../speech/tts';
import { grammarForCard, stepIndex } from '../lesson1/deck';
import { Flashcard } from '../lesson1/Flashcard';
import { GrammarPanel } from '../lesson1/GrammarPanel';
import l1 from '../lesson1/lesson1.module.css';
import { useSwipe } from '../lesson1/useSwipe';
import { filterCards, initialSelection, type ReviewCard } from './cards';
import s from './review.module.css';

export interface VocabularyReviewModalProps {
  open: boolean;
  onClose: () => void;
  course: Course;
  /** Unit of the lesson the learner is on; preselected when listed. */
  currentUnitId: string;
}

/**
 * Flashcard browser over the units the learner may see. It is rendered in a portal on top of the lesson, which
 * stays mounted, and it never writes progress.
 */
export function VocabularyReviewModal({ open, onClose, course, currentUnitId }: VocabularyReviewModalProps) {
  const t = useT();
  return (
    <Modal open={open} onClose={onClose} title={t('common.reviewVocabulary')} closeLabel={t('common.close')} wide>
      <UnitLoader course={course} currentUnitId={currentUnitId} />
    </Modal>
  );
}

/** Mounted only while the modal is open, so the unit list is fresh each time (a lesson 1 may just have been completed). */
function UnitLoader({ course, currentUnitId }: { course: Course; currentUnitId: string }) {
  const state = useAsync(() => getLearnedUnitIds(course.id), [course.id]);
  return <AsyncView state={state}>{ids => <Browser course={course} unitIds={ids} currentUnitId={currentUnitId} />}</AsyncView>;
}

async function loadCards(courseId: string, unitIds: string[]): Promise<ReviewCard[]> {
  // loadUnitPart caches per file, so units are fetched once and only when first selected.
  const perUnit = await Promise.all(
    unitIds.map(async unitId => {
      const [vocab, grammar] = await Promise.all([
        loadUnitPart(courseId, unitId, 'vocabulary'),
        loadUnitPart(courseId, unitId, 'grammar'),
      ]);
      return vocab.items.map<ReviewCard>(item => ({ unitId, item, grammar: grammar.items }));
    }),
  );
  return perUnit.flat();
}

function Browser({ course, unitIds, currentUnitId }: { course: Course; unitIds: string[]; currentUnitId: string }) {
  const t = useT();
  const [selected, setSelected] = useState(() => initialSelection(unitIds, currentUnitId));
  const [query, setQuery] = useState('');
  const shown = selected === 'all' ? unitIds : [selected];
  const state = useAsync(() => loadCards(course.id, shown), [course.id, shown.join('|')]);

  const unitLabel = (id: string): string => {
    const u = course.units.find(x => x.id === id);
    return u ? `${t('lesson.unitLabel', { number: String(u.number).padStart(2, '0') })} · ${u.title}` : id;
  };

  return (
    <div className={s.body}>
      {unitIds.length > 1 && (
        <div className={s.units} role="group" aria-label={t('review.units')}>
          <button type="button" className={s.unitChip} aria-pressed={selected === 'all'} onClick={() => setSelected('all')}>
            {t('home.filter.all')}
          </button>
          {unitIds.map(id => (
            <button key={id} type="button" className={s.unitChip} aria-pressed={selected === id} onClick={() => setSelected(id)}>
              {unitLabel(id)}
            </button>
          ))}
        </div>
      )}
      <input
        className={s.search}
        type="search"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder={t('review.searchPlaceholder')}
        aria-label={t('review.searchPlaceholder')}
      />
      <AsyncView state={state}>
        {cards => <CardViewer key={`${selected}|${query}`} cards={filterCards(cards, query)} speechLocale={course.targetLanguage.speechLocale} />}
      </AsyncView>
    </div>
  );
}

/** Remounted whenever the unit or the search changes, which resets the position to the first card. */
function CardViewer({ cards, speechLocale }: { cards: ReviewCard[]; speechLocale: string }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const wide = useMediaQuery('(min-width: 1024px)');
  const [grammarOpen, setGrammarOpen] = useState(wide); // collapsed by default on small screens
  const canSpeak = useMemo(() => isTtsSupported(), []);
  const total = cards.length;

  const go = useCallback(
    (dir: -1 | 1) => {
      const next = stepIndex(index, dir, total);
      if (next === index) return;
      setIndex(next);
      setFlipped(false);
    },
    [index, total],
  );
  const swipe = useSwipe(index, total, go);

  if (total === 0) return <div className={s.empty}>{t('review.empty')}</div>;
  const card = cards[Math.min(index, total - 1)] as ReviewCard;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    }
  };

  return (
    <div className={s.body} onKeyDown={onKeyDown}>
      <div className={s.cardStage} {...swipe.handlers}>
        <div
          className={cx(l1.mover, !swipe.dragging && l1.moverIdle)}
          style={{ transform: swipe.offset === null ? undefined : `translateX(${swipe.offset}px)` }}
        >
          <Flashcard
            key={`${card.unitId}:${card.item.id}`}
            item={card.item}
            flipped={flipped}
            onFlip={() => setFlipped(f => !f)}
            speechLocale={speechLocale}
            onSpeak={speak}
            canSpeak={canSpeak}
          />
        </div>
      </div>

      <div className={l1.nav}>
        <IconButton label={t('common.previous')} onClick={() => go(-1)} disabled={index === 0}>
          <ArrowLeftIcon size={18} />
        </IconButton>
        <span className={l1.position}>{t('lesson1.cardPosition', { current: index + 1, total })}</span>
        <IconButton label={t('common.next')} onClick={() => go(1)} disabled={index >= total - 1}>
          <ArrowRightIcon size={18} />
        </IconButton>
      </div>

      <button type="button" className={s.toggle} aria-expanded={grammarOpen} onClick={() => setGrammarOpen(o => !o)}>
        {t('review.grammarToggle')} {grammarOpen ? '▾' : '▸'}
      </button>
      {grammarOpen && (
        <div className={s.grammarBox}>
          <GrammarPanel grammar={grammarForCard(card.item, card.grammar)} tour={false} />
        </div>
      )}
    </div>
  );
}
