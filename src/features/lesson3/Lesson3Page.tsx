import { useEffect, useMemo, useRef, useState } from 'react';
import { AsyncView } from '../../data/AsyncView';
import { loadUnitPart } from '../../data/loader';
import { MarkupText } from '../../data/markup-render';
import { toPlainText } from '../../data/markup';
import type { ListeningSpeaking } from '../../data/types';
import { useAsync } from '../../data/useAsync';
import { Button } from '../../design/Button';
import { GlassPanel } from '../../design/GlassPanel';
import { LockedOverlay } from '../../design/LockedOverlay';
import { SplitPane } from '../../design/SplitPane';
import { cx } from '../../design/cx';
import { useT } from '../../i18n/context';
import { useMascot, useTutorial } from '../../mascot/context';
import { draftRepo } from '../../storage/draftRepo';
import { useTtsTrack } from '../../speech/useTtsTrack';
import type { LessonPageProps } from '../lesson-types';
import { ReviewVocabularyButton } from '../review/ReviewVocabularyButton';
import { AudioBar } from './AudioBar';
import s from './lesson3.module.css';
import { collectBlanks, countWrongMcq, gradeBlanks, initialDraft, isGoodObjective, normalizeDraft, type L3Draft } from './listening';
import { SpeakingPhase } from './SpeakingPhase';

interface Loaded {
  ls: ListeningSpeaking;
  draft: L3Draft;
}

export function Lesson3Page(props: LessonPageProps) {
  const { course, session, mode } = props;
  const state = useAsync<Loaded>(async () => {
    const [ls, stored] = await Promise.all([
      loadUnitPart(course.id, session.unitId, 'listeningSpeaking'),
      draftRepo.get(course.id, session.key, mode),
    ]);
    return { ls, draft: normalizeDraft(stored?.state, ls) };
  }, [course.id, session.unitId, session.key, mode]);

  return <AsyncView state={state}>{data => <Lesson3Body {...props} {...data} />}</AsyncView>;
}

function Lesson3Body(props: LessonPageProps & Loaded) {
  const { course, session, mode, ls } = props;
  const t = useT();
  const { say } = useMascot();
  const [draft, setDraft] = useState<L3Draft>(props.draft);
  const draftRef = useRef(draft);
  const guardRef = useRef<HTMLDivElement>(null);

  useTutorial('lesson3Phase1');

  const lines = useMemo(() => ls.script.map(l => ({ speaker: l.speaker, text: l.text })), [ls.script]);
  const { track, loading, unsupported, singleVoice } = useTtsTrack(lines, ls.speakers, course.targetLanguage.speechLocale);
  const { blanks, offsets } = useMemo(() => collectBlanks(ls.script), [ls.script]);
  const speakerName = useMemo(() => new Map(ls.speakers.map(sp => [sp.id, sp.name])), [ls.speakers]);

  /** Applies a change, mirrors it into the ref and queues the debounced draft write. */
  const update = (fn: (d: L3Draft) => L3Draft): L3Draft => {
    const next = fn(draftRef.current);
    draftRef.current = next;
    setDraft(next);
    draftRepo.put(course.id, session.key, mode, next);
    return next;
  };

  useEffect(() => {
    if (unsupported && !draftRef.current.noAudio) update(d => ({ ...d, noAudio: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unsupported]);

  useEffect(() => {
    const flush = () => void draftRepo.flush();
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  /* Anti-copy for the dictation text (`selectstart` has no React prop). */
  const phase = draft.phase;
  useEffect(() => {
    const el = guardRef.current;
    if (!el) return;
    const block = (e: Event) => e.preventDefault();
    const blockSelect = (e: Event) => {
      if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
    };
    const events = ['copy', 'cut', 'contextmenu', 'dragstart', 'paste'] as const;
    for (const ev of events) el.addEventListener(ev, block);
    el.addEventListener('selectstart', blockSelect);
    return () => {
      for (const ev of events) el.removeEventListener(ev, block);
      el.removeEventListener('selectstart', blockSelect);
    };
  }, [phase, unsupported]);

  if (phase === 'speaking') {
    return (
      <SpeakingPhase
        {...props}
        draft={draft}
        update={update}
        onRestart={() => {
          // Whole-lesson retry: phase 1 again with fresh plays, empty answers and a new option order.
          const fresh = initialDraft(ls);
          update(() => ({ ...fresh, noAudio: draftRef.current.noAudio }));
        }}
      />
    );
  }

  const dictation = draft.dictation;
  const comp = draft.comprehension;
  const results = dictation.submitted ? gradeBlanks(blanks, dictation.values) : undefined;
  const questions = ls.comprehension.questions;
  const allAnswered = questions.every(q => comp.picks[q.id] !== undefined);

  const submitDictation = () => {
    const ok = gradeBlanks(blanks, draftRef.current.dictation.values);
    const correct = ok.filter(Boolean).length;
    update(d => ({ ...d, dictation: { ...d.dictation, submitted: true } }));
    void say(isGoodObjective(blanks.length - correct) ? 'result.good' : 'result.encourage', { score: correct, total: blanks.length });
  };

  const submitComprehension = () => {
    const wrong = countWrongMcq(questions, draftRef.current.comprehension.picks);
    update(d => ({ ...d, comprehension: { ...d.comprehension, submitted: true } }));
    void say(isGoodObjective(wrong) ? 'result.good' : 'result.encourage', { score: questions.length - wrong, total: questions.length });
  };

  const goComprehension = () => update(d => ({ ...d, phase: 'comprehension' }));
  const goSpeaking = () => {
    update(d => ({ ...d, phase: 'speaking' }));
    void draftRepo.flush();
  };

  /* ------------------------------- audio bar ------------------------------- */
  const phaseData = phase === 'dictation' ? dictation : comp;
  const locked = !phaseData.submitted;
  const maxPlays = phase === 'dictation' ? ls.dictation.maxPlays : ls.comprehension.maxPlays;
  const onPlayConsumed = () => {
    update(d =>
      d.phase === 'dictation'
        ? { ...d, dictation: { ...d.dictation, plays: d.dictation.plays + 1 } }
        : { ...d, comprehension: { ...d.comprehension, plays: d.comprehension.plays + 1 } },
    );
    void draftRepo.flush(); // a reload during playback must not give the consumed play back
  };

  /* ------------------------------ Section 2 ------------------------------ */
  const dictationBody = (
    <div className={s.section}>
      <h2 className={s.sectionTitle}>{t('listening.sectionDictation')}</h2>
      <p className={s.instructions}>{ls.dictation.instructions}</p>
      {unsupported ? (
        <Transcript title={t('listening.noAudio')} script={ls.script} names={speakerName} dialogue={ls.mode === 'dialogue'} />
      ) : (
        <div ref={guardRef} className={cx('scroll', s.script)} data-tour="l3-dictation">
          {ls.script.map((line, i) => (
            <p key={line.id} className={s.line}>
              {ls.mode === 'dialogue' && <strong className={s.speaker}>{speakerName.get(line.speaker) ?? line.speaker}: </strong>}
              <MarkupText
                text={line.text}
                mode="dictation"
                blanks={{
                  offset: offsets[i] ?? 0,
                  values: dictation.values,
                  onChange: (idx, value) =>
                    update(d => ({ ...d, dictation: { ...d.dictation, values: d.dictation.values.map((v, k) => (k === idx ? value : v)) } })),
                  results: results?.map(correct => ({ correct })),
                  disabled: dictation.submitted,
                }}
              />
            </p>
          ))}
        </div>
      )}
      <div className={s.actions}>
        {dictation.submitted && results && (
          <span className={s.score}>{t('listening.correctCount', { score: results.filter(Boolean).length, total: blanks.length })}</span>
        )}
        {unsupported || dictation.submitted ? (
          <Button variant="primary" onClick={goComprehension}>
            {t('common.continue')}
          </Button>
        ) : (
          <Button variant="primary" onClick={submitDictation}>
            {t('common.submit')}
          </Button>
        )}
      </div>
    </div>
  );

  /* ------------------------------ Section 3 ------------------------------ */
  const comprehensionBody = (
    <div className={s.section}>
      <h2 className={s.sectionTitle}>{t('listening.sectionComprehension')}</h2>
      <p className={s.instructions}>{ls.comprehension.instructions}</p>
      {unsupported && <Transcript title={t('listening.noAudio')} script={ls.script} names={speakerName} dialogue={ls.mode === 'dialogue'} />}
      {questions.map((q, qi) => {
        const picked = comp.picks[q.id];
        return (
          <fieldset key={q.id} className={s.question} disabled={comp.submitted}>
            <legend className={s.legend}>
              {qi + 1}. {q.question}
            </legend>
            <div className={s.options}>
              {(comp.order[q.id] ?? []).map(opt => {
                const isAnswer = opt === q.answer;
                const state = comp.submitted ? (isAnswer ? s.right : picked === opt ? s.wrong : '') : '';
                return (
                  <label key={opt} className={cx(s.option, picked === opt && s.picked, state)}>
                    <input
                      type="radio"
                      name={`q-${q.id}`}
                      value={opt}
                      checked={picked === opt}
                      onChange={() => update(d => ({ ...d, comprehension: { ...d.comprehension, picks: { ...d.comprehension.picks, [q.id]: opt } } }))}
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </div>
            {comp.submitted && (
              <p className={s.explanation}>
                <strong>{picked === q.answer ? '✓' : '✗'}</strong> {t('common.explanation')}: {q.explanation}
              </p>
            )}
          </fieldset>
        );
      })}
      <div className={s.actions}>
        {comp.submitted ? (
          <Button variant="primary" onClick={goSpeaking}>
            {t('common.continue')}
          </Button>
        ) : (
          <>
            {!allAnswered && <span className={s.hintText}>{t('listening.answerFirst')}</span>}
            <Button variant="primary" onClick={submitComprehension} disabled={!allAnswered}>
              {t('common.submit')}
            </Button>
          </>
        )}
      </div>
    </div>
  );

  const dictationActive = phase === 'dictation';
  return (
    <div className={s.page}>
      <GlassPanel className={s.header} padding="none">
        <h1 className={s.headTitle}>
          {t('lesson.unitLabel', { number: String(session.unitNumber).padStart(2, '0') })} · {t('lesson.3')}
        </h1>
        <ReviewVocabularyButton course={course} currentUnitId={session.unitId} />
      </GlassPanel>

      <AudioBar
        key={phase}
        track={track}
        loading={loading}
        unsupported={unsupported}
        singleVoice={singleVoice}
        {...(locked ? { maxPlays, playsUsed: phaseData.plays, onPlayConsumed } : {})}
      />

      <div className={s.body}>
        <SplitPane
          preferred={dictationActive ? 'left' : 'right'}
          leftLabel={t('listening.sectionDictation')}
          rightLabel={t('listening.sectionComprehension')}
          switcherLabel={t('lesson3.switcher')}
          left={
            <LockedOverlay className={s.host} locked={!dictationActive} message={t('listening.doneDictation')}>
              {/* Not rendered at all while covered: the script must not be in the DOM. */}
              <GlassPanel className={s.panel} padding="none">
                <div className={cx('scroll', s.panelScroll)}>{dictationActive ? dictationBody : null}</div>
              </GlassPanel>
            </LockedOverlay>
          }
          right={
            <LockedOverlay className={s.host} locked={dictationActive} message={t('listening.waitDictation')}>
              <GlassPanel className={s.panel} padding="none">
                <div className={cx('scroll', s.panelScroll)}>{dictationActive ? null : comprehensionBody}</div>
              </GlassPanel>
            </LockedOverlay>
          }
        />
      </div>
    </div>
  );
}

function Transcript({ title, script, names, dialogue }: { title: string; script: ListeningSpeaking['script']; names: Map<string, string>; dialogue: boolean }) {
  const t = useT();
  return (
    <GlassPanel padding="m" className={s.transcript} role="region" aria-label={t('listening.transcript')}>
      <p className={s.hintText}>{title}</p>
      {script.map(line => (
        <p key={line.id} className={s.line}>
          {dialogue && <strong className={s.speaker}>{names.get(line.speaker) ?? line.speaker}: </strong>}
          {toPlainText(line.text)}
        </p>
      ))}
    </GlassPanel>
  );
}
