# Vocab Burglary: Data Design Overview

Vocab Burglary is a static language-learning web app. It is hosted on **GitHub Pages**, keeps learner data only in the browser (**IndexedDB**), and uses a single third-party API: **Google Gemini**, called with the learner's own key.

All master data is plain JSON stored in the same GitHub repository as the app. Contributors add or change content through Git commits or pull requests. There is no server and no login.

---

## 1. Two kinds of data

| Kind | Where | Who writes it | Format |
|---|---|---|---|
| **Master data** (courses, units, vocabulary…) | `public/data/**` in the repo, served by GitHub Pages | Content team / community teachers (via Course Builder → PR) | JSON files, validated by JSON Schema + `validate-content.mjs` |
| **Learner data** (progress, attempts, settings, API key) | Browser IndexedDB `vocab-burglary` | The app | Object stores (see `03-indexeddb.md`) |

---

## 2. Repository layout of master data

```
public/
└── data/
    ├── app-config.json                 # global runtime settings (thresholds, Gemini models…)
    ├── catalog.json                    # GENERATED list of courses for the home page
    ├── locales/
    │   └── vi.json                     # UI strings (flat key → string)
    ├── mascot/
    │   └── vi.json                     # mascot tutorials + reaction messages
    └── courses/
        └── <courseId>/                 # folder name MUST equal course.id
            ├── course.json             # course metadata, unit list, schedule, presets
            ├── cover.webp              # optional cover image (16:9)
            └── units/
                └── <unitId>/           # u01, u02, …
                    ├── unit.json
                    ├── vocabulary.json       # Vocabulary entity (+ embedded examples)
                    ├── grammar.json          # Grammar entity
                    ├── exercises.json        # Exercise entity (pool for lesson 2)
                    ├── listening-speaking.json  # ListeningSpeaking entity (lesson 3)
                    └── reading-writing.json     # ReadingWriting entity (lesson 4)
```

Why one file per entity type per unit:
* Pull requests stay small and easy to review. A teacher fixing one word changes only one file.
* The app loads only what the current lesson needs. Lesson 1 needs `vocabulary.json` and `grammar.json`, but never `reading-writing.json`.
* No file grows past a few hundred KB, so they are comfortable to edit on github.com.

`catalog.json` is **generated** by `scripts/build-catalog.mjs` in CI (GitHub Actions, free for public repositories). Contributors therefore never get merge conflicts on it.

---

## 3. Entity relationship

```mermaid
erDiagram
    CATALOG ||--o{ COURSE : lists
    COURSE ||--|{ UNIT : "has 1..N (15 recommended)"
    UNIT ||--|| VOCABULARY_FILE : has
    UNIT ||--|| GRAMMAR_FILE : has
    UNIT ||--|| EXERCISE_FILE : has
    UNIT ||--|| LISTENING_SPEAKING : has
    UNIT ||--|| READING_WRITING : has
    VOCABULARY_FILE ||--|{ VOCAB_ITEM : "15-20"
    VOCAB_ITEM ||--|{ EXAMPLE : "4-5 (1 flashcard)"
    GRAMMAR_FILE ||--|{ GRAMMAR_ITEM : "3-5"
    EXAMPLE }o--|| GRAMMAR_ITEM : "uses exactly one"
    EXERCISE_FILE ||--|{ EXERCISE_ITEM : pool
    EXERCISE_ITEM }o--|| EXAMPLE : "derived from (role=exercise)"
    LISTENING_SPEAKING ||--|{ SCRIPT_LINE : script
    LISTENING_SPEAKING ||--o{ ANNOTATION : underlines
    LISTENING_SPEAKING ||--|{ MCQ : comprehension
    LISTENING_SPEAKING ||--|| SPEAKING_TASK : speaking
    SPEAKING_TASK ||--|{ RUBRIC_ITEM : rubric
    SPEAKING_TASK ||--o{ PARTNER_TURN : "dialogue only"
    READING_WRITING ||--o{ ANNOTATION : underlines
    READING_WRITING ||--|{ MCQ : comprehension
    READING_WRITING ||--|| WRITING_TASK : writing
    WRITING_TASK ||--|{ RUBRIC_ITEM : rubric
    ANNOTATION }o--o| GRAMMAR_ITEM : "optional link"
    RUBRIC_ITEM }o--o| GRAMMAR_ITEM : "optional link"
```

**Intermediate / embedded entities.** These have no file of their own and are embedded in their parent:

| Entity | Embedded in | Purpose |
|---|---|---|
| `Example` | Vocabulary item | Sentence + translation + `grammarId` + `role` (`flashcard` or `exercise`) |
| `ExerciseItem` | `exercises.json` | One question of one of the 4 types, derived from one `Example` |
| `ScriptLine` | ListeningSpeaking | One TTS utterance with a speaker |
| `Annotation` | ListeningSpeaking / ReadingWriting | Teaching note for an underlined span |
| `MCQ` | comprehension sections | Correct `answer` and 3 `distractors`. The client shuffles them |
| `RubricItem` | speaking / writing | Learner-facing `criterion` and AI-facing `aiCheck` |
| `PartnerTurn` | dialogue speaking | Line spoken by TTS + `modelResponse` |
| `SessionOrder` | IndexedDB `enrollments` | Per-learner order of the 60 sessions (see `04-session-order.md`) |

---

## 4. Identifier conventions

| Thing | Pattern | Example |
|---|---|---|
| Course | `<target>-<learner>-<level>-<slug>` | `en-vi-b1-work-life` |
| Unit | `u` + 2 digits | `u01` |
| Vocabulary item | `<unit>-v<NN>` | `u01-v03` |
| Example | `<vocab>-e<N>` | `u01-v03-e2` |
| Grammar | `<unit>-g<NN>` | `u01-g02` |
| Exercise item | `<example>-<tl\|fv\|fg\|tt>` | `u01-v03-e2-fg` |
| Listening/Speaking | `<unit>-ls`; lines `-lNN`; questions `-qN`; annotations `-aN`; partner turns `-tN`; rubric `-sp-rN` | `u02-ls-a4` |
| Reading/Writing | `<unit>-rw`; questions `-qN`; annotations `-aN`; rubric `-wr-rN` | `u01-rw-wr-r3` |
| Session key | `<1st\|2nd\|3rd\|4th>_Unit<NN>` | `2nd_Unit07` |

IDs are only unique **within a course**. Learner data always stores them together with `courseId`.

---

## 5. Language model of a course

A course teaches **target language A** to speakers of **learner language B**:

* Target-language content (examples, scripts, passages, MCQ questions/options, model answers) is written in A.
* Explanations, translations, meanings, tips, rubric `criterion`, mascot text and annotation explanations are written in B.
* `rubric.aiCheck` is always written in **English**, because AI models follow it most reliably.
* `targetLanguage.speechLocale` (e.g. `en-US`) drives TTS voice selection and speech recognition.

Because each course has exactly one learner language, course content does **not** need per-field translations. UI localisation is handled separately by `locales/<locale>.json` and `mascot/<locale>.json`.

---

## 6. Lesson to data mapping

| Session | Screen | Files loaded |
|---|---|---|
| `1st` | Flashcards and grammar | `vocabulary.json`, `grammar.json` |
| `2nd` | Practice (4 types × 5 items) | `exercises.json`, `vocabulary.json`, `grammar.json` (for the review popup) |
| `3rd` | Listening (dictation and MCQ), then speaking | `listening-speaking.json`, `grammar.json` |
| `4th` | Reading (MCQ), then writing | `reading-writing.json`, `grammar.json` |

The flashcard review popup can open in any lesson. It lazily loads `vocabulary.json` and `grammar.json` of every unit whose `1st` session is completed.

---

## 7. Validation pipeline (CI, free on public repos)

1. **Structural**: Ajv validates every file against `01-db-design/schemas/*.schema.json`.
2. **Semantic**: `scripts/validate-content.mjs` checks counts, references, markup, MCQ sanity and session-order presets.
3. **Catalog**: `scripts/build-catalog.mjs` regenerates `catalog.json`.
4. `vite build`, then deploy to GitHub Pages.

A pull request that breaks any rule fails CI before it can be merged.
