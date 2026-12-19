# Prompt 13 — TTS engine & lockable audio player

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 03. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
A reusable "audio" player built on `speechSynthesis`. There are no audio files. It supports a **locked** mode (no pause, no seek, limited plays) and an **unlocked** mode (free replay and seeking).

## Requirements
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

## Acceptance criteria
* In Edge on Windows 11, the sample dialogue uses two distinct voices (female A, male B).
* Locked mode cannot be paused or sought, even via the keyboard or devtools-free interactions, and a reload during playback does not restore a consumed play.
