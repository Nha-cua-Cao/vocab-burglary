import { useT } from '../../i18n/context';
import type { Evaluation } from '../../engine/gemini';
import s from './grading.module.css';
import { ringFraction, type ItemCardData, type RubricRowData } from './summary';

export interface ResultSummaryProps {
  /** `model-only` shows "Đối chiếu" instead of a score. */
  method: 'ai' | 'model-only';
  evaluation?: Evaluation;
  overallFeedback?: string;
  /** Lesson 2: one card per exercise. */
  items?: ItemCardData[];
  /** Lessons 3/4: rubric checklist. */
  rubric?: RubricRowData[];
  /** Lessons 3/4: the model answer from the data. */
  modelAnswer?: string;
  tips?: string[];
  improvedVersion?: string;
}

const RING_R = 36;
const RING_C = 2 * Math.PI * RING_R;

function ScoreRing({ method, evaluation }: Pick<ResultSummaryProps, 'method' | 'evaluation'>) {
  const t = useT();
  if (method === 'model-only' || !evaluation) {
    return (
      <div className={s.ring}>
        <span className={`${s.ringText} ${s.compareText}`}>{t('grading.comparison')}</span>
      </div>
    );
  }
  const frac = ringFraction(evaluation.score, evaluation.total);
  return (
    <div className={s.ring} role="img" aria-label={`${t('common.score')}: ${evaluation.score}/${evaluation.total}`}>
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle className={s.ringTrack} cx="42" cy="42" r={RING_R} fill="none" strokeWidth="8" />
        <circle
          className={`${s.ringFill} ${evaluation.good ? s.ringGood : ''}`}
          cx="42"
          cy="42"
          r={RING_R}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={RING_C}
          strokeDashoffset={RING_C * (1 - frac)}
        />
      </svg>
      <span className={s.ringText}>
        {evaluation.score}/{evaluation.total}
      </span>
    </div>
  );
}

function Verdict({ passed }: { passed: boolean }) {
  const t = useT();
  return (
    <span className={`${s.badge} ${passed ? s.pass : s.fail}`}>
      {passed ? '✓' : '✗'} {passed ? t('grading.passed') : t('grading.failed')}
    </span>
  );
}

/** Score ring, overall AI feedback, per-item cards or a rubric checklist, the model answer and collapsible tips. */
export function ResultSummary({ method, evaluation, overallFeedback, items, rubric, modelAnswer, tips, improvedVersion }: ResultSummaryProps) {
  const t = useT();
  const hasMore = (tips && tips.length > 0) || !!improvedVersion;
  return (
    <section className={s.summary} aria-label={t('grading.result')}>
      <div className={s.top}>
        <ScoreRing method={method} evaluation={evaluation} />
        <div className={s.feedback}>
          {method === 'ai' && overallFeedback && (
            <>
              <strong>{t('grading.aiFeedback')}</strong>
              <p style={{ margin: '4px 0 0' }}>{overallFeedback}</p>
            </>
          )}
          {method === 'model-only' && <span>{t('grading.compareHint')}</span>}
        </div>
      </div>

      {items && (
        <div className={s.cards}>
          {items.map(c => (
            <article key={c.id} className={s.card}>
              <div className={s.cardHead}>
                <span className={s.prompt}>{c.prompt}</span>
                {c.acceptable !== undefined && (
                  <span>
                    <Verdict passed={c.acceptable} />
                    {c.auto && <span className={s.evidence}> · {t('grading.autoChecked')}</span>}
                  </span>
                )}
              </div>
              <div className={s.kv}>
                <span className={s.k}>{t('common.yourAnswer')}</span>
                {c.learnerAnswer ? <span>{c.learnerAnswer}</span> : <span className={s.empty}>{t('grading.noAnswer')}</span>}
              </div>
              <div className={s.kv}>
                <span className={s.k}>{t('grading.modelAnswer')}</span>
                <span className={s.model}>{c.modelAnswer}</span>
              </div>
              {c.correctedAnswer && c.correctedAnswer !== c.learnerAnswer && (
                <div className={s.kv}>
                  <span className={s.k}>{t('grading.aiCorrection')}</span>
                  <span className={s.corrected}>{c.correctedAnswer}</span>
                </div>
              )}
              {c.feedback && <span className={s.evidence}>{c.feedback}</span>}
            </article>
          ))}
        </div>
      )}

      {rubric && (
        <div>
          {evaluation && method === 'ai' && (
            <strong>{t('grading.rubricPassed', { passed: evaluation.score, total: evaluation.total })}</strong>
          )}
          <ul className={s.checklist}>
            {rubric.map(r => (
              <li key={r.id} className={s.item}>
                <div className={s.itemHead}>
                  {r.passed !== undefined && <Verdict passed={r.passed} />}
                  <span>{r.criterion}</span>
                </div>
                {r.evidence && (
                  <span className={s.evidence}>
                    {t('grading.evidence')}: {r.evidence}
                  </span>
                )}
                {r.feedback && <span className={s.evidence}>{r.feedback}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {modelAnswer && (
        <div>
          <strong>{t('grading.modelAnswer')}</strong>
          <div className={s.modelBox}>{modelAnswer}</div>
        </div>
      )}

      {method === 'ai' && hasMore && (
        <details className={s.more}>
          <summary>{t('grading.moreFeedback')}</summary>
          {tips && tips.length > 0 && (
            <>
              <strong>{t('grading.tips')}</strong>
              <ul className={s.tips}>
                {tips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </>
          )}
          {improvedVersion && (
            <>
              <strong>{t('grading.improvedVersion')}</strong>
              <p className={s.improved}>{improvedVersion}</p>
            </>
          )}
        </details>
      )}
    </section>
  );
}
