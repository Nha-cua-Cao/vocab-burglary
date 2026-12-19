import { MarkupText } from '../../data/markup-render';
import { MiniMarkdown } from '../../data/mini-markdown';
import type { GrammarItem } from '../../data/types';
import { GlassPanel } from '../../design/GlassPanel';
import { ScrollArea } from '../../design/ScrollArea';
import { useT } from '../../i18n/context';
import s from './lesson1.module.css';

/** Grammar of the current card's flashcard example. Remounts (and animates) whenever the grammar point changes. */
export function GrammarPanel({ grammar, tour = true }: { grammar: GrammarItem | undefined; tour?: boolean }) {
  const t = useT();
  return (
    <GlassPanel padding="none" className={s.grammar} data-tour={tour ? 'l1-grammar' : undefined}>
      <ScrollArea className={s.grammarScroll} aria-live="polite">
        {grammar ? (
          <div key={grammar.id} className={s.grammarBody}>
            <span className={s.label}>{t('lesson1.grammarPanel')}</span>
            <h2 className={s.gTitle}>{grammar.title}</h2>
            {grammar.titleTranslation && <p className={s.gTrans}>{grammar.titleTranslation}</p>}
            <code className={s.pattern} aria-label={t('lesson1.patternLabel')}>
              {grammar.pattern}
            </code>
            <p className={s.summary}>{grammar.summary}</p>
            <MiniMarkdown text={grammar.explanation} />

            {grammar.examples.length > 0 && (
              <>
                <h3 className={s.subTitle}>{t('lesson1.examples')}</h3>
                <ul className={s.list}>
                  {grammar.examples.map((ex, i) => (
                    <li key={i}>
                      <MarkupText text={ex.text} mode="flashcard" />
                      <span className={s.exTr}>{ex.translation}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {grammar.commonMistakes && grammar.commonMistakes.length > 0 && (
              <>
                <h3 className={s.subTitle}>{t('lesson1.mistakes')}</h3>
                {grammar.commonMistakes.map((m, i) => (
                  <div key={i} className={s.mistake}>
                    <span className={s.wrong}>❌ {m.wrong}</span>
                    <span className={s.right}>✅ {m.right}</span>
                    <span className={s.note}>{m.note}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        ) : (
          <div className={s.empty}>{t('lesson1.noGrammar')}</div>
        )}
      </ScrollArea>
    </GlassPanel>
  );
}
