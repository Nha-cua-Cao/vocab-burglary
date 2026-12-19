import { describe, expect, it } from 'vitest';
import {
  buildUtterances,
  progressRatio,
  splitSentences,
  TtsTrack,
  utteranceAtRatio,
  type TtsSynth,
} from './tts-player';
import { guessGender, pickVoices, rankVoices } from './voices';

const voice = (name: string, lang: string, localService = true) => ({ name, lang, localService }) as SpeechSynthesisVoice;

describe('guessGender', () => {
  it('uses the name table and explicit labels', () => {
    expect(guessGender('Microsoft Aria Online (Natural) - English (United States)')).toBe('female');
    expect(guessGender('Microsoft Guy Online (Natural) - English (United States)')).toBe('male');
    expect(guessGender('Google UK English Female')).toBe('female');
    expect(guessGender('Google UK English Male')).toBe('male');
    expect(guessGender('Google US English')).toBe('female');
    expect(guessGender('Some Voice')).toBe('unknown');
  });
});

describe('rankVoices', () => {
  const voices = [
    voice('Local Basic', 'en-US'),
    voice('Remote', 'en-US', false),
    voice('Microsoft Jenny Online (Natural)', 'en-US', false),
    voice('British', 'en-GB'),
    voice('Vietnamese', 'vi-VN'),
  ];
  it('prefers the exact locale and orders by quality', () => {
    expect(rankVoices(voices, 'en-US').map(v => v.name)).toEqual(['Microsoft Jenny Online (Natural)', 'Remote', 'Local Basic', 'British']);
  });
  it('falls back to the language prefix', () => {
    expect(rankVoices(voices, 'en-AU').map(v => v.name)).toHaveLength(4);
    expect(rankVoices(voices, 'fr-FR')).toEqual([]);
  });
});

describe('pickVoices', () => {
  const speakers = [
    { id: 'A', voiceHint: { gender: 'female' as const } },
    { id: 'B', voiceHint: { gender: 'male' as const } },
  ];
  it('picks two different voices honouring gender', () => {
    const voices = [voice('Microsoft Guy Online (Natural)', 'en-US', false), voice('Microsoft Aria Online (Natural)', 'en-US', false)];
    const r = pickVoices(voices, 'en-US', speakers);
    expect(r.singleVoice).toBe(false);
    expect(r.bySpeaker.A?.voice.name).toContain('Aria');
    expect(r.bySpeaker.B?.voice.name).toContain('Guy');
  });
  it('shares one voice with different pitches when only one exists', () => {
    const r = pickVoices([voice('Only', 'en-US')], 'en-US', speakers);
    expect(r.singleVoice).toBe(true);
    expect(r.bySpeaker.A?.pitch).toBe(0.85);
    expect(r.bySpeaker.B?.pitch).toBe(1.2);
  });
  it('is unsupported without voices', () => {
    expect(pickVoices([], 'en-US', speakers).unsupported).toBe(true);
  });
  it('does not flag a monologue as single voice', () => {
    expect(pickVoices([voice('Only', 'en-US')], 'en-US', [{ id: 'A' }]).singleVoice).toBe(false);
  });
});

describe('splitSentences / buildUtterances', () => {
  it('keeps every chunk within 200 characters', () => {
    const long = Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ');
    const parts = splitSentences(long + '. Short one. ' + long);
    expect(parts.length).toBeGreaterThan(2);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(200);
    expect(parts.join(' ').replace(/\s+/g, ' ')).toContain('Short one.');
  });
  it('splits at sentence ends and strips markup, with offsets and turn pauses', () => {
    const { utterances, totalChars } = buildUtterances([
      { speaker: 'A', text: 'Hello there. How are you?' },
      { speaker: 'B', text: 'Fine, thanks.' },
    ]);
    expect(utterances.map(u => u.text)).toEqual(['Hello there.', 'How are you?', 'Fine, thanks.']);
    expect(utterances.map(u => u.start)).toEqual([0, 12, 24]);
    expect(utterances.map(u => u.pauseBefore)).toEqual([0, 0, 350]);
    expect(totalChars).toBe(37);
  });
});

describe('progress maths', () => {
  const { utterances, totalChars } = buildUtterances([{ speaker: 'A', text: 'One two. Three four. Five six.' }]);
  it('maps a ratio to the utterance containing it', () => {
    expect(utteranceAtRatio(utterances, totalChars, 0)).toBe(0);
    expect(utteranceAtRatio(utterances, totalChars, 0.5)).toBe(1);
    expect(utteranceAtRatio(utterances, totalChars, 1)).toBe(2);
  });
  it('adds the offset inside the current utterance and clamps', () => {
    expect(progressRatio(utterances[1], 0, totalChars)).toBeCloseTo((utterances[1]?.start ?? 0) / totalChars);
    expect(progressRatio(utterances[2], 999, totalChars)).toBe(1);
    expect(progressRatio(undefined, 0, totalChars)).toBe(0);
  });
});

describe('TtsTrack', () => {
  function fake() {
    const spoken: Array<{ text: string; u: SpeechSynthesisUtterance }> = [];
    let cancels = 0;
    const synth: TtsSynth = {
      speak: u => spoken.push({ text: u.text, u }),
      cancel: () => {
        cancels++;
      },
    };
    const createUtterance = (text: string) => ({ text }) as SpeechSynthesisUtterance;
    return { spoken, synth, createUtterance, cancels: () => cancels };
  }
  const voices = { unsupported: false, singleVoice: false, bySpeaker: { A: { voice: voice('V', 'en-US'), rate: 1, pitch: 1 } } };

  it('speaks utterances in order, reports progress and end, and cancels on stop', () => {
    const f = fake();
    const track = new TtsTrack({ lines: [{ speaker: 'A', text: 'One. Two.' }], locale: 'en-US', voices, synth: f.synth, createUtterance: f.createUtterance });
    let ended = 0;
    let last = 0;
    track.onEnd = () => ended++;
    track.onProgress = r => (last = r);
    track.play();
    expect(f.spoken).toHaveLength(1);
    f.spoken[0]?.u.onend?.({} as SpeechSynthesisEvent);
    expect(f.spoken).toHaveLength(2);
    f.spoken[1]?.u.onend?.({} as SpeechSynthesisEvent);
    expect(ended).toBe(1);
    expect(last).toBe(1);
    track.stop();
    expect(f.cancels()).toBeGreaterThan(0);
  });

  it('ignores callbacks of a cancelled utterance after seeking', () => {
    const f = fake();
    const track = new TtsTrack({ lines: [{ speaker: 'A', text: 'One. Two. Three.' }], locale: 'en-US', voices, synth: f.synth, createUtterance: f.createUtterance });
    track.play();
    const stale = f.spoken[0]?.u;
    track.seekToRatio(0.9);
    expect(f.spoken[1]?.text).toBe('Three.');
    stale?.onend?.({} as SpeechSynthesisEvent);
    expect(f.spoken).toHaveLength(2);
    track.dispose();
  });
});
