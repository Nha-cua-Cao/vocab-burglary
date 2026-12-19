import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AsyncView } from '../../data/AsyncView';
import { loadAppConfig, loadUnitPart } from '../../data/loader';
import type { Course, ExerciseFile, ExerciseItem } from '../../data/types';
import { useAsync } from '../../data/useAsync';
import { Button } from '../../design/Button';
import { GlassPanel } from '../../design/GlassPanel';
import { Modal } from '../../design/Modal';
import { cx } from '../../design/cx';
import { buildExerciseGradingRequest, evaluateExerciseResult, type ExerciseGradingResult } from '../../engine/gemini';
import { recordExerciseResults, startAttempt, submitAttempt, type SessionInfo } from '../../engine/progression';
import { selectExercises } from '../../engine/selection';
import { useT } from '../../i18n/context';
import { useTutorial } from '../../mascot/context';
import { draftRepo } from '../../storage/draftRepo';
import { exerciseHistoryRepo } from '../../storage/exerciseHistoryRepo';
import type { AttemptMode } from '../../storage/types';
import { AttemptChoice } from '../AttemptChoice';
import { ResultSummary } from '../grading/ResultSummary';
import { exerciseCards } from '../grading/summary';
import { useGrading } from '../grading/useGrading';
import type { LessonPageProps } from '../lesson-types';
import { ReviewVocabularyButton } from '../review/ReviewVocabularyButton';
import s from './lesson2.module.css';
import {
  aiAcceptable,
  compareOnly,
  countAnswered,
  groupByType,
  isFillType,
  parseDraft,
  type PracticeDraft,
  type StoredResult,
} from './practice';

interface Loaded {
  file: ExerciseFile;
  maxAttempts: number;
  initial: PracticeDraft;
}

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Selects a fresh set of items (least seen first) and opens the next attempt. */
async function newAttempt(course: Course, session: SessionInfo, mode: AttemptMode, file: ExerciseFile): Promise<PracticeDraft> {
  const history = await exerciseHistoryRepo.listByCourse(course.id);
  const start = await startAttempt(course.id, session.index, mode);
  return {
    exerciseIds: selectExercises(file, history).map(i => i.id),
    answers: {},
    attemptNo: start.attemptNo,
    startedAt: new Date().toISOString(),
    result: null,
  };
}

export function Lesson2Page(props: LessonPageProps) {
  const { course, session, mode } = props;
  const state = useAsync<Loaded>(async () => {
    const [file, config, stored] = await Promise.all([
      loadUnitPart(course.id, session.unitId, 'exercises'),
      loadAppConfig(),
      draftRepo.get(course.id, session.key, mode),
    ]);
    const restored = parseDraft(stored?.state, new Map(file.items.map(i => [i.id, i])));
    const initial = restored ?? (await newAttempt(course, session, mode, file));
    return { file, maxAttempts: config.learning.maxAttemptsPerSession, initial };
  }, [course.id, session.unitId, session.key, session.index, mode]);

  return <AsyncView state={state}>{data => <Lesson2Body {...props} {...data} />}</AsyncView>;
}

function Lesson2Body({ course, session, mode, onContinue, file, maxAttempts, initial }: LessonPageProps & Loaded) {
  const t = useT();
  const { submit, host } = useGrading();
  const [draft, setDraft] = useState<PracticeDraft>(initial);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Array<HTMLElement | null>>([]);

  useTutorial('lesson2');

  const byId = useMemo(() => new Map(file.items.map(i => [i.id, i])), [file.items]);
  const items = useMemo(
    () => draft.exerciseIds.map(id => byId.get(id)).filter((i): i is ExerciseItem => i !== undefined),
    [draft.exerciseIds, byId],
  );
  const sections = useMemo(() => groupByType(items, file.typeOrder), [items, file.typeOrder]);
  const answered = countAnswered(items, draft.answers);
  const result = draft.result;
  const names = { learner: course.learnerLanguage.name, target: course.targetLanguage.name };

  /* ----------------------------- draft persistence ----------------------------- */
  useEffect(() => {
    draftRepo.put(course.id, session.key, mode, draft);
  }, [course.id, session.key, mode, draft]);

  useEffect(() => {
    const flush = () => void draftRepo.flush();
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  const setAnswer = (id: string, value: string) => setDraft(d => ({ ...d, answers: { ...d.answers, [id]: value } }));

  /* ------------------------------ section index ------------------------------ */
  const onScroll = useCallback(() => {
    const box = listRef.current;
    if (!box) return;
    let current = 0;
    sectionRefs.current.forEach((el, i) => {
      if (el && el.offsetTop - 24 <= box.scrollTop) current = i;
    });
    setActiveSection(current);
  }, []);

  const jumpTo = (i: number) => {
    const box = listRef.current;
    const el = sectionRefs.current[i];
    if (!box || !el) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: el.offsetTop - 8, behavior: smooth ? 'smooth' : 'auto' });
  };

  /* -------------------------------- submitting -------------------------------- */
  const doSubmit = async () => {
    setConfirmOpen(false);
    setBusy(true);
    setError(null);
    try {
      const answers = draft.answers;
      const outcome = await submit<ExerciseGradingResult>({
        kind: 'exercises',
        buildRequest: temperature => buildExerciseGradingRequest({ course, items, answers, temperature }),
        evaluate: raw => evaluateExerciseResult(raw, items),
      });
      if (!outcome) return; // dialog dismissed: nothing is recorded

      let stored: Omit<StoredResult, 'attemptsLeft'>;
      let acceptable: Record<string, boolean | null>;
      let grading: { method: 'ai' | 'model-only'; model?: string };
      let data: Record<string, unknown>;
      if (outcome.method === 'ai') {
        acceptable = aiAcceptable(items, outcome.raw);
        stored = {
          method: 'ai',
          evaluation: outcome.evaluation,
          overallFeedback: outcome.raw.overallFeedback ?? null,
          cards: exerciseCards(items, answers, outcome.raw),
        };
        grading = { method: 'ai', model: outcome.model };
        data = { exerciseIds: draft.exerciseIds, answers, ai: outcome.raw };
      } else {
        const cmp = compareOnly(items, answers);
        acceptable = cmp.acceptable;
        stored = { method: 'model-only', evaluation: null, overallFeedback: null, cards: cmp.cards };
        grading = { method: 'model-only' };
        data = { exerciseIds: draft.exerciseIds, answers, auto: cmp.acceptable };
      }

      await recordExerciseResults(course.id, session.unitId, items, acceptable);
      const out = await submitAttempt({
        courseId: course.id,
        sessionIndex: session.index,
        mode,
        attemptNo: draft.attemptNo,
        startedAt: draft.startedAt,
        grading,
        result: stored.evaluation ? { score: stored.evaluation.score, total: stored.evaluation.total, good: stored.evaluation.good } : null,
        data,
      });
      setDraft(d => ({ ...d, result: { ...stored, attemptsLeft: out.attemptsLeft } }));
      listRef.current?.scrollTo({ top: 0 });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const onSubmitClick = () => {
    if (answered < items.length) setConfirmOpen(true);
    else void doSubmit();
  };

  const retry = async () => {
    setBusy(true);
    setError(null);
    try {
      setDraft(await newAttempt(course, session, mode, file));
      setActiveSection(0);
      listRef.current?.scrollTo({ top: 0 });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const proceed = async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'review') await draftRepo.delete(course.id, session.key, 'review');
      await onContinue();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  const attemptLabel =
    mode === 'review' ? t('lesson2.attemptReview', { n: draft.attemptNo }) : t('lesson2.attempt', { n: draft.attemptNo, max: maxAttempts });

  return (
    <div className={s.page}>
      <GlassPanel className={s.header} padding="none">
        <h1 className={s.headTitle}>
          {t('lesson.unitLabel', { number: String(session.unitNumber).padStart(2, '0') })} · {t('lesson.2')}
        </h1>
        <div className={s.headRight}>
          <span className={s.counter} aria-live="polite">
            {attemptLabel}
          </span>
          <ReviewVocabularyButton course={course} currentUnitId={session.unitId} />
        </div>
      </GlassPanel>

      <div className={s.main}>
        {!result && sections.length > 1 && (
          <nav className={s.index} aria-label={t('lesson2.sections')}>
            {sections.map((sec, i) => (
              <button
                key={sec.type}
                type="button"
                className={cx(s.indexBtn, i === activeSection && s.indexActive)}
                aria-current={i === activeSection ? 'true' : undefined}
                onClick={() => jumpTo(i)}
              >
                {t('lesson2.section', { n: i + 1, total: sections.length })}
              </button>
            ))}
          </nav>
        )}

        <GlassPanel className={s.column} padding="none">
          <div ref={listRef} className={cx('scroll', s.list)} data-tour="l2-exercise-list" onScroll={onScroll}>
            {result ? (
              <ResultSummary
                method={result.method}
                evaluation={result.evaluation ?? undefined}
                overallFeedback={result.overallFeedback ?? undefined}
                items={result.cards}
              />
            ) : (
              sections.map((sec, si) => (
                <section
                  key={sec.type}
                  ref={el => {
                    sectionRefs.current[si] = el;
                  }}
                  className={s.section}
                  aria-labelledby={`l2-sec-${sec.type}`}
                >
                  <h2 id={`l2-sec-${sec.type}`} className={s.sectionTitle}>
                    {t(`lesson2.type.${sec.type}`, names)}
                  </h2>
                  <p className={s.instructions}>{file.typeInstructions[sec.type]}</p>
                  {sec.items.map((item, n) => (
                    <article key={item.id} className={s.item}>
                      <div className={s.itemHead}>
                        <span className={s.num}>{n + 1}</span>
                        <p className={s.prompt}>{item.prompt}</p>
                      </div>
                      {item.hint && (
                        <span className={s.hint}>
                          {t('lesson2.hint')}: {item.hint}
                        </span>
                      )}
                      {isFillType(item.type) ? (
                        <input
                          className={s.input}
                          type="text"
                          value={draft.answers[item.id] ?? ''}
                          aria-label={t('lesson2.answerLabel', { n: n + 1 })}
                          placeholder={t('lesson2.answerPlaceholder')}
                          autoComplete="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          onChange={e => setAnswer(item.id, e.target.value)}
                        />
                      ) : (
                        <textarea
                          className={s.textarea}
                          rows={2}
                          value={draft.answers[item.id] ?? ''}
                          aria-label={t('lesson2.answerLabel', { n: n + 1 })}
                          placeholder={t('lesson2.answerPlaceholder')}
                          onChange={e => setAnswer(item.id, e.target.value)}
                        />
                      )}
                    </article>
                  ))}
                </section>
              ))
            )}
          </div>
        </GlassPanel>
      </div>

      <GlassPanel className={s.footer} padding="none">
        {result ? (
          <AttemptChoice attemptsLeft={result.attemptsLeft} onRetry={() => void retry()} onContinue={() => void proceed()} />
        ) : (
          <>
            <span className={s.counter} aria-live="polite">
              {t('lesson2.progress', { answered, total: items.length })}
            </span>
            <Button variant="primary" onClick={onSubmitClick} loading={busy} data-tour="l2-submit">
              {t('common.submit')}
            </Button>
          </>
        )}
        {error && (
          <div role="alert" className={s.error}>
            {error}
          </div>
        )}
      </GlassPanel>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={t('lesson2.confirmTitle')}
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={() => void doSubmit()}>
              {t('common.submit')}
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>{t('lesson2.unanswered', { count: items.length - answered })}</p>
      </Modal>
      {host}
    </div>
  );
}
