# Prompt 03 — i18n, app config & master-data loading layer

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 01, 02. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
Typed and cached access to every master-data file, translated UI strings and a renderer for the inline markup.

## Requirements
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

## Acceptance criteria
* Unit tests for the markup renderer cover all 4 modes using sample sentences, and `t()` placeholder replacement is tested.
* Loading the sample course and both units produces zero schema warnings.
