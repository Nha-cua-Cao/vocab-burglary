# Vocab Burglary Course Builder: All-in-One Build Prompt

> Attach `04-prompts/00-shared-context.md`, `01-db-design/` (docs and schemas), `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> The Builder is a **static web tool for community teachers**. They fill in forms, and the tool exports a **zip of one course folder** containing every master-data JSON file. That folder can be committed directly to the app repository, or proposed through a pull request, and it must pass CI validation unchanged.

## 1. Product goals
* Non-technical teachers can create or edit a full course (15 units × vocabulary, grammar, exercises, listening/speaking and reading/writing) **without ever touching JSON, IDs or markup syntax by hand**.
* Anything the Builder exports is **guaranteed valid**. It is checked against the JSON Schemas in `01-db-design/schemas/` and by `validate-content.mjs` before export is allowed.
* There is no backend and no login. Work is autosaved in the browser and can also be saved or loaded as a zip.

## 2. Tech and hosting
* Same stack and design system as the main app: Vite, React and strict TypeScript, Zustand, `idb`, CSS Modules and the **Frutiger Aero black-glass** tokens, using the fixed-viewport shell with local thin scrollbars.
* Lives in the same repository as a second Vite entry, `builder/index.html`, deployed at `https://<user>.github.io/<repo>/builder/` by the same free GitHub Actions workflow. Update `vite.config.ts` with `build.rollupOptions.input` set to `{main: 'index.html', builder: 'builder/index.html'}`.
* **Reuse** (do not duplicate) the app's `src/data/types.ts`, `markup.ts`, `session-order.ts`, the schemas, the `MarkupText` renderer, `MiniMarkdown`, `Flashcard`, the glass components and the TTS voice picker.
* Libraries: `jszip` for zip import/export, `ajv` with `ajv-formats` for schema validation in the browser, and `validate-content` logic refactored into a pure function `validateCourseBundle(bundle) → {errors[], warnings[]}` that is shared with the Node CI script.
* UI language: Vietnamese, using the app's i18n system with `builder.*` keys added to `public/data/locales/vi.json`. Every string must be translatable.

## 3. Data model inside the Builder
* A **project** is `{projectId, course: Course, units: Record<unitId, {unit, vocabulary, grammar, exercises, listeningSpeaking, readingWriting}>, cover?: Blob, updatedAt}`, stored in IndexedDB database `vocab-burglary-builder`. Autosave runs on every change, debounced at 600 ms. Keep the last 20 snapshots per project for **undo history**.
* **IDs are always generated** by the Builder following the conventions in `01-db-design/00-overview.md` §4. Teachers never type IDs. Renumber them deterministically on export (`u01-v01…`, `-e1…`, `-q1…`, `-a1…`, `-r1…`) and rewrite every reference (`grammarId`, annotation markup ids, rubric `grammarId`) accordingly.
* `exercises.json` is **generated** from vocabulary examples with `role: "exercise"`, exactly like `build_sample` in the sample data:
  * One item per type per example (`-tl`, `-fv`, `-fg`, `-tt`).
  * `fill-vocab` hint = `"<term> (<partOfSpeech>)"`. `fill-grammar` hint = the `[[g|…|hint]]` hint. `translate-to-target` hint = `"<term> · <grammar title>"`.
  * Auto-add expanded or contracted variants to `acceptedAnswers` (e.g. "haven't decided" → "have not decided").
  * Teachers may override `hint` and `acceptedAnswers` per item in an "Exercises" tab. Overrides are keyed by the stable example id and survive regeneration.

## 4. Screens

### 4.1 Start screen
* A list of local projects (title, updatedAt, progress badges) with **Mở**, **Nhân bản** and **Xóa**.
* **Tạo khóa học mới**, which opens a wizard: target language, learner language, level, title and number of units (default **15**). Show a warning that the scheduling algorithm works best with exactly 15 units, and block export if presets cannot be generated, see §6.
* **Nhập từ tệp zip**: a course zip exported earlier or downloaded from GitHub.
* **Nhập từ thư mục** (`<input webkitdirectory>`).
* **Mở khóa học mẫu**, which loads `02-sample-data` from the deployed site's `data/` folder.

### 4.2 Course editor (left sidebar: Course · Units 01–15 · Validation · Export)
* **Course tab:**
  * Title, subtitle and description in the learner language.
  * Target and learner languages: a searchable ISO 639-1 list with native name and English name, plus a `speechLocale` select that lists the BCP-47 locales offered by the browser's voices, with free text allowed.
  * Level from/to (CEFR) and tags (chips, kebab-cased automatically).
  * Cover image upload: crop to 16:9, resize to 1280×720 and convert to WebP via canvas.
  * Authors (name, GitHub username), licence (select, default **CC BY-SA 4.0**) and estimated minutes.
  * Status (`draft`/`preview`/`published`) and version (SemVer, with a "bump" button).
  * An advanced, collapsed panel for `schedule`.
* **Units overview:** 15 cards with title, title translation, status (`ready`/`draft`/`planned`) and live completeness meters (vocabulary 0/15–20, grammar 0/3–5, examples, LS, RW).

### 4.3 Unit editor (tabs)
1. **Tổng quan:** title, title translation, description and learning goals (list).
2. **Ngữ pháp (3–5):** cards with title, title translation, pattern, summary, explanation (a Markdown-lite editor with live `MiniMarkdown` preview), examples (text and translation) and common mistakes (wrong, right, note).
3. **Từ vựng (15–20):** a table-like list with a detail drawer per word containing term, part of speech (select plus free text), IPA, meaning, optional definition, related forms (chips) and **4–5 examples**. Each example has:
   * A **sentence editor with selection-based marking**. The teacher types the sentence, selects text, and clicks **Đánh dấu từ vựng** (w) or **Đánh dấu ngữ pháp** (g). The g button opens a small popover for the optional hint, such as "not / decide". The editor stores markup internally and shows coloured highlights. It never exposes `[[…]]` unless the teacher opens a "raw" toggle. Block overlapping marks, and block `|` and `]` inside marks.
   * Translation, a grammar select limited to this unit's grammar points, and a **radio for the flashcard example**, of which there must be exactly one per word.
   * A live preview row showing the flashcard rendering plus the 4 generated exercise prompts for that example.
   * Inline validation: exactly 1 w and 1 g, grammar selected, translation present.
4. **Bài tập (generated):** grouped by type, with coverage stats ("fill-grammar: 45 câu → đủ cho 3 lần làm không trùng"). Each item allows editing `hint` and `acceptedAnswers`, plus a "Khôi phục mặc định" action.
5. **Nghe – Nói:**
   * Mode (monologue/dialogue) and speakers. A dialogue needs exactly 2 speakers, each with name, gender hint, rate and pitch.
   * **Script lines editor:** add, reorder and delete lines, choose a speaker per line, select text to mark **Chỗ trống chính tả** (b), with optional accepted alternatives, or **Chú thích** (a). Marking an annotation creates or links an annotation card with kind, label, explanation (Markdown-lite), an optional grammar link and optional manual mascot pages. A counter "Chỗ trống: n/5" must equal 5.
   * A **TTS preview** of the whole script with the auto-picked voices, showing which voices the current browser assigns. Recommend Edge.
   * **Comprehension MCQ editor:** question, **Đáp án đúng**, **Phương án sai 1–3** and explanation. Explain to teachers that the app shuffles the options automatically. The number of questions is flexible (≥ 1, 5 suggested).
   * **Speaking task:** format select (workplace-conversation, informal-conversation, short-presentation, explanation, storytelling), prompt, tips, and either a model answer (monologue) or partner turns with model responses, user role and partner speaker (dialogue).
   * **Rubric editor:** criterion (learner language, shown to the learner), **AI check (English)** with guidance text and examples, optional grammar link and weight. Provide a "Gợi ý tiêu chí" button that inserts templates such as "uses <grammar title> at least once" built from the unit's grammar list. These are local templates and do not call AI.
6. **Đọc – Viết:**
   * Text type, passage title, paragraphs (multi-line) with selection-based **Chú thích** marking and the same annotation cards, and an optional note or source.
   * MCQ editor.
   * **Writing task:** format select (article, essay, email, letter, report, review, story, proposal, blog-post, summary), prompt, requirements, word-count min/max, model answer and rubric editor. Show a live word count of the model answer against the range.

### 4.4 Validation panel
* Runs automatically, debounced, plus a **Kiểm tra ngay** button.
* Checks: Ajv against every schema for the bundle as it would be exported, plus `validateCourseBundle`, which applies all the rules of `validate-content.mjs` (counts, references, markup, MCQ distinctness, 5 blanks, rubric non-empty, presets valid).
* Results are grouped as Errors and Warnings. Each entry deep-links to the exact field, which opens the tab and drawer and focuses the input.
* Also check content-quality hints as warnings: an example sentence longer than 25 words, a duplicated example sentence across the unit, a grammar point never used by any example, and fewer than 3 × 5 exercise items per type.

### 4.5 Session-order presets
* On export, or when clicking **Tạo lộ trình mẫu**, run `generateSessionOrder(unitCount, {schedule})` in a Web Worker until **20 distinct** valid orders exist (each checked by `validateSessionOrder`), with a progress bar and a 60 s overall limit.
* If they cannot be produced, block export and explain: "Số unit hiện tại khó tạo lộ trình hợp lệ; hãy dùng 15 unit."

### 4.6 Export
* Blocked while any error exists. Warnings require a confirmation.
* Produces `<courseId>.zip` that contains exactly this layout, so it can be dropped into `public/data/courses/`:
  ```
  <courseId>/
    course.json
    cover.webp                (if provided)
    units/u01/unit.json
    units/u01/vocabulary.json
    units/u01/grammar.json
    units/u01/exercises.json
    units/u01/listening-speaking.json
    units/u01/reading-writing.json
    units/u02/... (only units with status ready or draft; planned units appear in course.json with path null)
  ```
* JSON formatting: 2-space indentation, UTF-8 without BOM, a trailing newline, and a **stable key order** matching the schema property order, so Git diffs stay minimal. `updatedAt` is today's date. Ask whether to bump `version`.
* Also include `HOW-TO-SUBMIT.md` in the zip (Vietnamese, with English below) with these steps:
  1. Fork the repository.
  2. On GitHub, open `public/data/courses/`, choose "Add file → Upload files" and drag in the `<courseId>` folder.
  3. Commit to a new branch and open a pull request.
  4. Wait for the green ✓ from the validation workflow. A red ✗ links to the error log.
  5. Never edit `catalog.json`.

  Show the same guide in a dialog after export.
* **Lưu bản nháp (.zip)** is a separate action that exports even when errors exist and adds `builder-project.json` for full round-tripping.

## 5. UX details
* The Frutiger Aero black-glass look matches the main app, but the layout is denser and suited to forms: a sticky top bar (project title, save status "Đã lưu lúc 10:42", undo/redo, Validate, Export).
* The left navigation and each editor pane scroll independently, with no page scroll.
* Cáo the fox appears in a small, dismissible help bubble on the first visit to each tab, explaining what the tab is for. Use simple builder-specific texts under `builder.help.*` in the locale file.
* Keyboard shortcuts: Ctrl+S (save snapshot), Ctrl+Z / Ctrl+Y, and Ctrl+Enter (add a new example or line).
* Large-text friendly: every text area auto-grows inside its local scroll area.

## 6. Acceptance criteria
1. Importing the sample course zip and exporting it again, without edits, yields JSON that is **deep-equal** to the original, apart from `updatedAt` and `sessionOrderPresets`, and passes `npm run validate` in the app repository.
2. A course created from scratch through the UI (2 ready units, 13 planned) exports, is dropped into the app, and is playable in the app with no manual edits.
3. Every rule of `validate-content.mjs` has a matching, deep-linked error in the Builder. Removing one dictation blank shows "Chỗ trống: 4/5" and blocks export.
4. Teachers never see or type an ID. Markup is created only through selection buttons, unless they deliberately use the raw toggle.
5. Autosave survives a browser restart. Undo works across at least 20 steps.
6. Unit tests cover the exercise generator, ID renumbering with reference rewriting, stable JSON serialisation and the zip layout.
