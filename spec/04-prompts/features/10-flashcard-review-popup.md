# Prompt 10 — Vocabulary review popup (available everywhere)

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 09. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
A modal flashcard browser that learners can open from any lesson **without losing any lesson state**.

## Requirements
1. A `ReviewVocabularyButton` (`data-tour="review-button"`) in the lesson header opens `VocabularyReviewModal`. The lesson page stays mounted underneath. Do not navigate, do not reset any state, and keep TTS playing if it is already playing.
2. Units shown: `getLearnedUnitIds(courseId)`, which is the learned units plus the current unit (or all ready units in review mode). Show unit chips at the top ("Unit 01 · Daily Routines…"), with the current unit preselected and an "All" chip. Lazy-load `vocabulary.json` and `grammar.json` per unit and cache them.
3. Reuse the lesson-1 `Flashcard` component (flip, swipe, keyboard, TTS) and a collapsible grammar section for the current card's grammar point (collapsed by default on small screens).
4. Add a quick search box that filters by term or meaning, ignoring diacritics.
5. Closing (Esc, ✕ or a click on the backdrop) returns focus to the button. Nothing is written to progress.

## Acceptance criteria
* Opening and closing the modal during Lesson 2 keeps every typed answer. During Lesson 3 it keeps the dictation inputs, the plays counter and the speaking transcripts.
* Units whose lesson 1 has not been completed are not listed in progress mode.
