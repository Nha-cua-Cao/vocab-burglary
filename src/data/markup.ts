/**
 * Inline content markup used in master data (port of reference markup.js).
 *
 *   [[w|surface|lemma]]        vocabulary word (+ optional lemma hint)
 *   [[g|surface|hint]]         grammar span targeted by "fill grammar" exercises
 *   [[b|answer|alt1/alt2]]     dictation blank (+ optional alternatives separated by "/")
 *   [[a:annotationId|text]]    underlined teaching annotation
 *
 * Literal "[[" is not allowed in content.
 */
export const MARKUP_RE = /\[\[(w|g|b|a)(?::([A-Za-z0-9_-]+))?\|([^|\]]+)(?:\|([^\]]+))?\]\]/g;

export type MarkupType = 'w' | 'g' | 'b' | 'a';

export interface MarkupToken {
  type: 'text' | MarkupType;
  text: string;
  hint?: string;
  alternatives?: string[];
  id?: string;
}

export function parseMarkup(src: string): MarkupToken[] {
  const tokens: MarkupToken[] = [];
  let last = 0;
  for (const m of src.matchAll(MARKUP_RE)) {
    const index = m.index ?? 0;
    if (index > last) tokens.push({ type: 'text', text: src.slice(last, index) });
    const type = m[1] as MarkupType;
    const id = m[2];
    const text = m[3] ?? '';
    const extra = m[4];
    const tok: MarkupToken = { type, text };
    if (type === 'a') tok.id = id;
    if ((type === 'w' || type === 'g') && extra) tok.hint = extra.trim();
    if (type === 'b') tok.alternatives = extra ? extra.split('/').map(s => s.trim()).filter(Boolean) : [];
    tokens.push(tok);
    last = index + m[0].length;
  }
  if (last < src.length) tokens.push({ type: 'text', text: src.slice(last) });
  return tokens;
}

/** Strips all markup and returns the plain sentence. */
export const toPlainText = (src: string): string => parseMarkup(src).map(t => t.text).join('');

export interface BlankAnswer {
  answer: string;
  hint?: string;
  alternatives?: string[];
}

/** Replaces every span of `type` with a blank. */
export function blankOut(src: string, type: MarkupType, blank = '_____'): { prompt: string; answers: BlankAnswer[] } {
  const answers: BlankAnswer[] = [];
  const prompt = parseMarkup(src)
    .map(t => {
      if (t.type !== type) return t.text;
      answers.push({ answer: t.text, hint: t.hint, alternatives: t.alternatives });
      return blank;
    })
    .join('');
  return { prompt, answers };
}

/** Counts markup spans by type, e.g. {w:1, g:1}. */
export function countMarkup(src: string): Record<MarkupType, number> {
  const c: Record<MarkupType, number> = { w: 0, g: 0, b: 0, a: 0 };
  for (const t of parseMarkup(src)) if (t.type !== 'text') c[t.type]++;
  return c;
}

/** Detects broken markup: leftover "[[" or "]]" after removing valid spans. */
export function hasBrokenMarkup(src: string): boolean {
  const stripped = src.replace(MARKUP_RE, '');
  return stripped.includes('[[') || stripped.includes(']]');
}

/** Normalisation for auto-grading: case/punctuation-insensitive, whitespace-collapsed, curly quotes unified. */
export function normalizeAnswer(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[^\p{L}\p{N}'\s]/gu, ' ')
    .replace(/'(?=\s|$)|(?<=\s|^)'/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isAnswerCorrect(input: string, answer: string, alternatives: string[] = []): boolean {
  const n = normalizeAnswer(input);
  return [answer, ...alternatives].some(a => normalizeAnswer(a) === n);
}
