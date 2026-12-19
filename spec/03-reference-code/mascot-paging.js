/**
 * mascot-paging.js — splits mascot speech into carousel pages (reference implementation).
 *
 * Hybrid strategy agreed with the product owner:
 *  1. If the data author supplied `pages: string[]`, use them as-is (author knows best).
 *  2. Otherwise split automatically:
 *     - segment into sentences with Intl.Segmenter (locale-aware), regex fallback;
 *     - greedily pack whole sentences into pages of at most `maxChars`;
 *     - a single sentence longer than `maxChars` is split at word boundaries;
 *     - a trailing page shorter than `minLastPage` chars is merged back when the
 *       merged page stays within maxChars * 1.25 (avoids one-word last pages).
 */
export function paginateMascotText(message, { locale = 'vi', maxChars = 160, minLastPage = 40 } = {}) {
  if (Array.isArray(message.pages) && message.pages.length) return message.pages;
  const text = (message.text || '').trim();
  if (text.length <= maxChars) return [text];

  const sentences = splitSentences(text, locale);
  const pieces = sentences.flatMap(s => (s.length <= maxChars ? [s] : splitWords(s, maxChars, locale)));

  const pages = [];
  let cur = '';
  for (const p of pieces) {
    const candidate = cur ? `${cur} ${p}` : p;
    if (candidate.length <= maxChars) cur = candidate;
    else { if (cur) pages.push(cur); cur = p; }
  }
  if (cur) pages.push(cur);

  if (pages.length > 1) {
    const lastPage = pages[pages.length - 1];
    const merged = `${pages[pages.length - 2]} ${lastPage}`;
    if (lastPage.length < minLastPage && merged.length <= maxChars * 1.25) pages.splice(-2, 2, merged);
  }
  return pages;
}

function splitSentences(text, locale) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const seg = new Intl.Segmenter(locale, { granularity: 'sentence' });
    return [...seg.segment(text)].map(s => s.segment.trim()).filter(Boolean);
  }
  return text.match(/[^.!?…]+[.!?…]+["')\]]*|\S[^.!?…]*$/g)?.map(s => s.trim()) ?? [text];
}

function splitWords(sentence, maxChars, locale) {
  let words;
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
  const out = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length <= maxChars) cur = candidate;
    else { if (cur) out.push(cur); cur = w; }
  }
  if (cur) out.push(cur);
  return out;
}
