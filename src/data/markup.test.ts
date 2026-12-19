import { describe, expect, it } from 'vitest';
import { blankOut, countMarkup, hasBrokenMarkup, isAnswerCorrect, normalizeAnswer, parseMarkup, toPlainText } from './markup';

const EX = 'I [[g|used to|use]] [[w|commute|commute]] by motorbike.';

describe('markup', () => {
  it('strips markup to plain text', () => {
    expect(toPlainText(EX)).toBe('I used to commute by motorbike.');
  });

  it('parses tokens with hints, alternatives and annotation ids', () => {
    const tokens = parseMarkup('[[g|used to|use]] x [[b|colour|color/colour ]] [[a:note-1|text]]');
    expect(tokens[0]).toEqual({ type: 'g', text: 'used to', hint: 'use' });
    expect(tokens[2]).toEqual({ type: 'b', text: 'colour', alternatives: ['color', 'colour'] });
    expect(tokens[4]).toEqual({ type: 'a', text: 'text', id: 'note-1' });
  });

  it('blanks out spans of one type', () => {
    expect(blankOut(EX, 'w').prompt).toBe('I used to _____ by motorbike.');
    expect(blankOut(EX, 'g').answers).toEqual([{ answer: 'used to', hint: 'use', alternatives: undefined }]);
  });

  it('counts spans and detects broken markup', () => {
    expect(countMarkup(EX)).toEqual({ w: 1, g: 1, b: 0, a: 0 });
    expect(hasBrokenMarkup(EX)).toBe(false);
    expect(hasBrokenMarkup('oops [[w|bad')).toBe(true);
  });

  it('normalises and compares answers leniently', () => {
    expect(isAnswerCorrect('  Wind DOWN! ', 'wind down')).toBe(true);
    expect(isAnswerCorrect('It’s fine', "it's fine")).toBe(true);
    expect(isAnswerCorrect('color', 'colour', ['color'])).toBe(true);
    expect(isAnswerCorrect('wind up', 'wind down')).toBe(false);
    expect(normalizeAnswer("  'Hello,   world'  ")).toBe('hello world');
  });
});
