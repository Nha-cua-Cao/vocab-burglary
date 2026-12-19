# Prompt 12 — Lesson 2 (2nd): practice — 4 exercise types × 5

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 05, 10, 11. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
The practice lesson, with 20 items drawn from the unit's exercise pool.

## Requirements
1. On attempt start, select the items with `selection.ts` (5 per type in `typeOrder`, distinct examples, least-seen first) and save the `exerciseIds` in the draft. A reload keeps the same set and the same answers.
2. Layout:
   * A single scrollable glass column (`data-tour="l2-exercise-list"`) with 4 sections in `typeOrder`: "Dịch sang tiếng Việt", "Điền từ vựng", "Điền ngữ pháp", "Dịch sang ngoại ngữ". The labels are i18n keys `lesson2.type.*`, with the learner and target language names interpolated from the course.
   * Each section shows `typeInstructions[type]` and 5 numbered cards: the prompt, the hint as a subtle chip (when present), and a textarea (translations) or a single-line input (fill-in items).
   * A small "section x/4" index on the left on desktop.
3. Header: the **Xem lại từ vựng** button and attempts info ("Lần làm 1/3"). A sticky footer with a progress counter "Đã trả lời 12/20" and **Nộp bài** (`data-tour="l2-submit"`). If any answers are empty, confirm with `lesson2.unanswered`.
4. Submit uses `useGrading` with `kind:'exercises'`:
   * **AI:** `buildExerciseGradingRequest({course, items, answers})`. Good when acceptable/20 ≥ 0.6. Show each item with the learner answer, the model answer, the AI `correctedAnswer` and feedback.
   * **Compare only:** auto-check the fill-vocab and fill-grammar items with `isAnswerCorrect(input, answer, acceptedAnswers)` and mark them ✓/✗ "Tự động chấm". Translation items show learner vs. model side by side without a verdict. The result score is `null`.
5. After the results, update `exerciseHistory` (`timesSeen`, `lastSeenAt`, `lastAcceptable` from AI, or from the auto-check for fill items) and `submitAttempt`. Then show the choice bar: **Làm lại (còn N lần)** starts a new attempt with a fresh selection and empty answers, and **Tiếp tục** calls `completeSession` and navigates to the next session. With no retries left, only **Tiếp tục** is shown, with `say('attempts.noneLeft')`.
6. On the first visit, `startTutorial('lesson2')`.

## Acceptance criteria
* Across three attempts on the sample unit (45 examples per type), no exercise item repeats.
* Inputs are never lost when the review popup opens or the page reloads.
