/**
 * markup.js — inline content markup used in master data (reference implementation).
 *
 * Syntax (no nesting, no overlap):
 *   [[w|surface|lemma]]        vocabulary word as it appears in the sentence (+ optional lemma hint)
 *   [[g|surface|hint]]         grammar span targeted by "fill grammar" exercises (+ optional hint)
 *   [[b|answer|alt1/alt2]]     dictation blank (+ optional accepted alternatives separated by "/")
 *   [[a:annotationId|text]]    underlined teaching annotation (explanation lives in `annotations[]`)
 *
 * Literal "[[" is not allowed in content.
 */
export const MARKUP_RE = /\[\[(w|g|b|a)(?::([A-Za-z0-9_-]+))?\|([^|\]]+)(?:\|([^\]]+))?\]\]/g;

/** @returns {Array<{type:'text'|'w'|'g'|'b'|'a', text:string, hint?:string, alternatives?:string[], id?:string}>} */
export function parseMarkup(src) {
  const tokens = [];
  let last = 0;
  for (const m of src.matchAll(MARKUP_RE)) {
    if (m.index > last) tokens.push({ type: 'text', text: src.slice(last, m.index) });
    const [, type, id, text, extra] = m;
    const tok = { type, text };
    if (type === 'a') tok.id = id;
    if ((type === 'w' || type === 'g') && extra) tok.hint = extra.trim();
    if (type === 'b') tok.alternatives = extra ? extra.split('/').map(s => s.trim()).filter(Boolean) : [];
    tokens.push(tok);
    last = m.index + m[0].length;
  }
  if (last < src.length) tokens.push({ type: 'text', text: src.slice(last) });
  return tokens;
}

/** Strips all markup and returns the plain sentence. */
export const toPlainText = src => parseMarkup(src).map(t => t.text).join('');

/**
 * Replaces every span of `type` with a blank.
 * @returns {{prompt:string, answers:Array<{answer:string, hint?:string, alternatives?:string[]}>}}
 */
export function blankOut(src, type, blank = '_____') {
  const answers = [];
  const prompt = parseMarkup(src).map(t => {
    if (t.type !== type) return t.text;
    answers.push({ answer: t.text, hint: t.hint, alternatives: t.alternatives });
    return blank;
  }).join('');
  return { prompt, answers };
}

/** Counts markup spans by type, e.g. {w:1, g:1}. Used by validators. */
export function countMarkup(src) {
  const c = { w: 0, g: 0, b: 0, a: 0 };
  for (const t of parseMarkup(src)) if (t.type !== 'text') c[t.type]++;
  return c;
}

/** Detects broken markup: leftover "[[" or "]]" after removing valid spans. */
export function hasBrokenMarkup(src) {
  const stripped = src.replace(MARKUP_RE, '');
  return stripped.includes('[[') || stripped.includes(']]');
}

/**
 * Normalisation used for auto-grading (dictation, fill-in exercises):
 * case-insensitive, punctuation-insensitive, whitespace-collapsed, curly quotes unified.
 */
export function normalizeAnswer(s) {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[^\p{L}\p{N}'\s]/gu, ' ')
    .replace(/'(?=\s|$)|(?<=\s|^)'/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isAnswerCorrect(input, answer, alternatives = []) {
  const n = normalizeAnswer(input);
  return [answer, ...alternatives].some(a => normalizeAnswer(a) === n);
}
