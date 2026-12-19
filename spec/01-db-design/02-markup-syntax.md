# Inline Markup Syntax

Content authors mark spans directly inside sentences. This avoids fragile character offsets: if a sentence is edited, its markup moves with the text.

| Markup | Meaning | Allowed in | Used by |
|---|---|---|---|
| `[[w|surface|lemma]]` | The vocabulary word as it appears in the sentence. `lemma` is optional | Vocabulary examples (exactly 1) | Flashcard highlight, `fill-vocab` exercise |
| `[[g|surface|hint]]` | The grammar span. `hint` is optional (e.g. `not / decide`) | Vocabulary examples (exactly 1) | Flashcard highlight, `fill-grammar` exercise |
| `[[b|answer|alt1/alt2]]` | Dictation blank, with optional accepted alternatives separated by `/` | ListeningSpeaking script (exactly 5 in total) | Lesson 3 dictation |
| `[[a:annotationId|text]]` | Underlined teaching span. The explanation lives in `annotations[]` | ListeningSpeaking script, ReadingWriting passage | Lesson 3 phase 2, lesson 4 phase 2 |

Rules
* No nesting and no overlapping spans.
* `|` and `]` are not allowed inside a span's text.
* A span may cover several words: `[[g|has already been|already / be]]`.
* Everything outside spans is plain text and is rendered as-is.
* In any mode where a span type is irrelevant, the renderer shows only its `surface` text. For example, blanks are shown as plain words in phase 2 and annotations are shown as plain text during dictation.

Example
```
"text": "I [[g|used to|use]] [[w|commute|commute]] by motorbike, but now I take the bus."
```
* Flashcard: the word and the grammar span are highlighted in different colours.
* `fill-vocab`: `I used to _____ by motorbike, but now I take the bus.` with hint `commute (noun / verb)` and answer `commute`.
* `fill-grammar`: `I _____ commute by motorbike, but now I take the bus.` with hint `use` and answer `used to`.

Auto-grading normalisation (dictation and fill-in items in "compare only" mode): the comparison is case-insensitive, punctuation-insensitive, unifies curly apostrophes and collapses whitespace. See `normalizeAnswer()` in `03-reference-code/markup.js`.
