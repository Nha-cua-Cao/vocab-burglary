import { useEffect, useState } from 'react';
import type { Speaker } from '../data/types';
import { isTtsSupported } from './tts';
import { TtsTrack, type TrackLine } from './tts-player';
import { loadVoices, pickVoices } from './voices';

export interface UseTtsTrack {
  /** Null until the voices are loaded, or when unsupported. */
  track: TtsTrack | null;
  loading: boolean;
  /** No speech synthesis or no voice for the locale: show the transcript instead (record `noAudio: true`). */
  unsupported: boolean;
  singleVoice: boolean;
}

/**
 * Loads the voices and builds a track for `lines`. Keep `lines` and `speakers` referentially stable (memoise them).
 * The track is stopped and disposed on unmount and whenever its inputs change.
 */
export function useTtsTrack(lines: readonly TrackLine[], speakers: readonly Speaker[], locale: string): UseTtsTrack {
  const [state, setState] = useState<UseTtsTrack>({ track: null, loading: true, unsupported: false, singleVoice: false });

  useEffect(() => {
    let cancelled = false;
    let built: TtsTrack | null = null;
    setState({ track: null, loading: true, unsupported: false, singleVoice: false });
    if (!isTtsSupported()) {
      setState({ track: null, loading: false, unsupported: true, singleVoice: false });
      return;
    }
    void loadVoices().then(voices => {
      if (cancelled) return;
      const picked = pickVoices(voices, locale, speakers);
      if (picked.unsupported) {
        setState({ track: null, loading: false, unsupported: true, singleVoice: false });
        return;
      }
      built = new TtsTrack({ lines, locale, voices: picked });
      setState({ track: built, loading: false, unsupported: false, singleVoice: picked.singleVoice });
    });
    return () => {
      cancelled = true;
      built?.dispose();
    };
  }, [lines, speakers, locale]);

  return state;
}
