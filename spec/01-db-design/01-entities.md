# Entities: Field Reference

JSON Schemas live in `schemas/`, and the examples come from `02-sample-data/`.
In the tables below, **R** means the field is required. "Lang A" is the target language and "Lang B" is the learner language.

---

## AppConfig: `app-config.json`

| Field | R | Notes |
|---|---|---|
| `defaultLocale`, `supportedLocales[]` | R | UI locales. Only `vi` today. |
| `learning.maxAttemptsPerSession` | R | `3` (1 attempt + 2 retries) |
| `learning.goodResultRatio` | R | `0.6`. Used for AI results (rubric items passed, or acceptable answers) |
| `learning.objectiveGoodIfWrongLessThan` | R | `2`. Dictation and MCQ count as "good" when fewer than 2 answers are wrong |
| `learning.exerciseItemsPerType` | R | `5` |
| `learning.listeningMaxPlays` | R | `2` plays per listening phase |
| `learning.sessionOrderTimeBudgetMs` | R | Time budget for live order generation before falling back to presets |
| `mascot.maxCharsPerPage`, `mascot.minLastPageChars` | R | Auto-pagination parameters |
| `gemini.models[]` | R | Tried in order. The next model is used when the API answers 404 (model unavailable for this key) |
| `gemini.endpoint` | R | `{model}` placeholder |
| `gemini.apiKeyGuideUrl`, `gemini.apiKeyCreateUrl` | R | Links shown in the API-key popup |

## Catalog: `catalog.json` (generated)

`courses[]` holds a summary of each course with status `preview` or `published`: `id, version, status, title, subtitle, description, targetLanguage, learnerLanguage, level, tags, unitCount, readyUnitCount, coverImage, path, updatedAt`.
The home-page filters use `targetLanguage.code`, `learnerLanguage.code`, `level.from` and `tags`. Search matches `title`, `subtitle`, `description` and `tags`.

## Course: `courses/<id>/course.json`

| Field | R | Notes |
|---|---|---|
| `id` | R | Must equal the folder name |
| `version` | R | SemVer. Bump it when content changes |
| `status` | R | `draft` (hidden), `preview` (listed with a badge, may contain planned units), `published` (all units must be `ready`) |
| `title`, `subtitle`, `description` | R | Lang B |
| `targetLanguage`, `learnerLanguage` | R | `{code, name, englishName, speechLocale}` |
| `level` | R | `{from, to, framework:"CEFR"}` |
| `tags[]` | R | kebab-case |
| `coverImage` | | Path relative to the course folder |
| `authors[]`, `license` | R | Credits shown on the course page |
| `schedule` | R | `{lessonsPerUnit:4, availableAfter:[1,3,5], dueWithin:[2,6,13]}`. Parameters of the RandomWalk ordering |
| `units[]` | R | `{id, number, title, titleTranslation, status: ready\|draft\|planned, path}` |
| `sessionOrderPresets[][]` | R | Pre-computed valid orders (≥ 5 recommended). Used only if live generation times out |

## Unit: `units/<uid>/unit.json`

`id, courseId, number, title, titleTranslation, description, learningGoals[], status, files{vocabulary, grammar, exercises, listeningSpeaking, readingWriting}`

## Vocabulary: `vocabulary.json`

`items[]` has **15–20** entries:

| Field | R | Notes |
|---|---|---|
| `id`, `term`, `partOfSpeech`, `meaning` | R | `meaning` in Lang B |
| `ipa`, `definition`, `relatedForms[]`, `notes` | | `definition` is a Lang A definition (optional) |
| `examples[]` | R | **4–5** per word |
| `examples[].text` | R | Lang A. Contains exactly **one** `[[w|…]]` and **one** `[[g|…]]` |
| `examples[].translation` | R | Lang B |
| `examples[].grammarId` | R | One of this unit's grammar points |
| `examples[].role` | R | Exactly **one** `flashcard`. The rest are `exercise` and feed the lesson-2 pool |

## Grammar: `grammar.json`

`items[]` has **3–5** entries: `id, title, titleTranslation, pattern, summary, explanation (mini-Markdown), examples[{text, translation}], commonMistakes[{wrong, right, note}]`.

## Exercise: `exercises.json`

`itemsPerType` (5), `typeOrder[]`, `typeInstructions{}`, `items[]`:

| Field | Notes |
|---|---|
| `type` | `translate-to-learner` · `fill-vocab` · `fill-grammar` · `translate-to-target` |
| `exampleId`, `vocabId`, `grammarId` | Back-references. `exampleId` is also the de-duplication key |
| `prompt` | Fill types contain `_____` |
| `answer`, `acceptedAnswers[]` | Model answer and alternatives (contracted/expanded forms are auto-added by the builder) |
| `hint` | `fill-vocab` gets the lemma and part of speech. `fill-grammar` gets the base form or pattern (e.g. `not / decide`). `translate-to-target` gets the word and grammar title |

The Course Builder **generates** this file from vocabulary examples whose `role` is `exercise`: one item per type per example. Teachers may hand-edit `acceptedAnswers` and `hint`.

## ListeningSpeaking: `listening-speaking.json` (lesson 3)

| Field | R | Notes |
|---|---|---|
| `mode` | R | `monologue` (1 speaker) · `dialogue` (2 speakers) |
| `speakers[]` | R | `{id:"A", name, voiceHint{gender, rate, pitch}}` |
| `script[]` | R | `{id, speaker, text}`. One line is one TTS utterance. The text contains exactly **5** `[[b|…]]` blanks in total and any number of `[[a:id|…]]` |
| `annotations[]` | R | `{id, kind, label, explanation, grammarId?, pages?}` |
| `dictation` | R | `{instructions, maxPlays}` |
| `comprehension` | R | `{instructions, maxPlays, questions: MCQ[]}`. The number of questions is flexible (≥ 1, typically 5) |
| `speaking.format` | R | `workplace-conversation` · `informal-conversation` · `short-presentation` · `explanation` · `storytelling` |
| `speaking.prompt`, `speaking.tips[]` | R | Lang B |
| `speaking.modelAnswer` | monologue | Shown in "compare only" mode and sent to AI as a reference |
| `speaking.userRole`, `speaking.partnerSpeakerId`, `speaking.partnerTurns[{id, text, modelResponse}]` | dialogue | TTS speaks `text` using the partner's voice, then the learner answers |
| `speaking.rubric[]` | R | RubricItem[]. Source of the **dynamic** Gemini prompt |

## ReadingWriting: `reading-writing.json` (lesson 4)

| Field | R | Notes |
|---|---|---|
| `textType` | R | e.g. `article`, `email` |
| `passage` | R | `{title, paragraphs[] (markup: [[a:id|…]] only), note?, source?}` |
| `annotations[]` | R | As above |
| `comprehension.questions[]` | R | MCQ[], flexible count |
| `writing.format` | R | `article` · `essay` · `email` · `letter` · `report` · `review` · `story` · `proposal` · `blog-post` · `summary` |
| `writing.prompt`, `writing.requirements[]`, `writing.wordCount{min,max}` | | Lang B |
| `writing.modelAnswer` | R | Lang A |
| `writing.rubric[]` | R | RubricItem[] |

## Shared embedded types

**MCQ**: `{id, question, answer, distractors[3], explanation}`. The correct answer is a separate field, so authors cannot accidentally leave it in position 1. The client builds `[answer, ...distractors]`, shuffles the four options with Fisher–Yates, and stores the shuffled order in the draft so that a page reload does not reshuffle.

**Annotation**: `{id, kind: grammar|structure|discourse|vocabulary|pronunciation|style, label, explanation, grammarId?, pages?}`

**RubricItem**: `{id, criterion (Lang B, shown to learner), aiCheck (English, injected into prompt), grammarId?, weight? = 1}`

## Mascot scripts: `mascot/<locale>.json`

* `characters`: `{fox:{name, role, assetPrefix}, dog:{…}}`. Image files are named `<assetPrefix>-<pose>.png` (see `05-assets/ASSETS.md`).
* `tutorials.<id>.steps[]`: `{id, character, pose, text, pages?, target?, placement?}`. `target` matches a `data-tour="…"` attribute in the UI.
* `messages.<key>.variants[]`: one variant is chosen at random. Placeholders are `{score} {total} {attemptsLeft} {courseTitle} {error}`.
* **Pagination**: if `pages[]` is present it is used verbatim. Otherwise the text is split automatically (`03-reference-code/mascot-paging.js`).

Tutorial IDs: `home`, `course`, `lesson1`, `lesson2`, `lesson3Phase1`, `lesson3Phase2`, `lesson4Phase1`, `lesson4Phase2`, `reviewMode`.

`data-tour` targets used by the sample scripts: `home-search`, `home-filters`, `home-course-card`, `course-progress-map`, `course-current-session`, `course-menu`, `course-random-review`, `l1-flashcard`, `l1-nav`, `l1-grammar`, `l1-progress`, `review-button`, `l2-exercise-list`, `l2-submit`, `l3-play`, `l3-dictation`, `l3-annotations`, `l3-mic`, `l3-auto-continue`, `l3-skip`, `l4-passage`, `l4-annotations`, `l4-editor`.

## Locale strings: `locales/<locale>.json`

A flat `"namespace.key": "text {placeholder}"` map. Missing keys fall back to `defaultLocale`, then to the key itself.
