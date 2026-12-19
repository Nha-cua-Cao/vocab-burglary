import { Fragment } from 'react';
import { useT } from '../i18n/context';
import { parseMarkup } from './markup';
import s from './markup-render.module.css';

export type MarkupMode = 'flashcard' | 'plain' | 'dictation' | 'annotated';

export interface BlankResult {
  correct: boolean;
}

export interface BlankControl {
  /** Global index of the first blank of this text (a script has blanks spread over several lines). */
  offset?: number;
  values: ReadonlyArray<string | undefined>;
  onChange: (index: number, value: string) => void;
  /** Present once the dictation has been submitted. */
  results?: ReadonlyArray<BlankResult | undefined>;
  disabled?: boolean;
}

export interface MarkupTextProps {
  text: string;
  mode: MarkupMode;
  onAnnotationClick?: (annotationId: string) => void;
  blanks?: BlankControl;
}

/**
 * Renders content markup. Every span is a React text node, so markup content is never injected as HTML.
 */
export function MarkupText({ text, mode, onAnnotationClick, blanks }: MarkupTextProps) {
  const t = useT();
  const tokens = parseMarkup(text);
  let blankIndex = blanks?.offset ?? 0;

  return (
    <>
      {tokens.map((tok, i) => {
        if (mode === 'plain' || tok.type === 'text') return <Fragment key={i}>{tok.text}</Fragment>;

        if (mode === 'flashcard') {
          if (tok.type === 'w')
            return (
              <span key={i} className={s.vocab} data-mk="w">
                {tok.text}
              </span>
            );
          if (tok.type === 'g')
            return (
              <span key={i} className={s.grammar} data-mk="g">
                {tok.text}
              </span>
            );
          return <Fragment key={i}>{tok.text}</Fragment>;
        }

        if (mode === 'annotated') {
          if (tok.type === 'a' && tok.id) {
            const id = tok.id;
            return (
              <button
                key={i}
                type="button"
                className={`${s.annotation} annotation`}
                data-mk="a"
                data-annotation-id={id}
                onClick={() => onAnnotationClick?.(id)}
              >
                {tok.text}
              </button>
            );
          }
          return <Fragment key={i}>{tok.text}</Fragment>;
        }

        // dictation
        if (tok.type !== 'b') return <Fragment key={i}>{tok.text}</Fragment>;
        const index = blankIndex++;
        const result = blanks?.results?.[index];
        const submitted = blanks?.results !== undefined;
        const width = `${Math.max(6, tok.text.length + 1)}ch`;
        const stateClass = result ? (result.correct ? s.correct : s.incorrect) : '';
        return (
          <span key={i} className={s.blankWrap} data-mk="b">
            <input
              type="text"
              className={`${s.blank} ${stateClass}`.trim()}
              style={{ width }}
              value={blanks?.values[index] ?? ''}
              onChange={e => blanks?.onChange(index, e.target.value)}
              disabled={blanks?.disabled || submitted}
              aria-label={t('listening.blank', { n: index + 1 })}
              aria-invalid={result ? !result.correct : undefined}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-correct={result ? String(result.correct) : undefined}
            />
            {submitted && (
              <span className={s.answer} data-mk="answer">
                {tok.text}
              </span>
            )}
          </span>
        );
      })}
    </>
  );
}
