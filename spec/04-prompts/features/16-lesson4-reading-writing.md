# Prompt 16 — Lesson 4 (4th): reading comprehension & guided writing

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 11, 12. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
The reading-and-writing lesson (model and guided practice).

## Requirements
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

## Acceptance criteria
* The typed text survives a reload and the review popup.
* The AI prompt contains every `aiCheck` and the word-count range.
