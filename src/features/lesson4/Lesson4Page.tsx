import { useEffect, useRef, useState } from 'react';
import { AsyncView } from '../../data/AsyncView';
import { loadUnitPart } from '../../data/loader';
import { MarkupText } from '../../data/markup-render';
import { MiniMarkdown } from '../../data/mini-markdown';
import type { GrammarFile, ReadingWriting } from '../../data/types';
import { useAsync } from '../../data/useAsync';
import { Button } from '../../design/Button';
import { GlassPanel } from '../../design/GlassPanel';
import { SplitPane } from '../../design/SplitPane';
import { cx } from '../../design/cx';
import { buildRubricGradingRequest, evaluateRubricResult, type RubricGradingResult } from '../../engine/gemini';
import { startAttempt, submitAttempt } from '../../engine/progression';
import { useT } from '../../i18n/context';
import { useMascot, useTutorial } from '../../mascot/context';
import { draftRepo } from '../../storage/draftRepo';
import { AttemptChoice } from '../AttemptChoice';
import { ResultSummary } from '../grading/ResultSummary';
import { rubricRows } from '../grading/summary';
import { useGrading } from '../grading/useGrading';
import type { LessonPageProps } from '../lesson-types';
import { isGoodObjective } from '../lesson3/listening';
import { ReviewVocabularyButton } from '../review/ReviewVocabularyButton';
import s from './lesson4.module.css';
import { countWords, countWrong, initialDraft, normalizeDraft, wordCountState, type L4Draft, type WritingResult } from './reading';

interface Loaded {
  rw: ReadingWriting;
  grammar: GrammarFile;
  draft: L4Draft;
}

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export function Lesson4Page(props: LessonPageProps) {
  const { course, session, mode } = props;
  const state = useAsync<Loaded>(async () => {
    const [rw, grammar, stored] = await Promise.all([
      loadUnitPart(course.id, session.unitId, 'readingWriting'),
      loadUnitPart(course.id, session.unitId, 'grammar'),
      draftRepo.get(course.id, session.key, mode),
    ]);
    return { rw, grammar, draft: normalizeDraft(stored?.state, rw) };
  }, [course.id, session.unitId, session.key, mode]);

  return <AsyncView state={state}>{data => <Lesson4Body {...props} {...data} />}</AsyncView>;
}

function Lesson4Body(props: LessonPageProps & Loaded) {
  const { course, session, mode, rw } = props;
  const t = useT();
  const [draft, setDraft] = useState<L4Draft>(props.draft);
  const draftRef = useRef(draft);

  /** Applies a change, mirrors it into the ref and queues the debounced draft write. */
  const update = (fn: (d: L4Draft) => L4Draft): L4Draft => {
    const next = fn(draftRef.current);
    draftRef.current = next;
    setDraft(next);
    draftRepo.put(course.id, session.key, mode, next);
    return next;
  };

  useEffect(() => {
    const flush = () => void draftRepo.flush();
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  return (
    <div className={s.page}>
      <GlassPanel className={s.header} padding="none">
        <h1 className={s.headTitle}>
          {t('lesson.unitLabel', { number: String(session.unitNumber).padStart(2, '0') })} · {t('lesson.4')}
        </h1>
        <ReviewVocabularyButton course={course} currentUnitId={session.unitId} />
      </GlassPanel>
      <div className={s.body}>
        {draft.phase === 'reading' ? (
          <ReadingPhase rw={rw} draft={draft} update={update} />
        ) : (
          <WritingPhase
            {...props}
            draft={draft}
            update={update}
            onRestart={() => update(() => initialDraft(rw))}
          />
        )}
      </div>
    </div>
  );
}

/* --------------------------------- phase 1 --------------------------------- */
function PassageText({ rw, mode, onAnnotation }: { rw: ReadingWriting; mode: 'plain' | 'annotated'; onAnnotation?: (id: string) => void }) {
  return (
    <article className={s.passage}>
      <h2 className={s.passageTitle}>{rw.passage.title}</h2>
      {rw.passage.paragraphs.map((p, i) => (
        <p key={i} className={s.paragraph}>
          <MarkupText text={p} mode={mode} {...(onAnnotation ? { onAnnotationClick: onAnnotation } : {})} />
        </p>
      ))}
      {rw.passage.note && <p className={s.note}>{rw.passage.note}</p>}
    </article>
  );
}

function ReadingPhase({ rw, draft, update }: { rw: ReadingWriting; draft: L4Draft; update: (fn: (d: L4Draft) => L4Draft) => L4Draft }) {
  const t = useT();
  const { say } = useMascot();
  useTutorial('lesson4Phase1');

  const questions = rw.comprehension.questions;
  const r = draft.reading;
  const allAnswered = questions.every(q => r.picks[q.id] !== undefined);

  const submit = () => {
    const wrong = countWrong(questions, draft.reading.picks);
    update(d => ({ ...d, reading: { ...d.reading, submitted: true } }));
    void say(isGoodObjective(wrong) ? 'result.good' : 'result.encourage', { score: questions.length - wrong, total: questions.length });
  };

  const goWriting = () => {
    update(d => ({ ...d, phase: 'writing' }));
    void draftRepo.flush();
  };

  const left = (
    <GlassPanel className={s.panel} padding="none">
      <div className={cx('scroll', s.panelScroll)} data-tour="l4-passage">
        <PassageText rw={rw} mode="plain" />
      </div>
    </GlassPanel>
  );

  const right = (
    <GlassPanel className={s.panel} padding="none">
      <div className={cx('scroll', s.panelScroll)}>
        <p className={s.instructions}>{rw.comprehension.instructions}</p>
        {questions.map((q, qi) => {
          const picked = r.picks[q.id];
          return (
            <fieldset key={q.id} className={s.question} disabled={r.submitted}>
              <legend className={s.legend}>
                {qi + 1}. {q.question}
              </legend>
              <div className={s.options}>
                {(r.order[q.id] ?? []).map(opt => {
                  const state = r.submitted ? (opt === q.answer ? s.right : picked === opt ? s.wrong : '') : '';
                  return (
                    <label key={opt} className={cx(s.option, picked === opt && s.picked, state)}>
                      <input
                        type="radio"
                        name={`rq-${q.id}`}
                        value={opt}
                        checked={picked === opt}
                        onChange={() => update(d => ({ ...d, reading: { ...d.reading, picks: { ...d.reading.picks, [q.id]: opt } } }))}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
              {r.submitted && (
                <p className={s.explanation}>
                  <strong>{picked === q.answer ? '✓' : '✗'}</strong> {t('common.explanation')}: {q.explanation}
                </p>
              )}
            </fieldset>
          );
        })}
      </div>
      <div className={s.footer}>
        {r.submitted ? (
          <>
            <span className={s.score}>{t('listening.correctCount', { score: questions.length - countWrong(questions, r.picks), total: questions.length })}</span>
            <Button variant="primary" onClick={goWriting}>
              {t('common.continue')}
            </Button>
          </>
        ) : (
          <>
            {!allAnswered && <span className={s.hintText}>{t('listening.answerFirst')}</span>}
            <Button variant="primary" onClick={submit} disabled={!allAnswered}>
              {t('common.submit')}
            </Button>
          </>
        )}
      </div>
    </GlassPanel>
  );

  return <SplitPane left={left} right={right} leftLabel={t('lesson4.passage')} rightLabel={t('lesson4.questions')} switcherLabel={t('lesson4.switcher')} preferred="left" />;
}

/* --------------------------------- phase 2 --------------------------------- */
interface WritingProps extends LessonPageProps {
  rw: ReadingWriting;
  grammar: GrammarFile;
  draft: L4Draft;
  update: (fn: (d: L4Draft) => L4Draft) => L4Draft;
  onRestart: () => void;
}

function WritingPhase({ course, session, mode, onContinue, rw, grammar, draft, update, onRestart }: WritingProps) {
  const t = useT();
  const { explain } = useMascot();
  const { submit, busy: grading, host } = useGrading();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useTutorial('lesson4Phase2');

  const task = rw.writing;
  const text = draft.writing.text;
  const result = draft.writing.result;
  const words = countWords(text);
  const wcState = wordCountState(words, task.wordCount);

  const onAnnotation = (id: string) => {
    const a = rw.annotations.find(x => x.id === id);
    if (!a) return;
    void explain({ title: a.label, text: a.explanation, ...(a.pages ? { pages: a.pages } : {}) });
  };

  const finalize = async (
    grade: { method: 'ai' | 'model-only'; model?: string },
    score: { score: number; total: number; good: boolean } | null,
    view: Omit<WritingResult, 'attemptsLeft'>,
    extra: Record<string, unknown>,
  ) => {
    const start = await startAttempt(course.id, session.index, mode);
    const d = draft;
    const out = await submitAttempt({
      courseId: course.id,
      sessionIndex: session.index,
      mode,
      attemptNo: start.attemptNo,
      startedAt: d.startedAt,
      grading: grade,
      result: score,
      data: {
        reading: { picks: d.reading.picks, order: d.reading.order },
        writing: { text: d.writing.text, words: countWords(d.writing.text), ...extra },
      },
    });
    update(x => ({ ...x, writing: { ...x.writing, result: { ...view, attemptsLeft: out.attemptsLeft } } }));
  };

  const doSubmit = async () => {
    setWorking(true);
    setError(null);
    try {
      const submitted = draft.writing.text;
      const outcome = await submit<RubricGradingResult>({
        kind: 'writing',
        buildRequest: temperature =>
          buildRubricGradingRequest({
            course,
            kind: 'writing',
            task,
            grammar: grammar.items.map(g => ({ id: g.id, title: g.title })),
            submission: { text: submitted },
            temperature,
          }),
        evaluate: raw => evaluateRubricResult(raw, task.rubric),
      });
      if (!outcome) return;
      if (outcome.method === 'ai') {
        const raw = outcome.raw;
        await finalize(
          { method: 'ai', model: outcome.model },
          { score: outcome.evaluation.score, total: outcome.evaluation.total, good: outcome.evaluation.good },
          {
            method: 'ai',
            evaluation: outcome.evaluation,
            overallFeedback: raw.overallFeedback ?? null,
            rubric: rubricRows(task.rubric, raw),
            tips: raw.tips ?? [],
            improvedVersion: raw.improvedVersion ?? null,
            modelAnswer: task.modelAnswer,
          },
          { ai: raw },
        );
      } else {
        await finalize(
          { method: 'model-only' },
          null,
          { method: 'model-only', evaluation: null, overallFeedback: null, rubric: null, tips: [], improvedVersion: null, modelAnswer: task.modelAnswer },
          {},
        );
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setWorking(false);
    }
  };

  const proceed = async () => {
    setWorking(true);
    try {
      if (mode === 'review') await draftRepo.delete(course.id, session.key, 'review');
      await onContinue();
    } catch (e) {
      setError(errorText(e));
      setWorking(false);
    }
  };

  const left = (
    <GlassPanel className={s.panel} padding="none">
      <div className={cx('scroll', s.panelScroll)} data-tour="l4-annotations">
        <p className={s.legend}>{t('speaking.annotationHint')}</p>
        <PassageText rw={rw} mode="annotated" onAnnotation={onAnnotation} />
      </div>
    </GlassPanel>
  );

  const taskPanel = (
    <>
      <span className={s.badge}>{t(`writing.format.${task.format}`)}</span>
      <div className={s.prompt}>
        <MiniMarkdown text={task.prompt} />
      </div>
      {task.requirements && task.requirements.length > 0 && (
        <ul className={s.requirements} aria-label={t('writing.requirements')}>
          {task.requirements.map((req, i) => (
            <li key={i}>{req}</li>
          ))}
        </ul>
      )}
      <textarea
        className={s.editor}
        value={text}
        onChange={e => {
          const v = e.target.value;
          update(d => ({ ...d, writing: { ...d.writing, text: v } }));
        }}
        placeholder={t('writing.placeholder')}
        aria-label={t('writing.editor')}
        spellCheck={false}
        disabled={working || grading}
      />
      <p className={cx(s.counter, wcState !== 'ok' && s.counterWarn)} aria-live="polite">
        {task.wordCount
          ? t('writing.wordCount', { count: words, min: task.wordCount.min, max: task.wordCount.max })
          : t('writing.wordCountOnly', { count: words })}
      </p>
      {error && (
        <div role="alert" className={s.error}>
          {error}
        </div>
      )}
    </>
  );

  const resultPanel = result && (
    <div className={s.resultBox}>
      {result.method === 'model-only' && (
        <div className={s.compare}>
          <section className={s.compareCol}>
            <h3 className={s.compareTitle}>{t('common.yourAnswer')}</h3>
            <p className={s.compareText}>{text}</p>
          </section>
          <section className={s.compareCol}>
            <h3 className={s.compareTitle}>{t('grading.modelAnswer')}</h3>
            <p className={s.compareText}>{result.modelAnswer}</p>
          </section>
        </div>
      )}
      <ResultSummary
        method={result.method}
        {...(result.evaluation ? { evaluation: result.evaluation } : {})}
        {...(result.overallFeedback ? { overallFeedback: result.overallFeedback } : {})}
        {...(result.rubric ? { rubric: result.rubric } : {})}
        {...(result.method === 'ai' ? { modelAnswer: result.modelAnswer } : {})}
        tips={result.tips}
        {...(result.improvedVersion ? { improvedVersion: result.improvedVersion } : {})}
      />
    </div>
  );

  const right = (
    <GlassPanel className={s.panel} padding="none">
      <div className={cx('scroll', s.panelScroll)} data-tour="l4-editor">
        {result ? resultPanel : taskPanel}
      </div>
      <div className={s.footer}>
        {result ? (
          <AttemptChoice attemptsLeft={result.attemptsLeft} onRetry={onRestart} onContinue={() => void proceed()} />
        ) : (
          <Button variant="primary" onClick={() => void doSubmit()} disabled={text.trim() === ''} loading={working || grading}>
            {t('common.submit')}
          </Button>
        )}
      </div>
    </GlassPanel>
  );

  return (
    <>
      <SplitPane left={left} right={right} leftLabel={t('lesson4.model')} rightLabel={t('lesson4.write')} switcherLabel={t('lesson4.switcher')} preferred="right" />
      {host}
    </>
  );
}
