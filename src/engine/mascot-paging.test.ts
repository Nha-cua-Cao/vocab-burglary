import { describe, expect, it } from 'vitest';
import { paginateMascotText } from './mascot-paging';

describe('mascot-paging', () => {
  it('returns a single page for short text', () => {
    expect(paginateMascotText({ text: 'Short.' })).toEqual(['Short.']);
  });

  it('prefers author-defined pages', () => {
    expect(paginateMascotText({ text: 'x', pages: ['a', 'b'] })).toEqual(['a', 'b']);
  });

  it('splits long text into pages no longer than maxChars', () => {
    const sentence = 'Đây là một câu khá dài để kiểm tra việc chia trang.';
    const text = Array.from({ length: 8 }, () => sentence).join(' ');
    const pages = paginateMascotText({ text }, { maxChars: 120, minLastPage: 20 });
    expect(pages.length).toBeGreaterThan(1);
    for (const p of pages) expect(p.length).toBeLessThanOrEqual(120 * 1.25);
    expect(pages.join(' ').replace(/\s+/g, ' ')).toBe(text);
  });

  it('splits a single over-long sentence at word boundaries', () => {
    const text = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
    const pages = paginateMascotText({ text }, { locale: 'en', maxChars: 50, minLastPage: 5 });
    expect(pages.length).toBeGreaterThan(1);
    for (const p of pages) expect(p.length).toBeLessThanOrEqual(50);
  });

  it('merges a tiny trailing page back', () => {
    const text = `${'A'.repeat(70)}. ${'B'.repeat(70)}. Ok.`;
    const pages = paginateMascotText({ text }, { locale: 'en', maxChars: 150, minLastPage: 40 });
    expect(pages).toHaveLength(1);
  });
});
