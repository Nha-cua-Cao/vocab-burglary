# Prompt 09 — Lesson 1 (1st): flashcards + grammar split screen

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 05, 06, 08. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
The vocabulary-and-grammar lesson.

## Requirements
1. Layout: `SplitPane`. On the **left** is the flashcard deck (`data-tour="l1-flashcard"`). On the **right** is the grammar panel (`data-tour="l1-grammar"`) in its own `ScrollArea`. The header shows "Unit NN · Từ vựng & Ngữ pháp", the viewed counter (`data-tour="l1-progress"`) and the **Xem lại từ vựng** button.
2. **Deck:**
   * All vocabulary items of the unit, **shuffled every time the screen mounts**. Restore the `viewed` set from the draft, but reshuffle the order anyway.
   * **Front:** term, part of speech, IPA, a 🔊 button that speaks the term with TTS (target `speechLocale`), and the hint "Nhấn để lật thẻ".
   * **Back:** meaning (Lang B), the **flashcard-role example** rendered with `MarkupText mode="flashcard"` (w aqua, g lime), its translation, a 🔊 button that speaks the plain example, and `relatedForms` as small chips.
   * **Flip:** click or tap, Space or Enter. Use a 3D `rotateY` 180° animation on glossy black glass, or a crossfade under reduced motion.
   * A card counts as **viewed** the first time it is flipped to the back.
   * **Navigation** (`data-tour="l1-nav"`): swipe left/right with pointer events (60px threshold, the card follows the finger with a rubber-band effect), the ←/→ keys, and prev/next buttons. Do not wrap around. Show a dot/strip indicator. Changing card resets it to the front.
3. **Grammar panel:** it always shows the grammar point referenced by the **current card's flashcard example** (`grammarId`): title, `titleTranslation`, `pattern` in a mono glass chip, `summary`, `explanation` (MiniMarkdown), examples and common mistakes (❌ wrong / ✅ right / note). Animate the panel content when the grammar point changes. Include a small "Ngữ pháp trong câu ví dụ" label.
4. **Completion:**
   * When every card has been viewed, show the mascot `lesson1.allCardsViewed` once and a sticky glass action bar with two buttons:
     * **Xem lại** reshuffles and resets the index to 0. The viewed set is kept and the session is not completed.
     * **Chuyển sang chế độ luyện tập** (primary) completes the session (`completeSession`).
   * The first time any lesson 1 is completed in this course, `await say('session.firstLesson1Completed')` (the spaced-repetition explanation) and then navigate to `#/course/:id/learn`, which shows the next session in the order. This is **not** necessarily lesson 2 of the same unit.
5. Persist the draft `{cardOrder, index, viewed}` with a debounce.
6. On the first visit, `startTutorial('lesson1')`.
7. **Review mode:** identical, except that the completion button returns to the course page and nothing is recorded except a `mode:'review'` attempt marker.

## Acceptance criteria
* The order differs between two mounts (statistically). Viewed progress survives a reload.
* The grammar panel always matches the example on the current card.
* The buttons appear only when all cards have been viewed, and the session completes only through the primary button.
