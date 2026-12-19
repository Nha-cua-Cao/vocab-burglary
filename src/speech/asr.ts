import { cancelSpeech } from './tts';

/* Minimal typings: SpeechRecognition is not part of every TypeScript DOM lib. */
interface AsrAlternative {
  transcript: string;
}
interface AsrResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: AsrAlternative | undefined;
}
interface AsrResultEvent {
  results: { readonly length: number; [index: number]: AsrResult | undefined };
}
interface AsrRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: AsrResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type AsrCtor = new () => AsrRecognition;

function getCtor(): AsrCtor | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: AsrCtor; webkitSpeechRecognition?: AsrCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export const isSupported = (): boolean => getCtor() !== undefined;

export type AsrErrorCode = 'not-allowed' | 'no-speech' | 'audio-capture' | 'network' | 'unsupported' | 'other';

export class AsrError extends Error {
  readonly code: AsrErrorCode;
  constructor(code: AsrErrorCode) {
    super(code);
    this.name = 'AsrError';
    this.code = code;
  }
}

export function mapAsrError(raw: string): AsrErrorCode {
  if (raw === 'not-allowed' || raw === 'service-not-allowed') return 'not-allowed';
  if (raw === 'no-speech' || raw === 'audio-capture' || raw === 'network') return raw;
  return 'other';
}

/** Locale key that explains an ASR error to the learner. */
export const asrErrorKey = (code: AsrErrorCode): string => (code === 'not-allowed' ? 'speaking.micDenied' : `speaking.error.${code}`);

/** Joins the final and interim parts of a result list into one transcript string. */
export function joinResults(results: { readonly length: number; [index: number]: AsrResult | undefined }): { final: string; interim: string } {
  let final = '';
  let interim = '';
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const text = r?.[0]?.transcript ?? '';
    if (r?.isFinal) final += text;
    else interim += text;
  }
  return { final: final.trim(), interim: interim.trim() };
}

export interface AsrOptions {
  lang: string;
  maxSeconds: number;
  /** Called with the text recognised so far (final + interim). */
  onInterim?: (text: string) => void;
}

/** One recording. `start()` resolves the final transcript when recording ends; `stop()` ends it early. */
export class AsrSession {
  private rec: AsrRecognition | null = null;
  private readonly opts: AsrOptions;

  constructor(opts: AsrOptions) {
    this.opts = opts;
  }

  get active(): boolean {
    return this.rec !== null;
  }

  start(): Promise<string> {
    const Ctor = getCtor();
    if (!Ctor) return Promise.reject(new AsrError('unsupported'));
    cancelSpeech(); // never record the app's own voice
    return new Promise((resolve, reject) => {
      const rec = new Ctor();
      this.rec = rec;
      rec.lang = this.opts.lang;
      rec.interimResults = true;
      rec.continuous = true;
      let latest = '';
      let failure: AsrError | null = null;
      const timer = setTimeout(() => rec.stop(), Math.max(1, this.opts.maxSeconds) * 1000);

      rec.onresult = e => {
        const { final, interim } = joinResults(e.results);
        latest = [final, interim].filter(Boolean).join(' ');
        this.opts.onInterim?.(latest);
      };
      rec.onerror = e => {
        failure = new AsrError(mapAsrError(e.error));
      };
      rec.onend = () => {
        clearTimeout(timer);
        this.rec = null;
        if (failure) reject(failure);
        else resolve(latest.trim());
      };
      try {
        rec.start();
      } catch {
        clearTimeout(timer);
        this.rec = null;
        reject(new AsrError('other'));
      }
    });
  }

  /** Ends recording; `start()` then resolves with what was recognised. */
  stop(): void {
    this.rec?.stop();
  }

  /** Ends recording and discards pending events (unmount). */
  abort(): void {
    this.rec?.abort();
  }
}
