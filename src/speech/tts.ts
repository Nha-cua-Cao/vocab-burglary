/** Minimal text-to-speech over `speechSynthesis`; there are no audio files. Prompt 13 builds on this. */

export const isTtsSupported = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

/** Best voice for a BCP-47 locale: exact match first, then same language. */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], locale: string): SpeechSynthesisVoice | undefined {
  const lang = locale.toLowerCase();
  const base = lang.split('-')[0];
  return (
    voices.find(v => v.lang.toLowerCase() === lang) ??
    voices.find(v => v.lang.toLowerCase().replace('_', '-') === lang) ??
    voices.find(v => v.lang.toLowerCase().split(/[-_]/)[0] === base)
  );
}

export function cancelSpeech(): void {
  if (isTtsSupported()) window.speechSynthesis.cancel();
}

/** Speaks `text` with a specific voice, rate and pitch (e.g. a dialogue partner), cancelling anything playing. */
export function speakAs(text: string, locale: string, sv?: { voice: SpeechSynthesisVoice; rate: number; pitch: number }): boolean {
  if (!isTtsSupported() || !text.trim()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = locale;
  if (sv) {
    u.voice = sv.voice;
    u.rate = sv.rate;
    u.pitch = sv.pitch;
  }
  synth.speak(u);
  return true;
}

/** Speaks `text` in `locale`, cancelling anything already playing. Returns false when TTS is unavailable. */
export function speak(text: string, locale: string): boolean {
  if (!isTtsSupported() || !text.trim()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = locale;
  const voice = pickVoice(synth.getVoices(), locale);
  if (voice) u.voice = voice;
  synth.speak(u);
  return true;
}
