import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AsyncView } from '../../data/AsyncView';
import { loadUnitPart } from '../../data/loader';
import type { GrammarFile, VocabularyFile } from '../../data/types';
import { useAsync } from '../../data/useAsync';
import { Button, IconButton } from '../../design/Button';
import { ArrowLeftIcon, ArrowRightIcon } from '../../design/icons';
import { GlassPanel } from '../../design/GlassPanel';
import { SplitPane } from '../../design/SplitPane';
import { cx } from '../../design/cx';
import { useT } from '../../i18n/context';
import { useMascot, useTutorial } from '../../mascot/context';
import { cancelSpeech, isTtsSupported, speak } from '../../speech/tts';
import { attemptRepo } from '../../storage/attemptRepo';
import { draftRepo } from '../../storage/draftRepo';
import { sessionRecordRepo } from '../../storage/sessionRecordRepo';
import type { DraftRecord } from '../../storage/types';
import { ReviewVocabularyButton } from '../review/ReviewVocabularyButton';
import type { LessonPageProps } from '../lesson-types';
import { grammarForCard, restoreViewed, shuffled, stepIndex } from './deck';
import { Flashcard } from './Flashcard';
import { GrammarPanel } from './GrammarPanel';
import s from './lesson1.module.css';
import { useSwipe } from './useSwipe';

interface Loaded {
  vocab: VocabularyFile;
  grammar: GrammarFile;
  draft: DraftRecord | undefined;
}

export function Lesson1Page(props: LessonPageProps) {
  const { course, session, mode } = props;
  const state = useAsync<Loaded>(async () => {
    const [vocab, grammar, draft] = await Promise.all([
      loadUnitPart(course.id, session.unitId, 'vocabulary'),
      loadUnitPart(course.id, session.unitId, 'grammar'),
      draftRepo.get(course.id, session.key, mode),
    ]);
    return { vocab, grammar, draft };
  }, [course.id, session.unitId, session.key, mode]);

  return <AsyncView state={state}>{data => <Lesson1Body {...props} {...data} />}</AsyncView>;
}

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

function Lesson1Body({ course, session, mode, onContinue, vocab, grammar, draft }: LessonPageProps & Loaded) {
  const t = useT();
  const { say } = useMascot();
  const items = vocab.items;
  const ids = useMemo(() => items.map(i => i.id), [items]);
  const byId = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const speechLocale = course.targetLanguage.speechLocale;
  const canSpeak = isTtsSupported();

  // The order is reshuffled on every mount; only the viewed set survives a reload.
  const [order, setOrder] = useState<string[]>(() => shuffled(ids));
  const [index, setIndex] = useState(0);
  const [viewed, setViewed] = useState<Set<string>>(() => restoreViewed(draft?.state, ids));
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef(new Date().toISOString());

  const total = order.length;
  const current = byId.get(order[index] ?? '');
  const allViewed = total > 0 && order.every(id => viewed.has(id));
  const viewedCount = order.filter(id => viewed.has(id)).length;

  useTutorial('lesson1');

  /* ----------------------------- draft persistence ----------------------------- */
  useEffect(() => {
    draftRepo.put(course.id, session.key, mode, { cardOrder: order, index, viewed: [...viewed] });
  }, [course.id, session.key, mode, order, index, viewed]);

  useEffect(() => {
    const flush = () => void draftRepo.flush();
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  useEffect(() => cancelSpeech, []);

  /* -------------------------------- navigation -------------------------------- */
  const go = useCallback(
    (dir: -1 | 1) => {
      const next = stepIndex(index, dir, total);
      if (next === index) return;
      cancelSpeech();
      setIndex(next);
      setFlipped(false);
    },
    [index, total],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (document.querySelector('[role="dialog"]')) return; // mascot bubbles and modals own the arrow keys
      e.preventDefault();
      go(e.key === 'ArrowLeft' ? -1 : 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const flip = () => {
    if (!current) return;
    const next = !flipped;
    setFlipped(next);
    if (next && !viewed.has(current.id)) setViewed(prev => new Set(prev).add(current.id));
  };

  const swipe = useSwipe(index, total, go);

  /* ------------------------------ completion flow ------------------------------ */
  const announced = useRef(allViewed);
  useEffect(() => {
    if (allViewed && !announced.current) {
      announced.current = true;
      void say('lesson1.allCardsViewed');
    }
  }, [allViewed, say]);

  const reviewAgain = () => {
    cancelSpeech();
    setOrder(shuffled(ids));
    setIndex(0);
    setFlipped(false);
  };

  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'review') {
        const previous = (await attemptRepo.listByCourseSession(course.id, session.key)).filter(a => a.mode === 'review');
        await attemptRepo.add({
          courseId: course.id,
          sessionIndex: null,
          sessionKey: session.key,
          unitId: session.unitId,
          lesson: 1,
          mode: 'review',
          attemptNo: previous.length + 1,
          startedAt: startedAt.current,
          submittedAt: new Date().toISOString(),
          grading: { method: 'auto' },
          result: null,
          data: { viewed: viewedCount, total },
        });
        await draftRepo.delete(course.id, session.key, 'review');
      } else {
        // The spaced-repetition explanation is told the first time any lesson 1 of this course is completed.
        const records = await sessionRecordRepo.listByCourse(course.id);
        if (!records.some(r => r.lesson === 1 && r.status === 'completed')) await say('session.firstLesson1Completed');
      }
      await onContinue();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  const unitNo = String(session.unitNumber).padStart(2, '0');

  const left = (
    <div className={s.deck}>
      <div className={s.stage} data-tour="l1-flashcard" {...swipe.handlers}>
        <div
          className={cx(s.mover, !swipe.dragging && s.moverIdle)}
          style={{ transform: swipe.offset === null ? undefined : `translateX(${swipe.offset}px)` }}
        >
          {current && (
            <Flashcard
              key={current.id}
              item={current}
              flipped={flipped}
              onFlip={flip}
              speechLocale={speechLocale}
              onSpeak={speak}
              canSpeak={canSpeak}
            />
          )}
        </div>
      </div>

      <div className={s.nav} data-tour="l1-nav">
        <IconButton label={t('common.previous')} onClick={() => go(-1)} disabled={index === 0}>
          <ArrowLeftIcon size={18} />
        </IconButton>
        <div className={s.dots} aria-hidden="true">
          {order.map((id, i) => (
            <span key={id} className={cx(s.dot, viewed.has(id) && s.dotViewed, i === index && s.dotCurrent)} />
          ))}
        </div>
        <IconButton label={t('common.next')} onClick={() => go(1)} disabled={index >= total - 1}>
          <ArrowRightIcon size={18} />
        </IconButton>
      </div>
      <div className={s.position}>
        {t('lesson1.cardPosition', { current: Math.min(index + 1, total), total })} · {t('lesson1.nextHint')}
      </div>

      {allViewed && (
        <GlassPanel className={s.actions} padding="none" role="group">
          <Button variant="secondary" onClick={reviewAgain} disabled={busy}>
            {t('lesson1.reviewAgain')}
          </Button>
          <Button variant="primary" onClick={() => void finish()} loading={busy}>
            {t('lesson1.goPractice')}
          </Button>
        </GlassPanel>
      )}
      {error && (
        <div role="alert" style={{ color: 'var(--danger)', textAlign: 'center' }}>
          {error}
        </div>
      )}
    </div>
  );

  return (
    <div className={s.page}>
      <GlassPanel className={s.header} padding="none">
        <h1 className={s.headTitle}>
          {t('lesson.unitLabel', { number: unitNo })} · {t('lesson.1')}
        </h1>
        <div className={s.headRight}>
          <span className={s.counter} data-tour="l1-progress" aria-live="polite">
            {t('lesson1.viewed', { viewed: viewedCount, total })}
          </span>
          <ReviewVocabularyButton course={course} currentUnitId={session.unitId} />
        </div>
      </GlassPanel>

      <SplitPane
        left={left}
        right={<GrammarPanel grammar={current ? grammarForCard(current, grammar.items) : undefined} />}
        leftLabel={t('lesson1.cards')}
        rightLabel={t('lesson1.grammarPanel')}
        switcherLabel={t('lesson1.switcher')}
      />
    </div>
  );
}
