import { useEffect, useMemo, useRef, useState } from 'react';
import { AsyncView } from '../../data/AsyncView';
import { loadAppConfig, loadUnitPart } from '../../data/loader';
import { toPlainText } from '../../data/markup';
import { MarkupText } from '../../data/markup-render';
import type { GrammarFile, ListeningSpeaking } from '../../data/types';
import { useAsync } from '../../data/useAsync';
import { Button } from '../../design/Button';
import { GlassPanel } from '../../design/GlassPanel';
import { MicActiveIcon, MicIcon, SkipIcon, VolumeIcon } from '../../design/icons';
import { Modal } from '../../design/Modal';
import { SplitPane } from '../../design/SplitPane';
import { Toggle } from '../../design/Toggle';
import { useToast } from '../../design/Toast';
import { cx } from '../../design/cx';
import {
  buildRubricGradingRequest,
  evaluateRubricResult,
  type RubricGradingResult,
} from '../../engine/gemini';
import { startAttempt, submitAttempt } from '../../engine/progression';
import { useT } from '../../i18n/context';
import { useMascot, useTutorial } from '../../mascot/context';
import { AsrError, AsrSession, asrErrorKey, isSupported } from '../../speech/asr';
import { cancelSpeech, speakAs } from '../../speech/tts';
import { loadVoices, pickVoices, type PickedVoices } from '../../speech/voices';
import { draftRepo } from '../../storage/draftRepo';
import { settingsRepo } from '../../storage/settingsRepo';
import { AttemptChoice } from '../AttemptChoice';
import { ResultSummary } from '../grading/ResultSummary';
import { rubricRows } from '../grading/summary';
import { useGrading } from '../grading/useGrading';
import type { LessonPageProps } from '../lesson-types';
import { ReviewVocabularyButton } from '../review/ReviewVocabularyButton';
import s from './lesson3.module.css';
import sp from './speaking.module.css';
import type { L3Draft, SpeakingResult } from './listening';
import { buildSubmission, dialogueCards, dialogueComplete, monologueComplete, rewindTo, setLearnerTurn } from './speaking';

export interface SpeakingPhaseProps extends LessonPageProps {
  ls: ListeningSpeaking;
  draft: L3Draft;
  update: (fn: (d: L3Draft) => L3Draft) => L3Draft;
  /** Restart the whole lesson at phase 1 with fresh plays and drafts. */
  onRestart: () => void;
}

interface Loaded {
  grammar: GrammarFile;
  maxSeconds: number;
  defaultAuto: boolean;
}

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export function SpeakingPhase(props: SpeakingPhaseProps) {
  const { course, session } = props;
  const state = useAsync<Loaded>(async () => {
    const [grammar, config, settings] = await Promise.all([
      loadUnitPart(course.id, session.unitId, 'grammar'),
      loadAppConfig(),
      settingsRepo.getApp(),
    ]);
    return { grammar, maxSeconds: config.speech.maxRecordingSeconds, defaultAuto: settings.autoContinue };
  }, [course.id, session.unitId]);
  return <AsyncView state={state}>{data => <SpeakingBody {...props} {...data} />}</AsyncView>;
}

function MicButton({ recording, disabled, onClick, large, tour, label }: { recording: boolean; disabled: boolean; onClick: () => void; large?: boolean; tour?: string; label: string }) {
  return (
    <button
      type="button"
      className={cx(sp.mic, large && sp.micLarge, recording && sp.micActive)}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={recording}
      aria-label={label}
      title={label}
      data-tour={tour}
    >
      {recording ? <MicActiveIcon size={large ? 34 : 22} /> : <MicIcon size={large ? 34 : 22} />}
    </button>
  );
}

function SpeakingBody({ course, session, mode, onContinue, ls, draft, update, onRestart, grammar, maxSeconds, defaultAuto }: SpeakingPhaseProps & Loaded) {
  const t = useT();
  const { say, explain } = useMascot();
  const toast = useToast();
  const { submit, busy: grading, host } = useGrading();
  const [recording, setRecording] = useState<number | null>(null);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [skipOpen, setSkipOpen] = useState(false);
  const [voices, setVoices] = useState<PickedVoices | null>(null);
  const asrRef = useRef<AsrSession | null>(null);

  const locale = course.targetLanguage.speechLocale;
  const dialogue = ls.mode === 'dialogue';
  const task = ls.speaking;
  const turns = useMemo(() => task.partnerTurns ?? [], [task.partnerTurns]);
  const sd = draft.speaking;
  const result = sd.result;
  const asrOk = isSupported();
  const auto = sd.autoContinue ?? defaultAuto;
  const partnerId = task.partnerSpeakerId;
  const partnerName = ls.speakers.find(x => x.id === partnerId)?.name ?? '';
  const speakerName = useMemo(() => new Map(ls.speakers.map(x => [x.id, x.name])), [ls.speakers]);

  useTutorial('lesson3Phase2');

  useEffect(() => {
    if (!asrOk) void say('speaking.unsupported');
  }, [asrOk, say]);

  useEffect(() => {
    let cancelled = false;
    void loadVoices().then(v => {
      if (!cancelled) setVoices(pickVoices(v, locale, ls.speakers));
    });
    return () => {
      cancelled = true;
    };
  }, [locale, ls.speakers]);

  useEffect(
    () => () => {
      asrRef.current?.abort();
      cancelSpeech();
    },
    [],
  );

  const speakPartner = (i: number) => {
    const turn = turns[i];
    if (!turn) return;
    const sv = partnerId ? voices?.bySpeaker[partnerId] : undefined;
    speakAs(toPlainText(turn.text), locale, sv);
  };

  /** Shows partner turn `i` and speaks it. */
  const revealPartner = (i: number) => {
    update(d => ({ ...d, speaking: { ...d.speaking, revealed: Math.max(d.speaking.revealed, i + 1) } }));
    speakPartner(i);
  };

  // The first partner turn appears (and is spoken) when the dialogue starts; a reload keeps what was revealed.
  const started = useRef(false);
  useEffect(() => {
    if (!dialogue || started.current || result || sd.revealed > 0 || turns.length === 0 || voices === null) return;
    started.current = true;
    revealPartner(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialogue, voices, result, sd.revealed, turns.length]);

  /* ------------------------------- recording ------------------------------- */
  const startRecording = async (k: number) => {
    if (recording !== null || grading || working || result || !asrOk) return;
    setError(null);
    if (dialogue) {
      // Re-recording an earlier turn deletes everything after it immediately.
      const { cleared } = rewindTo(draft.speaking, k);
      update(d => ({ ...d, speaking: rewindTo(d.speaking, k).next }));
      if (cleared) toast.show(t('speaking.laterCleared'), 'info');
    }
    const rec = new AsrSession({ lang: locale, maxSeconds, onInterim: setInterim });
    asrRef.current = rec;
    setRecording(k);
    setInterim('');
    try {
      const text = await rec.start();
      if (!text) {
        setError(t(asrErrorKey('no-speech')));
        return;
      }
      if (dialogue) {
        update(d => ({ ...d, speaking: { ...d.speaking, learner: setLearnerTurn(d.speaking.learner, k, text) } }));
        if (auto && k + 1 < turns.length) revealPartner(k + 1);
      } else {
        update(d => ({ ...d, speaking: { ...d.speaking, transcript: text } })); // overwrites
      }
    } catch (e) {
      setError(t(asrErrorKey(e instanceof AsrError ? e.code : 'other')));
    } finally {
      asrRef.current = null;
      setRecording(null);
      setInterim('');
    }
  };

  const onMic = (k: number) => {
    if (recording === k) asrRef.current?.stop();
    else void startRecording(k);
  };

  /* ----------------------------- finishing phase 2 ----------------------------- */
  const finalize = async (
    grade: { method: 'ai' | 'model-only' | 'auto'; model?: string },
    score: { score: number; total: number; good: boolean } | null,
    view: Omit<SpeakingResult, 'attemptsLeft'>,
    extra: Record<string, unknown>,
    skipped: boolean,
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
        noAudio: d.noAudio,
        dictation: { values: d.dictation.values, plays: d.dictation.plays },
        comprehension: { picks: d.comprehension.picks, order: d.comprehension.order, plays: d.comprehension.plays },
        speaking: { skipped, ...(dialogue ? { learner: d.speaking.learner } : { transcript: d.speaking.transcript }), ...extra },
      },
      ...(skipped ? { speakingSkipped: true } : {}),
    });
    update(x => ({ ...x, speaking: { ...x.speaking, result: { ...view, attemptsLeft: out.attemptsLeft } } }));
  };

  const doSubmit = async () => {
    setWorking(true);
    setError(null);
    try {
      const submission = buildSubmission(ls.mode, sd, turns);
      const outcome = await submit<RubricGradingResult>({
        kind: 'speaking',
        buildRequest: temperature =>
          buildRubricGradingRequest({
            course,
            kind: 'speaking',
            task,
            submission,
            grammar: grammar.items.map(g => ({ id: g.id, title: g.title })),
            mode: ls.mode,
            temperature,
          }),
        evaluate: raw => evaluateRubricResult(raw, task.rubric),
      });
      if (!outcome) return;

      const cards = dialogue ? dialogueCards(turns, sd.learner) : null;
      const modelAnswer = dialogue ? null : (task.modelAnswer ?? null);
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
            modelAnswer,
            cards,
          },
          { ai: raw },
          false,
        );
      } else {
        await finalize(
          { method: 'model-only' },
          null,
          { method: 'model-only', evaluation: null, overallFeedback: null, rubric: null, tips: [], improvedVersion: null, modelAnswer, cards },
          {},
          false,
        );
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setWorking(false);
    }
  };

  const doSkip = async () => {
    setSkipOpen(false);
    asrRef.current?.abort();
    setWorking(true);
    setError(null);
    try {
      await finalize(
        { method: 'auto' },
        null,
        { method: 'skipped', evaluation: null, overallFeedback: null, rubric: null, tips: [], improvedVersion: null, modelAnswer: null, cards: null },
        {},
        true,
      );
      void say('speaking.skipped');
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

  const canSubmit = dialogue ? dialogueComplete(turns.length, sd.learner) : monologueComplete(sd.transcript);
  const lastShown = sd.revealed - 1;
  const showContinue = dialogue && !auto && !result && lastShown >= 0 && (sd.learner[lastShown] ?? '') !== '' && lastShown + 1 < turns.length && recording === null;

  /* ---------------------------------- left ---------------------------------- */
  const onAnnotation = (id: string) => {
    const a = ls.annotations.find(x => x.id === id);
    if (!a) return;
    void explain({ title: a.label, text: a.explanation, ...(a.pages ? { pages: a.pages } : {}) });
  };

  const left = (
    <GlassPanel className={sp.panel} padding="none">
      <div className={cx('scroll', sp.panelScroll)} data-tour="l3-annotations">
        <p className={sp.legend}>{t('speaking.annotationHint')}</p>
        {ls.script.map(line => (
          <p key={line.id} className={s.line}>
            {dialogue && <strong className={s.speaker}>{speakerName.get(line.speaker) ?? line.speaker}: </strong>}
            <MarkupText text={line.text} mode="annotated" onAnnotationClick={onAnnotation} />
          </p>
        ))}
      </div>
    </GlassPanel>
  );

  /* ---------------------------------- right ---------------------------------- */
  const transcriptBox = (text: string, active: boolean, k: number) => (
    <div className={sp.transcript} aria-live="polite" aria-readonly="true" data-testid={`transcript-${k}`}>
      {active && interim ? <span className={sp.interim}>{interim}</span> : text ? text : <span className={sp.placeholder}>{t('speaking.mic')}</span>}
    </div>
  );

  const speakingPanel = (
    <>
      <div className={sp.taskHead}>
        <span className={sp.badge}>{t(`speaking.format.${task.format}`)}</span>
        <p className={sp.prompt}>{task.prompt}</p>
        {task.tips && task.tips.length > 0 && (
          <details className={sp.tips}>
            <summary>{t('speaking.tips')}</summary>
            <ul>
              {task.tips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </details>
        )}
        {dialogue && task.userRole && <p className={sp.role}>{t('speaking.yourRole', { role: task.userRole })}</p>}
      </div>

      {!dialogue && (
        <div className={sp.mono}>
          <MicButton large tour="l3-mic" recording={recording === 0} disabled={!asrOk || (recording !== null && recording !== 0) || grading || working} onClick={() => onMic(0)} label={recording === 0 ? t('speaking.listening') : sd.transcript ? t('speaking.rerecord') : t('speaking.mic')} />
          <span className={sp.micHint}>{recording === 0 ? t('speaking.listening') : sd.transcript ? t('speaking.rerecord') : t('speaking.mic')}</span>
          {transcriptBox(sd.transcript, recording === 0, 0)}
        </div>
      )}

      {dialogue && (
        <div className={sp.chat}>
          <div data-tour="l3-auto-continue" className={sp.autoRow}>
            <Toggle checked={auto} onChange={v => update(d => ({ ...d, speaking: { ...d.speaking, autoContinue: v } }))} label={t('speaking.autoContinue')} />
          </div>
          {turns.slice(0, sd.revealed).map((turn, i) => (
            <div key={turn.id} className={sp.turn}>
              <div className={sp.partnerBubble}>
                <strong>{partnerName}</strong>
                <span>{toPlainText(turn.text)}</span>
                <button type="button" className={sp.replay} onClick={() => speakPartner(i)} aria-label={t('speaking.replay')} title={t('speaking.replay')}>
                  <VolumeIcon size={16} />
                </button>
              </div>
              <div className={sp.learnerRow}>
                <MicButton
                  tour={i === 0 ? 'l3-mic' : undefined}
                  recording={recording === i}
                  disabled={!asrOk || (recording !== null && recording !== i) || grading || working}
                  onClick={() => onMic(i)}
                  label={recording === i ? t('speaking.listening') : (sd.learner[i] ?? '') ? t('speaking.rerecord') : t('speaking.mic')}
                />
                {transcriptBox(sd.learner[i] ?? '', recording === i, i)}
              </div>
            </div>
          ))}
          {showContinue && (
            <Button variant="secondary" onClick={() => revealPartner(lastShown + 1)}>
              {t('common.continue')}
            </Button>
          )}
        </div>
      )}

      <p className={sp.privacy}>{t('speaking.privacyNote')}</p>
      {error && (
        <div role="alert" className={sp.error}>
          {error}
        </div>
      )}
    </>
  );

  const resultPanel = result && (
    <div className={sp.resultBox}>
      {result.method === 'skipped' ? (
        <p>{t('speaking.skippedNote')}</p>
      ) : (
        <ResultSummary
          method={result.method}
          {...(result.evaluation ? { evaluation: result.evaluation } : {})}
          {...(result.overallFeedback ? { overallFeedback: result.overallFeedback } : {})}
          {...(result.rubric ? { rubric: result.rubric } : {})}
          {...(result.cards ? { items: result.cards } : {})}
          {...(result.modelAnswer ? { modelAnswer: result.modelAnswer } : {})}
          tips={result.tips}
          {...(result.improvedVersion ? { improvedVersion: result.improvedVersion } : {})}
        />
      )}
    </div>
  );

  const right = (
    <GlassPanel className={sp.panel} padding="none">
      <div className={cx('scroll', sp.panelScroll)}>{result ? resultPanel : speakingPanel}</div>
      <div className={sp.footer}>
        {result ? (
          <AttemptChoice attemptsLeft={result.attemptsLeft} onRetry={onRestart} onContinue={() => void proceed()} />
        ) : (
          <>
            <Button variant="secondary" icon={<SkipIcon size={16} />} onClick={() => setSkipOpen(true)} disabled={working || grading} data-tour="l3-skip">
              {t('speaking.skip')}
            </Button>
            <Button variant="primary" onClick={() => void doSubmit()} disabled={!canSubmit || !asrOk || recording !== null} loading={working || grading}>
              {t('common.submit')}
            </Button>
          </>
        )}
      </div>
    </GlassPanel>
  );

  return (
    <div className={sp.page}>
      <GlassPanel className={s.header} padding="none">
        <h1 className={s.headTitle}>
          {t('lesson.unitLabel', { number: String(session.unitNumber).padStart(2, '0') })} · {t('lesson.3')}
        </h1>
        <ReviewVocabularyButton course={course} currentUnitId={session.unitId} />
      </GlassPanel>
      <div className={s.body}>
        <SplitPane left={left} right={right} leftLabel={t('speaking.model')} rightLabel={t('speaking.practice')} switcherLabel={t('lesson3.switcher')} />
      </div>

      <Modal
        open={skipOpen}
        onClose={() => setSkipOpen(false)}
        title={t('speaking.skip')}
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setSkipOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={() => void doSkip()}>
              {t('common.confirm')}
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>{t('speaking.skipConfirm')}</p>
      </Modal>
      {host}
    </div>
  );
}
