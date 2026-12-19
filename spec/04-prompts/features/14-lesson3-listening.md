# Prompt 14 — Lesson 3 (3rd) phase 1: dictation & listening comprehension

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 12, 13. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
Phase 1 of the listening-and-speaking lesson (model and guided practice).

## Requirements
1. Layout:
   * **Section 1** is the `AudioBar` at the very top, full width, as low as possible.
   * Below it the space is split: **Section 2** (left, dictation, `data-tour="l3-dictation"`) and **Section 3** (right, comprehension).
   * **Both always occupy their space.** The inactive section is covered by a `LockedOverlay`. While Section 2 is covered, **do not render the script text at all**. Show only the overlay.
2. **Phase A — Dictation** (Section 2 active, Section 3 covered):
   * Render `script[]` lines with speaker names (in a dialogue) using `MarkupText mode="dictation"`, so the 5 `[[b|…]]` spans become inputs.
   * **Anti-copy:** the container has `user-select:none` and blocks `copy`, `cut`, `contextmenu`, `dragstart` and `selectstart`. The inputs still accept typing but block `paste`.
   * The AudioBar is locked with `maxPlays = dictation.maxPlays` (2).
   * **Nộp bài:** grade with `isAnswerCorrect` (ignoring case and punctuation, accepting the alternatives). Show ✓/✗ and the correct answer next to each blank. Call `say(wrong < 2 ? 'result.good' : 'result.encourage', {score: correct, total: 5})`.
   * Then **unlock** the AudioBar (unlimited plays and seeking) and show **Tiếp tục**.
3. **Phase B — Comprehension** (Section 2 covered and its text unmounted, Section 3 active):
   * The AudioBar is locked again with a **fresh** `comprehension.maxPlays` (2).
   * MCQs (any count): question, then 4 shuffled options as glossy radio cards, with the shuffled order persisted in the draft.
   * **Nộp bài** is enabled when every question is answered. Show correct/incorrect for each question with the `explanation`, then the mascot good/encourage reaction (wrong < 2 → good).
   * Unlock the AudioBar and show **Tiếp tục** to go to phase 2 (prompt 15).
4. The draft stores the phase, `playsUsed` for each phase, answers and option order. A reload resumes the exact phase and the **remaining** plays.
5. On the first visit, `startTutorial('lesson3Phase1')`. Its step `l3a-2` includes the browser and voice notice and the Edge recommendation.
6. The **Xem lại từ vựng** button is available in every phase.

## Acceptance criteria
* Each phase allows exactly 2 plays before submission. Playback can be neither paused nor sought until submission, and both become free afterwards.
* Text selection in Section 2 is impossible. The script is not visible in the DOM while Section 2 is covered.
