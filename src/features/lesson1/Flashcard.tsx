import type { KeyboardEvent, MouseEvent } from 'react';
import { MarkupText } from '../../data/markup-render';
import { toPlainText } from '../../data/markup';
import type { VocabItem } from '../../data/types';
import { IconButton } from '../../design/Button';
import { ScrollArea } from '../../design/ScrollArea';
import { VolumeIcon } from '../../design/icons';
import { useT } from '../../i18n/context';
import { flashcardExample } from './deck';
import s from './lesson1.module.css';

export interface FlashcardProps {
  item: VocabItem;
  flipped: boolean;
  onFlip: () => void;
  /** BCP-47 locale of the target language (from course.json). */
  speechLocale: string;
  onSpeak: (text: string, locale: string) => void;
  /** False when the browser has no speech synthesis: the speaker buttons are hidden. */
  canSpeak: boolean;
}

/** One two-sided card. Clicking, Space and Enter flip it; the speaker buttons never do. */
export function Flashcard({ item, flipped, onFlip, speechLocale, onSpeak, canSpeak }: FlashcardProps) {
  const t = useT();
  const example = flashcardExample(item);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return; // keys on the inner speaker buttons keep their own behaviour
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      onFlip();
    }
  };

  const speakButton = (text: string) =>
    !canSpeak ? null : (
    <IconButton
      className={s.speak}
      label={t('lesson1.speak')}
      variant="ghost"
      size="s"
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        onSpeak(text, speechLocale);
      }}
      onKeyDown={e => e.stopPropagation()}
    >
      <VolumeIcon size={18} />
    </IconButton>
  );

  return (
    <div
      className={s.card}
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      aria-label={`${item.term} — ${t('lesson1.flip')}`}
      data-flipped={flipped}
      onClick={onFlip}
      onKeyDown={onKeyDown}
    >
      <div className={`${s.face} ${s.front}`} aria-hidden={flipped}>
        <div className={s.term}>{item.term}</div>
        <div className={s.pos}>{item.partOfSpeech}</div>
        {item.ipa && <div className={s.ipa}>{item.ipa}</div>}
        {speakButton(item.audioText ?? item.term)}
        <div className={s.flipHint}>{t('lesson1.flip')}</div>
      </div>

      <div className={`${s.face} ${s.back}`} aria-hidden={!flipped}>
        <ScrollArea className={s.backScroll}>
          <div className={s.meaning}>{item.meaning}</div>
          {example && (
            <>
              <div className={s.exampleRow}>
                <p className={s.exampleText} lang={speechLocale}>
                  <MarkupText text={example.text} mode="flashcard" />
                </p>
                {speakButton(toPlainText(example.text))}
              </div>
              <p className={s.exampleTr}>{example.translation}</p>
            </>
          )}
          {item.relatedForms && item.relatedForms.length > 0 && (
            <div className={s.chips} aria-label={t('lesson1.related')}>
              {item.relatedForms.map(f => (
                <span key={f} className={s.chip}>
                  {f}
                </span>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>
    </div>
  );
}
