/**
 * Splits mascot speech into carousel pages (port of reference mascot-paging.js).
 *
 *  1. Author-supplied `pages` win.
 *  2. Otherwise split by sentence (Intl.Segmenter, regex fallback), pack greedily into pages of
 *     at most `maxChars`, split over-long sentences at word boundaries, and merge a too-short
 *     trailing page back when the merged page stays within maxChars * 1.25.
 */
export interface PagingOptions {
  locale?: string;
  maxChars?: number;
  minLastPage?: number;
}

export function paginateMascotText(
  message: { text?: string; pages?: string[] },
  { locale = 'vi', maxChars = 160, minLastPage = 40 }: PagingOptions = {},
): string[] {
  if (Array.isArray(message.pages) && message.pages.length) return message.pages;
  const text = (message.text || '').trim();
  if (text.length <= maxChars) return [text];

  const sentences = splitSentences(text, locale);
  const pieces = sentences.flatMap(s => (s.length <= maxChars ? [s] : splitWords(s, maxChars, locale)));

  const pages: string[] = [];
  let cur = '';
  for (const p of pieces) {
    const candidate = cur ? `${cur} ${p}` : p;
    if (candidate.length <= maxChars) cur = candidate;
    else {
      if (cur) pages.push(cur);
      cur = p;
    }
  }
  if (cur) pages.push(cur);

  if (pages.length > 1) {
    const lastPage = pages[pages.length - 1] as string;
    const merged = `${pages[pages.length - 2] as string} ${lastPage}`;
    if (lastPage.length < minLastPage && merged.length <= maxChars * 1.25) pages.splice(-2, 2, merged);
  }
  return pages;
}

function splitSentences(text: string, locale: string): string[] {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const seg = new Intl.Segmenter(locale, { granularity: 'sentence' });
    return [...seg.segment(text)].map(s => s.segment.trim()).filter(Boolean);
  }
  return text.match(/[^.!?…]+[.!?…]+["')\]]*|\S[^.!?…]*$/g)?.map(s => s.trim()) ?? [text];
}

function splitWords(sentence: string, maxChars: number, locale: string): string[] {
  let words: string[];
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    // keep punctuation attached: rebuild "word + following non-word segments"
    words = [];
    for (const s of new Intl.Segmenter(locale, { granularity: 'word' }).segment(sentence)) {
      if (/^\s+$/.test(s.segment)) words.push('');
      else if (!words.length) words.push(s.segment);
      else words[words.length - 1] += s.segment;
    }
    words = words.filter(Boolean);
  } else {
    words = sentence.split(/\s+/);
  }
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length <= maxChars) cur = candidate;
    else {
      if (cur) out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  return out;
}
