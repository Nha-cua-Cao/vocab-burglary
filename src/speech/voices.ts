import type { VoiceHint } from '../data/types';

/** Resolves with the available voices; waits for `voiceschanged` for at most `timeoutMs` (Chrome loads them lazily). */
export function loadVoices(timeoutMs = 2000): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return Promise.resolve([]);
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length > 0) return Promise.resolve(now);
  return new Promise(resolve => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      synth.removeEventListener('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    const timer = setTimeout(finish, timeoutMs);
    synth.addEventListener('voiceschanged', finish);
  });
}

/* ------------------------------- heuristics ------------------------------- */

const FEMALE = [
  'Aria', 'Jenny', 'Ava', 'Emma', 'Michelle', 'Sonia', 'Libby', 'Natasha', 'Clara', 'Zira', 'Samantha', 'Karen', 'Moira', 'Tessa',
  'Google UK English Female', 'Google US English',
];
const MALE = [
  'Guy', 'Andrew', 'Brian', 'Christopher', 'Eric', 'Roger', 'Steffan', 'Ryan', 'Thomas', 'William', 'David', 'Mark', 'Daniel', 'Alex',
  'Fred', 'Google UK English Male',
];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const nameRe = (names: string[]) => new RegExp(`(^|[^a-z])(${names.map(n => escapeRe(n.toLowerCase())).join('|')})([^a-z]|$)`);
const FEMALE_RE = nameRe(FEMALE);
const MALE_RE = nameRe(MALE);

export type Gender = 'female' | 'male' | 'unknown';

/** Guesses a voice's gender from its name (an explicit "Female"/"Male" wins over the name table). */
export function guessGender(name: string): Gender {
  const n = name.toLowerCase();
  if (/(^|[^a-z])female([^a-z]|$)/.test(n)) return 'female';
  if (/(^|[^a-z])male([^a-z]|$)/.test(n)) return 'male';
  if (MALE_RE.test(n) && !FEMALE_RE.test(n)) return 'male';
  if (FEMALE_RE.test(n)) return 'female';
  return 'unknown';
}

const normLang = (l: string) => l.toLowerCase().replace('_', '-');

/** Quality rank, lower is better: Natural/Online/Neural first, then remote voices, then local ones. */
export function qualityRank(v: Pick<SpeechSynthesisVoice, 'name' | 'localService'>): number {
  if (/natural|online|neural/i.test(v.name)) return 0;
  if (v.localService === false) return 1;
  return 2;
}

/** Voices for a locale: exact locale matches first, otherwise the language prefix; best quality first. */
export function rankVoices(voices: readonly SpeechSynthesisVoice[], locale: string): SpeechSynthesisVoice[] {
  const lang = normLang(locale);
  const base = lang.split('-')[0];
  const exact = voices.filter(v => normLang(v.lang) === lang);
  const byPrefix = voices.filter(v => normLang(v.lang).split('-')[0] === base);
  const pool = exact.length > 0 ? [...exact, ...byPrefix.filter(v => !exact.includes(v))] : byPrefix;
  return pool.map((v, i) => ({ v, i })).sort((a, b) => qualityRank(a.v) - qualityRank(b.v) || a.i - b.i).map(x => x.v);
}

/* --------------------------------- picking --------------------------------- */

export interface SpeakerSpec {
  id: string;
  voiceHint?: VoiceHint;
}

export interface SpeakerVoice {
  voice: SpeechSynthesisVoice;
  rate: number;
  pitch: number;
}

export interface PickedVoices {
  /** No voice exists for the locale. */
  unsupported: boolean;
  /** A dialogue had to share one voice (pitch 0.85 vs. 1.2). */
  singleVoice: boolean;
  bySpeaker: Record<string, SpeakerVoice>;
}

export const SINGLE_VOICE_PITCH = [0.85, 1.2] as const;

/**
 * Chooses a voice per speaker. Dialogue speakers get two different voices when the browser has at least two
 * (honouring `voiceHint.gender`); with a single voice both share it with different pitches.
 */
export function pickVoices(voices: readonly SpeechSynthesisVoice[], speechLocale: string, speakers: readonly SpeakerSpec[]): PickedVoices {
  const ranked = rankVoices(voices, speechLocale);
  const first = ranked[0];
  if (!first) return { unsupported: true, singleVoice: false, bySpeaker: {} };

  const dialogue = speakers.length > 1;
  const singleVoice = dialogue && ranked.length === 1;
  const used = new Set<SpeechSynthesisVoice>();
  const bySpeaker: Record<string, SpeakerVoice> = {};

  speakers.forEach((sp, i) => {
    const want = sp.voiceHint?.gender;
    const free = ranked.filter(v => !used.has(v));
    const matches = (v: SpeechSynthesisVoice) => (want === 'female' || want === 'male' ? guessGender(v.name) === want : true);
    // Prefer an unused voice of the wanted gender, then any unused voice; a monologue may reuse the best match.
    const voice = free.find(matches) ?? free[0] ?? ranked.find(matches) ?? first;
    used.add(voice);
    bySpeaker[sp.id] = {
      voice,
      rate: sp.voiceHint?.rate ?? 1,
      pitch: singleVoice ? (SINGLE_VOICE_PITCH[i % 2] as number) : (sp.voiceHint?.pitch ?? 1),
    };
  });
  return { unsupported: false, singleVoice, bySpeaker };
}
