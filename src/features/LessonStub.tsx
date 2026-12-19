import { useState } from 'react';
import { Button } from '../design/Button';
import { GlassPanel } from '../design/GlassPanel';
import { ProgressionError, startAttempt, submitAttempt, ensureSessionRecord } from '../engine/progression';
import { useT } from '../i18n/context';
import { AttemptChoice } from './AttemptChoice';
import { ReviewVocabularyButton } from './review/ReviewVocabularyButton';
import type { LessonPageProps } from './lesson-types';

/**
 * Interim lesson body that exercises the full progression flow (attempt → choice → continue).
 * Prompts 09, 12, 14/15 and 16 replace the lesson pages that use it with the real lessons.
 */
export function LessonStub({ course, session, mode, onContinue }: LessonPageProps) {
  const t = useT();
  const [attempt, setAttempt] = useState<{ attemptNo: number; startedAt: string } | null>(null);
  const [left, setLeft] = useState<number | null | undefined>(undefined); // undefined = not submitted yet
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof ProgressionError || e instanceof Error ? e.message : String(e));
    }
  };

  const submit = () =>
    run(async () => {
      const start = attempt ?? { ...(await startAttempt(course.id, session.index, mode)), startedAt: new Date().toISOString() };
      const out = await submitAttempt({
        courseId: course.id,
        sessionIndex: session.index,
        mode,
        attemptNo: start.attemptNo,
        startedAt: start.startedAt,
        grading: { method: 'auto' },
        result: null,
        data: {},
      });
      setAttempt(null);
      setLeft(out.attemptsLeft);
    });

  const finishLesson1 = () =>
    run(async () => {
      if (mode === 'progress') await ensureSessionRecord(course.id, session.index);
      await onContinue();
    });

  return (
    <div style={{ display: 'grid', placeItems: 'center', height: '100%' }}>
      <GlassPanel padding="l" style={{ display: 'grid', gap: 16, maxWidth: 560 }}>
        <h2 style={{ margin: 0 }}>
          {t('lesson.unitLabel', { number: session.unitNumber })} · {t(`lesson.${session.lesson}`)}
        </h2>
        <div>
          <ReviewVocabularyButton course={course} currentUnitId={session.unitId} />
        </div>
        {session.lesson === 1 ? (
          <Button variant="primary" onClick={finishLesson1}>
            {t('common.continue')}
          </Button>
        ) : left === undefined ? (
          <Button variant="primary" onClick={submit}>
            {t('common.submit')}
          </Button>
        ) : (
          <AttemptChoice
            attemptsLeft={left}
            onRetry={() => {
              setLeft(undefined);
              setAttempt(null);
            }}
            onContinue={() => run(async () => void (await onContinue()))}
          />
        )}
        {error && (
          <div role="alert" style={{ color: 'var(--danger)' }}>
            {error}
          </div>
        )}
      </GlassPanel>
    </div>
  );
}
