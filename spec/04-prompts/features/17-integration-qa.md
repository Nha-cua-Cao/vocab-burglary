# Prompt 17 — Integration, polish & QA pass

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** all previous. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
Make the whole app coherent, robust and ready to ship.

## Requirements
1. **End-to-end walkthrough** on the sample course with a fresh profile:
   * Home tutorial → filter → open the course → course tutorial → Start → the first session is always `1st_Unit01`.
   * Go through every session type for units 01–02. Sessions of planned units 03–15 show "not ready" with Skip.
   * Use Skip to reach the end, check the completed state, review mode, random review, export, reset all and import.
2. Make sure every `data-tour` id listed in `01-entities.md` exists in the UI.
3. Error states: catalog/course/unit load failure (retry), Gemini failures (prompt 11), TTS or ASR unsupported, microphone denied, IndexedDB unavailable, a corrupted draft (discard it with a toast).
4. Performance:
   * Code-split each lesson page with `React.lazy`.
   * Content JSON is loaded per lesson.
   * The initial JS is under 200 KB gzipped.
   * Mascot PNGs are loaded lazily with `decoding="async"`. Preload the poses needed for the current tutorial.
5. Accessibility: keyboard-only completion of lessons 1, 2 and 4, screen-reader labels on all icon buttons, and `aria-live` for results.
6. Cross-browser smoke test: Edge (Windows 11), Chrome, Firefox (no ASR, so Skip is used) and Safari (voices vary). Document any gaps in `KNOWN_ISSUES.md`.
7. Visual QA against the Frutiger Aero black-glass style. There must be no page scrollbars at any viewport size from 360×640 up to 2560×1440.
8. Update the README with screenshots and a short guide for teachers who want to contribute, with a link to the Course Builder.

## Acceptance criteria
* Every unit test passes, `npm run build` succeeds, and the CI deploy is green.
* The manual checklist in the README is completed.
