# Prompt 05 — Session order generation & progression engine

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 03, 04. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
Implement the learning path: generating the personal order, moving through sessions under strict rules, counting attempts, and review mode after the course is completed.

## Requirements
1. **Order generation in a Web Worker** (`src/engine/session-order.worker.ts`). It calls `generateSessionOrder(unitCount, {schedule: course.schedule, timeBudgetMs: config.learning.sessionOrderTimeBudgetMs})`. If the result is `null`, pick a random entry from `course.sessionOrderPresets` (validated with `validateSessionOrder`) and set `orderSource = 'preset'`. If there are no presets either, show a fatal error panel.
2. `progression.ts` exposes a store (Zustand) or service with:
   * `enroll(course)`: generates the order and creates the enrollment with `currentIndex: 0`.
   * `getCurrentSession(courseId)` returns `{index, key, lesson, unitNumber, unitId, unitStatus}`.
   * `startAttempt(courseId, sessionIndex, mode)` returns the attempt number. It uses `sessionRecords.attemptsUsed` to compute `attemptsLeft = max - used`.
   * `submitAttempt(...)` stores the attempt, increments `attemptsUsed`, and updates `lastResult`. Lessons 2–4 only.
   * `completeSession(courseId, sessionIndex)` marks the record `completed`, increments `currentIndex`, deletes drafts, and sets the enrollment to `completed` at the end.
   * `skipUnavailable(courseId, sessionIndex)` sets `skipped-unavailable` and advances.
   * Guards: any request to open a session other than `currentIndex` in progress mode is refused and redirects to the current session. Routes must not allow manual jumping either.
3. **Attempt semantics**, exactly as in `03-indexeddb.md`:
   * L1 has no attempts. It completes only through the explicit button.
   * L2 counts each submission as an attempt.
   * L3 and L4 count the whole lesson (phases 1 and 2) as one attempt, and a retry restarts at phase 1 with fresh drafts.
   * The choice screen offers **Làm lại (còn N lần)** and **Tiếp tục**. When `attemptsUsed === 3`, only **Tiếp tục** is shown, together with the mascot message `attempts.noneLeft`.
4. **Review mode** (the enrollment is `completed`):
   * `openReview(courseId, sessionIndex | 'random')` creates an ephemeral context with `mode: 'review'`. Attempts are unlimited, every attempt is stored with `mode:'review'`, and progression stores are not modified.
   * "Ôn ngẫu nhiên" picks a uniformly random index in `[0, total)` whose unit is ready.
5. **Lesson-2 selection** (`selection.ts`) follows the algorithm in `03-indexeddb.md`: distinct examples across types, least-seen first, random tie-breaks. It is a pure function that receives `(exerciseFile, history, rng)` and is unit tested.
6. **Learned units** for the vocabulary popup: `getLearnedUnitIds(courseId)` returns the units whose lesson-1 sessionRecord is `completed`, plus the unit of the current session. In review mode it returns every ready unit.
7. Routes:
   * `#/course/:courseId`: course page.
   * `#/course/:courseId/learn`: renders the current session.
   * `#/course/:courseId/review/:index`: review mode only.

   `learn` dispatches on the lesson number to `Lesson1Page`, `Lesson2Page`, `Lesson3Page` or `Lesson4Page`. For units that are not ready it shows a `UnitNotReady` panel with the mascot `unit.notReady` message and a **Bỏ qua bài này** button.

## Acceptance criteria
* Tests cover enrolling (worker mocked), completing all 60 sessions in order, the attempt limits, the refusal to open a non-current index, review-mode isolation and the selection algorithm (no duplicate `exampleId` within an attempt, unseen items preferred).
* The UI never freezes while the order is being generated. A "Đang tạo lộ trình học riêng cho bạn…" spinner is shown.
