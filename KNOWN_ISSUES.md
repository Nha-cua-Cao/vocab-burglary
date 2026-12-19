# Known issues & browser support

The cross-browser smoke test has **not** been run yet (commands cannot be executed in the authoring environment).
Expected gaps, from the platform's capabilities:

| Browser | Expected behaviour |
|---|---|
| Edge (Windows 11) | Recommended: widest choice of natural/online voices; speech recognition works. |
| Chrome | TTS and ASR work; fewer voices; ASR sends audio to Google servers (privacy note shown). |
| Firefox | No `SpeechRecognition`: lesson 3 phase 2 only allows **Bỏ qua phần nói** (skip). TTS works with system voices. |
| Safari | Voices vary and may not match the course locale; `webkitSpeechRecognition` is unreliable. Gender-based voice picking falls back to one voice with pitch changes. |

Other known gaps
- A corrupted lesson draft is silently replaced by a fresh one (defensive `normalizeDraft`); no toast is shown yet.
- Mascot and brand PNGs may be missing; emoji / text fallbacks are shown instead.
- Screenshots are not included in the README yet.
- No automated end-to-end test; the walkthrough in the README checklist must be done by hand.
