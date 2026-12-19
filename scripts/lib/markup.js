/**
 * markup.js — inline content markup used in master data (reference implementation).
 * Plain-JS copy for the Node scripts; the app uses src/data/markup.ts (same behaviour).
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

export const toPlainText = src => parseMarkup(src).map(t => t.text).join('');

export function blankOut(src, type, blank = '_____') {
  const answers = [];
  const prompt = parseMarkup(src).map(t => {
    if (t.type !== type) return t.text;
    answers.push({ answer: t.text, hint: t.hint, alternatives: t.alternatives });
    return blank;
  }).join('');
  return { prompt, answers };
}

export function countMarkup(src) {
  const c = { w: 0, g: 0, b: 0, a: 0 };
  for (const t of parseMarkup(src)) if (t.type !== 'text') c[t.type]++;
  return c;
}

export function hasBrokenMarkup(src) {
  const stripped = src.replace(MARKUP_RE, '');
  return stripped.includes('[[') || stripped.includes(']]');
}

export function normalizeAnswer(s) {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[^\p{L}\p{N}'\s]/gu, ' ')
    .replace(/'(?=\s|$)|(?<=\s|^)'/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isAnswerCorrect(input, answer, alternatives = []) {
  const n = normalizeAnswer(input);
  return [answer, ...alternatives].some(a => normalizeAnswer(a) === n);
}
