# Progress

| Prompt | Status | Notes |
|---|---|---|
| 01 Scaffold & deploy | Implemented, **not yet verified** | See below |
| 02 Design system & layout | Implemented, **not yet verified** | See "Prompt 02" below |
| 03 i18n, config & data layer | Implemented, **not yet verified** | See "Prompt 03" below |
| 04 IndexedDB & backup | Implemented, **not yet verified** | See "Prompt 04" below |
| 05 Progression engine | Implemented, **not yet verified** | See "Prompt 05" below |
| 06 Mascot system | Implemented, **not yet verified** | See "Prompt 06" below |
| 07 Home page | Implemented, **not yet verified** | See "Prompt 07" below |
| 08 Course page & settings | Implemented, **not yet verified** | See "Prompt 08" below |
| 09 Lesson 1 flashcards | Implemented, **not yet verified** | See "Prompt 09" below |
| 10 Vocabulary review popup | Implemented, **not yet verified** | See "Prompt 10" below |
| 11 Grading dialog & Gemini client | Implemented, **not yet verified** | See "Prompt 11" below |
| 12 Lesson 2 practice | Implemented, **not yet verified** | See "Prompt 12" below |
| 13 TTS engine & audio player | Implemented, **not yet verified** | See "Prompt 13" below |
| 14 Lesson 3 phase 1 | Implemented, **not yet verified** | See "Prompt 14" below |
| 15 Speech recognition & lesson 3 phase 2 | Implemented, **not yet verified** | See "Prompt 15" below |
| 16 Lesson 4 reading & writing | Implemented, **not yet verified** | See "Prompt 16" below |
| 17 Integration & QA | Partially implemented, **not verified** | See "Prompt 17" below |

## Prompt 17 — Integration, polish & QA

**Verification status:** commands are forbidden, so `npm run build`, `npm test`, the walkthrough, bundle-size check
(< 200 KB gzipped), keyboard/screen-reader pass, viewport sweep and cross-browser tests were **NOT done**. The README
checklist lists them for a manual run.

**Done**
- `LessonRouter` code-splits each lesson page with `React.lazy` + `Suspense` (spinner fallback).
- `data-tour` audit against `01-entities.md`: all ids exist; fixed `l3-dictation` (was `l3-dictation-text`, which the
  lesson-3 tutorial does not target). `l3-seeker` is an extra id.
- Mascot images: `decoding="async"` on all `<img>`s; `MascotLayer` preloads every pose of the current tutorial.
- README: teacher guide (Course Builder), screenshot instructions, manual QA checklist. New `KNOWN_ISSUES.md`.

**Not done / deviations**
- Corrupted-draft toast (drafts are defensively normalised without a toast), README screenshots, visual sweep and
  accessibility audit are left for manual work; see `KNOWN_ISSUES.md`.

**Files created:** `KNOWN_ISSUES.md`
**Files changed:** `src/features/LessonRouter.tsx`, `src/features/lesson3/Lesson3Page.tsx`, `src/mascot/MascotLayer.tsx`,
`src/features/home/AssetImage.tsx`, `src/features/home/CourseCard.tsx`, `README.md`, `spec/PROGRESS.md`

## Prompt 16 — Lesson 4: reading comprehension & guided writing

**Verification status:** commands are forbidden by the project's security policy, so `npm run build` and `npm test` were
**NOT run** (`reading.test.ts` unrun). Check by hand: typed text survives a reload and opening the review popup; option
order and picks survive a reload; phase 1 shows ✓/✗ + explanations then **Tiếp tục**; word counter turns gold outside the
range; Nộp bài is disabled for empty text and there is no skip; compare-only shows the learner's text next to the model
answer; **Làm lại** returns to phase 1 with a fresh option order and empty text; tutorials `lesson4Phase1/2` highlight
`l4-passage`, `l4-annotations`, `l4-editor`.

**Design**
- `Lesson4Page` loads `readingWriting`, `grammar` and the draft (`normalizeDraft`, defensive). Draft (`L4Draft`):
  `{phase: 'reading'|'writing', startedAt, reading:{order, picks, submitted}, writing:{text, result}}`; every change goes
  through `update()` (ref + state + debounced `draftRepo.put`), flushed on `pagehide`/unmount.
- Phase 1: `SplitPane` — passage (`l4-passage`, `MarkupText mode="plain"`, 65ch, line-height 1.65, italic `note`) and the
  MCQs (any count, shuffled order persisted). wrong < 2 → `result.good`, else `result.encourage`.
- Phase 2: annotated passage (`l4-annotations`, click → `mascot.explain`) and the task (`l4-editor`: format badge,
  MiniMarkdown prompt, requirements list, glass `textarea` with paste allowed, live word counter).
- Submit → `useGrading` (`kind:'writing'`, `buildRubricGradingRequest` with `rw.writing` as task, which already embeds
  every `aiCheck` and `wordCount`). One whole-lesson attempt is stored after grading (`data = {reading, writing}`);
  the result (`WritingResult`, incl. `attemptsLeft`) is stored in the draft so a reload shows the result + `AttemptChoice`.
- `LessonStub` is no longer used by any lesson.
- Locale keys: `writing.*` (format badges, requirements, editor, wordCountOnly), `lesson4.*`.

**Files created**
- `src/features/lesson4/`: `reading.ts`, `reading.test.ts`, `lesson4.module.css`

**Files changed**
- `src/features/lesson4/Lesson4Page.tsx` (replaces the stub), `public/data/locales/vi.json`, `spec/PROGRESS.md`

## Prompt 15 — Speech recognition & Lesson 3 phase 2 (guided speaking)

**Verification status:** commands are forbidden by the project's security policy, so `npm run build` and `npm test` were
**NOT run** (`speaking.test.ts`, updated `listening.test.ts` unrun). Check by hand in Edge (needs a microphone): the
transcript cannot be typed into; recording again overwrites; re-recording turn 1 after turn 3 deletes turns 2–3 (toast
"Các lượt sau đã được xóa") and then reveals/speaks partner turn 2 (auto) or shows **Tiếp tục**; Skip completes the lesson;
with ASR unsupported only Skip works; Làm lại returns to phase 1 with 2 fresh plays per phase.

**Design**
- `speech/asr.ts`: `isSupported()`, `AsrSession` (`start()` → final transcript, `stop()`, `abort()`; `lang` =
  target `speechLocale`, `interimResults` + `continuous`, cancels TTS first, auto-stop after
  `config.speech.maxRecordingSeconds`, interim text via `onInterim`), `AsrError`, `mapAsrError`, `asrErrorKey`
  (`not-allowed` → `speaking.micDenied`, others `speaking.error.*`), `joinResults`. Own minimal typings (no DOM lib dependency).
- `speech/tts.ts`: new `speakAs(text, locale, {voice, rate, pitch})` used for the dialogue partner's voice
  (voices picked with all `ls.speakers`, so it matches phase 1).
- `features/lesson3/SpeakingPhase.tsx` (+ `speaking.ts`, `speaking.module.css`): `SplitPane` — left the annotated script
  (`l3-annotations`, click → `mascot.explain({title, text, pages})`, legend), right the task (format badge, prompt, collapsible
  tips). Monologue: large mic (`l3-mic`) + read-only `div` transcript (overwritten on each recording, grey interim text).
  Dialogue: chat of partner bubbles (🔊 replay) + mic/transcript per turn, auto-continue toggle (`l3-auto-continue`,
  default from settings, stored in the draft), **Tiếp tục** when off, `rewindTo`/`setLearnerTurn` implement the
  "re-record an earlier turn" rule. Privacy note under the mic. Skip (`l3-skip`) with confirm modal.
- Submit → `useGrading` (`kind:'speaking'`, `buildRubricGradingRequest` with `ls.speaking` as task, `evaluateRubricResult`);
  compare-only shows the model answer (monologue) or learner vs `modelResponse` cards (dialogue). `ResultSummary` for both.
- **Whole-lesson attempt:** `startAttempt` + `submitAttempt` once, after phase 2 (AI, compare-only or skip), with
  `data = {noAudio, dictation, comprehension, speaking}` and `speakingSkipped: true` on skip (`grading: auto`,
  `result: null`). The result view is stored in the draft (`speaking.result`) so a reload shows the choice bar.
  **Làm lại** replaces the draft with a fresh one (phase 1, new option order, plays 0); **Tiếp tục** → `onContinue`.
- `L3Draft` gained `startedAt` and `speaking {transcript, learner, revealed, autoContinue, result}` (defensively parsed in
  `normalizeDraft`). `LessonStub` is no longer used by lesson 3 (still used by lesson 4 until prompt 16).
- Locale keys: `speaking.annotationHint`, `speaking.format.*`, `speaking.tips`, `yourRole`, `replay`, `laterCleared`,
  `skippedNote`, `model`, `practice`, `speaking.error.*`.

**Files created**
- `src/speech/asr.ts`
- `src/features/lesson3/`: `SpeakingPhase.tsx`, `speaking.ts`, `speaking.test.ts`, `speaking.module.css`

**Files changed**
- `src/features/lesson3/Lesson3Page.tsx`, `src/features/lesson3/listening.ts`, `src/features/lesson3/listening.test.ts`,
  `src/speech/tts.ts`, `public/data/locales/vi.json`, `spec/PROGRESS.md`

## Prompt 14 — Lesson 3, phase 1: dictation & listening comprehension

**Verification status:** commands are forbidden by the project's security policy, so `npm run build` and `npm test` were
**NOT run** (`listening.test.ts` is unrun). Check by hand: exactly 2 plays per phase, no pause/seek while locked (also by
keyboard), free replay/seek after submitting, no selection/copy/paste/context menu in the script, script absent from the
DOM in phase B (and the questions absent in phase A), reload resumes the phase and the remaining plays.

**Design**
- `Lesson3Page` loads `listeningSpeaking` and the draft (`normalizeDraft`, defensive). Draft (`L3Draft`):
  `{phase: 'dictation'|'comprehension'|'speaking', dictation:{plays, values, submitted}, comprehension:{plays, order, picks,
  submitted}, noAudio}`. Every change goes through `update()` (ref + state + debounced `draftRepo.put`); consuming a
  play also calls `draftRepo.flush()` so a reload cannot restore it.
- Layout: header (+ `ReviewVocabularyButton`), full-width `AudioBar` (`key={phase}`; locked with that phase's
  `maxPlays`/`playsUsed` until submission, unlocked afterwards), then a `SplitPane` (Section 2 dictation `l3-dictation`
  left, Section 3 comprehension right), each inside a `LockedOverlay`. A covered section renders **no children**.
  `SplitPane` got an optional `preferred` prop so the narrow tab switcher follows the active phase.
- Dictation: `MarkupText mode="dictation"` with global blank offsets; anti-copy container (`user-select:none`, listeners
  for copy/cut/contextmenu/dragstart/selectstart/paste; inputs stay typeable). Submit → ✓/✗ + answers, `say(result.*)`
  with `wrong < 2` = good, then **Tiếp tục**.
- Comprehension: shuffled options (`buildOptions`, order persisted), glossy radio cards, submit enabled when all are
  answered, ✓/✗ + `explanation`, `say(result.*)`, **Tiếp tục** → phase `speaking`.
- No TTS/voices: the mascot says `tts.unsupported`, the transcript is shown (dictation is skipped with Tiếp tục, the
  transcript also appears above the questions) and `noAudio: true` is saved in the draft (prompt 15 must copy it into
  the attempt).

**Interim:** phase `speaking` renders `LessonStub` (progression flow) until prompt 15 replaces it. Lesson 3 counts as one
attempt submitted after phase 2 (see Prompt 05 notes), so phase 1 writes no attempt.

**Files created**
- `src/features/lesson3/`: `listening.ts`, `listening.test.ts`, `lesson3.module.css`

**Files changed**
- `src/features/lesson3/Lesson3Page.tsx` (replaces the stub), `src/design/SplitPane.tsx`,
  `public/data/locales/vi.json` (`listening.transcript`, `noAudio`, `sectionDictation`, `sectionComprehension`,
  `waitDictation`, `doneDictation`, `correctCount`, `answerFirst`, `lesson3.switcher`), `spec/PROGRESS.md`

## Prompt 13 — TTS engine & lockable audio player

**Verification status:** commands are forbidden by the project's security policy, so `npm run build` and `npm test` were
**NOT run**; the tests in `src/speech/speech.test.ts` are unrun. Check by hand in Edge on Windows 11: the sample dialogue
uses two distinct voices (female A, male B); in locked mode the button is disabled while playing, there is no pause, the
seek bar ignores pointer and keyboard; a reload during playback does not give the consumed play back (needs prompt 14 to
persist `playsUsed`).

**Design**
- `speech/voices.ts`: `loadVoices(timeout=2000)`, `rankVoices` (exact locale, then prefix; Natural/Online/Neural, then
  `localService === false`, then rest), `guessGender` (name table from the spec), `pickVoices(voices, locale, speakers)`
  → `{unsupported, singleVoice, bySpeaker: {id: {voice, rate, pitch}}}`. Deviation: `voices` is a parameter (pure/testable).
  Dialogue = ≥2 speakers: distinct voices honouring `voiceHint.gender`; one voice only → pitch 0.85 / 1.2, `singleVoice`.
- `speech/tts-player.ts`: `splitSentences` (one utterance per sentence, ≤200 chars, word-wrap fallback), `buildUtterances`
  (`toPlainText`, char offsets, 350 ms pause on speaker change), `utteranceAtRatio`, `progressRatio`, `TtsTrack`
  (`play(from)`, `stop()`, `seekToRatio(r)`, `dispose()`, `onProgress/onEnd/onError`, `estimatedSeconds`). Utterances are
  spoken one at a time; a token invalidates callbacks of cancelled utterances; `onboundary` drives progress with a
  time-based estimate (≈14 chars/s) when no boundary events arrive. `speechSynthesis.cancel()` on stop/seek/dispose.
- `speech/useTtsTrack.ts`: `useTtsTrack(lines, speakers, locale)` → `{track, loading, unsupported, singleVoice}`
  (memoise `lines`/`speakers`).
- `features/lesson3/AudioBar.tsx` + `audiobar.module.css`: `data-tour` `l3-play`, `l3-seeker`; time, plays badge, ⓘ tooltip
  for `singleVoice`. Locked mode = `maxPlays` + `playsUsed` + `onPlayConsumed` (the caller persists the count and should
  `draftRepo.flush()` inside it; it is called synchronously right before playback starts). Unlocked: play/stop toggle,
  click/drag/keyboard seek. `unsupported` → `say('tts.unsupported')`; the parent must show the transcript and store
  `noAudio: true` in the attempt. The bar disposes the track (cancels speech) on unmount and `pagehide`.
- Locale keys: `listening.stop`, `listening.seek`, `listening.audio`.

**Files created**
- `src/speech/`: `voices.ts`, `tts-player.ts`, `useTtsTrack.ts`, `speech.test.ts`
- `src/features/lesson3/`: `AudioBar.tsx`, `audiobar.module.css`

**Files changed**
- `public/data/locales/vi.json`, `spec/PROGRESS.md`

## Prompt 12 — Lesson 2: practice (4 exercise types × 5)

**Verification status:** the project's security policy forbids running commands (and the auto-mode check denies
Bash/PowerShell), so `npm run build` and `npm test` were **NOT executed**. Tests were written but not run.
Check by hand: reload keeps items + answers; opening the review popup keeps typed text; compare-only shows ✓/✗ "Tự động chấm"
for fill items only; three attempts never repeat an item; retry gives a fresh set; the tutorial `lesson2` highlights
`l2-exercise-list`, `review-button`, `l2-submit`.

**Design**
- `Lesson2Page` loads `exercises`, app config and the draft. A valid draft (`parseDraft`) is reused; otherwise a new attempt
  is opened: `selectExercises(file, history)` + `startAttempt` (`newAttempt`).
- Draft state (`PracticeDraft`): `{exerciseIds, answers, attemptNo, startedAt, result}`. `result` (cards, evaluation,
  `attemptsLeft`) is stored after submission so a reload shows the result + choice bar instead of a half-used attempt.
- Layout: header (title, "Lần làm n/max" — "Lần làm n" in review mode, review button), section index on the left (≥1024px,
  scroll-spy + jump), one scrollable glass column `l2-exercise-list` with 4 sections (`lesson2.type.*` interpolated with
  `learner`/`target` language names, `typeInstructions`, numbered cards, hint chip, textarea for translations /
  input for fill items), sticky footer with "Đã trả lời x/20" and **Nộp bài** (`l2-submit`). Unanswered ⇒ confirm modal.
- Submit: `useGrading` (`kind:'exercises'`). AI → `buildExerciseGradingRequest` / `evaluateExerciseResult`, cards from
  `exerciseCards`. Compare-only → `compareOnly` (auto-check of fill items with `isAnswerCorrect`, translations without
  verdict, `result: null`). Then `recordExerciseResults` (both modes), `submitAttempt`, `AttemptChoice`.
  Continue → `onContinue` (review mode deletes its draft first). Retry → fresh selection, empty answers.
- `ItemCardData.auto` + "Tự động chấm" label added to `ResultSummary`.

**Files created**
- `src/features/lesson2/`: `practice.ts`, `practice.test.ts`, `lesson2.module.css`

**Files changed**
- `src/features/lesson2/Lesson2Page.tsx` (replaces the stub), `src/features/grading/summary.ts`,
  `src/features/grading/ResultSummary.tsx`, `public/data/locales/vi.json` (`lesson2.attempt`, `attemptReview`, `progress`,
  `section`, `sections`, `confirmTitle`, `answerLabel`), `spec/PROGRESS.md`

## Prompt 11 — Grading dialog & Gemini client

**Verification status:** commands are blocked by the hook, so `npm run build` and `npm test` were **not run**.

**Design**
- The port already existed from prompt 01 (`engine/gemini-grading.ts`, tested). `engine/gemini.ts` is the public entry:
  it re-exports it and adds `orderModels(saved, configured)` (saved model first, then the rest) and
  `friendlyErrorKey(kind)`.
- `features/grading/useGrading.tsx`: `const { submit, busy, host } = useGrading()`; render `{host}` once in the lesson page.
  `submit({kind, buildRequest(temperature), evaluate(raw), onModelOnly?})` resolves to
  `{method:'ai', model, raw, evaluation}`, `{method:'model-only'}`, or `null` (dialog dismissed; nothing recorded).
  - No saved key → `GradingDialog`. "Kiểm tra kết quả với AI" saves the key (`secretsRepo`), closes the dialog, shows the
    full-screen overlay "AI đang chấm bài…", calls Gemini, then `say('result.good'|'result.encourage', {score,total})`.
    "Chỉ đối chiếu với đáp án mẫu" runs `onModelOnly` then `say('result.compareOnly')`.
  - Saved key → straight to Gemini. Any failure → `await say('ai.error', {error: friendly text})` and the dialog reopens
    with the key prefilled and both options (loop until success, compare-only or dismiss).
  - Models: `orderModels(settings.geminiModel, config.gemini.models)`; endpoint, temperature and timeout from config.
    A throw from `evaluate` is reported as a `parse` error.
- The lesson stores the attempt itself: `grading: {method, model}` and the raw JSON in `data` (the hook returns both).
- Key handling: only in the `x-goog-api-key` header (`callGemini`), never in a URL, log or export (`secrets` is not
  exported); raw error messages are never shown or logged, only the friendly text.
- `ResultSummary` (`method`, `evaluation`, `overallFeedback`, `items`, `rubric`, `modelAnswer`, `tips`,
  `improvedVersion`): score ring or "Đối chiếu", AI feedback, per-item cards (learner / model / AI correction / ✓✗),
  rubric checklist with evidence, model answer, collapsible tips + improved version. Data mappers `exerciseCards` and
  `rubricRows` in `summary.ts`.
- Locale keys added: `grading.*` (createKeyLink, keyPlaceholder, showKey, hideKey, result, comparison, compareHint,
  noAnswer, aiCorrection, passed, failed, evidence, moreFeedback, tips, improvedVersion) and `ai.error.*`.

**Files created**
- `src/engine/gemini.ts`
- `src/features/grading/`: `useGrading.tsx`, `GradingDialog.tsx`, `ResultSummary.tsx`, `summary.ts`, `grading.test.ts`,
  `grading.module.css`

**Files changed**
- `public/data/locales/vi.json`, `spec/PROGRESS.md`

## Prompt 10 — Vocabulary review popup

**Verification status:** commands are blocked by the hook, so `npm run build` and `npm test` were **not run**.
Check by hand: opening/closing during lessons 2–4 keeps typed answers, plays counter and transcripts (needs those
lessons, prompts 12–15); focus returns to the button; units without a completed lesson 1 are not listed.

**Design**
- `ReviewVocabularyButton` (`data-tour="review-button"`, props `course`, `currentUnitId`) owns the open state and
  renders `VocabularyReviewModal` in the existing `Modal` portal. Nothing navigates; the lesson stays mounted; speech is
  not cancelled on open; nothing is written. Esc / ✕ / backdrop close it and `Modal` restores focus to the button.
  Lesson 1's header and the `LessonStub` (lessons 2–4, until prompts 12–16) use it; later lesson pages must put
  `<ReviewVocabularyButton course session.unitId />` in their header.
- On open (`UnitLoader`, mounted only while open) it calls `getLearnedUnitIds(course.id)` (learned units + current unit,
  or all ready units in review mode). Chips: "Tất cả" + `Unit NN · title`; the current unit is preselected
  (`initialSelection`). Chips are hidden when only one unit is available. `vocabulary` + `grammar` of a unit are loaded
  when it is first selected (`loadUnitPart` caches).
- Search filters by term or meaning, diacritic-insensitive (`filterCards`, reusing `normalizeText`).
- Cards reuse `Flashcard` (flip, TTS), ←/→ keys (scoped to the popup), buttons and swipe. The swipe logic was extracted
  from `Lesson1Page` into `lesson1/useSwipe.ts` and is shared. A collapsible grammar section (open by default ≥1024px)
  shows the current card's grammar through `GrammarPanel` (`tour={false}` so it never shadows `l1-grammar`).

**Notes**
- `features/review/VocabReviewContext.ts` (added in prompt 09) is no longer used and can be deleted.
- Locale keys added: `review.units`, `review.searchPlaceholder`, `review.empty`, `review.grammarToggle`.

**Files created**
- `src/features/review/`: `ReviewVocabularyButton.tsx`, `VocabularyReviewModal.tsx`, `cards.ts`, `cards.test.ts`,
  `review.module.css`; `src/features/lesson1/useSwipe.ts`

**Files changed**
- `src/features/lesson1/Lesson1Page.tsx`, `src/features/lesson1/GrammarPanel.tsx`, `src/features/LessonStub.tsx`,
  `public/data/locales/vi.json`

## Prompt 09 — Lesson 1: flashcards + grammar

**Verification status:** commands are blocked by the hook, so `npm run build` and `npm test` were **not run**.
Check by hand: order differs between mounts, viewed set survives reload, grammar panel follows the card, swipe /
keys / reduced-motion crossfade, buttons appear only when all cards are viewed.

**Design**
- `Lesson1Page` loads `vocabulary`, `grammar` and the draft, then `Lesson1Body` renders a `SplitPane`
  (left deck `l1-flashcard` + `l1-nav`, right `GrammarPanel` `l1-grammar`; header counter `l1-progress`).
- Order is reshuffled (Fisher–Yates) on every mount; only the `viewed` ids are restored from the draft
  (`{cardOrder, index, viewed}` is saved with `draftRepo.put`, flushed on `pagehide`). Index starts at 0.
- Card: `role="button"` (Space/Enter/click flip), 3D `rotateY` flip, crossfade under `prefers-reduced-motion`.
  Flipping to the back marks it viewed. Navigation: buttons, ←/→ (ignored while any `role=dialog` is open or an input
  is focused), pointer swipe (60 px, rubber-band, no wrap). Changing card resets to the front.
- Back shows meaning, the `flashcard`-role example via `MarkupText mode="flashcard"`, translation, related forms;
  🔊 buttons speak the term (`audioText ?? term`) and the plain example in `course.targetLanguage.speechLocale`
  (hidden when `speechSynthesis` is missing).
- Grammar panel = grammar of the current card's flashcard example, remounted (slide-in) on change.
- When all cards are viewed: mascot `lesson1.allCardsViewed` (once per mount, not if already complete on mount) and a
  sticky action bar: **Xem lại** (reshuffle, index 0, viewed kept) and **Chuyển sang chế độ luyện tập**. The latter, in
  progress mode, says `session.firstLesson1Completed` if no lesson 1 was completed before, then `onContinue()`
  (= `completeSession`, then the learn route reloads the next session). In review mode it adds a `mode:'review'`
  attempt marker (`attemptRepo.add`, no session record), deletes the review draft and returns to the course page.
- `startTutorial('lesson1')` via `useTutorial`.

**Notes**
- New `src/speech/tts.ts` (`speak`, `cancelSpeech`, `isTtsSupported`, `pickVoice`): minimal; prompt 13 extends it.
- New `features/review/VocabReviewContext.ts`: the header's **Xem lại từ vựng** button shows only when prompt 10
  provides a `VocabReviewContext` opener (it is hidden until then).
- New locale keys `lesson1.*` (cards, switcher, speak, related, patternLabel, examples, mistakes, noGrammar,
  cardPosition, nextHint).

**Files created**
- `src/features/lesson1/`: `deck.ts`, `deck.test.ts`, `Flashcard.tsx`, `GrammarPanel.tsx`, `lesson1.module.css`
- `src/speech/tts.ts`, `src/features/review/VocabReviewContext.ts`

**Files changed**
- `src/features/lesson1/Lesson1Page.tsx` (replaces the stub), `public/data/locales/vi.json`, `spec/PROGRESS.md`

## Prompt 08 — Course page, progress map, review entry & settings dialog

**Verification status:** commands are blocked by the hook, so `npm run build` and `npm test` were **not run**.
Still to check by hand: progress map vs. the stored order, `#/course/x/review/5` redirect before completion,
"reset → start again" giving a new order, tutorial alignment, import/export round trip.

**Design**
- `CoursePage` no longer enrolls on visit. Not enrolled → `IntroView` (description, level, `units × 4` sessions,
  minutes per session, authors, licence, unit list with ready/draft/planned badges, big **Bắt đầu học** →
  `enroll()` with the "generating your path" spinner → `/course/:id/learn`; errors are shown and retryable).
- Enrolled → `EnrolledView`: progress bar, horizontally scrolling chip timeline (`data-tour="course-progress-map"`;
  done = glossy green check, current = pulsing aqua glow + `data-tour="course-current-session"`, locked = dim lock,
  skipped-unavailable = dashed), legend, 4×N coverage matrix, **Học tiếp** CTA with
  "Bài 8/60 · Luyện tập · Unit 03". Chips are inert in progress mode (tooltip "Chưa mở"/"Đã học"…). The current chip is
  scrolled into the scroller horizontally only (no page scroll).
- Completed → every chip opens `#/course/:id/review/:index`, **Ôn ngẫu nhiên** (`data-tour="course-random-review"`).
  Once per course (marker `course-completed:<id>` in the `tutorials` store) the mascot says `course.completed`, then
  `startTutorial('reviewMode')`. Replaying tutorials clears the marker too.
- Course menu (`data-tour="course-menu"`): export, import, reset course (danger modal → `resetCourse`, then reload).
- `features/settings/`: `SettingsDialog` (UI language from `supportedLocales`, Gemini model from `gemini.models`,
  auto-continue default, disable tutorials, replay tutorials = `tutorialRepo.clear()`, export, import, reset all with
  "keep Gemini API key" checked by default, `browser.recommendEdge`; no key viewer), `ImportDialog` (file → preview →
  confirm; `BackupError.code` mapped to `backup.error.*`), `ConfirmDangerDialog`, `reloadApp`.
  After import / reset-all the app reloads on `#/` so all screens re-read storage.
- `App.tsx` owns the dialog's open state and passes `onOpenSettings` to `AppShell` (gear on every page).
- `progressMap.ts` (pure, tested): `buildChips`, `buildMatrix`, `unitLabel`.

**Deviations / notes**
- The `course` tutorial starts when the learner is enrolled (and not completed), because its targets only exist
  then; the not-enrolled intro has no tutorial.
- New repo method `tutorialRepo.clear()`; many new locale keys (`course.*`, `settings.*`, `backup.error.*`).
- Settings locale change calls `setLocale` and also stores `settings.locale`.

**Files created**
- `src/features/course/`: `progressMap.ts`, `progressMap.test.ts`, `course.module.css`
- `src/features/settings/`: `SettingsDialog.tsx`, `ImportDialog.tsx`, `ConfirmDangerDialog.tsx`, `reloadApp.ts`,
  `settings.module.css`

**Files changed**
- `src/features/course/CoursePage.tsx` (rewritten), `src/app/App.tsx`, `src/storage/tutorialRepo.ts`,
  `public/data/locales/vi.json`

## Prompt 07 — Home page (catalog, search, filters)

**Verification status:** commands are blocked by the hook, so `npm run build` and `npm test` were **not run**.
Manual checks still needed: grid scrolls inside its own area with no page scroll, the tour at 1366×768 and 390×844,
and that the home tutorial runs only on the first visit.

**Design**
- `/` now renders `HomePage` (`App.tsx`). The catalog comes from `loadCatalog()`; enrollments from
  `enrollmentRepo.getAll()` (a storage failure only drops the status badges).
- `filter.ts` (pure, tested): `normalizeText` (NFD, combining marks and `đ` removed, lower-case), `matchesQuery`
  (every word must occur in title, subtitle, description or tags), `filterCourses`, `deriveOptions` (languages, levels
  and tags come from the catalog), `loadFilters`/`saveFilters` (`sessionStorage` key `vb.home.filters`, tolerant of bad
  data) and `sanitizeFilters` (drops choices no longer in the catalog).
- Search is debounced 150 ms. "Xóa bộ lọc" clears filters and search and is disabled when nothing is active.
- Card: cover (`data/<coverImage>`, fallback gradient with "EN → VI"), badges (`preview`, `active` → "Đang học" with a
  `currentIndex/sessionOrder.length` progress bar, `completed`), level `B1 → B2`, `course.units`, tags. The card is a
  router `<Link>` to `/course/:id`; the first one has `data-tour="home-course-card"`.
- Hero: `assets/brand/logo-wordmark.png` and `mascot-fox/dog-waving.png` with text/emoji fallbacks. The empty state uses
  `mascot-fox-thinking.png` and `home.empty`. `useTutorial('home')` runs once the catalog has courses.

**Decisions**
- Selected tags combine with AND (a course must carry every selected tag).
- A filter dropdown is hidden when the catalog offers no options for it. No new locale keys were needed.

**Files created**
- `src/features/home/`: `filter.ts`, `filter.test.ts`, `AssetImage.tsx`, `CourseCard.tsx`, `HomePage.tsx`, `home.module.css`

**Files changed**
- `src/app/App.tsx`, `spec/PROGRESS.md`

## Prompt 06 — Mascot system

**Verification status:** no commands could be run (hook blocks Bash/PowerShell). `npm run build`, `npm test` and the
visual checks (1366×768 / 390×844 spotlight alignment, animations, swipe) are **not done**.

**Design**
- `MascotProvider` (mounted in `App.tsx`, inside `I18nProvider` + `ToastProvider`) and `useMascot()` →
  `startTutorial(id, {force?})`, `say(key, params?)`, `explain({character?, pose?, text, pages?, title?, placement?})`.
  Each returns a Promise that resolves when the learner closes the bubble. `useTutorial(id)` runs a tutorial on mount.
- `queue.ts` (`MascotQueue`): one bubble at a time, FIFO; `explain` replaces an open explanation
  (`enqueueReplacing`), otherwise it queues. Identical pending `say`/`startTutorial` calls are de-duplicated
  (React StrictMode double effects).
- `layout.ts` (pure, tested): `shouldRunTutorial`, `placeBubble` (side placement, flip, viewport clamp, centre/dock),
  `scrollDeltaIntoView` (scrolls the target's own `.scroll` container, never the page), `ringRect`.
- `MascotLayer.tsx`: glass bubble + character image `assets/mascot/<assetPrefix>-<pose>.png` (emoji circle fallback,
  pop animation, reduced-motion aware via the global rule), spotlight ring (`box-shadow: 0 0 0 9999px` cut-out, aqua
  glow), carousel (dots, arrows, swipe, ←/→), "Tiếp" → "Bắt đầu" (tutorial) / "Đóng", **Bỏ qua hướng dẫn**, Esc,
  "Không hiện hướng dẫn nữa" on the last step, `role="dialog"`, `aria-live` text, focus moved in and restored.
  Pagination uses `paginateMascotText` with `app-config.mascot`. Missing target ⇒ step centred with a dim backdrop.
- Tutorial outcome is stored with `tutorialRepo.mark` (`completed` / `skipped`); the checkbox sets
  `settings.tutorialsDisabled`. `say`/`explain` ignore that switch. `force` also overrides it (Settings "replay").
- `MascotBubble` (from prompt 05) now just calls `say()` on mount, so `AttemptChoice` and `UnitNotReady` use the real layer.

**Notes**
- Added locale keys `mascot.start` ("Bắt đầu") and `mascot.page`. Tutorial triggers belong to the pages
  (`useTutorial('home')` in prompt 07, `course` in 08, lessons in 09–16, `reviewMode` in 08/17).
- Spotlight targets are matched by `data-tour`; ids already present: `app-header`, `app-logo`, `breadcrumb`,
  `review-slot`, `settings-button`, `course-progress-map`, `course-current-session`, `course-random-review`,
  `retry-button`, `continue-button`. Remaining ids from `01-entities.md` are added by the pages that own them.
- Tests: queue semantics, layout maths, tutorial gating, message helpers and the acceptance data
  (`course-1` keeps the author's 3 pages; `l3a-2` auto-splits into 3). Rendering is not unit-tested.

**Files created**
- `src/mascot/`: `types.ts`, `queue.ts`, `layout.ts`, `context.ts`, `MascotProvider.tsx`, `MascotLayer.tsx`,
  `mascot.module.css`, `mascot.test.ts`

**Files changed**
- `src/mascot/MascotBubble.tsx` (now uses `say`), `src/app/App.tsx`, `public/data/locales/vi.json`

## Prompt 05 — Session order generation & progression engine

**Verification status:** no commands could be run (hook blocks Bash/PowerShell). `npm run build` and `npm test` are
**not executed**; the progression/selection tests are unrun.

**Design**
- `engine/session-order.worker.ts` + `engine/order-generator.ts`: generation runs in a module Web Worker; if no
  Worker (or it errors) a time-sliced main-thread search is used, so the UI never freezes.
- `engine/progression.ts` is a service over the repos (no Zustand store needed): `enroll`, `getEnrollment`,
  `getCurrentSession`, `getSession`, `ensureSessionRecord`, `startAttempt` → `{attemptNo, attemptsLeft}`,
  `submitAttempt`, `completeSession`, `skipUnavailable`, `openReview(courseId, index | 'random')`,
  `getLearnedUnitIds`, `recordExerciseResults`, plus pure `describeSession`, `resolveOrder` (generated → random valid
  preset → `no-order` error), `canOpen`, `redirectFor`. Violations throw `ProgressionError` with a `code`
  (`not-current` carries `currentIndex`). Collaborators are injectable with `setProgressionDeps()` (tests).
- `engine/selection.ts`: pure `selectExercises(file, history, rng)` per `03-indexeddb.md`.
- Routes (in `App.tsx`): `/course/:courseId`, `/course/:courseId/learn`, `/course/:courseId/review/:index`.
  `learn` has no index in its URL (no jumping); `review` redirects unless the course is completed.
  `LessonRouter` dispatches to `Lesson1Page`…`Lesson4Page`; `UnitNotReady` shows `unit.notReady` and the skip button.
- `AttemptChoice` implements the post-submission choice (`common.retryLeft`, `common.continue`, and the
  `attempts.noneLeft` mascot message when no attempts remain).

**Interim pieces (replaced later, API kept)**
- `features/course/CoursePage.tsx` (prompt 08 builds the real page), `features/lesson{1..4}/LessonNPage.tsx` all render
  `features/LessonStub.tsx`, which drives the real progression flow (submit → choice → continue) without lesson content
  (prompts 09, 12, 14/15, 16), and `mascot/MascotBubble.tsx` (prompt 06 builds the real mascot system).

**Decisions / notes**
- Review attempts are stored with `mode: 'review'` and `sessionIndex: null`.
- `completeSession` on lessons 2–4 requires at least one submitted attempt (`no-attempt-yet`).
- L3/L4 count the whole lesson as one attempt: the lesson pages must call `startAttempt`/`submitAttempt` once per
  whole lesson (after phase 2) and restart at phase 1 with fresh drafts on retry.
- `selectExercises` falls back to repeating an example only when the pool cannot supply 20 distinct examples.
- `getLearnedUnitIds` only lists units with status `ready`.

**Files created**
- `src/engine/`: `selection.ts`, `session-order.worker.ts`, `order-generator.ts`, `progression.ts`,
  `selection.test.ts`, `progression.test.ts`
- `src/features/`: `lesson-types.ts`, `AttemptChoice.tsx`, `UnitNotReady.tsx`, `LessonStub.tsx`, `LessonRouter.tsx`,
  `LearnPage.tsx`, `ReviewPage.tsx`, `course/CoursePage.tsx`, `lesson1/Lesson1Page.tsx`, `lesson2/Lesson2Page.tsx`,
  `lesson3/Lesson3Page.tsx`, `lesson4/Lesson4Page.tsx`
- `src/mascot/MascotBubble.tsx`

**Files changed**
- `src/app/App.tsx` (routes), `src/data/AsyncView.tsx` (`loadingLabel`)

## Prompt 04 — IndexedDB storage, repositories, export / import / reset

**Verification status:** no commands could be run (hook blocks Bash/PowerShell), so `npm run build` and `npm test`
(including the `fake-indexeddb` round-trip tests) are **not executed**. `npm install` is needed for the new
`fake-indexeddb` dev dependency.

**Design**
- `backend.ts` defines the stores/indexes (exactly per `03-indexeddb.md`), a small `Backend` interface, the `idb`
  implementation (with a `MIGRATIONS` array as the upgrade skeleton) and an in-memory implementation with the same
  semantics (key paths, indexes, auto-increment, atomic `replace`). `db.ts` picks IndexedDB and falls back to memory.
- Repos: `settingsRepo`, `secretsRepo` (`getGeminiKey`/`setGeminiKey` only), `tutorialRepo`, `enrollmentRepo`,
  `sessionRecordRepo`, `attemptRepo`, `draftRepo` (debounced 400 ms, read-your-writes, `flush()`, delete cancels waiting
  writes), `exerciseHistoryRepo`. `enrollmentRepo.create()` requests `navigator.storage.persist()` once.
- `backup.ts`: `exportBackup()` (Blob download, `vocab-burglary-backup-YYYYMMDD.json`), `importBackup(file, deps?)`
  returns `{preview, confirm()}` and writes nothing until `confirm()`. Errors are `BackupError` with `code`
  (`parse | schema | data | course | order`) and `details`. `reset.ts`: `resetCourse`, `resetAll({keepApiKey=true})`.
- `StorageWarning` (mounted in `App.tsx`) shows a persistent error toast (`storage.volatileWarning`) when storage is
  in-memory. `Toast.show()` now takes `{persistent}` and returns a dismiss function.

**Deviations / notes**
- `ajv` and `ajv-formats` moved from devDependencies to dependencies (the import dialog validates in production).
  `tsconfig.app.json` now has `resolveJsonModule` (the export schema is bundled).
- Import ignores records of courses that have no enrollment in the file, and always drops existing drafts of the
  imported courses. Settings are merged key by key (imported wins); tutorials are merged by id.
- `BackupError.message` is English/technical: the UI (prompt 08) should map `code` to a translated string.
- Added locale key `storage.volatileWarning` to `public/data/locales/vi.json`.

**Files created**
- `src/storage/`: `types.ts`, `backend.ts`, `db.ts`, `persist.ts`, `settingsRepo.ts`, `secretsRepo.ts`,
  `tutorialRepo.ts`, `enrollmentRepo.ts`, `sessionRecordRepo.ts`, `attemptRepo.ts`, `draftRepo.ts`,
  `exerciseHistoryRepo.ts`, `backup.ts`, `reset.ts`, `StorageWarning.tsx`, `index.ts`, `storage.test.ts`

**Files changed**
- `src/design/Toast.tsx`, `src/app/App.tsx`, `package.json`, `tsconfig.app.json`, `public/data/locales/vi.json`

## Prompt 03 — i18n, app config & master-data loading layer

**Verification status:** again no commands could be run (hook blocks Bash/PowerShell). `npm run build`, `npm test`
and the "zero schema warnings" check (covered by `loader.test.ts`) have **not** been executed. The editor reports
`Cannot find type definition file for 'node'` until `npm install` has installed `@types/node`.

**Deviations / notes**
- `public/data/locales/vi.json` gained one key, `listening.blank` ("Chỗ trống {n}"), for the dictation input label.
- Saved locale is kept in `localStorage` (`vb.locale`) until the IndexedDB `settings` store exists (prompt 04);
  swap `readSavedLocale/saveLocale` in `I18nProvider.tsx` then.
- `useT()` works without a provider (returns keys), so isolated components and tests need no setup.
- Dev-only Ajv validation is in `src/data/dev-validate.ts`, imported dynamically only when
  `import.meta.env.DEV && MODE !== 'test'`, so it is absent from production bundles.
- `loadCatalog()` reads `catalogPath` from `app-config.json`. `loadUnit/loadUnitPart` resolve the unit folder
  from `course.units[].path`, then file names from `unit.files`.
- Failed requests are evicted from the cache so retry re-fetches.
- `MarkupText` dictation mode takes a `blanks` control (`offset`, `values`, `onChange`, `results`, `disabled`);
  `offset` lets a multi-line script number its blanks globally. Elements carry `data-mk` attributes.
- `App.tsx` is now wrapped in `I18nProvider`; header labels come from `t()`.
- `tsconfig.app.json` now lists `node` in `types` (tests read `public/data` from disk).

**Files created**
- `src/data/`: `types.ts`, `loader.ts`, `schema-names.ts`, `dev-validate.ts`, `markup-render.tsx`,
  `markup-render.module.css`, `mini-markdown.tsx`, `useAsync.ts`, `AsyncView.tsx`, `loader.test.ts`,
  `markup-render.test.tsx`
- `src/i18n/`: `translate.ts`, `context.ts`, `I18nProvider.tsx`, `T.tsx`, `index.ts`, `translate.test.ts`

**Files changed**
- `src/app/App.tsx`, `tsconfig.app.json`, `public/data/locales/vi.json`

## Prompt 02 — Frutiger Aero design system & app shell

**Verification status:** same limitation as prompt 01: no commands could be run (hook blocks Bash/PowerShell), so
`npm run build`, `npm test`, the Lighthouse score and the visual/scrollbar/contrast checks are **not done**.
Run `npm install && npm run build && npm test`, then open `/#/__design` with `npm run dev`.

**Deviations / notes**
- Primary button gradient uses darker aqua stops (`#0a7fb8 → #065a85`, aqua border and glow) instead of
  `--aqua → --aqua-deep`, because white text on `--aqua` fails WCAG AA.
- Gloss layers use `z-index:-1` inside an `isolation:isolate` panel so the gloss never sits above text.
- All component styles live in one CSS Module, `src/design/design.module.css`; tokens, reset, focus ring and the
  global `.scroll` class are in `src/design/tokens.css` (`src/index.css` now only imports it).
- `AppShell` takes its labels as props (i18n arrives in prompt 03); `App.tsx` passes English placeholders.
  Its header exposes `breadcrumb` and `reviewSlot` slots and `data-tour` ids `app-header`, `app-logo`,
  `breadcrumb`, `review-slot`, `settings-button` (check against `01-entities.md` in prompt 06).
- `SplitPane` keeps both panes mounted below 1024px (inactive one `hidden`) so state is not lost.
- `Modal` renders in a portal; only the dialog mounts/unmounts. `LockedOverlay` makes its content `inert`.
- `/#/__design` is registered only when `import.meta.env.DEV` (the page is lazy-loaded and absent from production).
- Unit tests only cover pure logic (`nextTrapIndex`, `progressFraction`); components need manual review.

**Files created**
- `src/design/`: `tokens.css`, `design.module.css`, `icons.tsx`, `cx.ts`, `focus.ts`, `useMediaQuery.ts`,
  `Background.tsx`, `ScrollArea.tsx`, `GlassPanel.tsx`, `Spinner.tsx`, `Button.tsx` (Button + IconButton),
  `Modal.tsx`, `Toggle.tsx`, `SegmentedTabs.tsx`, `Badge.tsx`, `ProgressBar.tsx`, `Tooltip.tsx`, `Toast.tsx`,
  `LockedOverlay.tsx`, `SplitPane.tsx`, `DesignPage.tsx`, `index.ts`, `focus.test.ts`, `ProgressBar.test.ts`
- `src/app/AppShell.tsx`

**Files changed**
- `src/index.css` (imports tokens only), `src/app/App.tsx` (ToastProvider, AppShell, `/__design` route)

## Prompt 01 — Scaffold, CI validation & Pages deploy

**Verification status:** command execution (`npm install`, `npm run build`, `npm test`) was blocked in the session
that wrote this (a project hook denies Bash/PowerShell). All files were written by hand and have **not** been run.
Before relying on this prompt: run `npm install` (this also creates `package-lock.json`, which `npm ci` in CI
requires and which must be committed), then `npm run build` and `npm test`, and fix anything that fails.
Also check the acceptance criterion that `npm run validate` fails after removing a dictation blank.

**Deviations / notes**
- `public/data/` already existed with the sample data, so it was not copied again.
- Schemas in `schemas/` are re-formatted (compact) copies of `spec/01-db-design/schemas/`. In `mascot.schema.json`
  the duplicated step definition was factored into a local `$defs/step`; the validated shape is identical.
- `scripts/lib/markup.js` and `scripts/lib/session-order.js` are plain-JS copies of the references (the scripts
  import them from there); `validate-content.mjs` also skips non-`.json` files in `mascot/`.
- `validate-schemas.mjs` additionally reports a missing unit file as an error.
- `gemini-grading.ts` keeps `callGemini`'s `fetchImpl` injectable (used by tests).
- Minimal `App.tsx` renders "Vocab Burglary" inside a HashRouter catch-all route.
- Dependency versions in `package.json` are my best choice and were not resolved against the registry.

**Files created**
- Config: `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`, `index.html`,
  `eslint.config.js`, `.prettierrc`, `.prettierignore`, `.gitignore`, `README.md`
- CI: `.github/workflows/deploy.yml`, `.github/workflows/validate-pr.yml`
- Schemas: `schemas/*.schema.json` (13 files)
- Scripts: `scripts/build-catalog.mjs`, `scripts/validate-content.mjs`, `scripts/validate-schemas.mjs`,
  `scripts/lib/markup.js`, `scripts/lib/session-order.js`
- App: `src/main.tsx`, `src/index.css`, `src/vite-env.d.ts`, `src/app/App.tsx`
- Ported modules: `src/data/markup.ts`, `src/engine/session-order.ts`, `src/engine/mascot-paging.ts`,
  `src/engine/gemini-grading.ts`
- Tests: `src/data/markup.test.ts`, `src/engine/session-order.test.ts`, `src/engine/mascot-paging.test.ts`,
  `src/engine/gemini-grading.test.ts`
