# Prompt 06 — Mascot system: tutorials, spotlight tours, carousel, reactions

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 02, 03, 04. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
A single mascot layer that drives every tutorial, explanation and reaction from `mascot/<locale>.json`.

## Requirements
1. `MascotProvider` and the `useMascot()` hook expose:
   * `startTutorial(id, {force?})`: runs `tutorials[id]` only if it has not been completed or skipped before and tutorials are not globally disabled. `force` replays it.
   * `say(messageKey, params?)`: picks a random variant from `messages[key]` and replaces the `{placeholders}`.
   * `explain({character:'fox', pose:'explaining', text, pages?, title?})`: used for annotation explanations.
   * Every call returns a Promise that resolves when the learner closes the bubble, so that flows can `await`.
2. **Rendering:**
   * A glass speech bubble with the character image `assets/mascot/<assetPrefix>-<pose>.png` next to it. Size: about 180px tall on desktop and about 110px on mobile.
   * Characters enter with a small pop/bounce, which is disabled under reduced motion.
   * If the image fails to load, show a glossy circle with 🦊 or 🐶.
   * Show the character name (`characters.fox.name`) as the bubble title.
3. **Spotlight tour:**
   * When a step has a `target`, find `[data-tour="<target>"]`, scroll it into view inside its own `ScrollArea`, and dim everything else with a cut-out highlight (`box-shadow: 0 0 0 9999px rgba(0,0,0,.6)` on a positioned ring that has a glowing aqua border).
   * Place the bubble according to `placement` and clamp it to the viewport.
   * Recompute the position on resize. If the target is missing, show the step centred.
4. **Carousel pagination:**
   * Pages come from `paginateMascotText(step, {locale, maxChars, minLastPage})`, which takes the parameters from `app-config.mascot`.
   * Show dots and prev/next arrows, support swipe, and support the ←/→ keys.
   * The main button reads "Tiếp" while there are more pages or steps and becomes "Đóng" or "Bắt đầu" at the end.
5. **Skip:**
   * Every tutorial shows a **Bỏ qua hướng dẫn** button, which records `tutorials[id] = skipped`. Esc does the same.
   * The last step offers an optional **Không hiện hướng dẫn nữa** checkbox, which sets `settings.tutorialsDisabled`.
   * Reactions (`say`) are not tutorials and are never disabled.
6. **Accessibility:** the bubble is `role="dialog"` with `aria-live` text. Focus moves to the bubble and returns to the previous element when it closes.
7. Only one mascot bubble is visible at a time. Queue calls in FIFO order, except that `explain()` replaces any currently open explanation.

## Acceptance criteria
* The home tutorial runs on the first visit and not on the second. A replay is possible from Settings.
* The long `course-1` step uses the author's 3 pages, and `l3a-2` (no pages) is auto-split into 3 pages.
* Tour highlights align with their targets at 1366×768 and 390×844.
