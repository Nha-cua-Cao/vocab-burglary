import { toPlainText } from '../data/markup';
import type { PickedVoices } from './voices';

export const MAX_UTTERANCE_CHARS = 200;
export const TURN_PAUSE_MS = 350;
/** Average speaking speed used for time estimates and the fallback progress (characters per second at rate 1). */
export const CHARS_PER_SECOND = 14;

export interface TrackLine {
  speaker: string;
  /** May contain markup; it is converted with `toPlainText`. */
  text: string;
}

export interface TrackUtterance {
  speaker: string;
  text: string;
  /** Characters spoken before this utterance. */
  start: number;
  /** Pause before speaking it (a change of speaker between two lines). */
  pauseBefore: number;
}

/** Splits text into sentence-sized chunks of at most `max` characters (Chrome cuts off long utterances). */
export function splitSentences(text: string, max = MAX_UTTERANCE_CHARS): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…。！？]+[.!?…。！？]*["')\]]*\s*/g) ?? [clean];
  const out: string[] = [];
  let cur = '';
  const push = () => {
    if (cur.trim()) out.push(cur.trim());
    cur = '';
  };
  for (const sentence of sentences) {
    if (sentence.length > max) {
      push();
      // Over-long sentence: break at word boundaries.
      for (const word of sentence.split(' ')) {
        const piece = word.length > max ? word.match(new RegExp(`.{1,${max}}`, 'g')) ?? [word] : [word];
        for (const p of piece) {
          if (cur && cur.length + 1 + p.length > max) push();
          cur = cur ? `${cur} ${p}` : p;
        }
      }
      push();
    } else {
      cur = sentence; // one utterance per sentence keeps seeking fine-grained
      push();
    }
  }
  push();
  return out;
}

export function buildUtterances(lines: readonly TrackLine[]): { utterances: TrackUtterance[]; totalChars: number } {
  const utterances: TrackUtterance[] = [];
  let total = 0;
  let prevSpeaker: string | null = null;
  for (const line of lines) {
    const parts = splitSentences(toPlainText(line.text));
    parts.forEach((text, i) => {
      utterances.push({
        speaker: line.speaker,
        text,
        start: total,
        pauseBefore: i === 0 && prevSpeaker !== null && prevSpeaker !== line.speaker ? TURN_PAUSE_MS : 0,
      });
      total += text.length;
    });
    if (parts.length > 0) prevSpeaker = line.speaker;
  }
  return { utterances, totalChars: total };
}

/** Index of the utterance containing the ratio `r` (0..1) of the whole text. */
export function utteranceAtRatio(utterances: readonly TrackUtterance[], totalChars: number, r: number): number {
  if (utterances.length === 0) return 0;
  const target = Math.min(Math.max(r, 0), 1) * totalChars;
  let idx = 0;
  utterances.forEach((u, i) => {
    if (u.start <= target) idx = i;
  });
  return idx;
}

/** Progress in [0, 1]: finished characters plus the offset inside the current utterance. */
export const progressRatio = (utterance: TrackUtterance | undefined, offsetInUtterance: number, totalChars: number): number =>
  !utterance || totalChars <= 0 ? 0 : Math.min(1, Math.max(0, (utterance.start + Math.min(offsetInUtterance, utterance.text.length)) / totalChars));

export const estimateSeconds = (totalChars: number, rate = 1): number => totalChars / (CHARS_PER_SECOND * rate);

export interface TtsSynth {
  speak(u: SpeechSynthesisUtterance): void;
  cancel(): void;
}

export interface TtsTrackOptions {
  lines: readonly TrackLine[];
  locale: string;
  voices: PickedVoices;
  synth?: TtsSynth;
  createUtterance?: (text: string) => SpeechSynthesisUtterance;
}

/** Plays a script line by line with the chosen voices. Always cancels speech on `stop`/`dispose`. */
export class TtsTrack {
  readonly utterances: TrackUtterance[];
  readonly totalChars: number;
  readonly estimatedSeconds: number;
  onProgress: (ratio: number) => void = () => undefined;
  onEnd: () => void = () => undefined;
  onError: (error: string) => void = () => undefined;

  private readonly opts: TtsTrackOptions;
  private readonly synth: TtsSynth | null;
  private token = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ticker: ReturnType<typeof setInterval> | null = null;
  private playing = false;

  constructor(opts: TtsTrackOptions) {
    this.opts = opts;
    const built = buildUtterances(opts.lines);
    this.utterances = built.utterances;
    this.totalChars = built.totalChars;
    this.estimatedSeconds = estimateSeconds(built.totalChars);
    this.synth = opts.synth ?? (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  play(fromUtterance = 0): void {
    if (!this.synth || this.utterances.length === 0) {
      this.onError('unsupported');
      return;
    }
    this.halt();
    this.playing = true;
    const token = ++this.token;
    this.speakAt(Math.min(Math.max(0, fromUtterance), this.utterances.length - 1), token);
  }

  /** Cancels speech and resets the progress to 0. */
  stop(): void {
    this.halt();
    this.onProgress(0);
  }

  /** Cancels and restarts at the utterance containing ratio `r`. */
  seekToRatio(r: number): void {
    this.play(utteranceAtRatio(this.utterances, this.totalChars, r));
  }

  /** Stops speaking and drops the handlers (call on unmount). */
  dispose(): void {
    this.halt();
    this.onProgress = () => undefined;
    this.onEnd = () => undefined;
    this.onError = () => undefined;
  }

  private halt(): void {
    this.token++;
    this.playing = false;
    if (this.timer) clearTimeout(this.timer);
    if (this.ticker) clearInterval(this.ticker);
    this.timer = null;
    this.ticker = null;
    this.synth?.cancel();
  }

  private speakAt(index: number, token: number): void {
    const utt = this.utterances[index];
    if (!utt || !this.synth) return;
    const run = () => {
      if (token !== this.token || !this.synth) return;
      const make = this.opts.createUtterance ?? ((text: string) => new SpeechSynthesisUtterance(text));
      const u = make(utt.text);
      u.lang = this.opts.locale;
      const sv = this.opts.voices.bySpeaker[utt.speaker] ?? Object.values(this.opts.voices.bySpeaker)[0];
      if (sv) {
        u.voice = sv.voice;
        u.rate = sv.rate;
        u.pitch = sv.pitch;
      }
      const rate = sv?.rate ?? 1;
      let sawBoundary = false;
      const startedAt = Date.now();
      const estimateMs = (utt.text.length / (CHARS_PER_SECOND * rate)) * 1000;

      u.onboundary = e => {
        if (token !== this.token) return;
        sawBoundary = true;
        this.onProgress(progressRatio(utt, e.charIndex, this.totalChars));
      };
      // Time-based estimate for engines without word boundaries; it never claims more than 98 % of the utterance.
      this.ticker = setInterval(() => {
        if (token !== this.token || sawBoundary) return;
        const within = Math.min(0.98, (Date.now() - startedAt) / Math.max(estimateMs, 1));
        this.onProgress(progressRatio(utt, within * utt.text.length, this.totalChars));
      }, 120);
      u.onend = () => {
        if (token !== this.token) return;
        if (this.ticker) clearInterval(this.ticker);
        this.ticker = null;
        this.onProgress(progressRatio(utt, utt.text.length, this.totalChars));
        if (index + 1 < this.utterances.length) {
          this.speakAt(index + 1, token);
        } else {
          this.playing = false;
          this.onEnd();
        }
      };
      u.onerror = e => {
        if (token !== this.token) return;
        const err = (e as SpeechSynthesisErrorEvent).error;
        if (err === 'canceled' || err === 'interrupted') return;
        this.halt();
        this.onError(err ?? 'error');
      };
      this.synth.speak(u);
    };
    if (utt.pauseBefore > 0 && index > 0) this.timer = setTimeout(run, utt.pauseBefore);
    else run();
  }
}
