# Reference code (tested, plain ES modules)

| File | Purpose |
|---|---|
| `session-order.js` | RandomWalk session order (product-owner rules), solved with a randomised DFS. Also provides `validateSessionOrder` and `parseSessionKey` |
| `markup.js` | Inline markup parser (`[[w|…]] [[g|…]] [[b|…]] [[a:id|…]]`), `blankOut`, and answer normalisation for auto-grading |
| `mascot-paging.js` | Splits mascot text into carousel pages (author `pages[]` first, otherwise `Intl.Segmenter`) |
| `gemini-grading.js` | Builds Gemini requests dynamically from data and rubrics, evaluates results against the 60 % rule, and calls Gemini with model fallback |
| `validate-content.mjs` | Semantic validation of master data (CI) |
| `build-catalog.mjs` | Regenerates `catalog.json` from every `course.json` (CI) |
| `selftest.mjs` | `node selftest.mjs` runs a quick check of all of the above |

Usage:
```
node build-catalog.mjs ../02-sample-data/public/data
node validate-content.mjs ../02-sample-data/public/data
node selftest.mjs
```
