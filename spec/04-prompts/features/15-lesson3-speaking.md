# Prompt 15 — Speech recognition & Lesson 3 phase 2: guided speaking

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 11, 13, 14. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
Phase 2 of lesson 3: the learner studies the annotated model, then speaks (monologue or dialogue) and gets feedback.

## Requirements
1. `src/speech/asr.ts` wraps `SpeechRecognition || webkitSpeechRecognition`:
   * `lang = course.targetLanguage.speechLocale`, `interimResults = true`, `continuous = true`.
   * `start()` cancels any TTS first and resolves the final transcript. `stop()` ends recording. Recording auto-stops after `config.speech.maxRecordingSeconds`.
   * Emits interim text. Maps errors: `not-allowed` → `speaking.micDenied`, `no-speech`, `audio-capture`, `network`.
   * `isSupported()`.
2. Layout: `SplitPane`.
   * **Left** (`data-tour="l3-annotations"`): the phase-1 script, all lines with speaker names, using `MarkupText mode="annotated"`. Clicking an underlined span calls `mascot.explain({title: annotation.label, text: annotation.explanation, pages: annotation.pages})`. A small legend reads "Nhấn vào phần gạch chân để xem giải thích".
   * **Right:** the speaking panel. Its header shows the format badge (for example "Hội thoại công sở"), the task `prompt` and collapsible `tips`.
3. **Monologue:**
   * One large glossy mic button (`data-tour="l3-mic"`) and a read-only transcript box. It is a `div`, not an input, and **cannot be edited by typing**.
   * Pressing the mic again re-records and **overwrites** the transcript. Interim text is shown in grey while recording.
   * **Nộp bài** is enabled once the transcript is non-empty.
4. **Dialogue:**
   * The partner is `speakers[partnerSpeakerId]` and the learner plays `userRole`.
   * Turns appear one at a time as a chat:
     1. Show partner turn i as a bubble (name and text) and speak it with TTS using the partner's voice. A small 🔊 icon replays it.
     2. Show mic i. The learner speaks and transcript i appears under the mic (read-only).
     3. With **Tự động tiếp tục** off, a **Tiếp tục** button reveals partner turn i+1 and speaks it. With it on, the next turn appears as soon as the final transcript arrives. The toggle (`data-tour="l3-auto-continue"`) defaults to the value in settings.
   * **Re-recording an earlier turn k:** pressing mic k immediately deletes every turn after k (partner turns k+1… and their transcripts), records k again, and then continues the flow from partner turn k+1. Show a subtle toast "Các lượt sau đã được xóa".
   * **Nộp bài** is enabled when every partner turn has a transcript.
5. **Skip:** a **Bỏ qua phần nói** button (`data-tour="l3-skip"`) is always visible and needs a confirmation (`speaking.skipConfirm`). Skipping finalises the attempt with `speakingSkipped: true`, calls `say('speaking.skipped')` and shows the Làm lại/Tiếp tục choice. If ASR is unsupported, show `say('speaking.unsupported')` and keep only Skip.
6. **Submit** goes through `useGrading` with `kind:'speaking'`:
   * **AI:** `buildRubricGradingRequest({course, kind:'speaking', task: ls.speaking, mode: ls.mode, grammar, submission})`, where `submission` is `{transcript}` or `{turns:[{partner, learner}]}`. This prompt is **built dynamically from the rubric in the data**. Good when passed rubric items / total ≥ 0.6.
   * **Compare only:** show the model answer, or for a dialogue each partner turn with the learner's answer and the `modelResponse`.
   * Show the results with `ResultSummary` and the mascot reaction.
7. Finishing phase 2 finalises the **whole-lesson attempt** (phase 1 and phase 2 data). The choice bar offers **Làm lại** (restart at phase 1 with fresh plays) and **Tiếp tục**.
8. Show `speaking.privacyNote` in small text under the mic. On the first visit, `startTutorial('lesson3Phase2')`.

## Acceptance criteria
* The transcript can never be edited by typing.
* Re-recording turn 1 after turn 3 removes turns 2–3 and replays partner turn 2 after the new answer.
* Skip completes the lesson. The AI prompt contains every `aiCheck` of the unit's rubric.
