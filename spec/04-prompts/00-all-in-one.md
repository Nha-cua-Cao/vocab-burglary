# Vocab Burglary — All-in-One Build Prompt

> Use this prompt with a strong coding AI that can create a full multi-file repository in one session. Attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> If your AI cannot complete everything at once, use `features/01…17` in order instead. They contain the same specification split into steps.

**Your task:** build the complete **Vocab Burglary** web application described below, from an empty repository to a deployable GitHub Pages site. Work through Parts 01 → 17 in order. After each part, make sure the project still builds and its tests pass before continuing. The final output must be a complete repository: every source file, configuration, CI workflow, tests and README. Do not use placeholders or TODOs, and do not leave a feature "for later".

---

# Shared context
You are a senior front-end engineer building **Vocab Burglary**, a free, login-less language-learning web app for self-learners at CEFR **B1 and above**. It runs entirely on **GitHub Pages** and in the learner's browser. Courses teach a **target language A** to speakers of a **learner language B**. The sample course teaches English to Vietnamese speakers, but **nothing may be hard-coded to English or Vietnamese**: always read the languages from `course.json`.

## Project files you are given
| Folder | Content |
|---|---|
| `01-db-design/` | Data design docs (`00-overview.md`, `01-entities.md`, `02-markup-syntax.md`, `03-indexeddb.md`, `04-session-order.md`) and JSON Schemas in `schemas/` |
| `02-sample-data/public/data/` | Complete sample master data. Copy it **verbatim** into `public/data/` of the app |
| `03-reference-code/` | **Tested** reference modules: `session-order.js`, `markup.js`, `mascot-paging.js`, `gemini-grading.js`, `validate-content.mjs`, `build-catalog.mjs`. Port them to TypeScript **without changing behaviour** |
| `05-assets/ASSETS.md` | Image asset names. Assets may be missing at first, so always render a graceful fallback |

## Fixed technical decisions
* **Vite + React (latest stable) + TypeScript (strict)**. Use **HashRouter** (GitHub Pages has no SPA rewrites) and `base: './'` in Vite.
* State: **Zustand**. Storage: **IndexedDB via `idb`**. Tests: **Vitest** for pure logic. No UI component library; use CSS Modules with CSS custom properties.
* No backend and no analytics. The only network calls are static JSON from the same origin and the **Gemini REST API** with the learner's own key.
* Master data is fetched from `${import.meta.env.BASE_URL}data/...`. Content files are loaded lazily, per lesson.
* Deployment uses **GitHub Actions** and the official Pages workflow, which is free for public repositories. CI runs validation, builds the catalog, builds the app and deploys it.
* Web Speech API: `speechSynthesis` for all listening audio (there are **no audio files**), and `SpeechRecognition`/`webkitSpeechRecognition` for speaking.

## Global UX rules
1. **Visual style:** modern **Frutiger Aero** in the spirit of Windows Vista/7 Aero glass, with a **glossy, translucent, luxurious black** as the dominant colour. Use deep black glass panels, glossy top highlights, soft aqua/teal/green glows and an aurora/bokeh background. Avoid flat design.
2. **No page scroll.** `html, body, #root` are `height:100%; overflow:hidden`. The app is a fixed viewport grid, and **only individual sections scroll**, each with its own **thin (6px), elegant, translucent scrollbar** (WebKit pseudo-elements and Firefox `scrollbar-width: thin`). Every grid/flex child that scrolls needs `min-height:0`.
3. **i18n everywhere.** All UI strings come from `public/data/locales/<locale>.json` through `t(key, params)`. Only `vi` exists now, but adding a locale must require no code change.
4. **Mascots.** Kit the fox (guide/explainer) and Mochi the dog (cheerleader) deliver tutorials, explanations and reactions. Tutorials are **always skippable**. Long text is paginated into a **carousel**: author-defined `pages[]` win, otherwise auto-split with `mascot-paging.js`.
5. **MCQ shuffling.** Data stores `answer` and 3 `distractors` separately. Always build 4 options and **shuffle** them with Fisher–Yates, then persist the shuffled order in the draft so a reload keeps it.
6. **Strict progression.** Each learner gets a personal order of `units × 4` sessions (RandomWalk, see `04-session-order.md`) stored in IndexedDB. The learner can **never** jump forward or backward. After the course is completed, any session can be reviewed, either picked manually or at random.
7. **Attempts.** Lessons 2–4 allow **3 attempts** (1 attempt plus 2 retries). After each submission the learner chooses **Làm lại** (retry) or **Tiếp tục** (continue). After the 3rd submission only **Tiếp tục** is offered.
8. **Result thresholds.** Objective parts (dictation, MCQ) count as good when fewer than 2 answers are wrong. AI grading counts as good when at least 60 % of rubric items pass, or at least 60 % of items are acceptable when there is no rubric. A good result triggers a mascot `result.good` message, otherwise `result.encourage`. A "compare with model answer only" result triggers `result.compareOnly`.
9. **Vocabulary review popup.** It is available on every lesson screen, opens without losing any state, and shows the flashcards of **all units whose lesson 1 is completed**, plus the current unit.
10. **Gemini key.** It is asked for once, in the grading dialog, and stored in IndexedDB `secrets`. There is no UI for viewing or deleting it. If a request fails, show the error and reopen the dialog with the key prefilled so the learner can correct it. Try the models in `app-config.json → gemini.models` in order, falling back to the next one on HTTP 404.
11. **Browser support.** Recommend **Microsoft Edge on Windows 11** for the widest choice of voices. Degrade gracefully when TTS or speech recognition is missing.

## Design tokens (use these exact names)
```css
:root{
  --bg-0:#030507; --bg-1:#0a0f14;
  --glass-fill: linear-gradient(180deg, rgba(255,255,255,.10) 0%, rgba(255,255,255,.035) 46%, rgba(0,0,0,.38) 100%);
  --glass-border: rgba(255,255,255,.14);
  --glass-highlight: inset 0 1px 0 rgba(255,255,255,.28);
  --glass-shadow: 0 12px 40px rgba(0,0,0,.65);
  --blur: 20px;
  --aqua:#5fe3ff; --aqua-deep:#0a84c6; --lime:#9dff7a; --gold:#ffd36b; --danger:#ff6b7d; --success:#5dffb0;
  --text-1:#f2f7fa; --text-2:rgba(230,240,255,.72); --text-3:rgba(230,240,255,.48);
  --radius-s:10px; --radius-m:16px; --radius-l:24px;
  --font: "Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif;
  --ease: cubic-bezier(.2,.8,.2,1);
}
```
* **Glass panel:** `background: var(--glass-fill); backdrop-filter: blur(var(--blur)) saturate(160%); border:1px solid var(--glass-border); box-shadow: var(--glass-highlight), var(--glass-shadow); border-radius: var(--radius-m);` plus a `::before` gloss layer over the top 45 % (white gradient at 18 % → 0).
* **Aero pill buttons:** primary uses an aqua gradient (`--aqua` → `--aqua-deep`) with a top gloss, white text and an outer glow on hover. Secondary is black glass. Danger uses a red-tinted glass. Every button has a pressed state, a visible focus ring (`0 0 0 2px var(--aqua)`) and a disabled state at 45 % opacity.
* **Markup highlight colours:** vocabulary word is aqua with a soft glow, grammar span is lime, and annotations use a dotted gold underline with a pointer cursor and hover glow.
* **Background:** `bg-aurora-dark.webp` (asset) over `--bg-0`. Fallback: three blurred radial gradients (aqua, teal-green, deep blue) on black.
* Respect `prefers-reduced-motion`. Keep transitions at 180–320 ms with `--ease`.
* **Responsive:** at ≥ 1024px, split screens are side by side. Below 1024px, the two panes become a segmented tab switcher. There is still no page scroll.

## Code conventions
* `src/` layout: `app/` (router, shell, providers), `design/` (tokens, glass components), `i18n/`, `data/` (types, loaders, markup), `storage/` (IndexedDB repos), `engine/` (session order, progression, selection, grading), `speech/` (TTS, ASR), `mascot/`, `features/home|course|lesson1|lesson2|lesson3|lesson4|review|settings/`.
* Generate TypeScript types that mirror the JSON Schemas. Data access goes through repositories only; components never touch IndexedDB directly.
* Mark every element referenced by mascot tutorials with `data-tour="<id>"`, using the ids listed in `01-entities.md`.
* Avoid `any`, handle every error path, and comment only where the intent is not obvious.

---

# Product flow summary
1. **Home:** load `catalog.json` → search, filter and pick a course. A mascot tutorial runs on the first visit.
2. **Course:** on the first open, generate the learner's personal 60-session order (RandomWalk, Web Worker) and store it permanently. The learner can only open the current session. After completion, any session can be reviewed or a random one picked.
3. **Lesson 1 (1st):** flashcards on the left, the grammar of the current example on the right. Cards are shuffled on every visit. Once all cards have been viewed, the learner chooses **Xem lại** or **Chuyển sang chế độ luyện tập**, which completes the session and moves to the next session in the order. The first time, the mascot explains spaced repetition.
4. **Lesson 2 (2nd):** 4 types × 5 items chosen from the pool without repeats. Grading uses Gemini (the key is asked for once) or comparison with the model answers. 3 attempts.
5. **Lesson 3 (3rd):** TTS listening in a locked player (2 plays per phase, no pause or seek): dictation of 5 blanks, then MCQ comprehension. Then guided speaking with an annotated script, monologue or turn-by-turn dialogue, ASR with no typing, a skip option and rubric-based AI feedback. 3 attempts of the whole lesson.
6. **Lesson 4 (4th):** reading MCQ, then guided writing with an annotated passage and rubric-based AI feedback. 3 attempts of the whole lesson.
7. The vocabulary review popup is available on every lesson screen without losing state. Mascots celebrate good results and encourage the learner otherwise.

---

## Part 01 — Project scaffold, CI validation & GitHub Pages deploy

### Goal
Create the repository skeleton so that `git push` to `main` validates the content, builds the app and deploys it to GitHub Pages at no cost.

### Requirements
1. Scaffold **Vite + React + TypeScript (strict)**. Configure `vite.config.ts` with `base: './'`, the React plugin and `build.outDir: 'dist'`.
2. Add these dependencies: `react-router-dom` (use **HashRouter**), `zustand` and `idb`. Add these dev dependencies: `vitest`, `ajv`, `ajv-formats`, `@types/*`, `eslint` and `prettier`.
3. Copy `02-sample-data/public/data/**` verbatim to `public/data/`. Copy `01-db-design/schemas/*.json` to `schemas/`.
4. Port `03-reference-code/*.js` to TypeScript under `src/engine/` and `src/data/`, keeping behaviour identical:
   * `session-order.ts`, `markup.ts`, `mascot-paging.ts`, `gemini-grading.ts`.
   * Keep `scripts/validate-content.mjs` and `scripts/build-catalog.mjs` as Node ESM scripts. They may import the JS reference copies placed in `scripts/lib/`.
5. Add `scripts/validate-schemas.mjs`. It uses Ajv 2020-12 with `ajv-formats`, loads all `schemas/*.json` so that `$ref`s resolve by `$id`, and validates the files as follows:
   * `app-config.json` → app-config
   * `catalog.json` → catalog
   * `locales/*.json` → locale
   * `mascot/*.json` → mascot
   * `courses/*/course.json` → course
   * `courses/*/units/*/unit.json` → unit
   * `courses/*/units/*/vocabulary.json` → vocabulary
   * `courses/*/units/*/grammar.json` → grammar
   * `courses/*/units/*/exercises.json` → exercises
   * `courses/*/units/*/listening-speaking.json` → listening-speaking
   * `courses/*/units/*/reading-writing.json` → reading-writing

   Print each error as `file → instancePath: message` and exit with code 1 on any error.
6. Add these npm scripts:
   ```json
   "dev": "vite",
   "catalog": "node scripts/build-catalog.mjs public/data",
   "validate": "node scripts/validate-schemas.mjs && node scripts/validate-content.mjs public/data",
   "test": "vitest run",
   "build": "npm run catalog && npm run validate && tsc -b && vite build",
   "preview": "vite preview"
   ```
7. Add `.github/workflows/deploy.yml`:
   * Trigger on push to `main` and on `workflow_dispatch`. Set permissions `contents: read`, `pages: write`, `id-token: write`, and use a concurrency group `pages`.
   * **build** job on `ubuntu-latest` (standard runner, free for public repositories): checkout, `actions/setup-node` with an LTS version and npm cache, `npm ci`, `npm test`, `npm run build`, `actions/configure-pages`, then `actions/upload-pages-artifact` with `path: dist`.
   * **deploy** job: `actions/deploy-pages`.
8. Add `.github/workflows/validate-pr.yml`. On `pull_request` it runs `npm ci && npm run validate && npm test` only, so content PRs from teachers are checked before merge.
9. Add a `README.md` in English with a Vietnamese summary. It must cover:
   * Enabling Pages ("Settings → Pages → Source: GitHub Actions").
   * Running the app locally.
   * Adding a course: drop the folder exported by the Course Builder into `public/data/courses/` and open a PR. Do not edit `catalog.json`.
   * A **no-CI fallback**: `npm run build` locally, then push `dist/` to a `gh-pages` branch with the `gh-pages` npm package via `npm run deploy:manual`. Vite output is only a handful of files, so a manual upload is also feasible.
10. Add a minimal `App.tsx` that renders "Vocab Burglary" so the pipeline can be verified end to end.

### Acceptance criteria
* `npm run build` succeeds on the sample data. `npm run validate` fails if a dictation blank is removed from the sample data, which proves the checks work.
* The deployed site loads at `https://<user>.github.io/<repo>/` and a deep link such as `#/course/en-vi-b1-work-life` does not 404.
* Unit tests cover the ported modules (`session-order`, `markup`, `mascot-paging`, `gemini-grading` evaluate functions) and match the reference behaviour. In particular, the user example order validates as `true` and 50 seeds with 15 units all succeed.

## Part 02 — Frutiger Aero design system & fixed-viewport app shell

### Goal
Build the visual foundation: tokens, glass components, the fixed-viewport shell and local scrollbars.

### Requirements
1. `src/design/tokens.css` must contain exactly the tokens from the shared context, plus the global reset: `html, body, #root {height:100%; overflow:hidden; margin:0; background:var(--bg-0); color:var(--text-1); font-family:var(--font)}`.
2. Background layer: a fixed full-viewport `div` that uses `assets/backgrounds/bg-aurora-dark.webp` when it exists (probe it with an `Image()` load) and otherwise falls back to the radial-gradient aurora. Add a very slow (60 s) drift animation that is disabled under reduced motion.
3. `ScrollArea` component: `overflow:auto; min-height:0; overscroll-behavior:contain;` with thin scrollbars:
   ```css
   .scroll{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.25) transparent}
   .scroll::-webkit-scrollbar{width:6px;height:6px}
   .scroll::-webkit-scrollbar-thumb{background:rgba(255,255,255,.22);border-radius:6px;border:1px solid rgba(255,255,255,.08)}
   .scroll::-webkit-scrollbar-thumb:hover{background:rgba(95,227,255,.55)}
   .scroll::-webkit-scrollbar-track{background:transparent}
   ```
4. Glass components in `src/design/`:
   * `GlassPanel` (with a gloss `::before`)
   * `Button` (variants `primary | secondary | danger | ghost`, sizes `s | m | l`, `icon` slot, `loading` state)
   * `IconButton`
   * `Modal` (focus trap, Esc closes unless `dismissible={false}`, backdrop blur, scale/fade animation; it renders in a portal and **must not unmount the page behind it**)
   * `Toggle`
   * `SegmentedTabs`
   * `Badge`
   * `ProgressBar` (glossy aqua fill)
   * `Tooltip`
   * `Spinner` (a glossy ring)
   * `Toast` region (`aria-live="polite"`)
   * `LockedOverlay` (frosted cover that keeps its layout space, with a lock icon and a message)
5. `AppShell`: a CSS grid with a 56px header (logo, course breadcrumb, a vocabulary-review slot, a settings gear) and a `main` area of `1fr`. Every page inside `main` decides its own panes. `SplitPane` puts its children side by side at ≥ 1024px and switches to `SegmentedTabs` below that width.
6. Icons: inline SVG components (play, lock, mic, mic-active, check, cross, gear, book, shuffle, arrow-left/right, volume, skip, refresh). Do not load an external icon font.
7. A `/#/__design` route (development only) that showcases every component on the background, to support visual review.

### Acceptance criteria
* Resizing the window never produces a page scrollbar. Only `ScrollArea`s scroll, and their scrollbars are 6px and translucent in Chrome, Edge and Firefox.
* Text contrast on glass is at least WCAG AA for body text. Focus rings are visible on every interactive element.
* Lighthouse accessibility score is 95 or higher on the design page.

## Part 03 — i18n, app config & master-data loading layer

### Goal
Typed and cached access to every master-data file, translated UI strings and a renderer for the inline markup.

### Requirements
1. `src/data/types.ts` mirrors every JSON Schema in `schemas/` (AppConfig, Catalog, Course, Unit, VocabularyFile, GrammarFile, ExerciseFile, ListeningSpeaking, ReadingWriting, MascotScripts, MCQ, Annotation, RubricItem, …).
2. `src/data/loader.ts`:
   * `fetchJson<T>(path)` prefixes `import.meta.env.BASE_URL + 'data/'`, keeps an in-memory cache keyed by path, de-duplicates in-flight requests, and throws a typed `DataLoadError` that carries the path and status.
   * Typed helpers: `loadAppConfig()`, `loadCatalog()`, `loadCourse(courseId)`, `loadUnit(courseId, unitId)` (returns `unit.json`), and `loadUnitPart(courseId, unitId, part: 'vocabulary'|'grammar'|'exercises'|'listeningSpeaking'|'readingWriting')`, which resolves file names through `unit.files`.
   * `loadMascot(locale)` and `loadLocale(locale)`.
   * In development only, validate each loaded file with Ajv against `schemas/` and log a console warning on failure.
3. `src/i18n/`:
   * An `I18nProvider` that loads `defaultLocale` and the saved locale. The fallback chain is locale → defaultLocale → the key itself.
   * `useT()` returns `t(key, params?)`, which replaces `{name}` placeholders.
   * `<T k="..." />` helper component. Set `document.documentElement.lang` from the locale.
4. `src/data/markup-render.tsx` provides `<MarkupText text mode onAnnotationClick? blanks? />`:
   * `mode="flashcard"`: `w` aqua highlight, `g` lime highlight, other types plain.
   * `mode="plain"`: render everything as plain text.
   * `mode="dictation"`: each `b` becomes a controlled `<input>`, sized to roughly the answer length (minimum 6ch) and labelled "Blank N", with `autocomplete/autocorrect/spellcheck` off. `a` renders as plain text. In result state each input shows correct/incorrect styling and the correct answer beside it.
   * `mode="annotated"`: `a` becomes a `<button class="annotation">` with a dotted gold underline that calls `onAnnotationClick(id)`. `b` renders plain.
   * Render text spans as React text nodes so that markup content is never injected as HTML.
5. `MiniMarkdown` renders the `richText` fields: `**bold**`, `*italic*`, `- ` lists and line breaks only, using a safe custom parser with no HTML injection.
6. A `useAsync`-style hook, or a data-fetching pattern with loading and error states. Every data-driven screen shows a glass `Spinner` while loading and a retry panel on error.

### Acceptance criteria
* Unit tests for the markup renderer cover all 4 modes using sample sentences, and `t()` placeholder replacement is tested.
* Loading the sample course and both units produces zero schema warnings.

## Part 04 — IndexedDB storage, repositories, export / import / reset

### Goal
Implement learner-data persistence exactly as specified in `01-db-design/03-indexeddb.md`.

### Requirements
1. `src/storage/db.ts` opens `vocab-burglary` at v1 with the stores `settings`, `secrets`, `tutorials`, `enrollments`, `sessionRecords`, `attempts`, `drafts` and `exerciseHistory`, along with the key paths and indexes from the doc. Provide an `upgrade` path skeleton for future versions.
2. Repository modules: `settingsRepo`, `secretsRepo` (`getGeminiKey`/`setGeminiKey` only), `tutorialRepo`, `enrollmentRepo`, `sessionRecordRepo`, `attemptRepo`, `draftRepo` (`get`, `put` debounced at 400 ms, `delete`) and `exerciseHistoryRepo`. Every repository is typed and returns plain objects.
3. **Fallback:** if IndexedDB is unavailable (some private modes), switch to an in-memory implementation with the same interface and show a persistent warning toast saying that progress will not be saved.
4. **Export:** `exportBackup()` builds an object that conforms to `schemas/progress-export.schema.json` (every store except `secrets` and `drafts`) and downloads it as `vocab-burglary-backup-YYYYMMDD.json` through a Blob URL.
5. **Import:** `importBackup(file)`:
   * Parse the file, validate it with Ajv, and validate each `enrollment.sessionOrder` with `validateSessionOrder()` against the matching course from the catalog.
   * Return a preview `{courses: [{courseId, title, currentIndex, total}]}` for the confirmation dialog.
   * On confirm, delete the existing records of those courses and write the imported ones in one transaction per store. Merge `settings` and `tutorials`.
6. **Reset:** `resetCourse(courseId)` removes the enrollment, sessionRecords, attempts, drafts and exerciseHistory of that course. `resetAll({keepApiKey=true})` clears all stores, preserving `secrets` when `keepApiKey` is true.
7. Request `navigator.storage.persist()` once, after the first enrollment, to reduce the risk of the browser evicting the data.

### Acceptance criteria
* Vitest tests using `fake-indexeddb` cover a full round trip: create the data, export, reset all, import, and confirm the data is identical, with the API key **absent** from the export file.
* Importing a file with a tampered `sessionOrder` is rejected with a clear error.

## Part 05 — Session order generation & progression engine

### Goal
Implement the learning path: generating the personal order, moving through sessions under strict rules, counting attempts, and review mode after the course is completed.

### Requirements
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

### Acceptance criteria
* Tests cover enrolling (worker mocked), completing all 60 sessions in order, the attempt limits, the refusal to open a non-current index, review-mode isolation and the selection algorithm (no duplicate `exampleId` within an attempt, unseen items preferred).
* The UI never freezes while the order is being generated. A "Đang tạo lộ trình học riêng cho bạn…" spinner is shown.

## Part 06 — Mascot system: tutorials, spotlight tours, carousel, reactions

### Goal
A single mascot layer that drives every tutorial, explanation and reaction from `mascot/<locale>.json`.

### Requirements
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

### Acceptance criteria
* The home tutorial runs on the first visit and not on the second. A replay is possible from Settings.
* The long `course-1` step uses the author's 3 pages, and `l3a-2` (no pages) is auto-split into 3 pages.
* Tour highlights align with their targets at 1366×768 and 390×844.

## Part 07 — Home page: course catalog, search & filters

### Goal
The landing page (`#/`) lists courses from `catalog.json` and lets the learner find and open one.

### Requirements
1. Layout:
   * A hero strip with the logo `assets/brand/logo-wordmark.png` (fallback: text), `app.tagline`, and both mascots (`*-waving` poses).
   * Below it, a toolbar with a search input (`data-tour="home-search"`) and a filters group (`data-tour="home-filters"`).
   * Below the toolbar, a scrollable responsive grid of course cards.
2. **Filters:**
   * Target language, learner language, level (`level.from`) and tags (multi-select chips).
   * Options are derived from the catalog data, never hard-coded, and show language names from the data.
   * A "Xóa bộ lọc" button. Persist the filter state in `sessionStorage`.
3. **Search:** case- and diacritic-insensitive matching (NFD with combining marks removed) over title, subtitle, description and tags, with a 150 ms debounce.
4. **Course card** (glass): the cover image (fallback: a gradient with the language codes, for example "EN → VI"), title, subtitle, level badge `B1 → B2`, a "{n} unit" count, tags and status badges:
   * `preview` → "Bản thử nghiệm"
   * In-progress enrollment → "Đang học" with a progress bar `currentIndex/total`
   * Completed → "Đã hoàn thành"

   Mark the first card with `data-tour="home-course-card"`. Clicking a card navigates to `#/course/:id`.
5. An empty state with the mascot thinking and `home.empty`.
6. On the first visit, call `startTutorial('home')` after the catalog has rendered.

### Acceptance criteria
* Filtering by any combination works, and searching "cong so" matches "công sở".
* The grid scrolls inside its own area and the page itself never scrolls.

## Part 08 — Course page, progress map, review mode entry & settings dialog

### Goal
The course page (`#/course/:courseId`) shows the course information, the learner's personal path and the entry point to learning or reviewing. The Settings dialog is reachable from every page.

### Requirements
1. **Not enrolled:**
   * Show the course description, authors, licence, a list of units with their status (ready/planned) and the session length.
   * A big **Bắt đầu học** button calls `enroll()` (worker spinner) and then navigates to `#/course/:id/learn`.
2. **Enrolled:**
   * **Progress map** (`data-tour="course-progress-map"`): a horizontally scrollable timeline of `total` chips in the learner's order. Each chip shows the lesson icon and "U01". States are done (glossy green check), current (pulsing aqua glow, `data-tour="course-current-session"`), locked (dim with a lock icon) and skipped-unavailable (dashed outline). Include a legend.
   * Also show a compact 4×N matrix (rows are lessons 1–4, columns are units) to visualise coverage.
   * A **Học tiếp** CTA showing the current session ("Bài 8/60 · Luyện tập · Unit 03").
   * Clicking non-current chips does nothing in progress mode. Use a tooltip such as "Chưa mở" or "Đã học".
3. **Completed:**
   * Run the mascot `course.completed` reaction once, followed by the `reviewMode` tutorial.
   * Every chip becomes clickable and opens `#/course/:id/review/:index`.
   * A **Ôn ngẫu nhiên** button (`data-tour="course-random-review"`).
4. A course menu (`data-tour="course-menu"`) with "Sao lưu tiến độ", "Khôi phục tiến độ" and "Đặt lại tiến độ khóa học này" (the last one in a danger confirmation modal).
5. The **Settings dialog** (gear in the header) contains:
   * UI language select (from `supportedLocales`)
   * Gemini model select (from `config.gemini.models`, saved in settings)
   * A "Tự động tiếp tục" default for speaking
   * Replay tutorials (clears the `tutorials` store)
   * A disable-tutorials toggle
   * Export, Import (file input with a preview confirmation) and "Xóa toàn bộ dữ liệu học" with a "Giữ lại Gemini API Key" checkbox checked by default
   * A browser hint `browser.recommendEdge`

   There is no API-key viewer or editor.
6. On the first visit, run `startTutorial('course')`.

### Acceptance criteria
* The progress map reflects the sample stored order. Trying to visit `#/course/x/review/5` before completion redirects to the course page.
* Reset course followed by Start again produces a different order (a new seed).

## Part 09 — Lesson 1 (1st): flashcards + grammar split screen

### Goal
The vocabulary-and-grammar lesson.

### Requirements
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

### Acceptance criteria
* The order differs between two mounts (statistically). Viewed progress survives a reload.
* The grammar panel always matches the example on the current card.
* The buttons appear only when all cards have been viewed, and the session completes only through the primary button.

## Part 10 — Vocabulary review popup (available everywhere)

### Goal
A modal flashcard browser that learners can open from any lesson **without losing any lesson state**.

### Requirements
1. A `ReviewVocabularyButton` (`data-tour="review-button"`) in the lesson header opens `VocabularyReviewModal`. The lesson page stays mounted underneath. Do not navigate, do not reset any state, and keep TTS playing if it is already playing.
2. Units shown: `getLearnedUnitIds(courseId)`, which is the learned units plus the current unit (or all ready units in review mode). Show unit chips at the top ("Unit 01 · Daily Routines…"), with the current unit preselected and an "All" chip. Lazy-load `vocabulary.json` and `grammar.json` per unit and cache them.
3. Reuse the lesson-1 `Flashcard` component (flip, swipe, keyboard, TTS) and a collapsible grammar section for the current card's grammar point (collapsed by default on small screens).
4. Add a quick search box that filters by term or meaning, ignoring diacritics.
5. Closing (Esc, ✕ or a click on the backdrop) returns focus to the button. Nothing is written to progress.

### Acceptance criteria
* Opening and closing the modal during Lesson 2 keeps every typed answer. During Lesson 3 it keeps the dictation inputs, the plays counter and the speaking transcripts.
* Units whose lesson 1 has not been completed are not listed in progress mode.

## Part 11 — Grading dialog & Gemini client (shared by lessons 2, 3, 4)

### Goal
One reusable submit flow: grade with AI (Gemini) or only compare with the model answer.

### Requirements
1. Port `03-reference-code/gemini-grading.js` to `src/engine/gemini.ts`, keeping its behaviour: `buildExerciseGradingRequest`, `buildRubricGradingRequest`, `evaluateExerciseResult`, `evaluateRubricResult` and `callGemini` (model fallback on 404, timeout, typed `GeminiError.kind`). The model list is the saved settings model first, followed by the remaining entries of `config.gemini.models`.
2. The `useGrading()` hook exposes `submit({kind:'exercises'|'speaking'|'writing', buildRequest, evaluate, onModelOnly})`:
   * **If no key is saved:** open `GradingDialog`, which contains:
     1. A link to `config.gemini.apiKeyGuideUrl` ("Hướng dẫn tạo Gemini API Key (miễn phí)"), opened with `target=_blank rel=noopener`, plus a secondary link to `apiKeyCreateUrl`.
     2. A password-type input for the key, with a show/hide eye and the note `grading.apiKeyNote`, which explains that the key only needs to be entered once and is stored locally in IndexedDB.
     3. **Kiểm tra kết quả với AI** (primary, disabled while the input is empty). It **saves the key**, closes the dialog, shows a full-screen glass "AI đang chấm bài…" overlay, calls Gemini and then shows the results **together with the model answers from the data**. Afterwards it calls `say('result.good' | 'result.encourage', {score,total})` according to the 60 % rule.
     4. **Chỉ đối chiếu với đáp án mẫu** (secondary). It shows the model answers without AI and calls `say('result.compareOnly')`.
   * **If a key is saved:** call Gemini directly, without showing the dialog.
   * **On error:** `say('ai.error', {error: friendlyMessage(kind)})`, then reopen the dialog with the key prefilled and editable and both options available. Friendly messages: `auth` → "API key không hợp lệ", `quota` → "Đã vượt giới hạn miễn phí, hãy thử lại sau", `network` → "Không có kết nối mạng hoặc quá thời gian chờ", `model` → "Mô hình không khả dụng", `parse` → "AI trả về dữ liệu không hợp lệ". Nothing is recorded until grading succeeds or the learner chooses compare-only.
3. Store `grading.method`, the model used and the raw AI JSON in the attempt.
4. Security: send the key only in the `x-goog-api-key` header, never put it in URLs or logs, and never include it in exports.
5. A `ResultSummary` component: a score ring (or "Đối chiếu" when there is no score), the overall AI feedback, per-item cards (learner answer, model answer, AI correction and feedback, a ✓/✗ badge) and, for rubric results, a checklist of `criterion` with pass/fail, evidence and feedback, followed by the AI's `tips` and `improvedVersion` in a collapsible section.

### Acceptance criteria
* A mocked fetch returning 404 for the first model and 200 for the second succeeds and records the second model.
* A 400 error ("API key not valid") reopens the dialog with the error shown and the key prefilled.
* The key never appears in the exported backup or in console output.

## Part 12 — Lesson 2 (2nd): practice — 4 exercise types × 5

### Goal
The practice lesson, with 20 items drawn from the unit's exercise pool.

### Requirements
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

### Acceptance criteria
* Across three attempts on the sample unit (45 examples per type), no exercise item repeats.
* Inputs are never lost when the review popup opens or the page reloads.

## Part 13 — TTS engine & lockable audio player

### Goal
A reusable "audio" player built on `speechSynthesis`. There are no audio files. It supports a **locked** mode (no pause, no seek, limited plays) and an **unlocked** mode (free replay and seeking).

### Requirements
1. `src/speech/voices.ts`:
   * `loadVoices()` waits for `voiceschanged`, with a 2 s timeout.
   * `pickVoices(speechLocale, speakers[])`:
     * Filter voices by exact locale first, then by language prefix.
     * Rank by quality: names containing "Natural", "Online" or "Neural" first, then `localService === false`, then others.
     * For each speaker, honour `voiceHint.gender` using a name heuristic, with a table of common voice names. Female: Aria, Jenny, Ava, Emma, Michelle, Sonia, Libby, Natasha, Clara, Zira, Samantha, Karen, Moira, Tessa, "Google UK English Female", "Google US English". Male: Guy, Andrew, Brian, Christopher, Eric, Roger, Steffan, Ryan, Thomas, William, David, Mark, Daniel, Alex, Fred, "Google UK English Male".
     * **Dialogue:** choose **two different voices**. If only one voice exists, use it for both speakers with pitch 0.85 vs. 1.2 and return `singleVoice: true`.
     * If no voice exists, return `unsupported: true`.
2. `src/speech/tts-player.ts` provides a `TtsTrack` built from `script[]` (plain text via `toPlainText`):
   * Split each line into sentence utterances of at most 200 characters. This avoids Chrome's cut-off of long utterances.
   * Compute `totalChars` and the char offset of each utterance. Progress = (chars of finished utterances + the boundary offset within the current one, or a time-based estimate when `onboundary` is unsupported) / `totalChars`.
   * Methods: `play(fromUtterance=0)`, `stop()`, `seekToRatio(r)` (cancel, then restart at the utterance that contains `r`), `onProgress`, `onEnd`, `onError`.
   * Apply each speaker's voice, rate and pitch. Insert a 350 ms pause between dialogue turns.
   * Always call `speechSynthesis.cancel()` on stop and on unmount or route change.
3. The `AudioBar` component (the thin top section of lesson 3, full width, about 52px high):
   * Contains the play button (`data-tour="l3-play"`), a seek bar (`data-tour="l3-seeker"`), elapsed/total estimated time, and a plays-left badge.
   * When `singleVoice` is true, also show a ⓘ icon with the `listening.singleVoiceWarning` tooltip.
   * **Locked mode** (`maxPlays`, `playsUsed`, `onPlayConsumed`):
     * Pressing Play **consumes a play immediately**, and the count is persisted by the caller in the draft.
     * The button is disabled while playing and there is **no pause button**.
     * The seek bar is display-only: `pointer-events:none`, `aria-disabled`, and keyboard input is ignored.
     * Once the plays are exhausted the button turns into a lock icon with the label "Đã hết lượt nghe".
   * **Unlocked mode:** play/stop toggle, clicking or dragging the seek bar calls `seekToRatio`, and plays are unlimited.
   * Glossy aqua progress fill and keyboard accessibility in unlocked mode.
4. **Unsupported:** if `unsupported`, call `say('tts.unsupported')` and let the parent show a fallback (the transcript to read) so that the lesson remains completable. Record `noAudio: true` in the attempt.

### Acceptance criteria
* In Edge on Windows 11, the sample dialogue uses two distinct voices (female A, male B).
* Locked mode cannot be paused or sought, even via the keyboard or devtools-free interactions, and a reload during playback does not restore a consumed play.

## Part 14 — Lesson 3 (3rd) phase 1: dictation & listening comprehension

### Goal
Phase 1 of the listening-and-speaking lesson (model and guided practice).

### Requirements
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

### Acceptance criteria
* Each phase allows exactly 2 plays before submission. Playback can be neither paused nor sought until submission, and both become free afterwards.
* Text selection in Section 2 is impossible. The script is not visible in the DOM while Section 2 is covered.

## Part 15 — Speech recognition & Lesson 3 phase 2: guided speaking

### Goal
Phase 2 of lesson 3: the learner studies the annotated model, then speaks (monologue or dialogue) and gets feedback.

### Requirements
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

### Acceptance criteria
* The transcript can never be edited by typing.
* Re-recording turn 1 after turn 3 removes turns 2–3 and replays partner turn 2 after the new answer.
* Skip completes the lesson. The AI prompt contains every `aiCheck` of the unit's rubric.

## Part 16 — Lesson 4 (4th): reading comprehension & guided writing

### Goal
The reading-and-writing lesson (model and guided practice).

### Requirements
1. **Phase 1 — Reading:** `SplitPane`.
   * **Left** (`data-tour="l4-passage"`): the passage title and paragraphs in plain mode (annotations not underlined), with comfortable reading typography (about 65ch measure, line-height 1.65). Show `note` in small italics if present.
   * **Right:** the MCQs (any count), with 4 shuffled options each (order persisted).
   * **Nộp bài** shows correct/incorrect with explanations and the mascot reaction (wrong < 2 → good), then **Tiếp tục**.
2. **Phase 2 — Writing:** `SplitPane`.
   * **Left** (`data-tour="l4-annotations"`): the same passage in `annotated` mode. Clicking an annotation calls `mascot.explain(...)`, for example to explain a topic sentence, an example signal or a linker.
   * **Right** (`data-tour="l4-editor"`): a format badge (Article, Email…), the `prompt` (MiniMarkdown), a `requirements` checklist and a large glass `textarea`. Paste is allowed here. Show a live word counter "N từ (yêu cầu min–max)" that turns gold outside the range.
   * **Nộp bài** is enabled when the text is non-empty. There is **no skip button**.
3. **Submit** goes through `useGrading` with `kind:'writing'`:
   * **AI:** `buildRubricGradingRequest({course, kind:'writing', task: rw.writing, grammar, submission:{text}})`, built dynamically from the rubric.
   * **Compare only:** the learner's text and `modelAnswer` side by side.
   * Show the results with `ResultSummary` and the mascot reaction.
4. The whole lesson is one attempt. The Làm lại/Tiếp tục choice and the limits follow the shared rules. The draft persists the phase, answers, option order and text.
5. **Xem lại từ vựng** is available in both phases. On the first visits, `startTutorial('lesson4Phase1')` and `startTutorial('lesson4Phase2')`.

### Acceptance criteria
* The typed text survives a reload and the review popup.
* The AI prompt contains every `aiCheck` and the word-count range.

## Part 17 — Integration, polish & QA pass

### Goal
Make the whole app coherent, robust and ready to ship.

### Requirements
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

### Acceptance criteria
* Every unit test passes, `npm run build` succeeds, and the CI deploy is green.
* The manual checklist in the README is completed.

---

# Final delivery checklist
- [ ] `npm ci && npm run build && npm test` succeed. CI deploys to GitHub Pages.
- [ ] The sample course is fully playable for units 01–02, and planned units can be skipped.
- [ ] Every requirement of Parts 01–17 is implemented and every acceptance criterion is met.
- [ ] No page-level scrolling anywhere. Scrollbars are thin and local.
- [ ] All UI text comes from `locales/vi.json`, and all mascot text comes from `mascot/vi.json`.
- [ ] README (EN plus a VI summary), `KNOWN_ISSUES.md`, and the tests listed in each part are present.
